// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import type { Request } from 'express';
import { Role } from '../../common/enums';

// What we put INSIDE a JWT. "sub" (subject) is the standard claim for the user id.
// Never put secrets here: anyone can decode a JWT (it is signed, not encrypted).
export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

// The logged-in user that JwtAuthGuard attaches to request.user
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

// An Express request after JwtAuthGuard has run
export interface AuthRequest extends Request {
  user?: AuthUser;
}
