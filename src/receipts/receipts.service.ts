import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoriesService } from '../categories/categories.service.js';
import { fromCents, toCents } from '../common/date.utils.js';
import { matchCategory } from '../ml/category-matcher.js';
import { MlClientService } from '../ml/ml-client.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { TransactionsService } from '../transactions/transactions.service.js';
import { SaveReceiptDto } from './dto/save-receipt.dto.js';
import { Receipt } from './entities/receipt.entity.js';

export const MAX_RECEIPT_IMAGE_BYTES = 10 * 1024 * 1024;

export interface UploadedImage {
    buffer: Buffer;
    originalname: string;
    mimetype: string;
    size: number;
}

@Injectable()
export class ReceiptsService {
    constructor(
        @InjectRepository(Receipt)
        private readonly receiptsRepository: Repository<Receipt>,
        private readonly mlClient: MlClientService,
        private readonly categoriesService: CategoriesService,
        private readonly transactionsService: TransactionsService,
        private readonly notificationsService: NotificationsService,
    ) {}

    // Скан чека: ML перевіряє якість фото, розпізнає магазин, позиції і категорію
    async scan(userId: number, file: UploadedImage | undefined) {
        if (!file) {
            throw new BadRequestException('Receipt image is required');
        }

        if (!file.mimetype.startsWith('image/')) {
            throw new BadRequestException('File must be an image');
        }

        const result = await this.mlClient.checkReceipt(
            file.buffer,
            file.originalname || 'receipt.jpg',
            file.mimetype,
        );

        if (!result.ok) {
            return {
                ok: false,
                message:
                    result.error ??
                    'Не вдалося розпізнати чек. Спробуйте зробити чіткіше фото.',
                merchant: null,
                suggested_category: null,
                items: [],
                total: '0.00',
            };
        }

        const categories = await this.categoriesService.findAll(userId, {
            type: 'expense',
        });
        const category = matchCategory(result.category, categories);

        const items = (result.items ?? []).map((item) => ({
            name: String(item.name ?? '').slice(0, 255),
            price: fromCents(Math.max(toCents(item.price), 0)),
        }));

        return {
            ok: true,
            message: null,
            merchant: (result.merchant ?? '').slice(0, 100) || null,
            suggested_category: category
                ? {
                      id: category.id,
                      name: category.name,
                      icon_name: category.icon_name,
                      color_code: category.color_code,
                  }
                : null,
            items,
            total: fromCents(
                items.reduce((sum, item) => sum + toCents(item.price), 0),
            ),
        };
    }

    // «Зберегти як витрату»: створює транзакцію на суму чека і зберігає позиції
    async save(userId: number, saveReceiptDto: SaveReceiptDto) {
        const totalCents = saveReceiptDto.items.reduce(
            (sum, item) => sum + toCents(item.price),
            0,
        );

        if (totalCents <= 0) {
            throw new BadRequestException('Receipt total must be greater than 0');
        }

        const transaction = await this.transactionsService.create(userId, {
            account_id: saveReceiptDto.account_id,
            category_id: saveReceiptDto.category_id,
            amount: totalCents / 100,
            type: 'expense',
            transaction_date: saveReceiptDto.transaction_date,
            comment: saveReceiptDto.merchant,
        });

        let receipt: Receipt;

        try {
            receipt = await this.receiptsRepository.save(
                this.receiptsRepository.create({
                    user_id: userId,
                    transaction_id: transaction.id,
                    merchant: saveReceiptDto.merchant,
                    total: fromCents(totalCents),
                    items: saveReceiptDto.items.map((item) => ({
                        name: item.name,
                        price: item.price.toFixed(2),
                    })),
                }),
            );
        } catch (error) {
            // Без чека транзакція не потрібна: відкочуємо її разом із балансом
            await this.transactionsService.remove(userId, transaction.id);
            throw error;
        }

        await this.notificationsService.onReceiptSaved(
            userId,
            saveReceiptDto.merchant,
        );

        return { ...(await this.findOne(userId, receipt.id)), transaction };
    }

    async findAll(userId: number, page: number, limit: number) {
        const [data, total] = await this.receiptsRepository.findAndCount({
            where: { user_id: userId },
            relations: { items: true },
            order: { created_at: 'DESC', id: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return {
            data,
            meta: {
                total,
                page,
                limit,
                total_pages: Math.ceil(total / limit),
            },
        };
    }

    async findOne(userId: number, id: number): Promise<Receipt> {
        const receipt = await this.receiptsRepository.findOne({
            where: { id, user_id: userId },
            relations: { items: true },
            order: { items: { id: 'ASC' } },
        });

        if (!receipt) {
            throw new NotFoundException('Receipt not found');
        }

        return receipt;
    }
}
