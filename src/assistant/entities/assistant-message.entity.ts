import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
} from 'typeorm';

export interface AssistantCategoryRef {
    id: number;
    name: string;
}

// Дія, яку запропонував помічник; категорії вже зіставлені з нашою БД
export interface AssistantAction {
    type: 'distribute_budget' | 'deduct_budget' | 'add_expense' | 'none';
    category?: AssistantCategoryRef;
    amount?: number;
    title?: string;
    budgets?: Array<{ category: AssistantCategoryRef; amount: number }>;
}

@Entity('assistant_messages')
export class AssistantMessage {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    user_id: number;

    @Column({ type: 'enum', enum: ['user', 'assistant'] })
    role: 'user' | 'assistant';

    @Column('text')
    content: string;

    @Column({ type: 'json', nullable: true })
    action: AssistantAction | null;

    @Column({ type: 'timestamp', nullable: true })
    action_applied_at: Date | null;

    @CreateDateColumn({ name: 'created_at' })
    created_at: Date;
}
