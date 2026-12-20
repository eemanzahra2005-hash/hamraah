<!-- Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C -->

# Hamraah – Backend API

**Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C**
CS-301L Full Stack Web Development Lab – Final Project

Hamraah is an AI-powered, on-demand fuel and roadside assistance platform for Islamabad and Rawalpindi. When a car or bike breaks down, the customer books one of these services:

- **Fuel delivery**, brought by a rider from a registered partner petrol pump
- **Tyre or puncture repair**
- **On-site mechanic**
- **Battery jump-start**
- **Towing**

The nearest verified provider comes to the customer at a fixed price.

| Role | Who |
|---|---|
| `CUSTOMER` | Person whose vehicle broke down |
| `PROVIDER` | Field worker: fuel rider, mechanic, tyre or battery person, tow driver |
| `PARTNER` | Petrol pump or workshop owner |
| `ADMIN` | Platform administrator |

This folder is the **NestJS backend**. The React frontend will live in `../frontend`.

---

## Tech stack

- **NestJS 12** (TypeScript, CommonJS) with modules, services, dependency injection, DTOs, `ValidationPipe` and middleware
- **PostgreSQL + TypeORM** with entities, relationships and repositories
- **@nestjs/config** for `.env` configuration, and **@nestjs/swagger** for API docs
- **class-validator** and **class-transformer** for DTO validation, and **bcryptjs** for password hashing
- **@nestjs/jwt** for login tokens (our own guard, no Passport), and **@nestjs/throttler** for rate limiting
- **Multer** (through `@nestjs/platform-express`) for document uploads, checked with `ParseFilePipe`, and Express static files for `/uploads` (Day 3)
- **Node `fs`** for seed data files, request logs and uploaded documents
- **@nestjs/schedule** for the 45-second offer timers and the dispatch sweep, and the built-in **`fetch`** to call the **OSRM** road-routing service (Day 4)
- **`node:crypto`** for the job OTP and the share-link token (Day 4)
- **@nestjs/websockets** + **@nestjs/platform-socket.io** (Socket.io 4) for live updates, **pdfkit** for PDF invoices, and **tesseract.js** with the offline English model (`@tesseract.js-data/eng`) to read fuel receipts (Day 5)
- **Open-Meteo** (free, no API key) for weather and air quality, called with the built-in `fetch` and cached in memory (Day 6)
- **Google Gemini** (REST `generateContent` with a JSON schema, optional) for voice intent, with an offline keyword-rules fallback (Day 6)
- **Jest** for unit tests, and **supertest** for end-to-end tests on a separate PostgreSQL test database; **Postman / Newman** for API tests (Day 6)

## Prerequisites

- Node.js **20.19+ or 22.12+**. NestJS 12 packages are ESM-only and load through `require(esm)`. Tested on Node 24.
- PostgreSQL running locally (default port `5432`)

## Setup

```bash
cd backend
npm install

# 1. Create your .env from the example, then fill in your PostgreSQL password
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env

# 2. Create the hamraah_db database (does nothing if it already exists)
npm run db:create

# 3. Create the tables and the demo data (safe to run again)
npm run seed
#    or (Day 14) the full "busy day" for the viva: npm run seed:demo  (clean start: npm run seed:demo -- --reset)

# 4. Start the API in watch mode
npm run start:dev

# 5. (Day 6) Tests: unit tests, then the end-to-end tests on hamraah_test
npm test
npm run test:e2e
```

The API runs at **http://localhost:4000/api**, and the Swagger docs are at **http://localhost:4000/api/docs**.

### Environment variables (`.env`)

| Variable | Example | Purpose |
|---|---|---|
| `DB_HOST` / `DB_PORT` | `localhost` / `5432` | PostgreSQL server |
| `DB_USERNAME` / `DB_PASSWORD` | `postgres` / `"1234"` | PostgreSQL login |
| `DB_NAME` | `hamraah_db` | Database name |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | two different long random strings | Sign the access and refresh tokens |
| `PORT` | `4000` | API port |
| `ROUTING_PROVIDER` | `osrm` or `haversine` | Day 4, optional (default `osrm`). `osrm` uses real road distances from router.project-osrm.org; `haversine` works offline. Any other value stops the app at startup. |
| `DB_NAME_TEST` | `hamraah_test` | Day 6, optional (default `hamraah_test`). The database of `npm run test:e2e`. **The e2e tests delete everything in it**, so it must not be `DB_NAME` (the tests stop before connecting if it is). |
| `GEMINI_API_KEY` | empty | Day 6, optional. Empty = voice intent uses the offline keyword rules. With a key (free from aistudio.google.com) the sentence is sent to Google Gemini. |
| `GEMINI_MODEL` | `gemini-flash-latest` | Day 6, optional. The Gemini model name, in case Google renames its models. |
| `DEMO_MODE` | `false` | Day 9, optional (default `false`). `false`: only an ADMIN may start the live-tracking demo simulation. `true`: the request's customer and assigned provider may start it too (for a viva or a demo). Keep it `false` on a real server. |
| `NODE_ENV` | empty | Day 13, optional: `development`, `production` or `test`. In `production` a 500 answer says only "Something went wrong on the server" (the real error is only in the log), and both JWT secrets must be 32+ characters and must not contain `change_me`. |
| `CORS_ORIGINS` | `http://localhost:5173` | Day 13, optional. Comma-separated frontend addresses that may call the API and open a Socket.io connection (e.g. `http://localhost:5173,http://localhost:4173` to also allow `npm run preview`). Each must be a plain `http(s)://host:port` with no path. |
| `ML_SERVICE_URL` | `http://localhost:8000` | Day 12, optional. Address of the Python warning-light detector (`../ml-service`). Empty, or the service not running = the scan route answers **503 "detector unavailable"** and every other route still works. |

**Day 13: the `.env` is checked at startup** (`src/config/env.validation.ts`, the `validate` option of `ConfigModule`). A missing `DB_HOST`, a `DB_PORT` that is not a number, two equal JWT secrets, an unknown `ROUTING_PROVIDER` or a bad `CORS_ORIGINS` entry stops the API **before** it connects to the database, with one line per problem:

```
Error: Invalid settings in backend/.env:
  - DB_PORT must be a whole number, e.g. 5432
  - JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different
```

## API at a glance (all 100 routes)

Every route, grouped by NestJS module, in the order of a booking. This list was generated from the compiled controllers' decorator metadata (`@Public`, `@Roles`, `@RequireApproved`), so it matches what the guards really check. The sections after it give the details, the bodies and the error cases.

**Role** column:

- **Public**: no token needed.
- **Logged in**: any role with a valid access token. The service then checks that the row is yours.
- **(approved)**: the partner or provider must also be APPROVED by an admin (`ApprovedGuard`).
- **(owner)**: the row must belong to you (403 or 404 otherwise).

**AppModule**, **ServiceTypesModule** and **VehiclesModule** (Days 1-2)

| Method | Route | Role | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | API status and database connectivity |
| GET | `/api/service-types` | Public | The 5 services with their PKR fees |
| GET | `/api/vehicle-specs` | Public | Car and bike catalogue (`?type=CAR` or `BIKE`) |
| GET | `/api/vehicles/my` | CUSTOMER | My vehicles with their catalogue spec |
| POST | `/api/vehicles` | CUSTOMER | Add a vehicle (Pakistani plate format) |
| PATCH | `/api/vehicles/:id` | CUSTOMER (owner) | Update one of my vehicles |
| DELETE | `/api/vehicles/:id` | CUSTOMER (owner) | Delete one of my vehicles |

**AuthModule** (Days 2-3)

| Method | Route | Role | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create a CUSTOMER account and log in |
| POST | `/api/auth/register/partner` | Public | Register a petrol pump or workshop (PENDING until an admin approves) |
| POST | `/api/auth/register/provider` | Public | Register a provider (PENDING until an admin approves) |
| POST | `/api/auth/login` | Public | Access token (15 min) and refresh token (7 days) |
| POST | `/api/auth/refresh` | Public (refresh token) | New token pair; the old refresh token stops working |
| POST | `/api/auth/logout` | Logged in | The refresh token stops working |
| GET | `/api/auth/me` | Logged in | The user who owns the access token |

**UsersModule** and **EmergencyContactsModule** (Day 2)

| Method | Route | Role | Purpose |
|---|---|---|---|
| GET | `/api/users/me` | Logged in | My profile |
| PATCH | `/api/users/me` | Logged in | Update my name, phone or city |
| PATCH | `/api/users/me/password` | Logged in | Change my password (old password required) |
| GET | `/api/users` | ADMIN | All users, with filters and pagination |
| GET | `/api/users/:id` | ADMIN | One user (tables round: the user drawer's deep link) |
| PATCH | `/api/users/:id/status` | ADMIN | Activate or deactivate a user |
| GET | `/api/users/me/emergency-contacts` | Logged in | My emergency contacts (at most 3), used by the SOS |
| POST | `/api/users/me/emergency-contacts` | Logged in | Add an emergency contact |
| PATCH | `/api/users/me/emergency-contacts/:id` | Logged in (owner) | Update one of my contacts |
| DELETE | `/api/users/me/emergency-contacts/:id` | Logged in (owner) | Delete one of my contacts |

**PartnersModule**, **ProvidersModule** and **AdminModule** (Day 3)

| Method | Route | Role | Purpose |
|---|---|---|---|
| GET | `/api/partners` | Public | Approved petrol pumps and workshops for the map |
| GET | `/api/partners/me` | PARTNER | My business with its `services` (Day 11: also while PENDING or REJECTED, for the onboarding status screen) |
| PATCH | `/api/partners/me` | PARTNER | Update my business details (Day 11: in any status, and `services`, checked against the business type) |
| GET | `/api/partners/me/providers` | PARTNER (approved) | The riders and mechanics working for me |
| PATCH | `/api/partners/me/providers/:id/remove` | PARTNER (approved) | A provider stops working for me |
| POST | `/api/partners/me/documents` | PARTNER | Upload my business document (also how a REJECTED partner applies again) |
| GET | `/api/providers/nearby` | Public | Online, approved providers near a point, nearest first |
| GET | `/api/providers/me` | PROVIDER | My profile, services and approval status |
| PATCH | `/api/providers/me` | PROVIDER | Change my services or vehicle type (Day 10: also `vehicleNumber` and `vehicleModel`) |
| PATCH | `/api/providers/me/availability` | PROVIDER (approved) | Go online or offline |
| PATCH | `/api/providers/me/location` | PROVIDER (approved) | Share my location while online (also moves the customer's live map) |
| POST | `/api/providers/me/documents` | PROVIDER | Upload my CNIC or licence (also how a REJECTED provider applies again). Day 10: `?type=CNIC_FRONT\|CNIC_BACK\|LICENCE\|PHOTO` saves it in that slot |
| GET | `/api/admin/partners` | ADMIN | Pumps and workshops, filtered by approval status |
| PATCH | `/api/admin/partners/:id/verify` | ADMIN | Approve or reject a pump or workshop (reason required to reject) |
| GET | `/api/admin/providers` | ADMIN | Providers, filtered by status, service and `flagged` |
| PATCH | `/api/admin/providers/:id/verify` | ADMIN | Approve or reject a provider |
| GET | `/api/admin/stats` | ADMIN | Users per role, pending approvals, providers online, receipts, revenue |

**RequestsModule** (Day 4: 4 controllers; Day 9: 5, plus 1 tracking route; Day 10: 6)

| Method | Route | Role | Purpose |
|---|---|---|---|
| POST | `/api/requests/quote` | CUSTOMER | Price and the best 5 providers within 15 km (road distance, ETA); nothing is saved |
| POST | `/api/requests` | CUSTOMER | Book; the job is offered to the best provider, 45 s each |
| GET | `/api/requests/my` | CUSTOMER | My requests, newest first (Day 8: `?search=`) |
| GET | `/api/requests/:id` | Logged in (customer, provider, partner or admin of that request) | One request; each viewer sees different fields |
| GET | `/api/requests/:id/history` | Logged in (same as above) | Timeline: every status change, who and when |
| POST | `/api/requests/:id/cancel` | CUSTOMER (owner) | Cancel until the work starts (a fee once a provider has accepted) |
| POST | `/api/requests/:id/retry` | CUSTOMER (owner) | Search again after "no provider available" |
| GET | `/api/requests/offers/mine` | PROVIDER (approved) | Jobs offered to me right now (Day 10: with `earning`, what I would earn after the commission) |
| POST | `/api/requests/:id/accept` | PROVIDER (approved) | Accept an offer (race-safe: row lock in a transaction) |
| POST | `/api/requests/:id/reject` | PROVIDER (approved) | Reject an offer; it goes to the next provider |
| PATCH | `/api/requests/:id/status` | PROVIDER (approved, assigned) | Next step only: ON_THE_WAY → ARRIVED → IN_PROGRESS → COMPLETED |
| POST | `/api/requests/:id/verify-otp` | PROVIDER (approved, assigned) | Check the code the customer reads out, before IN_PROGRESS |
| GET | `/api/track/:shareToken` | Public | Share-trip link: status, provider first name, live location, ETA (Day 9: also the distance left and `nearby`) |
| GET | `/api/track/:shareToken/route` | Public | Day 9: the route line, distance and ETA for the share page's map (no ids) |
| PATCH | `/api/requests/:id/location` | PROVIDER (approved, assigned) | Day 9: send a GPS point (+ heading); saved on the request and broadcast live |
| GET | `/api/requests/:id/route` | Logged in (customer, provider, partner or admin of that request) | Day 9: route polyline provider → customer, distance and ETA left (OSRM, Haversine fallback) |
| GET | `/api/requests/:id/demo/simulate` | Logged in (same as above) | Day 9: may I start the demo simulation, and is it running? |
| POST | `/api/requests/:id/demo/simulate` | ADMIN (or, with `DEMO_MODE=true`, the customer or the assigned provider) | Day 9: move the provider along the route every 2 s (same socket events as a real phone) |
| DELETE | `/api/requests/:id/demo/simulate` | Same as POST | Day 9: stop the demo simulation |
| GET | `/api/providers/me/jobs` | PROVIDER (approved) | Day 10: every job I accepted (`?status=&service=&search=&from=&to=&page=&limit=`; Day 11 fix: `service`, `from` and `to` used to get 400, now `QueryJobsDto`) |
| GET | `/api/providers/me/stats` | PROVIDER (approved) | Day 10: dashboard numbers: jobs today, rating, acceptance rate (30 days) and my running job |
| GET | `/api/partners/me/requests` | PARTNER (approved) | Requests handled by my riders and mechanics (Day 11: also `?service=&from=&to=`) |
| GET | `/api/admin/requests` | ADMIN | All requests, filtered by status, service, receipt result and search (Day 11: also `?from=&to=`) |
| GET | `/api/admin/requests/live` | ADMIN | Day 11: every open request with the customer's point and the provider's live point, oldest first (the admin's live map) |
| GET | `/api/admin/requests/:id` | ADMIN | One request with its full timeline and every offer |
| POST | `/api/admin/requests/:id/cancel` | ADMIN | Day 11: cancel a stuck request with a reason; no fee for the customer, wallet money refunded; not once IN_PROGRESS (409) |

**PaymentsModule** (Day 5: payments, wallet and earnings)

| Method | Route | Role | Purpose |
|---|---|---|---|
| POST | `/api/payments/requests/:id/pay` | CUSTOMER (owner) | Pay what is due now; the server decides the amount (fuel after accept, service after COMPLETED) |
| POST | `/api/payments/requests/:id/cash-received` | PROVIDER (approved, assigned) | I received the cash |
| GET | `/api/payments/requests/:id` | Logged in (customer, provider, partner or admin of that request) | A request's payments and what is still due |
| GET | `/api/wallet/me` | CUSTOMER | My balance and transactions |
| POST | `/api/wallet/top-up` | CUSTOMER | Add PKR 100 to 20,000 (simulated card, JazzCash or Easypaisa) |
| GET | `/api/providers/me/earnings` | PROVIDER (approved) | My net earnings after the platform commission (Day 10: also `daily` bars and `allTime` totals) |
| GET | `/api/partners/me/earnings` | PARTNER (approved) | My riders' earnings and the fuel sold through them (Day 11: also `daily` bars) |

**ReviewsModule**, **LeaderboardModule**, **InvoicesModule** and **ReceiptsModule** (Day 5)

| Method | Route | Role | Purpose |
|---|---|---|---|
| POST | `/api/requests/:id/review` | CUSTOMER (owner) | Rate the provider 1-5, once, after COMPLETED and fully paid |
| GET | `/api/providers/:id/reviews` | Public | Reviews of one provider (customer first name only) |
| GET | `/api/leaderboard` | Public | Top providers by score, with the weekly badges |
| GET | `/api/providers/me/badges` | PROVIDER (approved) | My badges this week and my rank |
| GET | `/api/requests/:id/invoice` | CUSTOMER, PROVIDER, PARTNER (Day 11), ADMIN (of that request) | PDF invoice of a COMPLETED request (the partner's copy leaves out the customer's phone and email) |
| POST | `/api/requests/:id/fuel-receipt` | PROVIDER (approved, assigned) or (Day 9) CUSTOMER (owner) | Upload the pump receipt photo; OCR checks litres and amount |
| PATCH | `/api/admin/requests/:id/receipt-check` | ADMIN | Decide an UNREADABLE receipt by hand |

**NotificationsModule** (Day 5; Socket.io events are listed under [Notifications and live updates](#notifications-and-live-updates-day-5))

| Method | Route | Role | Purpose |
|---|---|---|---|
| GET | `/api/notifications/me` | Logged in | My notifications with `unreadCount` (also the polling fallback) |
| PATCH | `/api/notifications/:id/read` | Logged in (owner) | Mark one as read |
| PATCH | `/api/notifications/me/read-all` | Logged in | Mark all mine as read |

**WeatherModule**, **SosModule** and **AiModule** (Day 6)

| Method | Route | Role | Purpose |
|---|---|---|---|
| GET | `/api/weather/alerts` | Public | Fog, rain, wind and smog alerts at one point, now and in the next 12 hours |
| POST | `/api/weather/route-alerts` | Public | The worst alert at each of up to 10 route points, and the overall level |
| POST | `/api/sos` | CUSTOMER | SOS: saves the alert, tells the admins (and the partner of the active job), returns 1122 / 130 / 15, a map link, the tracking link and a text for each emergency contact |
| GET | `/api/admin/sos` | ADMIN | SOS alerts, OPEN first, filtered by `status` |
| PATCH | `/api/admin/sos/:id/resolve` | ADMIN | Mark an SOS as resolved, with a note |
| POST | `/api/ai/voice-intent` | CUSTOMER | Turn a spoken sentence (Urdu, Roman Urdu or English) into a service, litres, problem, tyre, vehicle and place |

**Day 11: what the partner and admin portals needed** (AdminModule, SettingsModule, ServiceTypesModule, ReviewsModule)

| Method | Route | Role | Purpose |
|---|---|---|---|
| GET | `/api/admin/dashboard` | ADMIN | Activity numbers: open requests by status, completed and cancelled today, open SOS, revenue today, requests per day (last 7 PKT days), service mix and top 5 providers (30 days) |
| GET | `/api/admin/settings` | ADMIN | Every setting (fuel prices, fees, night surcharge, commission) with its allowed range |
| PATCH | `/api/admin/settings` | ADMIN | Change settings: `{ values: [{ key, value }] }`, all checked first, then saved in one transaction |
| GET | `/api/admin/service-types` | ADMIN | The 5 services with base fee, per-km rate and on/off |
| PATCH | `/api/admin/service-types/:code` | ADMIN | Change a service's `baseFee` and/or `perKmRate` (`ParseEnumPipe` on `:code`) |
| GET | `/api/admin/reviews` | ADMIN | Every review, newest first (`?rating=1-5&flagged=true&page=&limit=`) |

**Day 12: dashboard warning lights** (WarningLightsModule)

| Method | Route | Role | Purpose |
|---|---|---|---|
| GET | `/api/warning-lights/status` | CUSTOMER | Is the detector `READY`, `MODEL_NOT_TRAINED` or `UNAVAILABLE`? The classes it knows, and how many lights the guide has |
| GET | `/api/warning-lights/guide` | CUSTOMER | The 14 lights of `data/warning-lights.json` (meaning, severity, what to do, suggested service), worst first. Works even when the detector is offline |
| POST | `/api/warning-lights/scan` | CUSTOMER, 10/min | Upload a dashboard photo (`image`, JPG / PNG / WEBP, 5 MB). Answers the lights found with boxes, the worst severity, the service to book and a short explanation. **503** when the detector is offline or not trained yet |
| GET | `/api/warning-lights/scans` | CUSTOMER | My earlier scans, newest first (`?page=&limit=`) |

## Injection tokens

A token is the key Nest uses to find a provider. The 7 custom tokens are `Symbol`s, because the type they stand for is a TypeScript **interface**, and interfaces do not exist at runtime. A service asks for the token (`@Inject(PRICING_STRATEGY) pricing: PricingStrategy`), never for the class, so the class behind it can be swapped in one line of the module, and a unit test can give a fake with `useValue`.

| Token | Bound with | Class behind it | Injected into | What it does |
|---|---|---|---|---|
| `PRICING_STRATEGY` (Day 4) | `useClass` | `StandardPricingStrategy` | `RequestsService`, `DispatchService`, `ProviderJobsService` | Builds the price lines: base fee, distance, fuel (litres × price + delivery), night surcharge. A festival discount would be a new class, not an edit. |
| `ROUTING_SERVICE` (Day 4) | `useFactory`, reads `ROUTING_PROVIDER` | `OsrmRoutingService` or `HaversineRoutingService` | `RequestsService`, `DispatchService`, (Day 9) `LiveTrackingService` | Road distance and ETA. OSRM falls back to Haversine × 1.3 if the server fails; an unknown setting stops the app at startup. Day 9: `routeBetween()` also returns the route **line** (OSRM `/route` with GeoJSON geometry, or a 2-point straight line). |
| `PAYMENT_GATEWAY` (Day 5) | `useClass` | `SimulatedGateway` | `PaymentsService`, `WalletService` | Charges a card, JazzCash or Easypaisa (card `4000 0000 0000 0002` is declined). A real gateway replaces it in one line. |
| `OCR_SERVICE` (Day 5) | `useClass` | `TesseractOcrService` | `FuelReceiptsService` | Reads the text of a fuel receipt photo, offline. |
| `WEATHER_SERVICE` (Day 6) | `useClass` | `OpenMeteoWeatherService` | `AlertsService` | Weather and air quality, cached 15 minutes per point. The tests give fake weather through the same token. |
| `AI_PROVIDER` (Day 6) | `useFactory`, reads `GEMINI_API_KEY` | `GeminiIntentProvider` or `RuleBasedIntentProvider` | `AiController`, (Day 12) `WarningLightsService` | Turns a sentence into a booking intent. Gemini when a key is set; otherwise, and whenever Gemini fails, the keyword rules. Day 12: also writes the short explanation of a warning-light scan (`explainWarningLights()`), so `AiModule` now **exports** the token. |
| `ML_SERVICE` (Day 12) | `useFactory`, reads `ML_SERVICE_URL` | `HttpMlService` or `UnavailableMlService` | `WarningLightsService` | Sends the dashboard photo to the Python detector and checks its answer. Without a URL, the fallback class always answers "detector unavailable"; the HTTP class gives the same answer when the service is down or too slow (20 s). |

Nest's own tokens, used in `AppModule` to make something global:

| Token | Class | What it does |
|---|---|---|
| `APP_GUARD` (×4, in this order) | `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `ApprovedGuard` | Every route: 429 over the rate limit, 401 without a valid token (unless `@Public()`), 403 for the wrong role, 403 for an unapproved partner or provider |
| `APP_FILTER` | `AllExceptionsFilter` | Every error gets the same JSON shape; database unique and foreign-key errors become 409 |
| `APP_INTERCEPTOR` | `ClassSerializerInterceptor` | Applies `@Exclude()`, so password and token hashes never leave the server |

The other injections use **class tokens** (the class itself is the key: `ConfigService`, `DataSource`, every service) and TypeORM's repository tokens (`@InjectRepository(User)`, made by `getRepositoryToken(User)`, which the unit tests use to give mock repositories).

## Routes

Every route needs an access token (`Authorization: Bearer <accessToken>`) **except the ones marked Public**. This is "secure by default": the JWT guard is global, and open routes must be marked with `@Public()`.

### Public (Day 1, plus register, login and refresh)

| Method | URL | Description |
|---|---|---|
| GET | `/api/health` | API status and database connectivity |
| GET | `/api/service-types` | The 5 active services with PKR fees |
| GET | `/api/vehicle-specs` | Vehicle catalogue (13 cars and bikes) |
| GET | `/api/vehicle-specs?type=CAR` | Only cars (`BIKE` for bikes; lower case also works) |

Two invalid requests show the validation working:

- `?type=TRUCK` returns **400** "type must be CAR or BIKE".
- `?foo=1` returns **400** "property foo should not exist".

### Auth (Day 2)

| Method | URL | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public, 5/min | Create a **CUSTOMER** account and log in. Duplicate email returns **409**. |
| POST | `/api/auth/login` | Public, 5/min | Returns `accessToken` (15 min) and `refreshToken` (7 days). Wrong email or password returns **401** "Invalid email or password"; an inactive account returns **403**. |
| POST | `/api/auth/refresh` | Public, 10/min | Body `{ refreshToken }`. Returns a **new** pair; the old refresh token stops working (rotation). |
| POST | `/api/auth/logout` | Logged in | Clears the stored refresh token hash |
| GET | `/api/auth/me` | Logged in | The user who owns the token |

Register body: `name`, `email`, `phone` (`03XXXXXXXXX`; dashes and spaces are removed), `password` (8+ characters with a letter and a number), `city` (`Islamabad` or `Rawalpindi`).

### Users (Day 2)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/users/me` | Logged in | My profile |
| PATCH | `/api/users/me` | Logged in | Update `name`, `phone`, `city`. Sending `role`, `email` or `password` returns **400**. |
| PATCH | `/api/users/me/password` | Logged in | Body `{ oldPassword, newPassword }`. Also logs out other devices. |
| GET | `/api/users?role=&search=&page=&limit=` | **ADMIN** | Paginated list (`limit` at most 100). `search` matches name, email or phone. Tables round: `&sort=createdAt\|name\|email\|role&order=asc\|desc`, and `counts` per role. |
| GET | `/api/users/:id` | **ADMIN** | Tables round: one user (no password, no refresh token). **400** for an id that is not a UUID (`ParseUUIDPipe`), **404** when there is no such user. Declared after `GET /users/me`, so "me" never reaches it. |
| PATCH | `/api/users/:id/status` | **ADMIN** | Body `{ isActive }`. A deactivated user is blocked on their next request. |

### Vehicles (Day 2, CUSTOMER only)

| Method | URL | Description |
|---|---|---|
| GET | `/api/vehicles/my` | My vehicles, each with its spec (make, model, engine, fuel type, tank, tyre size) |
| POST | `/api/vehicles` | Body `{ specId, year, plateNumber, colour }`. Plate format: `ICT-1234`, `LEB-12-1234` or `ICT-AQB-482`. Duplicate plate returns **409**. |
| PATCH | `/api/vehicles/:id` | Any of the same fields. Someone else's vehicle returns **403**. |
| DELETE | `/api/vehicles/:id` | Someone else's vehicle returns **403**. A vehicle used by a service request returns **409**. |

### Emergency contacts (Day 2, for SOS later)

| Method | URL | Description |
|---|---|---|
| GET | `/api/users/me/emergency-contacts` | My contacts |
| POST | `/api/users/me/emergency-contacts` | Body `{ name, phone, relation }`. At most **3**; your own number or a duplicate is refused. |
| PATCH | `/api/users/me/emergency-contacts/:id` | Update a contact |
| DELETE | `/api/users/me/emergency-contacts/:id` | Delete a contact |

`relation` is one of `FATHER`, `MOTHER`, `SPOUSE`, `BROTHER`, `SISTER`, `SON`, `DAUGHTER`, `RELATIVE`, `FRIEND`, `OTHER`.

Every `:id` goes through `ParseUUIDPipe`, so `/api/vehicles/abc` returns **400** before the database is queried.

### Partner and provider registration (Day 3)

| Method | URL | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register/partner` | Public, 5/min | Creates a **PARTNER** login and a **PENDING** petrol pump or workshop, then logs in |
| POST | `/api/auth/register/provider` | Public, 5/min | Creates a **PROVIDER** login and a **PENDING** profile, then logs in |

Both bodies start with the customer register fields (`name`, `email`, `phone`, `password`, `city`), plus:

- **Partner:** `businessName`, `type` (`PETROL_PUMP` or `WORKSHOP`), `area`, `address`, `lat`, `lng`, and an optional `businessPhone` (`051-2870101` or a mobile number). Without it, the owner's `phone` is used.
- **Provider:** `services` (codes from `/api/service-types`, e.g. `["FUEL"]`), `vehicleType` (`BIKE`, `CAR`, `PICKUP` or `TOW_TRUCK`), `cnicNumber` (`12345-1234567-1`; 13 digits without dashes also work) and an optional `partnerId` (a pump or workshop from `GET /api/partners`).

Rules:

- `lat` and `lng` must be inside the Islamabad/Rawalpindi box (latitude 33.40 to 33.85, longitude 72.80 to 73.40). Otherwise the custom `@IsInServiceArea()` validator returns **400**.
- A fuel rider (`FUEL`) needs the `partnerId` of an **APPROVED petrol pump**. Otherwise the request returns **400**.
- Joining a business that is not approved returns **400**, an unknown `partnerId` returns **404**, and a CNIC that is already registered returns **409**.

### Approval flow (Day 3)

```
register ─▶ PENDING ─▶ admin approves ─▶ APPROVED: work routes are open
              │
              └─▶ admin rejects (with a reason) ─▶ REJECTED ─▶ uploads a new document ─▶ PENDING again
```

A PENDING or REJECTED partner or provider **can log in**, see its profile and upload documents. Routes marked **approved** below return **403** until an admin approves the account. The message gives the status, and the reason after a rejection. This check is done by the `@RequireApproved()` decorator and the global `ApprovedGuard`.

### Partners (Day 3)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/partners?type=PETROL_PUMP` | Public | Approved pumps or workshops for the map, with public columns only |
| GET | `/api/partners/me` | PARTNER, approved | My business |
| PATCH | `/api/partners/me` | PARTNER, approved | `businessName`, `area`, `address`, `lat`, `lng`, `businessPhone`. Changing `type` returns **400**. |
| GET | `/api/partners/me/providers` | PARTNER, approved | Riders or mechanics who work for me (without their CNIC) |
| PATCH | `/api/partners/me/providers/:id/remove` | PARTNER, approved | The provider (profile id) stops working for me and goes offline. A provider who is not mine returns **404**. |
| POST | `/api/partners/me/documents` | PARTNER, any status | Upload a business document (see below) |

### Providers (Day 3)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/providers/nearby?lat=&lng=&service=&radiusKm=` | Public | Online, approved providers, nearest first, each with `distanceKm` (Haversine formula). `service` is optional. `radiusKm` is 10 by default, 50 at most, and at most 20 providers are returned. |
| GET | `/api/providers/me` | PROVIDER, any status | My profile, services, partner and approval status |
| PATCH | `/api/providers/me` | PROVIDER, any status | `services` and `vehicleType`. Adding `FUEL` needs an approved petrol pump. Day 10: also `vehicleNumber` (cleaned up like a car plate: `" ict 5678 "` → `ICT-5678`) and `vehicleModel` (2-60 characters). |
| PATCH | `/api/providers/me/availability` | PROVIDER, approved | `{ isOnline }`. Going online checks the fuel rule again. |
| PATCH | `/api/providers/me/location` | PROVIDER, approved | `{ lat, lng }` inside Islamabad/Rawalpindi, **only while online**. When offline it returns **400**. |
| POST | `/api/providers/me/documents` | PROVIDER, any status | Upload a CNIC or licence (see below). Day 10: `?type=` puts it in one of 4 slots |

The nearby search returns **400** for a missing, non-numeric or out-of-area `lat`/`lng` (`ParseCoordinatePipe`), an unknown `service` (`ParseEnumPipe`), or a `radiusKm` that is not a number between 0 and 50. Its response has safe fields only: name, vehicle type, services, partner name, rating, a position rounded to about 100 m, and `distanceKm`. It does not include the CNIC, the documents, the email or the phone.

### Admin (Day 3, ADMIN only)

| Method | URL | Description |
|---|---|---|
| GET | `/api/admin/partners?status=&page=&limit=` | Partners with their owner, who verified them, and `providerIds` (their riders and mechanics) |
| GET | `/api/admin/providers?status=&service=&page=&limit=` | Providers with their user, partner, all their services, CNIC and document |
| PATCH | `/api/admin/partners/:id/verify` | Body `{ status: "APPROVED" \| "REJECTED", reason? }`. `:id` is the partner id. |
| PATCH | `/api/admin/providers/:id/verify` | Same body. `:id` is the provider profile id. |
| GET | `/api/admin/stats` | Users per role, pending approvals and providers online |

- `reason` is **required when rejecting** (400 without it). The applicant sees it in the 403 message.
- Every decision saves **who** made it (`verifiedBy`) and **when** (`verifiedAt`).
- Approving a fuel rider whose petrol pump is not APPROVED returns **400**.
- Rejecting a provider takes them offline. Rejecting a partner takes all its providers offline and removes it from the map.

### Document uploads (Day 3)

- Send `multipart/form-data` with one file in the field **`document`**. In Swagger, these routes have a **Choose file** button.
- The file must be a **JPG, PNG, WEBP or PDF of at most 3 MB**. `ParseFilePipe` checks the size (`MaxFileSizeValidator`) and the real type, read from the first bytes of the file (`FileTypeValidator`). A text file renamed to `.pdf` is refused with **400**. Multer cuts off anything over 5 MB with **413**.
- The file is only written after these checks. It is saved in `backend/uploads` (git-ignored) under a random name such as `provider-<uuid>.pdf`, with the extension of the detected type. A new upload replaces the old file and deletes it.
- Files are served as static files at `http://localhost:4000/uploads/<name>` (without `/api`). The URL is stored in `documentUrl`.
- A REJECTED partner or provider who uploads a new document goes back to **PENDING**, which counts as applying again.
- **Day 10 (provider onboarding):** `POST /api/providers/me/documents?type=CNIC_FRONT` (or `CNIC_BACK`, `LICENCE`, `PHOTO`) saves the file in that slot of the new `documents` column (`{ "CNIC_FRONT": "/uploads/provider-....png", ... }`), so the wizard can show which of the 4 are done. `type` is checked by `ParseEnumPipe` (400 for anything else). The profile **photo** must be an image (a PDF photo is refused with **400** before anything is saved). Without `type`, the route works as on Day 3 (`documentUrl`).

The static files are public. Only the random UUID name keeps a document private, and only the owner and the admin receive the URL. A production app would serve CNIC scans through an authenticated route or from private storage.

### Service requests: the flow (Day 4)

```
customer: quote ─▶ book ─▶ REQUESTED ─▶ SEARCHING ──(offer, 45 s)──▶ provider accepts ─▶ ACCEPTED
                                          ▲   │
                       retry (customer) ──┘   └─ reject / no answer ─▶ next provider (3 per round)

provider: ACCEPTED ─▶ ON_THE_WAY ─▶ ARRIVED ─▶ (customer's OTP) ─▶ IN_PROGRESS ─▶ COMPLETED

customer: cancel (with a reason) from REQUESTED up to ARRIVED ─▶ CANCELLED
```

The allowed moves are written once, as a table, in `request-state-machine.ts`. Every route that changes a status calls `assertTransition()`, so a skipped or backward step returns **409** with the allowed next status. Every change writes a `RequestStatusHistory` row (`status`, `note`, `changedBy`, time) in the **same transaction** as the change.

### Requests (Day 4)

| Method | URL | Access | Description |
|---|---|---|---|
| POST | `/api/requests/quote` | CUSTOMER, 20/min | "How much, and who can come?" Body `{ vehicleId, serviceCode, details, lat, lng }`. Returns up to **5** online, approved providers within **15 km**, ranked by road ETA, each with distance, ETA and a full price breakdown. For FUEL, each rider's partner **pump** is included. Nothing is saved. |
| POST | `/api/requests` | CUSTOMER, 10/min | Book. Same body plus `address` and an optional `preferredProviderId` (a `providerId` from the quote). Returns **201**: status `SEARCHING`, the fixed price, the 4-digit **OTP** and the tracking link. A second active request returns **409**. |
| GET | `/api/requests/my?status=&search=&page=&limit=` | CUSTOMER | My requests, newest first, paginated. **Day 8:** `search` (max 60 characters) finds a request by service name, address, plate, make or model, in any case (`ILIKE`; `%` and `_` are escaped, so they are searched as plain characters). Added for the search box of the customer portal. |
| GET | `/api/requests/:id` | owner, its provider, that provider's partner, ADMIN | The request. While SEARCHING, the customer also sees `dispatch` ("Waiting for Usman Ghani to accept (31 s left)"). Anyone else gets **403**. |
| GET | `/api/requests/:id/history` | same as above | The status timeline with notes and who made each change |
| POST | `/api/requests/:id/cancel` | CUSTOMER (owner) | Body `{ reason }` (**required**, 3 to 300 characters). Allowed up to ARRIVED. After a provider has accepted, the `CANCELLATION_FEE` setting (PKR 200) is charged. |
| POST | `/api/requests/:id/retry` | CUSTOMER (owner) | Search again after "no provider available" (starts a new round of 3 offers) |
| GET | `/api/requests/offers/mine` | PROVIDER, approved, online | My open offers with the seconds left. No customer phone and no OTP. |
| POST | `/api/requests/:id/accept` | PROVIDER, approved, online | Race-safe accept (see below). **409** if the request is no longer SEARCHING, the offer is not mine or has expired, or I already have a job. |
| POST | `/api/requests/:id/reject` | PROVIDER, approved, online | Optional `{ reason }`. The request goes to the next provider at once. |
| PATCH | `/api/requests/:id/status` | PROVIDER (assigned), online | `{ status }`: only the **next** step (ON_THE_WAY, ARRIVED, IN_PROGRESS, COMPLETED). For FUEL, COMPLETED can send `litresDelivered` (at most the litres ordered) to recalculate the final price. |
| POST | `/api/requests/:id/verify-otp` | PROVIDER (assigned), online | `{ otp: "0427" }`, only when ARRIVED. Needed before IN_PROGRESS. A wrong code returns **400** "Wrong OTP. 4 tries left."; after **5** wrong tries it is locked (**423**). |

#### `details` per service

`details` is validated by a **different DTO for each service**: `@Type()` reads `serviceCode` and picks the class, and `@ValidateNested()` checks it. A field from another service (such as `tyrePosition` in a FUEL request) returns **400**.

| serviceCode | details | Extra rules checked against the vehicle |
|---|---|---|
| `FUEL` | `{ litres: 2-10, fuelType }` | `fuelType` must be the vehicle's fuel ("Your Suzuki Alto (ICT-AQB-482) uses PETROL, not DIESEL"); litres at most the tank capacity |
| `TYRE` | `{ tyrePosition, tubeType: TUBE \| TUBELESS, problem: PUNCTURE \| BURST \| LOW_PRESSURE \| CHANGE_TO_SPARE }` | `FRONT`/`REAR` for a bike, `FRONT_LEFT`/`FRONT_RIGHT`/`REAR_LEFT`/`REAR_RIGHT` for a car |
| `MECHANIC` | `{ problem, notes: 5-500 characters }` | `problem`: ENGINE_WONT_START, OVERHEATING, BRAKES, CLUTCH_OR_GEAR, ELECTRICAL, STRANGE_NOISE, OIL_LEAK, OTHER |
| `BATTERY` | `{ batteryService: JUMP_START \| REPLACEMENT }` | |
| `TOWING` | `{ dropOffAddress, dropOffLat, dropOffLng }` | The drop-off must be inside Islamabad/Rawalpindi |

Swagger has a ready example for each service in the body drop-down of the quote and book routes (paste your own `vehicleId` from `GET /api/vehicles/my`).

#### Pricing (`PRICING_STRATEGY` token)

```
price = baseFee + distanceKm x perKmRate
      + distanceKm x DELIVERY_FEE_PER_KM          (FUEL only)
      + towed km x perKmRate                      (TOWING only: customer to drop-off)
      + night surcharge: NIGHT_SURCHARGE_PERCENT of the lines above, from 22:00 to 06:00 Pakistan time
      + litres x fuel price of the vehicle's fuel (FUEL only, from settings, never surcharged)
```

Example: 3 L of petrol delivered 1.72 km away in the afternoon = 250 + 51.60 + 51.60 + 796.35 = **PKR 1,149.55**. At 23:00 a 20% surcharge on the service part (353.20) adds **70.64**.

The response has a `breakdown` array (one line per item, with quantity and unit price) and a `total`. The price is **fixed when the request is booked** (for the first-ranked provider; if nobody was free at that moment, at the first offer) and does not change when a different provider accepts. At COMPLETED, `finalPrice` = the fixed price, or for FUEL with `litresDelivered`, the same price with only the fuel line recalculated.

#### Road distance and ETA (`ROUTING_SERVICE` token)

- `ROUTING_PROVIDER=osrm` (default): **one** call to the OSRM table service gives the road distance and driving time from every candidate to the customer. The call times out after 4 s. If OSRM is slow, down, rate-limited or returns an error, the **Haversine estimate** is used instead, so a quote never fails because of OSRM.
- `ROUTING_PROVIDER=haversine`: offline estimate, straight line x 1.3 at 30 km/h.
- Each provider in the quote has `routeSource: "osrm" | "haversine"`, which shows which one was used.

#### Dispatch

1. The request is offered to **one provider at a time**: the customer's preferred provider first (if online, free and nearby), otherwise the shortest **ETA**, then the higher **rating**, then the shorter distance.
2. Each offer (`RequestOffer`, status `OFFERED`) expires after **45 seconds**. A timer (`SchedulerRegistry`) moves it to `EXPIRED` and offers the job to the next provider. Rejecting does the same at once.
3. After **3 offers** in a round, or when nobody is left, the request **stays SEARCHING** with "No provider available". The customer can **retry** (a new round) or **cancel**.
4. Providers who already have a job, or an open offer, are skipped. A provider who rejected is not asked again for the same request.
5. Timers live in memory, so a **sweep every 15 s** (`@Interval`) also expires overdue offers and restarts stalled searches from the database, for example after a restart.

#### OTP and cancellation

- The 4-digit OTP is generated with `crypto.randomInt` and shown **only to the customer**, who tells it to the provider at the door. It proves the right person arrived. It is never sent to providers, partners or the admin.
- 5 wrong tries lock the OTP (**423**). The customer can then cancel **without a fee**.
- Cancelling is allowed while the request is REQUESTED, SEARCHING, ACCEPTED, ON_THE_WAY or ARRIVED. The fee applies from ACCEPTED on. Once the work is IN_PROGRESS, cancelling returns **409**.
- A provider cannot go offline while they have an active job (**409**).

### Tracking link (Day 4, Public)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/track/:shareToken` | Public, 30/min | For family or friends. Returns only: status, service, the provider's **first name**, vehicle type, current location (only while the job is running) and ETA. No phone, no address, no price. |

The customer gets the link as `trackUrl` when booking. The token is 32 random characters (`crypto.randomBytes`). The link stops working (**410 Gone**) **2 hours after** the request is completed or cancelled. An unknown token returns **404**.

### Live tracking (Day 9)

From ACCEPTED to IN_PROGRESS the customer (and anyone with the share link) sees the provider move on a map, with the road distance and the ETA that are left.

| Method | URL | Access | Description |
|---|---|---|---|
| PATCH | `/api/requests/:id/location` | PROVIDER (approved, **assigned**), 60/min | Body `{ lat, lng, heading? }` (`TrackLocationDto`: inside the service area, heading 0-360, no unknown fields). Saved **on the request** (`providerLat`, `providerLng`, `providerHeading`, `providerLocationAt`) and on the provider profile, in one transaction; then broadcast. Answers the same event the browsers get. **403** for any other provider, **409** before ACCEPTED or after the job. |
| GET | `/api/requests/:id/route` | The customer, provider, partner or admin of the request, 30/min | `{ requestId, status, customer, provider, path: [[lat, lng], ...], routeDistanceKm, routeDurationMinutes, distanceKm, etaMinutes, nearby, pathIndex, source }`. **409** before a provider accepted, when no location was shared yet, or after the trip (`This trip has ended (COMPLETED)`). |
| GET | `/api/track/:shareToken/route` | Public, 30/min | The same, without the request id, for the share page |
| GET / POST / DELETE | `/api/requests/:id/demo/simulate` | see below | Demo simulation: info, start (`{ autoStatus?: boolean }`), stop |

How it works (`LiveTrackingService`, `route-math.ts`):

1. **The route** is planned once with `ROUTING_SERVICE.routeBetween()` (OSRM `/route/v1/driving/...?overview=full&geometries=geojson`, 4 s timeout; GeoJSON's `[lng, lat]` is turned into Leaflet's `[lat, lng]`). If OSRM fails, the Haversine fallback gives a straight 2-point line (`source: "haversine"`). The route is **kept in memory** per request (2 h), so a GPS point every 2 seconds never calls OSRM again.
2. **Progress:** every new point is projected onto the route line (`progressOnPath`); the part still ahead, as a fraction of the line, times OSRM's distance and duration gives `distanceKm` and `etaMinutes`. `pathIndex` is the segment the provider is on, so the map can draw only the part still to drive.
3. **Off the route:** more than **150 m** from the line → a new route is planned from where the provider is now (`pathIndex: null` until then).
4. **Nearby:** less than **300 m** (straight line) from the customer → `nearby: true` (the "Provider is nearby" banner). Under 50 m the ETA is 0.
5. **Heading:** the phone's heading if it sent one; otherwise the bearing from the last point (only after a move of at least 5 m, so GPS noise does not spin the arrow).
6. At ARRIVED and IN_PROGRESS there is nothing left to drive: no line, 0 km, 0 min. COMPLETED or CANCELLED: the route is forgotten and the routes answer **409**.

**Demo simulation** (`DemoSimulationService`): moves the assigned provider along the OSRM route **every 2 seconds** (10 to 45 points, about 50 m apart) through the **same** `moveProvider()` as a real phone, so the map, the ETA, the share page and the socket events behave exactly as in real life (`simulated: true`, `demo: { step, steps }`). `autoStatus` (default `true`) moves ACCEPTED → ON_THE_WAY at the start and ON_THE_WAY → ARRIVED at the end, through `ProviderJobsService.updateStatus()` as the provider, so every rule still applies (e.g. the fuel must be paid before ON_THE_WAY). An ADMIN may always start it; with `DEMO_MODE=true` the request's customer and provider may too (otherwise **403**). **409** if it is already running, the job is not ACCEPTED / ON_THE_WAY, or the provider is already at the customer. The `setInterval` is registered in `SchedulerRegistry` and cleared when the run ends, is stopped, or the app shuts down (`OnModuleDestroy`).

**Socket events** (Day 9 additions):

| Event | Room | Payload |
|---|---|---|
| `provider:location` | `request:<id>` | `{ requestId, providerId, lat, lng, heading, at, distanceKm, etaMinutes, nearby, pathIndex, source, simulated, demo? }` (the Day 5 `PATCH /providers/me/location` still sends `{ requestId, providerId, lat, lng, at }` and now also saves the point on the running job) |
| `provider:location` | `track:<id>` | the same **without** `requestId` and `providerId` |
| `request:status` | `track:<id>` | `{ status, at }` |

**Guest sockets** for the public share page: `io(url, { auth: { shareToken } })` without a JWT. The gateway checks the token (exists, at most 64 characters, not expired) and puts the socket **only** in `track:<id>`: it cannot join any other room (`request:join` answers "Log in to follow a request"), and it never gets ids, names, phones or prices.

### Partner and admin request lists (Day 4)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/partners/me/requests?status=&page=&limit=` | PARTNER, approved | Jobs done by my riders or mechanics (without the customer's phone) |
| GET | `/api/admin/requests?status=&service=&from=&to=&page=&limit=` | ADMIN | All requests. `from`/`to` are dates (`2026-12-01`, Pakistan time; `to` includes the whole day) or full ISO times. |
| GET | `/api/admin/requests/:id` | ADMIN | One request with its full history and **every offer** (who was asked, when, and what they answered) |

### Payments: the flow (Day 5)

```
FUEL:   rider accepts ─▶ customer pays the FUEL (FUEL_PREPAY) or chooses CASH ─▶ rider may go ON_THE_WAY
        ... ─▶ COMPLETED ─▶ customer pays the SERVICE part ─▶ review, invoice, earnings
Others: ... ─▶ COMPLETED ─▶ customer pays the whole price (SERVICE) ─▶ review, invoice, earnings
```

- The rider buys the fuel at the pump before setting off, so for FUEL the **fuel cost** (litres x price) is paid first. `ON_THE_WAY` returns **409** until the fuel is PAID or a PENDING cash payment exists (cash on delivery). The rest (base fee, distance, delivery fee, night surcharge) is the **service part**, paid after COMPLETED.
- Other services pay everything after COMPLETED, nothing before.
- The body has **no amount**. The server works out what is due now (pure functions in `payment-rules.ts`), so a customer cannot pay PKR 1 for a PKR 1,000 job.
- Payment statuses: `PENDING` (cash not collected yet), `PAID`, `FAILED` (card declined, or cash never collected) and `REFUNDED`.

### Payments (Day 5)

| Method | URL | Access | Description |
|---|---|---|---|
| POST | `/api/payments/requests/:id/pay` | CUSTOMER (owner), 20/min | Body `{ method, cardNumber?, mobileNumber? }`. Pays what is due now and returns **201** with the payment and the summary. **409** if nothing is due yet, it is already paid, the request is cancelled or a payment is still processing. |
| POST | `/api/payments/requests/:id/cash-received` | PROVIDER (assigned), approved | The provider got the cash: every PENDING cash payment becomes PAID. **409** if no cash is waiting. |
| GET | `/api/payments/requests/:id` | owner, its provider, their partner, ADMIN | Every payment of the request, newest first, and what is still due |

| `method` | What happens |
|---|---|
| `CASH` | Saved as **PENDING**. It becomes PAID when the provider calls `cash-received`. |
| `WALLET` | The wallet debit and the PAID payment are saved in **one transaction**. Too little balance returns **402** and nothing is saved. |
| `CARD` | Needs `cardNumber` (Luhn check, `@IsCreditCard`). Charged through the `PAYMENT_GATEWAY` token. The test card **`4000 0000 0000 0002`** is declined: the attempt is saved as FAILED and the answer is **402**. Any other valid card number (e.g. `4242 4242 4242 4242`) succeeds. The card number is never stored; the payment keeps only a reference such as `SIM-CARD-9F2C61A0B3`. |
| `JAZZCASH` / `EASYPAISA` | Needs `mobileNumber` (`03XXXXXXXXX`) and goes through the same gateway |

`cardNumber` is only checked for CARD and `mobileNumber` only for JazzCash and Easypaisa (`@ValidateIf`). The gateway is called **outside** the database transaction, so no row stays locked while the outside company answers.

Refunds go to the customer's **wallet**:

- **Cancel** after paying: every PAID payment is refunded in the cancel transaction (`REFUNDED`, with `refundedAmount`). A cash payment that was never collected becomes FAILED. The Day 4 cancellation fee is recorded on the request but is not taken from the refund.
- **Fewer litres delivered** (`litresDelivered` at COMPLETED): a prepaid fuel payment gets the difference back. A pending cash payment is lowered instead.

### Wallet (Day 5, CUSTOMER only)

| Method | URL | Description |
|---|---|---|
| GET | `/api/wallet/me?page=&limit=` | My balance and my transactions, newest first. Each transaction has `type` (CREDIT/DEBIT), `amount`, `reason`, `balanceAfter` and the linked payment. |
| POST | `/api/wallet/top-up` | 10/min. Body `{ amount, method: CARD \| JAZZCASH \| EASYPAISA, cardNumber? \| mobileNumber? }`. From PKR 100 to **PKR 20,000** per top-up (more returns **400**). The declined test card returns **402**. |

Every credit and debit (top-up, wallet payment, refund) goes through **one method**, `WalletService.post()`, inside the caller's transaction. It locks the wallet row (`SELECT ... FOR UPDATE`), works in **paisa** (whole numbers, so 0.1 + 0.2 is exactly 0.3), saves the transaction with its `balanceAfter`, and refuses to go below 0 (**402**). A CHECK constraint (`balance >= 0`) protects the table too.

### Earnings (Day 5)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/providers/me/earnings?period=today\|week\|month` | PROVIDER, approved | Totals (jobs, service amount, commission, **net earnings**, fuel collected for the pump), a line per service and my latest jobs. `today` starts at midnight **Pakistan time**; `week` and `month` are the last 7 and 30 days. Default `today`. |
| GET | `/api/partners/me/earnings?period=` | PARTNER, approved | One line per rider or mechanic, plus the **fuel sold** through my riders (that money belongs to the pump) |
| GET | `/api/admin/stats` | ADMIN | Now also has `revenue` (all time and last 30 days), `flaggedProviders` and the fuel receipt counts |

- The setting **`PLATFORM_COMMISSION_PERCENT` = 10** is taken from the **service part only**. The fuel is passed through to the pump without commission.
- An `Earning` row (gross, fuel, service, commission %, commission, provider amount) is created once a request is **COMPLETED and fully paid**. It is an `INSERT ... ON CONFLICT DO NOTHING` on a unique `requestId`, so two payments finishing at the same moment still create one row.
- Example: the seeded 3 L fuel job paid PKR 1,190.35 = 796.35 fuel (to the pump) + 394.00 service. Commission 39.40, provider 354.60.

### Reviews (Day 5)

| Method | URL | Access | Description |
|---|---|---|---|
| POST | `/api/requests/:id/review` | CUSTOMER (owner) | Body `{ rating: 1-5, comment? }` (whole stars, comment at most 500 characters). Only when **COMPLETED and fully paid** (**409** otherwise), and **once** per request (**409** the second time). |
| GET | `/api/providers/:id/reviews?page=&limit=` | **Public** | A provider's reviews, newest first: rating, comment, date and the customer's **first name only**. Unknown provider returns **404**. |
| GET | `/api/admin/providers?flagged=true` | ADMIN | Providers with a low rating, lowest average first |

- The review and the new `ratingAvg` / `ratingCount` are saved in **one transaction** with the provider row locked, so two reviews at once cannot lose an update. The average is a running average rounded to 2 decimals.
- A provider is **flagged** (`isFlagged`, `flaggedAt`) when they have **at least 5 reviews** and the average drops **below 3.0**. The admins get a `PROVIDER_FLAGGED` notification. The flag is removed when the average recovers.

### Leaderboard and badges (Day 5)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/leaderboard?period=week\|month&service=` | **Public** | Top 10 providers with rank, score (0 to 100) and its three `parts`, completed jobs, rating, average ETA vs average real arrival time, and their badges. `service` is optional (e.g. `FUEL`). Default `week`. |
| GET | `/api/providers/me/badges` | PROVIDER, approved | My badges this week, my rank this week, and every badge winner |

```
score = 100 x ( 0.4 x jobs / most jobs of anyone in the period
              + 0.4 x rating / 5                     (no reviews yet: a neutral 3 stars)
              + 0.2 x punctuality )                  (ETA / real trip time, at most 1; not measured: 0.5)
```

The real trip time is from `ON_THE_WAY` (or `ACCEPTED`) to `ARRIVED`, read from the status history with one SQL query (`LATERAL` joins). Ties go to more jobs, then the higher rating, then the name.

| Badge (last 7 days, all services, one winner each) | Rule |
|---|---|
| **Fastest Rescuer** | Lowest average arrival time |
| **5★ Hero** | Highest average rating, at least 4.5 from 5 or more reviews |
| **Most Jobs this Week** | Most completed jobs |

### Invoices (Day 5)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/requests/:id/invoice` | the customer (owner), the assigned provider, ADMIN | A **PDF** (`application/pdf`, shown inline) made with pdfkit. Only for COMPLETED requests (**409** otherwise). Partners get **403**. |

- The invoice number is `HMR-<completion date in Pakistan>-<first 8 characters of the request id>`, e.g. `HMR-20261215-1B9D6BCD`.
- It shows the customer, vehicle, provider and partner, the service details, the price breakdown, every payment with its method and reference (failed attempts are left out), refunds, the totals and the balance due. Times are in Pakistan time.
- A copy is saved to `backend/invoices/` (git-ignored, made at startup) with `fs.promises.writeFile`. In Swagger, use the **Download file** link under the response.

### Fuel receipt check (Day 5)

| Method | URL | Access | Description |
|---|---|---|---|
| POST | `/api/requests/:id/fuel-receipt` | PROVIDER (assigned), approved, 10/min; Day 9: also the CUSTOMER of the request | `multipart/form-data`, field **`receipt`**: a JPG, PNG or WEBP photo of the pump receipt, at most **5 MB** (`ParseFilePipe`). Only for **FUEL** requests (**400** otherwise) that are **COMPLETED** (**409** before). Day 9: another customer gets **403** ("You can only upload the receipt of your own fuel request"), another provider **403**. |
| PATCH | `/api/admin/requests/:id/receipt-check` | ADMIN | Decide an **UNREADABLE** receipt by hand. Body `{ status: MATCH \| MISMATCH, note, litresRead?, amountRead? }`. **409** if the receipt is not UNREADABLE. |
| GET | `/api/admin/requests?receipt=MISMATCH` | ADMIN | Requests whose receipt did not match (also `MATCH` or `UNREADABLE`) |

1. The photo is read by **OCR** through the `OCR_SERVICE` token (`TesseractOcrService`, tesseract.js with the English model shipped in `node_modules`, so no internet is needed). One worker is started on the first upload and stopped when the app shuts down. Reading times out after 30 s.
2. `receipt-parser.ts` finds the **litres** and the **amount** in the text (labels such as `Volume`, `Qty`, `Litres`, `Amount`, `Total`, `Rs`). It ignores the date, the time and the price per litre.
3. They are compared with what the receipt **should** say: the litres delivered (or ordered) and the fuel line of the final bill. The tolerance is **5%**.

| Result | When | Who is told |
|---|---|---|
| `MATCH` | Both values were read and both are within 5% | Nobody |
| `MISMATCH` | A value that was read is more than 5% off | The partner (pump owner) and every admin (`RECEIPT_MISMATCH` notification) |
| `UNREADABLE` | Nothing was read, or only one value could be read and it was fine | The admins, who decide by hand. The provider may also upload a clearer photo. |

The result is stored on the request as `receiptCheck`: `status`, `litresRead`, `amountRead`, `expectedLitres`, `expectedAmount`, `tolerancePercent`, `notes` (why), `imageUrl`, `ocrConfidence`, `checkedAt` and, after an admin decision, `review` (who, when, note). The raw OCR text is shown to admins only. A new photo is accepted only while the check is UNREADABLE (**409** after MATCH or MISMATCH). `postman/sample-fuel-receipt.png` is a test receipt: **3.00 L, Rs 796.35**.

### Notifications and live updates (Day 5)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/notifications/me?unread=true&page=&limit=` | Logged in | My notifications, newest first, with `unreadCount`. This is also the **polling fallback** when the socket is not connected. |
| PATCH | `/api/notifications/:id/read` | Logged in | Mark one as read. Someone else's notification returns **404**. |
| PATCH | `/api/notifications/me/read-all` | Logged in | Mark all mine as read |
| PATCH | `/api/providers/me/location` | PROVIDER, approved, online | (Day 3 route) Now also sends the new position to the customer's live map |

Notification types: `REQUEST_STATUS`, `NEW_OFFER`, `PAYMENT`, `WALLET`, `REVIEW`, `RECEIPT_MISMATCH`, `RECEIPT_UNREADABLE`, `PROVIDER_FLAGGED` and (Day 6) `SOS`.

**Socket.io** runs on the same port as the API (`http://localhost:4000`, default path `/socket.io`, not under `/api`):

```js
const socket = io('http://localhost:4000', { auth: { token: accessToken } });
socket.on('request:status', (event) => console.log(event));
socket.emitWithAck('request:join', { requestId }); // follow one request
```

- **Login:** the access token is checked when the socket connects (`auth.token`, or an `Authorization: Bearer` header), with the same rules as `JwtAuthGuard`. A missing, wrong or expired token, or a deactivated account, is refused before the connection opens.
- **Rooms:** every socket joins `user:<id>` and the `request:<id>` rooms of its active requests. `request:join` adds another request, but only if the user may see it (same rule as `GET /api/requests/:id`). Day 6: ADMIN sockets also join the `admins` room, so an SOS reaches every admin dashboard with one emit.
- Events are sent **after** the database transaction has committed, so nobody is told about a change that was rolled back.

| Event (server to browser) | Room | When |
|---|---|---|
| `connected` | the socket | After login: my user id and my rooms |
| `request:status` | `request:<id>`, the customer, the provider | ACCEPTED, ON_THE_WAY, ARRIVED, IN_PROGRESS, COMPLETED, CANCELLED, searching again |
| `offer:new` | `user:<provider>` | A job to accept within 45 s |
| `provider:location` | `request:<id>` (Day 9: also `track:<id>`) | The assigned provider moved (live map); Day 9 payload under [Live tracking](#live-tracking-day-9) |
| `payment:updated` | `request:<id>`, the customer, the provider | Paid, failed, cash confirmed, refunded |
| `notification:new` | `user:<id>` | A new row in `GET /api/notifications/me` |
| `sos:new` (Day 6) | `admins` | A customer pressed SOS: the alert with the customer's name, phone, map link and message |
| `sos:resolved` (Day 6) | `admins` | An admin resolved an SOS, so the other admin screens can update |

### Weather alerts (Day 6)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/weather/alerts?lat=&lng=` | **Public** | Fog, rain, wind and smog alerts at one point, now and in the next 12 hours, worst first. `lat` / `lng` go through `ParseCoordinatePipe` (numbers inside Islamabad/Rawalpindi). |
| POST | `/api/weather/route-alerts` | **Public** | Body `{ "points": [{ "lat": 33.7108, "lng": 73.0612 }, ...] }`, 1 to 10 points. The worst alert at each point and the `overallLevel` of the route (`null` = all clear). Answers 200. |

The data comes from **Open-Meteo**: the forecast API (visibility, precipitation, weather code, wind speed; now and the next 12 hours) and the air-quality API (PM2.5, US AQI). Each call has a 5-second timeout. Answers are cached in memory for 15 minutes per point rounded to 2 decimals (about 1 km), so nearby route points share one call. If Open-Meteo fails, the answer is still **200**: `{ "alerts": [], "source": "unavailable" }`. If only the air-quality server fails, the fog, rain and wind alerts still work.

| Alert | WARNING (now) | DANGER (now) |
|---|---|---|
| `FOG` | visibility < 1000 m, or weather code 45 / 48 | visibility < 200 m |
| `RAIN` | > 5 mm/h, or a thunderstorm (code 95 / 96 / 99) | > 15 mm/h, or hail (code 96 / 99) |
| `WIND` | > 50 km/h | > 75 km/h |
| `SMOG` | US AQI > 150 or PM2.5 > 55 µg/m³ | US AQI > 300 or PM2.5 > 225 µg/m³ |

Fog, rain or wind that is not happening now but is forecast in the next 12 hours is an **INFO** alert with `expectedAt` (Pakistan time). Every alert has `message` (English) and `messageUrdu` (Roman Urdu), e.g. *"Dense fog (visibility 400 m). Drive slowly with low-beam lights and keep a long gap."* and *"Ghani dhund (nazar 400 meter). Ahista chalayein, low-beam lights on rakhein aur fasla zyada rakhein."*

### SOS (Day 6)

| Method | URL | Access | Description |
|---|---|---|---|
| POST | `/api/sos` | CUSTOMER, 10/min | Body `{ "lat": 33.7077, "lng": 73.0498, "requestId"?: "<uuid>", "message"?: "Two men are following my car" }`. Answers **201**. |
| GET | `/api/admin/sos?status=OPEN&page=1&limit=50` | ADMIN | OPEN alerts first, then newest first. `status` is `OPEN` or `RESOLVED` (lower case also works). |
| PATCH | `/api/admin/sos/:id/resolve` | ADMIN | Body `{ "note"?: "Called the customer, she is safe" }`. A second resolve gives **409**, an unknown id **404**. |

What `POST /api/sos` does, in this order:

1. **Finds the job.** A `requestId` in the body must be one of the customer's own requests (someone else's gives **404** and nothing is saved). Without one, the customer's latest active request is used, if there is one.
2. **Saves the alert first** (`sos_alerts`, status OPEN), so it is never lost, even if a notification fails afterwards.
3. **Tells the admins**: Socket.io `sos:new` to the `admins` room, and an `SOS` notification for every admin.
4. **Tells the partner** (the pump or workshop of the assigned provider) with a notification, but only while that job is still active.
5. **Answers with the help**, so the phone can act at once:

| Field | What it holds |
|---|---|
| `sos` | The saved alert (id, status, position, message, request, customer) |
| `emergencyNumbers` | Rescue 1122 (ambulance, fire, accidents), Motorway Police 130, Police 15 |
| `mapsUrl` | `https://www.google.com/maps/search/?api=1&query=33.7077,73.0498` |
| `shareUrl` | The public tracking link of the active job (`/api/track/<shareToken>`), or `null` without one |
| `contactMessages` | One per emergency contact: `text`, plus an `smsUrl` (`sms:03005556677?body=...`) and a `whatsappUrl` (`https://wa.me/923005556677?text=...`) with the text already filled in |
| `notified` | `{ "admins": true, "partner": true }` |

The text for a contact:

```
Assalam o Alaikum Bilal, this is Ayesha Khan.
I need help, mujhe madad chahiye (Hamraah SOS).
"Two men are following my car"
My location: https://www.google.com/maps/search/?api=1&query=33.7077,73.0498
Follow my Hamraah help live: http://localhost:4000/api/track/<shareToken>
If you cannot reach me, call Rescue 1122 or Police 15.
```

The server does not send the SMS itself. The app opens the `sms:` or `wa.me` link, so the message comes from the customer's **own number**, which the contact knows and trusts, and no paid SMS gateway is needed.

### Voice intent (Day 6)

| Method | URL | Access | Description |
|---|---|---|---|
| POST | `/api/ai/voice-intent` | CUSTOMER, 20/min | Body `{ "text": "...", "lang": "ur" \| "en" }`, text up to 500 characters. Answers **200** (nothing is created). |

The browser turns speech into text, and this route turns the text into a pre-filled booking form. The customer still checks it and presses Book; nothing is booked here.

```json
// POST /api/ai/voice-intent
{ "text": "Mera petrol khatam ho gaya hai, 3 litre chahiye, F-7 Markaz ke paas", "lang": "ur" }

// 200
{ "serviceCode": "FUEL", "litres": 3, "placeText": "F-7 Markaz", "confidence": 0.75, "provider": "rules" }
```

| Sentence | Answer (keyword rules) |
|---|---|
| `Front left tyre is flat near Faisal Mosque` (en) | `TYRE`, `tyrePosition: FRONT_LEFT`, `problem: PUNCTURE`, `placeText: Faisal Mosque` |
| `گاڑی بند ہو گئی، اسٹارٹ نہیں ہو رہی` (ur) | `MECHANIC`, `problem: ENGINE_WONT_START`, `vehicleType: CAR` |
| `hello, how are you` | `serviceCode: null`, `confidence: 0` (the app shows the normal form) |

Which provider answers is decided once, at startup, by the `AI_PROVIDER` factory. The startup log says which one was chosen.

| `GEMINI_API_KEY` | Provider | How it works |
|---|---|---|
| empty (default) | `RuleBasedIntentProvider` | Offline keyword tables in English, Roman Urdu and Urdu script (petrol, diesel, tel, پٹرول; puncture, tyre/tire, pahiya, پنکچر; battery; mechanic, gaari band, start nahi; tow, kheench, کھینچ). A strong word counts 2 points, a weak one 1, and the service with most points wins. Litres come from digits, Urdu digits (۳) or words (teen, three, تین). Tyre position, problem, vehicle type and place (before *ke paas / mein*, after *near / at*, or a sector such as `G-9/2`) are read from the same sentence. |
| set | `GeminiIntentProvider` | Calls Gemini `generateContent` with a system prompt, `temperature: 0` and a JSON `responseSchema`, so the answer is strict JSON with only our enum values. Every field is checked again on our side (`sanitiseIntent`). On any error (no internet, timeout after 8 s, quota 429, broken JSON) it answers with the keyword rules instead, so the route never fails because of Gemini. |

`provider` in the answer says which one really answered (`"rules"` also after a Gemini failure).

### Partner and admin portals (Day 11)

The frontend's partner and admin portals needed a few routes and fixes. Everything else they show comes from the Day 1-10 routes.

**Prices are data.** `GET/PATCH /api/admin/settings` edits the `settings` table and `PATCH /api/admin/service-types/:code` the service fees. The pricing strategy reads both tables on every quote, so the **next quote** uses a new fuel price straight away. A booked request keeps the price it was booked with, because `priceEstimate` is stored on it. Earnings keep the commission % they were made with, because it is stored on each earning row. The allowed range of each setting is one table, `src/settings/setting-rules.ts`. The server checks every value against it, and the admin page gets the same table, so it shows the same limits:

| Key | Allowed | Unit |
|---|---|---|
| `FUEL_PRICE_PETROL`, `FUEL_PRICE_HIGH_OCTANE`, `FUEL_PRICE_DIESEL` | 50-1000 | PKR / litre |
| `DELIVERY_FEE_PER_KM` | 0-500 | PKR / km |
| `CANCELLATION_FEE` | 0-5000 | PKR |
| `NIGHT_SURCHARGE_PERCENT` | 0-100 | % |
| `NIGHT_START_HOUR`, `NIGHT_END_HOUR` | 0-23, whole numbers | hour |
| `COMMISSION_PERCENT` | 0-50 | % |

One bad value in `PATCH /api/admin/settings` gives 400 and saves **nothing**, so there is never a half-changed price list.

**Services a business offers** (`partner_services`, a many-to-many join table). Before Day 11 a partner had no list of services. `src/partners/partner-services.ts` holds the rules: a petrol pump may offer FUEL, TYRE and BATTERY and must include FUEL, because its riders deliver the pump's fuel. A workshop may offer MECHANIC, TYRE, BATTERY and TOWING, but not FUEL. Registration without `services` gets the default for the type, and `npm run seed` gives the demo businesses theirs.

**Partner onboarding.** `GET` and `PATCH /api/partners/me` now work in every status, so a PENDING or REJECTED business can see its status and fix its details. The work routes (providers, jobs, earnings) still need approval (`@RequireApproved`).

**Admin cancel.** `POST /api/admin/requests/:id/cancel { reason }` goes through the same code as the customer's cancel (`cancelRequest()`), with two differences: no ownership check and **no fee**. The state machine still decides, so a request whose work has started (IN_PROGRESS) gives 409. The reason is saved as "Cancelled by Hamraah support: ...", and the customer, the provider and the admins get the usual `request:status` event.

**Live map and dashboard.** `GET /api/admin/requests/live` returns at most 200 open requests, oldest first, with the minutes waited and `noProviderAvailable`. It leaves out the customer's phone: a map needs no phone. `GET /api/admin/dashboard` groups by the **Pakistan** date in SQL (`createdAt AT TIME ZONE 'Asia/Karachi'`). The bucket maths (`src/admin/dashboard-math.ts`) is pure and unit-tested. From Day 11, every `request:status` event also goes to the `admins` room, so the admin dashboard updates live.

**Partner invoice.** The pump or workshop of the provider on a job may download its invoice. The partner's copy has no customer phone or email, and it is not saved to `invoices/`.

### Warning lights (Day 12)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/warning-lights/status` | CUSTOMER | `{ status, message, classes, knownLights }`. The page asks this first, so it can show "still being trained" instead of an upload box that would fail. |
| GET | `/api/warning-lights/guide` | CUSTOMER | The 14 lights from the JSON file, worst first, without the alias lists |
| POST | `/api/warning-lights/scan` | CUSTOMER, 10/min | multipart/form-data, field **`image`**. **201** with the result; **400** no photo, not a real JPG/PNG/WEBP, over 5 MB, or a photo the detector cannot open; **503** detector offline or not trained |
| GET | `/api/warning-lights/scans` | CUSTOMER | My scans, newest first, paginated like every list (`{ data, meta: { total, page, limit, totalPages } }`) |

**Three parts, three processes.** The photo goes React → NestJS → the Python service (`../ml-service`, FastAPI + ONNX Runtime) and back. Python finds the lights; NestJS adds what they mean, saves the scan and returns one answer:

```
POST /api/warning-lights/scan  (image)
  1. ParseFilePipe          size ≤ 5 MB and real JPG / PNG / WEBP bytes (magic numbers, not the file name)
  2. ML_SERVICE.predict()   POST {ML_SERVICE_URL}/predict → [{ class, confidence, box }] + image size
  3. catalogue.isIgnored()  Day 12B: drop the speedometer digits 0-9 (ignoredClasses in the JSON)
     catalogue.match()      class name → light in data/warning-lights.json (unknown → safe default)
  4. AI_PROVIDER            short explanation: Gemini, or the rules when there is no key or Gemini fails
  5. repository.save()      WarningScan row (customer, lights found, worst severity, service), no photo
```

```json
// 201 (trimmed)
{
  "id": "4c1e…",
  "severity": "SERVICE_SOON",
  "lights": [
    {
      "key": "CHECK_ENGINE", "name": "Check engine", "known": true, "severity": "SERVICE_SOON",
      "meaning": "The engine computer found a fault in the engine, fuel or exhaust system, …",
      "whatToDo": ["If the light is steady, drive gently and have a mechanic read the fault code soon.", "…"],
      "service": { "code": "MECHANIC", "details": { "problem": "OTHER" } },
      "confidence": 0.9, "classes": ["check_engine"]
    }
  ],
  "detections": [
    { "class": "check_engine", "key": "CHECK_ENGINE", "name": "Check engine", "severity": "SERVICE_SOON",
      "confidence": 0.9, "box": { "x1": 120, "y1": 150, "x2": 180, "y2": 210 } }
  ],
  "suggestedService": {
    "code": "MECHANIC", "lightKey": "CHECK_ENGINE", "lightName": "Check engine",
    "details": { "problem": "OTHER", "notes": "Dashboard warning light (photo scan): Check engine" }
  },
  "explanation": { "text": "The Check engine light is on: … Drive carefully and get it checked soon. …", "provider": "rules" },
  "image": { "width": 960, "height": 540 },
  "model": "warning_lights.onnx"
}
```

**Severity** (the `WarningSeverity` enum): `STOP_NOW` (oil pressure, coolant temperature, brake), `SERVICE_SOON` (check engine, battery, ABS, airbag, tyre pressure, power steering, traction control, and any unknown light), `INFO` (low fuel, seatbelt, door open). The scan's severity is the worst light found, `null` when none was found.

**Class names → our lights.** Every dataset names its classes differently (`Check Engine`, `engine_light`, `checkEngine`). `WarningLightCatalogue.match()` normalises the name (camelCase split, lower case, `_` and `-` to spaces) and picks the **longest** alias that appears as whole words, so `low tyre pressure` is TYRE_PRESSURE and not a shorter alias. A class that matches nothing gets the `unknown` entry: severity SERVICE_SOON and "if it is red or flashing, stop safely".

**Book this service.** `suggestedService` is the service of the most urgent light that has one (seatbelt and door open have none). For a MECHANIC job, the booking form needs notes, so the server fills them with the names of the lights. The page opens the booking wizard with these values in the URL; the customer still checks them and presses Book.

**When the detector is not there.** `ML_SERVICE` is chosen once at startup, like `AI_PROVIDER`. The HTTP class never throws: it answers a result (`OK`, `BAD_IMAGE`, `MODEL_NOT_TRAINED` or `UNAVAILABLE`), and the service turns the last two into a **503** with a friendly message. Nothing is saved for a scan that did not run. The guide and the history keep working.

| Situation | Answer |
|---|---|
| `ML_SERVICE_URL` empty | `UnavailableMlService` → 503 "The warning-light detector is unavailable right now…" |
| Python service not running, or slower than 20 s | 503, the same message (the error is logged as a warning, not an error with a stack) |
| Python service running, no `models/warning_lights.onnx` | 503 "The warning-light detector is not trained yet…" |
| Python service answers 400 / 413 / 415 | 400 with its reason (e.g. a damaged photo) |

**The trained model (Day 12B).** `../ml-service/models/warning_lights.onnx` was trained in Colab (YOLOv8n, test precision 0.84, recall 0.43, mAP@50 0.59 – details and sample predictions in [../ml-service/README.md](../ml-service/README.md)). It knows 19 classes:

- 10 warning lights, each matched to its own light: ABS → ABS, Braking System Issue → BRAKE, Charging System Issue → BATTERY, Check Engine → CHECK_ENGINE, ESP → TRACTION_CONTROL, Engine Temperature Warning → COOLANT_TEMPERATURE, Low Oil Pressure → OIL_PRESSURE, SRS-Airbag → AIRBAG, Tire Pressure Warning → TYRE_PRESSURE, and **Master warning light → MASTER_WARNING**, a new 14th entry (before, it would have shown as "Unknown warning light").
- 9 digit classes (`0`–`9`, without `5`): the dataset also labels the numbers of the speedometer. They are listed in `ignoredClasses` at the top of the JSON, and `WarningLightsService` drops those boxes **before** matching, so they are never saved, drawn or explained; `GET /status` leaves them out of `classes` too. A photo with only digits on it answers "no warning lights found".
- A unit test reads `../ml-service/models/classes.json` and fails if a class is neither ignored nor matched, so the next training run cannot silently bring back "Unknown light" cards.

### Professional tables (UI round)

The frontend's lists became professional tables, with sortable columns, status chips that show live counts, and a
drawer that can open any row from a link. The backend part:

**Sorting with a whitelist.** Every list takes `?sort=&order=asc|desc`. `SortedPaginationQueryDto` adds `order`,
and each list's DTO adds `sort` with `@IsIn([...])`. A column that is not on the list is a **400**
(`sort must be one of: …`), and the name is then mapped to SQL on the server (`REQUEST_SORT_SQL` in
`requests.service.ts`). The text of `?sort=` never reaches the SQL, so it cannot be used for SQL injection.

| List | `sort` values |
|---|---|
| Requests (`/admin/requests`, `/requests/my`, `/providers/me/jobs`, `/partners/me/requests`) | `createdAt` (default), `status` (in the flow order: PostgreSQL sorts an enum in its declared order), `price` (`COALESCE(finalPrice, priceEstimate)`: what the customer really pays), `service`, `customer`, `provider` |
| Users (`/users`) | `createdAt`, `name`, `email`, `role` |

Ties are broken by the newest first and then the id, so a row never shows up on two pages.

**Faceted counts.** Every page of results now has `counts` next to `data` and `meta`, for example
`{ SEARCHING: 3, COMPLETED: 41, …, all: 74 }`. `countBy()` in `src/common/list-tools.ts` clones the query
**before** the chip's own `WHERE` is added and runs `GROUP BY` with `COUNT(DISTINCT id)`. So the counts follow the
search, the service and the dates, but not the status itself. Choosing "Completed" does not turn every other chip
into 0. Each list counts its own column:

| List | Counted by |
|---|---|
| Requests and jobs | status (every `RequestStatus`, 0 when none) |
| Users | role |
| Approvals (`/admin/partners`, `/admin/providers`) | approval status |
| SOS (`/admin/sos`) | open / resolved |
| Reviews (`/admin/reviews`) | stars, 1 to 5 |

**Paging.** The request lists page with `offset` / `limit`, not TypeORM's `skip` / `take`. The list query only joins
many-to-one relations, so one SQL row is one request. `skip` / `take` would wrap the query in a `SELECT DISTINCT id`
sub-query that cannot `ORDER BY` an expression such as `COALESCE(…)`.

**Search by short number.** The request search also matches the customer's and provider's names, and the start of
the id: `#1B9D6BCD`, as shown in the tables, finds the request.

**`GET /api/users/:id` (admin).** It opens the user drawer from a link (`/admin/users?id=…`) when that user is not
on the current page.

**Live lists for partners.** `request:status` also goes to the partner owner's own room when the job belongs to a
business (`LiveUpdatesService`). This lets the partner's Jobs list update live like the others, and a new booking
already reaches the `admins` room.

### Error format

Every error has the same JSON shape, made by the global `AllExceptionsFilter`:

```json
{
  "statusCode": 403,
  "message": "Only ADMIN accounts can use this route",
  "path": "/api/users",
  "timestamp": "2026-12-14T18:03:31.531Z"
}
```

For validation errors, `message` is a list with one message per broken rule.

## Security (Day 2)

| What | How |
|---|---|
| Passwords | Stored only as **bcrypt** hashes (10 rounds, salt included). `passwordHash` has `select: false` and `@Exclude()`, so it never appears in a response. |
| Login errors | Unknown email and wrong password give the **same** 401 message, and both run a bcrypt comparison, so attackers cannot find out which emails are registered. |
| Access token | JWT, 15 minutes, signed with `JWT_ACCESS_SECRET`. Payload: `sub` (user id), `email`, `role`. |
| Refresh token | JWT, 7 days, signed with a **different** secret (`JWT_REFRESH_SECRET`), so one token type cannot be used as the other. Only a bcrypt hash of its SHA-256 fingerprint is stored. bcrypt reads only 72 bytes, and every JWT starts with the same header, so the fingerprint is hashed instead of the token. Each refresh issues a new pair and invalidates the old token (rotation). Logout sets the hash to `null`. |
| Authentication | Global `JwtAuthGuard` (`APP_GUARD`). It checks the token, then loads the user, so a deactivated account is blocked at once. |
| Authorization | Global `RolesGuard` reads `@Roles(...)` with `Reflector`. The vehicle routes also check **ownership** (403 if the vehicle is not yours). |
| Rate limiting | `@nestjs/throttler`: 100 requests per minute per IP by default; login and register 5 per minute, refresh 10 per minute. Over the limit returns **429**. |
| Input | Global `ValidationPipe` (whitelist + forbidNonWhitelisted), so unknown fields such as `role` are refused. `ParseUUIDPipe` checks every `:id`. |
| SQL injection | Every query uses TypeORM parameters (`:search`), never string concatenation. |

Access tokens are **stateless**: after logout, the access token keeps working until it expires (at most 15 minutes), and only the refresh token is revoked. This is the normal trade-off of short-lived JWTs. Deactivated users are an exception, because the guard checks `isActive` in the database on every request.

## Security (Day 3)

| What | How |
|---|---|
| Approval | `@RequireApproved()` and the global `ApprovedGuard`, the 4th guard after `RolesGuard`. PENDING or REJECTED partners and providers get **403** on work routes, with their status and the rejection reason. |
| Roles from the route | The registration routes set the role (`PARTNER` or `PROVIDER`) and the `PENDING` status themselves. A `role` or `verificationStatus` field in the body is refused with 400. |
| Uploads | Multer keeps the file in memory until `ParseFilePipe` has checked the size and the real type, so an invalid file never reaches the disk. File names are random, so no name chosen by the user is used. Static files are served with `X-Content-Type-Options: nosniff`, without folder listing and without dotfiles. |
| Public data | `GET /api/partners` selects public columns only. `GET /api/providers/nearby` returns a safe view with the position rounded to about 100 m. A partner's provider list leaves out CNIC numbers. |
| Ownership | `/partners/me/providers/:id/remove` only searches the logged-in partner's own providers, so another partner's provider returns 404. |
| Location | Every `lat`/`lng` must be inside Islamabad/Rawalpindi (custom validator for bodies, custom pipe for query strings). |
| Transactions | Registration saves the `User` and its `Partner` or `ProviderProfile` in one transaction, so a failure never leaves a login without a business or profile. |

## Security (Day 4)

| What | How |
|---|---|
| Race-safe accept | `accept` runs in a transaction and locks the request row (`SELECT ... FOR UPDATE`, TypeORM `lock: { mode: 'pessimistic_write' }`). When two providers press Accept at the same moment, the second one waits, then sees `ACCEPTED` and gets **409**. The offer timer and the accept also guard each other: an offer only expires with `UPDATE ... WHERE status = 'OFFERED'`. |
| One active request | Checked in `RequestsService`, and also by a **partial unique index** in PostgreSQL (`customerId` unique `WHERE status NOT IN ('COMPLETED', 'CANCELLED')`), so even two bookings sent at the same instant cannot both succeed. |
| Secrets | `otpCode` and `shareToken` have `select: false`: normal queries never load them. They are loaded only for the customer's own view. |
| Who sees what | Responses are built field by field per viewer (`request-view.ts`): the OTP and the tracking link only for the customer; the customer's phone only for the assigned provider and the admin; the provider's live location only while the job is running. |
| OTP | Random (`crypto.randomInt`), compared in constant time (`timingSafeEqual`), locked after 5 wrong tries (**423**). The try counter is saved even when the answer is wrong. |
| Share link | 192-bit random token; limited public data; expires 2 hours after the job ends (**410**); 30 requests per minute. |
| Rate limiting | Quote 20/min and booking 10/min per IP. |
| Job steps | Only the assigned provider can move a job, one step at a time (state machine); IN_PROGRESS needs the verified OTP. |

## Security (Day 5)

| What | How |
|---|---|
| Amounts | The pay route has **no amount field**: the server decides what is due from the locked request row. Money is added and compared in **paisa** (whole numbers), so rounding can never create or lose a rupee. |
| Double payment | `pay` locks the request row, so a double click waits for the first payment. A **partial unique index** (`requestId`, `type`) `WHERE status IN ('PENDING', 'PAID')` also stops two live payments of the same kind at the database level. |
| Wallet | One method (`WalletService.post()`) for every credit and debit, a row lock on the wallet, `balanceAfter` on every row, and a CHECK constraint `balance >= 0` |
| Cards | Card numbers are Luhn-checked, used for one gateway call and never stored or logged. The payment keeps only the gateway reference; a top-up's wallet line shows the last 4 digits ("Top-up via Card ending 4242"). |
| Outside calls | The payment gateway and the OCR run **outside** database transactions, so a slow outside answer never keeps a row locked. If the customer cancels while a card is being charged, the money goes straight back to the wallet. |
| Reviews | Only the owner, only after COMPLETED and fully paid, only once (a unique `requestId` too), whole stars 1 to 5 (also a CHECK constraint). The public list shows only the customer's first name. |
| Invoices | Only the customer, the assigned provider or an admin. Partners and other customers get **403**. |
| Receipts | Only the provider who delivered the fuel can upload. The photo is checked by `ParseFilePipe` (size and real type) **before** it is written to disk; a new photo is only accepted while the check is UNREADABLE; the raw OCR text is shown to admins only. |
| Socket.io | The access token is checked **before** the connection opens (same checks as `JwtAuthGuard`). A user can only join `request:<id>` rooms they may see. The 4 global HTTP guards skip WebSocket messages (`context.getType() !== 'http'`), because the gateway has its own login check. |
| Notifications | Every route works on the caller's own rows only, so someone else's notification returns **404**, not 403 (no hint that it exists). |
| Rate limiting | Pay 20/min, top-up 10/min, receipt upload 10/min |

## Security (Day 6)

| What | How |
|---|---|
| SOS: whose request | The `requestId` is only searched among the caller's **own** requests, so someone else's request gives **404** (no hint that it exists) and no alert is saved. |
| SOS: who learns what | The tracking link and the partner notification are only used while the job is **active**, so a finished job's link is never handed out again. Admins get the customer's phone; the contacts get only the text the customer sends them. |
| SOS: never lost | The alert is saved **before** any notification. `LiveUpdatesService` catches its own errors, so a socket or notification failure can never undo or block an SOS. |
| SOS: two admins | Resolve is **one conditional UPDATE** (`... WHERE id = :id AND status = 'OPEN'`). If two admins press Resolve at the same moment, only one row changes; the other admin gets **409**. |
| Gemini key | Read from `.env`, sent in the `x-goog-api-key` **header** (never in the URL, where it would end up in logs), and never logged. Without a key nothing is sent to Google. |
| Prompt injection | The customer's sentence is sent as quoted **data**, and the system prompt says never to follow instructions inside it. Even so, the answer is not trusted: `sanitiseIntent()` keeps only known enum values, litres above 0 and at most 100, fields that belong to the chosen service, and a place of at most 100 characters. |
| AI limits | Text at most 500 characters, 8-second timeout, 20 calls per minute, `temperature: 0` (the same sentence gives the same answer). Any failure falls back to the offline rules. |
| Test database | `databaseNameFor()` refuses a `DB_NAME_TEST` equal to `DB_NAME`, and the e2e test checks the name of the **connected** database before it drops any table, so the tests can never wipe `hamraah_db`. |
| Rate limiting | SOS 10/min (enough for a real emergency, but it cannot flood the admins), voice intent 20/min |

## Security (Day 9)

| What | How |
|---|---|
| Who may move the marker | `PATCH /requests/:id/location` needs the PROVIDER role, an approved profile **and** `request.providerId` = this provider. Another provider gets **403**, a customer **403** (role), a finished job **409**. Coordinates go through `TrackLocationDto` (`@IsInServiceArea`, heading 0-360, `forbidNonWhitelisted`). |
| Who may see the route | `GET /requests/:id/route` uses the same `viewerFor()` rule as `GET /requests/:id`, so nobody can read another customer's location. |
| Share-page guests | The guest socket only joins `track:<id>`, and the `track:` payloads drop `requestId` and `providerId`. An expired link (2 h after the end) is refused at the handshake, like `GET /track/:token` (**410**). |
| Demo simulation | Admin only unless `DEMO_MODE=true` is set on purpose in `.env`; it goes through the normal status rules, at most one run per request, and every timer is cleared on stop or shutdown. |
| Customer receipt upload | The customer must own the request (`customerId`), the same file checks as the provider (type from the real bytes, 5 MB), and the raw OCR text stays admin-only. |
| Rate limiting | Location 60/min (one point per second is plenty), route 30/min (the server caches the route anyway). |

## Security (Day 12)

| What | How |
|---|---|
| The photo | Checked twice: `ParseFilePipe` here (5 MB, real JPG / PNG / WEBP **bytes**, not the file name or the browser's type), then Pillow in Python (format from the bytes, at most 40 megapixels, so a tiny file cannot unpack into a huge image). The photo is only kept in memory and is **never saved**: the scan row stores only what was found. |
| Who | CUSTOMER only (`@Roles`); the history is searched with the caller's `customerId`, so nobody sees another customer's scans, and `customerId` is not in the answer. |
| ML answer not trusted | `sanitisePrediction()` checks the Python answer before it is used: the image size must be there; rows without a class name, a number confidence or 4 corners are dropped; confidence is clamped to 0-1, boxes to the photo; at most 50 boxes. |
| AI answer not trusted | The Gemini explanation is cleaned (no markdown, at most 600 characters). If a STOP_NOW light was found and the text does not say "stop" or "pull over", it is thrown away and the rules' text is used, so the AI can never play down a dangerous light. |
| Python service | Separate process, only reachable from the backend's `ML_SERVICE_URL`. Its own limits: 5 MB (also checked from `Content-Length` before reading the body), 3 formats, 20 boxes per photo. |
| Training key | The Roboflow API key is typed into `getpass()` in Colab, never written in the notebook, and deleted after the download. `.env`, `ml-service/.venv` and the training output folders (`training/runs`, `training/datasets`) are git-ignored. |
| Rate limiting | Scan 10/min (each scan runs the model) |

## Demo data and logins

`npm run seed` reads `data/*.json` with Node `fs` and prints the full login table at the end.
**The password for every demo account is `Demo@123`.**

| Role | Email | Notes |
|---|---|---|
| ADMIN | `admin@hamraah.pk` | Full access |
| CUSTOMER | `ayesha@hamraah.pk` | Suzuki Alto (ICT-AQB-482), Islamabad, 2 emergency contacts |
| CUSTOMER | `ali@hamraah.pk` | Honda CG 125 (RIM-4521), Rawalpindi, 1 emergency contact |
| PARTNER | `tariq@hamraah.pk` | PSO Blue Area Service Station (and 7 more pumps and workshops) |
| PROVIDER | `usman@hamraah.pk` | Fuel rider at PSO Blue Area, online (and 19 more approved providers) |
| PROVIDER | `nasir@hamraah.pk` | Day 5: independent tyre provider, offline, **flagged** (2.64 from 12 reviews) |
| PARTNER | `asad@hamraah.pk` | Go Petroleum I-10 Markaz: **PENDING** (Day 3, for the admin demo) |
| PROVIDER | `danish@hamraah.pk` | Fuel rider at Shell F-8: **PENDING** |
| PROVIDER | `owais@hamraah.pk` | Independent tyre and battery provider: **PENDING** |

Running the seed again **repairs the login of every demo account**: the password goes back to `Demo@123` if you changed it, a deactivated demo account is re-activated, and Day 1 phones such as `0300-1112233` become `03001112233`. The "repaired" column of the seed summary shows how many accounts were fixed. Nothing else you edited is overwritten, and no rows are duplicated.

**Day 3:** the seed also repairs the **approval status**. The normal demo partners and providers go back to APPROVED (approved by the demo admin), and the 3 demo applications go back to PENDING, so you can repeat the admin demo after approving or rejecting them. Accounts you create through Swagger or Postman (for example `...@example.com`) are not removed.

| Seed file | What it holds |
|---|---|
| `vehicle-catalogue.json` | 13 common Pakistani cars and bikes, with engine cc, fuel type, tank capacity and tyre size |
| `petrol-pumps.json` | 6 partner petrol pumps and 2 workshops, each with an owner account, plus 1 PENDING pump (Day 3) |
| `providers.json` | 23 providers across 13 areas: 21 approved (10 online) and 2 PENDING. Fuel riders are linked to their pump. A row is APPROVED unless it says `"verificationStatus": "PENDING"`. Day 5 added Nasir Mehmood, a low-rated tyre provider in Westridge. |
| `service-types.json` | Fuel, Tyre, Battery, Mechanic and Towing, with base fee and per-km rate |
| `settings.json` | Fuel prices, delivery fee per km, night surcharge settings, (Day 4) the cancellation fee and (Day 5) `PLATFORM_COMMISSION_PERCENT` = 10 |
| `demo-users.json` | Admin and 2 customers, each with a vehicle and emergency contacts |
| `service-requests.json` | Day 4: finished requests, priced with the real pricing strategy, each with its offer and full status history. Day 5: 8 requests in all, with their payments, reviews and (optional) real arrival time |

The fuel prices in `settings.json` are demo values. Update them to the current rates if needed.

**Day 4 demo requests** (all finished, so Ayesha and Ali can book new ones straight away):

| Customer | Service | Provider | Result |
|---|---|---|---|
| Ayesha | Fuel, 5 L ordered, 4.5 L delivered (3 days ago, afternoon) | Usman | COMPLETED; final price recalculated for 4.5 L |
| Ayesha | Tyre puncture at 23:10 (9 days ago) | Shahid | COMPLETED with the 20% night surcharge |
| Ali | Battery jump-start (6 days ago) | Tahir | COMPLETED |
| Ali | Mechanic (yesterday) | Mudassar | CANCELLED while ON_THE_WAY, with the PKR 200 cancellation fee |

Their share tokens are `seed-<name>`, for example `GET /api/track/seed-ayesha-fuel`, which shows the **410** "link expired" answer. Running the seed again does not duplicate them.

**Day 5 demo requests** (added to the 4 above; all COMPLETED, paid and reviewed):

| Customer | Service | Provider | Payments | Review |
|---|---|---|---|---|
| Ayesha | Fuel, 3 L (2 days ago) | Usman | Fuel from the WALLET, service by JazzCash | 5★ |
| Ayesha | Mechanic (4 days ago) | Imran | CASH, confirmed by the provider | 5★ |
| Ali | Fuel, 3 L (yesterday) | Arshad | Fuel by CARD, service from the WALLET | 5★ |
| Ali | Tyre (5 days ago), arrived in 19 min against an ETA of 6 | Nasir | Easypaisa | 2★, which makes Nasir **flagged** |

The 3 Day 4 requests that were completed also got payments (cash, wallet, card) and a review. So after `npm run seed`:

- **Wallets:** Ayesha and Ali start with a demo top-up (PKR 5,000 and 3,000), then their wallet payments are taken from it: Ayesha has **PKR 3,850.45** and Ali **PKR 2,606.00**, each line with its `balanceAfter`.
- **Earnings:** 7 rows with the 10% commission on the service part only. `GET /api/admin/stats` shows the revenue.
- **Leaderboard:** the seeded dates are relative to the day you seed, so right after seeding the last 7 days have jobs for Usman (2), Arshad, Imran, Nasir and Tahir. `GET /api/leaderboard` and the 3 badges have data straight away.
- **Flagged:** `GET /api/admin/providers?flagged=true` lists Nasir.
- Running the seed again adds no second payment, earning, review or wallet line.

## Security (Day 13)

| What | How |
|---|---|
| Security headers | **helmet** (`src/common/security-headers.ts`, applied in `configureApp()`): `Content-Security-Policy`, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Referrer-Policy`, and no `X-Powered-By`. The `/uploads` files get a second rule set: the frontend (another port) may show them in its document viewer, but no other site may frame them |
| CORS from `.env` | `CORS_ORIGINS` (`src/config/cors-origins.ts`) is the one list used by `enableCors()` **and** by Socket.io (`CorsIoAdapter`), so the REST API and the live connection always allow the same sites |
| Validation | Global `ValidationPipe` with `whitelist` + `forbidNonWhitelisted` + `transform` (since Day 1): an unknown field such as `role` is a **400**, not silently saved |
| No stack traces | `AllExceptionsFilter` never puts a stack in the answer; with `NODE_ENV=production` a 500 says only "Something went wrong on the server" and the details go to the log |
| Settings checked at startup | `validateEnv()` (class-validator on the `.env` values): a wrong setting stops the app at once with a clear message instead of failing later on the first request |
| Rate limits | login and the 3 register routes 5/min, refresh 10/min (Day 2), **document uploads 15/min** (Day 13, `DOCUMENT_UPLOAD_LIMIT` in `@DocumentUpload()`), fuel receipt 10/min, scan 10/min, everything else 100/min (`ThrottlerGuard`, per route and IP) |

## Scripts

| Command | What it does |
|---|---|
| `npm run start:dev` | Start the API with auto-reload |
| `npm run db:create` | Create `hamraah_db` if it does not exist |
| `npm run seed` | Build, then seed demo data (idempotent) |
| `npm run seed:demo` | Day 14: `npm run seed` plus the viva data in `data/showcase.json` (idempotent). `-- --reset` empties the database first (refused when `NODE_ENV=production`); stop the API before using it |
| `npm run build` | Compile to `dist/` |
| `npm test` | 517 unit tests (no database, no internet) |
| `npm run test:e2e` | Day 6: 78 end-to-end tests (31 up to Day 8, 9 from Day 9, 7 from Day 10, 9 from Day 11, 5 from Day 12, 1 from Day 12B, 5 from Day 13, 2 from Day 14, 1 from the 3D charts round, 8 from the tables round) with supertest on the **`hamraah_test`** database, which they empty and re-seed (needs PostgreSQL). Day 12: a small fake ML service is started inside the test, so Python is not needed |
| `npm run lint` / `npm run format` | oxlint / Prettier |

## Tests

`npm test` runs **517** unit tests in 52 files with jest mocks (61 up to Day 3, 63 from Day 4, 76 from Day 5, 112 from Day 6, 50 from Day 9, 11 from Day 10, 20 from Day 11, 56 from Day 12, 15 from Day 12B, 18 from Day 13, 12 from Day 14, 8 from the 3D charts round, 8 from the voice booking fix, 7 from the tables round). No database and no internet are needed. `npm run test:e2e` runs 78 more against a real database (see [End-to-end tests](#end-to-end-tests-day-6)).

| File | What it checks |
|---|---|
| `src/auth/auth.service.spec.ts` | Duplicate email returns 409; a new user is a CUSTOMER with a bcrypt hash; a wrong password returns 401 with the generic message; an unknown email gets the same message; an inactive user gets 403; a correct login returns both tokens; only a hash of the refresh token is stored; refresh fails after logout; logout clears the hash |
| `src/auth/guards/roles.guard.spec.ts` | No `@Roles()` lets the user through; an allowed role passes; a wrong role or no user returns 403; roles are read from the method, then the class; it works with the real `@Roles(Role.ADMIN)` metadata |
| `src/auth/guards/jwt-auth.guard.spec.ts` | `@Public()` skips the token; a missing or invalid token returns 401; an inactive user gets 403; a valid token puts the user on `request.user` |
| `src/app.controller.spec.ts` | Health check (Day 1) |
| `src/geo/geo.service.spec.ts` | Day 3, Haversine: 0 km for the same point, 111.19 km per degree of latitude, Blue Area to Saddar about 12.65 km, Islamabad to Lahore about 272 km, the same in both directions. Also the service-area box, sorting nearest first and the radius filter. |
| `src/geo/parse-coordinate.pipe.spec.ts` | Day 3: text becomes a number; a missing, non-numeric or out-of-area value returns 400 |
| `src/auth/guards/approved.guard.spec.ts` | Day 3: routes without `@RequireApproved()` skip the database; APPROVED passes; PENDING and REJECTED get 403 (with the reason); other roles pass |
| `src/admin/admin.service.spec.ts` | Day 3 approval logic: approving saves the status, who and when; rejecting saves the reason and takes the business's riders offline; 404 for unknown ids; a fuel rider whose pump is PENDING cannot be approved (400) but can be rejected; stats counts |
| `src/providers/provider-rules.spec.ts` | Day 3 fuel rule: an approved pump is accepted; no partner, a workshop or a pending pump returns 400; providers without `FUEL` are not affected; a provider of an unapproved workshop is refused |
| `src/auth/auth.service.spec.ts` (Day 3 part) | Partner and provider registration take their role from the route and hash the password, the business phone defaults to the mobile number, and a taken email gives 409 before anything is created |
| `src/pricing/standard-pricing.strategy.spec.ts` | Day 4 pricing: tyre (base + distance), fuel (with delivery fee and litres x price), diesel price, night surcharge (only on the service part, and the 22:00 / 06:00 boundaries), towing distance, total = sum of the lines, `withDeliveredLitres`, Pakistan time. Also the strategy resolved through the `PRICING_STRATEGY` token with a mocked `SettingsService` (one settings query, a new fuel price is used at once). |
| `src/routing/routing.spec.ts` | Day 4 routing: Haversine x 1.3 at 30 km/h; OSRM with a mocked `fetch` (one table call, lng,lat order, metres and seconds converted); fallback to Haversine on a network error or timeout, HTTP 429, a non-Ok answer and a point with no road; `useFactory` picks the class from `ROUTING_PROVIDER` and stops on an unknown value |
| `src/requests/request-state-machine.spec.ts` | Day 4: the happy path, no skipped or backward steps, no way out of COMPLETED/CANCELLED, cancel only until ARRIVED, the fee statuses, the provider's next step, the 409 message |
| `src/requests/request-view.spec.ts` | Day 4: who may open a request (owner, assigned provider, their partner, admin); the OTP and link only for the customer; the phone only for provider and admin; location only while the job runs. Also the dispatch order: preferred first, then ETA, rating, distance. |
| `src/requests/request-rules.spec.ts` | Day 4: fuel must match the vehicle and fit the tank; bike vs car tyre positions; OTP is 4 digits; share tokens are random and URL-safe; `otpMatches` |
| `src/requests/dto/quote-request.dto.spec.ts` | Day 4 polymorphic `details`, run through the same `ValidationPipe` options as `main.ts`: FUEL becomes `FuelDetailsDto`; 11 litres, a field from another service, missing mechanic notes, a bad battery value, a drop-off in Lahore, an unknown service and missing details are refused |
| `src/payments/wallet-math.spec.ts` | Day 5 **wallet maths**: a credit adds and a debit subtracts; paisa maths (no `0.30000000000000004`); spending the whole balance leaves exactly 0; a debit bigger than the balance returns 402; a zero, negative or broken amount returns 400; a series of entries equals one sum (ledger check) |
| `src/payments/commission.spec.ts` | Day 5 **commission**: 10% of the service part only (the fuel goes to the pump); a job without fuel; commission + provider always equals the service part; rounding to the paisa; fuel can never be more than the price; a broken setting returns 500; totals of many earnings |
| `src/leaderboard/leaderboard-score.spec.ts` | Day 5 **leaderboard score**: punctuality (1 when on time, ETA / actual when late, neutral when not measured); 100 for the best provider; each part from the numbers; no reviews counts as 3 stars; ranking, tie-breaks and top N; each badge to the right provider; the 5★ Hero minimum; no badges in an empty week |
| `src/receipts/receipt-check.spec.ts` | Day 5 **receipt comparison**: MATCH when exact and at exactly 5%; MISMATCH just over 5%, when less fuel was given, and when only one value was read but it is wrong; UNREADABLE when nothing, or only one good value, was read; another tolerance; the percent difference; expected values from the litres delivered and the fuel line |
| `src/receipts/receipt-parser.spec.ts` | Day 5: reads the exact OCR text of `postman/sample-fuel-receipt.png` (3 L, Rs 796.35) and other common labels; never takes the date, the time or the price per litre; `null` for unreadable text and impossible values (300 L) |
| `src/payments/payment-rules.spec.ts` | Day 5: what is due at each status (fuel after accept, the rest after COMPLETED, nothing when cancelled; a FAILED card does not count); when a fuel rider may set off; when a request is fully paid (pending cash is not); fewer litres delivered lowers the cash or refunds the difference |
| `src/payments/gateway/simulated.gateway.spec.ts` | Day 5: a normal card is accepted and only its last 4 digits are shown; `4000 0000 0000 0002` is declined, with or without spaces; JazzCash and Easypaisa hide the middle of the number |
| `src/reviews/rating-math.spec.ts` | Day 5: running average (`(4.8 x 126 + 5) / 127`) equals averaging all ratings; ratings outside 1-5 or with decimals are refused; flagged only from 5 reviews and below 3.0; first name only |
| `src/invoices/invoice-pdf.spec.ts` | Day 5: invoice number with the Pakistan date (21:30 UTC is already the next day); Pakistan time; characters the PDF font cannot draw are replaced; the output is a real PDF (`%PDF` ... `%%EOF`) |
| `src/common/period.spec.ts` | Day 5: `today` starts at midnight in Pakistan, not UTC; `week` and `month` are the last 7 and 30 days |
| `src/auth/guards/jwt-auth.guard.spec.ts` (Day 5 part) | Socket.io messages are not checked by the HTTP guard (the gateway checks the token itself) |
| `src/admin/admin.service.spec.ts` (Day 5 part) | Stats also count flagged providers, fuel receipts by result, and the revenue |
| `src/weather/alerts.service.spec.ts` | Day 6 **alert thresholds**, with fake weather given through the `WEATHER_SERVICE` token: every rule just over and exactly at its limit (fog 1000 / 200 m and codes 45 / 48, rain 5 / 15 mm/h and codes 95 / 96 / 99, wind 50 / 75 km/h, smog AQI 150 / 300 and PM2.5 55 / 225); English and Roman Urdu messages; INFO for a forecast hour (first hour only, not repeated when it is already happening); worst first; `{ alerts: [], source: "unavailable" }` when the provider fails; route: worst alert per point, overall level, `partial` and `unavailable` |
| `src/weather/open-meteo-weather.service.spec.ts` | Day 6 with a mocked `fetch`: rounded coordinates in both URLs; 15-minute rain turned into mm/h; only the 12 future hours; the 15-minute cache (shared by nearby points and by a call still running); a failure, or an answer without air quality, is not cached |
| `src/ai/rule-based-intent.provider.spec.ts` | Day 6 **keyword rules** (51 tests, mostly `it.each` tables): every service from English, Roman Urdu and Urdu-script sentences ("Mera petrol khatam ho gaya hai", "pahiya baith gaya, panchar hai", "گاڑی بند ہو گئی، اسٹارٹ نہیں ہو رہی"); a named service beats a symptom; no match gives `null` and confidence 0; "tel" is not found inside "telephone"; litres from digits, decimals, `5l`, words and Urdu digits, but never from "F-7" or "2 bajay"; tyre position and problem; mechanic problems; bike or car; the place before *ke paas* / after *near*, or a sector like `G-9/2` |
| `src/ai/gemini-intent.provider.spec.ts` | Day 6 with a mocked `fetch`: strict JSON is asked for and the key is in a header, not the URL; HTTP 429, a timeout, text that is not JSON and an empty answer all fall back to the rules; no key means no call; `sanitiseIntent` drops unknown values and fields of another service; the `AI_PROVIDER` factory picks Gemini only with a key, also inside the real `AiModule` |
| `src/sos/sos.service.spec.ts` | Day 6 SOS with mocked repositories: without a job (admins told, no tracking link, a text per contact); during a job (partner told, link shared); a finished job gives no link and no partner; someone else's request gives 404 and saves nothing; resolve changes only an OPEN alert, then 409 or 404 |
| `src/sos/sos-messages.spec.ts` | Day 6: the 3 emergency numbers; the Google Maps link; `03xx` to `923xx` for WhatsApp; the text with and without the tracking link and message; the SMS and WhatsApp links |
| `src/database/database-name.spec.ts` | Day 6: `DB_NAME` normally, `DB_NAME_TEST` (default `hamraah_test`) under Jest, and a stop when both names are the same or `DB_NAME` is missing |
| `src/requests/route-math.spec.ts` | Day 9 **route maths**: length of a line, bearing (north 0°, east 90°...), projecting a point onto the line (which segment, how far along, how far off), points along the line, sampling N points for the demo |
| `src/requests/live-tracking.service.spec.ts` | Day 9 with mocked repositories and routing: another provider gets 403, a finished job 409, an unknown id 404; a location is saved in a transaction and sent with distance / ETA / heading; the phone's heading wins, GPS noise keeps the last one; the route is planned once and reused; 3/4 along → 0.6 km and 2 min; `nearby` and 0 min near the customer; leaving the route plans a new one; ARRIVED has no line; 409 without a location; `routeForViewer` uses the request's viewer rule |
| `src/requests/demo-simulation.service.spec.ts` | Day 9 with **fake timers**: one point per 50 m (10 to 45 points); `DEMO_MODE` off → only the admin, `DEMO_MODE=true` → also the request's own customer (not another one); ON_THE_WAY at the start, a point every 2 s, ARRIVED at the end; `autoStatus: false` only moves; **409** when already running or the provider has arrived; `stop()`; a cancel during the drive stops it; `onModuleDestroy` clears every timer |
| `src/notifications/realtime.gateway.spec.ts` | Day 9 **guest sockets**: a valid share token joins only `track:<id>` and gets `{ guest: true }`; an unknown, too long or expired (2 h after the end) token is refused; a guest cannot `request:join` |
| `src/routing/routing.spec.ts` (Day 9 part) | OSRM `/route` URL with `overview=full&geometries=geojson`, `[lng, lat]` → `[lat, lng]`, fallback to the Haversine straight line on a network error or `NoRoute` |
| `src/requests/request-view.spec.ts` (Day 9 part) | The position saved on the request wins over the profile one; the provider never gets their own location back |
| `src/requests/provider-stats.spec.ts` | Day 10 **acceptance rate**: offers counted per status; accepted ÷ (accepted + rejected + expired), rounded; open offers do not count; `null` with no answered offer |
| `src/common/period.spec.ts` (Day 10 part) | `pktDateKey()` gives the **Pakistan** date (19:00 UTC is already the next day in PKT); `pktDatesBetween()` lists every date of a period, first and last included (a rolling week touches 8 dates; "today" is 1; a month boundary) |
| `src/settings/setting-rules.spec.ts` | Day 11: a fuel price is stored as text with at most 2 decimals; a price outside 50-1000 PKR is refused; the commission stops at 50%; night hours must be whole numbers; NaN is refused; every setting key has a rule |
| `src/partners/partner-services.spec.ts` | Day 11: a pump must offer FUEL and may add TYRE / BATTERY; a workshop may not offer FUEL; duplicates are removed; an empty list is refused; the defaults per type |
| `src/admin/dashboard-math.spec.ts` | Day 11: `requestsPerDay()` gives one row per date (empty days 0, completed and cancelled counted apart) and ignores rows outside the window; `countByStatus()` lists every status, 0 for the missing ones |
| `src/requests/live-map.spec.ts` | Day 11: whole minutes waited (never below 0); the customer point and the provider position saved on the request; no customer phone on the map; no provider and "no provider available" while SEARCHING |
| `src/payments/commission.spec.ts` (Day 11 part) | `dailyPartnerTotals()`: jobs, fuel sales, commission and riders' share per Pakistan date, added in paisa |
| `src/payments/commission.spec.ts` (Day 10 part) | `dailyEarnings()`: one bar per Pakistan date (empty days are 0); jobs of one day add up in **paisa** (317.88 + 0.10 = 317.98, no floating-point error); a job at 19:30 UTC counts on the next PKT date |
| `src/warning-lights/warning-light-catalogue.spec.ts` | Day 12 **class names → lights** (27 tests): the real JSON loads 13 valid lights; `check_engine`, `Check Engine`, `Low Engine Oil Warning Light`, `Engine Overheating Warning Light`, `parking-brake`, `SRS-Airbag`, `tpms`, `Electronic Stability Problem -ESP-`, `Door Ajar`… each give the right light (the longest alias wins, so "engine overheating" is not "check engine"); an unknown symbol gives `null`; the start-up check refuses a typo in a severity, a service or its booking details |
| `src/warning-lights/http-ml.service.spec.ts` | Day 12 with a mocked `fetch`: the photo goes as multipart field `file`; Python's 503 = MODEL_NOT_TRAINED, 400 / 415 = BAD_IMAGE with the reason; down, 500 or nonsense JSON = UNAVAILABLE; `/health` → READY with classes; `sanitisePrediction()` drops broken rows and clamps boxes and confidence; the `useFactory` picks the HTTP class only when `ML_SERVICE_URL` has a value; the fallback never throws |
| `src/warning-lights/warning-lights.service.spec.ts` | Day 12 with a mocked `ML_SERVICE` and repository, the real JSON and the rules as `AI_PROVIDER`: worst light first and saved; the same light twice = one card with the best confidence; an unknown class gets the safe default; seat belt = nothing to book; a tyre light = TYRE / LOW_PRESSURE; nothing found is still saved; not trained / down = **503** and nothing saved; an unreadable photo = **400**; history only has my scans |
| `src/ai/warning-explanation.spec.ts` | Day 12 explanation: the rules' text for one, several and no lights; Gemini's text is cleaned of markdown, cut at a full sentence, and **refused** when a STOP_NOW light was found but it does not say to stop; Gemini gets only the light facts; any Gemini failure falls back to the rules |
| `src/config/env.validation.spec.ts` | Day 13 **startup check of `.env`**: a valid `.env` passes unchanged; every missing required setting is listed in one error; ports must be whole numbers from 1 to 65535; `NODE_ENV`, `ROUTING_PROVIDER` and `DEMO_MODE` must be one of their choices; `ML_SERVICE_URL` is empty or an http(s) URL; a CORS entry with a path is refused; the two JWT secrets must differ; `production` refuses short or `change_me` secrets; an empty `DB_PASSWORD=` is allowed, a missing one is not |
| `src/config/cors-origins.spec.ts` | Day 13: `CORS_ORIGINS` split on commas, spaces and trailing slashes removed, duplicates dropped, the default when empty; `isValidOrigin()` refuses paths, other protocols and text that is not a URL |
| `src/database/seed-rules.spec.ts` | Day 14 **demo seed rules**: `stepsUpTo()` cuts the status steps after the wanted status (and after the step a cancel happened in), refuses an unknown status or a cancel without `cancelledAfter`; the OTP counts as checked only from IN_PROGRESS; `demoId()` gives the same UUID for the same name (so a second run adds nothing) and different ones for different names; `momentToDate()` turns "3 days ago at 14:30" (Pakistan time) or "25 minutes ago" into a date |
| `src/common/list-tools.spec.ts` | Tables round: `toCounts()` turns `GROUP BY` rows into numbers (missing keys are 0, star ratings become text keys, a NULL group is skipped, `all` is the sum); `sortSpec()` maps a whitelisted key to its SQL and `asc`/`desc` to `ASC`/`DESC`, and falls back to newest first |
| `src/notifications/live-updates.service.spec.ts` | Tables round: a status change also reaches the partner owner's room when the job belongs to a business, and no extra room for an independent provider |
| `src/common/filters/all-exceptions.filter.spec.ts` | Day 13 **error answers**: an unexpected error is a 500 with a generic message and **no stack**; a 4xx keeps its message; our own 500 shows its message in development but not in `production`; a 503 (detector offline) keeps its friendly text |

### End-to-end tests (Day 6)

`test/app.e2e-spec.ts` sends real HTTP requests with **supertest** to the real `AppModule` (all modules, the 4 global guards, the filter and a real PostgreSQL database). It never touches `hamraah_db`:

1. Jest sets `NODE_ENV=test`, so `databaseNameFor()` picks `DB_NAME_TEST` (default `hamraah_test`), and stops if it is the same as `DB_NAME`.
2. `beforeAll` creates `hamraah_test` if it is missing (the same code as `npm run db:create`), starts the app with `configureApp()` (the same `/api` prefix and `ValidationPipe` as `main.ts`), **checks the name of the connected database**, then drops and recreates every table (`synchronize(true)`) and runs the same seed as `npm run seed`. Every run starts from the same data.
3. It runs offline: `ROUTING_PROVIDER=haversine` and no Gemini key.

| Step | What it checks |
|---|---|
| Health | API and database up |
| 1. Register and login | New customer (role CUSTOMER, no password in the answer); **401** for a wrong password, no token and a fake token |
| 2. Vehicle | Add a car; **400** for a bad plate |
| 3. Quote and booking | Usman goes online; **403** when a provider asks for a quote; quote (price lines add up); book with Usman preferred (OTP and tracking link); **409** for a second active request |
| 4. Provider accepts | **403** when the customer accepts; Usman accepts (and does not see the OTP); **409** when he accepts twice |
| 5. Fuel payment and status flow | **409** before the fuel is paid; card payment; ON_THE_WAY → ARRIVED (**409** for a skipped step); **409** before the OTP, **400** for a wrong OTP, then IN_PROGRESS; COMPLETED with 3 L |
| 6. Service payment | Paid by card, then **409** (nothing due); **402** for a declined card |
| 7. Review | **400** for 6 stars, 201 for 5, **409** the second time; **403** for a provider |
| 8. SOS | During a new job: admins and partner told, numbers, map link, tracking link, WhatsApp link; Tariq has an SOS notification; **400** from Lahore, **403** for a provider; admin lists and resolves, **409** the second time, **403** for a customer |
| 9. Voice intent | Roman Urdu sentence → FUEL, 3 L, "F-7 Markaz" (rules); **400** for `lang: "fr"`, **403** for a provider |
| 4b. Live tracking (Day 9) | **403** for the customer and for another provider (Bilal) sending a location; **400** for a text lat, Lahore, heading 400 and an unknown field; Usman's point is saved with heading, distance and ETA and shows in `GET /requests/:id`; the route (2-point Haversine line offline); the public share route without ids; the demo: **403** for the customer (`DEMO_MODE=false`), the admin starts it, **409** the second time, the provider really moves, stop |
| 5b. After the job (Day 9) | **409** for a location and a route after COMPLETED; the fuel receipt: **403** for another customer, **200** for the request's own customer (MATCH / MISMATCH / UNREADABLE, no raw OCR text) |
| 4 (Day 10 part) | `GET /requests/offers/mine` shows Usman the offer with his `earning` split (gross = fuel + service, provider + commission = service) |
| 10. Provider portal (Day 10) | `GET /providers/me/jobs` (+ `?status=COMPLETED` and `?search=`), **403** for a PENDING provider on jobs and stats; `GET /providers/me/stats` (today, acceptance rate, no active job); earnings `daily` bars add up to the totals; typed documents: **400** for an unknown `type`, **400** for a PDF photo, 201 for `CNIC_FRONT`; `PATCH /providers/me` cleans the plate |
| 11. Partner and admin portals (Day 11) | Job filters for provider and partner (`?service=fuel`, dates; **400** when `from` is after `to`); the partner downloads its rider's invoice (PDF), another partner gets **403**; partner `daily` earnings add up; a PENDING partner reads and edits its business (**400** for a pump without FUEL) but gets **403** on its providers; settings: 9 keys, **400** for 5 PKR, **403** for a customer, 300 PKR/litre shows in the next quote (3 L = 900), then put back; service prices (**400** for `PIZZA`); the dashboard; admin cancel of an accepted request (live list without phones, **403** for the customer, fee 0, **409** the second time); admin reviews |
| 12. Warning-light detector (Day 12) | A fake ML service (`node:http`, a random free port) stands in for Python, so the real `HttpMlService` is used. Status MODEL_NOT_TRAINED, **403** for a provider; the guide has 14 lights; `ParseFilePipe`: **400** for no photo, for a text file named `.png` and for a photo over 5 MB, **403** for a provider (the fake service never receives these); not trained → **503** and nothing saved; trained → **201** with COOLANT_TEMPERATURE (STOP_NOW) first, LOW_FUEL second, the fake digit box "7" dropped (Day 12B), MECHANIC / OVERHEATING suggested, the rules' explanation; the customer's history has the scan, another customer's is empty |
| 14. Demo data (Day 14) | `seedShowcase()` runs twice on top of the e2e data: the row counts of 10 tables do not change the second time (idempotent); it adds 5 customers, 10 requests in 7 statuses, 3 SOS alerts and 3 scans. Through the API: the admin sees Zainab's OPEN SOS and receipts that are MATCH, MISMATCH and UNREADABLE; the public tracking link `demo-zainab-mechanic-on-the-way` shows the provider's position; Ayesha's scans include a battery and a tyre light |
| 13. Hardening (Day 13) | helmet headers on `/api/health` (CSP, `X-Frame-Options`, `nosniff`, no `X-Powered-By`); a real PDF in `/uploads` may be shown in the frontend's `<iframe>` (`Cross-Origin-Resource-Policy: cross-origin`, CSP `frame-ancestors` with the `CORS_ORIGINS`); CORS answers the allowed origin and not an unknown one, and a preflight gets **204**; **400** "property role should not exist" when a customer tries to make themselves ADMIN; an error body has exactly `statusCode`, `message`, `path`, `timestamp` |
| 15. Sortable lists and filter counts (tables round) | `counts` has one number per status, they add up to the total, and the status filter leaves them alone; `sort=price` ascending and descending, and two pages never share a row; `sort=status` follows the life cycle, `sort=service` the name, and the default is newest first; an unknown `sort` or `order` is **400**; search finds a request by its short number (`#1B9D6BCD`) and by the customer's name; the customer's list takes `?from=&to=` and sends counts; users (per role), approvals, reviews (per star) and SOS (open / resolved) send their own counts, and `GET /users/:id` gives the admin a user, **403** for a customer and **400** for a non-UUID; the provider's and the partner's job lists sort and count too |

All 78 pass (about 1-2 minutes; the OCR and the 2-second demo tick take most of it).

## Demo data for the viva (Day 14)

`npm run seed:demo` (`src/database/seed-demo.ts`) runs the normal seed and then `seedShowcase()`
(`src/database/seed-showcase.ts`), which reads `data/showcase.json` with Node `fs`. Everything in it is made up.

| What | In the demo data |
|---|---|
| Customers | 5 more customers, each with a vehicle: `hina@`, `omer@`, `zainab@`, `fahad@`, `mariam@` (`@hamraah.pk`, password `Demo@123`) |
| Live requests | One in each live status: SEARCHING (Hina's mechanic; two offers already EXPIRED / REJECTED), ACCEPTED (Omer's battery), ON_THE_WAY (Zainab's mechanic, with the provider's position), ARRIVED (Fahad's tyre), IN_PROGRESS (Mariam's tow). Their providers are set online and busy |
| Finished requests | A CANCELLED fuel order (cancelled while searching) and 4 COMPLETED jobs with payments (card, JazzCash, EasyPaisa, cash), earnings and 3 reviews; their PDF invoices are made when someone downloads them |
| Fuel receipts | Three receipt checks. The photo is a copy of `postman/sample-fuel-receipt.png`, the OCR reading is recorded in `showcase.json`, and the **real** `compareReceipt()` (the 5% rule) decides: MATCH (3 L ordered), MISMATCH (4 L ordered, 3 L on the receipt) and UNREADABLE (nothing could be read) |
| SOS alerts | Zainab's OPEN alert (for the admin's SOS centre) and 2 RESOLVED ones with notes |
| Warning-light scans | 3 scans made by the **real** `WarningLightsService` with predictions recorded from the trained model (a battery light, tyre pressure + ABS, and a photo with only a speedometer digit, which is hidden) |
| Notifications | The messages the real services send for these events (status changes, receipt problems, SOS) |
| Leaderboard | The finished jobs and reviews from `npm run seed` plus the new ones |

How the seed stays **idempotent**: every demo row gets a fixed id from `demoId(name)` (a UUID v5 made from its
name), and every request a share token `demo-<key>`. A second run finds them and adds nothing. The status history
is cut from the real list of steps with `stepsUpTo()`, so a demo request can never have a timeline the real API
would refuse. `--reset` drops every table first (only when `NODE_ENV` is not `production`).

### The 30-day history (3D charts round)

Before this, every seeded job was dated relative to the moment the seed ran, on only a few days, so the admin's
"Requests per day" chart showed data on **one day**. `seed:demo` now also runs `seedHistory()`
(`src/database/seed-history.ts`), which adds **77 jobs spread over the last 30 days** from a small plan in
`data/history.json`:

| What | In the history |
|---|---|
| Last 7 days | completed / cancelled / still open per day, e.g. today 3 + 1 cancelled, 3 days ago 4 + 1 + 1 open; with the other demo jobs every day has a **different total** (3, 6, 4, 8, 5, 7, 9 on the test database) |
| Days 7-29 | 1-4 completed jobs a day and a cancellation every 4th day, so the service mix, top providers and the 30-day revenue and earnings have data |
| Services | a fixed rotation: fuel 5 of 12, tyre 2, battery 2, mechanic 2, towing 1 (no tow for a motorbike) |
| Providers | per service, only APPROVED providers that offer it; Usman (the fuel rider of the demo pump) gets every 2nd fuel job, so his earnings chart has bars on most days; never Nasir (the flagged provider keeps his low rating) |
| Still open | SEARCHING with `noProviderAvailable`, one per new waiting customer (`saad@`, `sana@`, `usama@`), because a customer may only have one open request; the dispatch sweep leaves them alone |
| Payments + reviews | every completed job is paid (cash, card, JazzCash, EasyPaisa; fuel jobs deliver the full litres), the rider's earning is booked, 2 in 3 get a review |

`buildHistory()` (`src/database/history-plan.ts`) is a **pure function**: plan + customers in, rows out, with a
fixed rotation (no `Math.random`), so every run gives the same jobs. The rows have the same shape as those in
`service-requests.json`, so the same `seedServiceRequests()` / `seedPaymentsAndReviews()` price them with the
real pricing strategy and write their status history, payments, earnings and reviews. The share token
`history-<key>` makes a second run add nothing. The dates are still relative to the moment the seed runs, so
**run `npm run seed:demo -- --reset` again** on the day of the viva to have a full last week.

Tests: `src/database/history-plan.spec.ts` (8 unit tests: every planned job is built once, a different total on
each of the last 7 days, all 5 services, the providers offer the service and are approved, the bike rule, the
payments, one open job per customer) and one e2e test (a second run adds nothing; the admin dashboard has
bookings on all 7 days and all 5 services in the mix).

## Postman

Import `postman/Hamraah.postman_collection.json` and (Day 6) the environment `postman/Hamraah.postman_environment.json` into Postman, and choose the **Hamraah (local)** environment. The collection has **285 requests in 23 folders**: **Auth**, **Users**, **Vehicles**, **Emergency Contacts**, from Day 3 **Partners**, **Providers** and **Admin**, from Day 4 **Requests**, from Day 5 **Wallet**, **Payments**, **Reviews**, **Leaderboard**, **Invoices** and **Notifications**, from Day 6 **Weather**, **SOS** and **AI**, from Day 9 **Live tracking**, from Day 10 **Provider portal**, and from Day 11 **Partner and admin portals** (22: job filters, daily earnings, business services, settings with a quote at the new fuel price, service prices, dashboard, live list, admin cancel, reviews), from Day 12 **Warning lights** (7), from Day 13 **Security** (4: helmet headers, CORS for the frontend and for an unknown site, and the 400 for an extra `role` field), and from the tables round **Tables (UI round)** (11: counts per status that ignore the status filter, sort by price, the 400 for an unknown sort column, search by the short `#ID`, the customer's list with dates and sort, users per role sorted by name, `GET /users/:id`, approval / SOS / star counts). Day 11 also changed three older requests on purpose: a PENDING partner now gets **200** on `GET /partners/me` (its status screen) and **403** on `/partners/me/providers`, and the rider's partner gets the invoice (**200**).

**Run the whole flow (Day 6):** start the API and run `npm run seed`, then **Run collection** with all folders in order. The folders depend on each other (tokens and ids are saved in collection variables), so run them all, top to bottom. The latest full run (tables round, against a test API on port 4100 with `--env-var baseUrl=http://localhost:4100/api`) had **285 requests, 445 assertions, 0 failures**:

```bash
npx newman run postman/Hamraah.postman_collection.json -e postman/Hamraah.postman_environment.json --working-dir postman
```

- The environment holds only `baseUrl` (`http://localhost:4000/api`); change it there to test another port. The tokens and ids stay **collection** variables on purpose: the test scripts save them with `pm.collectionVariables.set()`, and an environment variable with the same name would hide the new value.
- The `{{baseUrl}}` collection variable also defaults to `http://localhost:4000/api`, so the collection works without the environment too.
- The **Login** request saves the access token into `{{token}}` with a test script. All other requests use it automatically (collection-level Bearer auth). **Login as admin** saves `{{adminToken}}`.
- Every request has a status-code test. It includes the error cases: 400, 401, 403, 404 and the max of 3 contacts.
- Day 3: **Login as partner** (Tariq) saves `{{partnerToken}}` and **Login as provider** (Usman) saves `{{providerToken}}`. The registration requests save `{{pendingPartnerToken}}`, `{{riderToken}}` and the new ids. The **Admin** folder uses `{{adminToken}}` from the Users folder.
- The upload requests send a tiny PDF written by hand (a raw multipart body), so they run without choosing a file. To send a real file, use Body → form-data, key `document`, type File.
- Run the folders in order with **Run collection**. A full run calls login exactly 5 times, the limit per minute, so wait one minute between full runs.
- A full run leaves test accounts behind (emails ending in `@example.com`), including one approved test pump that then appears on the map.
- Day 4, **Requests** folder (38 requests): it registers a fresh customer and adds a car, puts Usman online, then runs quote → book (Usman preferred) → Usman accepts → ON_THE_WAY → public tracking link → ARRIVED → wrong OTP → OTP → IN_PROGRESS → COMPLETED with 2.5 L delivered → the customer's view and history → partner and admin lists → a second booking that Usman rejects and the customer cancels. It saves `{{reqCustomerToken}}`, `{{reqVehicleId}}`, `{{usmanProviderId}}`, `{{requestId}}`, `{{otp}}`, `{{shareToken}}` and `{{request2Id}}`, and checks the error cases (409 double booking, double accept and skipped steps, 400 wrong fuel and wrong OTP, 403 for other users). It needs the tokens from the earlier folders and must run in one go, because an offer expires after 45 seconds. It makes no extra login calls.
- Day 5: the Requests folder now pays for its fuel by CARD after the accept (and first checks that `ON_THE_WAY` is refused with **409** before that). Then, using the same customer and job:
  - **Wallet** (6): balance, top-up of PKR 3,000, and the 400 (over 20,000, wrong mobile number), 402 (declined card) and 403 (provider) cases.
  - **Payments** (34): pay the service from the wallet; Usman's and Tariq's earnings; a second fuel job paid with cash on delivery after a declined card (402), driven to COMPLETED, cash confirmed by Usman, service paid by JazzCash, then the **receipt upload** (a text file is refused with 400, the sample receipt gives **MATCH**, a second upload 409); a third job paid from the wallet and cancelled, which shows the **refund**; admin stats with revenue.
  - **Reviews** (8), **Leaderboard** (6), **Invoices** (6, checks the `application/pdf` type and the `HMR-...pdf` file name) and **Notifications** (8, read one, read all, 404 for someone else's).
  - It saves `{{walletBefore}}`, `{{payRequestId}}`, `{{payOtp}}`, `{{cancelRequestId}}`, `{{prepaidFuel}}` and `{{notificationId}}`.
- The receipt upload sends `postman/sample-fuel-receipt.png` as a form-data file. In the Postman app, put the collection file and the picture in Postman's **working directory** (Settings → General), or choose the file again in the request's Body tab. With Newman: `npx newman run postman/Hamraah.postman_collection.json --working-dir postman`. If the file is missing, that one test is **skipped**, not failed.
- Socket.io cannot run inside a collection run. To watch the live events, open **New → Socket.IO** in Postman, URL `http://localhost:4000`, header `Authorization: Bearer <token>`, and listen to `request:status`, `offer:new`, `payment:updated`, `provider:location` and `notification:new` while the folders run.
- Day 6, **Weather** (4): alerts at Blue Area, Lahore (**400**, outside the service area), a 3-point route Blue Area → Faizabad → Saddar, and 11 points (**400**). No token and no earlier folder needed. The weather is real, so the tests check the shape of the answer, not which alerts come back; without internet they still pass (`source: "unavailable"`).
- Day 6, **SOS** (10): the Requests folder's customer adds an emergency contact and presses SOS (it saves `{{sosId}}` and checks the numbers 1122 / 130 / 15, the map link and the WhatsApp link); **401** without a token, **400** from Lahore, **403** for a provider; the admin lists the OPEN alerts and resolves it, then **409** the second time; **403** when the customer opens the admin list; the customer gets the "Your SOS was handled" notification.
- Day 6, **AI** (6): a Roman Urdu fuel sentence, an English front-left puncture, an Urdu-script "car will not start", a sentence with no service (`null`), **400** for `lang: "fr"` and **403** for a provider. With a Gemini key the exact values can differ, so the detail checks only run when `provider` is `"rules"`; the shape checks always run.
- Day 6: the SOS and AI folders make no login calls (they reuse the earlier tokens), so a full run still calls login 5 times.
- Day 9, **Live tracking** (18): books a fuel job with Usman (saves `{{trackRequestId}}` and `{{trackShareToken}}`), Usman accepts; **403** when the customer sends a location; **400** for a text lat, Lahore and heading 400; Usman's point with heading 250 (distance, ETA, `nearby: false`); the customer's route (`source` `osrm` or `haversine`); **403** for another customer; the public share-page route (no `requestId`) and share page (heading, distance); demo info (`allowed` = `demoMode` for a customer); the admin starts the demo with `autoStatus: false`, **409** the second time, stops it; the customer cancels; then route and location answer **409** ("This trip has ended"). No login calls.
- Day 10, **Provider portal** (10): Usman's jobs list, completed jobs searched by plate, his dashboard stats, the earnings `daily` bars; **403** for the pending rider on the jobs list; **400** for an unknown document `type` and for a PDF profile photo; the rider uploads the CNIC back as a typed document (201, the application goes back to PENDING); the vehicle details (plate cleaned up) and **400** for a bad plate. The Requests folder's "my offers" request also checks the new `earning` split. No login calls.
- Day 9, in the **Payments** folder: "Another customer uploads the receipt (**403**)" and "Customer: upload after MATCH (**409**)" show that the customer may now upload the fuel receipt of their own request (same rules as the provider).
- Socket.io (Day 9): to watch the live map events, connect a **New → Socket.IO** request to `http://localhost:4000` with the customer's token, send `request:join` `{ "requestId": "..." }` and listen to `provider:location`; or, like the share page, connect with the auth payload `{ "shareToken": "..." }` and no token.
- Day 12, **Warning lights** (7): detector status (saved as `{{detectorStatus}}`), the 13-light guide, a scan of `postman/sample-dashboard.jpg` (a drawn dashboard, 960 × 540), **400** for no photo and for a JSON file sent as the photo, **403** for a provider, and the history. The scan accepts **201** (ML service running with a model) or **503** (no model or no ML service), so the run passes either way; with 201 it checks the lights, boxes and explanation. Like the receipt photo, the picture must be in Postman's working directory. No login calls.

## Project structure

```
backend/
├── data/                     # Seed data (JSON), read with Node fs; (Day 12) warning-lights.json, the 14 lights (+ ignored digit classes, Day 12B); (Day 14) showcase.json, the viva data; (3D charts round) history.json, the plan of the 30-day history
├── logs/app.log              # Request log written by LoggerMiddleware (git-ignored)
├── uploads/                  # Day 3: uploaded documents and (Day 5) receipt photos (git-ignored), served at /uploads
├── invoices/                 # Day 5: a copy of every PDF invoice (git-ignored)
├── postman/                  # Hamraah.postman_collection.json, (Day 5) sample-fuel-receipt.png, (Day 6) Hamraah.postman_environment.json, (Day 12) sample-dashboard.jpg
├── test/                     # Day 6: app.e2e-spec.ts (supertest, 70 tests by the 3D charts round) and jest-e2e.json
└── src/
    ├── main.ts               # Bootstrap: configureApp(), CORS, static files, Swagger (25 tags), port
    ├── app.setup.ts          # Day 6: the /api prefix and the global ValidationPipe, shared by main.ts and the e2e test
    ├── app.module.ts         # Root module: ConfigModule, TypeORM, Throttler, global guards/filter
    ├── app.controller.ts     # GET /api/health
    ├── common/
    │   ├── dto/              # PaginationQueryDto (page, limit); tables round: SortedPaginationQueryDto (+ order), Paginated.counts
    │   ├── list-tools.ts     # Tables round: countBy / toCounts (faceted counts), sortSpec (whitelisted ORDER BY)
    │   ├── filters/          # AllExceptionsFilter: { statusCode, message, path, timestamp }
    │   ├── middleware/       # LoggerMiddleware
    │   ├── validation.ts     # Shared regexes (phone, password, plate, CNIC) and @Transform helpers
    │   ├── verification.ts   # Day 3: approve / reject / re-apply rules for partners and providers
    │   ├── money.ts          # Day 5: PKR <-> paisa, add and subtract money exactly
    │   ├── period.ts         # Day 5: today / week / month in Pakistan time
    │   └── ...               # Base entities (AppBaseEntity, VerifiableEntity), enums, decimal transformer
    ├── auth/                 # Register, login, refresh, logout, me
    │   ├── decorators/       # @Public(), @Roles(), @CurrentUser(), @RequireApproved()
    │   ├── guards/           # JwtAuthGuard, RolesGuard, ApprovedGuard (+ unit tests)
    │   └── dto/              # RegisterDto, LoginDto, RefreshTokenDto, RegisterPartnerDto, RegisterProviderDto
    ├── users/                # User, profile routes, ADMIN user management
    ├── emergency-contacts/   # EmergencyContact, /users/me/emergency-contacts
    ├── database/             # create-database.ts (db:create), seed.ts (seed), (Day 6) database-name.ts: DB_NAME or DB_NAME_TEST, (Day 14) seed-demo.ts (seed:demo), seed-showcase.ts, seed-rules.ts, (3D charts round) seed-history.ts + history-plan.ts
    ├── vehicles/             # VehicleSpec (catalogue), Vehicle, /vehicle-specs and /vehicles
    ├── partners/             # Partner (petrol pump / workshop), public map, /partners/me
    ├── service-types/        # ServiceType, GET /api/service-types
    ├── providers/            # ProviderProfile, /providers/nearby, /providers/me, fuel rider rules
    ├── admin/                # Day 3: approval lists, verify, dashboard stats
    ├── geo/                  # Day 3: GeoService (Haversine), service area, ParseCoordinatePipe, @IsInServiceArea, LocationDto
    ├── uploads/              # Day 3: UploadsService, @DocumentUpload(), documentFilePipe
    ├── pricing/              # Day 4: PRICING_STRATEGY token, StandardPricingStrategy, pure price maths
    ├── routing/              # Day 4: ROUTING_SERVICE token (useFactory), OsrmRoutingService, HaversineRoutingService
    ├── requests/             # ServiceRequest, RequestStatusHistory, and from Day 4:
    │   ├── entities/         #   + RequestOffer (who was offered the job, status, expiresAt)
    │   ├── dto/              #   quote / create / actions / queries, one details DTO per service, Swagger examples
    │   ├── requests.service.ts       # quote, book, customer views, cancel, retry, partner/admin lists
    │   ├── provider-jobs.service.ts  # offers, accept (row lock), reject, status steps, OTP
    │   ├── dispatch.service.ts       # one offer at a time, 45 s timers, sweep, ranking
    │   ├── tracking.service.ts       # public share link (Day 9: + its route)
    │   ├── live-tracking.service.ts  # Day 9: provider location, route + ETA left, nearby (+ unit tests)
    │   ├── route-math.ts             # Day 9: projection onto the route line, bearing, points along it (pure)
    │   ├── demo-simulation.service.ts # Day 9: moves the provider along the route every 2 s
    │   ├── request-state-machine.ts  # allowed transitions (+ unit tests)
    │   ├── request-view.ts           # who sees what
    │   └── *.controller.ts           # requests, tracking, partners/me/requests, admin/requests, (Day 9) live-tracking
    ├── payments/             # Day 5: Payment, Wallet, WalletTransaction, Earning
    │   ├── gateway/                  # PAYMENT_GATEWAY token, PaymentGateway interface, SimulatedGateway
    │   ├── payments.service.ts       # pay, cash received, refunds (+ payment-rules.ts, pure)
    │   ├── wallet.service.ts         # post(): the ONE place money enters or leaves a wallet (+ wallet-math.ts)
    │   ├── earnings.service.ts       # commission split, provider / partner earnings, revenue (+ commission.ts)
    │   ├── payment-required.exception.ts  # custom 402 exception
    │   └── *.controller.ts           # payments, wallet, earnings
    ├── reviews/              # Day 5: Review, POST /requests/:id/review, public list, flag (+ rating-math.ts)
    ├── leaderboard/          # Day 5: score and badges (pure, leaderboard-score.ts) + SQL stats
    ├── invoices/             # Day 5: pdfkit invoice (invoice-pdf.ts) and GET /requests/:id/invoice
    ├── receipts/             # Day 5: OCR_SERVICE token, TesseractOcrService, receipt parser and check, upload + admin review
    ├── notifications/        # Day 5: Notification entity and routes, Socket.io RealtimeGateway, LiveUpdatesService
    ├── weather/              # Day 6: WEATHER_SERVICE token, OpenMeteoWeatherService (15-min cache), AlertsService (thresholds), /weather routes
    ├── sos/                  # Day 6: SosAlert, POST /sos and /admin/sos (2 controllers), sos-messages.ts (numbers, map link, texts, pure)
    ├── ai/                   # Day 6: AI_PROVIDER token (useFactory), GeminiIntentProvider, RuleBasedIntentProvider, POST /ai/voice-intent
    │                         #   (Day 12: + warning-explanation.ts, the scan explanation and its safety check)
    ├── warning-lights/       # Day 12: ML_SERVICE token (useFactory), HttpMlService, UnavailableMlService,
    │                         #   WarningLightCatalogue (reads the JSON), WarningScan, /warning-lights routes
    └── settings/             # Setting (key/value)
```

## Database design

Every table has a UUID `id`, `createdAt` and `updatedAt`, which come from `AppBaseEntity`.

| Entity (table) | Key relationships |
|---|---|
| `User` (`users`) | Role enum; unique email; `passwordHash` and `refreshTokenHash` hidden (`select: false` + `@Exclude`) |
| `VehicleSpec` (`vehicle_specs`) | Catalogue entry; unique (make, model) |
| `Vehicle` (`vehicles`) | Many-to-one with `User` (owner, also exposed as the `ownerId` column) and with `VehicleSpec`; unique plate |
| `EmergencyContact` (`emergency_contacts`) | Many-to-one with `User` (`userId`, CASCADE); `relation` enum; unique (userId, phone); at most 3 per user |
| `Partner` (`partners`) | One-to-one with `User` (owner); one-to-many with `ProviderProfile` (`providers`, the inverse side, Day 3); approval columns from `VerifiableEntity` |
| `ServiceType` (`service_types`) | Unique code: FUEL, TYRE, MECHANIC, BATTERY or TOWING |
| `ProviderProfile` (`provider_profiles`) | One-to-one with `User`; many-to-one with `Partner` (nullable, inverse `Partner.providers`); many-to-many with `ServiceType` through the `provider_services` join table; **index on `isOnline`**; approval columns from `VerifiableEntity` |
| `ServiceRequest` (`service_requests`) | Many-to-one with customer, vehicle, service type, provider, partner and (Day 4) preferred provider, each also exposed as an id column (`customerId`, `providerId`...); one-to-many with history and offers; `details` and `priceBreakdown` are JSONB; `@VersionColumn`; **indexes on `status` and `city`**; Day 4: `otpCode` and `shareToken` hidden (`select: false`), `otpAttempts`, `otpVerifiedAt`, `dispatchRound`, `noProviderAvailable`, cancellation reason/fee/time, `completedAt`, and the **partial unique index** "one active request per customer" |
| `RequestStatusHistory` | Many-to-one with `ServiceRequest` (CASCADE) and with `User` (changedBy, `SET NULL`; `null` = the dispatcher); `status` + `note` |
| `RequestOffer` (`request_offers`) | Day 4: many-to-one with `ServiceRequest` and `ProviderProfile` (both CASCADE); status `OFFERED`/`ACCEPTED`/`REJECTED`/`EXPIRED`, `expiresAt`, `respondedAt`, `round`, distance and ETA; index on (`providerId`, `status`) |
| `Payment` (`payments`) | Many-to-one with `ServiceRequest` (CASCADE), with `User` (payer) and (Day 5) with `User` (`confirmedBy`, the provider who took the cash, `SET NULL`); Day 5: `method`, `type` (`FUEL_PREPAY` / `SERVICE`), `status` (`PENDING` / `PAID` / `REFUNDED` / `FAILED`), `amount`, `refundedAmount`, `reference`, `failureReason`, `paidAt`, `refundedAt`; **partial unique index** (`requestId`, `type`) `WHERE status IN ('PENDING', 'PAID')` |
| `Wallet` (`wallets`) | Day 5: one-to-one with `User` (CASCADE); `balance` with a CHECK constraint `balance >= 0` |
| `WalletTransaction` (`wallet_transactions`) | Many-to-one with `User` and (Day 5) with `Payment` (`SET NULL`); `type` CREDIT/DEBIT, `amount`, `reason` and a running `balanceAfter`; index on (`userId`, `createdAt`) |
| `Earning` (`earnings`) | Day 5: one-to-one with `ServiceRequest` (unique `requestId`, so one row per job); many-to-one with `ProviderProfile` and `Partner` (both indexed); gross, fuel, service, commission %, commission and provider amounts; indexed `earnedAt` |
| `Review` (`reviews`) | One-to-one with `ServiceRequest` (unique `requestId`: one review per job); Day 5: many-to-one with `ProviderProfile` (`providerId`, indexed) and `User` (`customerId`), both CASCADE; a CHECK constraint keeps the rating between 1 and 5 |
| `Notification` (`notifications`) | Day 5: many-to-one with `User` (CASCADE); `type` enum, `title`, `body`, `data` (JSONB, e.g. the request id), `readAt`; index on (`userId`, `createdAt`) |
| `SosAlert` (`sos_alerts`) | Day 6: many-to-one with `User` (the customer, CASCADE), with `ServiceRequest` (nullable, `SET NULL`) and with `User` (`resolvedBy`, the admin, `SET NULL`); `lat`, `lng`, `message`, `status` (`OPEN` / `RESOLVED`), `resolvedAt`, `resolutionNote`; index on (`status`, `createdAt`) for the admin list |
| `WarningScan` (`warning_scans`) | Day 12: many-to-one with `User` (the customer, CASCADE, also the `customerId` column); `detections` (JSONB: class, light, severity, confidence, box), worst `severity` (enum, `null` when nothing was found), `suggestedService`, `explanation` and its provider, photo width and height; index on (`customerId`, `createdAt`) for the history. The photo itself is not stored. |
| `Setting` (`settings`) | Unique key with a value |

Day 9 added the provider's last position **on the request**: `ServiceRequest.providerLat`, `providerLng` (double precision), `providerHeading` (real, 0-360) and `providerLocationAt` (timestamptz), all nullable. Saving it on the job (not only on the profile) keeps the history of where the job's provider was, and lets the share page read one row.

Day 5 also added: `ProviderProfile.isFlagged` (indexed) and `flaggedAt`, and `ServiceRequest.receiptCheck` (JSONB: OCR result, expected values, notes, photo URL and the admin's review), searched with the JSONB `->>` operator for `?receipt=`.

Day 3: `Partner` and `ProviderProfile` extend the abstract **`VerifiableEntity`**, so both tables get the same approval columns: `verificationStatus`, `documentUrl`, `verifiedBy` (many-to-one with `User`, the admin who decided, `SET NULL`), `verifiedAt` and `rejectionReason`.

`synchronize: true` creates the tables automatically. It is for **development only**; production would use migrations.

## Course outline coverage (Day 1)

| Course topic | Where it is used |
|---|---|
| NestJS modules | `AppModule` plus 9 feature modules, one folder each |
| Services and dependency injection | Every service gets its TypeORM repository through `@InjectRepository`. `ConfigService` is injected into `TypeOrmModule.forRootAsync`, and `DataSource` is injected into `AppService`. |
| Controllers | `AppController` (health), `ServiceTypesController`, `VehicleSpecsController` |
| DTOs and ValidationPipe | `QueryVehicleSpecsDto` (`@IsOptional`, `@IsEnum`, `@Transform`), checked by the global `ValidationPipe` (whitelist, forbidNonWhitelisted, transform) |
| Pipes | Global `ValidationPipe`, which turns query strings into a DTO class instance and rejects bad input |
| Middleware | `LoggerMiddleware` logs method, URL, status and time for every request |
| Guards | Not used yet. The JWT `AuthGuard` and role-based `RolesGuard` come with authentication on Day 2 (see below). |
| PostgreSQL and TypeORM | 12 entities with one-to-one, many-to-one, one-to-many and many-to-many relations; repositories, enums, JSONB, indexes, a CHECK constraint, a version column and a seed transaction |
| Node `fs` | The seed reads `data/*.json` with `fs.readFileSync`. The logger creates `logs/` with `fs.mkdirSync` and appends lines with `fs.appendFile`. |
| Configuration | `@nestjs/config` with `.env` and `.env.example` |
| API documentation | Swagger UI at `/api/docs`, with bearer-auth support ready for Day 2 |

## Course outline coverage (Day 2)

| Course topic | Where it is used |
|---|---|
| DTOs and ValidationPipe | `RegisterDto`, `LoginDto`, `RefreshTokenDto`, `UpdateProfileDto`, `ChangePasswordDto`, `QueryUsersDto`, `UpdateUserStatusDto`, `CreateVehicleDto`, `UpdateVehicleDto`, `CreateEmergencyContactDto`, `UpdateEmergencyContactDto`. They use `@IsEmail`, `@Matches` (phone, password, plate), `@IsIn`, `@IsEnum`, `@IsUUID`, `@IsJWT`, `@Min`/`@Max` and `@Transform` to clean the input first. |
| Mapped types | `UpdateProfileDto = PartialType(PickType(RegisterDto, [...]))`, plus `PartialType` for the vehicle and contact update DTOs, and `PaginationQueryDto` inheritance |
| Security: validation | `whitelist` + `forbidNonWhitelisted` refuse `role` and `email` on profile update; password policy; Pakistani phone and plate formats; `limit` at most 100 |
| Security: authentication | `AuthModule` with `@nestjs/jwt` (no Passport): bcrypt password hashes, 15-minute access tokens, 7-day refresh tokens stored only as hashes, rotation, logout |
| Security: authorization | `@Roles(Role.ADMIN)` / `@Roles(Role.CUSTOMER)` with `RolesGuard`, and ownership checks in `VehiclesService` (403) and `EmergencyContactsService` |
| Guards | Three global guards through `APP_GUARD`, in order: `ThrottlerGuard` (429), `JwtAuthGuard` (401) and `RolesGuard` (403). Both auth guards use `Reflector` to read decorator metadata. |
| Custom decorators | `@Public()` and `@Roles()` (`SetMetadata`), `@CurrentUser()` (`createParamDecorator`) |
| Pipes | Global `ValidationPipe`; `ParseUUIDPipe` on every `:id`; `@Type(() => Number)` for the query strings `page` and `limit` |
| Middleware | `LoggerMiddleware` (Day 1) still logs every request, including 401, 403 and 429 responses |
| Exception filters | Global `AllExceptionsFilter` (`APP_FILTER`): one error shape; PostgreSQL unique and foreign-key errors become 409; unexpected errors become 500 without leaking details |
| Interceptors | Global `ClassSerializerInterceptor` (`APP_INTERCEPTOR`) applies `@Exclude()` |
| Rate limiting | `ThrottlerModule` with a default of 100/min; `@Throttle()` sets 5/min on login and register |
| Services and DI | `AuthService` uses `UsersService`, `JwtService` and `ConfigService`; `EmergencyContactsService` imports `UsersModule` |
| TypeORM | New `EmergencyContact` entity; `refreshTokenHash` column; explicit FK columns (`ownerId`, `userId`); `QueryBuilder` with `ILIKE`, `skip`/`take` and `getManyAndCount` for pagination |
| Unit testing | Jest with `Test.createTestingModule` and `jest.fn()` / `jest.spyOn` mocks for `AuthService`, `RolesGuard` and `JwtAuthGuard` |
| API documentation | `@ApiTags` per module, `@ApiProperty` on every DTO, `@ApiBearerAuth()` + the **Authorize** button (token kept after a page refresh), `@ApiOperation` and response descriptions |
| API testing | Postman collection with variables, a script that saves the token, and status-code tests |

## Course outline coverage (Day 3)

| Course topic | Where it is used |
|---|---|
| NestJS modules | New `AdminModule`, `GeoModule` and `UploadsModule`; `PartnersModule` and `ProvidersModule` now have controllers. `PartnersModule` registers the `ProviderProfile` repository itself, to avoid a circular import with `ProvidersModule`. |
| Services and dependency injection | `GeoService` is injected into `ProvidersService`, which also uses `PartnersService`, `ServiceTypesService`, `UploadsService` and `DataSource` (transactions). `AuthService` uses `PartnersService` and `ProvidersService`, and the global `ApprovedGuard` injects both. |
| Controllers | `PartnersController`, `ProvidersController`, `AdminController`, and two new `AuthController` routes |
| DTOs and ValidationPipe | `RegisterPartnerDto`, `RegisterProviderDto`, `LocationDto`, `UpdatePartnerDto`, `UpdateProviderDto`, `UpdateAvailabilityDto`, `QueryPartnersDto`, `QueryAdminPartnersDto`, `QueryAdminProvidersDto`, `VerifyDto`. They use `@IsEnum({ each: true })`, `@ArrayNotEmpty`, `@ArrayUnique`, `@Matches` (CNIC, business phone), `@IsUUID`, `@ValidateIf` (reason required only when rejecting) and `@Transform` (upper case, CNIC dashes). |
| Mapped types and inheritance | `IntersectionType(RegisterDto, LocationDto)`; `PartialType(PickType(...))` for the update DTOs; `RegisterProviderDto extends RegisterDto`; `QueryAdminProvidersDto extends QueryAdminPartnersDto extends PaginationQueryDto` |
| Custom validator | `@IsInServiceArea('lat' \| 'lng')`, built with `registerDecorator` |
| Pipes | Custom `ParseCoordinatePipe`; built-in `ParseEnumPipe` and `ParseFloatPipe` (both optional), `ParseUUIDPipe`, and `ParseFilePipe` with `MaxFileSizeValidator` and `FileTypeValidator` |
| Guards | A 4th global guard, `ApprovedGuard`, reads `@RequireApproved()` with `Reflector` (PENDING or REJECTED get 403) |
| Custom decorators | `@RequireApproved()` and `@DocumentUpload()`, built with `applyDecorators` |
| Interceptors | `FileInterceptor` (Multer) on the upload routes; `ClassSerializerInterceptor` still removes password hashes from the registration responses |
| File upload and Node `fs` | Multer memory storage and validation before writing; `fs.promises.writeFile` and `unlink`, `fs.mkdirSync`; static files with `useStaticAssets` |
| TypeORM relations | Abstract `VerifiableEntity` inherited by two tables (with a many-to-one `verifiedBy`); inverse one-to-many `Partner.providers`; many-to-many services saved through the join table; relation filters (`where: { partner: { id } }`); partial selects of joined relations; `loadRelationIdAndMap`; a second join to filter by service while still loading all services; `GROUP BY` for the stats; transactions for registration |
| Unit testing | Repository mocks with `getRepositoryToken`, a real `Reflector` reading real decorator metadata, and pure-function tests for the Haversine maths and the approval rules |
| API documentation | Swagger tags Partners, Providers and Admin; `@ApiConsumes('multipart/form-data')` and `@ApiBody` for the file picker; `@ApiQuery` for the nearby parameters; `NearbyProviderDto` as the response type |
| API testing | Postman folders Partners, Providers and Admin with saved tokens and ids, status tests, and raw multipart bodies for the uploads |

## Course outline coverage (Day 4)

| Course topic | Where it is used |
|---|---|
| Dependency injection: custom providers and **injection tokens** | `PRICING_STRATEGY` (a `Symbol`) with **`useClass`**: `StandardPricingStrategy`, injected as the `PricingStrategy` interface with `@Inject(PRICING_STRATEGY)`, so another strategy (e.g. a festival discount) can be swapped in one line. `ROUTING_SERVICE` with **`useFactory`** + `inject: [ConfigService, OsrmRoutingService, HaversineRoutingService]`, which picks the class from `ROUTING_PROVIDER`. `OsrmRoutingService` gets `HaversineRoutingService` injected as its fallback. |
| NestJS modules | New `PricingModule` and `RoutingModule` (each exports only its token), `ScheduleModule.forRoot()`; `RequestsModule` imports 9 modules and has 4 controllers and 4 services |
| Services | `RequestsService` (customer, partner, admin), `ProviderJobsService` (provider), `DispatchService` (offers and timers), `TrackingService` (public link) |
| DTOs and ValidationPipe | `QuoteRequestDto`, `CreateRequestDto extends QuoteRequestDto`, one details DTO per service chosen by `@Type((opts) => ...)` + `@ValidateNested()` (polymorphic nested validation), `CancelRequestDto`, `RejectOfferDto`, `UpdateRequestStatusDto` (`@IsIn` the provider steps), `VerifyOtpDto` (`@Matches`), `QueryAdminRequestsDto extends QueryRequestsDto extends PaginationQueryDto` (`@IsDateString`) |
| Guards | `@Roles(CUSTOMER)`, `@Roles(PROVIDER)` + `@RequireApproved()`, `@Roles(PARTNER)`, `@Roles(ADMIN)`, and `@Public()` for the tracking link, on top of the 4 global guards; ownership checks in the services (403) |
| Pipes | `ParseUUIDPipe` on every `:id`; the global `ValidationPipe` transforms and validates the nested `details` |
| TypeORM relations | `ServiceRequest` with 6 many-to-one relations (explicit FK columns), one-to-many `history` and `offers`; new `RequestOffer` entity; JSONB columns; `select: false` columns loaded on purpose; QueryBuilder with `NOT EXISTS` subqueries (busy providers) and partial selects of relations; a **partial unique index** |
| TypeORM **transactions** | `dataSource.transaction()` for booking (request + 2 history rows), accept (**pessimistic write lock**, offer + request + history), every status step, OTP checks, cancel (request + offers + history), offers and the seed. The status and its history row are always saved together. |
| Scheduling | `@nestjs/schedule`: `SchedulerRegistry.addTimeout()` / `deleteTimeout()` for each 45-second offer, `@Interval()` for the sweep |
| HTTP client | Built-in `fetch` with `AbortSignal.timeout()` to call OSRM, with a fallback |
| Exception handling | 409 (state conflicts), 423 (`HttpStatus.LOCKED`, OTP locked), 410 (`GoneException`, expired link), 403, 404 and 400, all through the global `AllExceptionsFilter` |
| Unit testing | 63 new tests: pure functions (pricing maths, state machine, ranking, view rules), the token-based strategy through `Test.createTestingModule`, a mocked global `fetch`, `overrideProvider(ConfigService)` to test `useFactory`, and DTO validation through a real `ValidationPipe` |
| API documentation | Swagger tags Requests and Tracking; `@ApiExtraModels` + `oneOf` for the 5 details DTOs; a body example per service; response DTOs for the quote and the tracking link; 409/423/410 responses documented |
| API testing | Postman folder Requests: the whole flow, ids, OTP and share token saved in variables, 52 tests |

## Course outline coverage (Day 5)

| Course topic | Where it is used |
|---|---|
| Dependency injection: custom providers and **injection tokens** | `PAYMENT_GATEWAY` with **`useClass: SimulatedGateway`**, injected as the `PaymentGateway` interface into `PaymentsService` and `WalletService` with `@Inject(PAYMENT_GATEWAY)`. `OCR_SERVICE` with **`useClass: TesseractOcrService`**, injected as the `OcrService` interface into `FuelReceiptsService`. A real card gateway or a cloud OCR replaces either one by changing one line in its module. |
| NestJS modules | New `NotificationsModule` (exports `NotificationsService` and `LiveUpdatesService`), `LeaderboardModule`, `InvoicesModule` and `ReceiptsModule`; `ReviewsModule` and `PaymentsModule` (3 controllers, 3 services) now have routes. `PaymentsModule` is imported by Requests, Reviews, Invoices and Admin. |
| Services | `PaymentsService`, `WalletService` (the one place money moves), `EarningsService`, `ReviewsService`, `LeaderboardService`, `InvoicesService`, `FuelReceiptsService`, `NotificationsService`, `LiveUpdatesService` (status, offers, location and payments to sockets and notifications) |
| **WebSockets** | `RealtimeGateway` with `@WebSocketGateway({ cors })`, `@WebSocketServer()`, `OnGatewayInit` (a Socket.io middleware that checks the JWT before connecting), `OnGatewayConnection` (joins the `user:<id>` and `request:<id>` **rooms**), `@SubscribeMessage('request:join')` with `@MessageBody()` / `@ConnectedSocket()` and an acknowledgement, and `WsException`. Events are emitted only after a transaction commits. |
| DTOs and ValidationPipe | `PayDto` and `TopUpDto` (both extend `PaymentMethodDetailsDto`), `CreateReviewDto`, `QueryLeaderboardDto`, `QueryEarningsDto`, `QueryNotificationsDto`, `ReviewReceiptDto`, and `?flagged=` / `?receipt=` added to the admin query DTOs. They use **`@ValidateIf`** (card number only for CARD, mobile number only for JazzCash/Easypaisa), `@IsCreditCard` (Luhn), `@IsInt` + `@Min`/`@Max` (stars), `@IsNumber({ maxDecimalPlaces: 2 })` + `@Max(20000)`, `@IsIn`, `@IsEnum` and `@Transform` (upper case, trim, `"true"` to `true`). |
| Guards | `@Roles(CUSTOMER)` on pay, wallet and review; `@Roles(PROVIDER)` + `@RequireApproved()` on cash, earnings, badges and receipt upload; `@Roles(CUSTOMER, PROVIDER, ADMIN)` on the invoice; `@Public()` on the leaderboard and the review list. The 4 global guards now check `context.getType()` and leave WebSocket messages to the gateway. |
| Pipes | `ParseFilePipe` with `MaxFileSizeValidator` and `FileTypeValidator` for the receipt photo (reused from Day 3); `ParseUUIDPipe` on every `:id` |
| File upload and Node `fs` | `FileInterceptor('receipt')` with memory storage; the photo is written only after validation; `fs.mkdirSync` and `fs.promises.writeFile` for the invoice copies |
| Streaming a file | `StreamableFile` returns the PDF with `Content-Type: application/pdf`, `Content-Disposition` and `Content-Length`; `@ApiProduces('application/pdf')` in Swagger |
| TypeORM relations | New `Wallet` (one-to-one `User`), `Earning` (one-to-one `ServiceRequest`, many-to-one provider and partner), `Notification`; `Payment` gets `confirmedBy`; `WalletTransaction` links to `Payment`; JSONB `receiptCheck` searched with `->>`; a **partial unique index** on payments; **CHECK** constraints on the wallet balance and the rating |
| TypeORM **transactions** and locks | `dataSource.transaction()` with **`pessimistic_write`** locks for paying (request row), every wallet entry (wallet row), reviews (request + provider rows) and receipt saving. Refunds run inside the cancel and completion transactions. `INSERT ... ON CONFLICT DO NOTHING` (`orIgnore()`) creates each earning once. |
| QueryBuilder and raw SQL | `SUM` / `COUNT` with `getRawOne()` for revenue; `GROUP BY` on a JSONB field for the receipt stats; one raw SQL query with `LATERAL` joins and parameters (`$1`) for the leaderboard (jobs, rating, ETA vs real arrival) |
| Lifecycle hooks | `OnModuleDestroy` stops the Tesseract worker; the OCR worker starts lazily on the first upload |
| Exception handling | A **custom exception**, `PaymentRequiredException` (402, extends `HttpException`), for a declined card or a low balance; 409 (nothing due, reviewed twice, receipt already checked), 400, 403 and 404, all through the global `AllExceptionsFilter` |
| Unit testing | 76 new tests, mostly **pure functions**: wallet maths, commission, leaderboard score and badges, receipt parsing and comparison, payment rules, rating maths, Pakistan-time periods, the simulated gateway and a real generated PDF |
| API documentation | Swagger tags Payments, Wallet, Earnings, Reviews, Leaderboard, Invoices, Fuel receipts and Notifications; body examples (wallet, card, declined card, JazzCash, cash); `@ApiConsumes('multipart/form-data')` for the receipt; `@ApiProduces` for the PDF; 402 responses documented; the Socket.io events described in the Swagger header |
| API testing | 6 new Postman folders (68 requests) and 2 new requests in Requests: payments, refunds, receipt upload with a real file, reviews, leaderboard, invoices and notifications. A full run: 189 requests, 269 assertions, 0 failures. |

## Course outline coverage (Day 6, part 1)

| Course topic | Where it is used |
|---|---|
| Dependency injection: custom provider and **injection token** | `WEATHER_SERVICE` with **`useClass: OpenMeteoWeatherService`**, injected as the `WeatherProvider` interface into `AlertsService` with `@Inject(WEATHER_SERVICE)`. The unit tests register a fake under the same token with `useValue`. New `WeatherModule` (no database) exports `AlertsService`. The provider is a singleton, so all requests share one in-memory cache. |
| DTOs and ValidationPipe | `RouteAlertsDto`: `@IsArray`, `@ArrayMinSize(1)`, `@ArrayMaxSize(10)`, `@ValidateNested({ each: true })` + `@Type(() => LocationDto)`, reusing Day 3's `LocationDto` and `@IsInServiceArea`. Response DTO classes for Swagger. |
| Pipes and guards | `ParseCoordinatePipe` (Day 3) on `?lat=&lng=`; `@Public()` on the whole controller (class-level metadata, read by `JwtAuthGuard` with `getAllAndOverride`) |
| Calling an outside API | Built-in `fetch` with `AbortSignal.timeout(5000)`; weather and air quality in parallel with `Promise.allSettled`; a failure gives 200 with `source: "unavailable"` instead of a 500 |
| Unit testing | 34 tests: thresholds with fake data and `it.each` tables, a mocked `fetch`, and `jest.spyOn(Date, 'now')` for the 15-minute cache |
| API documentation and testing | Swagger tag **Weather** with query examples and response schemas; Postman folder **Weather** (4 requests, 9 assertions) |

## Course outline coverage (Day 6, part 2)

| Course topic | Where it is used |
|---|---|
| Dependency injection: **`useFactory`** with an injection token | `AI_PROVIDER` with `inject: [ConfigService, GeminiIntentProvider, RuleBasedIntentProvider]`: the factory picks Gemini or the rules from `GEMINI_API_KEY` once, at startup, and logs which. The choice is a pure exported function (`chooseIntentProvider`), tested alone and inside the real `AiModule`. `GeminiIntentProvider` gets `RuleBasedIntentProvider` injected as its **fallback** (the same pattern as OSRM → Haversine on Day 4). |
| NestJS modules | New `SosModule` (imports `EmergencyContactsModule` for the contacts and `NotificationsModule` for the alerts; 2 controllers) and `AiModule` (no database) |
| Controllers | `SosController` (`/sos`), `AdminSosController` (`/admin/sos`, `@Roles(ADMIN)` on the **class**), `AiController`; `@Req()` builds the tracking-link base URL; `@HttpCode(200)` on voice intent because nothing is created |
| DTOs and ValidationPipe | `CreateSosDto extends LocationDto` (reuses Day 3's `@IsInServiceArea`), `QuerySosDto extends PaginationQueryDto`, `ResolveSosDto`, `VoiceIntentDto` (`@IsIn(['ur', 'en'])`, `@MaxLength(500)`, `@Transform` trim), with custom messages |
| Guards and rate limiting | `@Roles(CUSTOMER)` on SOS and voice intent, `@Roles(ADMIN)` on the admin list; `@Throttle` 10/min (SOS) and 20/min (AI); `ParseUUIDPipe` on `:id` |
| TypeORM | New `SosAlert` entity with 3 many-to-one relations (`CASCADE` and `SET NULL`) and a composite index; QueryBuilder with `addSelect()` for the hidden `shareToken` and partial selects of joined relations; a **conditional `update()`** as a race-safe resolve (`affected === 0` → 409 or 404) |
| WebSockets | A new `admins` **room**, joined by ADMIN sockets on connection; events `sos:new` and `sos:resolved` |
| Calling an AI API | Gemini REST with `fetch`, the key in a header, `AbortSignal.timeout(8000)`, a system prompt, `responseMimeType: application/json` + `responseSchema` (structured output), and validation of the answer on our side |
| Configuration | `DB_NAME_TEST`, `GEMINI_API_KEY`, `GEMINI_MODEL` in `.env.example`; `databaseNameFor()` picks the database from `NODE_ENV` |
| Unit testing | 78 new tests: `it.each` sentence tables, a mocked `fetch` (429, timeout, broken JSON), a real `ConfigModule.forRoot({ load })` to test the factory, mocked QueryBuilder chains |
| **End-to-end testing** | supertest on the real `AppModule` and a separate PostgreSQL database: 30 tests from register to review, SOS and voice intent, with 401 / 402 / 403 / 409 / 400 cases. `configureApp()` and `seedDemoData()` were taken out of `main.ts` and `seed.ts` so the test runs the same code. |
| API documentation | Swagger tags **SOS** and **AI**, plus a description for all 23 tags in booking-flow order |
| API testing | Postman folders **SOS** (10) and **AI** (6), an exported **environment** file, and a full run: 209 requests, 308 assertions, 0 failures |

## Course outline coverage (Day 9)

| Course topic | Where it is used |
|---|---|
| Dependency injection | `LiveTrackingService` gets `ROUTING_SERVICE` (token) **and** `HaversineRoutingService` (class, now exported by `RoutingModule`); `DemoSimulationService` reuses `LiveTrackingService.moveProvider()` and `ProviderJobsService.updateStatus()`, so the demo goes through the same rules as a real phone |
| Interfaces and polymorphism | `RoutingService.routeBetween()` added to the interface; `OsrmRoutingService` (GeoJSON line) and `HaversineRoutingService` (2-point line) both implement it, and OSRM falls back to Haversine |
| Controllers, pipes, DTOs | `LiveTrackingController` (5 routes), `ParseUUIDPipe`, `TrackLocationDto extends LocationDto` (`@IsInServiceArea`, optional heading 0-360), `StartSimulationDto`; Swagger DTOs `TrackingEventDto`, `TrackingRouteDto`, `TrackRouteDto` (`OmitType`) |
| Guards and authorisation | `@Roles(PROVIDER)` + `@RequireApproved()` + "assigned provider" check in the service; `viewerFor()` reused for the route; `DEMO_MODE` decides who may start the demo; customer-owner check for the receipt upload |
| TypeORM | 4 new nullable columns; a **transaction** that updates the request and the provider profile together, events sent after commit; `update()` with `In([...JOB_STATUSES])` from the Day 5 location route |
| WebSockets | A new `track:<id>` **room**; **guest sockets** authenticated with a share token in the socket.io middleware; reduced payloads for guests |
| Scheduling | `setInterval` registered in `SchedulerRegistry`, cleared on stop and in `OnModuleDestroy` |
| Calling an external API | OSRM `/route/v1/driving` with `overview=full&geometries=geojson`, `AbortSignal.timeout()`, error handling and fallback |
| Algorithms | Haversine (shared `haversineKm()`), initial bearing, projection of a point onto a polyline, fraction of the route left × OSRM distance / duration |
| Configuration | `DEMO_MODE` in `.env.example` (read through `ConfigService`) |
| Unit testing | 50 new tests: pure route maths, mocked repositories / `DataSource.transaction`, Jest **fake timers** (`advanceTimersByTimeAsync`) for the 2-second demo, the gateway's guest checks |
| End-to-end testing | 9 new supertest cases: location permission (403 / 400 / 200), route, share route, demo (403 / 200 / 409 / stop), after-the-job 409s and the customer receipt upload |
| API testing | Postman folder **Live tracking** (18) + 2 receipt requests; full run 230 requests, 342 assertions, 0 failures |

## Course outline coverage (Day 10)

Day 10 is a frontend day (the provider portal). The backend only got what the portal was missing, kept small:

| Course topic | Where it is used |
|---|---|
| Controllers and routing | New `ProviderWorkController` (`/providers/me/jobs`, `/providers/me/stats`) in `RequestsModule`, next to the services it needs |
| Guards and decorators | `@Roles(PROVIDER)` + `@RequireApproved()` on the class: every route of it is for approved providers only (403 while PENDING) |
| Pipes | `ParseEnumPipe` with `optional: true` and a custom `exceptionFactory` for `?type=` of the document upload |
| DTOs | `UpdateProviderDto` = `PartialType(PickType(RegisterProviderDto, [...]))` + `vehicleNumber` (`@Transform` + `@Matches`, the same plate rule as vehicles) and `vehicleModel` (`@Length`) |
| TypeORM | 3 new nullable columns (`vehicleNumber`, `vehicleModel`, `documents` **jsonb**); `MoreThanOrEqual`; a `GROUP BY status` count for the acceptance rate; `COUNT/SUM` in SQL for the all-time earnings |
| Clean code / pure functions | `countOffers()`, `acceptanceRate()`, `pktDatesBetween()`, `dailyEarnings()`: no database, so they are unit-tested directly; `splitEarning()` (Day 5) reused for the offer's earning |
| Testing | 11 unit tests, 7 e2e tests (47 in total), Postman folder **Provider portal** (10); full run 240 requests, 361 assertions, 0 failures |

## Course outline coverage (Day 11)

Day 11 is a frontend day (the partner and admin portals). The backend only got what the portals were missing, kept small:

| Course topic | Where it is used |
|---|---|
| Controllers and routing | 3 new ADMIN controllers (`AdminSettingsController`, `AdminServiceTypesController`, `AdminReviewsController`), each in the module that owns the data; 3 routes added to existing controllers (`/admin/dashboard`, `/admin/requests/live` declared **before** `/:id` so "live" is not read as an id, `POST /admin/requests/:id/cancel` with `@HttpCode(200)`) |
| Services and dependency injection | New `AdminDashboardService`; `PartnersService` gets `ServiceTypesService` (module import); `InvoicesService` gets `PartnersService`; `EarningsService.revenueSince()` reused by the dashboard |
| DTOs and validation | DTO inheritance `QueryRequestsDto → QueryJobsDto → QueryAdminRequestsDto` (fixes the Day 10 `?service=` 400); nested arrays: `UpdateSettingsDto` with `@ValidateNested({ each: true })`, `@Type()` and `@ArrayUnique(selector)`; `services` with `@IsEnum({ each: true })`, `@ArrayNotEmpty`; `PickType` adds `services` to `UpdatePartnerDto` |
| Pipes | `ParseEnumPipe(ServiceCode)` on `:code`, `ParseUUIDPipe` on `:id` |
| Guards | `@Roles(ADMIN)` on the new classes; `@RequireApproved()` moved off `GET/PATCH /partners/me` only (onboarding), still on the work routes |
| TypeORM | A new **many-to-many** relation (`Partner.services`, `@JoinTable({ name: 'partner_services' })`); `In([...])`; QueryBuilder `GROUP BY` with a PostgreSQL `to_char(... AT TIME ZONE 'Asia/Karachi')` day bucket; all settings saved in one **transaction** |
| Clean code / pure functions | `checkSettingValue()`, `checkPartnerServices()`, `requestsPerDay()`, `countByStatus()`, `toLiveMapItem()`, `dailyPartnerTotals()`: no database, unit-tested directly; one `cancelRequest()` shared by the customer and the admin |
| WebSockets | `request:status` is also sent to the `admins` room (the admin dashboard and request page update live) |
| Security | The partner's invoice copy and the live-map rows leave out the customer's phone and email; settings ranges are checked on the server (not only in the form) |
| Testing | 20 unit tests, 9 e2e tests (56 in total), Postman folder **Partner and admin portals** (22); full run 263 requests, 399 assertions, 0 failures |

## Course outline coverage (Day 12)

Day 12 adds a third program, the Python ML service (`../ml-service`, see its README), and one NestJS module that talks to it:

| Course topic | Where it is used |
|---|---|
| NestJS modules | New `WarningLightsModule`: imports `TypeOrmModule.forFeature([WarningScan])` and `AiModule`, which now **exports** `AI_PROVIDER` so another module can use it |
| Custom providers and **injection tokens** | New `ML_SERVICE` token: a **factory provider** (`useFactory` + `inject: [ConfigService, HttpMlService, UnavailableMlService]`) picks the class from `ML_SERVICE_URL`, like `AI_PROVIDER` on Day 6. The service only knows the `MlService` interface; the unit tests give a fake with `useValue` |
| Services and dependency injection | `WarningLightsService` gets 4 things injected: `ML_SERVICE`, `AI_PROVIDER`, `WarningLightCatalogue` (a class token) and the `WarningScan` repository; `HttpMlService` gets the fallback class injected |
| Controllers and routing | `WarningLightsController`: 4 routes, `@Roles(CUSTOMER)` on the class, `@Throttle` 10/min on the scan, `@ApiTags('Warning lights')` |
| Pipes and file upload | `FileInterceptor` (memory storage) in a custom `@WarningPhotoUpload()` decorator (`applyDecorators`); `ParseFilePipe` with `MaxFileSizeValidator` (5 MB) and `FileTypeValidator` (checks the **magic numbers**: JPG, PNG, WEBP); `PaginationQueryDto` for the history |
| Exception filters | `BadRequestException` (400) for a photo the detector cannot read, `ServiceUnavailableException` (**503**) when it is offline or not trained; `AllExceptionsFilter` logs an expected 503 as a warning, without a stack |
| PostgreSQL and TypeORM | New `WarningScan` entity: many-to-one with `User` (CASCADE), a **JSONB** list of boxes, a nullable enum, a composite index (`customerId`, `createdAt`); `findAndCount` with `skip` / `take` |
| Node.js `fs` | `WarningLightCatalogue` reads `data/warning-lights.json` once at startup and checks every entry (a typo stops the app with a clear message, not a wrong answer later) |
| Outside APIs | `fetch` with `FormData` + `Blob` (multipart, field `file`) to the Python service, `AbortSignal.timeout` (20 s), and its answer checked by `sanitisePrediction()` |
| AI | YOLOv8 object detection in Python (ONNX Runtime); the Gemini explanation with a safety check and the offline rules as fallback |
| Clean code / pure functions | `normaliseClassName()`, `checkWarningLight()`, `sanitisePrediction()`, `explainByRules()`, `cleanGeminiExplanation()`: no database, unit-tested directly. A result union (`OK` / `BAD_IMAGE` / `MODEL_NOT_TRAINED` / `UNAVAILABLE`) instead of exceptions between the client and the service |
| Configuration | `ML_SERVICE_URL` in `.env` / `.env.example` (empty = detector off, the app still starts) |
| Testing | 56 unit tests, 5 e2e tests (61 in total) with a fake ML server in the test, Postman folder **Warning lights** (7); full run 270 requests, 412 assertions, 0 failures. The Python service has its own 27 `pytest` tests |

## Course outline coverage (Day 12B)

The model trained in Colab is in `../ml-service/models`; the backend only needed DATA changes and one filter:

| Course topic | Where it is used |
|---|---|
| Node.js `fs` + configuration as data | `data/warning-lights.json` gets `ignoredClasses` (the digits 0-9 the dataset labels on the speedometer) and a 14th light, MASTER_WARNING. `WarningLightCatalogue` checks the new list at startup, like every other entry |
| Services (business rules in one place) | `WarningLightsService.scan()` drops ignored classes **before** matching, so a digit is never saved, drawn or explained; `status()` hides them from the class list. The Python service stays generic (it returns every class) |
| Data structures | The ignored names are a `Set` (one quick lookup per box) |
| Testing | 15 new unit tests: every warning-light class of the trained model maps to its own light, the digits are ignored, and a **guard test** reads `../ml-service/models/classes.json` so a retrained model with an unknown class name fails the build. e2e: the fake ML service now also returns a digit box, which the API must drop (62 e2e). Newman with the real model: 270 requests, 412 assertions, 0 failures |
| Testing (fix) | The Day 11 e2e date-filter test built "today" in UTC; the server reads Pakistan dates, so it failed every night from 00:00 to 05:00 PKT. It now uses `pktDateKey()` |

## Course outline coverage (Day 13)

Day 13 hardened the API. No route or table changed, so the frontend needed nothing new:

| Course topic | Where it is used |
|---|---|
| Middleware | helmet as Express middleware: `securityHeaders()` picks one of two helmet rule sets by path (`/uploads/` or the API) |
| Configuration | `ConfigModule.forRoot({ validate: validateEnv })`; `EnvironmentVariables` is a class with class-validator decorators, the same tool as the DTOs, plus cross-field rules (`crossFieldProblems()`); new `NODE_ENV` and `CORS_ORIGINS` in `.env.example` |
| Exception filters | `AllExceptionsFilter` now gets `ConfigService` injected (it is registered with `APP_FILTER`, so DI works) and hides 500 details in production |
| WebSockets | `CorsIoAdapter extends IoAdapter` (inheritance + `override`): the gateway no longer reads the origin itself |
| Custom decorators | `@DocumentUpload()` now also applies `@Throttle(DOCUMENT_UPLOAD_LIMIT)` and documents the 429 in Swagger |
| Security | helmet, CORS list, whitelist validation, no stack traces, rate limits (see [Security (Day 13)](#security-day-13)) |
| Testing | 18 new unit tests (env validation, CORS parsing, the filter), 5 new e2e tests (headers, uploads, CORS, extra field, error shape), Postman folder **Security** (4); full run 274 requests, 421 assertions, 0 failures |
| Clean code | Prettier and oxlint on the whole backend; no `console.log` left in `src/` |

## Course outline coverage (Day 14)

| Course topic | Where it is used |
|---|---|
| Node.js `fs` and CLI scripts | `seed-demo.ts` reads `data/showcase.json`, copies the sample receipt into `uploads/`, and reads `--reset` from `process.argv` |
| TypeORM | `manager.transaction()` per part of the seed, `findOne` before insert (idempotent), `dropDatabase()` + `synchronize()` for `--reset` |
| Dependency injection | the real `WarningLightsService` is built with a recorded stand-in for the `ML_SERVICE` token, the same trick the unit tests use |
| Testing | 12 unit tests for the seed rules and 2 e2e tests (a second run changes nothing; the API shows the demo data) |
| Continuous integration | GitHub Actions: `npm ci`, lint, build, unit tests and e2e tests on a PostgreSQL service container, with the npm cache |

## Course outline coverage (3D charts round)

| Course topic | Where it is used |
|---|---|
| Node.js `fs` + JSON data | `seed-history.ts` reads `data/history.json`, `demo-users.json`, `showcase.json` |
| Pure functions and TypeScript types | `history-plan.ts`: `buildHistory()` turns the plan into rows (`HistoryPlan`, `HistoryDay`, `HistoryCustomer`); `import type` only, so the unit test does not load the app |
| TypeORM | one `manager.transaction()` per part (users, jobs, payments), reusing `seedServiceRequests()` / `seedPaymentsAndReviews()` |
| Dates and time zones | `daysAgo` + a Pakistan time, or `minutesAgo` for today, relative to the seed run |
| Testing | 8 unit tests with the real JSON files, 1 e2e test (idempotent + the admin dashboard API) |

## Course outline coverage (professional tables round)

| Course topic | Where it is used |
|---|---|
| DTOs with inheritance and validation | `PaginationQueryDto` → `SortedPaginationQueryDto` (`order`) → `QueryRequestsDto` (`sort`, `@IsIn(REQUEST_SORTS)`) → `QueryJobsDto` → `QueryAdminRequestsDto`; `QueryUsersDto` (`USER_SORTS`) |
| Security: whitelisting input that becomes SQL | `?sort=` is checked by `@IsIn` (400) and then looked up in `REQUEST_SORT_SQL`, so the text of the request never reaches the `ORDER BY` |
| TypeORM QueryBuilder | `clone()`, `select` / `addSelect`, `groupBy`, `getRawMany` (faceted counts), `orderBy(…, 'NULLS LAST')` + tie-breakers, `offset` / `limit` vs `skip` / `take` |
| SQL | `GROUP BY`, `COUNT(DISTINCT …)`, `COALESCE`, enum order, `LIKE 'prefix%'` on the id cast to text (short-number search), `ILIKE` for names |
| Generic TypeScript | `countBy<T extends ObjectLiteral>(qb: SelectQueryBuilder<T>, …)`, `Paginated<T>` with `counts?: Record<string, number>` |
| Controllers, pipes, route order | `GET /users/:id` with `ParseUUIDPipe`, declared after `GET /users/me` |
| Real-time (Socket.io rooms) | `LiveUpdatesService.requestStatusChanged()` adds the partner owner's `user:<id>` room |
| Testing | 7 unit tests (`list-tools.spec.ts`, `live-updates.service.spec.ts`), 8 e2e tests (section 15), 11 Postman requests (folder *Tables (UI round)*) |

## Course outline coverage (full backend)

The whole backend in one table: each course topic, where to find it, and the day it was added.

| Course topic | Where it is used in Hamraah | Days |
|---|---|---|
| TypeScript and Node.js | The whole backend is TypeScript (CommonJS, `strict` mode) on Node 24. Node `fs` reads the seed JSON, writes the request log, uploads and invoice copies; `node:crypto` makes the OTP and the share token. | 1-6 |
| NestJS modules | `AppModule` and 24 feature modules, one folder each. A module exports only what others need (e.g. `PricingModule` exports only its token). | 1-6 |
| Controllers and routing | 31 controllers, 99 routes under `/api` (Day 12); route and query parameters, `@HttpCode`, `@Req`, `StreamableFile` for the PDF | 1-6 |
| Services and dependency injection | Constructor injection everywhere: repositories (`@InjectRepository`), `DataSource`, `ConfigService`, `SchedulerRegistry`, other modules' services | 1-6 |
| Custom providers and **injection tokens** | 7 tokens (see [Injection tokens](#injection-tokens)): `useClass` for `PRICING_STRATEGY`, `PAYMENT_GATEWAY`, `OCR_SERVICE`, `WEATHER_SERVICE`; `useFactory` for `ROUTING_SERVICE`, `AI_PROVIDER` and (Day 12) `ML_SERVICE`; `useValue` fakes in the tests; `APP_GUARD`, `APP_FILTER`, `APP_INTERCEPTOR` | 2, 4-6, 12 |
| DTOs and validation | Global `ValidationPipe` (whitelist, forbidNonWhitelisted, transform); mapped types (`PartialType`, `PickType`, `IntersectionType`) and DTO inheritance; nested and **polymorphic** `details`; `@ValidateIf`; a custom validator `@IsInServiceArea` | 1-6 |
| Pipes | `ValidationPipe`, `ParseUUIDPipe`, `ParseEnumPipe`, `ParseFloatPipe`, `ParseFilePipe` (size and real file type), and the custom `ParseCoordinatePipe` | 1-6 |
| Middleware | `LoggerMiddleware`: method, URL, status and time of every request, to `logs/app.log`; (Day 13) helmet security headers | 1, 13 |
| Guards | 4 global guards in order: `ThrottlerGuard` (429), `JwtAuthGuard` (401), `RolesGuard` (403), `ApprovedGuard` (403 while PENDING); `Reflector` reads method and class metadata | 2-3 |
| Authentication and authorization | JWT access (15 min) and refresh (7 days) tokens with rotation and logout; bcrypt hashes; 4 roles; ownership checks in the services; a socket login check | 2, 5 |
| Custom decorators | `@Public()`, `@Roles()`, `@RequireApproved()` (`SetMetadata`), `@CurrentUser()` (`createParamDecorator`), `@DocumentUpload()` (`applyDecorators`) | 2-3 |
| Exception filters and custom exceptions | `AllExceptionsFilter` (one error shape; database errors become 409); `PaymentRequiredException` (402); 409, 410, 423 for state errors | 2, 4, 5 |
| Interceptors | `ClassSerializerInterceptor` (`@Exclude`), `FileInterceptor` (Multer) | 2, 3, 5 |
| PostgreSQL and TypeORM | 21 entities with one-to-one, many-to-one, one-to-many and many-to-many relations; enums, JSONB, indexes (also partial unique), CHECK constraints, a version column, `select: false` columns | 1-6 |
| QueryBuilder and raw SQL | `ILIKE` search, `NOT EXISTS` subqueries, `GROUP BY` stats, JSONB `->>`, a raw SQL leaderboard with `LATERAL` joins, `addSelect` of hidden columns | 2-6 |
| Transactions and locking | `dataSource.transaction()` for booking, accept, every status step, payments and the wallet; `pessimistic_write` row locks; conditional `UPDATE ... WHERE status = ...` (offer expiry, SOS resolve); `ON CONFLICT DO NOTHING` | 4-6 |
| File upload | Multer memory storage, validated before writing; static `/uploads` with `nosniff` | 3, 5 |
| Scheduling | `@nestjs/schedule`: a 45-second timer per offer and an `@Interval()` sweep | 4 |
| WebSockets | Socket.io `RealtimeGateway`: JWT check before connecting, rooms `user:<id>`, `request:<id>` and `admins`, events after the transaction commits | 5-6 |
| Outside APIs | `fetch` with a timeout and a fallback: OSRM (roads), Open-Meteo (weather), Gemini (AI), (Day 12) our own Python ML service | 4, 6, 12 |
| AI | Voice intent (Gemini structured output or offline keyword rules), OCR of fuel receipts (Tesseract), (Day 12) warning-light detection (YOLOv8 → ONNX, in `../ml-service`) with a checked Gemini explanation | 5-6, 12 |
| Configuration | `@nestjs/config` with `.env` and `.env.example`; settings chosen at startup (`ROUTING_PROVIDER`, `GEMINI_API_KEY`, `DB_NAME_TEST`, `ML_SERVICE_URL`); (Day 13) the whole `.env` validated at startup, `CORS_ORIGINS`, `NODE_ENV` | 1-6, 12-13 |
| Security | Hashed passwords and refresh tokens, rate limits, whitelisted input, parameterised SQL, hidden columns, per-viewer responses, constant-time OTP check, keys in headers, AI output validated; (Day 13) helmet, CORS from `.env`, settings checked at startup, no 500 details in production | 2-6, 13 |
| API documentation | Swagger UI at `/api/docs`: 25 tags with descriptions (Day 9: Live tracking, Day 12: Warning lights), bearer login, examples and response schemas | 1-6, 9, 12 |
| Unit testing | Jest: 502 tests in 50 files (3D charts round), no database (mocks, pure functions, real `ValidationPipe` and `Reflector`) | 2-6, 14 |
| End-to-end testing | supertest: 70 tests on the real app and a separate database (Day 12: with a fake ML server; Day 13: headers and CORS; Day 14: the demo seed; 3D charts round: the seed history) | 6, 8-14 |
| Continuous integration | GitHub Actions (`../.github/workflows/ci.yml`): lint, build, unit tests and the e2e tests on a PostgreSQL 17 **service container**, on every push and pull request to `main` | 14 |
| API testing | Postman: 274 requests in 22 folders, an environment file, 421 assertions (Day 13), runnable with the Collection Runner or Newman | 2-6, 8 |

## Notes

- When the app starts, `pg` may print *"DeprecationWarning: Calling client.query() when the client is already executing a query"*. It comes from TypeORM's `synchronize` schema check, not from project code, and it is harmless.
