import { EntityManager } from 'typeorm';
import { Board } from '../entities/Board';
export function fail(message: string, status = 400): never {
  throw Object.assign(new Error(message), { status });
}
export async function lockBoard(manager: EntityManager, boardId: string) {
  const board = await manager.getRepository(Board).findOne({ where: { id: boardId }, lock: { mode: 'pessimistic_write' } });
  if (!board) fail('Board not found', 404);
}
export function exactOrder(actual: string[], requested: string[]) {
  if (actual.length !== requested.length || new Set(requested).size !== requested.length || requested.some(id => !actual.includes(id))) {
    fail('Order must contain every child exactly once');
  }
}
