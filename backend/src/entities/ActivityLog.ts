import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Board } from './Board';
import { Card } from './Card';
import { User } from './User';

@Entity('activity_logs')
export class ActivityLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  boardId!: string;

  @Column({ type: 'uuid', nullable: true })
  cardId!: string | null;

  @Column()
  userId!: string;

  @Column()
  action!: string;

  @Column({ type: 'jsonb', nullable: true })
  details!: Record<string, unknown> | null;

  @ManyToOne(() => Board, (b) => b.activities, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'boardId' })
  board!: Board;

  @ManyToOne(() => Card, (c) => c.activities, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'cardId' })
  card!: Card | null;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user!: User;

  @CreateDateColumn()
  createdAt!: Date;
}
