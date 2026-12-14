// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { SetMetadata } from '@nestjs/common';

// JwtAuthGuard is global, so EVERY route needs a token by default ("secure by default").
// @Public() attaches the metadata isPublic = true to a route or controller;
// the guard reads it with Reflector and lets the request through without a token.
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
