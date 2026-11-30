import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import {
    NOTIFICATION_GROUPS,
    type NotificationGroup,
} from '../entities/notification.entity.js';

export class QueryNotificationsDto {
    @IsOptional()
    @IsIn(Object.keys(NOTIFICATION_GROUPS))
    group?: NotificationGroup;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit: number = 20;
}
