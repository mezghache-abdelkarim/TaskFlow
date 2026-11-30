import { lifecycleLock } from '../services/ordering';
import { EntityTarget, ObjectLiteral } from 'typeorm';
import bcrypt from 'bcryptjs';
import { AppDataSource } from '../config/database';
import { env } from '../config/env';
import { User } from '../entities/User';
import { Board } from '../entities/Board';
import { BoardMember, BoardRole } from '../entities/BoardMember';
import { BoardColumn, StatusCategory } from '../entities/BoardColumn';
import { Card, CardPriority } from '../entities/Card';
import { Label } from '../entities/Label';
import { Comment } from '../entities/Comment';
import { Checklist } from '../entities/Checklist';
import { ChecklistItem } from '../entities/ChecklistItem';
import { ActivityLog } from '../entities/ActivityLog';

export const DEMO_PASSWORD = 'TaskFlowDemo123!';
export const fixtureId = (kind: number, n: number, test = false) => `${test ? '20000000' : '10000000'}-0000-4000-8000-${String(kind).padStart(3, '0')}${String(n).padStart(9, '0')}`;

export async function seed(test = false) {
  if (env.NODE_ENV !== (test ? 'test' : 'development') || env.DB_HOST !== (test ? 'test-db' : 'db') || env.DB_NAME !== (test ? 'taskflow_test' : 'taskflow_dev')) throw new Error('Seeding is restricted to the dedicated local database');
  await AppDataSource.transaction(async manager => {
    await manager.query("SELECT pg_advisory_xact_lock(731942)");
    await lifecycleLock(manager);
    const manifest = test ? 'test-v1' : 'demo-v1';
    const existing = await manager.query('SELECT "referenceDate" FROM seed_manifests WHERE name=$1', [manifest]);
    const reference = existing[0]?.referenceDate ? new Date(existing[0].referenceDate) : test ? new Date('2026-06-15T12:00:00Z') : new Date();
    const day = (offset: number) => new Date(reference.getTime() + offset * 86400000);
    const id = (kind: number, n: number) => fixtureId(kind, n, test);
    const insert = async <T extends ObjectLiteral>(entity: EntityTarget<T>, values: ObjectLiteral): Promise<T> => {
      const repo = manager.getRepository(entity);
      const found = await repo.findOne({ where: { id: values.id } as never, withDeleted: true });
      if (found) return found;
      return repo.save(repo.create(values as never)) as unknown as Promise<T>;
    };
    const names = test ? ['Owner', 'Administrator', 'Member', 'Viewer', 'Outsider', 'Global Administrator', 'Expired Access'] : ['Morgan Ellis', 'Alex Rivera', 'Sam Taylor', 'Jordan Chen', 'Riley Patel', 'Casey Brooks', 'Avery Kim', 'Jamie Woods', 'Drew Martin', 'Skyler Reed', 'Quinn Clarke'];
    const emails = test ? ['owner', 'admin', 'member', 'viewer', 'outsider', 'global', 'expired'] : ['admin', 'alex', 'sam', 'jordan', 'riley', 'casey', 'avery', 'jamie', 'drew', 'skyler', 'quinn'];
    const password = await bcrypt.hash(DEMO_PASSWORD, 10);
    const colors = ['#4F46E5', '#0F766E', '#B45309', '#BE185D'];
    const users: User[] = [];
    for (let n = 0; n < names.length; n++) {
      const email = `${emails[n]}${test ? '.test' : ''}@example.com`;
      const conflict = await manager.getRepository(User).findOneBy({ email });
      if (conflict && conflict.id !== id(1, n)) throw new Error(`Seed email conflicts with an existing account: ${email}`);
      const byId = await manager.getRepository(User).findOneBy({ id: id(1, n) });
      if (byId && byId.email !== email) throw new Error('Seed identity conflict; no data changed');
      users.push(await insert(User, { id: id(1, n), name: names[n], email, password, avatarColor: colors[n % 4], accountRole: (test ? n === 5 : n === 0) ? 'global_admin' : 'user', mustChangePassword: test && n === 6, temporaryPasswordExpiresAt: test && n === 6 ? day(-1) : null, createdAt: day(-95) }));
    }
    // Upgrade only the known fictional seed administrator; migrations never grant global privileges.
    const admin = users[test ? 5 : 0];
    const adminManifest = test ? 'people-test-v1' : 'people-demo-v1';
    if (!(await manager.query('SELECT name FROM seed_manifests WHERE name=$1', [adminManifest])).length) {
      await manager.getRepository(User).update(admin.id, { accountRole: 'global_admin' });
      await manager.query('INSERT INTO seed_manifests(name,"referenceDate") VALUES ($1,$2)', [adminManifest, reference]);
    }
    const projectNames = test ? ['Fixture Project', 'Private Project', 'Empty Project'] : ['Customer Portal', 'Mobile Experience', 'Developer Platform', 'Design System', 'Release Operations'];
    const boards: Board[] = [], columns: BoardColumn[] = [], labels: Label[] = [];
    for (let n = 0; n < projectNames.length; n++) {
      const preferredOwner = test ? users[n === 1 ? 4 : 0] : users[1 + n % 2];
      const owner = !preferredOwner.deletedAt ? preferredOwner : users.find(user => !user.deletedAt);
      if (!owner) throw new Error('Restore an account before adding missing demo projects');
      const board = await insert(Board, { id: id(2, n), name: projectNames[n], description: `A collaborative workspace for ${projectNames[n].toLowerCase()}.`, ownerId: owner.id, createdAt: day(-92) });
      boards.push(board);
      const members = test ? (n === 1 ? [users[4]] : users.slice(0, 4)) : users;
      for (const [u, user] of members.entries()) {
        if (user.deletedAt) continue;
        const role: BoardRole = user.id === owner.id ? 'owner' : test ? (['owner', 'admin', 'member', 'viewer'] as BoardRole[])[u] : u === 0 ? 'admin' : u === 10 ? 'viewer' : 'member';
        await insert(BoardMember, { id: id(3, n * 20 + u), boardId: board.id, userId: user.id, role });
      }
      for (const [c, name] of ['To Do', 'In Progress', 'Review', 'Done'].entries()) columns.push(await insert(BoardColumn, { id: id(4, n * 4 + c), boardId: board.id, name, statusCategory: (['todo','active','active','done'] as StatusCategory[])[c], position: c, color: colors[c], createdAt: day(-92) }));
      for (const [l, name] of ['Feature', 'Bug'].entries()) labels.push(await insert(Label, { id: id(5, n * 2 + l), boardId: board.id, name, color: colors[l] }));
    }
    if (!test) {
      const former = await insert(User, { id: id(1, 20), name: 'Taylor Morgan', email: 'former@example.com', password, avatarColor: '#64748B', accountRole: 'user', deletedAt: day(-5), createdAt: day(-95) });
      await insert(BoardMember, { id: id(3, 200), boardId: boards[0].id, userId: former.id, role: 'member', deletedAt: day(-5), createdAt: day(-90) });
    }
    const titles = ['Define acceptance criteria', 'Design onboarding flow', 'Implement navigation', 'Add project search', 'Review access policies', 'Improve form validation', 'Document API contracts', 'Build activity feed', 'Optimize board queries', 'Test responsive layouts', 'Refine task details', 'Add keyboard shortcuts', 'Review empty states', 'Implement progress summaries', 'Resolve date formatting', 'Update member settings', 'Audit error handling', 'Prepare release checklist', 'Review accessibility', 'Write setup guide'];
    const tasks: Card[] = [];
    const count = test ? 7 : 100;
    for (let n = 0; n < count; n++) {
      const b = test ? (n === 6 ? 1 : 0) : Math.floor(n / 20);
      const c = test ? [0,0,1,2,3,3,0][n] : n % 4;
      const createdAt = test ? new Date(n === 0 ? '2026-06-01T00:00:00Z' : n === 1 ? '2026-06-10T23:59:59Z' : '2026-05-01T10:00:00Z') : day(-90 + n % 85);
      const values = { id: id(6, n), columnId: columns[b * 4 + c].id, title: test ? `Fixture task ${n + 1}` : titles[n % 20], description: 'Coordinate implementation, review the acceptance criteria, and document the outcome.', priority: (test ? ['low','medium','high','urgent','high','medium','low'][n] : ['low','medium','high','urgent'][n % 4]) as CardPriority, position: test ? n : Math.floor((n % 20) / 4), createdById: boards[b].ownerId, dueDate: n % 3 === 0 ? null : day(n % 2 === 0 ? 7 : -2), createdAt, updatedAt: createdAt };
      const exists = await manager.getRepository(Card).existsBy({ id: values.id });
      const card = await insert(Card, values);
      if (!exists) {
        card.assignees = n % 3 === 0 ? [] : [users[test ? 2 : 3 + n % 7]];
        if (n === 2) card.assignees = [users[test ? 1 : 1], users[test ? 2 : 3]];
        if (test && b === 1) card.assignees = [users[4]];
        const memberships = await manager.getRepository(BoardMember).findBy({ boardId: boards[b].id });
        card.assignees = card.assignees.filter(user => !user.deletedAt && memberships.some(member => member.userId === user.id));
        card.labels = [labels[b * 2 + n % 2]];
        await manager.getRepository(Card).save(card);
      }
      tasks.push(card);
    }
    for (let n = 0; n < (test ? 2 : 150); n++) {
      const card = tasks[n % tasks.length];
      await insert(Comment, { id: id(7, n), cardId: card.id, userId: card.createdById, content: ['Acceptance criteria reviewed. Ready for the next step.', 'The implementation looks good; please check the mobile layout.', 'Added notes from the team review.'][n % 3], createdAt: new Date(card.createdAt.getTime() + 3600000) });
    }
    for (let n = 0; n < (test ? 1 : 30); n++) {
      const checklist = await insert(Checklist, { id: id(8, n), cardId: tasks[n % tasks.length].id, title: 'Delivery checklist', position: 0 });
      for (const [i, title] of ['Implementation reviewed', 'Tests verified', 'Documentation updated'].entries()) await insert(ChecklistItem, { id: id(9, n * 3 + i), checklistId: checklist.id, title, isCompleted: i < n % 4, position: i });
    }
    for (let n = 0; n < (test ? 7 : 200); n++) {
      const card = tasks[n % tasks.length];
      const column = columns.find(c => c.id === card.columnId)!;
      await insert(ActivityLog, { id: id(10, n), boardId: column.boardId, cardId: card.id, userId: card.createdById, action: n < tasks.length ? 'card.created' : 'card.moved', details: n < tasks.length ? { title: card.title, columnName: 'To Do' } : { from: 'To Do', to: column.name }, createdAt: new Date(card.createdAt.getTime() + (n < tasks.length ? 0 : 7200000)) });
    }
    await manager.query('INSERT INTO seed_manifests(name,"referenceDate") VALUES ($1,$2) ON CONFLICT DO NOTHING', [manifest, reference]);
    console.log(`${manifest}: ${test ? names.length : names.length+1} users, ${boards.length} projects, ${tasks.length} tasks. Existing records preserved.`);
  });
}
