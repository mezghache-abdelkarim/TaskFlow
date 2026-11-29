import { hydrateAuthors } from './history';
import { EntityManager } from 'typeorm';
import { AppDataSource } from '../config/database';
import { ActivityLog } from '../entities/ActivityLog';

const activityRepo = () => AppDataSource.getRepository(ActivityLog);

export class ActivityService {
  static async log(
    boardId: string,
    userId: string,
    action: string,
    cardId?: string | null,
    details?: Record<string, unknown> | null,
    manager: EntityManager = AppDataSource.manager,
  ) {
    const entry = manager.getRepository(ActivityLog).create({
      boardId,
      userId,
      action,
      cardId: cardId || null,
      details: details || null,
    });
    await manager.getRepository(ActivityLog).save(entry);
    return entry;
  }

  static async getBoardActivity(boardId: string, limit = 50) {
    const rows = await activityRepo().find({
      where: { boardId },
      relations: ['user'],
      order: { createdAt: 'DESC' },
      take: limit,
    });
    await hydrateAuthors(rows, 'userId', 'user');
    return rows;
  }

  static async getCardActivity(cardId: string, limit = 30) {
    const rows = await activityRepo().find({
      where: { cardId },
      relations: ['user'],
      order: { createdAt: 'DESC' },
      take: limit,
    });
    await hydrateAuthors(rows, 'userId', 'user');
    return rows;
  }
}
