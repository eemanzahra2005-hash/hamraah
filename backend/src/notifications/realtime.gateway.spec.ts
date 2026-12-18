// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 9: the GUEST side of the Socket.io gateway (the public share-trip
// page). The repositories and the socket are mocks: no server is started.
import { WsException } from '@nestjs/websockets';
import { RealtimeGateway } from './realtime.gateway';

const HOUR = 60 * 60 * 1000;

function setup(found: Record<string, unknown> | null) {
  const requestsRepo = { findOne: jest.fn().mockResolvedValue(found) };
  const gateway = new RealtimeGateway(
    {} as never, // JwtService: guests have no JWT
    {} as never, // ConfigService
    {} as never, // UsersService
    requestsRepo as never,
    {} as never, // provider profiles
    {} as never, // partners
  );
  return { gateway, requestsRepo };
}

// A fake socket with only what the gateway touches
const fakeSocket = (data: Record<string, unknown>) => ({
  data,
  join: jest.fn(),
  emit: jest.fn(),
  disconnect: jest.fn(),
});

describe('RealtimeGateway (share-trip guests)', () => {
  it('a valid share token lets the guest follow that one request', async () => {
    const { gateway, requestsRepo } = setup({
      id: 'r1',
      completedAt: null,
      cancelledAt: null,
    });
    await expect(gateway.authenticateGuest('kT3xToken')).resolves.toBe('r1');
    expect(requestsRepo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { shareToken: 'kT3xToken' } }),
    );
  });

  it('an unknown or absurdly long token is refused', async () => {
    const { gateway, requestsRepo } = setup(null);
    await expect(gateway.authenticateGuest('nope')).rejects.toThrow(
      'Tracking link not found',
    );
    await expect(gateway.authenticateGuest('x'.repeat(65))).rejects.toThrow(
      'Tracking link not found',
    );
    expect(requestsRepo.findOne).toHaveBeenCalledTimes(1); // not for the long one
  });

  it('works 1 hour after the job ended, not 3 hours after (2-hour rule)', async () => {
    const recent = setup({
      id: 'r1',
      completedAt: new Date(Date.now() - 1 * HOUR),
      cancelledAt: null,
    });
    await expect(recent.gateway.authenticateGuest('t')).resolves.toBe('r1');

    const old = setup({
      id: 'r1',
      completedAt: null,
      cancelledAt: new Date(Date.now() - 3 * HOUR),
    });
    await expect(old.gateway.authenticateGuest('t')).rejects.toThrow(
      'This tracking link has expired',
    );
  });

  it('on connect, a guest joins ONLY its track room', async () => {
    const { gateway } = setup(null);
    const socket = fakeSocket({ guestRequestId: 'r1' });
    await gateway.handleConnection(socket as never);
    expect(socket.join).toHaveBeenCalledWith('track:r1');
    expect(socket.emit).toHaveBeenCalledWith('connected', { guest: true });
  });

  it('a guest cannot join a request room (request:join)', async () => {
    const { gateway } = setup(null);
    const socket = fakeSocket({ guestRequestId: 'r1' });
    await expect(
      gateway.joinRequest(socket as never, {
        requestId: '5f0e4d7a-3c1b-4e2a-9b8c-1d2e3f4a5b6c',
      }),
    ).rejects.toThrow(WsException);
    expect(socket.join).not.toHaveBeenCalled();
  });
});
