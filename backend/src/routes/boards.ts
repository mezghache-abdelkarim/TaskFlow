import { PeopleService } from '../services/PeopleService';
import { transferSchema } from './users';
import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { auth } from '../middleware/auth';
import { BoardService } from '../services/BoardService';
import { LabelService } from '../services/LabelService';
import { ActivityService } from '../services/ActivityService';
import { requireMember, requireRole } from '../middleware/authorization';

export const router = Router();

// All board routes require auth
router.use(auth);

function p(val: string | string[]): string {
  return Array.isArray(val) ? val[0] : val;
}

const createBoardSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().max(500).nullable().optional(),
});

const updateBoardSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
});

const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(['admin', 'member', 'viewer']).default('member'),
});

const updateMemberSchema = z.object({
  role: z.enum(['admin', 'member', 'viewer']),
});

const createLabelSchema = z.object({
  name: z.string().trim().min(1).max(50),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

const updateLabelSchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

// GET /api/boards
router.get('/', async (req: Request, res: Response) => {
  const boards = await BoardService.getUserBoards(req.user!.id);
  res.json(boards);
});

// POST /api/boards
router.post('/', validate(createBoardSchema), async (req: Request, res: Response) => {
  const { name, description } = req.body;
  const board = await BoardService.createBoard(name, description || null, req.user!.id);
  res.status(201).json(board);
});

// GET /api/boards/:id
router.get('/:id', async (req: Request, res: Response) => {
  const id = p(req.params.id);
  await requireMember(id, req.user!.id);
  const board = await BoardService.getBoard(id);
  res.json(board);
});

// PUT /api/boards/:id
router.put('/:id', validate(updateBoardSchema), async (req: Request, res: Response) => {
  const id = p(req.params.id);
  await requireRole(id, req.user!.id, ['owner', 'admin']);
  const board = await BoardService.updateBoard(id, req.body);
  res.json(board);
});

// DELETE /api/boards/:id
router.delete('/:id', async (req: Request, res: Response) => {
  const id = p(req.params.id);
  await requireRole(id, req.user!.id, ['owner']);
  await BoardService.deleteBoard(id);
  res.status(204).send();
});

// GET /api/boards/:id/members
router.get('/:id/members', async (req: Request, res: Response) => {
  const id = p(req.params.id);
  await requireMember(id, req.user!.id);
  const members = await BoardService.getMembers(id);
  res.json(members);
});

// POST /api/boards/:id/members
router.post('/:id/members', validate(addMemberSchema), async (req: Request, res: Response) => {
  const id = p(req.params.id);
  await requireRole(id, req.user!.id, ['owner', 'admin']);
  const { email, role } = req.body;
  const member = await BoardService.addMember(id, email, role, req.user!.id);
  res.status(201).json(member);
});

// PUT /api/boards/:boardId/members/:userId
router.put('/:boardId/members/:userId', validate(updateMemberSchema), async (req: Request, res: Response) => {
  const boardId = p(req.params.boardId);
  const userId = p(req.params.userId);
  await requireRole(boardId, req.user!.id, ['owner']);
  const member = await BoardService.updateMemberRole(boardId, userId, req.body.role, req.user!.id);
  res.json(member);
});

// DELETE /api/boards/:boardId/members/:userId
router.get('/:boardId/members/:userId/removal-preview', async (req: Request, res: Response) => {
  res.json(await PeopleService.preview(req.user!.id, p(req.params.userId), p(req.params.boardId)));
});

router.delete('/:boardId/members/:userId', validate(transferSchema), async (req: Request, res: Response) => {
  const boardId = p(req.params.boardId);
  const userId = p(req.params.userId);
  await BoardService.removeMember(boardId, userId, req.user!.id, req.body);
  res.status(204).send();
});

// GET /api/boards/:id/activity
router.get('/:id/activity', async (req: Request, res: Response) => {
  const id = p(req.params.id);
  await requireMember(id, req.user!.id);
  const activity = await ActivityService.getBoardActivity(id);
  res.json(activity);
});

// GET /api/boards/:id/labels
router.get('/:id/labels', async (req: Request, res: Response) => {
  const id = p(req.params.id);
  await requireMember(id, req.user!.id);
  const labels = await LabelService.getLabels(id);
  res.json(labels);
});

// POST /api/boards/:id/labels
router.post('/:id/labels', validate(createLabelSchema), async (req: Request, res: Response) => {
  const id = p(req.params.id);
  await requireRole(id, req.user!.id, ['owner', 'admin', 'member']);
  const { name, color } = req.body;
  const label = await LabelService.createLabel(id, name, color);
  res.status(201).json(label);
});

// PUT /api/boards/:id/labels/:labelId
router.put('/:id/labels/:labelId', validate(updateLabelSchema), async (req: Request, res: Response) => {
  const id = p(req.params.id);
  const labelId = p(req.params.labelId);
  await requireRole(id, req.user!.id, ['owner', 'admin', 'member']);
  const label = await LabelService.updateLabel(id, labelId, req.body);
  res.json(label);
});

// DELETE /api/boards/:id/labels/:labelId
router.delete('/:id/labels/:labelId', async (req: Request, res: Response) => {
  const id = p(req.params.id);
  const labelId = p(req.params.labelId);
  await requireRole(id, req.user!.id, ['owner', 'admin']);
  await LabelService.deleteLabel(id, labelId);
  res.status(204).send();
});
