import {
    Controller,
    Delete,
    Get,
    HttpCode,
    Param,
    ParseIntPipe,
    Patch,
    Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { QueryNotificationsDto } from './dto/query-notifications.dto.js';
import { NotificationsService } from './notifications.service.js';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';

@ApiTags('Notifications')
@Controller('notifications')
export class NotificationsController {
    constructor(private readonly notificationsService: NotificationsService) {}

    @Get()
    findAll(
        @CurrentUser() user: AuthUser,
        @Query() query: QueryNotificationsDto,
    ) {
        return this.notificationsService.findAll(user.id, query);
    }

    @Get('unread-count')
    async unreadCount(@CurrentUser() user: AuthUser) {
        return { count: await this.notificationsService.countUnread(user.id) };
    }

    @Patch('read-all')
    markAllRead(@CurrentUser() user: AuthUser) {
        return this.notificationsService.markAllRead(user.id);
    }

    @Patch(':id/read')
    markRead(
        @CurrentUser() user: AuthUser,
        @Param('id', ParseIntPipe) id: number,
    ) {
        return this.notificationsService.markRead(user.id, id);
    }

    @Delete(':id')
    @HttpCode(204)
    remove(
        @CurrentUser() user: AuthUser,
        @Param('id', ParseIntPipe) id: number,
    ) {
        return this.notificationsService.remove(user.id, id);
    }
}
