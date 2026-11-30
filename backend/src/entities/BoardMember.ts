import {
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Board } from './Board';
import { User } from './User';

export type BoardRole = 'owner' | 'admin' | 'member' | 'viewer';

@Entity('board_members')
@Unique(['boardId', 'userId'])
export class BoardMember {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  boardId!: string;

  @Column()
  userId!: string;

  @Column({ type: 'varchar', default: 'member' })
  role!: BoardRole;

  @ManyToOne(() => Board, (b) => b.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'boardId' })
  board!: Board;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user!: User;

  @DeleteDateColumn({ type: 'timestamp', nullable: true })
  deletedAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;
}
