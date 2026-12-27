import { Request } from 'express';

export interface AuthUserPayload {
  sub: string;
  email: string;
  role: string;
}

export interface AuthRequest extends Request {
  user: AuthUserPayload;
}
