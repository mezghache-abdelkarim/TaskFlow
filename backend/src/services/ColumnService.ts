import { AppDataSource } from '../config/database';
import { exactOrder, lockBoard } from './ordering';
import { BoardColumn, StatusCategory } from '../entities/BoardColumn';

const columnRepo = () => AppDataSource.getRepository(BoardColumn);

export class ColumnService {
  static async createColumn(boardId: string, name: string, color?: string | null, statusCategory: StatusCategory = 'todo') {
    return AppDataSource.transaction(async manager => {
      await lockBoard(manager, boardId);
      const repo = manager.getRepository(BoardColumn);
      const columns = await repo.find({ where: { boardId } });
      return repo.save(repo.create({ boardId, name, color: color || null, statusCategory, position: columns.length }));
    });
  }

  static async updateColumn(columnId: string, data: { name?: string; color?: string | null; statusCategory?: StatusCategory }) {
    const column = await columnRepo().findOne({ where: { id: columnId } });
    if (!column) {
      const err: any = new Error('Column not found');
      err.status = 404;
      throw err;
    }
    Object.assign(column, data);
    await columnRepo().save(column);
    return column;
  }

  static async deleteColumn(columnId: string) {
    const column = await this.getColumn(columnId);
    await AppDataSource.transaction(async manager => {
      await lockBoard(manager, column.boardId);
      const repo = manager.getRepository(BoardColumn);
      await repo.delete({ id: columnId, boardId: column.boardId });
      const remaining = await repo.find({ where: { boardId: column.boardId }, order: { position: 'ASC', id: 'ASC' } });
      for (const [position, item] of remaining.entries()) await repo.update(item.id, { position });
    });
  }

  static async reorderColumns(boardId: string, columnIds: string[]) {
    await AppDataSource.transaction(async manager => {
      await lockBoard(manager, boardId);
      const repo = manager.getRepository(BoardColumn);
      const columns = await repo.find({ where: { boardId } });
      exactOrder(columns.map(c => c.id), columnIds);
      for (const [position, id] of columnIds.entries()) await repo.update({ id, boardId }, { position });
    });
  }

  static async getColumn(columnId: string) {
    const column = await columnRepo().findOne({
      where: { id: columnId },
      relations: ['board'],
    });
    if (!column) {
      const err: any = new Error('Column not found');
      err.status = 404;
      throw err;
    }
    return column;
  }
}
