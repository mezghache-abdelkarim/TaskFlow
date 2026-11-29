import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { auth } from '../middleware/auth';
import { CardService } from '../services/CardService';
import { ActivityService } from '../services/ActivityService';
import { ColumnService } from '../services/ColumnService';
import { requireRole, requireCardRole, requireCardMember } from '../middleware/authorization';

export const router = Router();

router.use(auth);

function p(val: string | string[]): string {
  return Array.isArray(val) ? val[0] : val;
}

const createCardSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

const updateCardSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(10000).nullable().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v, 'Invalid date').nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
});

const moveCardSchema = z.object({
  columnId: z.string().uuid(),
  position: z.number().int().min(0),
});

const reorderCardsSchema = z.object({
  cardIds: z.array(z.string().uuid()),
});

const assigneeSchema = z.object({
  userId: z.string().uuid(),
});

const labelSchema = z.object({
  labelId: z.string().uuid(),
});

// POST /api/columns/:columnId/cards
router.post('/columns/:columnId/cards', validate(createCardSchema), async (req: Request, res: Response) => {
  const columnId = p(req.params.columnId);
  const column = await ColumnService.getColumn(columnId);
  await requireRole(column.boardId, req.user!.id, ['owner', 'admin', 'member']);
  const card = await CardService.createCard(columnId, req.body.title, req.user!.id);
  res.status(201).json(card);
});

// GET /api/cards/:id
router.get('/cards/:id', async (req: Request, res: Response) => {
  const cardId = p(req.params.id);
  await requireCardMember(cardId, req.user!.id);
  const card = await CardService.getCard(cardId);
  res.json(card);
});

// PUT /api/cards/:id
router.put('/cards/:id', validate(updateCardSchema), async (req: Request, res: Response) => {
  const cardId = p(req.params.id);
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  const card = await CardService.updateCard(cardId, req.body, req.user!.id);
  res.json(card);
});

// DELETE /api/cards/:id
router.delete('/cards/:id', async (req: Request, res: Response) => {
  const cardId = p(req.params.id);
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  await CardService.deleteCard(cardId);
  res.status(204).send();
});

// PUT /api/cards/:id/move
router.put('/cards/:id/move', validate(moveCardSchema), async (req: Request, res: Response) => {
  const cardId = p(req.params.id);
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  const { columnId, position } = req.body;
  const card = await CardService.moveCard(cardId, columnId, position, req.user!.id);
  res.json(card);
});

// PUT /api/columns/:columnId/cards/reorder
router.put('/columns/:columnId/cards/reorder', validate(reorderCardsSchema), async (req: Request, res: Response) => {
  const columnId = p(req.params.columnId);
  const column = await ColumnService.getColumn(columnId);
  await requireRole(column.boardId, req.user!.id, ['owner', 'admin', 'member']);
  await CardService.reorderCards(columnId, req.body.cardIds);
  res.json({ success: true });
});

// POST /api/cards/:id/assignees
router.post('/cards/:id/assignees', validate(assigneeSchema), async (req: Request, res: Response) => {
  const cardId = p(req.params.id);
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  const card = await CardService.addAssignee(cardId, req.body.userId, req.user!.id);
  res.status(201).json(card);
});

// DELETE /api/cards/:id/assignees/:userId
router.delete('/cards/:id/assignees/:userId', async (req: Request, res: Response) => {
  const cardId = p(req.params.id);
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  const card = await CardService.removeAssignee(cardId, p(req.params.userId), req.user!.id);
  res.json(card);
});

// POST /api/cards/:id/labels
router.post('/cards/:id/labels', validate(labelSchema), async (req: Request, res: Response) => {
  const cardId = p(req.params.id);
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  const card = await CardService.addLabel(cardId, req.body.labelId);
  res.status(201).json(card);
});

// DELETE /api/cards/:id/labels/:labelId
router.delete('/cards/:id/labels/:labelId', async (req: Request, res: Response) => {
  const cardId = p(req.params.id);
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  const card = await CardService.removeLabel(cardId, p(req.params.labelId));
  res.json(card);
});

// GET /api/cards/:id/activity
router.get('/cards/:id/activity', async (req: Request, res: Response) => {
  const cardId = p(req.params.id);
  await requireCardMember(cardId, req.user!.id);
  const activity = await ActivityService.getCardActivity(cardId);
  res.json(activity);
});
