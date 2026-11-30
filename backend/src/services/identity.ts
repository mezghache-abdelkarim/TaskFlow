import { EntityManager } from 'typeorm';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User';
import { fail } from './ordering';
export function publicUser(user: User) {
  return { id: user.id, name: user.name, email: user.email, avatarColor: user.avatarColor, accountRole: user.accountRole, deletedAt: user.deletedAt, mustChangePassword: user.mustChangePassword, createdAt: user.createdAt, updatedAt: user.updatedAt };
}
export async function activeUser(id: string, manager: EntityManager = AppDataSource.manager) {
  const user = await manager.getRepository(User).findOneBy({ id });
  if (!user) fail('Active user required', 403);
  return user;
}
export async function globalAdmin(id: string, manager: EntityManager = AppDataSource.manager) {
  const user = await activeUser(id, manager);
  if (user.accountRole !== 'global_admin') fail('Global administrator permission required', 403);
  return user;
}
