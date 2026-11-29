import type {
  User, Board, BoardColumn, Card, Label, Comment, Checklist,
  ChecklistItem, BoardMember, ActivityLog,
} from '../types';

const API_BASE = '/api';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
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
    window.dispatchEvent(new CustomEvent('taskflow:error', { detail: message }));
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
};

// Boards
export const boardsApi = {
  list: () => request<Board[]>('/boards'),
  get: (id: string) => request<Board>(`/boards/${id}`),
  create: (data: { name: string; description?: string }) =>
    request<Board>('/boards', { method: 'POST', body: JSON.stringify(data) }),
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
  remove: (boardId: string, memberId: string) =>
    request<void>(`/boards/${boardId}/members/${memberId}`, { method: 'DELETE' }),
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
