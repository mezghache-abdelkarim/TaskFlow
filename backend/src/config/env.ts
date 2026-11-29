import { z } from 'zod';

const parsed = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DB_HOST: z.string().min(1).default('db'),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASS: z.string().min(12),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  CORS_ORIGIN: z.string().default('http://localhost:3003'),
  TRUST_PROXY: z.coerce.number().int().min(0).max(1).default(1),
}).safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid environment variables: ${parsed.error.issues.map(i => i.path.join('.')).join(', ')}`);
export const env = parsed.data;
export function now(): Date {
  return env.NODE_ENV === 'test' ? new Date('2026-06-15T12:00:00.000Z') : new Date();
}
