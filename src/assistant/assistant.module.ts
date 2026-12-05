import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsModule } from '../accounts/accounts.module.js';
import { BudgetsModule } from '../budgets/budgets.module.js';
import { CategoriesModule } from '../categories/categories.module.js';
import { MlModule } from '../ml/ml.module.js';
import { Transaction } from '../transactions/entities/transaction.entity.js';
import { TransactionsModule } from '../transactions/transactions.module.js';
import { AssistantController } from './assistant.controller.js';
import { AssistantService } from './assistant.service.js';
import { AssistantMessage } from './entities/assistant-message.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([AssistantMessage, Transaction]),
    MlModule,
    CategoriesModule,
    BudgetsModule,
    TransactionsModule,
    AccountsModule,
  ],
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
