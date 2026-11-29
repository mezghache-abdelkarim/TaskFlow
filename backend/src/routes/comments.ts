import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { auth } from '../middleware/auth';
import { CommentService } from '../services/CommentService';
import { requireCardMember, requireCardRole } from '../middleware/authorization';

export const router = Router();

router.use(auth);

function p(val: string | string[]): string {
  return Array.isArray(val) ? val[0] : val;
}

const createCommentSchema = z.object({
  content: z.string().trim().min(1).max(5000),
});

const updateCommentSchema = z.object({
  content: z.string().trim().min(1).max(5000),
});

// GET /api/cards/:cardId/comments
router.get('/cards/:cardId/comments', async (req: Request, res: Response) => {
  await requireCardMember(p(req.params.cardId), req.user!.id);
  const comments = await CommentService.getComments(p(req.params.cardId));
  res.json(comments);
});

// POST /api/cards/:cardId/comments
router.post('/cards/:cardId/comments', validate(createCommentSchema), async (req: Request, res: Response) => {
  await requireCardRole(p(req.params.cardId), req.user!.id, ['owner', 'admin', 'member']);
  const comment = await CommentService.createComment(
    p(req.params.cardId),
    req.user!.id,
    req.body.content,
  );
  res.status(201).json(comment);
});

// PUT /api/comments/:id
router.put('/comments/:id', validate(updateCommentSchema), async (req: Request, res: Response) => {
  const comment = await CommentService.updateComment(p(req.params.id), req.body.content, req.user!.id);
  res.json(comment);
});

// DELETE /api/comments/:id
router.delete('/comments/:id', async (req: Request, res: Response) => {
  await CommentService.deleteComment(p(req.params.id), req.user!.id);
  res.status(204).send();
});
