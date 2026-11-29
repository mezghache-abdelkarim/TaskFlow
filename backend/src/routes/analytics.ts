import { Router } from 'express';
import { z } from 'zod';
import { auth } from '../middleware/auth';
import { requireMember } from '../middleware/authorization';
import { AnalyticsService } from '../services/AnalyticsService';
export const router = Router();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v);
const query = z.object({ boardId: z.string().uuid().optional(), from: date.optional(), to: date.optional() })
  .refine(v => Boolean(v.from) === Boolean(v.to) && (!v.from || v.from <= v.to!), 'Provide an ordered pair of dates');
router.get('/', auth, async (req, res) => {
  const result = query.safeParse(req.query);
  if (!result.success) throw Object.assign(new Error('Invalid analytics filters'), { status: 400 });
  if (result.data.boardId) await requireMember(result.data.boardId, req.user!.id);
  res.json(await AnalyticsService.get(req.user!.id, result.data));
});
