import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { auth } from '../middleware/auth';
import { ChecklistService } from '../services/ChecklistService';
import { requireCardRole } from '../middleware/authorization';

export const router = Router();

router.use(auth);

function p(val: string | string[]): string {
  return Array.isArray(val) ? val[0] : val;
}

const createChecklistSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

const updateChecklistSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

const createItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

const updateItemSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  isCompleted: z.boolean().optional(),
});

// POST /api/cards/:cardId/checklists
router.post('/cards/:cardId/checklists', validate(createChecklistSchema), async (req: Request, res: Response) => {
  await requireCardRole(p(req.params.cardId), req.user!.id, ['owner', 'admin', 'member']);
  const checklist = await ChecklistService.createChecklist(p(req.params.cardId), req.body.title);
  res.status(201).json(checklist);
});

// PUT /api/checklists/:id
router.put('/checklists/:id', validate(updateChecklistSchema), async (req: Request, res: Response) => {
  const cardId = await ChecklistService.getChecklistCardId(p(req.params.id));
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  const checklist = await ChecklistService.updateChecklist(p(req.params.id), req.body.title);
  res.json(checklist);
});

// DELETE /api/checklists/:id
router.delete('/checklists/:id', async (req: Request, res: Response) => {
  const cardId = await ChecklistService.getChecklistCardId(p(req.params.id));
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  await ChecklistService.deleteChecklist(p(req.params.id));
  res.status(204).send();
});

// POST /api/checklists/:id/items
router.post('/checklists/:id/items', validate(createItemSchema), async (req: Request, res: Response) => {
  const cardId = await ChecklistService.getChecklistCardId(p(req.params.id));
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  const item = await ChecklistService.createItem(p(req.params.id), req.body.title);
  res.status(201).json(item);
});

// PUT /api/checklist-items/:id
router.put('/checklist-items/:id', validate(updateItemSchema), async (req: Request, res: Response) => {
  const cardId = await ChecklistService.getItemCardId(p(req.params.id));
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  const item = await ChecklistService.updateItem(p(req.params.id), req.body);
  res.json(item);
});

// DELETE /api/checklist-items/:id
router.delete('/checklist-items/:id', async (req: Request, res: Response) => {
  const cardId = await ChecklistService.getItemCardId(p(req.params.id));
  await requireCardRole(cardId, req.user!.id, ['owner', 'admin', 'member']);
  await ChecklistService.deleteItem(p(req.params.id));
  res.status(204).send();
});
