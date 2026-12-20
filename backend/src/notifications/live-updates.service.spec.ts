// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { RequestStatus } from '../common/enums';
import { LiveUpdatesService } from './live-updates.service';
import { WS_EVENTS } from './realtime.constants';

// UI round "professional tables": who receives "request:status". The
// partner's Jobs table is live now, so the owner of the pump / workshop of
// the assigned provider is one of the rooms.
describe('LiveUpdatesService.requestStatusChanged', () => {
  function setup(request: unknown) {
    const gateway = { emit: jest.fn() };
    const notifications = { notify: jest.fn().mockResolvedValue(undefined) };
    const requestsRepo = { findOne: jest.fn().mockResolvedValue(request) };
    const service = new LiveUpdatesService(
      gateway as never,
      notifications as never,
      requestsRepo as never,
      {} as never,
    );
    return { service, gateway, requestsRepo };
  }

  const base = {
    id: 'r1',
    customerId: 'c1',
    status: RequestStatus.ON_THE_WAY,
    noProviderAvailable: false,
    etaMinutes: 9,
    finalPrice: null,
    serviceType: { code: 'FUEL' },
    provider: { user: { id: 'p1', name: 'Usman' } },
  };

  it("adds the partner owner's room when the job belongs to a business", async () => {
    const { service, gateway, requestsRepo } = setup({
      ...base,
      partner: { owner: { id: 'owner1' } },
    });
    await service.requestStatusChanged('r1');

    expect(requestsRepo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        relations: expect.objectContaining({ partner: { owner: true } }),
      }),
    );
    const [rooms, event, payload] = gateway.emit.mock.calls[0];
    expect(event).toBe(WS_EVENTS.REQUEST_STATUS);
    expect(rooms).toEqual([
      'request:r1',
      'user:c1',
      'user:p1',
      'user:owner1',
      'admins',
    ]);
    expect(payload).toMatchObject({ requestId: 'r1', status: 'ON_THE_WAY' });
  });

  it('an independent provider (no business): no extra room', async () => {
    const { service, gateway } = setup({ ...base, partner: null });
    await service.requestStatusChanged('r1');
    expect(gateway.emit.mock.calls[0][0]).toEqual([
      'request:r1',
      'user:c1',
      'user:p1',
      'admins',
    ]);
  });
});
