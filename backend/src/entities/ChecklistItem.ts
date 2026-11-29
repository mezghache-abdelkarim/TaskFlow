import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Checklist } from './Checklist';

@Entity('checklist_items')
export class ChecklistItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  checklistId!: string;

  @Column()
  title!: string;

  @Column({ type: 'boolean', default: false })
  isCompleted!: boolean;

  @Column({ type: 'int' })
  position!: number;

  @ManyToOne(() => Checklist, (c) => c.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'checklistId' })
  checklist!: Checklist;
}
