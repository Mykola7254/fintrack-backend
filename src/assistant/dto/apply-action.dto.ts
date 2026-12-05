import { IsInt, IsOptional } from 'class-validator';

export class ApplyActionDto {
    // Рахунок для «додати витрату»; якщо не вказано — перший рахунок користувача
    @IsOptional()
    @IsInt()
    account_id?: number;
}
