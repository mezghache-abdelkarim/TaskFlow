import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { auth } from '../middleware/auth';
import { ColumnService } from '../services/ColumnService';
import { requireRole } from '../middleware/authorization';

export const router = Router();

router.use(auth);

function p(val: string | string[]): string {
  return Array.isArray(val) ? val[0] : val;
}

const createColumnSchema = z.object({
  name: z.string().trim().min(1).max(100),
  statusCategory: z.enum(['todo', 'active', 'done']).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
});

const updateColumnSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  statusCategory: z.enum(['todo', 'active', 'done']).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
});

const reorderSchema = z.object({
  columnIds: z.array(z.string().uuid()),
});

// POST /api/boards/:boardId/columns
router.post('/boards/:boardId/columns', validate(createColumnSchema), async (req: Request, res: Response) => {
  const boardId = p(req.params.boardId);
  await requireRole(boardId, req.user!.id, ['owner', 'admin']);
  const { name, color, statusCategory } = req.body;
  const column = await ColumnService.createColumn(boardId, name, color, statusCategory);
  res.status(201).json(column);
});

// PUT /api/columns/:id
router.put('/columns/:id', validate(updateColumnSchema), async (req: Request, res: Response) => {
  const id = p(req.params.id);
  const column = await ColumnService.getColumn(id);
  await requireRole(column.boardId, req.user!.id, ['owner', 'admin']);
  const updated = await ColumnService.updateColumn(id, req.body);
  res.json(updated);
});

// DELETE /api/columns/:id
router.delete('/columns/:id', async (req: Request, res: Response) => {
  const id = p(req.params.id);
  const column = await ColumnService.getColumn(id);
  await requireRole(column.boardId, req.user!.id, ['owner', 'admin']);
  await ColumnService.deleteColumn(id);
  res.status(204).send();
});

// PUT /api/boards/:boardId/columns/reorder
router.put('/boards/:boardId/columns/reorder', validate(reorderSchema), async (req: Request, res: Response) => {
  const boardId = p(req.params.boardId);
  await requireRole(boardId, req.user!.id, ['owner', 'admin']);
  await ColumnService.reorderColumns(boardId, req.body.columnIds);
  res.json({ success: true });
});
