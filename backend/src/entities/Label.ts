import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  ManyToMany,
  JoinColumn,
} from 'typeorm';
import { Board } from './Board';
import { Card } from './Card';

@Entity('labels')
export class Label {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  boardId!: string;

  @Column()
  name!: string;

  @Column()
  color!: string;

  @ManyToOne(() => Board, (b) => b.labels, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'boardId' })
  board!: Board;

  @ManyToMany(() => Card, (c) => c.labels)
  cards!: Card[];
}
