import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env, now } from '../config/env';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User';

export interface AuthPayload {
  id: string;
  email: string;
  version?: number;
  onboarding?: boolean;
}

declare global {
  // Express request augmentation requires its existing namespace.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export const auth = async (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    const err: any = new Error('Authentication required');
    err.status = 401;
    throw err;
  }

  const token = header.split(' ')[1];
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as AuthPayload;
    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.createQueryBuilder('user').addSelect(['user.authVersion', 'user.temporaryPasswordExpiresAt']).where('user.id = :id', { id: payload.id }).getOne();
    if (!user || (payload.version ?? 0) !== user.authVersion) {
      const err: any = new Error('User not found');
      err.status = 401;
      throw err;
    }
    if (user.mustChangePassword && (!user.temporaryPasswordExpiresAt || user.temporaryPasswordExpiresAt <= now())) throw Object.assign(new Error('Temporary password expired'), { status: 401 });
    if (user.mustChangePassword && !['/api/auth/me', '/api/auth/complete-password'].includes(req.originalUrl.split('?')[0])) throw Object.assign(new Error('Change your temporary password before continuing'), { status: 403 });
    req.user = user;
    next();
  } catch (error: any) {
    if (error.status === 401 || error.status === 403) throw error;
    const err: any = new Error('Invalid token');
    err.status = 401;
    throw err;
  }
};

export const optionalAuth = async (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next();
  }

  const token = header.split(' ')[1];
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as AuthPayload;
    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.createQueryBuilder('user').addSelect(['user.authVersion', 'user.temporaryPasswordExpiresAt']).where('user.id = :id', { id: payload.id }).getOne();
    if (user && (payload.version ?? 0) === user.authVersion && !user.mustChangePassword) {
      req.user = user;
    }
  } catch {
    // ignore invalid tokens for optional auth
  }
  next();
};
