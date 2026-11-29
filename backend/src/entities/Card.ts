import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  ManyToMany,
  OneToMany,
  JoinColumn,
  JoinTable,
} from 'typeorm';
import { BoardColumn } from './BoardColumn';
import { User } from './User';
import { Label } from './Label';
import { Comment } from './Comment';
import { Checklist } from './Checklist';
import { ActivityLog } from './ActivityLog';

export type CardPriority = 'low' | 'medium' | 'high' | 'urgent';

@Entity('cards')
export class Card {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  columnId!: string;

  @Column()
  title!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'int' })
  position!: number;

  @Column({ type: 'timestamp', nullable: true })
  dueDate!: Date | null;

  @Column({ type: 'varchar', default: 'medium' })
  priority!: CardPriority;

  @Column()
  createdById!: string;

  @ManyToOne(() => BoardColumn, (c) => c.cards, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'columnId' })
  column!: BoardColumn;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'createdById' })
  createdBy!: User;

  @ManyToMany(() => User)
  @JoinTable({ name: 'card_assignees' })
  assignees!: User[];

  @ManyToMany(() => Label, (l) => l.cards)
  @JoinTable({ name: 'card_labels' })
  labels!: Label[];

  @OneToMany(() => Comment, (c) => c.card)
  comments!: Comment[];

  @OneToMany(() => Checklist, (c) => c.card)
  checklists!: Checklist[];

  @OneToMany(() => ActivityLog, (a) => a.card)
  activities!: ActivityLog[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
