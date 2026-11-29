import { In } from 'typeorm';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User';
// History must resolve soft-deleted authors without exposing authentication fields.
export async function hydrateAuthors<T extends object>(rows: T[], idField: string, relation: string): Promise<void> {
  const objects = rows as Record<string, unknown>[];
  const ids = [...new Set(objects.map(row => row[idField]).filter((id): id is string => typeof id === 'string'))];
  if (!ids.length) return;
  const users = await AppDataSource.getRepository(User).find({ where: { id: In(ids) }, withDeleted: true, select: ['id','name','email','avatarColor','createdAt','deletedAt'] });
  const byId = new Map(users.map(u => [u.id,u]));
  for (const row of objects) row[relation] = byId.get(row[idField] as string) || null;
}
