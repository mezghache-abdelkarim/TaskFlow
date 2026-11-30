import { hydrateAuthors } from './history';
import { activeUser } from './identity';
import { BoardMember } from '../entities/BoardMember';
import { ActivityLog } from '../entities/ActivityLog';
import { exactOrder, lockBoard, fail } from './ordering';
import { AppDataSource } from '../config/database';
import { Card } from '../entities/Card';
import { BoardColumn } from '../entities/BoardColumn';
import { User } from '../entities/User';
import { Label } from '../entities/Label';
import { ActivityService } from './ActivityService';

const cardRepo = () => AppDataSource.getRepository(Card);
const columnRepo = () => AppDataSource.getRepository(BoardColumn);

export class CardService {
  static async createCard(columnId: string, title: string, userId: string) {
    const parent = await columnRepo().findOneByOrFail({ id: columnId });
    return AppDataSource.transaction(async manager => {
      await lockBoard(manager, parent.boardId);
      await activeUser(userId, manager);
      const repo = manager.getRepository(Card);
      const cards = await repo.find({ where: { columnId }, order: { position: 'ASC', id: 'ASC' } });
      const card = await repo.save(repo.create({ columnId, title, position: cards.length, createdById: userId }));
      await manager.getRepository(ActivityLog).save({ boardId: parent.boardId, cardId: card.id, userId, action: 'card.created', details: { title, columnName: parent.name } });
      return card;
    });
  }

  static async getCard(cardId: string) {
    const card = await cardRepo().findOne({
      where: { id: cardId },
      relations: [
        'assignees',
        'labels',
        'comments',
        'comments.user',
        'checklists',
        'checklists.items',
        'createdBy',
        'column',
      ],
    });
    if (!card) {
      const err: any = new Error('Card not found');
      err.status = 404;
      throw err;
    }

    await hydrateAuthors(card.comments, 'userId', 'user');
    await hydrateAuthors([card], 'createdById', 'createdBy');

    // Sort comments by createdAt desc, checklists and items by position
    card.comments.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    card.checklists.sort((a, b) => a.position - b.position);
    for (const cl of card.checklists) {
      cl.items.sort((a, b) => a.position - b.position);
    }

    // Fetch activity separately
    const activities = await ActivityService.getCardActivity(cardId);

    return { ...card, activities };
  }

  static async updateCard(
    cardId: string,
    data: {
      title?: string;
      description?: string | null;
      dueDate?: string | null;
      priority?: string;
    },
    userId: string,
  ) {
    const boardId = await this.getCardBoardId(cardId);
    return AppDataSource.transaction(async manager => {
      await lockBoard(manager, boardId);
      await activeUser(userId, manager);
      if (!await manager.getRepository(BoardMember).createQueryBuilder('m').where('m.boardId=:boardId AND m.userId=:actor AND m.role IN (:...roles)', { boardId, actor: userId, roles: ['owner','admin','member'] }).getOne()) fail('Project editing permission required', 403);
      const card = await manager.getRepository(Card).findOne({
        where: { id: cardId },
        relations: ['column'],
      });
      if (!card) {
        const err: any = new Error('Card not found');
        err.status = 404;
        throw err;
      }

      const changes: Record<string, unknown> = {};
      if (data.title !== undefined && data.title !== card.title) {
        changes.title = { from: card.title, to: data.title };
      }
      if (data.priority !== undefined && data.priority !== card.priority) {
        changes.priority = { from: card.priority, to: data.priority };
      }

      if (data.description !== undefined && data.description !== card.description) changes.description = { changed: true };
      if (data.dueDate !== undefined) {
        changes.dueDate = { from: card.dueDate, to: data.dueDate };
        (card as any).dueDate = data.dueDate ? new Date(data.dueDate) : null;
      }
      if (data.title !== undefined) card.title = data.title;
      if (data.description !== undefined) card.description = data.description;
      if (data.priority !== undefined) card.priority = data.priority as any;

      await manager.getRepository(Card).save(card);

      if (Object.keys(changes).length > 0) {
        await ActivityService.log(card.column.boardId, userId, 'card.updated', cardId, changes, manager);
      }

      return card;
    });
  }

  static async deleteCard(cardId: string) {
    const boardId = await this.getCardBoardId(cardId);
    await AppDataSource.transaction(async manager => {
      await lockBoard(manager, boardId);
      const repo = manager.getRepository(Card);
      const card = await repo.findOneByOrFail({ id: cardId });
      await repo.remove(card);
      const remaining = await repo.find({ where: { columnId: card.columnId }, order: { position: 'ASC', id: 'ASC' } });
      for (const [position, item] of remaining.entries()) await repo.update(item.id, { position });
    });
  }

  static async moveCard(
    cardId: string,
    targetColumnId: string,
    position: number,
    userId: string,
  ) {
    const boardId = await this.getCardBoardId(cardId);
    return AppDataSource.transaction(async manager => {
      await lockBoard(manager, boardId);
      await activeUser(userId, manager);
      if (!await manager.getRepository(BoardMember).createQueryBuilder('m').where('m.boardId=:boardId AND m.userId=:actor AND m.role IN (:...roles)', { boardId, actor: userId, roles: ['owner','admin','member'] }).getOne()) fail('Project editing permission required', 403);
      const repo = manager.getRepository(Card);
      const card = await repo.findOneOrFail({ where: { id: cardId }, relations: ['column'] });
      const target = await manager.getRepository(BoardColumn).findOneBy({ id: targetColumnId, boardId });
      if (!target) fail('Target column must belong to the same board');
      const oldColumnId = card.columnId;
      const sourceName = card.column.name;
      const destination = (await repo.find({ where: { columnId: targetColumnId }, order: { position: 'ASC', id: 'ASC' } })).filter(c => c.id !== cardId);
      if (position > destination.length) fail('Position is outside the target column');
      card.columnId = targetColumnId;
      destination.splice(position, 0, card);
      for (const [index, item] of destination.entries()) await repo.update(item.id, { columnId: targetColumnId, position: index });
      if (oldColumnId !== targetColumnId) {
        const source = await repo.find({ where: { columnId: oldColumnId }, order: { position: 'ASC', id: 'ASC' } });
        for (const [index, item] of source.entries()) await repo.update(item.id, { position: index });
      }
      await manager.getRepository(ActivityLog).save({ boardId, userId, cardId, action: 'card.moved', details: { from: sourceName, to: target.name } });
      return repo.findOneByOrFail({ id: cardId });
    });
  }

  static async reorderCards(columnId: string, cardIds: string[]) {
    const column = await columnRepo().findOneByOrFail({ id: columnId });
    await AppDataSource.transaction(async manager => {
      await lockBoard(manager, column.boardId);
      const repo = manager.getRepository(Card);
      const cards = await repo.findBy({ columnId });
      exactOrder(cards.map(c => c.id), cardIds);
      for (const [position, id] of cardIds.entries()) await repo.update({ id, columnId }, { position });
    });
  }

  static async addAssignee(cardId: string, userId: string, actorId: string) {
    const boardId = await this.getCardBoardId(cardId);
    return AppDataSource.transaction(async manager => {
      await lockBoard(manager, boardId);
      await activeUser(actorId, manager);
      if (!await manager.getRepository(BoardMember).createQueryBuilder('m').where('m.boardId=:boardId AND m.userId=:actor AND m.role IN (:...roles)', { boardId, actor: actorId, roles: ['owner','admin','member'] }).getOne()) fail('Project editing permission required', 403);
      const card = await manager.getRepository(Card).findOne({
        where: { id: cardId },
        relations: ['assignees', 'column'],
      });
      if (!card) {
        const err: any = new Error('Card not found');
        err.status = 404;
        throw err;
      }

      const user = await manager.getRepository(User).findOne({ where: { id: userId } });
      if (!user) {
        const err: any = new Error('User not found');
        err.status = 404;
        throw err;
      }

      if (!await manager.getRepository(BoardMember).existsBy({ boardId: card.column.boardId, userId })) fail('Assignee must be a board member');

      const alreadyAssigned = card.assignees.some((a) => a.id === userId);
      if (alreadyAssigned) {
        const err: any = new Error('User already assigned');
        err.status = 409;
        throw err;
      }

      card.assignees.push(user);
      await manager.getRepository(Card).save(card);

      await ActivityService.log(card.column.boardId, actorId, 'card.assignee.added', cardId, {
        assigneeName: user.name,
      }, manager);

      return card;
    });
  }

  static async removeAssignee(cardId: string, userId: string, actorId: string) {
    const boardId = await this.getCardBoardId(cardId);
    return AppDataSource.transaction(async manager => {
      await lockBoard(manager, boardId);
      await activeUser(actorId, manager);
      if (!await manager.getRepository(BoardMember).createQueryBuilder('m').where('m.boardId=:boardId AND m.userId=:actor AND m.role IN (:...roles)', { boardId, actor: actorId, roles: ['owner','admin','member'] }).getOne()) fail('Project editing permission required', 403);
      const card = await manager.getRepository(Card).findOne({
        where: { id: cardId },
        relations: ['assignees', 'column'],
      });
      if (!card) {
        const err: any = new Error('Card not found');
        err.status = 404;
        throw err;
      }

      const user = await manager.getRepository(User).findOne({ where: { id: userId } });
      if (!user) {
        const err: any = new Error('User not found');
        err.status = 404;
        throw err;
      }

      card.assignees = card.assignees.filter((a) => a.id !== userId);
      await manager.getRepository(Card).save(card);

      await ActivityService.log(card.column.boardId, actorId, 'card.assignee.removed', cardId, {
        assigneeName: user.name,
      }, manager);

      return card;
    });
  }

  static async addLabel(cardId: string, labelId: string) {
    const boardId = await this.getCardBoardId(cardId);
    return AppDataSource.transaction(async manager => {
      await lockBoard(manager, boardId);
      const card = await manager.getRepository(Card).findOne({
        where: { id: cardId },
        relations: ['labels', 'column'],
      });
      if (!card) {
        const err: any = new Error('Card not found');
        err.status = 404;
        throw err;
      }

      const label = await manager.getRepository(Label).findOne({ where: { id: labelId } });
      if (!label) {
        const err: any = new Error('Label not found');
        err.status = 404;
        throw err;
      }

      if (label.boardId !== card.column.boardId) fail('Label must belong to the same board');

      const alreadyHas = card.labels.some((l) => l.id === labelId);
      if (!alreadyHas) {
        card.labels.push(label);
        await manager.getRepository(Card).save(card);
      }

      return card;
    });
  }

  static async removeLabel(cardId: string, labelId: string) {
    const boardId = await this.getCardBoardId(cardId);
    return AppDataSource.transaction(async manager => {
      await lockBoard(manager, boardId);
      const card = await manager.getRepository(Card).findOne({
        where: { id: cardId },
        relations: ['labels', 'column'],
      });
      if (!card) {
        const err: any = new Error('Card not found');
        err.status = 404;
        throw err;
      }

      if (!await manager.getRepository(Label).existsBy({ id: labelId, boardId })) fail('Label must belong to the same board');
      card.labels = card.labels.filter((l) => l.id !== labelId);
      await manager.getRepository(Card).save(card);

      return card;
    });
  }

  static async getCardBoardId(cardId: string): Promise<string> {
    const card = await cardRepo().findOne({
      where: { id: cardId },
      relations: ['column'],
    });
    if (!card) {
      const err: any = new Error('Card not found');
      err.status = 404;
      throw err;
    }
    return card.column.boardId;
  }
}
