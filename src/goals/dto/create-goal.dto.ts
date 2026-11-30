import {
    IsDateString,
    IsNotEmpty,
    IsOptional,
    IsPositive,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';
import { IsMoney } from '../../common/is-money.decorator.js';

export class CreateGoalDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    title: string;

    @IsMoney()
    @IsPositive()
    target_amount: number;

    @IsOptional()
    @IsMoney()
    @Min(0)
    current_amount?: number;

    @IsOptional()
    @IsDateString({ strict: true })
    deadline?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    icon?: string;
}
