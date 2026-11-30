import {
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ unique: true })
  email!: string;

  @Column({ select: false })
  password!: string;

  @Column()
  avatarColor!: string;

  @Column({ type: 'varchar', default: 'user' })
  accountRole!: 'user' | 'global_admin';

  @DeleteDateColumn({ type: 'timestamp', nullable: true })
  deletedAt!: Date | null;

  @Column({ default: false })
  mustChangePassword!: boolean;

  @Column({ type: 'timestamp', nullable: true, select: false })
  temporaryPasswordExpiresAt!: Date | null;

  @Column({ default: 0, select: false })
  authVersion!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
