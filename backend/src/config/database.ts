import { People1780000000002 } from '../migrations/1780000000002-People';
import { AccountAudit } from '../entities/AccountAudit';
import { Initial1780000000000 } from '../migrations/1780000000000-Initial';
import { TaskFlow1780000000001 } from '../migrations/1780000000001-TaskFlow';
import { DataSource } from 'typeorm';
import { env } from './env';
import { User } from '../entities/User';
import { Board } from '../entities/Board';
import { BoardMember } from '../entities/BoardMember';
import { BoardColumn } from '../entities/BoardColumn';
import { Card } from '../entities/Card';
import { Label } from '../entities/Label';
import { Comment } from '../entities/Comment';
import { Checklist } from '../entities/Checklist';
import { ChecklistItem } from '../entities/ChecklistItem';
import { ActivityLog } from '../entities/ActivityLog';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  username: env.DB_USER,
  password: env.DB_PASS,
  synchronize: false,
  migrations: [Initial1780000000000, TaskFlow1780000000001, People1780000000002],
  logging: false,
  entities: [
    User,
    AccountAudit,
    Board,
    BoardMember,
    BoardColumn,
    Card,
    Label,
    Comment,
    Checklist,
    ChecklistItem,
    ActivityLog,
  ],
});
