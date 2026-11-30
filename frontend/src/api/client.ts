import type {
  User, Board, BoardColumn, Card, Label, Comment, Checklist,
  ChecklistItem, BoardMember, ActivityLog,
} from '../types';

const API_BASE = '/api';

async function request<T>(path: string, options: RequestInit = {}, inline = false): Promise<T> {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 && !['/auth/login', '/auth/register'].includes(path)) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    const message = body.message || body.error || `Request failed: ${res.status}`;
    if (!inline) window.dispatchEvent(new CustomEvent('taskflow:error', { detail: message }));
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (name: string, email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  me: () => request<User>('/auth/me'),
  completePassword: (password: string) => request<{ token: string; user: User }>('/auth/complete-password', { method: 'POST', body: JSON.stringify({ password }) }),
};

// Boards
export const boardsApi = {
  list: () => request<Board[]>('/boards'),
  get: (id: string) => request<Board>(`/boards/${id}`),
  create: (data: { name: string; description?: string }) =>
    request<Board>('/boards', { method: 'POST', body: JSON.stringify(data) }, true),
  update: (id: string, data: Partial<Pick<Board, 'name' | 'description'>>) =>
    request<Board>(`/boards/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) =>
    request<void>(`/boards/${id}`, { method: 'DELETE' }),
};

// Columns
export const columnsApi = {
  create: (boardId: string, data: { name: string; color?: string; statusCategory?: BoardColumn['statusCategory'] }) =>
    request<BoardColumn>(`/boards/${boardId}/columns`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (boardId: string, columnId: string, data: Partial<Pick<BoardColumn, 'name' | 'color' | 'statusCategory'>>) =>
    request<BoardColumn>(`/columns/${columnId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  delete: (boardId: string, columnId: string) =>
    request<void>(`/columns/${columnId}`, { method: 'DELETE' }),
  reorder: (boardId: string, columnIds: string[]) =>
    request<void>(`/boards/${boardId}/columns/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ columnIds }),
    }),
};

// Cards
export const cardsApi = {
  create: (columnId: string, data: { title: string }) =>
    request<Card>(`/columns/${columnId}/cards`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  get: (cardId: string) =>
    request<Card>(`/cards/${cardId}`),
  update: (cardId: string, data: Partial<Pick<Card, 'title' | 'description' | 'priority' | 'dueDate'>>) =>
    request<Card>(`/cards/${cardId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  delete: (cardId: string) =>
    request<void>(`/cards/${cardId}`, { method: 'DELETE' }),
  move: (cardId: string, targetColumnId: string, position: number) =>
    request<Card>(`/cards/${cardId}/move`, {
      method: 'PUT',
      body: JSON.stringify({ columnId: targetColumnId, position }),
    }),
  reorder: (columnId: string, cardIds: string[]) =>
    request<void>(`/columns/${columnId}/cards/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ cardIds }),
    }),
  addAssignee: (cardId: string, userId: string) =>
    request<void>(`/cards/${cardId}/assignees`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  removeAssignee: (cardId: string, userId: string) =>
    request<void>(`/cards/${cardId}/assignees/${userId}`, { method: 'DELETE' }),
  addLabel: (cardId: string, labelId: string) =>
    request<void>(`/cards/${cardId}/labels`, {
      method: 'POST',
      body: JSON.stringify({ labelId }),
    }),
  removeLabel: (cardId: string, labelId: string) =>
    request<void>(`/cards/${cardId}/labels/${labelId}`, { method: 'DELETE' }),
};

// Labels
export const labelsApi = {
  create: (boardId: string, data: { name: string; color: string }) =>
    request<Label>(`/boards/${boardId}/labels`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (boardId: string, labelId: string, data: Partial<Pick<Label, 'name' | 'color'>>) =>
    request<Label>(`/boards/${boardId}/labels/${labelId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  delete: (boardId: string, labelId: string) =>
    request<void>(`/boards/${boardId}/labels/${labelId}`, { method: 'DELETE' }),
};

// Comments
export const commentsApi = {
  list: (cardId: string) =>
    request<Comment[]>(`/cards/${cardId}/comments`),
  create: (cardId: string, content: string) =>
    request<Comment>(`/cards/${cardId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  update: (commentId: string, content: string) =>
    request<Comment>(`/comments/${commentId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    }),
  delete: (commentId: string) =>
    request<void>(`/comments/${commentId}`, { method: 'DELETE' }),
};

// Checklists
export const checklistsApi = {
  create: (cardId: string, title: string) =>
    request<Checklist>(`/cards/${cardId}/checklists`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
  update: (checklistId: string, title: string) =>
    request<Checklist>(`/checklists/${checklistId}`, {
      method: 'PUT',
      body: JSON.stringify({ title }),
    }),
  delete: (checklistId: string) =>
    request<void>(`/checklists/${checklistId}`, { method: 'DELETE' }),
  addItem: (checklistId: string, title: string) =>
    request<ChecklistItem>(`/checklists/${checklistId}/items`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
  updateItem: (itemId: string, data: Partial<Pick<ChecklistItem, 'title' | 'isCompleted'>>) =>
    request<ChecklistItem>(`/checklist-items/${itemId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteItem: (itemId: string) =>
    request<void>(`/checklist-items/${itemId}`, { method: 'DELETE' }),
};

// Members
export const membersApi = {
  list: (boardId: string) =>
    request<BoardMember[]>(`/boards/${boardId}/members`),
  invite: (boardId: string, email: string, role: string) =>
    request<BoardMember>(`/boards/${boardId}/members`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    }),
  updateRole: (boardId: string, memberId: string, role: string) =>
    request<BoardMember>(`/boards/${boardId}/members/${memberId}`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    }),
  remove: (boardId: string, memberId: string, review: TransferPayload) =>
    request<void>(`/boards/${boardId}/members/${memberId}`, { method: 'DELETE', body: JSON.stringify(review) }),
};

// Activity
export const activityApi = {
  list: (boardId: string, cardId?: string) => {
    return request<ActivityLog[]>(cardId ? `/cards/${cardId}/activity` : `/boards/${boardId}/activity`);
  },
};

export interface Analytics {
  asOf: string;
  filters: { boardId: string | null; from: string | null; to: string | null };
  summary: { total: number; completed: number; active: number; todo: number; overdue: number; completionRate: number };
  statusDistribution: { status: string; count: number }[];
  priorityDistribution: { priority: string; count: number }[];
  workload: { id: string | null; name: string; count: number }[];
  projects: { id: string; name: string; total: number; completed: number; completionRate: number }[];
}
export const analyticsApi = {
  get: (filters: { boardId?: string; from?: string; to?: string }) => request<Analytics>(`/analytics?${new URLSearchParams(Object.entries(filters).filter(([, value]) => Boolean(value)))}`),
};

export interface ManagedProject { id: string; name: string; ownerId: string; role?: BoardMember['role']; deletedAt?: string | null; createdAt?: string; }
export interface PeopleList { items: (User & { projectCount: number; openTasks: number })[]; total: number; page: number; pageSize: number; projects: ManagedProject[]; }
export interface PersonProfile {
  user: User; projects: ManagedProject[];
  summary: { total: number; todo: number; active: number; completed: number; overdue: number };
  tasks: { id: string; title: string; priority: string; dueDate: string | null; boardId: string; projectName: string; statusCategory: string; canOpen: boolean }[];
  taskTotal: number; tasksPage: number; pageSize: number; canEdit: boolean;
  activity: { id: string; action: string; createdAt: string; projectName: string }[];
  audit: { id: string; action: string; createdAt: string; details: Record<string, unknown> }[];
}
export interface TransferPreview {
  revision: string; user: User;
  projects: ManagedProject[];
  candidates: { boardId: string; userId: string; name: string; email: string; role: string }[];
  tasks: { id: string; title: string; boardId: string; statusCategory: string; assigneeIds: string[] }[];
}
export interface TransferPayload { revision: string; transfers: { cardId: string; userId: string }[]; ownerships: { boardId: string; userId: string }[]; }
export interface AccessCredentials { user: User; temporaryPassword: string; expiresAt: string; }
const params = (filters: Record<string, string | number | undefined>) => new URLSearchParams(Object.entries(filters).filter(([,v]) => v !== undefined && v !== '').map(([k,v]) => [k,String(v)]));
export const peopleApi = {
  projects: () => request<ManagedProject[]>('/users/projects'),
  list: (filters: Record<string,string | number | undefined>) => request<PeopleList>(`/users?${params(filters)}`),
  profile: (id: string, filters: Record<string,string | number | undefined> = {}) => request<PersonProfile>(`/users/${id}?${params(filters)}`),
  create: (data: { name: string; email: string; avatarColor: string; memberships: { boardId: string; role: string }[] }) => request<AccessCredentials>('/users', { method: 'POST', body: JSON.stringify(data) }),
  edit: (id: string, data: { name: string; email: string; avatarColor: string }) => request<User>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  preview: (id: string, boardId?: string) => request<TransferPreview>(boardId ? `/boards/${boardId}/members/${id}/removal-preview` : `/users/${id}/deactivation-preview`),
  transfer: (id: string, data: TransferPayload, boardId?: string) => request<{ transferredTasks: number; transferredProjects: number }>(boardId ? `/boards/${boardId}/members/${id}` : `/users/${id}/deactivate`, { method: boardId ? 'DELETE' : 'POST', body: JSON.stringify(data) }),
  enroll: (id: string, boardId: string, role: string) => request(`/users/${id}/memberships`, { method: 'POST', body: JSON.stringify({ boardId,role }) }),
  restore: (id: string) => request<AccessCredentials>(`/users/${id}/restore`, { method: 'POST' }),
  resetPassword: (id: string) => request<AccessCredentials>(`/users/${id}/reset-password`, { method: 'POST' }),
};

export interface AdminProject {
  id:string; name:string; description:string|null; ownerId:string; ownerName:string;
  createdAt:string; memberCount:number; cardCount:number; canOpen:boolean; canManageSettings:boolean;
}
export interface AdminOverview {
  counts:{activeUsers:number;inactiveUsers:number;projects:number;awaitingPasswordSetup:number};
  activity:{id:string;action:string;createdAt:string;actorName:string;targetName:string;targetId:string}[];
}
export interface MyTask {
  id:string;title:string;priority:Card['priority'];dueDate:string|null;statusCategory:BoardColumn['statusCategory'];boardId:string;projectName:string;role:BoardMember['role'];
}
export interface MyTasksResult {
  items:MyTask[];counts:Record<'open'|'overdue'|'due-soon'|'completed',number>;total:number;page:number;pageSize:number;
  projects:{id:string;name:string}[];asOf:string;
}
export const workspaceApi={
  overview:() => request<AdminOverview>('/admin/overview',{},true),
  projects:(filters:Record<string,string|number|undefined>) => request<{items:AdminProject[];total:number;page:number;pageSize:number;owners:{id:string;name:string}[]}>(`/admin/projects?${params(filters)}`,{},true),
  tasks:(filters:Record<string,string|number|undefined>) => request<MyTasksResult>(`/me/tasks?${params(filters)}`,{},true),
  profile:(data:{name:string;avatarColor:string}) => request<User>('/me/profile',{method:'PATCH',body:JSON.stringify(data)},true),
  password:(currentPassword:string,password:string) => request<{user:User;token:string}>('/me/password',{method:'POST',body:JSON.stringify({currentPassword,password})},true),
};
