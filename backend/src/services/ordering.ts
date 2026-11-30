import { EntityManager } from 'typeorm';
import { Board } from '../entities/Board';
export function fail(message: string, status = 400): never {
  throw Object.assign(new Error(message), { status });
}
// One transaction gate coordinates account lifecycle with the existing board writers.
// This small application favors predictable transfers over concurrent board writes.
export async function lifecycleLock(manager: EntityManager) {
  await manager.query('SELECT pg_advisory_xact_lock(731943)');
}
export async function lockBoard(manager: EntityManager, boardId: string) {
  await lifecycleLock(manager);
  const board = await manager.getRepository(Board).findOne({ where: { id: boardId }, lock: { mode: 'pessimistic_write' } });
  if (!board) fail('Board not found', 404);
}
export function exactOrder(actual: string[], requested: string[]) {
  if (actual.length !== requested.length || new Set(requested).size !== requested.length || requested.some(id => !actual.includes(id))) {
    fail('Order must contain every child exactly once');
  }
}
