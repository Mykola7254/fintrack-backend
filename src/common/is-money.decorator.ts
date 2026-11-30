import { applyDecorators } from '@nestjs/common';
import { IsNumber, Max, Min } from 'class-validator';

// Максимум для DECIMAL(12, 2)
export const MAX_AMOUNT = 9_999_999_999.99;

export function IsMoney() {
    return applyDecorators(
        IsNumber({ maxDecimalPlaces: 2 }),
        Max(MAX_AMOUNT),
        Min(-MAX_AMOUNT),
    );
}
