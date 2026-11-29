import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User';
import { env, now } from '../config/env';
import { lifecycleLock, fail } from './ordering';
import { publicUser } from './identity';
import { AccountAudit } from '../entities/AccountAudit';

const repo = () => AppDataSource.getRepository(User);
export class AuthService {
  static async register(name: string, email: string, password: string) {
    if (await repo().findOne({ where: { email }, withDeleted: true })) fail('Email already registered', 409);
    const user = await repo().save(repo().create({ name, email, password: await bcrypt.hash(password, 10), avatarColor: '#4F46E5', accountRole: 'user', authVersion: 0 }));
    return this.session(user);
  }
  static async login(email: string, password: string) {
    const user = await repo().createQueryBuilder('user').addSelect(['user.password', 'user.authVersion', 'user.temporaryPasswordExpiresAt']).where('user.email = :email', { email }).getOne();
    if (!user || !await bcrypt.compare(password, user.password)) fail('Invalid credentials', 401);
    if (user.mustChangePassword && (!user.temporaryPasswordExpiresAt || user.temporaryPasswordExpiresAt <= now())) fail('Temporary password expired. Ask an administrator to reset access.', 401);
    return this.session(user);
  }
  static generateToken(user: User): string {
    return jwt.sign({ id: user.id, email: user.email, version: user.authVersion || 0, onboarding: user.mustChangePassword }, env.JWT_SECRET, { expiresIn: user.mustChangePassword ? '15m' : '7d' });
  }
  static session(user: User) { return { user: publicUser(user), token: this.generateToken(user) }; }
  static async completePassword(userId: string, password: string) {
    return AppDataSource.transaction(async manager => {
      await lifecycleLock(manager);
      const user = await manager.getRepository(User).createQueryBuilder('user').addSelect(['user.authVersion', 'user.temporaryPasswordExpiresAt']).where('user.id = :id', { id: userId }).getOne();
      if (!user || !user.mustChangePassword || !user.temporaryPasswordExpiresAt || user.temporaryPasswordExpiresAt <= now()) fail('Password setup is not available', 403);
      const previous = await manager.getRepository(User).createQueryBuilder('user').addSelect('user.password').where('user.id = :id', { id: userId }).getOneOrFail();
      if (await bcrypt.compare(password, previous.password)) fail('Choose a different password');
      user.password = await bcrypt.hash(password, 10); user.mustChangePassword = false; user.temporaryPasswordExpiresAt = null; user.authVersion++;
      await manager.getRepository(User).save(user);
      await manager.getRepository(AccountAudit).save({ actorId: userId, targetId: userId, action: 'password.completed', details: null });
      return this.session(user);
    });
  }
}
