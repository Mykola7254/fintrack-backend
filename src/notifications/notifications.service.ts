import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Budget } from '../budgets/entities/budget.entity.js';
import {
    formatDate,
    parseDate,
    toCents,
} from '../common/date.utils.js';
import { Transaction } from '../transactions/entities/transaction.entity.js';
import { QueryNotificationsDto } from './dto/query-notifications.dto.js';
import {
    NOTIFICATION_GROUPS,
    Notification,
    NotificationType,
} from './entities/notification.entity.js';

const WARNING_THRESHOLD = 0.8;

@Injectable()
export class NotificationsService {
    private readonly logger = new Logger(NotificationsService.name);

    constructor(
        @InjectRepository(Notification)
        private readonly notificationsRepository: Repository<Notification>,
        @InjectRepository(Budget)
        private readonly budgetsRepository: Repository<Budget>,
        @InjectRepository(Transaction)
        private readonly transactionsRepository: Repository<Transaction>,
    ) {}

    async findAll(userId: number, query: QueryNotificationsDto) {
        const where = {
            user_id: userId,
            ...(query.group
                ? { type: In([...NOTIFICATION_GROUPS[query.group]]) }
                : {}),
        };

        const [data, total] = await this.notificationsRepository.findAndCount({
            where,
            order: { created_at: 'DESC', id: 'DESC' },
            skip: (query.page - 1) * query.limit,
            take: query.limit,
        });

        return {
            data: data.map((notification) => this.withGroup(notification)),
            meta: {
                total,
                page: query.page,
                limit: query.limit,
                total_pages: Math.ceil(total / query.limit),
                unread_count: await this.countUnread(userId),
            },
        };
    }

    async countUnread(userId: number): Promise<number> {
        return this.notificationsRepository.count({
            where: { user_id: userId, is_read: false },
        });
    }

    async markRead(userId: number, id: number) {
        const notification = await this.findOwned(userId, id);

        notification.is_read = true;

        return this.withGroup(
            await this.notificationsRepository.save(notification),
        );
    }

    async markAllRead(userId: number): Promise<{ updated: number }> {
        const result = await this.notificationsRepository.update(
            { user_id: userId, is_read: false },
            { is_read: true },
        );

        return { updated: result.affected ?? 0 };
    }

    async remove(userId: number, id: number): Promise<void> {
        const notification = await this.findOwned(userId, id);

        await this.notificationsRepository.remove(notification);
    }

    // Викликається після створення транзакції; помилка тут не має ламати саму транзакцію
    async onTransactionCreated(transaction: Transaction): Promise<void> {
        try {
            if (transaction.type === 'income') {
                const amount = `+${this.formatMoney(toCents(transaction.amount))}`;
                const account = transaction.account?.name;

                await this.create(
                    transaction.user_id,
                    'income',
                    'Новий дохід',
                    account ? `${amount} на рахунок ${account}.` : `${amount}.`,
                );
                return;
            }

            await this.checkBudgets(transaction);
        } catch (error) {
            this.logger.error('Failed to create transaction notification', error);
        }
    }

    async onGoalProgress(
        userId: number,
        title: string,
        beforeCents: number,
        afterCents: number,
        targetCents: number,
    ): Promise<void> {
        try {
            if (beforeCents < targetCents && afterCents >= targetCents) {
                await this.create(
                    userId,
                    'goal_achieved',
                    'Досягнуто цілі! 🎉',
                    `Ви досягли цілі «${title}».`,
                );
            }
        } catch (error) {
            this.logger.error('Failed to create goal notification', error);
        }
    }

    async onReceiptSaved(userId: number, merchant: string): Promise<void> {
        try {
            await this.create(
                userId,
                'receipt_saved',
                'Чек збережено!',
                `Чек «${merchant}» збережено, транзакцію успішно додано.`,
            );
        } catch (error) {
            this.logger.error('Failed to create receipt notification', error);
        }
    }

    private async checkBudgets(transaction: Transaction): Promise<void> {
        const day = formatDate(transaction.transaction_date);
        const amount = toCents(transaction.amount);

        const budgets = await this.budgetsRepository
            .createQueryBuilder('budget')
            .leftJoinAndSelect('budget.categories', 'item')
            .leftJoinAndSelect('item.category', 'category')
            .where('budget.user_id = :userId', { userId: transaction.user_id })
            .andWhere('budget.start_date <= :day', { day })
            .andWhere('budget.end_date >= :day', { day })
            .getMany();

        for (const budget of budgets) {
            const totalAfter = await this.spent(
                transaction.user_id,
                budget,
                null,
            );

            await this.checkLimit(
                transaction.user_id,
                toCents(budget.total_limit),
                totalAfter - amount,
                totalAfter,
                `бюджету «${budget.name}»`,
            );

            const item = budget.categories.find(
                (entry) => entry.category_id === transaction.category_id,
            );

            if (!item) {
                continue;
            }

            const categoryAfter = await this.spent(
                transaction.user_id,
                budget,
                item.category_id,
            );

            await this.checkLimit(
                transaction.user_id,
                toCents(item.limit_amount),
                categoryAfter - amount,
                categoryAfter,
                `бюджету в категорії «${item.category?.name ?? ''}»`,
            );
        }
    }

    private async checkLimit(
        userId: number,
        limit: number,
        before: number,
        after: number,
        subject: string,
    ): Promise<void> {
        if (limit <= 0) {
            return;
        }

        if (before <= limit && after > limit) {
            await this.create(
                userId,
                'budget_exceeded',
                'Перевищено ліміт',
                `Ви перевищили ліміт ${subject} на ${this.formatMoney(after - limit)}.`,
            );
            return;
        }

        const warning = limit * WARNING_THRESHOLD;

        if (before < warning && after >= warning) {
            await this.create(
                userId,
                'budget_warning',
                'Наближення до ліміту',
                `Ви використали ${Math.floor((after / limit) * 100)}% ${subject}.`,
            );
        }
    }

    private async spent(
        userId: number,
        budget: Budget,
        categoryId: number | null,
    ): Promise<number> {
        const qb = this.transactionsRepository
            .createQueryBuilder('transaction')
            .select('COALESCE(SUM(transaction.amount), 0)', 'spent')
            .where('transaction.user_id = :userId', { userId })
            .andWhere("transaction.type = 'expense'")
            .andWhere('transaction.transaction_date >= :from', {
                from: parseDate(budget.start_date),
            })
            .andWhere('transaction.transaction_date < :to', {
                to: parseDate(budget.end_date, 1),
            });

        if (categoryId !== null) {
            qb.andWhere('transaction.category_id = :categoryId', { categoryId });
        }

        const row = await qb.getRawOne<{ spent: string }>();

        return toCents(row?.spent);
    }

    private create(
        userId: number,
        type: NotificationType,
        title: string,
        message: string,
    ): Promise<Notification> {
        return this.notificationsRepository.save(
            this.notificationsRepository.create({
                user_id: userId,
                type,
                title,
                message,
            }),
        );
    }

    private async findOwned(userId: number, id: number): Promise<Notification> {
        const notification = await this.notificationsRepository.findOne({
            where: { id, user_id: userId },
        });

        if (!notification) {
            throw new NotFoundException('Notification not found');
        }

        return notification;
    }

    private withGroup(notification: Notification) {
        const group = Object.entries(NOTIFICATION_GROUPS).find(([, types]) =>
            (types as readonly string[]).includes(notification.type),
        )?.[0];

        return { ...notification, group };
    }

    // 3500000 → "35 000 ₴", 50050 → "500,50 ₴"
    private formatMoney(cents: number): string {
        const whole = Math.floor(cents / 100)
            .toString()
            .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        const fraction = cents % 100;

        return fraction
            ? `${whole},${String(fraction).padStart(2, '0')} ₴`
            : `${whole} ₴`;
    }
}
