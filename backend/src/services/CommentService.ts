import { hydrateAuthors } from './history';
import { requireCardRole } from '../middleware/authorization';
import { AppDataSource } from '../config/database';
import { Comment } from '../entities/Comment';
import { ActivityService } from './ActivityService';
import { Card } from '../entities/Card';

const commentRepo = () => AppDataSource.getRepository(Comment);
const cardRepo = () => AppDataSource.getRepository(Card);

export class CommentService {
  static async getComments(cardId: string) {
    const rows = await commentRepo().find({
      where: { cardId },
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });
    await hydrateAuthors(rows, 'userId', 'user');
    return rows;
  }

  static async createComment(cardId: string, userId: string, content: string) {
    const card = await cardRepo().findOne({
      where: { id: cardId },
      relations: ['column'],
    });
    if (!card) {
      const err: any = new Error('Card not found');
      err.status = 404;
      throw err;
    }

    const comment = commentRepo().create({ cardId, userId, content });
    await commentRepo().save(comment);

    await ActivityService.log(card.column.boardId, userId, 'comment.created', cardId, {
      commentId: comment.id,
    });

    return commentRepo().findOne({
      where: { id: comment.id },
      relations: ['user'],
    });
  }

  static async updateComment(commentId: string, content: string, userId: string) {
    const comment = await commentRepo().findOne({ where: { id: commentId } });
    if (!comment) {
      const err: any = new Error('Comment not found');
      err.status = 404;
      throw err;
    }
    await requireCardRole(comment.cardId, userId, ['owner', 'admin', 'member']);
    if (comment.userId !== userId) {
      const err: any = new Error('You can only edit your own comments');
      err.status = 403;
      throw err;
    }
    comment.content = content;
    await commentRepo().save(comment);
    return commentRepo().findOne({
      where: { id: comment.id },
      relations: ['user'],
    });
  }

  static async deleteComment(commentId: string, userId: string) {
    const comment = await commentRepo().findOne({ where: { id: commentId } });
    if (!comment) {
      const err: any = new Error('Comment not found');
      err.status = 404;
      throw err;
    }
    await requireCardRole(comment.cardId, userId, ['owner', 'admin', 'member']);
    if (comment.userId !== userId) {
      const err: any = new Error('You can only delete your own comments');
      err.status = 403;
      throw err;
    }
    await commentRepo().remove(comment);
  }
}
