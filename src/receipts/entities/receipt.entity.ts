import {
    Column,
    CreateDateColumn,
    Entity,
    OneToMany,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { ReceiptItem } from './receipt-item.entity.js';

@Entity('receipts')
export class Receipt {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    user_id: number;

    // Витрата, створена з чека; null, якщо транзакцію потім видалили
    @Column({ type: 'int', nullable: true })
    transaction_id: number | null;

    @Column({ length: 100 })
    merchant: string;

    @Column('decimal', { precision: 12, scale: 2 })
    total: string;

    @CreateDateColumn({ name: 'created_at' })
    created_at: Date;

    @OneToMany(() => ReceiptItem, (item) => item.receipt, { cascade: true })
    items: ReceiptItem[];
}
