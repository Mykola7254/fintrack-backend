import {
    IsDateString,
    IsInt,
    IsOptional,
    IsPositive,
    IsString,
    MaxLength,
} from 'class-validator';
import { IsMoney } from '../../common/is-money.decorator.js';

export class CreateContributionDto {
    @IsMoney()
    @IsPositive()
    amount: number;

    // Якщо вказано — сума списується з цього рахунку
    @IsOptional()
    @IsInt()
    account_id?: number;

    @IsOptional()
    @IsDateString()
    contribution_date?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    comment?: string;
}
