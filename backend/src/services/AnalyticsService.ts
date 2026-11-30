import { AppDataSource } from '../config/database';
import { now } from '../config/env';
export class AnalyticsService {
  static async get(userId: string, filters: { boardId?: string; from?: string; to?: string }) {
    const asOf = now();
    const params = [userId, filters.boardId || null, filters.from || null, filters.to || null, asOf.toISOString().slice(0, 10)];
    // EXISTS scopes each task before aggregation, avoiding multiplication by memberships or assignees.
    const cohort = `WITH accessible AS (
      SELECT b.id, b.name FROM boards b WHERE EXISTS (SELECT 1 FROM board_members m WHERE m."boardId"=b.id AND m."userId"=$1 AND m."deletedAt" IS NULL)
      AND ($2::uuid IS NULL OR b.id=$2)
    ), cohort AS (
      SELECT c.*, col."boardId", col."statusCategory" FROM cards c JOIN columns col ON col.id=c."columnId"
      JOIN accessible b ON b.id=col."boardId"
      WHERE ($3::date IS NULL OR c."createdAt">=$3::date) AND ($4::date IS NULL OR c."createdAt"<($4::date + INTERVAL '1 day'))
    )`;
    return AppDataSource.transaction('REPEATABLE READ', async manager => {
      const summaryRows = await manager.query(`${cohort} SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE "statusCategory"='done')::int AS completed,
        COUNT(*) FILTER (WHERE "statusCategory"='active')::int AS active,
        COUNT(*) FILTER (WHERE "statusCategory"='todo')::int AS todo,
        COUNT(*) FILTER (WHERE "statusCategory"<>'done' AND "dueDate"::date<$5::date)::int AS overdue FROM cohort`, params);
      // All queries bind the same parameter list, including the reference date.
      const base = cohort + `, reference AS (SELECT $5::date AS day) `;
      const statuses = await manager.query(`${base} SELECT "statusCategory" AS status, COUNT(*)::int AS count FROM cohort GROUP BY "statusCategory"`, params);
      const priorities = await manager.query(`${base} SELECT priority, COUNT(*)::int AS count FROM cohort GROUP BY priority`, params);
      const projects = await manager.query(`${base} SELECT b.id, b.name, COUNT(c.id)::int AS total,
        COUNT(c.id) FILTER (WHERE c."statusCategory"='done')::int AS completed
        FROM accessible b LEFT JOIN cohort c ON c."boardId"=b.id GROUP BY b.id,b.name ORDER BY b.name`, params);
      const workload = await manager.query(`${base} SELECT u.id, u.name, COUNT(DISTINCT c.id)::int AS count
        FROM users u JOIN board_members m ON m."userId"=u.id JOIN accessible b ON b.id=m."boardId"
        LEFT JOIN card_assignees a ON a."usersId"=u.id
        LEFT JOIN cohort c ON c.id=a."cardsId" AND c."boardId"=b.id AND c."statusCategory"<>'done'
        WHERE m."deletedAt" IS NULL AND u."deletedAt" IS NULL GROUP BY u.id,u.name ORDER BY u.name`, params);
      const [unassigned] = await manager.query(`${base} SELECT COUNT(*)::int AS count FROM cohort c
        WHERE c."statusCategory"<>'done' AND NOT EXISTS (SELECT 1 FROM card_assignees a WHERE a."cardsId"=c.id)`, params);
      const rate = (completed: number, total: number) => total ? Math.round(completed / total * 1000) / 10 : 0;
      const summary = summaryRows[0];
      return {
        filters: { boardId: filters.boardId || null, from: filters.from || null, to: filters.to || null }, asOf: asOf.toISOString(),
        summary: { ...summary, completionRate: rate(summary.completed, summary.total) },
        statusDistribution: ['todo', 'active', 'done'].map(status => ({ status, count: statuses.find((s: { status: string }) => s.status === status)?.count || 0 })),
        priorityDistribution: ['low', 'medium', 'high', 'urgent'].map(priority => ({ priority, count: priorities.find((p: { priority: string }) => p.priority === priority)?.count || 0 })),
        workload: [...workload, { id: null, name: 'Unassigned', count: unassigned.count }],
        projects: projects.map((p: { id: string; name: string; total: number; completed: number }) => ({ ...p, completionRate: rate(p.completed, p.total) })),
      };
    });
  }
}
