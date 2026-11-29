import { Router } from 'express';
import { z } from 'zod';
import { auth } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { PeopleService } from '../services/PeopleService';
export const router = Router();
router.use(auth);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v);
const filters = z.object({ projectId: z.string().uuid().optional(), status: z.enum(['active','inactive','all']).optional(), search: z.string().max(100).optional(), page: z.coerce.number().int().min(1).max(100000).optional(), tasksPage: z.coerce.number().int().min(1).max(100000).optional(), taskStatus: z.enum(['todo','active','done']).optional(), priority: z.enum(['low','medium','high','urgent']).optional(), dueFrom: date.optional(), dueTo: date.optional() }).refine(v => !v.dueFrom || !v.dueTo || v.dueFrom <= v.dueTo);
const identity = { name: z.string().trim().min(1).max(100), email: z.string().trim().toLowerCase().email(), avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/) };
export const transferSchema = z.object({ revision: z.string().regex(/^[a-f0-9]{64}$/), transfers: z.array(z.object({ cardId: z.string().uuid(), userId: z.string().uuid() }).strict()).max(10000), ownerships: z.array(z.object({ boardId: z.string().uuid(), userId: z.string().uuid() }).strict()).max(1000) }).strict();
function query(raw: unknown) { const result = filters.safeParse(raw); if (!result.success) throw Object.assign(new Error('Invalid people filters'), { status: 400 }); return result.data; }
const param = (value: string | string[]) => Array.isArray(value) ? value[0] : value;
router.get('/projects', async (req,res) => res.json(await PeopleService.projects(req.user!.id)));
router.get('/', async (req,res) => res.json(await PeopleService.list(req.user!.id,query(req.query))));
router.post('/', validate(z.object({ ...identity, avatarColor: identity.avatarColor.default('#4F46E5'), memberships: z.array(z.object({ boardId: z.string().uuid(), role: z.enum(['admin','member','viewer']) }).strict()).max(100).default([]) }).strict()), async (req,res) => res.status(201).json(await PeopleService.create(req.user!.id,req.body)));
router.get('/:id', async (req,res) => res.json(await PeopleService.profile(req.user!.id,param(req.params.id),query(req.query))));
router.patch('/:id', validate(z.object(identity).partial().strict().refine(v => Object.keys(v).length > 0)), async (req,res) => res.json(await PeopleService.edit(req.user!.id,param(req.params.id),req.body)));
router.get('/:id/deactivation-preview', async (req,res) => res.json(await PeopleService.preview(req.user!.id,param(req.params.id))));
router.post('/:id/deactivate', validate(transferSchema), async (req,res) => res.json(await PeopleService.transfer(req.user!.id,param(req.params.id),req.body)));
router.post('/:id/restore', async (req,res) => res.json(await PeopleService.issueAccess(req.user!.id,param(req.params.id),true)));
router.post('/:id/reset-password', async (req,res) => res.json(await PeopleService.issueAccess(req.user!.id,param(req.params.id))));

router.post('/:id/memberships', validate(z.object({ boardId: z.string().uuid(), role: z.enum(['admin','member','viewer']) }).strict()), async (req,res) => res.status(201).json(await PeopleService.enroll(req.user!.id,param(req.params.id),req.body.boardId,req.body.role)));
