import { Type } from 'class-transformer';
import {
    ArrayUnique,
    IsArray,
    IsDateString,
    IsNotEmpty,
    IsOptional,
    IsPositive,
    IsString,
    MaxLength,
    ValidateNested,
} from 'class-validator';
import { IsMoney } from '../../common/is-money.decorator.js';
import { BudgetCategoryLimitDto } from './create-budget.dto.js';

// Якщо передано categories — список лімітів повністю замінюється
export class UpdateBudgetDto {
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name?: string;

    @IsOptional()
    @IsMoney()
    @IsPositive()
    total_limit?: number;

    @IsOptional()
    @IsDateString({ strict: true })
    start_date?: string;

    @IsOptional()
    @IsDateString({ strict: true })
    end_date?: string;

    @IsOptional()
    @IsArray()
    @ArrayUnique((item: BudgetCategoryLimitDto) => item.category_id)
    @ValidateNested({ each: true })
    @Type(() => BudgetCategoryLimitDto)
    categories?: BudgetCategoryLimitDto[];
}
