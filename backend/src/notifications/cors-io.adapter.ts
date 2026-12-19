// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions } from 'socket.io';

// Day 13: the Socket.io server allows the SAME websites as the REST API
// (CORS_ORIGINS in .env).
//
// Why an adapter and not @WebSocketGateway({ cors: ... })? A decorator's
// arguments are read when the file is first imported, which is BEFORE
// ConfigModule has read .env, so it cannot use a setting. An adapter is
// created in configureApp(), after the configuration is loaded, and Nest
// asks the adapter to create every Socket.io server. Overriding ONE method
// of Nest's own IoAdapter is enough (inheritance + method override).
export class CorsIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly origins: string[],
  ) {
    super(app);
  }

  override createIOServer(
    port: number | undefined,
    options?: ServerOptions,
  ): Server {
    return super.createIOServer(port, {
      ...options,
      // credentials: the browser may send cookies / auth with the handshake
      cors: { origin: this.origins, credentials: true },
    } as ServerOptions);
  }
}
