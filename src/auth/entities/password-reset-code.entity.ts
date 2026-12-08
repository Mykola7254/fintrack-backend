import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('password_reset_codes')
export class PasswordResetCode {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    user_id: number;

    @Column({ length: 255 })
    code_hash: string;

    @Column({ type: 'timestamp' })
    expires_at: Date;

    @Column({ default: 0 })
    attempts: number;

    @Column({ type: 'timestamp', nullable: true })
    used_at: Date | null;

    @CreateDateColumn({ name: 'created_at' })
    created_at: Date;
}
