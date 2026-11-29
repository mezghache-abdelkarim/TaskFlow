export interface User {
  accountRole: 'user' | 'global_admin';
  deletedAt: string | null;
  mustChangePassword: boolean;
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  createdAt: string;
}

export interface Board {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  members?: BoardMember[];
  columns?: BoardColumn[];
  labels?: Label[];
  memberCount?: number;
  cardCount?: number;
}

export interface BoardMember {
  id: string;
  boardId: string;
  userId: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  user?: User;
  createdAt: string;
}

export interface BoardColumn {
  id: string;
  boardId: string;
  name: string;
  position: number;
  statusCategory: 'todo' | 'active' | 'done';
  color: string;
  cards?: Card[];
}

export interface Card {
  id: string;
  columnId: string;
  title: string;
  description: string | null;
  position: number;
  dueDate: string | null;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  createdBy?: User;
  assignees?: User[];
  labels?: Label[];
  comments?: Comment[];
  checklists?: Checklist[];
  commentCount?: number;
  checklistProgress?: { total: number; completed: number };
}

export interface Label {
  id: string;
  boardId: string;
  name: string;
  color: string;
}

export interface Comment {
  id: string;
  cardId: string;
  userId: string;
  content: string;
  user?: User;
  createdAt: string;
  updatedAt: string;
}

export interface Checklist {
  id: string;
  cardId: string;
  title: string;
  position: number;
  items?: ChecklistItem[];
}

export interface ChecklistItem {
  id: string;
  checklistId: string;
  title: string;
  isCompleted: boolean;
  position: number;
}

export interface ActivityLog {
  id: string;
  boardId: string;
  cardId: string | null;
  userId: string;
  action: string;
  details: Record<string, unknown> | null;
  user?: User;
  createdAt: string;
}
