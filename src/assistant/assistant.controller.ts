import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    Param,
    ParseIntPipe,
    Post,
    Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AssistantService } from './assistant.service.js';
import { ApplyActionDto } from './dto/apply-action.dto.js';
import { ChatMessageDto } from './dto/chat-message.dto.js';
import { QueryMessagesDto } from './dto/query-messages.dto.js';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';

@ApiTags('Assistant')
@Controller('assistant')
export class AssistantController {
    constructor(private readonly assistantService: AssistantService) {}

    @Post('chat')
    chat(@CurrentUser() user: AuthUser, @Body() chatMessageDto: ChatMessageDto) {
        return this.assistantService.chat(user.id, chatMessageDto.message);
    }

    @Get('messages')
    findMessages(
        @CurrentUser() user: AuthUser,
        @Query() query: QueryMessagesDto,
    ) {
        return this.assistantService.findMessages(
            user.id,
            query.page,
            query.limit,
        );
    }

    @Delete('messages')
    @HttpCode(204)
    clearMessages(@CurrentUser() user: AuthUser) {
        return this.assistantService.clearMessages(user.id);
    }

    @Post('messages/:id/apply')
    @HttpCode(200)
    applyAction(
        @CurrentUser() user: AuthUser,
        @Param('id', ParseIntPipe) id: number,
        @Body() applyActionDto: ApplyActionDto,
    ) {
        return this.assistantService.applyAction(user.id, id, applyActionDto);
    }
}
