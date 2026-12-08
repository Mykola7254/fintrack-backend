import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('users')
export class User {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ name: 'full_name', length: 100 })
    full_name: string;

    @Column({ length: 100, unique: true })
    email: string;

    @Column({ type: 'varchar', length: 20, nullable: true, unique: true })
    phone: string | null;

    @Column({ length: 10, default: 'UAH' })
    default_currency: string;

    @Column({ name: 'password_hash', length: 255 })
    password_hash: string;

    // Ідентифікатор акаунта Google (sub), якщо користувач входив через Google
    @Column({ type: 'varchar', length: 255, nullable: true, unique: true })
    google_sub: string | null;

    // Збільшується при зміні пароля — усі раніше видані JWT стають недійсними
    @Column({ default: 0 })
    token_version: number;

    @CreateDateColumn({ name: 'created_at' })
    created_at: Date;
}