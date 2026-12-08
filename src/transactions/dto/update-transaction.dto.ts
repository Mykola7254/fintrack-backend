import {
    IsDateString,
    IsIn,
    IsInt,
    IsOptional,
    IsPositive,
    IsString,
} from 'class-validator';
import { IsMoney } from '../../common/is-money.decorator.js';

export class UpdateTransactionDto {
    @IsOptional()
    @IsInt()
    account_id?: number;

    @IsOptional()
    @IsInt()
    category_id?: number;

    @IsOptional()
    @IsMoney()
    @IsPositive()
    amount?: number;

    @IsOptional()
    @IsIn(['income', 'expense'])
    type?: 'income' | 'expense';

    @IsOptional()
    @IsDateString()
    transaction_date?: string;

    @IsOptional()
    @IsString()
    comment?: string;
}