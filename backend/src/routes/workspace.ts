import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { auth } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { WorkspaceService } from '../services/WorkspaceService';
import { env } from '../config/env';
export const adminRouter=Router(), meRouter=Router();
adminRouter.use(auth); meRouter.use(auth);
const page=z.coerce.number().int().min(1).max(100000).optional();
function query<T>(schema:z.ZodType<T>,raw:unknown):T { const result=schema.safeParse(raw); if (!result.success) throw Object.assign(new Error('Invalid filters'),{status:400}); return result.data; }
adminRouter.get('/overview',async(req,res) => res.json(await WorkspaceService.adminOverview(req.user!.id)));
adminRouter.get('/projects',async(req,res) => res.json(await WorkspaceService.adminProjects(req.user!.id,query(z.object({ search:z.string().trim().max(100).optional(),ownerId:z.string().uuid().optional(),page }).strict(),req.query))));
meRouter.get('/tasks',async(req,res) => res.json(await WorkspaceService.tasks(req.user!.id,query(z.object({view:z.enum(['open','overdue','due-soon','completed']).optional(),projectId:z.string().uuid().optional(),search:z.string().trim().max(100).optional(),priority:z.enum(['low','medium','high','urgent']).optional(),page}).strict(),req.query))));
meRouter.patch('/profile',validate(z.object({name:z.string().trim().min(1).max(100).optional(),avatarColor:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()}).strict().refine(v => Object.keys(v).length>0)),async(req,res) => res.json(await WorkspaceService.profile(req.user!.id,req.body)));
const passwordLimiter=rateLimit({windowMs:15*60*1000,max:env.NODE_ENV==='test'?10000:10,keyGenerator:req => req.user!.id,skipSuccessfulRequests:true,standardHeaders:true,legacyHeaders:false,message:{error:'Too many password attempts. Try again later.'}});
meRouter.post('/password',passwordLimiter,validate(z.object({currentPassword:z.string().min(1).max(1024),password:z.string().min(8).refine(v => Buffer.byteLength(v)<=72,'Password must be at most 72 UTF-8 bytes').regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,'Use uppercase, lowercase, and a number')}).strict()),async(req,res) => res.json(await WorkspaceService.password(req.user!.id,req.body.currentPassword,req.body.password)));
