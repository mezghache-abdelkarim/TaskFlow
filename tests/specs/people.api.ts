import { test, expect, type APIRequestContext } from '@playwright/test';
import { id, login, password } from './helpers';
const membership = (boardId=id(2,0),role='member') => ({ boardId,role });
async function create(request: APIRequestContext, label: string, memberships=[membership()]) {
  const headers=await login(request,'global');
  const response=await request.post('/api/users',{ headers,data:{ name:`Person ${label}`,email:`people-${label}@example.com`,memberships } });
  expect(response.status()).toBe(201);
  return { ...(await response.json()),headers };
}
async function assign(request: APIRequestContext, headers: Record<string,string>, columnId: string, userId:string, title:string) {
  const created=await request.post(`/api/columns/${columnId}/cards`,{ headers,data:{ title } }); expect(created.status()).toBe(201);
  const card=await created.json(); expect((await request.post(`/api/cards/${card.id}/assignees`,{ headers,data:{ userId } })).status()).toBe(201); return card;
}
async function review(request: APIRequestContext, headers:Record<string,string>, userId:string, boardId?:string) {
  const response=await request.get(boardId ? `/api/boards/${boardId}/members/${userId}/removal-preview` : `/api/users/${userId}/deactivation-preview`,{ headers }); expect(response.status()).toBe(200); return response.json();
}
const transfer = (preview:any, recipient:string) => ({ revision:preview.revision,transfers:preview.tasks.map((t:any) => ({ cardId:t.id,userId:recipient })),ownerships:preview.projects.filter((p:any) => p.ownerId===preview.user.id).map((p:any) => ({ boardId:p.id,userId:recipient })) });

test('expired temporary passwords cannot log in',async ({ request }) => {
  expect((await request.post('/api/auth/login',{ data:{ email:'expired.test@example.com',password } })).status()).toBe(401);
});

test('people permissions separate global administration from project access',async ({ request }) => {
  const global=await login(request,'global'), owner=await login(request), member=await login(request,'member');
  expect((await request.get(`/api/boards/${id(2,0)}`,{ headers:global })).status()).toBe(403);
  expect((await request.get('/api/users',{ headers:global })).status()).toBe(200);
  expect((await request.get('/api/users',{ headers:member })).status()).toBe(403);
  expect((await request.get(`/api/users/${id(1,4)}`,{ headers:owner })).status()).toBe(403);
  expect((await request.get(`/api/users?projectId=${id(2,1)}`,{ headers:owner })).status()).toBe(403);
  expect((await request.patch(`/api/users/${id(1,2)}`,{ headers:owner,data:{ name:'Forbidden' } })).status()).toBe(403);
  expect((await request.post('/api/users',{ headers:owner,data:{ name:'No project',email:'no-project@example.com',memberships:[] } })).status()).toBe(400);
  expect((await request.post('/api/users',{ headers:owner,data:{ name:'Hidden project',email:'hidden-project@example.com',memberships:[membership(id(2,1))] } })).status()).toBe(403);
  expect((await request.post('/api/users',{ headers:global,data:{ name:'Escalation',email:'escalate@example.com',accountRole:'global_admin' } })).status()).toBe(400);
});

test('owner and admin can create project users; credentials are one-time and onboarding is enforced',async ({ request }) => {
  for (const role of ['owner','admin']) {
    const headers=await login(request,role);
    const result=await request.post('/api/users',{ headers,data:{ name:`Created by ${role}`,email:`created-${role}@example.com`,memberships:[membership()] } });
    expect(result.status()).toBe(201); const body=await result.json(); expect(typeof body.temporaryPassword).toBe('string');
    const signed=await request.post('/api/auth/login',{ data:{ email:body.user.email,password:body.temporaryPassword } }); expect(signed.status()).toBe(200);
    const session=await signed.json(), access={ Authorization:`Bearer ${session.token}` };
    expect(session.user.mustChangePassword).toBe(true);
    expect((await request.get('/api/boards',{ headers:access })).status()).toBe(403);
    expect((await request.get('/api/auth/me',{ headers:access })).status()).toBe(200);
    const completed=await request.post('/api/auth/complete-password',{ headers:access,data:{ password:'NewSecurePassword123!' } }); expect(completed.status()).toBe(200);
    const normal=await completed.json(); expect(normal.user.mustChangePassword).toBe(false);
    expect((await request.get('/api/boards',{ headers:{ Authorization:`Bearer ${normal.token}` } })).status()).toBe(200);
    expect((await request.get('/api/auth/me',{ headers:access })).status()).toBe(401);
    expect((await request.post('/api/auth/login',{ data:{ email:body.user.email,password:body.temporaryPassword } })).status()).toBe(401);
    const profile=await (await request.get(`/api/users/${body.user.id}`,{ headers:await login(request,'global') })).json();
    const serialized=JSON.stringify(profile); expect(serialized).not.toContain(body.temporaryPassword); expect(profile.user.password).toBeUndefined(); expect(profile.user.authVersion).toBeUndefined();
  }
});

test('profile tasks, counts, membership history and search are permission scoped',async ({ request }) => {
  const person=await create(request,'scoped',[membership(),membership(id(2,1))]);
  const owner=await login(request), outsider=await login(request,'outsider');
  const visible=await assign(request,owner,id(4,1),person.user.id,'Scoped visible ticket');
  const hidden=await assign(request,outsider,id(4,4),person.user.id,'Private hidden ticket');
  const local=await (await request.get(`/api/users/${person.user.id}`,{ headers:owner })).json();
  expect(local.projects.map((p:any) => p.id)).toEqual([id(2,0)]); expect(local.summary.total).toBe(1); expect(local.tasks.map((t:any) => t.id)).toEqual([visible.id]); expect(JSON.stringify(local)).not.toContain(hidden.title);
  const emptySelection=await request.get(`/api/users/${person.user.id}?projectId=${id(2,2)}`,{ headers:owner });
  expect(emptySelection.status()).toBe(200); expect((await emptySelection.json()).summary.total).toBe(0);
  const all=await (await request.get(`/api/users/${person.user.id}`,{ headers:person.headers })).json(); expect(all.summary.total).toBe(2); expect(all.tasks.every((t:any) => !t.canOpen)).toBe(true);
  const filtered=await (await request.get(`/api/users/${person.user.id}?taskStatus=done`,{ headers:person.headers })).json(); expect(filtered.taskTotal).toBe(0); expect(filtered.summary.total).toBe(2);
  const list=await (await request.get('/api/users?search=people-scoped',{ headers:owner })).json(); expect(list.total).toBe(1); expect(list.items[0].projectCount).toBe(1); expect(list.items[0].openTasks).toBe(1);
  expect((await request.get('/api/users?page=0',{ headers:owner })).status()).toBe(400);
  expect((await request.get(`/api/users/${person.user.id}?dueFrom=2026-02-30`,{ headers:owner })).status()).toBe(400);
});

test('global identity edit and password reset invalidate old tokens and reserve inactive emails',async ({ request }) => {
  const person=await create(request,'identity');
  const signed=await (await request.post('/api/auth/login',{ data:{ email:person.user.email,password:person.temporaryPassword } })).json();
  const old={ Authorization:`Bearer ${signed.token}` };
  expect((await request.patch(`/api/users/${person.user.id}`,{ headers:person.headers,data:{ name:'Edited Name',email:'edited-person@example.com',avatarColor:'#0F766E' } })).status()).toBe(200);
  expect((await request.get('/api/auth/me',{ headers:old })).status()).toBe(401);
  expect((await request.patch(`/api/users/${person.user.id}`,{ headers:person.headers,data:{ accountRole:'global_admin' } })).status()).toBe(400);
  const reset=await (await request.post(`/api/users/${person.user.id}/reset-password`,{ headers:person.headers })).json();
  expect(typeof reset.temporaryPassword).toBe('string');
  expect((await request.post('/api/auth/login',{ data:{ email:'edited-person@example.com',password:person.temporaryPassword } })).status()).toBe(401);
  expect((await request.post('/api/auth/login',{ data:{ email:'edited-person@example.com',password:reset.temporaryPassword } })).status()).toBe(200);
});

test('deactivation transfers completed/shared assignments, preserves authorship and blocks old sessions',async ({ request }) => {
  const person=await create(request,'departing'); const owner=await login(request);
  const session=await (await request.post('/api/auth/login',{ data:{ email:person.user.email,password:person.temporaryPassword } })).json();
  const setup=await (await request.post('/api/auth/complete-password',{ headers:{ Authorization:`Bearer ${session.token}` },data:{ password:'DeparturePassword123!' } })).json();
  const old={ Authorization:`Bearer ${setup.token}` };
  const open=await assign(request,owner,id(4,0),person.user.id,'Departure open'); const done=await assign(request,owner,id(4,3),person.user.id,'Departure completed');
  await request.post(`/api/cards/${open.id}/assignees`,{ headers:owner,data:{ userId:id(1,2) } });
  const comment=await (await request.post(`/api/cards/${open.id}/comments`,{ headers:old,data:{ content:'Retain my authorship' } })).json();
  const created=await (await request.post(`/api/columns/${id(4,0)}/cards`,{ headers:old,data:{ title:'Created by departing person' } })).json();
  const preview=await review(request,person.headers,person.user.id);
  expect(preview.tasks.map((t:any) => t.id).sort()).toEqual([open.id,done.id].sort());
  expect((await request.post(`/api/users/${person.user.id}/deactivate`,{ headers:person.headers,data:transfer(preview,id(1,2)) })).status()).toBe(200);
  for (const card of [open,done]) { const updated=await (await request.get(`/api/cards/${card.id}`,{ headers:owner })).json(); expect(updated.assignees.map((u:any) => u.id)).toEqual([id(1,2)]); }
  const after=await (await request.get(`/api/cards/${open.id}`,{ headers:owner })).json(); expect(after.comments.find((c:any) => c.id===comment.id).user.name).toBe(person.user.name);
  const authored=await (await request.get(`/api/cards/${created.id}`,{ headers:owner })).json(); expect(authored.createdBy.id).toBe(person.user.id); expect(authored.activities.some((a:any) => a.user?.id===person.user.id)).toBe(true);
  expect((await request.get('/api/boards',{ headers:old })).status()).toBe(401);
  expect((await request.post('/api/auth/login',{ data:{ email:person.user.email,password:'DeparturePassword123!' } })).status()).toBe(401);
  const inactive=await (await request.get('/api/users?status=inactive&search=departing',{ headers:person.headers })).json(); expect(inactive.total).toBe(1);
  expect((await request.post('/api/auth/register',{ data:{ name:'Duplicate',email:person.user.email,password } })).status()).toBe(409);
  const restored=await (await request.post(`/api/users/${person.user.id}/restore`,{ headers:person.headers })).json(); expect(restored.user.deletedAt).toBeNull();
  expect((await request.get('/api/auth/me',{ headers:old })).status()).toBe(401);
  const profile=await (await request.get(`/api/users/${person.user.id}`,{ headers:person.headers })).json(); expect(profile.projects.every((p:any) => p.deletedAt)).toBe(true); expect(profile.summary.total).toBe(0);
  expect((await request.post(`/api/users/${person.user.id}/memberships`,{ headers:person.headers,data:membership() })).status()).toBe(201);
});

test('review rejects stale data, missing tickets, inactive/nonmember recipients and rolls back',async ({ request }) => {
  const person=await create(request,'atomic'), owner=await login(request);
  const card=await assign(request,owner,id(4,0),person.user.id,'Atomic first');
  const initial=await review(request,person.headers,person.user.id);
  await request.put(`/api/cards/${card.id}`,{ headers:owner,data:{ title:'Atomic changed' } });
  expect((await request.post(`/api/users/${person.user.id}/deactivate`,{ headers:person.headers,data:transfer(initial,id(1,2)) })).status()).toBe(409);
  const fresh=await review(request,person.headers,person.user.id);
  for (const payload of [{ revision:fresh.revision,transfers:[],ownerships:[] },transfer(fresh,id(1,4)),transfer(fresh,person.user.id)]) expect((await request.post(`/api/users/${person.user.id}/deactivate`,{ headers:person.headers,data:payload })).status()).toBe(400);
  const unchanged=await (await request.get(`/api/cards/${card.id}`,{ headers:owner })).json(); expect(unchanged.assignees.map((u:any) => u.id)).toEqual([person.user.id]);
  const second=await assign(request,owner,id(4,0),person.user.id,'Atomic second');
  const newest=await review(request,person.headers,person.user.id); const payload=transfer(newest,id(1,2)); payload.transfers.find((t:any) => t.cardId===second.id).userId=id(1,4);
  expect((await request.post(`/api/users/${person.user.id}/deactivate`,{ headers:person.headers,data:payload })).status()).toBe(400);
  const still=await (await request.get(`/api/cards/${card.id}`,{ headers:owner })).json(); expect(still.assignees[0].id).toBe(person.user.id);
});

test('project removal transfers only that project and requires review even when empty',async ({ request }) => {
  const person=await create(request,'project-removal',[membership(),membership(id(2,1))]); const owner=await login(request), outsider=await login(request,'outsider');
  const local=await assign(request,owner,id(4,0),person.user.id,'Remove local'); const privateCard=await assign(request,outsider,id(4,4),person.user.id,'Keep private');
  expect((await request.delete(`/api/boards/${id(2,0)}/members/${person.user.id}`,{ headers:owner })).status()).toBe(400);
  const preview=await review(request,owner,person.user.id,id(2,0)); expect(preview.tasks.map((t:any) => t.id)).toEqual([local.id]);
  expect((await request.delete(`/api/boards/${id(2,0)}/members/${person.user.id}`,{ headers:owner,data:transfer(preview,id(1,2)) })).status()).toBe(204);
  const privateAfter=await (await request.get(`/api/cards/${privateCard.id}`,{ headers:outsider })).json(); expect(privateAfter.assignees[0].id).toBe(person.user.id);
  const profile=await (await request.get(`/api/users/${person.user.id}`,{ headers:person.headers })).json(); expect(profile.user.deletedAt).toBeNull(); expect(profile.projects.find((p:any) => p.id===id(2,0)).deletedAt).not.toBeNull();
});

test('ownership must transfer before global deactivation; admin cannot remove the owner',async ({ request }) => {
  const person=await create(request,'owner',[]); const session=await (await request.post('/api/auth/login',{ data:{ email:person.user.email,password:person.temporaryPassword } })).json();
  const setup=await (await request.post('/api/auth/complete-password',{ headers:{ Authorization:`Bearer ${session.token}` },data:{ password:'OwnerPassword123!' } })).json(); const owner={ Authorization:`Bearer ${setup.token}` };
  const board=await (await request.post('/api/boards',{ headers:owner,data:{ name:'Owned departure project' } })).json();
  await request.post(`/api/boards/${board.id}/members`,{ headers:owner,data:{ email:'member.test@example.com',role:'admin' } });
  const admin=await login(request,'member'); expect((await request.get(`/api/boards/${board.id}/members/${person.user.id}/removal-preview`,{ headers:admin })).status()).toBe(403);
  const preview=await review(request,person.headers,person.user.id);
  expect((await request.post(`/api/users/${person.user.id}/deactivate`,{ headers:person.headers,data:{ revision:preview.revision,transfers:[],ownerships:[] } })).status()).toBe(400);
  expect((await request.post(`/api/users/${person.user.id}/deactivate`,{ headers:person.headers,data:transfer(preview,id(1,2)) })).status()).toBe(200);
  const updated=await (await request.get(`/api/boards/${board.id}`,{ headers:admin })).json(); expect(updated.ownerId).toBe(id(1,2)); expect(updated.members.filter((m:any) => m.role==='owner').map((m:any) => m.userId)).toEqual([id(1,2)]);
});

test('global admin cannot deactivate self; unauthorized lifecycle and hard delete are unavailable',async ({ request }) => {
  const global=await login(request,'global'), owner=await login(request);
  expect((await request.get(`/api/users/${id(1,5)}/deactivation-preview`,{ headers:global })).status()).toBe(400);
  expect((await request.get(`/api/users/${id(1,2)}/deactivation-preview`,{ headers:owner })).status()).toBe(403);
  expect((await request.post(`/api/users/${id(1,2)}/reset-password`,{ headers:owner })).status()).toBe(403);
  expect((await request.delete(`/api/users/${id(1,2)}`,{ headers:global })).status()).toBe(404);
});

test('concurrent assignment and deactivation cannot leave a ticket on an inactive account',async ({ request }) => {
  const person=await create(request,'race'); const owner=await login(request);
  const card=await (await request.post(`/api/columns/${id(4,0)}/cards`,{ headers:owner,data:{ title:'Concurrent assignment' } })).json();
  const preview=await review(request,person.headers,person.user.id);
  const [deactivation,assignment]=await Promise.all([
    request.post(`/api/users/${person.user.id}/deactivate`,{ headers:person.headers,data:transfer(preview,id(1,2)) }),
    request.post(`/api/cards/${card.id}/assignees`,{ headers:owner,data:{ userId:person.user.id } }),
  ]);
  expect(deactivation.status()===200 && assignment.status()===201).toBe(false);
  if (deactivation.status()===200) {
    expect([400,403,404]).toContain(assignment.status());
    const updated=await (await request.get(`/api/cards/${card.id}`,{ headers:owner })).json(); expect(updated.assignees).toEqual([]);
  } else { expect(deactivation.status()).toBe(409); expect(assignment.status()).toBe(201); }
});

test('owner can transfer ownership and leave without deactivating their account',async ({ request }) => {
  const owner=await login(request), member=await login(request,'member');
  const board=await (await request.post('/api/boards',{ headers:owner,data:{ name:'Ownership transfer and leave' } })).json();
  await request.post(`/api/boards/${board.id}/members`,{ headers:owner,data:{ email:'member.test@example.com',role:'member' } });
  const preview=await review(request,owner,id(1,0),board.id);
  expect((await request.delete(`/api/boards/${board.id}/members/${id(1,0)}`,{ headers:owner,data:transfer(preview,id(1,2)) })).status()).toBe(204);
  expect((await request.get(`/api/boards/${board.id}`,{ headers:owner })).status()).toBe(403);
  const updated=await (await request.get(`/api/boards/${board.id}`,{ headers:member })).json(); expect(updated.ownerId).toBe(id(1,2));
  expect((await request.get('/api/auth/me',{ headers:owner })).status()).toBe(200);
});
