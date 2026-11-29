import { Request, Response, NextFunction } from 'express';

export const errorHandler = (err: any, _req: Request, res: Response, _next: NextFunction) => {
  const status = err.code === '23505' ? 409 : err.status || err.statusCode || 500;
  const message = status >= 500 ? 'Internal Server Error' : err.code === '23505' ? 'Record already exists' : err.message || 'Request failed';

  if (status === 500) {
    console.error('Internal error:', err);
  }

  res.status(status).json({
    error: message,
    ...(err.errors ? { details: err.errors } : {}),
  });
};
