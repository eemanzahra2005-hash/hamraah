// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 4 tests: who may open a request, what each person sees, and the
// order in which providers are offered a job.
import { RequestStatus, Role } from '../common/enums';
import { rankCandidates } from './dispatch.service';
import { ServiceRequest } from './entities/service-request.entity';
import { toRequestView, viewerOf } from './request-view';

const CUSTOMER_ID = 'user-ayesha';
const PROVIDER_ID = 'provider-usman';
const PARTNER_ID = 'partner-tariq-pump';

// Only the fields toRequestView() reads
function makeRequest(status: RequestStatus): ServiceRequest {
  return {
    id: 'req-1',
    status,
    customerId: CUSTOMER_ID,
    providerId: PROVIDER_ID,
    partnerId: PARTNER_ID,
    serviceType: { code: 'FUEL', name: 'Fuel Delivery' },
    vehicle: {
      id: 'veh-1',
      plateNumber: 'ICT-AQB-482',
      colour: 'White',
      spec: { type: 'CAR', make: 'Suzuki', model: 'Alto', fuelType: 'PETROL' },
    },
    customer: { id: CUSTOMER_ID, name: 'Ayesha Khan', phone: '+923001234567' },
    provider: {
      id: PROVIDER_ID,
      user: { name: 'Usman Ghani', phone: '+923111111111' },
      vehicleType: 'BIKE',
      ratingAvg: 4.8,
      ratingCount: 12,
      currentLat: 33.7121,
      currentLng: 73.0583,
    },
    partner: {
      id: PARTNER_ID,
      businessName: 'Tariq Petroleum',
      type: 'FUEL_PUMP',
    },
    otpAttempts: 0,
    otpVerifiedAt: null,
  } as unknown as ServiceRequest;
}

const secrets = { otpCode: '0427', shareToken: 'abc123' };

describe('viewerOf (who may open GET /api/requests/:id)', () => {
  const request = makeRequest(RequestStatus.ACCEPTED);

  it('lets in the owner, the assigned provider, their partner and admins', () => {
    expect(viewerOf(request, { id: CUSTOMER_ID, role: Role.CUSTOMER })).toBe(
      'CUSTOMER',
    );
    expect(
      viewerOf(
        request,
        { id: 'u-usman', role: Role.PROVIDER },
        { providerId: PROVIDER_ID },
      ),
    ).toBe('PROVIDER');
    expect(
      viewerOf(
        request,
        { id: 'u-tariq', role: Role.PARTNER },
        { partnerId: PARTNER_ID },
      ),
    ).toBe('PARTNER');
    expect(viewerOf(request, { id: 'u-admin', role: Role.ADMIN })).toBe(
      'ADMIN',
    );
  });

  it('keeps everyone else out (null -> 403)', () => {
    expect(
      viewerOf(request, { id: 'user-ali', role: Role.CUSTOMER }),
    ).toBeNull();
    expect(
      viewerOf(
        request,
        { id: 'u-shahid', role: Role.PROVIDER },
        { providerId: 'provider-shahid' },
      ),
    ).toBeNull();
    expect(
      viewerOf(
        request,
        { id: 'u-other', role: Role.PARTNER },
        { partnerId: 'partner-other' },
      ),
    ).toBeNull();
    // a provider with no profile id must not match a request with none either
    expect(
      viewerOf(
        { customerId: CUSTOMER_ID, providerId: null, partnerId: null },
        { id: 'u', role: Role.PROVIDER },
      ),
    ).toBeNull();
  });
});

describe('toRequestView (what each person sees)', () => {
  it('shows the OTP and the tracking link ONLY to the customer', () => {
    const request = makeRequest(RequestStatus.ARRIVED);
    const customerView = toRequestView(request, 'CUSTOMER', { secrets });
    expect(customerView.otp).toMatchObject({ code: '0427', verified: false });
    expect(customerView.trackUrl).toBe('/api/track/abc123');

    // even if the secrets were passed by mistake, the provider never gets them
    const providerView = toRequestView(request, 'PROVIDER', { secrets });
    expect(providerView.otp).not.toHaveProperty('code');
    expect(providerView.otp).toEqual({
      verified: false,
      attemptsLeft: 5,
      locked: false,
    });
    expect(providerView.shareToken).toBeUndefined();
    expect(providerView.trackUrl).toBeUndefined();
  });

  it("gives the customer's phone to the provider and admin, not the partner", () => {
    const request = makeRequest(RequestStatus.ON_THE_WAY);
    expect(toRequestView(request, 'PROVIDER').customer?.phone).toBe(
      '+923001234567',
    );
    expect(toRequestView(request, 'ADMIN').customer?.phone).toBe(
      '+923001234567',
    );
    expect(toRequestView(request, 'PARTNER').customer?.phone).toBeUndefined();
    expect(toRequestView(request, 'CUSTOMER').customer).toBeUndefined();
  });

  it("shows the provider's location only while the job is running", () => {
    const live = toRequestView(
      makeRequest(RequestStatus.ON_THE_WAY),
      'CUSTOMER',
    );
    // Day 9: with heading and time (unknown for the profile position)
    expect(live.provider?.location).toEqual({
      lat: 33.7121,
      lng: 73.0583,
      heading: null,
      at: null,
    });

    const done = toRequestView(
      makeRequest(RequestStatus.COMPLETED),
      'CUSTOMER',
    );
    expect(done.provider?.location).toBeNull();
  });

  it('Day 9: the position saved ON the request wins over the profile one', () => {
    const at = new Date('2026-12-17T10:00:00Z');
    const request = Object.assign(makeRequest(RequestStatus.ON_THE_WAY), {
      providerLat: 33.709,
      providerLng: 73.052,
      providerHeading: 250,
      providerLocationAt: at,
    });
    expect(toRequestView(request, 'CUSTOMER').provider?.location).toEqual({
      lat: 33.709,
      lng: 73.052,
      heading: 250,
      at,
    });
    // the provider does not need their own position back
    expect(toRequestView(request, 'PROVIDER').provider?.location).toBeNull();
  });
});

describe('rankCandidates (who is offered the job first)', () => {
  const candidate = (id: string, eta: number, rating: number, km = 2) => ({
    provider: { id, ratingAvg: rating },
    route: { durationMinutes: eta, distanceKm: km },
  });
  const ids = (list: { provider: { id: string } }[]) =>
    list.map((c) => c.provider.id);

  const shahid = candidate('shahid', 9, 4.9);
  const usman = candidate('usman', 4, 4.1);
  const imran = candidate('imran', 4, 4.7);
  const tahir = candidate('tahir', 4, 4.7, 1.5);

  it('orders by ETA, then rating, then distance', () => {
    expect(ids(rankCandidates([shahid, usman, imran, tahir]))).toEqual([
      'tahir', // 4 min, 4.7 stars, 1.5 km
      'imran', // 4 min, 4.7 stars, 2 km
      'usman', // 4 min, 4.1 stars
      'shahid', // 9 min
    ]);
  });

  it("puts the customer's preferred provider first, even if further away", () => {
    expect(ids(rankCandidates([usman, imran, shahid], 'shahid'))[0]).toBe(
      'shahid',
    );
  });

  it('does not change the original array', () => {
    const list = [shahid, usman];
    rankCandidates(list);
    expect(ids(list)).toEqual(['shahid', 'usman']);
  });
});
