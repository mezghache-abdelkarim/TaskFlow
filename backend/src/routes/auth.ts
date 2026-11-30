import { publicUser } from '../services/identity';
import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { auth } from '../middleware/auth';
import { AuthService } from '../services/AuthService';

export const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).refine(v => Buffer.byteLength(v) <= 72, 'Password must be at most 72 UTF-8 bytes').regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
    'Password must contain at least one uppercase letter, one lowercase letter, and one number',
  ),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

router.post('/register', validate(registerSchema), async (req: Request, res: Response) => {
  const { name, email, password } = req.body;
  const result = await AuthService.register(name, email, password);
  res.status(201).json(result);
});

router.post('/login', validate(loginSchema), async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const result = await AuthService.login(email, password);
  res.json(result);
});

router.get('/me', auth, async (req: Request, res: Response) => {
  res.json(publicUser(req.user!));
});

router.post('/complete-password', auth, validate(z.object({ password: registerSchema.shape.password })), async (req, res) => {
  res.json(await AuthService.completePassword(req.user!.id, req.body.password));
});
