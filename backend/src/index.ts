import { adminRouter, meRouter } from './routes/workspace';
import { router as usersRouter } from './routes/users';
import 'reflect-metadata';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { AppDataSource } from './config/database';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { router as authRouter } from './routes/auth';
import { router as boardsRouter } from './routes/boards';
import { router as columnsRouter } from './routes/columns';
import { router as cardsRouter } from './routes/cards';
import { router as commentsRouter } from './routes/comments';
import { router as checklistsRouter } from './routes/checklists';
import { router as analyticsRouter } from './routes/analytics';
import { validateIds } from './middleware/validation';

async function bootstrap() {
  try {
    await AppDataSource.initialize();
    console.log('Database connected');

    const app = express();

    app.set('trust proxy', env.TRUST_PROXY);
    app.use(helmet());
    app.use('/api', validateIds);

    const corsOriginFn = (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin || env.CORS_ORIGIN.split(',').includes(origin)) {
        callback(null, true);
      } else {
        callback(Object.assign(new Error('Not allowed by CORS'), { status: 403 }));
      }
    };
    app.use(cors({ origin: corsOriginFn, credentials: true }));

    app.use(express.json({ limit: '1mb' }));

    const globalLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: env.NODE_ENV === 'test' ? 10000 : 1000,
      skip: req => req.path === '/health',
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests, please try again later' },
    });
    app.use('/api', globalLimiter);

    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: env.NODE_ENV === 'test' ? 10000 : 10,
      skipSuccessfulRequests: true,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many auth attempts, please try again later' },
    });

    // Health check
    app.get('/api/health', async (_req, res) => {
      await AppDataSource.query('SELECT 1');
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });

    // Mount routes
    app.use(['/api/auth/login', '/api/auth/register'], authLimiter);
    app.use('/api/auth', authRouter);
    app.use('/api/analytics', analyticsRouter);
    app.use('/api/admin', adminRouter);
    app.use('/api/me', meRouter);
    app.use('/api/users', usersRouter);
    app.use('/api/boards', boardsRouter);
    app.use('/api', columnsRouter);
    app.use('/api', cardsRouter);
    app.use('/api', commentsRouter);
    app.use('/api', checklistsRouter);

    // Error handler (must be last)
    app.use(errorHandler);

    app.listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

bootstrap();
