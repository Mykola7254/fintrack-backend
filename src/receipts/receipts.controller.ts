import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Post,
    Query,
    UploadedFile,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { QueryReceiptsDto } from './dto/query-receipts.dto.js';
import { SaveReceiptDto } from './dto/save-receipt.dto.js';
import {
    MAX_RECEIPT_IMAGE_BYTES,
    ReceiptsService,
    type UploadedImage,
} from './receipts.service.js';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';

@ApiTags('Receipts')
@Controller('receipts')
export class ReceiptsController {
    constructor(private readonly receiptsService: ReceiptsService) {}

    // Фото чека в полі file (multipart/form-data)
    @Post('scan')
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        schema: {
            type: 'object',
            properties: { file: { type: 'string', format: 'binary' } },
        },
    })
    @UseInterceptors(
        FileInterceptor('file', {
            limits: { fileSize: MAX_RECEIPT_IMAGE_BYTES },
        }),
    )
    scan(
        @CurrentUser() user: AuthUser,
        @UploadedFile() file: UploadedImage | undefined,
    ) {
        return this.receiptsService.scan(user.id, file);
    }

    @Post()
    save(
        @CurrentUser() user: AuthUser,
        @Body() saveReceiptDto: SaveReceiptDto,
    ) {
        return this.receiptsService.save(user.id, saveReceiptDto);
    }

    @Get()
    findAll(@CurrentUser() user: AuthUser, @Query() query: QueryReceiptsDto) {
        return this.receiptsService.findAll(user.id, query.page, query.limit);
    }

    @Get(':id')
    findOne(
        @CurrentUser() user: AuthUser,
        @Param('id', ParseIntPipe) id: number,
    ) {
        return this.receiptsService.findOne(user.id, id);
    }
}
