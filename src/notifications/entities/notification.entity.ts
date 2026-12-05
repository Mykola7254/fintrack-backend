import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
} from 'typeorm';

export const NOTIFICATION_TYPES = [
    'budget_warning',
    'budget_exceeded',
    'goal_achieved',
    'income',
    'receipt_saved',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

// Вкладки на екрані сповіщень
export const NOTIFICATION_GROUPS = {
    budget: ['budget_warning', 'budget_exceeded'],
    goal: ['goal_achieved'],
    transaction: ['income', 'receipt_saved'],
} as const satisfies Record<string, readonly NotificationType[]>;

export type NotificationGroup = keyof typeof NOTIFICATION_GROUPS;

@Entity('notifications')
export class Notification {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    user_id: number;

    @Column({ type: 'enum', enum: NOTIFICATION_TYPES })
    type: NotificationType;

    @Column({ length: 100 })
    title: string;

    @Column({ length: 255 })
    message: string;

    @Column({ default: false })
    is_read: boolean;

    @CreateDateColumn({ name: 'created_at' })
    created_at: Date;
}
