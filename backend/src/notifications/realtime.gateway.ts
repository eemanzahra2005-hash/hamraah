// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { isUUID } from 'class-validator';
import type { DefaultEventsMap, Server, Socket } from 'socket.io';
import { In, Repository } from 'typeorm';
import type {
  AuthUser,
  JwtPayload,
} from '../auth/interfaces/auth-user.interface';
import { Role } from '../common/enums';
import { Partner } from '../partners/entities/partner.entity';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import {
  ACTIVE_STATUSES,
  JOB_STATUSES,
} from '../requests/request-state-machine';
import { shareLinkExpiresAt } from '../requests/request-utils';
import { viewerOf, ViewerIds } from '../requests/request-view';
import { UsersService } from '../users/users.service';
import {
  ADMINS_ROOM,
  requestRoom,
  trackRoom,
  userRoom,
  WS_EVENTS,
  WS_MESSAGES,
} from './realtime.constants';

// The logged-in user is kept on the socket (socket.data) after the check.
// Day 9: OR, for a share-trip guest, the one request it may follow.
interface SocketData {
  user?: AuthUser;
  guestRequestId?: string;
}

// Share tokens are 32 characters (request-utils.ts); the column allows 64
const MAX_SHARE_TOKEN_LENGTH = 64;
type AppSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  SocketData
>;

// Day 5: live updates with Socket.io (@nestjs/websockets).
// The gateway shares the HTTP port (4000), so the frontend connects with
//   io('http://localhost:4000', { auth: { token: accessToken } })
//
// 1. JWT check ON CONNECT (socket.io middleware in afterInit): a socket
//    without a valid access token is refused before it is connected, so
//    nobody can listen anonymously.
// 2. Rooms: every socket joins user:<id> (private messages) and the rooms
//    of its active requests, request:<id>. Others (an admin, a partner)
//    send "request:join" and are let in only if they may see the request,
//    with the same rule as GET /api/requests/:id (viewerOf).
// 3. Services call emit() AFTER their database transaction has committed,
//    so a client never hears about a change that was rolled back.
// If the socket cannot connect, the frontend can poll GET /notifications/me
// and GET /requests/:id instead: everything is also in the database.
// 4. Day 9 GUESTS: the public share-trip page has no login. It connects
//    with io(url, { auth: { shareToken } }) instead of a JWT. A valid,
//    unexpired share token lets the socket into ONE room, track:<id>,
//    which only receives the provider's position, the ETA and the status.
//    A guest cannot join any other room (request:join refuses it).
// Day 13: CORS (which websites may connect) is set by CorsIoAdapter from
// CORS_ORIGINS in .env, the same list as the REST API (app.setup.ts).
@WebSocketGateway()
export class RealtimeGateway
  implements OnGatewayInit<Server>, OnGatewayConnection<AppSocket>
{
  private readonly logger = new Logger(RealtimeGateway.name);

  // The socket.io Server, injected by Nest once the gateway is started
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly usersService: UsersService,
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    @InjectRepository(ProviderProfile)
    private readonly providersRepo: Repository<ProviderProfile>,
    @InjectRepository(Partner)
    private readonly partnersRepo: Repository<Partner>,
  ) {}

  // ---------- 1. Authentication on connect ----------

  // server.use() = socket.io middleware: runs once for every new connection
  // BEFORE it is accepted. next(error) refuses it; the browser receives a
  // "connect_error" with the message.
  afterInit(server: Server) {
    server.use((socket, next) => {
      this.check(socket as AppSocket).then(
        () => next(),
        (error: Error) => next(error),
      );
    });
  }

  // Day 9: a JWT makes the socket a logged-in user (as before). Without a
  // JWT, a share token makes it a guest of one shared trip.
  private async check(socket: AppSocket): Promise<void> {
    const shareToken = this.shareTokenFrom(socket);
    if (!this.tokenFrom(socket) && shareToken) {
      socket.data.guestRequestId = await this.authenticateGuest(shareToken);
      return;
    }
    await this.authenticate(socket);
  }

  // Day 9: the same rules as GET /api/track/:shareToken: the link must
  // exist and must not have expired (2 hours after the job ended).
  // Returns the id of the request the guest may follow.
  async authenticateGuest(shareToken: string): Promise<string> {
    if (shareToken.length > MAX_SHARE_TOKEN_LENGTH) {
      throw new Error('Tracking link not found');
    }
    // shareToken is a select: false column, but WHERE can still use it
    const request = await this.requestsRepo.findOne({
      where: { shareToken },
      select: { id: true, completedAt: true, cancelledAt: true },
    });
    if (!request) {
      throw new Error('Tracking link not found');
    }
    const expiresAt = shareLinkExpiresAt(request);
    if (expiresAt && expiresAt.getTime() <= Date.now()) {
      throw new Error('This tracking link has expired');
    }
    return request.id;
  }

  private shareTokenFrom(socket: AppSocket): string | undefined {
    const auth = socket.handshake.auth as { shareToken?: unknown } | undefined;
    return typeof auth?.shareToken === 'string' && auth.shareToken
      ? auth.shareToken
      : undefined;
  }

  // The same checks as JwtAuthGuard: valid signature and expiry with the
  // ACCESS secret, the account still exists and is active
  async authenticate(socket: AppSocket): Promise<AuthUser> {
    const token = this.tokenFrom(socket);
    if (!token) {
      throw new Error('Please log in: send the access token as auth.token');
    }
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
    } catch {
      throw new Error('Access token is invalid or expired');
    }
    const user = await this.usersService.findById(payload.sub);
    if (!user || !user.isActive) {
      throw new Error('This account no longer exists or is deactivated');
    }
    const authUser: AuthUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    socket.data.user = authUser;
    return authUser;
  }

  // The token can come as io(url, { auth: { token } }) (browsers), or as an
  // "Authorization: Bearer ..." header (Postman, Node clients)
  private tokenFrom(socket: AppSocket): string | undefined {
    const auth = socket.handshake.auth as { token?: unknown } | undefined;
    if (typeof auth?.token === 'string' && auth.token) {
      return auth.token.replace(/^Bearer\s+/i, '');
    }
    const [type, token] =
      socket.handshake.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' && token ? token : undefined;
  }

  // ---------- 2. Rooms ----------

  // Runs after the middleware accepted the socket
  async handleConnection(socket: AppSocket) {
    // Day 9: a guest only ever gets its one track room
    const { guestRequestId } = socket.data;
    if (guestRequestId) {
      await socket.join(trackRoom(guestRequestId));
      socket.emit(WS_EVENTS.CONNECTED, { guest: true });
      return;
    }
    const user = socket.data.user;
    if (!user) {
      socket.disconnect(true);
      return;
    }
    try {
      const rooms = [
        userRoom(user.id),
        // Day 6: admins also join "admins", where SOS alerts are sent
        ...(user.role === Role.ADMIN ? [ADMINS_ROOM] : []),
        ...(await this.activeRequestIds(user)).map(requestRoom),
      ];
      await socket.join(rooms);
      socket.emit(WS_EVENTS.CONNECTED, { userId: user.id, rooms });
    } catch (error) {
      this.logger.error(`Could not set up rooms: ${(error as Error).message}`);
    }
  }

  // "Follow this request live" (e.g. an admin opening a request).
  // The value returned is sent back as the acknowledgement:
  //   socket.emitWithAck('request:join', { requestId })
  @SubscribeMessage(WS_MESSAGES.JOIN_REQUEST)
  async joinRequest(
    @ConnectedSocket() socket: AppSocket,
    @MessageBody() body: { requestId?: unknown } | undefined,
  ) {
    const requestId = this.requestIdFrom(body);
    const user = socket.data.user;
    if (!user) {
      // Day 9: a share-link guest has no account to check against
      throw new WsException('Log in to follow a request');
    }
    const request = await this.requestsRepo.findOne({
      where: { id: requestId },
      select: { id: true, customerId: true, providerId: true, partnerId: true },
    });
    if (!request) throw new WsException('Request not found');
    if (!viewerOf(request, user, await this.viewerIds(user))) {
      throw new WsException('You cannot follow this request');
    }
    await socket.join(requestRoom(requestId));
    return { joined: requestRoom(requestId) };
  }

  @SubscribeMessage(WS_MESSAGES.LEAVE_REQUEST)
  async leaveRequest(
    @ConnectedSocket() socket: AppSocket,
    @MessageBody() body: { requestId?: unknown } | undefined,
  ) {
    const requestId = this.requestIdFrom(body);
    await socket.leave(requestRoom(requestId));
    return { left: requestRoom(requestId) };
  }

  // ---------- 3. Sending ----------

  // One event to several rooms. socket.io sends it only ONCE to a socket
  // that is in more than one of these rooms.
  emit(rooms: string[], event: string, payload: unknown): void {
    if (!this.server || rooms.length === 0) return; // not started (unit tests)
    this.server.to(rooms).emit(event, payload);
  }

  // ---------- Helpers ----------

  private requestIdFrom(body: { requestId?: unknown } | undefined): string {
    const requestId = body?.requestId;
    if (typeof requestId !== 'string' || !isUUID(requestId)) {
      throw new WsException('requestId must be a UUID');
    }
    return requestId;
  }

  // Requests the user takes part in right now: the customer's open request,
  // or the provider's current job
  private async activeRequestIds(user: AuthUser): Promise<string[]> {
    if (user.role === Role.CUSTOMER) {
      const rows = await this.requestsRepo.find({
        where: { customerId: user.id, status: In([...ACTIVE_STATUSES]) },
        select: { id: true },
      });
      return rows.map((row) => row.id);
    }
    if (user.role === Role.PROVIDER) {
      const { providerId } = await this.viewerIds(user);
      if (!providerId) return [];
      const rows = await this.requestsRepo.find({
        where: { providerId, status: In([...JOB_STATUSES]) },
        select: { id: true },
      });
      return rows.map((row) => row.id);
    }
    return [];
  }

  // My provider profile / my business, for the viewerOf() rule
  private async viewerIds(user: AuthUser): Promise<ViewerIds> {
    if (user.role === Role.PROVIDER) {
      const provider = await this.providersRepo.findOne({
        where: { user: { id: user.id } },
        select: { id: true },
      });
      return { providerId: provider?.id ?? null };
    }
    if (user.role === Role.PARTNER) {
      const partner = await this.partnersRepo.findOne({
        where: { owner: { id: user.id } },
        select: { id: true },
      });
      return { partnerId: partner?.id ?? null };
    }
    return {};
  }
}
