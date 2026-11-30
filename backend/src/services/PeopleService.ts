import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { EntityManager } from 'typeorm';
import { AppDataSource } from '../config/database';
import { now } from '../config/env';
import { User } from '../entities/User';
import { BoardMember, BoardRole } from '../entities/BoardMember';
import { AccountAudit } from '../entities/AccountAudit';
import { ActivityLog } from '../entities/ActivityLog';
import { activeUser, globalAdmin, publicUser } from './identity';
import { exactOrder, fail, lifecycleLock, lockBoard } from './ordering';

export interface PeopleFilters {
  projectId?: string; status?: 'active' | 'inactive' | 'all'; search?: string;
  page?: number; taskStatus?: 'todo' | 'active' | 'done'; priority?: string;
  dueFrom?: string; dueTo?: string; tasksPage?: number;
}
export interface TransferRequest {
  revision: string;
  transfers: { cardId: string; userId: string }[];
  ownerships: { boardId: string; userId: string }[];
}
const pageSize = 20;
export class PeopleService {
  static async audit(m: EntityManager, actorId: string, targetId: string, action: string, details: Record<string, unknown> = {}) {
    await m.getRepository(AccountAudit).save({ actorId, targetId, action, details });
  }
  static async lockUsers(m: EntityManager, ids: string[]) {
    for (const id of [...new Set(ids)].sort()) await m.getRepository(User).createQueryBuilder('u').withDeleted().where('u.id=:id', { id }).setLock('pessimistic_write').getOne();
  }
  static async projects(actorId: string, m = AppDataSource.manager): Promise<{ id: string; name: string; ownerId: string }[]> {
    const actor = await activeUser(actorId, m);
    return m.query(`SELECT b.id,b.name,b."ownerId" FROM boards b WHERE $2::boolean OR EXISTS
      (SELECT 1 FROM board_members a WHERE a."boardId"=b.id AND a."userId"=$1 AND a."deletedAt" IS NULL AND a.role IN ('owner','admin')) ORDER BY b.name,b.id`, [actorId, actor.accountRole === 'global_admin']);
  }
  static async scope(actorId: string, projectId?: string, m = AppDataSource.manager) {
    const actor = await activeUser(actorId, m), projects = await this.projects(actorId, m);
    if (actor.accountRole !== 'global_admin' && !projects.length) fail('People management permission required', 403);
    if (projectId && !projects.some(p => p.id === projectId)) fail('Project management permission required', 403);
    return { actor, projects, ids: (projectId ? projects.filter(p => p.id === projectId) : projects).map(p => p.id) };
  }
  static async list(actorId: string, filters: PeopleFilters) {
    const { actor, projects, ids } = await this.scope(actorId, filters.projectId);
    const params = [ids, actor.accountRole === 'global_admin' && !filters.projectId, filters.status || 'active', `%${(filters.search || '').replace(/[\\%_]/g, '\\$&')}%`, pageSize, ((filters.page || 1) - 1) * pageSize];
    const condition = `WHERE ($2::boolean OR EXISTS (SELECT 1 FROM board_members h WHERE h."userId"=u.id AND h."boardId"=ANY($1::uuid[])))
      AND ($3='all' OR ($3='active' AND u."deletedAt" IS NULL) OR ($3='inactive' AND u."deletedAt" IS NOT NULL))
      AND (u.name ILIKE $4 OR u.email ILIKE $4)`;
    const [count] = await AppDataSource.query(`SELECT count(*)::int AS total FROM users u ${condition}`, params.slice(0,4));
    const items = await AppDataSource.query(`SELECT u.id,u.name,u.email,u."avatarColor",u."accountRole",u."deletedAt",u."createdAt",
      (SELECT count(*)::int FROM board_members bm WHERE bm."userId"=u.id AND bm."deletedAt" IS NULL AND bm."boardId"=ANY($1::uuid[])) AS "projectCount",
      (SELECT count(*)::int FROM card_assignees ca JOIN cards c ON c.id=ca."cardsId" JOIN columns col ON col.id=c."columnId"
       WHERE ca."usersId"=u.id AND col."boardId"=ANY($1::uuid[]) AND col."statusCategory"<>'done') AS "openTasks"
      FROM users u ${condition} ORDER BY lower(u.name),u.id LIMIT $5 OFFSET $6`, params);
    return { items, total: count.total, page: filters.page || 1, pageSize, projects };
  }
  static async profile(actorId: string, targetId: string, filters: PeopleFilters = {}, m = AppDataSource.manager) {
    const { actor, ids, projects } = await this.scope(actorId, filters.projectId, m);
    const target = await m.getRepository(User).findOne({ where: { id: targetId }, withDeleted: true });
    if (!target) fail('User not found', 404);
    const memberships = await m.query(`SELECT b.id,b.name,b."ownerId",bm.role,bm."createdAt",bm."deletedAt" FROM boards b JOIN board_members bm ON bm."boardId"=b.id WHERE bm."userId"=$1 AND b.id=ANY($2::uuid[]) ORDER BY b.name,b.id`, [targetId, ids]);
    if (actor.accountRole !== 'global_admin' && !memberships.length) {
      // A ticket filter can select an empty managed project without revoking profile access.
      const [access] = await m.query('SELECT EXISTS (SELECT 1 FROM board_members WHERE "userId"=$1 AND "boardId"=ANY($2::uuid[])) AS allowed', [targetId, projects.map(p => p.id)]);
      if (!access.allowed) fail('User is outside your managed projects', 403);
    }
    const taskParams = [targetId, ids, filters.taskStatus || null, filters.priority || null, filters.dueFrom || null, filters.dueTo || null];
    const from = `FROM cards c JOIN columns col ON col.id=c."columnId" JOIN boards b ON b.id=col."boardId" JOIN card_assignees a ON a."cardsId"=c.id
      WHERE a."usersId"=$1 AND b.id=ANY($2::uuid[])`;
    const [summary] = await m.query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE col."statusCategory"='todo')::int AS todo,
      count(*) FILTER (WHERE col."statusCategory"='active')::int AS active, count(*) FILTER (WHERE col."statusCategory"='done')::int AS completed,
      count(*) FILTER (WHERE col."statusCategory"<>'done' AND c."dueDate"::date<$3::date)::int AS overdue ${from}`, [targetId, ids, now().toISOString().slice(0,10)]);
    const filtered = `${from} AND ($3::varchar IS NULL OR col."statusCategory"=$3) AND ($4::varchar IS NULL OR c.priority=$4)
      AND ($5::date IS NULL OR c."dueDate"::date >= $5::date) AND ($6::date IS NULL OR c."dueDate"::date <= $6::date)`;
    const [count] = await m.query(`SELECT count(*)::int AS total ${filtered}`, taskParams);
    const tasks = await m.query(`SELECT c.id,c.title,c.priority,c."dueDate",c."updatedAt",col."statusCategory",b.id AS "boardId",b.name AS "projectName",
      EXISTS (SELECT 1 FROM board_members access WHERE access."boardId"=b.id AND access."userId"=$7 AND access."deletedAt" IS NULL) AS "canOpen"
      ${filtered} ORDER BY c."createdAt" DESC,c.id LIMIT $8 OFFSET $9`, [...taskParams, actorId, pageSize, ((filters.tasksPage || 1)-1)*pageSize]);
    const activity = await m.query(`SELECT a.id,a.action,a.details,a."createdAt",a."boardId",b.name AS "projectName" FROM activity_logs a JOIN boards b ON b.id=a."boardId"
      WHERE a."userId"=$1 AND a."boardId"=ANY($2::uuid[]) ORDER BY a."createdAt" DESC,a.id LIMIT 20`, [targetId, ids]);
    const audit = actor.accountRole === 'global_admin' ? await m.query('SELECT id,action,details,"createdAt","actorId" FROM account_audit WHERE "targetId"=$1 ORDER BY "createdAt" DESC,id LIMIT 20', [targetId]) : [];
    return { user: publicUser(target), projects: memberships, summary, tasks, taskTotal: count.total, tasksPage: filters.tasksPage || 1, pageSize, activity, audit, canEdit: actor.accountRole === 'global_admin' };
  }
  static async enroll(actorId: string, targetId: string, boardId: string, role: Exclude<BoardRole,'owner'>) {
    return AppDataSource.transaction(async m => {
      await lifecycleLock(m); await this.lockUsers(m,[actorId,targetId]);
      await this.scope(actorId,boardId,m); await activeUser(targetId,m); await lockBoard(m,boardId);
      const repo = m.getRepository(BoardMember);
      const existing = await repo.findOne({ where: { boardId,userId:targetId }, withDeleted:true });
      if (existing && !existing.deletedAt) fail('User is already a member',409);
      const member = existing || repo.create({ boardId,userId:targetId });
      member.role = role; member.deletedAt = null;
      await repo.save(member);
      await this.audit(m,actorId,targetId,'membership.added',{ boardId,role });
      await m.getRepository(ActivityLog).save({ boardId,userId:actorId,action:'member.added',details:{ userId:targetId,role } });
      return { id: member.id,boardId,userId:targetId,role };
    });
  }
  static temporary() { return `Tf1!${randomBytes(18).toString('base64url')}`; }
  static async create(actorId: string, data: { name: string; email: string; avatarColor: string; memberships: { boardId: string; role: Exclude<BoardRole,'owner'> }[] }) {
    const temporaryPassword = this.temporary(), password = await bcrypt.hash(temporaryPassword, 10);
    return AppDataSource.transaction(async m => {
      await lifecycleLock(m); await this.lockUsers(m, [actorId]);
      const { actor, projects } = await this.scope(actorId, undefined, m);
      if (actor.accountRole !== 'global_admin' && !data.memberships.length) fail('Choose at least one managed project');
      if (new Set(data.memberships.map(p => p.boardId)).size !== data.memberships.length) fail('Duplicate project');
      if (data.memberships.some(p => !projects.some(b => b.id === p.boardId))) fail('Project management permission required', 403);
      if (await m.getRepository(User).findOne({ where: { email: data.email }, withDeleted: true })) fail('Email already exists. Add the existing account or ask a global administrator to restore it.', 409);
      const expiresAt = new Date(now().getTime()+86400000);
      const user = await m.getRepository(User).save(m.getRepository(User).create({ name: data.name, email: data.email, avatarColor: data.avatarColor, password, mustChangePassword: true, temporaryPasswordExpiresAt: expiresAt, authVersion: 0, accountRole: 'user' }));
      for (const membership of [...data.memberships].sort((a,b) => a.boardId.localeCompare(b.boardId))) {
        await lockBoard(m, membership.boardId);
        await m.getRepository(BoardMember).save({ ...membership, userId: user.id });
        await m.getRepository(ActivityLog).save({ boardId: membership.boardId, userId: actorId, action: 'member.added', details: { userId: user.id, role: membership.role } });
      }
      await this.audit(m, actorId, user.id, 'account.created', { projects: data.memberships.map(p => p.boardId) });
      return { user: publicUser(user), temporaryPassword, expiresAt };
    });
  }
  static async edit(actorId: string, targetId: string, data: { name?: string; email?: string; avatarColor?: string }) {
    return AppDataSource.transaction(async m => {
      await lifecycleLock(m); await this.lockUsers(m, [actorId, targetId]); await globalAdmin(actorId, m);
      const user = await m.getRepository(User).createQueryBuilder('u').withDeleted().addSelect('u.authVersion').where('u.id=:id', { id: targetId }).getOne();
      if (!user) fail('User not found', 404);
      if (data.email && data.email !== user.email) user.authVersion++;
      Object.assign(user, data);
      await m.getRepository(User).save(user);
      await this.audit(m, actorId, targetId, 'account.updated', { fields: Object.keys(data) });
      return publicUser(user);
    });
  }
  static async issueAccess(actorId: string, targetId: string, restore = false) {
    const temporaryPassword = this.temporary(), password = await bcrypt.hash(temporaryPassword, 10);
    return AppDataSource.transaction(async m => {
      await lifecycleLock(m); await this.lockUsers(m, [actorId, targetId]); await globalAdmin(actorId, m);
      const user = await m.getRepository(User).createQueryBuilder('u').withDeleted().addSelect('u.authVersion').where('u.id=:id', { id: targetId }).getOne();
      if (!user) fail('User not found', 404);
      if (!restore && actorId === targetId) fail('Ask another global administrator to reset your access');
      if (restore ? !user.deletedAt : !!user.deletedAt) fail(restore ? 'Account is already active' : 'Restore the inactive account first');
      user.password = password; user.mustChangePassword = true; user.authVersion++; user.deletedAt = null;
      user.temporaryPasswordExpiresAt = new Date(now().getTime()+86400000);
      await m.getRepository(User).save(user);
      await this.audit(m, actorId, targetId, restore ? 'account.restored' : 'password.reset');
      return { user: publicUser(user), temporaryPassword, expiresAt: user.temporaryPasswordExpiresAt };
    });
  }
  static async preview(actorId: string, targetId: string, boardId?: string, m = AppDataSource.manager) {
    const actor = await activeUser(actorId, m);
    if (!boardId) { await globalAdmin(actorId, m); if (actorId === targetId) fail('You cannot deactivate your own account'); }
    else {
      const member = await m.getRepository(BoardMember).findOneBy({ boardId, userId: actorId });
      if (actor.accountRole !== 'global_admin' && (!member || !['owner','admin'].includes(member.role))) fail('Project management permission required', 403);
    }
    const target = await m.getRepository(User).createQueryBuilder('u').addSelect('u.authVersion').where('u.id=:id', { id: targetId }).getOne();
    if (!target) fail('Active user not found', 404);
    const projects = await m.query(`SELECT b.id,b.name,b."ownerId",bm.role FROM boards b LEFT JOIN board_members bm ON bm."boardId"=b.id AND bm."userId"=$1 AND bm."deletedAt" IS NULL
      WHERE ($2::uuid IS NULL OR b.id=$2) AND (bm.id IS NOT NULL OR b."ownerId"=$1 OR EXISTS
        (SELECT 1 FROM columns col JOIN cards c ON c."columnId"=col.id JOIN card_assignees a ON a."cardsId"=c.id WHERE col."boardId"=b.id AND a."usersId"=$1)) ORDER BY b.id`, [targetId, boardId || null]);
    if (boardId && !projects.length) fail('Active project membership not found', 404);
    if (boardId && projects[0].ownerId === targetId && actor.accountRole !== 'global_admin' && actorId !== targetId) fail('Only the owner can transfer ownership and leave', 403);
    const ids = projects.map((p: { id: string }) => p.id);
    const candidates = await m.query(`SELECT bm."boardId",bm."userId",bm.role,u.name,u.email,u."updatedAt" FROM board_members bm JOIN users u ON u.id=bm."userId"
      WHERE bm."boardId"=ANY($1::uuid[]) AND bm."deletedAt" IS NULL AND u."deletedAt" IS NULL AND u.id<>$2 ORDER BY bm."boardId",bm."userId"`, [ids, targetId]);
    const tasks = await m.query(`SELECT c.id,c.title,c."updatedAt",col."boardId",col."statusCategory",
      ARRAY(SELECT a2."usersId" FROM card_assignees a2 WHERE a2."cardsId"=c.id ORDER BY a2."usersId") AS "assigneeIds"
      FROM cards c JOIN columns col ON col.id=c."columnId" JOIN card_assignees a ON a."cardsId"=c.id
      WHERE a."usersId"=$1 AND col."boardId"=ANY($2::uuid[]) ORDER BY col."boardId",c.id`, [targetId, ids]);
    const revision = createHash('sha256').update(JSON.stringify({ actorId, targetId, boardId, version: target.authVersion, updatedAt: target.updatedAt, projects, candidates, tasks })).digest('hex');
    return { revision, user: publicUser(target), projects, candidates, tasks };
  }
  static async transfer(actorId: string, targetId: string, data: TransferRequest, boardId?: string) {
    return AppDataSource.transaction(async m => {
      await lifecycleLock(m);
      await this.lockUsers(m, [actorId,targetId,...data.transfers.map(t => t.userId),...data.ownerships.map(t => t.userId)]);
      const review = await this.preview(actorId,targetId,boardId,m);
      for (const project of review.projects) await lockBoard(m, project.id);
      if (review.revision !== data.revision) fail('Assignments or memberships changed. Refresh and review the transfer again.', 409);
      exactOrder(review.tasks.map((t: { id: string }) => t.id), data.transfers.map(t => t.cardId));
      const owned = review.projects.filter((p: { ownerId: string }) => p.ownerId === targetId);
      exactOrder(owned.map((p: { id: string }) => p.id), data.ownerships.map(t => t.boardId));
      const eligible = (project: string, userId: string) => review.candidates.some((c: { boardId: string; userId: string }) => c.boardId === project && c.userId === userId);
      for (const transfer of data.transfers) {
        const task = review.tasks.find((t: { id: string }) => t.id === transfer.cardId);
        if (!eligible(task.boardId,transfer.userId)) fail('Every replacement must be a different active project member');
      }
      for (const transfer of data.ownerships) if (!eligible(transfer.boardId,transfer.userId)) fail('Choose a different active project member as owner');
      if (!boardId && review.user.accountRole === 'global_admin') {
        const count = await m.getRepository(User).countBy({ accountRole: 'global_admin' });
        if (count <= 1) fail('Cannot deactivate the last active global administrator');
      }
      for (const transfer of data.transfers) {
        const task = review.tasks.find((t: { id: string }) => t.id === transfer.cardId);
        await m.query('INSERT INTO card_assignees ("cardsId","usersId") VALUES ($1,$2) ON CONFLICT DO NOTHING', [transfer.cardId,transfer.userId]);
        await m.query('DELETE FROM card_assignees WHERE "cardsId"=$1 AND "usersId"=$2', [transfer.cardId,targetId]);
        await m.getRepository(ActivityLog).save({ boardId: task.boardId, cardId: task.id, userId: actorId, action: 'card.assignee.transferred', details: { fromUserId: targetId, toUserId: transfer.userId } });
      }
      for (const transfer of data.ownerships) {
        await m.query(`UPDATE board_members SET role='admin' WHERE "boardId"=$1 AND "userId"=$2 AND "deletedAt" IS NULL`, [transfer.boardId,targetId]);
        await m.query(`UPDATE board_members SET role='owner' WHERE "boardId"=$1 AND "userId"=$2 AND "deletedAt" IS NULL`, [transfer.boardId,transfer.userId]);
        await m.query('UPDATE boards SET "ownerId"=$2,"updatedAt"=now() WHERE id=$1', [transfer.boardId,transfer.userId]);
        await m.getRepository(ActivityLog).save({ boardId: transfer.boardId, userId: actorId, action: 'board.ownership.transferred', details: { fromUserId: targetId, toUserId: transfer.userId } });
      }
      await m.query('UPDATE board_members SET "deletedAt"=$3 WHERE "userId"=$1 AND ($2::uuid IS NULL OR "boardId"=$2) AND "deletedAt" IS NULL', [targetId, boardId || null, now()]);
      if (!boardId) await m.query('UPDATE users SET "deletedAt"=$2,"authVersion"="authVersion"+1,"updatedAt"=now() WHERE id=$1', [targetId,now()]);
      for (const p of review.projects) await m.getRepository(ActivityLog).save({ boardId: p.id, userId: actorId, action: 'member.removed', details: { userId: targetId } });
      await this.audit(m,actorId,targetId,boardId ? 'membership.removed' : 'account.deactivated', { boardId: boardId || null, transferredTasks: data.transfers.length, transferredProjects: data.ownerships.length });
      return { transferredTasks: data.transfers.length, transferredProjects: data.ownerships.length };
    });
  }
}
