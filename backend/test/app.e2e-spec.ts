// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 6: END-TO-END tests. The REAL app (all modules, guards, pipes,
// PostgreSQL) answers real HTTP calls made with supertest, in the order a
// real customer, provider and admin would make them.
//
// Its own database: Jest sets NODE_ENV=test, so AppModule connects to
// DB_NAME_TEST (default hamraah_test), never to the demo data in DB_NAME.
// Every run: create that database if needed -> drop and re-create all
// tables -> fill them with the normal demo seed -> run the flow.
// Needs PostgreSQL running (the same login as in .env). No internet:
// routing uses the offline Haversine estimate and the voice intent the
// keyword rules. No Python either: Day 12 starts a small fake ML service.
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { configureApp } from '../src/app.setup';
import { ACCESS_TOKEN_TTL_SECONDS } from '../src/auth/auth.constants';
import { pktDateKey } from '../src/common/period';
import { parseCorsOrigins } from '../src/config/cors-origins';
import { createDatabaseIfMissing } from '../src/database/create-database';
import { databaseNameFor } from '../src/database/database-name';
import { UPLOADS_DIR } from '../src/uploads/uploads.constants';
import { UploadsService } from '../src/uploads/uploads.service';
import { User } from '../src/users/entities/user.entity';

const DEMO_PASSWORD = 'Demo@123';

// Day 12: a FAKE Python ML service (Node's own http module) on a free port.
// The REAL HttpMlService talks to it over real HTTP (multipart upload), so
// the whole chain is tested without Python or a trained model.
const fakeMl = {
  mode: 'not-trained' as 'not-trained' | 'ready',
  lastUpload: null as { contentType: string; bytes: number } | null,
  server: null as Server | null,
};
function startFakeMlService(): Promise<string> {
  fakeMl.server = createServer((req, res) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'GET' && req.url === '/health') {
      return send(200, {
        status: 'ok',
        modelLoaded: fakeMl.mode === 'ready',
        // Day 12B: like the trained model, it also knows a digit class
        classes:
          fakeMl.mode === 'ready'
            ? ['3', 'Engine Overheating', 'low_fuel']
            : [],
      });
    }
    if (req.method === 'POST' && req.url === '/predict') {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        fakeMl.lastUpload = {
          contentType: req.headers['content-type'] ?? '',
          bytes: Buffer.concat(chunks).length,
        };
        if (fakeMl.mode !== 'ready') {
          return send(503, { detail: 'Model not trained yet' });
        }
        send(200, {
          detections: [
            // Day 12B: a digit of the speedometer, which the API must hide
            {
              class: '7',
              classId: 7,
              confidence: 0.97,
              box: { x1: 40, y1: 40, x2: 50, y2: 60 },
            },
            {
              class: 'low_fuel',
              classId: 1,
              confidence: 0.93,
              box: { x1: 2, y1: 2, x2: 20, y2: 20 },
            },
            {
              class: 'Engine Overheating',
              classId: 0,
              confidence: 0.88,
              box: { x1: 30, y1: 2, x2: 60, y2: 30 },
            },
          ],
          image: { width: 64, height: 64 },
          model: 'warning_lights.onnx',
          inferenceMs: 3,
        });
      });
      return;
    }
    send(404, { detail: 'Not Found' });
  });
  return new Promise((resolve) => {
    fakeMl.server!.listen(0, '127.0.0.1', () => {
      const { port } = fakeMl.server!.address() as AddressInfo;
      resolve(`http://127.0.0.1:${port}`);
    });
  });
}
// A real 1 x 1 PNG (its first bytes say "PNG")
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
// The customer waits in F-6; Usman (fuel rider, seeded) is in Blue Area
const customerSpot = { lat: 33.7077, lng: 73.0498 };

describe('Hamraah API (e2e)', () => {
  // Day 13: the Express version (configureApp also serves /uploads)
  let app: NestExpressApplication;
  const api = () => request(app.getHttpServer());
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  // Filled in by the steps, used by the next ones (the tests run in order)
  const state = {
    customerToken: '',
    providerToken: '',
    partnerToken: '',
    adminToken: '',
    vehicleId: '',
    fuelType: '',
    providerId: '',
    requestId: '',
    otp: '',
    shareToken: '',
    sosId: '',
  };

  const login = async (email: string, password = DEMO_PASSWORD) => {
    const res = await api()
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    return res.body.accessToken as string;
  };

  // Day 9: an access token for a seeded user WITHOUT calling /auth/login.
  // Login allows 5 calls a minute per IP and this flow already makes 5, so
  // tokens for the extra users (another provider, another customer) are
  // signed here exactly like AuthService does: same payload, same secret.
  const tokenFor = async (email: string) => {
    const user = await app
      .get(DataSource)
      .getRepository(User)
      .findOneByOrFail({ email });
    return app.get(JwtService).signAsync(
      { sub: user.id, email: user.email, role: user.role },
      {
        secret: app.get(ConfigService).getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      },
    );
  };
  const sleep = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  beforeAll(async () => {
    // Offline and predictable: no OSRM, no Gemini
    process.env.ROUTING_PROVIDER = 'haversine';
    process.env.GEMINI_API_KEY = '';
    // Day 9: the demo simulation is admin-only here, whatever .env says
    process.env.DEMO_MODE = 'false';
    // Day 12: the backend's ML_SERVICE talks to the fake service above
    process.env.ML_SERVICE_URL = await startFakeMlService();

    // Day 13: AppModule (and the seed, which imports it) are loaded HERE,
    // after the lines above. ConfigModule now validates the settings and
    // keeps that copy when AppModule is first loaded (env.validation.ts),
    // so the test's own settings must be in process.env before that.
    // (jest.requireActual = a require() through Jest's module registry, so
    // the classes are the same ones as in the imports at the top)
    const { AppModule } =
      jest.requireActual<typeof import('../src/app.module')>(
        '../src/app.module',
      );
    const { seedDemoData } = jest.requireActual<
      typeof import('../src/database/seed')
    >('../src/database/seed');
    // Loading AppModule starts ConfigModule, which copies backend/.env into
    // process.env; wait for it (createDatabaseIfMissing reads DB_PASSWORD)
    await ConfigModule.envVariablesLoaded;

    const testDb = databaseNameFor(process.env); // NODE_ENV=test here
    await createDatabaseIfMissing(testDb);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({
      logger: ['error'],
    });
    configureApp(app); // the same settings as main.ts (prefix, pipes, helmet, CORS)
    await app.init();

    // Safety check BEFORE deleting anything: connected to the test database?
    const dataSource = app.get(DataSource);
    expect(dataSource.options.database).toBe(testDb);
    expect(dataSource.options.database).not.toBe(process.env.DB_NAME);
    await dataSource.synchronize(true); // true = drop every table first
    await seedDemoData(app);
  });

  afterAll(async () => {
    await app?.close();
    fakeMl.server?.close();
  });

  it('GET /api/health: the API and the database are up', async () => {
    const res = await api().get('/api/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
  });

  describe('1. Register and login', () => {
    it('registers a new customer (role CUSTOMER, no password in the answer)', async () => {
      const res = await api()
        .post('/api/auth/register')
        .send({
          name: 'E2E Customer',
          email: 'e2e.customer@example.com',
          phone: '03001230000',
          password: 'E2eTest2026',
          city: 'Islamabad',
        })
        .expect(201);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    });

    it('logs in, and refuses a wrong password (401)', async () => {
      state.customerToken = await login(
        'e2e.customer@example.com',
        'E2eTest2026',
      );
      await api()
        .post('/api/auth/login')
        .send({ email: 'e2e.customer@example.com', password: 'Wrong2026' })
        .expect(401);
      const me = await api()
        .get('/api/auth/me')
        .set(bearer(state.customerToken))
        .expect(200);
      expect(me.body.role).toBe('CUSTOMER');
    });

    it('401 without a token or with a fake one', async () => {
      await api().get('/api/auth/me').expect(401);
      await api().get('/api/auth/me').set(bearer('not.a.jwt')).expect(401);
    });
  });

  describe('2. Vehicle', () => {
    it('adds a car from the catalogue', async () => {
      const specs = await api().get('/api/vehicle-specs?type=CAR').expect(200);
      const spec = specs.body[0];
      state.fuelType = spec.fuelType;

      const res = await api()
        .post('/api/vehicles')
        .set(bearer(state.customerToken))
        .send({
          specId: spec.id,
          year: 2021,
          plateNumber: 'ICT-4321',
          colour: 'White',
        })
        .expect(201);
      state.vehicleId = res.body.id;
    });

    it('400 for a bad plate number (ValidationPipe)', async () => {
      await api()
        .post('/api/vehicles')
        .set(bearer(state.customerToken))
        .send({ specId: state.vehicleId, year: 2021, plateNumber: '1234-ABC' })
        .expect(400);
    });
  });

  describe('3. Quote and booking', () => {
    it('the provider (Usman, fuel rider) goes online in Blue Area', async () => {
      state.providerToken = await login('usman@hamraah.pk');
      const me = await api()
        .get('/api/providers/me')
        .set(bearer(state.providerToken))
        .expect(200);
      state.providerId = me.body.id;
      await api()
        .patch('/api/providers/me/availability')
        .set(bearer(state.providerToken))
        .send({ isOnline: true })
        .expect(200);
      await api()
        .patch('/api/providers/me/location')
        .set(bearer(state.providerToken))
        .send({ lat: 33.7121, lng: 73.0583 })
        .expect(200);
    });

    const fuelOrder = () => ({
      vehicleId: state.vehicleId,
      serviceCode: 'FUEL',
      details: { litres: 3, fuelType: state.fuelType },
      ...customerSpot,
    });

    it('403: a provider cannot ask for a quote (RolesGuard)', async () => {
      await api()
        .post('/api/requests/quote')
        .set(bearer(state.providerToken))
        .send(fuelOrder())
        .expect(403);
    });

    it('quotes 3 L of fuel: Usman is offered, price lines add up', async () => {
      const res = await api()
        .post('/api/requests/quote')
        .set(bearer(state.customerToken))
        .send(fuelOrder())
        .expect(200);
      const usman = res.body.providers.find(
        (p: { providerId: string }) => p.providerId === state.providerId,
      );
      expect(usman).toBeDefined();
      const sum = usman.price.breakdown.reduce(
        (total: number, line: { amount: number }) => total + line.amount,
        0,
      );
      expect(usman.price.total).toBeCloseTo(sum, 2);
    });

    it('books it with Usman preferred: SEARCHING, OTP and tracking link', async () => {
      const res = await api()
        .post('/api/requests')
        .set(bearer(state.customerToken))
        .send({
          ...fuelOrder(),
          address: 'F-6 Markaz, near Super Market',
          preferredProviderId: state.providerId,
        })
        .expect(201);
      expect(res.body.status).toBe('SEARCHING');
      expect(res.body.otp.code).toMatch(/^\d{4}$/);
      state.requestId = res.body.id;
      state.otp = res.body.otp.code;
      state.shareToken = res.body.shareToken;
    });

    it('409: a second active request is refused', async () => {
      await api()
        .post('/api/requests')
        .set(bearer(state.customerToken))
        .send({ ...fuelOrder(), address: 'Again' })
        .expect(409);
    });

    // Day 8: the search box of the customer's request history
    it('GET /requests/my?search= finds it by plate or address, case-insensitive', async () => {
      const search = async (text: string) =>
        (
          await api()
            .get('/api/requests/my')
            .query({ search: text })
            .set(bearer(state.customerToken))
            .expect(200)
        ).body;

      expect((await search('ict-4321')).data[0].id).toBe(state.requestId);
      expect((await search('super market')).meta.total).toBe(1);
      // % is searched as text, not as "anything"
      expect((await search('%')).meta.total).toBe(0);
    });
  });

  describe('4. Provider accepts', () => {
    it('403: the customer cannot accept a job', async () => {
      await api()
        .post(`/api/requests/${state.requestId}/accept`)
        .set(bearer(state.customerToken))
        .expect(403);
    });

    // Day 10: the offer card of the provider portal
    it('GET /requests/offers/mine: Usman sees the offer and what he would earn (Day 10)', async () => {
      const res = await api()
        .get('/api/requests/offers/mine')
        .set(bearer(state.providerToken))
        .expect(200);
      const offer = res.body.find(
        (o: { requestId: string }) => o.requestId === state.requestId,
      );
      expect(offer).toBeDefined();
      expect(offer.secondsLeft).toBeGreaterThan(0);
      const { earning } = offer;
      // The same split as the Earning row after payment: the fuel goes to
      // the pump, and commission + my share = the service part
      expect(earning.grossAmount).toBeCloseTo(offer.priceEstimate, 2);
      expect(earning.fuelAmount).toBeGreaterThan(0);
      expect(earning.commissionAmount + earning.providerAmount).toBeCloseTo(
        earning.serviceAmount,
        2,
      );
    });

    it('Usman accepts: ACCEPTED, and he does not see the OTP', async () => {
      const res = await api()
        .post(`/api/requests/${state.requestId}/accept`)
        .set(bearer(state.providerToken))
        .expect(200);
      expect(res.body.status).toBe('ACCEPTED');
      expect(res.body.otp).not.toHaveProperty('code');
    });

    it('409: accepting twice', async () => {
      await api()
        .post(`/api/requests/${state.requestId}/accept`)
        .set(bearer(state.providerToken))
        .expect(409);
    });
  });

  // Day 9: the job is ACCEPTED, so live tracking is on
  describe('4b. Live tracking (Day 9)', () => {
    const location = (token: string, body: object) =>
      api()
        .patch(`/api/requests/${state.requestId}/location`)
        .set(bearer(token))
        .send(body);
    // On Usman's way from Blue Area to F-6
    const onTheRoad = { lat: 33.7105, lng: 73.0552 };

    it('403: a customer cannot send a provider location (RolesGuard)', async () => {
      await location(state.customerToken, onTheRoad).expect(403);
    });

    it('403: another approved provider (Bilal) cannot move this job', async () => {
      const bilalToken = await tokenFor('bilal@hamraah.pk');
      const res = await location(bilalToken, onTheRoad).expect(403);
      expect(res.body.message).toBe(
        'Only the provider assigned to this job can share its location',
      );
    });

    it('400: not numbers, outside Islamabad/Rawalpindi, or a heading over 360 (DTO)', async () => {
      const token = state.providerToken;
      await location(token, { lat: '33.71', lng: 73.05 }).expect(400);
      await location(token, { lat: 31.5204, lng: 74.3587 }).expect(400); // Lahore
      await location(token, { ...onTheRoad, heading: 400 }).expect(400);
      await location(token, { ...onTheRoad, speed: 40 }).expect(400); // unknown field
    });

    it('the assigned provider (Usman): saved on the request, with distance and ETA left', async () => {
      const res = await location(state.providerToken, {
        ...onTheRoad,
        heading: 250,
      }).expect(200);
      expect(res.body).toMatchObject({
        requestId: state.requestId,
        providerId: state.providerId,
        ...onTheRoad,
        heading: 250,
        nearby: false,
        simulated: false,
      });
      expect(res.body.distanceKm).toBeGreaterThan(0);
      expect(res.body.etaMinutes).toBeGreaterThanOrEqual(1);

      // saved on the request: the customer sees it on GET /requests/:id
      const view = await api()
        .get(`/api/requests/${state.requestId}`)
        .set(bearer(state.customerToken))
        .expect(200);
      expect(view.body.provider.location).toMatchObject({
        ...onTheRoad,
        heading: 250,
        at: expect.any(String),
      });
    });

    it('GET /requests/:id/route: the line for the map, distance and ETA (offline Haversine here)', async () => {
      const res = await api()
        .get(`/api/requests/${state.requestId}/route`)
        .set(bearer(state.customerToken))
        .expect(200);
      expect(res.body).toMatchObject({
        status: 'ACCEPTED',
        customer: customerSpot,
        provider: { ...onTheRoad, heading: 250 },
        source: 'haversine',
        pathIndex: 0,
      });
      expect(res.body.path).toEqual([
        [onTheRoad.lat, onTheRoad.lng],
        [customerSpot.lat, customerSpot.lng],
      ]);
      expect(res.body.distanceKm).toBeGreaterThan(0);
    });

    it('the share page: GET /track/:token/route without a login, and without the request id', async () => {
      const res = await api()
        .get(`/api/track/${state.shareToken}/route`)
        .expect(200);
      expect(res.body.path).toHaveLength(2);
      expect(res.body).not.toHaveProperty('requestId');

      const trip = await api()
        .get(`/api/track/${state.shareToken}`)
        .expect(200);
      expect(trip.body.provider.location).toMatchObject(onTheRoad);
      expect(trip.body).toMatchObject({ nearby: false });
    });

    it('demo simulation: 403 for the customer (DEMO_MODE off), the admin drives Usman, then stops', async () => {
      await api()
        .post(`/api/requests/${state.requestId}/demo/simulate`)
        .set(bearer(state.customerToken))
        .send({})
        .expect(403);

      state.adminToken = await login('admin@hamraah.pk');
      // autoStatus false: the fuel is not paid yet, so ON_THE_WAY would be 409
      const started = await api()
        .post(`/api/requests/${state.requestId}/demo/simulate`)
        .set(bearer(state.adminToken))
        .send({ autoStatus: false })
        .expect(200);
      expect(started.body).toMatchObject({ running: true, intervalMs: 2000 });
      await api()
        .post(`/api/requests/${state.requestId}/demo/simulate`)
        .set(bearer(state.adminToken))
        .send({})
        .expect(409); // already running

      await sleep(2500); // one tick
      const view = await api()
        .get(`/api/requests/${state.requestId}`)
        .set(bearer(state.customerToken))
        .expect(200);
      expect(view.body.provider.location.lat).not.toBe(onTheRoad.lat);

      const stopped = await api()
        .delete(`/api/requests/${state.requestId}/demo/simulate`)
        .set(bearer(state.adminToken))
        .expect(200);
      expect(stopped.body).toMatchObject({ running: false, stopped: true });
      expect(view.body.status).toBe('ACCEPTED'); // autoStatus false
    });
  });

  describe('5. Payment of the fuel, then the status flow with the OTP', () => {
    const step = (status: string, extra: object = {}) =>
      api()
        .patch(`/api/requests/${state.requestId}/status`)
        .set(bearer(state.providerToken))
        .send({ status, ...extra });

    it('409: the rider cannot leave before the fuel is paid', async () => {
      await step('ON_THE_WAY').expect(409);
    });

    it('the customer pays the fuel by card (simulated gateway)', async () => {
      const res = await api()
        .post(`/api/payments/requests/${state.requestId}/pay`)
        .set(bearer(state.customerToken))
        .send({ method: 'CARD', cardNumber: '4242 4242 4242 4242' })
        .expect(201);
      expect(res.body.payment).toMatchObject({
        type: 'FUEL_PREPAY',
        status: 'PAID',
      });
    });

    it('ON_THE_WAY -> ARRIVED; skipping a step is 409', async () => {
      await step('ARRIVED').expect(409); // must be ON_THE_WAY first
      await step('ON_THE_WAY').expect(200);
      await step('ARRIVED').expect(200);
    });

    it('IN_PROGRESS needs the OTP: 409 before, 400 for a wrong one, then OK', async () => {
      await step('IN_PROGRESS').expect(409);
      const wrong = state.otp === '0000' ? '1111' : '0000';
      await api()
        .post(`/api/requests/${state.requestId}/verify-otp`)
        .set(bearer(state.providerToken))
        .send({ otp: wrong })
        .expect(400);
      await api()
        .post(`/api/requests/${state.requestId}/verify-otp`)
        .set(bearer(state.providerToken))
        .send({ otp: state.otp })
        .expect(200);
      await step('IN_PROGRESS').expect(200);
    });

    it('COMPLETED with 3 L delivered', async () => {
      const res = await step('COMPLETED', { litresDelivered: 3 }).expect(200);
      expect(res.body.status).toBe('COMPLETED');
      expect(res.body.finalPrice).toBeGreaterThan(0);
    });
  });

  describe('5b. After the job (Day 9)', () => {
    it('409: no more location updates or route once the job is COMPLETED', async () => {
      await api()
        .patch(`/api/requests/${state.requestId}/location`)
        .set(bearer(state.providerToken))
        .send({ lat: 33.7077, lng: 73.0498 })
        .expect(409);
      const res = await api()
        .get(`/api/requests/${state.requestId}/route`)
        .set(bearer(state.customerToken))
        .expect(409);
      expect(res.body.message).toBe('This trip has ended (COMPLETED)');
    });

    it('fuel receipt: another customer gets 403, the request’s customer uploads it (OCR result)', async () => {
      const receipt = join(__dirname, '../postman/sample-fuel-receipt.png');
      const aliToken = await tokenFor('ali@hamraah.pk');
      await api()
        .post(`/api/requests/${state.requestId}/fuel-receipt`)
        .set(bearer(aliToken))
        .attach('receipt', receipt)
        .expect(403);

      const res = await api()
        .post(`/api/requests/${state.requestId}/fuel-receipt`)
        .set(bearer(state.customerToken))
        .attach('receipt', receipt)
        .expect(200);
      expect(['MATCH', 'MISMATCH', 'UNREADABLE']).toContain(
        res.body.receiptCheck.status,
      );
      expect(res.body.receiptCheck).not.toHaveProperty('ocrText');
      // the test photo is not kept in backend/uploads
      await app
        .get(UploadsService)
        .deleteDocument(res.body.receiptCheck.imageUrl);
    });
  });

  describe('6. Payment of the service', () => {
    it('the service part is due, paid by card, then nothing is due (409)', async () => {
      const before = await api()
        .get(`/api/payments/requests/${state.requestId}`)
        .set(bearer(state.customerToken))
        .expect(200);
      expect(before.body.summary.nextPayment.type).toBe('SERVICE');

      const res = await api()
        .post(`/api/payments/requests/${state.requestId}/pay`)
        .set(bearer(state.customerToken))
        .send({ method: 'CARD', cardNumber: '4242 4242 4242 4242' })
        .expect(201);
      expect(res.body.summary.fullyPaid).toBe(true);

      await api()
        .post(`/api/payments/requests/${state.requestId}/pay`)
        .set(bearer(state.customerToken))
        .send({ method: 'CARD', cardNumber: '4242 4242 4242 4242' })
        .expect(409);
    });

    it('402: a declined card (custom exception)', async () => {
      await api()
        .post('/api/wallet/top-up')
        .set(bearer(state.customerToken))
        .send({
          amount: 1000,
          method: 'CARD',
          cardNumber: '4000 0000 0000 0002',
        })
        .expect(402);
    });
  });

  describe('7. Review', () => {
    it('400 for 6 stars, 201 for 5, 409 the second time', async () => {
      const url = `/api/requests/${state.requestId}/review`;
      await api()
        .post(url)
        .set(bearer(state.customerToken))
        .send({ rating: 6 })
        .expect(400);
      const res = await api()
        .post(url)
        .set(bearer(state.customerToken))
        .send({ rating: 5, comment: 'Fast and polite' })
        .expect(201);
      expect(res.body.review.rating).toBe(5);
      await api()
        .post(url)
        .set(bearer(state.customerToken))
        .send({ rating: 4 })
        .expect(409);
    });

    it('403: a provider cannot write a review', async () => {
      await api()
        .post(`/api/requests/${state.requestId}/review`)
        .set(bearer(state.providerToken))
        .send({ rating: 1 })
        .expect(403);
    });
  });

  describe('8. SOS (Day 6)', () => {
    it('adds an emergency contact for the SOS text', async () => {
      await api()
        .post('/api/users/me/emergency-contacts')
        .set(bearer(state.customerToken))
        .send({ name: 'Bilal Khan', phone: '03005556677', relation: 'BROTHER' })
        .expect(201);
    });

    it('during a new job, SOS tells the admins and the partner and returns the help', async () => {
      // a second booking, accepted by Usman (a Tariq Petroleum rider)
      const booked = await api()
        .post('/api/requests')
        .set(bearer(state.customerToken))
        .send({
          vehicleId: state.vehicleId,
          serviceCode: 'FUEL',
          details: { litres: 2, fuelType: state.fuelType },
          ...customerSpot,
          address: 'F-6 Markaz',
          preferredProviderId: state.providerId,
        })
        .expect(201);
      await api()
        .post(`/api/requests/${booked.body.id}/accept`)
        .set(bearer(state.providerToken))
        .expect(200);

      const res = await api()
        .post('/api/sos')
        .set(bearer(state.customerToken))
        .send({ ...customerSpot, message: 'Two men are following my car' })
        .expect(201);

      expect(res.body.sos).toMatchObject({
        status: 'OPEN',
        requestId: booked.body.id,
      });
      expect(
        res.body.emergencyNumbers.map((e: { number: string }) => e.number),
      ).toEqual(['1122', '130', '15']);
      expect(res.body.mapsUrl).toBe(
        'https://www.google.com/maps/search/?api=1&query=33.7077,73.0498',
      );
      expect(res.body.shareUrl).toMatch(/\/api\/track\/.+/);
      expect(res.body.notified).toEqual({ admins: true, partner: true });
      expect(res.body.contactMessages).toHaveLength(1);
      expect(res.body.contactMessages[0].text).toContain(res.body.mapsUrl);
      expect(res.body.contactMessages[0].whatsappUrl).toContain(
        'wa.me/923005556677',
      );
      state.sosId = res.body.sos.id;

      // the customer cancels that second job (still before ON_THE_WAY)
      await api()
        .post(`/api/requests/${booked.body.id}/cancel`)
        .set(bearer(state.customerToken))
        .send({ reason: 'Safe now, going home' })
        .expect(200);
    });

    it('the partner (Tariq) got an SOS notification', async () => {
      state.partnerToken = await login('tariq@hamraah.pk');
      const res = await api()
        .get('/api/notifications/me')
        .set(bearer(state.partnerToken))
        .expect(200);
      expect(
        res.body.data.some((n: { type: string }) => n.type === 'SOS'),
      ).toBe(true);
    });

    it('400 outside the service area, 403 for a provider', async () => {
      await api()
        .post('/api/sos')
        .set(bearer(state.customerToken))
        .send({ lat: 31.5204, lng: 74.3587 })
        .expect(400);
      await api()
        .post('/api/sos')
        .set(bearer(state.providerToken))
        .send(customerSpot)
        .expect(403);
    });

    it('ADMIN lists the OPEN alert and resolves it; twice is 409; a customer gets 403', async () => {
      // Day 9: the admin already logged in in part 4b (5 logins a minute)
      state.adminToken ||= await login('admin@hamraah.pk');
      const list = await api()
        .get('/api/admin/sos?status=OPEN')
        .set(bearer(state.adminToken))
        .expect(200);
      expect(list.body.data.map((s: { id: string }) => s.id)).toContain(
        state.sosId,
      );

      await api()
        .get('/api/admin/sos')
        .set(bearer(state.customerToken))
        .expect(403);

      const resolved = await api()
        .patch(`/api/admin/sos/${state.sosId}/resolve`)
        .set(bearer(state.adminToken))
        .send({ note: 'Called the customer, she is safe' })
        .expect(200);
      expect(resolved.body).toMatchObject({
        status: 'RESOLVED',
        resolutionNote: 'Called the customer, she is safe',
      });
      await api()
        .patch(`/api/admin/sos/${state.sosId}/resolve`)
        .set(bearer(state.adminToken))
        .send({})
        .expect(409);
    });
  });

  describe('9. Voice intent (Day 6)', () => {
    it('Roman Urdu: petrol, 3 litres, a place (keyword rules)', async () => {
      const res = await api()
        .post('/api/ai/voice-intent')
        .set(bearer(state.customerToken))
        .send({
          text: 'Mera petrol khatam ho gaya hai, 3 litre chahiye, F-7 Markaz ke paas',
          lang: 'ur',
        })
        .expect(200);
      expect(res.body).toMatchObject({
        serviceCode: 'FUEL',
        litres: 3,
        placeText: 'F-7 Markaz',
        provider: 'rules',
      });
    });

    it('400 for a wrong lang, 403 for a provider', async () => {
      await api()
        .post('/api/ai/voice-intent')
        .set(bearer(state.customerToken))
        .send({ text: 'petrol', lang: 'fr' })
        .expect(400);
      await api()
        .post('/api/ai/voice-intent')
        .set(bearer(state.providerToken))
        .send({ text: 'petrol', lang: 'en' })
        .expect(403);
    });
  });

  // Day 10: the routes added for the provider portal
  describe('10. Provider portal (Day 10)', () => {
    // Danish is a seeded PENDING provider (an admin has not approved him)
    let danishToken = '';
    beforeAll(async () => {
      danishToken = await tokenFor('danish@hamraah.pk');
    });
    const png = join(__dirname, '../postman/sample-fuel-receipt.png');

    it('GET /providers/me/jobs: Usman’s jobs, with the status filter and the search box', async () => {
      const all = await api()
        .get('/api/providers/me/jobs')
        .set(bearer(state.providerToken))
        .expect(200);
      const ids = all.body.data.map((job: { id: string }) => job.id);
      expect(ids).toContain(state.requestId);
      expect(all.body.meta.total).toBeGreaterThanOrEqual(2); // + the SOS job

      const done = await api()
        .get('/api/providers/me/jobs')
        .query({ status: 'COMPLETED', search: 'ict-4321' })
        .set(bearer(state.providerToken))
        .expect(200);
      // the SOS job has the same plate but was CANCELLED
      expect(done.body.data.map((job: { id: string }) => job.id)).toEqual([
        state.requestId,
      ]);
      // a provider sees the customer's name in the list, not the phone
      expect(done.body.data[0].customer).not.toHaveProperty('phone');
    });

    it('403: a PENDING provider has no job list or stats yet (ApprovedGuard)', async () => {
      await api()
        .get('/api/providers/me/jobs')
        .set(bearer(danishToken))
        .expect(403);
      await api()
        .get('/api/providers/me/stats')
        .set(bearer(danishToken))
        .expect(403);
    });

    it('GET /providers/me/stats: acceptance rate, jobs done today, no running job', async () => {
      const res = await api()
        .get('/api/providers/me/stats')
        .set(bearer(state.providerToken))
        .expect(200);
      expect(res.body.offers.accepted).toBeGreaterThanOrEqual(2);
      expect(res.body.offers.acceptanceRate).toBeGreaterThan(0);
      expect(res.body.offers.acceptanceRate).toBeLessThanOrEqual(100);
      expect(res.body.today.completedJobs).toBeGreaterThanOrEqual(1);
      expect(res.body.activeJob).toBeNull(); // the SOS job was cancelled
    });

    it('GET /providers/me/earnings: one bar per day, the bars add up, the all-time balance', async () => {
      const res = await api()
        .get('/api/providers/me/earnings')
        .query({ period: 'week' })
        .set(bearer(state.providerToken))
        .expect(200);
      expect(res.body.daily).toHaveLength(8); // a rolling week = 8 dates
      const jobs = res.body.daily.reduce(
        (sum: number, day: { jobs: number }) => sum + day.jobs,
        0,
      );
      expect(jobs).toBe(res.body.totals.jobs);
      expect(res.body.allTime.jobs).toBeGreaterThanOrEqual(
        res.body.totals.jobs,
      );
    });

    it('typed documents: 400 for an unknown type or a PDF photo, then the CNIC front is saved', async () => {
      await api()
        .post('/api/providers/me/documents')
        .query({ type: 'SELFIE' })
        .set(bearer(danishToken))
        .attach('document', png)
        .expect(400);
      // A real (tiny) PDF: the file type is read from its first bytes
      const pdf = Buffer.from(
        '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n',
        'latin1',
      );
      const photo = await api()
        .post('/api/providers/me/documents')
        .query({ type: 'PHOTO' })
        .set(bearer(danishToken))
        .attach('document', pdf, 'photo.pdf')
        .expect(400);
      expect(photo.body.message).toMatch(/photo must be/i);

      const res = await api()
        .post('/api/providers/me/documents')
        .query({ type: 'CNIC_FRONT' })
        .set(bearer(danishToken))
        .attach('document', png)
        .expect(201);
      expect(res.body.documents.CNIC_FRONT).toMatch(
        /^\/uploads\/provider-.+\.png$/,
      );
      expect(res.body.verificationStatus).toBe('PENDING');
      // the test file is not kept in backend/uploads
      await app
        .get(UploadsService)
        .deleteDocument(res.body.documents.CNIC_FRONT);
    });

    it('PATCH /providers/me: vehicle details, the plate cleaned up like a car’s', async () => {
      await api()
        .patch('/api/providers/me')
        .set(bearer(danishToken))
        .send({ vehicleNumber: '12' })
        .expect(400);
      const res = await api()
        .patch('/api/providers/me')
        .set(bearer(danishToken))
        .send({ vehicleNumber: ' ict 5678 ', vehicleModel: ' Honda CD 70 ' })
        .expect(200);
      expect(res.body).toMatchObject({
        vehicleNumber: 'ICT-5678',
        vehicleModel: 'Honda CD 70',
      });
    });
  });
  describe('11. Partner and admin portals (Day 11)', () => {
    // Asad's petrol pump (Go Petroleum I-10) is seeded PENDING
    let pendingPartnerToken = '';
    beforeAll(async () => {
      pendingPartnerToken = await tokenFor('asad@hamraah.pk');
    });
    const fuelSettingKey = () => `FUEL_PRICE_${state.fuelType}`;

    it('job filters: ?service= works for providers (was 400) and partners, with dates', async () => {
      await api()
        .get('/api/providers/me/jobs')
        .query({ service: 'FUEL' })
        .set(bearer(state.providerToken))
        .expect(200);
      // Day 12B fix: the server reads from/to as PAKISTAN dates. The UTC
      // date (toISOString) is still "yesterday" from 00:00 to 05:00 PKT,
      // which made this test fail every night.
      const today = pktDateKey(new Date());
      const fuel = await api()
        .get('/api/partners/me/requests')
        .query({ service: 'fuel', from: '2026-01-01', to: today })
        .set(bearer(state.partnerToken))
        .expect(200);
      expect(fuel.body.data.map((row: { id: string }) => row.id)).toContain(
        state.requestId,
      );
      const tyre = await api()
        .get('/api/partners/me/requests')
        .query({ service: 'TYRE' })
        .set(bearer(state.partnerToken))
        .expect(200);
      expect(tyre.body.data).toHaveLength(0);
      await api()
        .get('/api/partners/me/requests')
        .query({ from: '2026-12-31', to: '2026-12-01' })
        .set(bearer(state.partnerToken))
        .expect(400);
    });

    it('the partner of the rider downloads the invoice without the customer contact; another partner gets 403', async () => {
      const res = await api()
        .get(`/api/requests/${state.requestId}/invoice`)
        .set(bearer(state.partnerToken))
        .expect(200);
      expect(res.headers['content-type']).toContain('application/pdf');
      const other = await tokenFor('nadeem@hamraah.pk'); // Shell F-8, not his rider
      await api()
        .get(`/api/requests/${state.requestId}/invoice`)
        .set(bearer(other))
        .expect(403);
    });

    it('GET /partners/me/earnings: a daily bar per date that adds up', async () => {
      const res = await api()
        .get('/api/partners/me/earnings')
        .query({ period: 'week' })
        .set(bearer(state.partnerToken))
        .expect(200);
      expect(res.body.daily).toHaveLength(8);
      const jobs = res.body.daily.reduce(
        (sum: number, day: { jobs: number }) => sum + day.jobs,
        0,
      );
      expect(jobs).toBe(res.body.totals.jobs);
      expect(res.body.totals.jobs).toBeGreaterThanOrEqual(1);
    });

    it('a PENDING partner sees the business and fixes its services, but no work routes (403)', async () => {
      const me = await api()
        .get('/api/partners/me')
        .set(bearer(pendingPartnerToken))
        .expect(200);
      expect(me.body.verificationStatus).toBe('PENDING');
      expect(me.body.services.map((s: { code: string }) => s.code)).toEqual([
        'FUEL',
      ]);
      await api()
        .get('/api/partners/me/providers')
        .set(bearer(pendingPartnerToken))
        .expect(403);
      const wrong = await api()
        .patch('/api/partners/me')
        .set(bearer(pendingPartnerToken))
        .send({ services: ['MECHANIC'] })
        .expect(400);
      expect(wrong.body.message).toContain(
        'A petrol pump cannot offer MECHANIC',
      );
      const res = await api()
        .patch('/api/partners/me')
        .set(bearer(pendingPartnerToken))
        .send({ services: ['fuel', 'TYRE'] })
        .expect(200);
      expect(
        res.body.services.map((s: { code: string }) => s.code).sort(),
      ).toEqual(['FUEL', 'TYRE']);
    });

    it('admin pricing: a new fuel price is used by the next quote; 400 out of range; 403 for a customer', async () => {
      const list = await api()
        .get('/api/admin/settings')
        .set(bearer(state.adminToken))
        .expect(200);
      expect(list.body).toHaveLength(9);
      const old = list.body.find(
        (row: { key: string }) => row.key === fuelSettingKey(),
      );
      expect(old.rule).toMatchObject({ min: 50, max: 1000 });

      await api()
        .patch('/api/admin/settings')
        .set(bearer(state.adminToken))
        .send({ values: [{ key: fuelSettingKey(), value: 5 }] })
        .expect(400);
      await api()
        .patch('/api/admin/settings')
        .set(bearer(state.customerToken))
        .send({ values: [{ key: fuelSettingKey(), value: 300 }] })
        .expect(403);
      await api()
        .patch('/api/admin/settings')
        .set(bearer(state.adminToken))
        .send({ values: [{ key: fuelSettingKey(), value: 300 }] })
        .expect(200);

      try {
        const quote = await api()
          .post('/api/requests/quote')
          .set(bearer(state.customerToken))
          .send({
            vehicleId: state.vehicleId,
            serviceCode: 'FUEL',
            details: { litres: 3, fuelType: state.fuelType },
            ...customerSpot,
          })
          .expect(200);
        const fuelLine = quote.body.providers[0].price.breakdown.find(
          (line: { code: string }) => line.code === 'FUEL',
        );
        expect(fuelLine).toMatchObject({ unitPrice: 300, amount: 900 });
      } finally {
        // put the seeded price back for the rest of the run
        await api()
          .patch('/api/admin/settings')
          .set(bearer(state.adminToken))
          .send({ values: [{ key: fuelSettingKey(), value: old.value }] })
          .expect(200);
      }
    });

    it('admin service prices: PATCH a base fee (ParseEnumPipe on :code)', async () => {
      const all = await api()
        .get('/api/admin/service-types')
        .set(bearer(state.adminToken))
        .expect(200);
      const tyre = all.body.find(
        (row: { code: string }) => row.code === 'TYRE',
      );
      await api()
        .patch('/api/admin/service-types/PIZZA')
        .set(bearer(state.adminToken))
        .send({ baseFee: 100 })
        .expect(400);
      const res = await api()
        .patch('/api/admin/service-types/TYRE')
        .set(bearer(state.adminToken))
        .send({ baseFee: tyre.baseFee + 50 })
        .expect(200);
      expect(res.body.baseFee).toBe(tyre.baseFee + 50);
      await api()
        .patch('/api/admin/service-types/TYRE')
        .set(bearer(state.adminToken))
        .send({ baseFee: tyre.baseFee })
        .expect(200);
    });

    it("GET /admin/dashboard: 7 bars, today's completions, service mix and top providers", async () => {
      const res = await api()
        .get('/api/admin/dashboard')
        .set(bearer(state.adminToken))
        .expect(200);
      expect(res.body.last7Days).toHaveLength(7);
      expect(res.body.requests.completedToday).toBeGreaterThanOrEqual(1);
      expect(res.body.openSos).toBe(0); // resolved in step 8
      expect(
        res.body.serviceMix.map((row: { code: string }) => row.code),
      ).toContain('FUEL');
      expect(
        res.body.topProviders.map((row: { id: string }) => row.id),
      ).toContain(state.providerId);
    });

    it('admin cancels a stuck request: no fee, a support note, 409 twice; live map list', async () => {
      const booked = await api()
        .post('/api/requests')
        .set(bearer(state.customerToken))
        .send({
          vehicleId: state.vehicleId,
          serviceCode: 'FUEL',
          details: { litres: 2, fuelType: state.fuelType },
          ...customerSpot,
          address: 'Stuck test, F-6',
          preferredProviderId: state.providerId,
        })
        .expect(201);
      await api()
        .post(`/api/requests/${booked.body.id}/accept`)
        .set(bearer(state.providerToken))
        .expect(200);

      // "live" is matched before ":id" (no ParseUUIDPipe 400)
      const live = await api()
        .get('/api/admin/requests/live')
        .set(bearer(state.adminToken))
        .expect(200);
      const onMap = live.body.find(
        (row: { id: string }) => row.id === booked.body.id,
      );
      expect(onMap).toMatchObject({
        status: 'ACCEPTED',
        lat: customerSpot.lat,
      });
      expect(onMap.customer).not.toHaveProperty('phone');

      await api()
        .post(`/api/admin/requests/${booked.body.id}/cancel`)
        .set(bearer(state.customerToken))
        .send({ reason: 'Not mine to do' })
        .expect(403);
      const res = await api()
        .post(`/api/admin/requests/${booked.body.id}/cancel`)
        .set(bearer(state.adminToken))
        .send({ reason: 'Rider stopped answering' })
        .expect(200);
      expect(res.body.status).toBe('CANCELLED');
      expect(res.body.cancellation.fee).toBe(0); // ACCEPTED, but no fee
      expect(res.body.cancellation.reason).toBe(
        'Cancelled by Hamraah support: Rider stopped answering',
      );
      await api()
        .post(`/api/admin/requests/${booked.body.id}/cancel`)
        .set(bearer(state.adminToken))
        .send({ reason: 'Again' })
        .expect(409);
    });

    it('GET /admin/reviews: full names for the admin, star filter; 403 for a customer', async () => {
      const res = await api()
        .get('/api/admin/reviews')
        .query({ rating: 5 })
        .set(bearer(state.adminToken))
        .expect(200);
      const mine = res.body.data.find(
        (row: { request: { id: string } }) =>
          row.request.id === state.requestId,
      );
      expect(mine).toMatchObject({
        rating: 5,
        provider: { id: state.providerId },
        request: { service: { code: 'FUEL' } },
      });
      expect(mine.customer.name).toContain(' '); // full name, not first name
      await api()
        .get('/api/admin/reviews')
        .set(bearer(state.customerToken))
        .expect(403);
    });
  });

  describe('12. Warning-light detector (Day 12)', () => {
    it('GET /warning-lights/status: MODEL_NOT_TRAINED from the ML service; 403 for a provider', async () => {
      const res = await api()
        .get('/api/warning-lights/status')
        .set(bearer(state.customerToken))
        .expect(200);
      expect(res.body).toMatchObject({
        status: 'MODEL_NOT_TRAINED',
        classes: [],
        knownLights: 14,
      });
      await api()
        .get('/api/warning-lights/status')
        .set(bearer(state.providerToken))
        .expect(403);
    });

    it('GET /warning-lights/guide: 14 lights, worst first, without the internal aliases', async () => {
      const res = await api()
        .get('/api/warning-lights/guide')
        .set(bearer(state.customerToken))
        .expect(200);
      expect(res.body).toHaveLength(14);
      expect(res.body[0].severity).toBe('STOP_NOW');
      expect(res.body[0]).not.toHaveProperty('aliases');
    });

    it('POST /warning-lights/scan: ParseFilePipe refuses no file, a fake PNG and over 5 MB (the ML service never sees them)', async () => {
      fakeMl.lastUpload = null;
      const none = await api()
        .post('/api/warning-lights/scan')
        .set(bearer(state.customerToken))
        .expect(400);
      expect(none.body.message).toMatch(/file is required/i);

      const fake = await api()
        .post('/api/warning-lights/scan')
        .set(bearer(state.customerToken))
        .attach('image', Buffer.from('I am a text file'), 'dashboard.png')
        .expect(400);
      expect(fake.body.message).toBe(
        'Only JPG, PNG or WEBP photos are allowed',
      );

      const big = Buffer.concat([TINY_PNG, Buffer.alloc(5 * 1024 * 1024)]);
      const tooBig = await api()
        .post('/api/warning-lights/scan')
        .set(bearer(state.customerToken))
        .attach('image', big, 'dashboard.png')
        .expect(400);
      expect(tooBig.body.message).toBe('The photo must be 5 MB or smaller');

      await api()
        .post('/api/warning-lights/scan')
        .set(bearer(state.providerToken))
        .attach('image', TINY_PNG, 'dashboard.png')
        .expect(403);
      expect(fakeMl.lastUpload).toBeNull();
    });

    it('model not trained yet: 503 with a friendly message, nothing saved', async () => {
      const res = await api()
        .post('/api/warning-lights/scan')
        .set(bearer(state.customerToken))
        .attach('image', TINY_PNG, 'dashboard.png')
        .expect(503);
      expect(res.body.message).toMatch(/not trained yet/);
      const history = await api()
        .get('/api/warning-lights/scans')
        .set(bearer(state.customerToken))
        .expect(200);
      expect(history.body.meta.total).toBe(0);
    });

    it('model ready: lights explained worst first, a service suggested, the scan in MY history only', async () => {
      fakeMl.mode = 'ready';
      const res = await api()
        .post('/api/warning-lights/scan')
        .set(bearer(state.customerToken))
        .attach('image', TINY_PNG, 'dashboard.png')
        .expect(201);
      // the photo went to the ML service as a multipart upload
      expect(fakeMl.lastUpload?.contentType).toMatch(/^multipart\/form-data/);
      expect(fakeMl.lastUpload?.bytes).toBeGreaterThan(TINY_PNG.length);

      expect(res.body.severity).toBe('STOP_NOW');
      expect(res.body.lights.map((l: { key: string }) => l.key)).toEqual([
        'COOLANT_TEMPERATURE',
        'LOW_FUEL',
      ]);
      // Day 12B: 3 boxes came back, the digit "7" is not shown or saved
      expect(res.body.detections).toHaveLength(2);
      expect(
        res.body.detections.map((d: { class: string }) => d.class),
      ).not.toContain('7');
      expect(res.body.suggestedService).toMatchObject({
        code: 'MECHANIC',
        details: { problem: 'OVERHEATING' },
      });
      expect(res.body.explanation.provider).toBe('rules'); // no Gemini key here
      expect(res.body.image).toEqual({ width: 64, height: 64 });

      const mine = await api()
        .get('/api/warning-lights/scans')
        .set(bearer(state.customerToken))
        .expect(200);
      expect(mine.body.meta.total).toBe(1);
      expect(mine.body.data[0]).toMatchObject({
        id: res.body.id,
        severity: 'STOP_NOW',
        suggestedService: 'MECHANIC',
      });
      const aliToken = await tokenFor('ali@hamraah.pk');
      const others = await api()
        .get('/api/warning-lights/scans')
        .set(bearer(aliToken))
        .expect(200);
      expect(others.body.meta.total).toBe(0);
    });

    it('Day 12B: status of a ready model lists its classes without the digits', async () => {
      const res = await api()
        .get('/api/warning-lights/status')
        .set(bearer(state.customerToken))
        .expect(200);
      expect(res.body).toMatchObject({
        status: 'READY',
        classes: ['Engine Overheating', 'low_fuel'],
      });
    });
  });

  describe('13. Hardening: helmet, CORS, validation, errors (Day 13)', () => {
    // The frontend origin(s) from CORS_ORIGINS (default http://localhost:5173)
    const frontendOrigins = () =>
      parseCorsOrigins(app.get(ConfigService).get<string>('CORS_ORIGINS'));

    it('helmet on API answers: nosniff, no framing, a CSP, no X-Powered-By', async () => {
      const res = await api().get('/api/health').expect(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(res.headers['content-security-policy']).toContain(
        "default-src 'self'",
      );
      // plain http on localhost: no forced upgrade to https (Swagger)
      expect(res.headers['content-security-policy']).not.toContain(
        'upgrade-insecure-requests',
      );
      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it('uploads: the frontend may show them in an <img> and an <iframe>', async () => {
      // A real file in backend/uploads, served like a provider's document
      const name = `e2e-headers-${Date.now()}.pdf`;
      const file = join(UPLOADS_DIR, name);
      await mkdir(UPLOADS_DIR, { recursive: true });
      await writeFile(file, '%PDF-1.4\n%e2e header check\n');
      try {
        const res = await api().get(`/uploads/${name}`).expect(200);
        expect(res.headers['content-type']).toBe('application/pdf');
        expect(res.headers['x-content-type-options']).toBe('nosniff');
        expect(res.headers['cross-origin-resource-policy']).toBe(
          'cross-origin',
        );
        expect(res.headers['x-frame-options']).toBeUndefined();
        expect(res.headers['content-security-policy']).toBe(
          `frame-ancestors 'self' ${frontendOrigins().join(' ')}`,
        );
      } finally {
        await unlink(file); // the test file is not kept in backend/uploads
      }
    });

    it('CORS: the frontend may read answers, another website may not', async () => {
      const [frontend] = frontendOrigins();
      const allowed = await api()
        .get('/api/service-types')
        .set('Origin', frontend)
        .expect(200);
      expect(allowed.headers['access-control-allow-origin']).toBe(frontend);
      expect(allowed.headers['access-control-allow-credentials']).toBe('true');

      const other = await api()
        .get('/api/service-types')
        .set('Origin', 'https://evil.example')
        .expect(200);
      expect(other.headers['access-control-allow-origin']).toBeUndefined();

      // The browser's "may I?" question before a POST with a JSON body
      const preflight = await api()
        .options('/api/auth/login')
        .set('Origin', frontend)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type,authorization')
        .expect(204);
      expect(preflight.headers['access-control-allow-origin']).toBe(frontend);
    });

    it('ValidationPipe: a customer cannot make themself ADMIN by sending role', async () => {
      const res = await api()
        .patch('/api/users/me')
        .set(bearer(state.customerToken))
        .send({ city: 'Islamabad', role: 'ADMIN' })
        .expect(400);
      expect(res.body.message).toContain('property role should not exist');
    });

    it('error answers have exactly 4 fields: no stack trace, no internals', async () => {
      const res = await api()
        .get('/api/requests/not-a-uuid')
        .set(bearer(state.customerToken))
        .expect(400);
      expect(Object.keys(res.body).sort()).toEqual([
        'message',
        'path',
        'statusCode',
        'timestamp',
      ]);
      expect(JSON.stringify(res.body)).not.toMatch(/\.ts:\d+|node_modules/);
    });
  });

  // Day 14: `npm run seed:demo` adds the showcase on top of the normal demo
  // data. It runs LAST here, because it adds running jobs and new customers
  // that the earlier steps do not expect.
  describe('14. Demo data for the viva (Day 14)', () => {
    const tables = [
      'users',
      'service_requests',
      'request_offers',
      'request_status_history',
      'payments',
      'earnings',
      'reviews',
      'sos_alerts',
      'warning_scans',
      'notifications',
    ];
    const countRows = async () => {
      const dataSource = app.get(DataSource);
      const counts: Record<string, number> = {};
      for (const table of tables) {
        const [row] = await dataSource.query<{ n: number }[]>(
          `SELECT COUNT(*)::int AS n FROM "${table}"`,
        );
        counts[table] = row.n;
      }
      return counts;
    };

    it('seed:demo adds a job in every status, and running it again adds nothing', async () => {
      const { seedShowcase } = jest.requireActual<
        typeof import('../src/database/seed-showcase')
      >('../src/database/seed-showcase');
      const before = await countRows();
      await seedShowcase(app);
      const once = await countRows();
      await seedShowcase(app); // idempotent: found by share token / demoId
      expect(await countRows()).toEqual(once);

      expect(once.users - before.users).toBe(5);
      expect(once.service_requests - before.service_requests).toBe(10);
      expect(once.sos_alerts - before.sos_alerts).toBe(3);
      expect(once.warning_scans - before.warning_scans).toBe(3);

      const statuses = await app
        .get(DataSource)
        .query<{ status: string }[]>(
          `SELECT DISTINCT status FROM service_requests WHERE "shareToken" LIKE 'demo-%'`,
        );
      expect(statuses.map((row) => row.status).sort()).toEqual(
        [
          'ACCEPTED',
          'ARRIVED',
          'CANCELLED',
          'COMPLETED',
          'IN_PROGRESS',
          'ON_THE_WAY',
          'SEARCHING',
        ].sort(),
      );
    });

    it('the showcase is real data for the API: SOS, receipts, live trip, scans', async () => {
      const admin = await tokenFor('admin@hamraah.pk');
      const sos = await api()
        .get('/api/admin/sos?status=OPEN')
        .set(bearer(admin))
        .expect(200);
      expect(
        sos.body.data.map((alert: { message: string }) => alert.message),
      ).toContain(
        'Steam is coming from the engine and I am alone on IJP Road. Please hurry.',
      );

      for (const receipt of ['MATCH', 'MISMATCH', 'UNREADABLE']) {
        const list = await api()
          .get(`/api/admin/requests?receipt=${receipt}`)
          .set(bearer(admin))
          .expect(200);
        expect(list.body.meta.total).toBeGreaterThanOrEqual(1);
      }

      // The public share page of the job that is ON_THE_WAY has the rider
      const trip = await api()
        .get('/api/track/demo-zainab-mechanic-on-the-way')
        .expect(200);
      expect(trip.body.provider.location).toMatchObject({
        lat: 33.6717,
        lng: 73.0721,
      });

      // Ayesha's scan history: the recorded model answers, matched to lights
      const scans = await api()
        .get('/api/warning-lights/scans')
        .set(bearer(await tokenFor('ayesha@hamraah.pk')))
        .expect(200);
      const suggested = scans.body.data.map(
        (scan: { suggestedService: string | null }) => scan.suggestedService,
      );
      expect(suggested).toEqual(expect.arrayContaining(['BATTERY', 'TYRE']));
    });

    // UI round "3D charts": the seed's 30-day history (seed-history.ts), so
    // "Requests per day" has a bar on EVERY day, not only on the seed day
    it('the history spreads the jobs over the last 7 and 30 days, and a second run adds nothing', async () => {
      const { seedHistory } = jest.requireActual<
        typeof import('../src/database/seed-history')
      >('../src/database/seed-history');
      const before = await countRows();
      const { jobs } = await seedHistory(app);
      const once = await countRows();
      await seedHistory(app); // idempotent: found by share token history-<key>
      expect(await countRows()).toEqual(once);
      expect(once.service_requests - before.service_requests).toBe(jobs);
      expect(once.users - before.users).toBe(3); // one waiting customer per open job

      const dashboard = await api()
        .get('/api/admin/dashboard')
        .set(bearer(await tokenFor('admin@hamraah.pk')))
        .expect(200);
      const days = dashboard.body.last7Days as {
        total: number;
        completed: number;
        cancelled: number;
      }[];
      // every day of the last week has bookings and finished jobs, the
      // counts differ from day to day, and most days also have a cancellation
      expect(days).toHaveLength(7);
      expect(days.every((day) => day.total > 0 && day.completed > 0)).toBe(
        true,
      );
      expect(new Set(days.map((day) => day.total)).size).toBeGreaterThanOrEqual(
        5,
      );
      expect(
        days.filter((day) => day.cancelled > 0).length,
      ).toBeGreaterThanOrEqual(5);
      // the service mix (last 30 days) has all five services
      expect(
        dashboard.body.serviceMix
          .map((row: { code: string }) => row.code)
          .sort(),
      ).toEqual(['BATTERY', 'FUEL', 'MECHANIC', 'TOWING', 'TYRE']);
    });
  });

  // UI round "professional tables": every list sends `counts` (rows per
  // value of its main filter, for the chips) and the request and user lists
  // can be sorted by a whitelisted column (?sort=&order=). Runs last, on the
  // showcase + 30-day history data seeded by block 14.
  describe('15. Sortable lists and filter counts (UI round)', () => {
    type Row = {
      id: string;
      status: string;
      createdAt: string;
      service: { name: string };
      finalPrice: string | number | null;
      priceEstimate: string | number;
      customer?: { name: string };
    };
    const STATUS_ORDER = [
      'REQUESTED',
      'SEARCHING',
      'ACCEPTED',
      'ON_THE_WAY',
      'ARRIVED',
      'IN_PROGRESS',
      'COMPLETED',
      'CANCELLED',
    ];
    const price = (row: Row) => Number(row.finalPrice ?? row.priceEstimate);
    const sumOf = (counts: Record<string, number>) =>
      Object.entries(counts)
        .filter(([key]) => key !== 'all')
        .reduce((total, [, value]) => total + value, 0);
    let admin = '';
    const adminList = async (query: Record<string, string | number>) =>
      (
        await api()
          .get('/api/admin/requests')
          .query(query)
          .set(bearer(admin))
          .expect(200)
      ).body as {
        data: Row[];
        meta: { total: number };
        counts: Record<string, number>;
      };

    beforeAll(async () => {
      admin = await tokenFor('admin@hamraah.pk');
    });

    it('counts: one number per status, the sum is the total, and the status filter leaves them alone', async () => {
      const all = await adminList({ limit: 5 });
      expect(Object.keys(all.counts).sort()).toEqual(
        [...STATUS_ORDER, 'all'].sort(),
      );
      expect(all.counts.all).toBe(all.meta.total);
      expect(sumOf(all.counts)).toBe(all.meta.total);
      expect(all.counts.COMPLETED).toBeGreaterThan(0);

      const completed = await adminList({ status: 'COMPLETED', limit: 5 });
      expect(completed.counts).toEqual(all.counts); // faceted: not filtered by itself
      expect(completed.meta.total).toBe(all.counts.COMPLETED);
      expect(completed.data.every((row) => row.status === 'COMPLETED')).toBe(
        true,
      );

      // the other filters DO change the numbers (here: one service)
      const fuel = await adminList({ service: 'FUEL', limit: 5 });
      expect(fuel.counts.all).toBe(fuel.meta.total);
      expect(fuel.counts.all).toBeLessThan(all.counts.all);
    });

    it('sort=price: ascending and descending, and two pages never share a row', async () => {
      const up = await adminList({ sort: 'price', order: 'asc', limit: 40 });
      const prices = up.data.map(price);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));

      const down = await adminList({ sort: 'price', order: 'desc', limit: 40 });
      const downPrices = down.data.map(price);
      expect(downPrices).toEqual([...downPrices].sort((a, b) => b - a));
      expect(downPrices[0]).toBeGreaterThanOrEqual(prices[prices.length - 1]);

      const page1 = await adminList({ sort: 'price', limit: 10, page: 1 });
      const page2 = await adminList({ sort: 'price', limit: 10, page: 2 });
      const ids = new Set(page1.data.map((row) => row.id));
      expect(page2.data.some((row) => ids.has(row.id))).toBe(false);
    });

    it('sort=status follows the life cycle, sort=service the service name, default = newest first', async () => {
      const byStatus = await adminList({
        sort: 'status',
        order: 'asc',
        limit: 100,
      });
      const steps = byStatus.data.map((row) =>
        STATUS_ORDER.indexOf(row.status),
      );
      expect(steps).toEqual([...steps].sort((a, b) => a - b));

      const byService = await adminList({
        sort: 'service',
        order: 'asc',
        limit: 100,
      });
      const names = byService.data.map((row) => row.service.name);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));

      const newest = await adminList({ limit: 20 });
      const times = newest.data.map((row) => new Date(row.createdAt).getTime());
      expect(times).toEqual([...times].sort((a, b) => b - a));
    });

    it('an unknown sort column or order is refused with 400 (whitelist)', async () => {
      const bad = await api()
        .get('/api/admin/requests?sort=otpCode')
        .set(bearer(admin))
        .expect(400);
      expect(JSON.stringify(bad.body.message)).toContain('sort must be one of');
      await api()
        .get('/api/admin/requests?order=up')
        .set(bearer(admin))
        .expect(400);
      await api()
        .get('/api/users?sort=passwordHash')
        .set(bearer(admin))
        .expect(400);
    });

    it('search finds a request by its short number (#1B9D6BCD) and by the customer name', async () => {
      const [first] = (await adminList({ limit: 1 })).data;
      const short = `#${first.id.slice(0, 8).toUpperCase()}`;
      const byId = await adminList({ search: short, limit: 10 });
      expect(byId.data.map((row) => row.id)).toContain(first.id);

      const name = first.customer!.name;
      const byName = await adminList({ search: name, limit: 100 });
      expect(byName.meta.total).toBeGreaterThanOrEqual(1);
      expect(
        byName.data.every(
          (row) =>
            row.customer?.name === name ||
            JSON.stringify(row).toLowerCase().includes(name.toLowerCase()),
        ),
      ).toBe(true);
    });

    it("the customer's own list takes the date presets (?from=&to=) and sends counts", async () => {
      const ayesha = await tokenFor('ayesha@hamraah.pk');
      const today = new Date(Date.now() + 5 * 3_600_000)
        .toISOString()
        .slice(0, 10);
      const weekAgo = new Date(Date.now() + 5 * 3_600_000 - 6 * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const res = await api()
        .get('/api/requests/my')
        .query({ from: weekAgo, to: today, sort: 'price', order: 'desc' })
        .set(bearer(ayesha))
        .expect(200);
      expect(res.body.counts.all).toBe(res.body.meta.total);
      const start = new Date(`${weekAgo}T00:00:00+05:00`).getTime();
      for (const row of res.body.data as Row[]) {
        expect(new Date(row.createdAt).getTime()).toBeGreaterThanOrEqual(start);
      }
    });

    it('users, approvals, reviews and SOS send their own counts', async () => {
      const users = await api()
        .get('/api/users?role=PROVIDER&sort=name&order=asc')
        .set(bearer(admin))
        .expect(200);
      expect(users.body.meta.total).toBe(users.body.counts.PROVIDER);
      expect(users.body.counts.all).toBe(sumOf(users.body.counts));
      expect(Object.keys(users.body.counts)).toEqual(
        expect.arrayContaining(['CUSTOMER', 'PROVIDER', 'PARTNER', 'ADMIN']),
      );

      // GET /users/:id (the drawer of a deep link), admin only
      const someone = users.body.data[0] as { id: string; name: string };
      const one = await api()
        .get(`/api/users/${someone.id}`)
        .set(bearer(admin))
        .expect(200);
      expect(one.body).toMatchObject({ id: someone.id, name: someone.name });
      expect(one.body.passwordHash).toBeUndefined();
      await api()
        .get(`/api/users/${someone.id}`)
        .set(bearer(await tokenFor('ayesha@hamraah.pk')))
        .expect(403);
      await api().get('/api/users/not-a-uuid').set(bearer(admin)).expect(400);

      const partners = await api()
        .get('/api/admin/partners?status=APPROVED')
        .set(bearer(admin))
        .expect(200);
      expect(partners.body.meta.total).toBe(partners.body.counts.APPROVED);

      // a provider with several services is counted once (COUNT DISTINCT)
      const providers = await api()
        .get('/api/admin/providers?limit=100')
        .set(bearer(admin))
        .expect(200);
      expect(providers.body.counts.all).toBe(providers.body.meta.total);

      const reviews = await api()
        .get('/api/admin/reviews?rating=5')
        .set(bearer(admin))
        .expect(200);
      expect(reviews.body.meta.total).toBe(reviews.body.counts['5']);
      expect(Object.keys(reviews.body.counts).sort()).toEqual(
        ['1', '2', '3', '4', '5', 'all'].sort(),
      );

      const sos = await api()
        .get('/api/admin/sos?status=OPEN')
        .set(bearer(admin))
        .expect(200);
      expect(sos.body.meta.total).toBe(sos.body.counts.OPEN);
      expect(sos.body.counts.all).toBe(
        sos.body.counts.OPEN + sos.body.counts.RESOLVED,
      );
    });

    it("the provider's and the partner's job lists sort and count too", async () => {
      const usman = await tokenFor('usman@hamraah.pk');
      const jobs = await api()
        .get('/api/providers/me/jobs?sort=price&order=asc&limit=50')
        .set(bearer(usman))
        .expect(200);
      expect(jobs.body.counts.all).toBe(jobs.body.meta.total);
      const prices = (jobs.body.data as Row[]).map(price);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));

      const partner = await api()
        .get('/api/partners/me/requests?status=COMPLETED')
        .set(bearer(state.partnerToken))
        .expect(200);
      expect(partner.body.meta.total).toBe(partner.body.counts.COMPLETED);
    });
  });
});
