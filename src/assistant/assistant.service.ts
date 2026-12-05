import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AccountsService } from '../accounts/accounts.service.js';
import { BudgetsService } from '../budgets/budgets.service.js';
import { CategoriesService } from '../categories/categories.service.js';
import { formatDate } from '../common/date.utils.js';
import { matchCategory } from '../ml/category-matcher.js';
import {
    MlAssistantAction,
    MlChatBudget,
    MlChatTransaction,
    MlClientService,
} from '../ml/ml-client.service.js';
import { Transaction } from '../transactions/entities/transaction.entity.js';
import { TransactionsService } from '../transactions/transactions.service.js';
import { ApplyActionDto } from './dto/apply-action.dto.js';
import {
    AssistantAction,
    AssistantCategoryRef,
    AssistantMessage,
} from './entities/assistant-message.entity.js';

const MONTHS = [
    'січень',
    'лютий',
    'березень',
    'квітень',
    'травень',
    'червень',
    'липень',
    'серпень',
    'вересень',
    'жовтень',
    'листопад',
    'грудень',
];

type CurrentBudget = Awaited<ReturnType<BudgetsService['findCurrent']>>;

@Injectable()
export class AssistantService {
    constructor(
        @InjectRepository(AssistantMessage)
        private readonly messagesRepository: Repository<AssistantMessage>,
        @InjectRepository(Transaction)
        private readonly transactionsRepository: Repository<Transaction>,
        private readonly mlClient: MlClientService,
        private readonly categoriesService: CategoriesService,
        private readonly budgetsService: BudgetsService,
        private readonly transactionsService: TransactionsService,
        private readonly accountsService: AccountsService,
    ) {}

    async chat(userId: number, message: string) {
        const [transactions, budget] = await Promise.all([
            this.monthTransactions(userId),
            this.currentBudget(userId),
        ]);

        // Усі цифри рахуються на нашому боці і передаються моделі як факти
        const result = await this.mlClient.chat(
            message,
            transactions,
            this.budgetContext(budget),
        );

        const action = await this.normalizeAction(userId, result.action);

        const [question, reply] = await this.messagesRepository.save([
            this.messagesRepository.create({
                user_id: userId,
                role: 'user',
                content: message,
                action: null,
            }),
            this.messagesRepository.create({
                user_id: userId,
                role: 'assistant',
                content: String(result.reply ?? '').trim() || 'Немає відповіді.',
                action: action.type === 'none' ? null : action,
            }),
        ]);

        return { message: question, reply };
    }

    async findMessages(userId: number, page: number, limit: number) {
        const [data, total] = await this.messagesRepository.findAndCount({
            where: { user_id: userId },
            order: { created_at: 'DESC', id: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return {
            data,
            meta: {
                total,
                page,
                limit,
                total_pages: Math.ceil(total / limit),
            },
        };
    }

    async clearMessages(userId: number): Promise<void> {
        await this.messagesRepository.delete({ user_id: userId });
    }

    // Застосовує дію помічника лише після підтвердження користувачем і лише один раз
    async applyAction(
        userId: number,
        messageId: number,
        applyActionDto: ApplyActionDto,
    ) {
        const message = await this.messagesRepository.findOne({
            where: { id: messageId, user_id: userId, role: 'assistant' },
        });

        if (!message) {
            throw new NotFoundException('Message not found');
        }

        if (!message.action || message.action.type === 'none') {
            throw new BadRequestException('This message has no action to apply');
        }

        if (message.action_applied_at) {
            throw new ConflictException('This action has already been applied');
        }

        const claimed = await this.messagesRepository.update(
            { id: message.id, action_applied_at: IsNull() },
            { action_applied_at: new Date() },
        );

        if (!claimed.affected) {
            throw new ConflictException('This action has already been applied');
        }

        try {
            const result = await this.execute(
                userId,
                message.action,
                applyActionDto,
            );

            return { type: message.action.type, result };
        } catch (error) {
            await this.messagesRepository.update(
                { id: message.id },
                { action_applied_at: null },
            );
            throw error;
        }
    }

    private execute(
        userId: number,
        action: AssistantAction,
        applyActionDto: ApplyActionDto,
    ) {
        switch (action.type) {
            case 'add_expense':
                return this.addExpense(userId, action, applyActionDto);
            case 'distribute_budget':
                return this.distributeBudget(userId, action);
            case 'deduct_budget':
                return this.deductBudget(userId, action);
            default:
                throw new BadRequestException('Unknown action');
        }
    }

    private async addExpense(
        userId: number,
        action: AssistantAction,
        applyActionDto: ApplyActionDto,
    ) {
        let accountId = applyActionDto.account_id;

        if (accountId === undefined) {
            const [first] = await this.accountsService.findAll(userId);

            if (!first) {
                throw new BadRequestException(
                    'Create an account before adding expenses',
                );
            }

            accountId = first.id;
        }

        return this.transactionsService.create(userId, {
            account_id: accountId,
            category_id: action.category?.id,
            amount: action.amount ?? 0,
            type: 'expense',
            comment: action.title || undefined,
        });
    }

    private async distributeBudget(userId: number, action: AssistantAction) {
        const items = action.budgets ?? [];
        const categories = items.map((item) => ({
            category_id: item.category.id,
            limit_amount: item.amount,
        }));
        const totalLimit = items.reduce((sum, item) => sum + item.amount, 0);

        const budget = await this.currentBudget(userId);

        if (budget) {
            return this.budgetsService.update(userId, budget.id, {
                total_limit: totalLimit,
                categories,
            });
        }

        const now = new Date();

        return this.budgetsService.create(userId, {
            name: `Бюджет на ${MONTHS[now.getMonth()]}`,
            total_limit: totalLimit,
            start_date: formatDate(new Date(now.getFullYear(), now.getMonth(), 1)),
            end_date: formatDate(
                new Date(now.getFullYear(), now.getMonth() + 1, 0),
            ),
            categories,
        });
    }

    private async deductBudget(userId: number, action: AssistantAction) {
        const budget = await this.currentBudget(userId);

        if (!budget) {
            throw new BadRequestException('There is no budget for this month');
        }

        const item = budget.categories.find(
            (entry) => entry.category?.id === action.category?.id,
        );

        if (!item) {
            throw new BadRequestException(
                'This category is not in the current budget',
            );
        }

        const categories = budget.categories
            .map((entry) => ({
                category_id: entry.category!.id,
                limit_amount:
                    entry === item
                        ? Math.max(
                              Number(entry.limit_amount) - (action.amount ?? 0),
                              0,
                          )
                        : Number(entry.limit_amount),
            }))
            .filter((entry) => entry.limit_amount > 0);

        return this.budgetsService.update(userId, budget.id, { categories });
    }

    private async monthTransactions(
        userId: number,
    ): Promise<MlChatTransaction[]> {
        const now = new Date();

        const rows = await this.transactionsRepository
            .createQueryBuilder('transaction')
            .leftJoinAndSelect('transaction.category', 'category')
            .where('transaction.user_id = :userId', { userId })
            .andWhere('transaction.transaction_date >= :from', {
                from: new Date(now.getFullYear(), now.getMonth(), 1),
            })
            .orderBy('transaction.transaction_date', 'DESC')
            .take(500)
            .getMany();

        return rows.map((row) => ({
            type: row.type,
            amount: Number(row.amount),
            category: row.category?.name ?? 'Інше',
            title: row.comment ?? undefined,
            date: formatDate(row.transaction_date),
        }));
    }

    private async currentBudget(userId: number): Promise<CurrentBudget | null> {
        try {
            return await this.budgetsService.findCurrent(userId);
        } catch (error) {
            if (error instanceof NotFoundException) {
                return null;
            }
            throw error;
        }
    }

    private budgetContext(budget: CurrentBudget | null): MlChatBudget[] {
        if (!budget) {
            return [];
        }

        return [
            {
                category: 'Загальний бюджет',
                limit: Number(budget.limit_amount),
                spent: Number(budget.spent),
            },
            ...budget.categories.map((item) => ({
                category: item.category?.name ?? 'Інше',
                limit: Number(item.limit_amount),
                spent: Number(item.spent),
            })),
        ];
    }

    // Зіставляє категорії з відповіді моделі з нашими і відкидає некоректні суми
    private async normalizeAction(
        userId: number,
        action: MlAssistantAction | undefined,
    ): Promise<AssistantAction> {
        const none: AssistantAction = { type: 'none' };

        if (!action || action.type === 'none') {
            return none;
        }

        const categories = await this.categoriesService.findAll(userId, {
            type: 'expense',
        });
        const ref = (name: string | undefined): AssistantCategoryRef | null => {
            const found = matchCategory(name, categories);
            return found ? { id: found.id, name: found.name } : null;
        };
        const money = (value: unknown): number | null => {
            const amount = Math.round(Number(value) * 100) / 100;
            return Number.isFinite(amount) && amount > 0 && amount < 1e10
                ? amount
                : null;
        };

        if (action.type === 'add_expense' || action.type === 'deduct_budget') {
            const category = ref(action.category);
            const amount = money(action.amount);

            if (!category || amount === null) {
                return none;
            }

            return {
                type: action.type,
                category,
                amount,
                ...(action.type === 'add_expense'
                    ? { title: String(action.title ?? '').slice(0, 255) }
                    : {}),
            };
        }

        if (action.type === 'distribute_budget') {
            const merged = new Map<number, { category: AssistantCategoryRef; amount: number }>();

            for (const item of action.budgets ?? []) {
                const category = ref(item.category);
                const amount = money(item.amount);

                if (category && amount !== null) {
                    const existing = merged.get(category.id);
                    merged.set(category.id, {
                        category,
                        amount: (existing?.amount ?? 0) + amount,
                    });
                }
            }

            return merged.size > 0
                ? { type: 'distribute_budget', budgets: [...merged.values()] }
                : none;
        }

        return none;
    }
}
