import { Type } from 'class-transformer';
import {
    ArrayMaxSize,
    ArrayMinSize,
    IsArray,
    IsDateString,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
    Min,
    ValidateNested,
} from 'class-validator';
import { IsMoney } from '../../common/is-money.decorator.js';

export class ReceiptItemDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    name: string;

    @IsMoney()
    @Min(0)
    price: number;
}

// Дані з екрана «Результат» після того, як користувач перевірив і відредагував позиції
export class SaveReceiptDto {
    @IsInt()
    account_id: number;

    @IsOptional()
    @IsInt()
    category_id?: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    merchant: string;

    @IsOptional()
    @IsDateString()
    transaction_date?: string;

    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(200)
    @ValidateNested({ each: true })
    @Type(() => ReceiptItemDto)
    items: ReceiptItemDto[];
}
