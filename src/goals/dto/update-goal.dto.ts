import {
    IsDateString,
    IsNotEmpty,
    IsOptional,
    IsPositive,
    IsString,
    MaxLength,
} from 'class-validator';
import { IsMoney } from '../../common/is-money.decorator.js';

// Накопичена сума змінюється тільки через поповнення
export class UpdateGoalDto {
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    title?: string;

    @IsOptional()
    @IsMoney()
    @IsPositive()
    target_amount?: number;

    @IsOptional()
    @IsDateString({ strict: true })
    deadline?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    icon?: string;
}
