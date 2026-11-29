import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema } from 'zod';

export const validate = (schema: ZodSchema) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const err: any = new Error('Validation failed');
      err.status = 400;
      err.errors = result.error.flatten().fieldErrors;
      throw err;
    }
    req.body = result.data;
    next();
  };
};

// Validate UUID path segments before they reach PostgreSQL.
export const validateIds = (req: Request, _res: Response, next: NextFunction) => {
  const segments = req.path.split('/').filter(Boolean);
  const resources = ['users', 'boards', 'columns', 'cards', 'comments', 'checklists', 'checklist-items', 'members', 'labels', 'assignees'];
  for (let i = 0; i < segments.length - 1; i++) {
    if (segments[i] === 'users' && segments[i + 1] === 'projects') continue;
    if (['cards', 'columns'].includes(segments[i]) && segments[i + 1] === 'reorder') continue;
    if (resources.includes(segments[i]) && !z.string().uuid().safeParse(segments[i + 1]).success) {
      throw Object.assign(new Error('Invalid resource ID'), { status: 400 });
    }
  }
  next();
};
