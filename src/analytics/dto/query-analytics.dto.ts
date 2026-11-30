import { IsDateString, IsIn, IsOptional } from 'class-validator';

export type AnalyticsPeriod = 'week' | 'month' | 'year';

export class QueryAnalyticsDto {
    @IsOptional()
    @IsIn(['week', 'month', 'year'])
    period: AnalyticsPeriod = 'month';

    // Будь-який день усередині потрібного періоду, за замовчуванням сьогодні
    @IsOptional()
    @IsDateString({ strict: true })
    date?: string;

    @IsOptional()
    @IsIn(['income', 'expense'])
    type: 'income' | 'expense' = 'expense';
}
