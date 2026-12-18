// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { RequestStatus, ServiceCode } from '../common/enums';
import { ServiceRequest } from './entities/service-request.entity';
import { minutesSince, toLiveMapItem } from './live-map';

// A request as TypeORM would load it, with only the fields the map reads
function request(overrides: Partial<ServiceRequest> = {}): ServiceRequest {
  return {
    id: 'req-1',
    status: RequestStatus.ON_THE_WAY,
    serviceType: { code: ServiceCode.FUEL, name: 'Fuel delivery' },
    lat: 33.71,
    lng: 73.06,
    address: 'Jinnah Avenue, Blue Area',
    createdAt: new Date('2026-12-18T10:00:00Z'),
    noProviderAvailable: false,
    customer: { id: 'cust-1', name: 'Ayesha Khan', phone: '03214567890' },
    provider: {
      id: 'prov-1',
      vehicleType: 'BIKE',
      currentLat: 33.7,
      currentLng: 73.05,
      user: { name: 'Usman Ghani' },
    },
    providerLat: 33.705,
    providerLng: 73.055,
    providerHeading: 90,
    providerLocationAt: new Date('2026-12-18T10:05:00Z'),
    ...overrides,
  } as unknown as ServiceRequest;
}

describe('minutesSince', () => {
  it('counts whole minutes and never goes below 0', () => {
    const now = new Date('2026-12-18T10:12:30Z');
    expect(minutesSince(new Date('2026-12-18T10:00:00Z'), now)).toBe(12);
    expect(minutesSince(new Date('2026-12-18T10:20:00Z'), now)).toBe(0);
  });
});

describe('toLiveMapItem (admin live map)', () => {
  const now = new Date('2026-12-18T10:15:00Z');

  it('gives the customer point and the provider position saved on the request', () => {
    const item = toLiveMapItem(request(), now);
    expect(item).toMatchObject({
      id: 'req-1',
      status: RequestStatus.ON_THE_WAY,
      service: { code: ServiceCode.FUEL, name: 'Fuel delivery' },
      lat: 33.71,
      lng: 73.06,
      waitingMinutes: 15,
      noProviderAvailable: false,
      customer: { id: 'cust-1', name: 'Ayesha Khan' },
      provider: {
        id: 'prov-1',
        name: 'Usman Ghani',
        vehicleType: 'BIKE',
        location: { lat: 33.705, lng: 73.055, heading: 90 },
      },
    });
  });

  it('never sends the customer phone to the map', () => {
    const item = toLiveMapItem(request(), now);
    expect(item.customer).not.toHaveProperty('phone');
  });

  it('has no provider while SEARCHING and flags "no provider available"', () => {
    const item = toLiveMapItem(
      request({
        status: RequestStatus.SEARCHING,
        provider: null,
        noProviderAvailable: true,
      }),
      now,
    );
    expect(item.provider).toBeNull();
    expect(item.noProviderAvailable).toBe(true);
  });
});
