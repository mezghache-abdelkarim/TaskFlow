import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';
@Entity('account_audit')
export class AccountAudit {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ type: 'uuid' }) actorId!: string;
  @Column({ type: 'uuid' }) targetId!: string;
  @Column() action!: string;
  @Column({ type: 'jsonb', nullable: true }) details!: Record<string, unknown> | null;
  @CreateDateColumn() createdAt!: Date;
}
