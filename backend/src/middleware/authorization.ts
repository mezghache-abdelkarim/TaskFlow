import { BoardService } from '../services/BoardService';
import { CardService } from '../services/CardService';
import { BoardRole } from '../entities/BoardMember';

export async function requireMember(boardId: string, userId: string): Promise<BoardRole> {
  const role = await BoardService.getMemberRole(boardId, userId);
  if (!role) {
    const err: any = new Error('Not a member of this board');
    err.status = 403;
    throw err;
  }
  return role;
}

export async function requireRole(boardId: string, userId: string, roles: BoardRole[]): Promise<BoardRole> {
  const role = await requireMember(boardId, userId);
  if (!roles.includes(role)) {
    const err: any = new Error('Insufficient permissions');
    err.status = 403;
    throw err;
  }
  return role;
}

export async function requireCardMember(cardId: string, userId: string): Promise<BoardRole> {
  const boardId = await CardService.getCardBoardId(cardId);
  return requireMember(boardId, userId);
}

export async function requireCardRole(cardId: string, userId: string, roles: BoardRole[]): Promise<BoardRole> {
  const boardId = await CardService.getCardBoardId(cardId);
  return requireRole(boardId, userId, roles);
}
