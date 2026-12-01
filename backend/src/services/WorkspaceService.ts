import bcrypt from 'bcryptjs';
import { AppDataSource } from '../config/database';
import { now } from '../config/env';
import { User } from '../entities/User';
import { AccountAudit } from '../entities/AccountAudit';
import { activeUser, globalAdmin, publicUser } from './identity';
import { AuthService } from './AuthService';
import { fail, lifecycleLock } from './ordering';

export const literalSearch = (value='') => `%${value.replace(/[\\%_]/g,'\\$&')}%`;
export class WorkspaceService {
  static async adminOverview(actorId:string) {
    await globalAdmin(actorId);
    return AppDataSource.transaction('REPEATABLE READ',async m => {
      const [counts] = await m.query(`SELECT count(*) FILTER (WHERE "deletedAt" IS NULL)::int AS "activeUsers",
        count(*) FILTER (WHERE "deletedAt" IS NOT NULL)::int AS "inactiveUsers",
        count(*) FILTER (WHERE "deletedAt" IS NULL AND "mustChangePassword")::int AS "awaitingPasswordSetup",
        (SELECT count(*)::int FROM boards) AS projects FROM users`);
      const activity = await m.query(`SELECT a.id,a.action,a."createdAt",actor.name AS "actorName",target.name AS "targetName",a."targetId"
        FROM account_audit a JOIN users actor ON actor.id=a."actorId" JOIN users target ON target.id=a."targetId" ORDER BY a."createdAt" DESC,a.id LIMIT 20`);
      return { counts,activity };
    });
  }
  static async adminProjects(actorId:string,filters:{ search?:string; ownerId?:string; page?:number }) {
    await globalAdmin(actorId);
    return AppDataSource.transaction('REPEATABLE READ',async m => {
      const args = [literalSearch(filters.search),filters.ownerId || null];
      const condition = `WHERE b.name ILIKE $1 AND ($2::uuid IS NULL OR b."ownerId"=$2)`;
      const [count] = await m.query(`SELECT count(*)::int AS total FROM boards b ${condition}`,args);
      const items = await m.query(`SELECT b.id,b.name,b.description,b."ownerId",b."createdAt",owner.name AS "ownerName",
        (SELECT count(*)::int FROM board_members bm JOIN users u ON u.id=bm."userId" WHERE bm."boardId"=b.id AND bm."deletedAt" IS NULL AND u."deletedAt" IS NULL) AS "memberCount",
        (SELECT count(*)::int FROM cards c JOIN columns col ON col.id=c."columnId" WHERE col."boardId"=b.id) AS "cardCount",
        EXISTS (SELECT 1 FROM board_members bm WHERE bm."boardId"=b.id AND bm."userId"=$3 AND bm."deletedAt" IS NULL) AS "canOpen",
        EXISTS (SELECT 1 FROM board_members bm WHERE bm."boardId"=b.id AND bm."userId"=$3 AND bm."deletedAt" IS NULL AND bm.role IN ('owner','admin')) AS "canManageSettings"
        FROM boards b JOIN users owner ON owner.id=b."ownerId" ${condition} ORDER BY lower(b.name),b.id LIMIT 20 OFFSET $4`,[...args,actorId,((filters.page || 1)-1)*20]);
      const owners = await m.query(`SELECT DISTINCT u.id,u.name FROM users u JOIN boards b ON b."ownerId"=u.id WHERE u."deletedAt" IS NULL ORDER BY u.name,u.id`);
      return { items,total:count.total,page:filters.page || 1,pageSize:20,owners };
    });
  }
  static async tasks(userId:string,filters:{ view?:'open'|'overdue'|'due-soon'|'completed'; projectId?:string; search?:string; priority?:string; page?:number }) {
    await activeUser(userId);
    return AppDataSource.transaction('REPEATABLE READ',async m => {
      const projects = await m.query(`SELECT b.id,b.name FROM boards b JOIN board_members bm ON bm."boardId"=b.id WHERE bm."userId"=$1 AND bm."deletedAt" IS NULL ORDER BY b.name,b.id`,[userId]);
      if (filters.projectId && !projects.some((p:{id:string}) => p.id===filters.projectId)) fail('Project membership required',403);
      const args=[userId,filters.projectId || null,literalSearch(filters.search),filters.priority || null,now().toISOString().slice(0,10)];
      const from=`FROM cards c JOIN columns col ON col.id=c."columnId" JOIN boards b ON b.id=col."boardId"
        WHERE EXISTS (SELECT 1 FROM card_assignees a WHERE a."cardsId"=c.id AND a."usersId"=$1)
        AND EXISTS (SELECT 1 FROM board_members bm WHERE bm."boardId"=b.id AND bm."userId"=$1 AND bm."deletedAt" IS NULL)
        AND ($2::uuid IS NULL OR b.id=$2) AND c.title ILIKE $3 AND ($4::varchar IS NULL OR c.priority=$4)`;
      const open=`col."statusCategory"<>'done'`, overdue=`${open} AND c."dueDate"::date<$5::date`, soon=`${open} AND c."dueDate"::date >= $5::date AND c."dueDate"::date<($5::date+7)`;
      const [counts]=await m.query(`SELECT count(*) FILTER (WHERE ${open})::int AS open,
        count(*) FILTER (WHERE ${overdue})::int AS overdue,count(*) FILTER (WHERE ${soon})::int AS "due-soon",
        count(*) FILTER (WHERE col."statusCategory"='done')::int AS completed ${from}`,args);
      const view=filters.view || 'open';
      const predicate={ open,overdue,'due-soon':soon,completed:`col."statusCategory"='done' AND $5::date IS NOT NULL` }[view];
      // Bind the same reference day in every view, including open tasks.
      const items=await m.query(`SELECT c.id,c.title,c.priority,c."dueDate",col."statusCategory",b.id AS "boardId",b.name AS "projectName",
        (SELECT bm.role FROM board_members bm WHERE bm."boardId"=b.id AND bm."userId"=$1 AND bm."deletedAt" IS NULL) AS role
        ${from} AND (${predicate}) AND $5::date IS NOT NULL ORDER BY c."dueDate" ASC NULLS LAST,
        CASE c.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,c."createdAt" DESC,c.id LIMIT 20 OFFSET $6`,[...args,((filters.page || 1)-1)*20]);
      return { items,counts,total:counts[view],page:filters.page || 1,pageSize:20,projects,asOf:now().toISOString() };
    });
  }
  static async profile(userId:string,data:{name?:string;avatarColor?:string}) {
    return AppDataSource.transaction(async m => {
      await lifecycleLock(m); const user=await activeUser(userId,m);
      Object.assign(user,data); await m.getRepository(User).save(user);
      await m.getRepository(AccountAudit).save({ actorId:userId,targetId:userId,action:'profile.updated',details:{fields:Object.keys(data)} });
      return publicUser(user);
    });
  }
  static async password(userId:string,currentPassword:string,password:string) {
    return AppDataSource.transaction(async m => {
      await lifecycleLock(m);
      const user=await m.getRepository(User).createQueryBuilder('u').addSelect(['u.password','u.authVersion']).where('u.id=:id',{id:userId}).getOne();
      if (!user || user.deletedAt || user.mustChangePassword) fail('Active user required',403);
      if (!await bcrypt.compare(currentPassword,user.password)) fail('Current password is incorrect');
      if (await bcrypt.compare(password,user.password)) fail('Choose a different password');
      user.password=await bcrypt.hash(password,10); user.authVersion++;
      await m.getRepository(User).save(user);
      await m.getRepository(AccountAudit).save({actorId:userId,targetId:userId,action:'password.changed',details:null});
      return AuthService.session(user);
    });
  }
}
