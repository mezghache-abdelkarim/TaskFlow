import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
export type StatusCategory = 'todo' | 'active' | 'done';

import { Board } from './Board';
import { Card } from './Card';

@Entity('columns')
export class BoardColumn {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  boardId!: string;

  @Column()
  name!: string;

  @Column({ type: 'varchar', default: 'todo' })
  statusCategory!: StatusCategory;

  @Column({ type: 'int' })
  position!: number;

  @Column({ type: 'varchar', nullable: true })
  color!: string | null;

  @ManyToOne(() => Board, (b) => b.columns, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'boardId' })
  board!: Board;

  @OneToMany(() => Card, (c) => c.column)
  cards!: Card[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
