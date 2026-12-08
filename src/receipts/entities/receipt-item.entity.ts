import {
    Column,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    type Relation,
} from 'typeorm';
import { Receipt } from './receipt.entity.js';

@Entity('receipt_items')
export class ReceiptItem {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    receipt_id: number;

    @Column({ length: 255 })
    name: string;

    @Column('decimal', { precision: 12, scale: 2 })
    price: string;

    @ManyToOne(() => Receipt, (receipt) => receipt.items, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'receipt_id' })
    receipt?: Relation<Receipt>;
}
