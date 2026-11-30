import { hydrateAuthors } from './history';
import { PeopleService, TransferRequest } from './PeopleService';
import { activeUser } from './identity';
import { lifecycleLock } from './ordering';
import { AppDataSource } from '../config/database';
import { Board } from '../entities/Board';
import { BoardMember, BoardRole } from '../entities/BoardMember';
import { BoardColumn } from '../entities/BoardColumn';
import { Label } from '../entities/Label';
import { Card } from '../entities/Card';
import { lockBoard } from './ordering';
import { User } from '../entities/User';

const boardRepo = () => AppDataSource.getRepository(Board);
const memberRepo = () => AppDataSource.getRepository(BoardMember);

const DEFAULT_COLUMNS = [
  { statusCategory: 'todo' as const, name: 'To Do', position: 0, color: '#6B7280' },
  { statusCategory: 'active' as const, name: 'In Progress', position: 1, color: '#3B82F6' },
  { statusCategory: 'active' as const, name: 'Review', position: 2, color: '#F59E0B' },
  { statusCategory: 'done' as const, name: 'Done', position: 3, color: '#10B981' },
];

const DEFAULT_LABELS = [
  { name: 'Bug', color: '#EF4444' },
  { name: 'Feature', color: '#3B82F6' },
  { name: 'Enhancement', color: '#10B981' },
  { name: 'Documentation', color: '#8B5CF6' },
  { name: 'Urgent', color: '#F97316' },
  { name: 'Question', color: '#EAB308' },
];

export class BoardService {
  static async createBoard(name: string, description: string | null, userId: string) {
    const id = await AppDataSource.transaction(async manager => {
      await lifecycleLock(manager);
      await activeUser(userId, manager);
      const board = await manager.getRepository(Board).save({ name, description, ownerId: userId });
      await manager.getRepository(BoardMember).save({ boardId: board.id, userId, role: 'owner' });
      await manager.getRepository(BoardColumn).save(DEFAULT_COLUMNS.map(col => ({ ...col, boardId: board.id })));
      await manager.getRepository(Label).save(DEFAULT_LABELS.map(label => ({ ...label, boardId: board.id })));
      return board.id;
    });
    return this.getBoard(id);
  }

  static async getUserBoards(userId: string) {
    const boards = await boardRepo().createQueryBuilder('board')
      .innerJoin('board.members', 'membership', 'membership.userId = :userId', { userId })
      .leftJoinAndSelect('board.members', 'members').orderBy('board.createdAt', 'DESC').getMany();
    const counts = await AppDataSource.getRepository(Card).createQueryBuilder('card')
      .innerJoin('card.column', 'col').innerJoin('col.board', 'board')
      .innerJoin('board.members', 'membership', 'membership.userId = :userId', { userId })
      .select('col.boardId', 'boardId').addSelect('COUNT(card.id)', 'count').groupBy('col.boardId').getRawMany();
    return boards.map(board => ({ ...board, memberCount: board.members.length, cardCount: Number(counts.find(c => c.boardId === board.id)?.count || 0) }));
  }

  static async getBoard(boardId: string) {
    const board = await boardRepo().findOne({
      where: { id: boardId },
      relations: [
        'owner',
        'members',
        'members.user',
        'columns',
        'columns.cards',
        'columns.cards.assignees',
        'columns.cards.labels',
        'columns.cards.createdBy',
        'labels',
      ],
    });

    if (!board) {
      const err: any = new Error('Board not found');
      err.status = 404;
      throw err;
    }

    const metadata = await AppDataSource.query(`
      SELECT c.id, (SELECT COUNT(*)::int FROM comments m WHERE m."cardId" = c.id) AS "commentCount",
        (SELECT COUNT(*)::int FROM checklist_items i JOIN checklists l ON l.id = i."checklistId" WHERE l."cardId" = c.id) AS total,
        (SELECT COUNT(*)::int FROM checklist_items i JOIN checklists l ON l.id = i."checklistId" WHERE l."cardId" = c.id AND i."isCompleted") AS completed
      FROM cards c JOIN columns col ON col.id = c."columnId" WHERE col."boardId" = $1`, [boardId]);
    for (const col of board.columns) for (const card of col.cards) {
      const meta = metadata.find((m: { id: string }) => m.id === card.id);
      Object.assign(card, { commentCount: meta?.commentCount || 0, checklistProgress: { total: meta?.total || 0, completed: meta?.completed || 0 } });
    }

    await hydrateAuthors(board.columns.flatMap(c => c.cards), 'createdById', 'createdBy');

    // Sort columns and cards by position
    board.columns.sort((a, b) => a.position - b.position);
    for (const col of board.columns) {
      col.cards.sort((a, b) => a.position - b.position);
    }

    return board;
  }

  static async updateBoard(boardId: string, data: { name?: string; description?: string | null }) {
    const board = await boardRepo().findOne({ where: { id: boardId } });
    if (!board) {
      const err: any = new Error('Board not found');
      err.status = 404;
      throw err;
    }
    Object.assign(board, data);
    await boardRepo().save(board);
    return board;
  }

  static async deleteBoard(boardId: string) {
    const board = await boardRepo().findOne({ where: { id: boardId } });
    if (!board) {
      const err: any = new Error('Board not found');
      err.status = 404;
      throw err;
    }
    await boardRepo().remove(board);
  }

  static async getMemberRole(boardId: string, userId: string): Promise<BoardRole | null> {
    const member = await memberRepo().findOne({
      where: { boardId, userId },
    });
    return member ? member.role : null;
  }

  static async getMembers(boardId: string) {
    return memberRepo().find({
      where: { boardId },
      relations: ['user'],
    });
  }

  static async addMember(boardId: string, email: string, role: BoardRole, actorId: string) {
    return AppDataSource.transaction(async manager => {
      await lifecycleLock(manager); await lockBoard(manager, boardId);
      await activeUser(actorId, manager);
      const actorMember = await manager.getRepository(BoardMember).findOneBy({ boardId, userId: actorId });
      if (!actorMember || !['owner','admin'].includes(actorMember.role)) throw Object.assign(new Error('Project management permission required'), { status: 403 });
      const user = await manager.getRepository(User).findOneBy({ email });
      if (!user) throw Object.assign(new Error('Active user not found'), { status: 404 });
      const repo = manager.getRepository(BoardMember);
      const existing = await repo.findOne({ where: { boardId, userId: user.id }, withDeleted: true });
      if (existing && !existing.deletedAt) throw Object.assign(new Error('User is already a member'), { status: 409 });
      const member = existing || repo.create({ boardId, userId: user.id });
      member.role = role; member.deletedAt = null;
      await repo.save(member);
      return repo.findOne({ where: { id: member.id }, relations: ['user'] });
    });
  }

  static async updateMemberRole(boardId: string, userId: string, role: BoardRole, actorId: string) {
    return AppDataSource.transaction(async manager => {
      await lifecycleLock(manager); await lockBoard(manager, boardId);
      await activeUser(actorId, manager);
      const actorMember = await manager.getRepository(BoardMember).findOneBy({ boardId, userId: actorId });
      if (!actorMember || !['owner'].includes(actorMember.role)) throw Object.assign(new Error('Project management permission required'), { status: 403 });
    const member = await manager.getRepository(BoardMember).findOne({ where: { boardId, userId } });
    if (!member) {
      const err: any = new Error('Member not found');
      err.status = 404;
      throw err;
    }
    if (member.role === 'owner') {
      const err: any = new Error('Cannot change owner role');
      err.status = 400;
      throw err;
    }
    member.role = role;
    await manager.getRepository(BoardMember).save(member);
    return manager.getRepository(BoardMember).findOne({
      where: { id: member.id },
      relations: ['user'],
    });
    });
  }

  static async removeMember(boardId: string, userId: string, actorId: string, review: TransferRequest) {
    return PeopleService.transfer(actorId, userId, review, boardId);
  }
}
