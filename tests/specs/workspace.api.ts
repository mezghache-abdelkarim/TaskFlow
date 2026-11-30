import { test,expect,type APIRequestContext } from '@playwright/test';
import { login,password,id } from './helpers';
async function account(request:APIRequestContext){const response=await request.post('/api/auth/register',{data:{name:'Workspace tester',email:`workspace-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,password}});expect(response.status()).toBe(201);const session=await response.json();return {...session,headers:{Authorization:`Bearer ${session.token}`}};}
test('admin directory is metadata-only and respects board membership capabilities',async({request})=>{
  const global=await login(request,'global');
  for(const role of ['owner','admin','member','viewer'])for(const path of ['overview','projects'])expect((await request.get(`/api/admin/${path}`,{headers:await login(request,role)})).status()).toBe(403);
  expect((await request.get('/api/admin/overview')).status()).toBe(401);
  const overview=await (await request.get('/api/admin/overview',{headers:global})).json();expect(overview.counts.activeUsers).toBeGreaterThan(5);expect(overview.counts.projects).toBeGreaterThan(1);expect(overview.activity.length).toBeLessThanOrEqual(20);
  const directory=await (await request.get('/api/admin/projects?search=Fixture',{headers:global})).json();expect(directory.items).toHaveLength(1);expect(directory.items[0]).toMatchObject({id:id(2,0),canOpen:false,canManageSettings:false});expect(directory.items[0].columns).toBeUndefined();expect(directory.items[0].members).toBeUndefined();
  expect((await request.get(`/api/boards/${id(2,0)}`,{headers:global})).status()).toBe(403);
  expect((await request.get('/api/admin/projects?ownerId=bad',{headers:global})).status()).toBe(400);
  const owner=await login(request);const board=await (await request.post('/api/boards',{headers:owner,data:{name:'Capability sandbox'}})).json();
  try{await request.post(`/api/boards/${board.id}/members`,{headers:owner,data:{email:'global.test@example.com',role:'viewer'}});
    let row=(await (await request.get('/api/admin/projects?search=Capability',{headers:global})).json()).items[0];expect(row).toMatchObject({canOpen:true,canManageSettings:false});
    expect((await request.put(`/api/boards/${board.id}`,{headers:global,data:{name:'Denied'}})).status()).toBe(403);
    await request.put(`/api/boards/${board.id}/members/${id(1,5)}`,{headers:owner,data:{role:'admin'}});
    row=(await (await request.get('/api/admin/projects?search=Capability',{headers:global})).json()).items[0];expect(row.canManageSettings).toBe(true);
  }finally{await request.delete(`/api/boards/${board.id}`,{headers:owner});}
});
test('My Tasks enforces identity, date boundaries, distinct assignment, pagination and membership',async({request})=>{
  const actor=await account(request),other=await account(request);const headers=actor.headers;
  const board=await (await request.post('/api/boards',{headers,data:{name:'My Tasks sandbox'}})).json();
  try{
    await request.post(`/api/boards/${board.id}/members`,{headers,data:{email:other.user.email,role:'member'}});
    const dates=['2026-06-14','2026-06-15','2026-06-21','2026-06-22',null,null];const cards=[];
    for(let n=0;n<6;n++){const card=await (await request.post(`/api/columns/${board.columns[n===5?3:0].id}/cards`,{headers,data:{title:`Boundary ${n}`}})).json();cards.push(card);await request.put(`/api/cards/${card.id}`,{headers,data:{dueDate:dates[n],priority:n===4?'urgent':'medium'}});await request.post(`/api/cards/${card.id}/assignees`,{headers,data:{userId:actor.user.id}});}
    await request.post(`/api/cards/${cards[0].id}/assignees`,{headers,data:{userId:other.user.id}});
    const query=async(q='')=>{const response=await request.get(`/api/me/tasks${q}`,{headers});expect(response.status()).toBe(200);return response.json();};
    const open=await query();expect(open.counts).toEqual({open:5,overdue:1,'due-soon':2,completed:1});expect(open.items.map((c:any)=>c.id)).toEqual(cards.slice(0,5).map(c=>c.id));
    expect((await query('?view=due-soon')).items.map((c:any)=>c.title)).toEqual(['Boundary 1','Boundary 2']);expect((await query('?view=completed')).items[0].title).toBe('Boundary 5');expect((await query('?priority=urgent')).total).toBe(1);expect((await query('?search=%25')).total).toBe(0);
    expect((await request.get(`/api/me/tasks?userId=${other.user.id}`,{headers})).status()).toBe(400);expect((await request.get(`/api/me/tasks?projectId=${id(2,1)}`,{headers})).status()).toBe(403);
    for(let n=0;n<16;n++){const card=await (await request.post(`/api/columns/${board.columns[0].id}/cards`,{headers,data:{title:`Page task ${n}`}})).json();await request.post(`/api/cards/${card.id}/assignees`,{headers,data:{userId:actor.user.id}});}
    expect((await query()).items).toHaveLength(20);expect((await query('?page=2')).items).toHaveLength(1);
    const preview=await (await request.get(`/api/boards/${board.id}/members/${other.user.id}/removal-preview`,{headers})).json();
    expect((await request.delete(`/api/boards/${board.id}/members/${other.user.id}`,{headers,data:{revision:preview.revision,transfers:preview.tasks.map((c:any)=>({cardId:c.id,userId:actor.user.id})),ownerships:[]}})).status()).toBe(204);
    const excluded=await (await request.get('/api/me/tasks',{headers:other.headers})).json();expect(excluded.total).toBe(0);expect(excluded.projects).toHaveLength(0);
  }finally{await request.delete(`/api/boards/${board.id}`,{headers});}
});
test('self profile is restricted and password change revokes old sessions while returning a working session',async({request})=>{
  const actor=await account(request),headers=actor.headers;
  for(const data of [{email:'hijack@example.com'},{accountRole:'global_admin'},{name:' '},{avatarColor:'red'},{}])expect((await request.patch('/api/me/profile',{headers,data})).status()).toBe(400);
  const response=await request.patch('/api/me/profile',{headers,data:{name:'Updated self',avatarColor:'#123456'}});expect(response.status()).toBe(200);const user=await response.json();expect(user).toMatchObject({id:actor.user.id,name:'Updated self',email:actor.user.email,avatarColor:'#123456'});for(const key of ['password','authVersion','temporaryPasswordExpiresAt'])expect(user[key]).toBeUndefined();
  expect((await request.post('/api/me/password',{headers,data:{currentPassword:'wrong',password:'NewPassword123!'}})).status()).toBe(400);expect((await request.get('/api/auth/me',{headers})).status()).toBe(200);
  for(const value of ['weak','lowercase123','A1a'+'é'.repeat(35)])expect((await request.post('/api/me/password',{headers,data:{currentPassword:password,password:value}})).status()).toBe(400);
  const fresh=await request.post('/api/me/password',{headers,data:{currentPassword:password,password:'NewPassword123!'}});expect(fresh.status()).toBe(200);const session=await fresh.json();expect(session.user.password).toBeUndefined();expect((await request.get('/api/auth/me',{headers})).status()).toBe(401);expect((await request.get('/api/auth/me',{headers:{Authorization:`Bearer ${session.token}`}})).status()).toBe(200);
  expect((await request.post('/api/auth/login',{data:{email:actor.user.email,password}})).status()).toBe(401);expect((await request.post('/api/auth/login',{data:{email:actor.user.email,password:'NewPassword123!'}})).status()).toBe(200);
});

test('temporary onboarding cannot use new workspace APIs',async({request})=>{
  const global=await login(request,'global');const created=await request.post('/api/users',{headers:global,data:{name:'Pending workspace',email:`pending-workspace-${Date.now()}@example.com`,memberships:[]}});expect(created.status()).toBe(201);const credentials=await created.json();const signed=await (await request.post('/api/auth/login',{data:{email:credentials.user.email,password:credentials.temporaryPassword}})).json();const headers={Authorization:`Bearer ${signed.token}`};
  expect((await request.get('/api/me/tasks',{headers})).status()).toBe(403);expect((await request.get('/api/admin/overview',{headers})).status()).toBe(403);expect((await request.patch('/api/me/profile',{headers,data:{name:'Bypass'}})).status()).toBe(403);expect((await request.post('/api/me/password',{headers,data:{currentPassword:credentials.temporaryPassword,password:'NewPassword123!'}})).status()).toBe(403);
});
