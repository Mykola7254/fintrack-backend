import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriesModule } from '../categories/categories.module.js';
import { MlModule } from '../ml/ml.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { TransactionsModule } from '../transactions/transactions.module.js';
import { ReceiptItem } from './entities/receipt-item.entity.js';
import { Receipt } from './entities/receipt.entity.js';
import { ReceiptsController } from './receipts.controller.js';
import { ReceiptsService } from './receipts.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Receipt, ReceiptItem]),
    MlModule,
    CategoriesModule,
    TransactionsModule,
    NotificationsModule,
  ],
  controllers: [ReceiptsController],
  providers: [ReceiptsService],
})
export class ReceiptsModule {}
