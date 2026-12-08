import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
    addDays,
    formatDate,
    formatMonth,
    fromCents,
    parseDate,
    startOfDay,
    toCents,
} from '../common/date.utils.js';
import { MlClientService } from '../ml/ml-client.service.js';
import { Transaction } from '../transactions/entities/transaction.entity.js';
import {
    AnalyticsPeriod,
    QueryAnalyticsDto,
} from './dto/query-analytics.dto.js';

const RECENT_FOR_ANOMALIES = 30;

interface Range {
    start: Date;
    end: Date;
}

interface TransactionRow {
    type: 'income' | 'expense';
    amount: string;
    transaction_date: Date;
}

@Injectable()
export class AnalyticsService {
    constructor(
        @InjectRepository(Transaction)
        private readonly transactionsRepository: Repository<Transaction>,
        private readonly mlClient: MlClientService,
    ) {}

    async getOverview(userId: number, query: QueryAnalyticsDto) {
        const anchor = query.date ? parseDate(query.date) : startOfDay(new Date());
        const current = this.periodRange(query.period, anchor);
        const previous = this.periodRange(
            query.period,
            addDays(current.start, -1),
        );

        const [currentRows, previousRows, categories] = await Promise.all([
            this.loadRows(userId, current),
            this.loadRows(userId, previous),
            this.categoryBreakdown(userId, current, query.type),
        ]);

        const totals = this.sumByType(currentRows);
        const previousTotals = this.sumByType(previousRows);

        const total = totals[query.type];
        const previousTotal = previousTotals[query.type];

        return {
            period: query.period,
            type: query.type,
            start: formatDate(current.start),
            end: formatDate(addDays(current.end, -1)),
            total: fromCents(total),
            previous_total: fromCents(previousTotal),
            change_percent:
                previousTotal > 0
                    ? Math.round(((total - previousTotal) / previousTotal) * 100)
                    : null,
            income: fromCents(totals.income),
            expense: fromCents(totals.expense),
            balance: fromCents(totals.income - totals.expense),
            chart: this.buildChart(query.period, current, currentRows, query.type),
            categories,
        };
    }

    // Доходи і витрати по місяцях для стовпчикового графіка
    async getTrend(userId: number, months: number) {
        const now = new Date();
        const range = {
            start: new Date(now.getFullYear(), now.getMonth() - months + 1, 1),
            end: new Date(now.getFullYear(), now.getMonth() + 1, 1),
        };

        const rows = await this.loadRows(userId, range);

        const buckets = new Map<string, { income: number; expense: number }>();

        for (let i = 0; i < months; i++) {
            const month = new Date(
                range.start.getFullYear(),
                range.start.getMonth() + i,
                1,
            );
            buckets.set(formatMonth(month), { income: 0, expense: 0 });
        }

        for (const row of rows) {
            const bucket = buckets.get(formatMonth(row.transaction_date));

            if (bucket) {
                bucket[row.type] += toCents(row.amount);
            }
        }

        return [...buckets.entries()].map(([month, sums]) => ({
            month,
            income: fromCents(sums.income),
            expense: fromCents(sums.expense),
        }));
    }

    // Прогноз витрат на наступний місяць і незвично великі покупки (ML-сервіс)
    async getForecast(userId: number) {
        // Останні 6 завершених місяців, поточний неповний не враховуємо
        const months = (await this.getTrend(userId, 7)).slice(0, -1);

        const recent = await this.transactionsRepository
            .createQueryBuilder('transaction')
            .leftJoin('transaction.category', 'category')
            .addSelect(['category.id', 'category.name', 'category.icon_name'])
            .where('transaction.user_id = :userId', { userId })
            .andWhere("transaction.type = 'expense'")
            .orderBy('transaction.transaction_date', 'DESC')
            .addOrderBy('transaction.id', 'DESC')
            .take(RECENT_FOR_ANOMALIES)
            .getMany();

        const result = await this.mlClient.forecast(
            months.map((month) => Number(month.expense)),
            recent.map((transaction) => Number(transaction.amount)),
        );

        const now = new Date();

        return {
            next_month: formatMonth(
                new Date(now.getFullYear(), now.getMonth() + 1, 1),
            ),
            next_month_forecast: fromCents(
                Math.max(toCents(result.next_month_forecast), 0),
            ),
            trend: result.trend,
            monthly_totals: months.map((month) => ({
                month: month.month,
                expense: month.expense,
            })),
            unusual_transactions: (result.anomaly_indices ?? [])
                .filter((index) => Number.isInteger(index) && recent[index])
                .map((index) => recent[index]),
        };
    }

    private periodRange(period: AnalyticsPeriod, anchor: Date): Range {
        if (period === 'week') {
            // Тиждень починається з понеділка
            const weekday = (anchor.getDay() + 6) % 7;
            const start = addDays(anchor, -weekday);

            return { start, end: addDays(start, 7) };
        }

        if (period === 'month') {
            return {
                start: new Date(anchor.getFullYear(), anchor.getMonth(), 1),
                end: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1),
            };
        }

        return {
            start: new Date(anchor.getFullYear(), 0, 1),
            end: new Date(anchor.getFullYear() + 1, 0, 1),
        };
    }

    private loadRows(userId: number, range: Range): Promise<TransactionRow[]> {
        return this.transactionsRepository
            .createQueryBuilder('transaction')
            .select([
                'transaction.type',
                'transaction.amount',
                'transaction.transaction_date',
            ])
            .where('transaction.user_id = :userId', { userId })
            .andWhere('transaction.transaction_date >= :start', {
                start: range.start,
            })
            .andWhere('transaction.transaction_date < :end', { end: range.end })
            .getMany();
    }

    private sumByType(rows: TransactionRow[]) {
        const totals = { income: 0, expense: 0 };

        for (const row of rows) {
            totals[row.type] += toCents(row.amount);
        }

        return totals;
    }

    // week і month — по днях, year — по місяцях
    private buildChart(
        period: AnalyticsPeriod,
        range: Range,
        rows: TransactionRow[],
        type: 'income' | 'expense',
    ) {
        const byMonth = period === 'year';
        const key = (date: Date) => (byMonth ? formatMonth(date) : formatDate(date));
        const buckets = new Map<string, number>();

        for (
            let cursor = range.start;
            cursor < range.end;
            cursor = byMonth
                ? new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
                : addDays(cursor, 1)
        ) {
            buckets.set(key(cursor), 0);
        }

        for (const row of rows) {
            if (row.type !== type) {
                continue;
            }

            const label = key(row.transaction_date);

            buckets.set(label, (buckets.get(label) ?? 0) + toCents(row.amount));
        }

        return [...buckets.entries()].map(([label, cents]) => ({
            label,
            amount: fromCents(cents),
        }));
    }

    private async categoryBreakdown(
        userId: number,
        range: Range,
        type: 'income' | 'expense',
    ) {
        const rows = await this.transactionsRepository
            .createQueryBuilder('transaction')
            .leftJoin('transaction.category', 'category')
            .select('category.id', 'id')
            .addSelect('category.name', 'name')
            .addSelect('category.icon_name', 'icon_name')
            .addSelect('category.color_code', 'color_code')
            .addSelect('SUM(transaction.amount)', 'amount')
            .where('transaction.user_id = :userId', { userId })
            .andWhere('transaction.type = :type', { type })
            .andWhere('transaction.transaction_date >= :start', {
                start: range.start,
            })
            .andWhere('transaction.transaction_date < :end', { end: range.end })
            .groupBy('category.id')
            .addGroupBy('category.name')
            .addGroupBy('category.icon_name')
            .addGroupBy('category.color_code')
            .getRawMany<{
                id: number | null;
                name: string | null;
                icon_name: string | null;
                color_code: string | null;
                amount: string;
            }>();

        const total = rows.reduce((sum, row) => sum + toCents(row.amount), 0);

        return rows
            .map((row) => ({
                category:
                    row.id === null
                        ? null
                        : {
                              id: Number(row.id),
                              name: row.name,
                              icon_name: row.icon_name,
                              color_code: row.color_code,
                          },
                amount: fromCents(toCents(row.amount)),
                percent:
                    total > 0
                        ? Math.round((toCents(row.amount) / total) * 100)
                        : 0,
            }))
            .sort((a, b) => Number(b.amount) - Number(a.amount));
    }
}
