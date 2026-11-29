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
    return activityRepo().find({
      where: { boardId },
      relations: ['user'],
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  static async getCardActivity(cardId: string, limit = 30) {
    return activityRepo().find({
      where: { cardId },
      relations: ['user'],
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }
}
