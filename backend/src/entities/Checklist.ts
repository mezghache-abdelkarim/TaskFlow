import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Card } from './Card';
import { ChecklistItem } from './ChecklistItem';

@Entity('checklists')
export class Checklist {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  cardId!: string;

  @Column()
  title!: string;

  @Column({ type: 'int' })
  position!: number;

  @ManyToOne(() => Card, (c) => c.checklists, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cardId' })
  card!: Card;

  @OneToMany(() => ChecklistItem, (i) => i.checklist, { cascade: true })
  items!: ChecklistItem[];
}
