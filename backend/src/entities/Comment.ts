import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Card } from './Card';
import { User } from './User';

@Entity('comments')
export class Comment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  cardId!: string;

  @Column()
  userId!: string;

  @Column({ type: 'text' })
  content!: string;

  @ManyToOne(() => Card, (c) => c.comments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cardId' })
  card!: Card;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user!: User;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
