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
import { User } from './User';
import { BoardMember } from './BoardMember';
import { BoardColumn } from './BoardColumn';
import { Label } from './Label';
import { ActivityLog } from './ActivityLog';

@Entity('boards')
export class Board {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column()
  ownerId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'ownerId' })
  owner!: User;

  @OneToMany(() => BoardMember, (m) => m.board)
  members!: BoardMember[];

  @OneToMany(() => BoardColumn, (c) => c.board)
  columns!: BoardColumn[];

  @OneToMany(() => Label, (l) => l.board)
  labels!: Label[];

  @OneToMany(() => ActivityLog, (a) => a.board)
  activities!: ActivityLog[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
