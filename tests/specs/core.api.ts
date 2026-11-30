import { createHmac } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { id, password, login, project } from './helpers';

test('authentication, invalid credentials, registration validation and token expiry', async ({ request }) => {
  expect((await request.get('/api/boards')).status()).toBe(401);
  expect((await request.get('/api/boards', { headers: { Authorization: 'Bearer invalid' } })).status()).toBe(401);
  expect((await request.post('/api/auth/login', { data: { email: 'owner.test@example.com', password: 'wrong' } })).status()).toBe(401);
  expect((await request.post('/api/auth/register', { data: { name: 'Bad', email: 'bad@example.com', password: 'short' } })).status()).toBe(400);
  const encoded = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${encoded({ alg: 'HS256', typ: 'JWT' })}.${encoded({ id: id(1,0), email: 'owner.test@example.com', exp: 1 })}`;
  const expired = `${unsigned}.${createHmac('sha256', 'isolated-test-signing-secret-not-for-production').update(unsigned).digest('base64url')}`;
  expect((await request.get('/api/auth/me', { headers: { Authorization: `Bearer ${expired}` } })).status()).toBe(401);
  const headers = await login(request);
  const me = await (await request.get('/api/auth/me', { headers })).json();
  expect(me.email).toBe('owner.test@example.com'); expect(me.password).toBeUndefined();
  const registered = await request.post('/api/auth/register', { data: { name: 'New User', email: 'new.test@example.com', password } });
  expect(registered.status()).toBe(201);
  expect((await registered.json()).user.password).toBeUndefined();
  expect((await request.post('/api/auth/register', { data: { name: 'Duplicate', email: 'new.test@example.com', password } })).status()).toBe(409);
});

test('analytics has exact counts, boundaries, workload, empty results and project isolation', async ({ request }) => {
  const headers = await login(request);
  const data = await (await request.get('/api/analytics', { headers })).json();
  expect(data.summary).toEqual({ total: 6, completed: 2, active: 2, todo: 2, overdue: 1, completionRate: 33.3 });
  expect(data.statusDistribution.map((s: { count: number }) => s.count)).toEqual([2,2,2]);
  expect(data.priorityDistribution.map((s: { count: number }) => s.count)).toEqual([1,2,2,1]);
  expect(data.projects).toHaveLength(2);
  expect(data.workload.find((p: { name: string }) => p.name === 'Member').count).toBe(2);
  expect(data.workload.find((p: { name: string }) => p.name === 'Administrator').count).toBe(1);
  expect(data.workload.find((p: { name: string }) => p.name === 'Unassigned').count).toBe(2);
  const cohort = await (await request.get('/api/analytics?from=2026-06-01&to=2026-06-10', { headers })).json();
  expect(cohort.summary.total).toBe(2); expect(cohort.summary.todo).toBe(2);
  const empty = await (await request.get(`/api/analytics?boardId=${id(2,2)}`, { headers })).json();
  expect(empty.summary.total).toBe(0); expect(empty.summary.completionRate).toBe(0);
  for (const query of ['from=2026-06-10', 'from=2026-06-11&to=2026-06-01', 'from=2026-02-30&to=2026-06-01', 'boardId=bad']) expect((await request.get(`/api/analytics?${query}`, { headers })).status()).toBe(400);
  expect((await request.get(`/api/analytics?boardId=${id(2,1)}`, { headers })).status()).toBe(403);
  const outsider = await login(request, 'outsider');
  const outsideData = await (await request.get('/api/analytics', { headers: outsider })).json();
  expect(outsideData.summary.total).toBe(1); expect(outsideData.projects.map((p: { id: string }) => p.id)).toEqual([id(2,1)]);
});

for (const role of ['owner', 'admin', 'member', 'viewer', 'outsider']) test(`${role} permissions enforce reads and mutations`, async ({ request }) => {
  const headers = await login(request, role);
  const readable = role !== 'outsider'; const writable = readable && role !== 'viewer';
  expect((await request.get(`/api/boards/${id(2,0)}`, { headers })).status()).toBe(readable ? 200 : 403);
  expect((await request.put(`/api/cards/${id(6,0)}`, { headers, data: { title: 'Fixture task 1' } })).status()).toBe(writable ? 200 : 403);
  expect((await request.put(`/api/columns/${id(4,0)}`, { headers, data: { name: 'To Do' } })).status()).toBe(['owner', 'admin'].includes(role) ? 200 : 403);
  expect((await request.post(`/api/cards/${id(6,0)}/comments`, { headers, data: { content: `${role} review` } })).status()).toBe(writable ? 201 : 403);
});

test('reject cross-board resources and malformed reorder sets without changing data', async ({ request }) => {
  const headers = await login(request);
  expect((await request.put(`/api/cards/${id(6,0)}/move`, { headers, data: { columnId: id(4,4), position: 0 } })).status()).toBe(400);
  expect((await request.post(`/api/cards/${id(6,0)}/assignees`, { headers, data: { userId: id(1,4) } })).status()).toBe(400);
  expect((await request.post(`/api/cards/${id(6,0)}/labels`, { headers, data: { labelId: id(5,2) } })).status()).toBe(400);
  expect((await request.put(`/api/boards/${id(2,0)}/labels/${id(5,2)}`, { headers, data: { name: 'hijack' } })).status()).toBe(404);
  expect((await request.delete(`/api/boards/${id(2,0)}/labels/${id(5,2)}`, { headers })).status()).toBe(404);
  for (const cardIds of [[id(6,0)], [id(6,0), id(6,0)], [id(6,0), id(6,6)]]) expect((await request.put(`/api/columns/${id(4,0)}/cards/reorder`, { headers, data: { cardIds } })).status()).toBe(400);
  expect((await request.put(`/api/boards/${id(2,0)}/columns/reorder`, { headers, data: { columnIds: [id(4,4)] } })).status()).toBe(400);
  expect((await request.get('/api/cards/not-a-uuid', { headers })).status()).toBe(400);
  expect((await request.put(`/api/cards/${id(6,0)}`, { headers, data: { dueDate: '2026-02-30' } })).status()).toBe(400);
});

test('project creation, task CRUD, labels, checklist, comments and activity', async ({ request }) => {
  const { headers, board } = await project(request);
  expect(board.columns.map((c: { statusCategory: string }) => c.statusCategory)).toEqual(['todo','active','active','done']);
  const response = await request.post(`/api/columns/${board.columns[0].id}/cards`, { headers, data: { title: 'Delivery task' } });
  expect(response.status()).toBe(201); const card = await response.json();
  expect((await request.put(`/api/cards/${card.id}`, { headers, data: { priority: 'urgent', dueDate: '2026-06-14', description: 'Detailed scope' } })).status()).toBe(200);
  expect((await request.post(`/api/cards/${card.id}/assignees`, { headers, data: { userId: id(1,0) } })).status()).toBe(201);
  expect((await request.post(`/api/cards/${card.id}/labels`, { headers, data: { labelId: board.labels[0].id } })).status()).toBe(201);
  const comment = await (await request.post(`/api/cards/${card.id}/comments`, { headers, data: { content: 'Review' } })).json();
  expect((await request.put(`/api/comments/${comment.id}`, { headers, data: { content: 'Reviewed' } })).status()).toBe(200);
  const checklist = await (await request.post(`/api/cards/${card.id}/checklists`, { headers, data: { title: 'Ready' } })).json();
  const item = await (await request.post(`/api/checklists/${checklist.id}/items`, { headers, data: { title: 'Tested' } })).json();
  expect((await request.put(`/api/checklist-items/${item.id}`, { headers, data: { isCompleted: true } })).status()).toBe(200);
  const snapshot = await (await request.get(`/api/boards/${board.id}`, { headers })).json();
  expect(snapshot.columns[0].cards[0].commentCount).toBe(1); expect(snapshot.columns[0].cards[0].checklistProgress).toEqual({ total: 1, completed: 1 });
  const activity = await (await request.get(`/api/cards/${card.id}/activity`, { headers })).json();
  expect(activity.every((a: { cardId: string }) => a.cardId === card.id)).toBe(true);
  expect((await request.delete(`/api/comments/${comment.id}`, { headers })).status()).toBe(204);
  expect((await request.delete(`/api/checklists/${checklist.id}`, { headers })).status()).toBe(204);
  expect((await request.delete(`/api/cards/${card.id}`, { headers })).status()).toBe(204);
  expect((await request.delete(`/api/boards/${board.id}`, { headers })).status()).toBe(204);
});

test('moves are ordered, completion survives renames, reopening updates analytics', async ({ request }) => {
  const { headers, board } = await project(request, 'Ordering sandbox');
  const cards = [];
  for (const title of ['One','Two','Three']) cards.push(await (await request.post(`/api/columns/${board.columns[0].id}/cards`, { headers, data: { title } })).json());
  const move = (cardId: string, columnId: string, position: number) => request.put(`/api/cards/${cardId}/move`, { headers, data: { columnId, position } });
  expect((await move(cards[0].id, board.columns[0].id, 2)).status()).toBe(200);
  let snapshot = await (await request.get(`/api/boards/${board.id}`, { headers })).json();
  expect(snapshot.columns[0].cards.map((c: { title: string }) => c.title)).toEqual(['Two','Three','One']);
  await move(cards[0].id, board.columns[0].id, 0);
  await move(cards[0].id, board.columns[3].id, 0);
  await request.put(`/api/columns/${board.columns[3].id}`, { headers, data: { name: 'Released' } });
  let stats = await (await request.get(`/api/analytics?boardId=${board.id}`, { headers })).json();
  expect(stats.summary.completed).toBe(1);
  await move(cards[0].id, board.columns[1].id, 0);
  stats = await (await request.get(`/api/analytics?boardId=${board.id}`, { headers })).json();
  expect(stats.summary.completed).toBe(0); expect(stats.summary.active).toBe(1);
  snapshot = await (await request.get(`/api/boards/${board.id}`, { headers })).json();
  for (const column of snapshot.columns) expect(column.cards.map((c: { position: number }) => c.position)).toEqual(column.cards.map((_: unknown, i: number) => i));
  await request.delete(`/api/boards/${board.id}`, { headers });
});

test('member management uses user IDs; removed authors lose access and assignments', async ({ request }) => {
  const { headers, board } = await project(request, 'Membership sandbox');
  const memberHeaders = await login(request, 'member');
  const membership = await (await request.post(`/api/boards/${board.id}/members`, { headers, data: { email: 'member.test@example.com', role: 'member' } })).json();
  expect(membership.userId).toBe(id(1,2));
  const card = await (await request.post(`/api/columns/${board.columns[0].id}/cards`, { headers, data: { title: 'Assigned' } })).json();
  await request.post(`/api/cards/${card.id}/assignees`, { headers, data: { userId: id(1,2) } });
  const comment = await (await request.post(`/api/cards/${card.id}/comments`, { headers: memberHeaders, data: { content: 'Own note' } })).json();
  expect((await request.put(`/api/comments/${comment.id}`, { headers, data: { content: 'Not mine' } })).status()).toBe(403);
  expect((await request.delete(`/api/boards/${board.id}/members/${id(1,0)}`, { headers })).status()).toBe(400);
  expect((await request.put(`/api/boards/${board.id}/members/${id(1,2)}`, { headers, data: { role: 'viewer' } })).status()).toBe(200);
  expect((await request.put(`/api/comments/${comment.id}`, { headers: memberHeaders, data: { content: 'Now viewer' } })).status()).toBe(403);
  const review = await (await request.get(`/api/boards/${board.id}/members/${id(1,2)}/removal-preview`, { headers })).json();
  expect((await request.delete(`/api/boards/${board.id}/members/${id(1,2)}`, { headers, data: { revision: review.revision, transfers: [{ cardId: card.id, userId: id(1,0) }], ownerships: [] } })).status()).toBe(204);
  expect((await request.delete(`/api/comments/${comment.id}`, { headers: memberHeaders })).status()).toBe(403);
  const updated = await (await request.get(`/api/cards/${card.id}`, { headers })).json(); expect(updated.assignees.map((u: { id:string }) => u.id)).toEqual([id(1,0)]);
  await request.delete(`/api/boards/${board.id}`, { headers });
});
