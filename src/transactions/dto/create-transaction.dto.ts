import {
    IsDateString,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsPositive,
    IsString,
} from 'class-validator';
import { IsMoney } from '../../common/is-money.decorator.js';

export class CreateTransactionDto {
    @IsInt()
    account_id: number;

    @IsOptional()
    @IsInt()
    category_id?: number;

    @IsMoney()
    @IsPositive()
    amount: number;

    @IsIn(['income', 'expense'])
    type: 'income' | 'expense';

    @IsOptional()
    @IsDateString()
    transaction_date?: string;

    @IsOptional()
    @IsString()
    @IsNotEmpty()
    comment?: string;
}