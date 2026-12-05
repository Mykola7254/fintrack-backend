import {
    Injectable,
    Logger,
    ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface MlReceiptItem {
    name: string;
    price: number;
}

export interface MlReceiptResult {
    ok: boolean;
    error?: string;
    merchant?: string;
    category?: string;
    items: MlReceiptItem[];
}

export interface MlAssistantAction {
    type: 'distribute_budget' | 'deduct_budget' | 'add_expense' | 'none';
    category?: string;
    amount?: number;
    title?: string;
    budgets?: Array<{ category: string; amount: number }>;
}

export interface MlChatResult {
    reply: string;
    action?: MlAssistantAction;
}

export interface MlChatTransaction {
    type: 'income' | 'expense';
    amount: number;
    category: string;
    title?: string;
    date?: string;
}

export interface MlChatBudget {
    category: string;
    limit: number;
    spent: number;
}

export interface MlCategoryPrediction {
    category: string;
    confidence: number;
}

export interface MlForecastResult {
    next_month_forecast: number;
    trend: string;
    anomaly_indices: number[];
}

// Клієнт до Python ML-сервісу (FastAPI з репозиторію FinTrack-ML-Part)
@Injectable()
export class MlClientService {
    private readonly logger = new Logger(MlClientService.name);
    private readonly baseUrl: string;

    constructor(configService: ConfigService) {
        this.baseUrl = configService
            .get<string>('ML_SERVICE_URL', 'http://localhost:8000')
            .replace(/\/+$/, '');
    }

    checkReceipt(
        file: Buffer,
        fileName: string,
        mimeType: string,
    ): Promise<MlReceiptResult> {
        const form = new FormData();
        form.append(
            'file',
            new Blob([new Uint8Array(file)], { type: mimeType }),
            fileName,
        );

        // OCR і локальна модель на CPU можуть працювати довго
        return this.request<MlReceiptResult>('/check-receipt', form, 120_000);
    }

    chat(
        message: string,
        transactions: MlChatTransaction[],
        budgets: MlChatBudget[],
    ): Promise<MlChatResult> {
        return this.request<MlChatResult>(
            '/chat',
            JSON.stringify({ message, transactions, budgets }),
            120_000,
        );
    }

    predictCategory(title: string): Promise<MlCategoryPrediction> {
        return this.request<MlCategoryPrediction>(
            '/predict-category',
            JSON.stringify({ title }),
            15_000,
        );
    }

    forecast(
        monthlyTotals: number[],
        recentAmounts: number[],
    ): Promise<MlForecastResult> {
        return this.request<MlForecastResult>(
            '/forecast',
            JSON.stringify({
                monthly_totals: monthlyTotals,
                recent_amounts: recentAmounts,
            }),
            15_000,
        );
    }

    private async request<T>(
        path: string,
        body: string | FormData,
        timeoutMs: number,
    ): Promise<T> {
        try {
            const response = await fetch(`${this.baseUrl}${path}`, {
                method: 'POST',
                headers:
                    typeof body === 'string'
                        ? { 'content-type': 'application/json' }
                        : undefined,
                body,
                signal: AbortSignal.timeout(timeoutMs),
            });

            if (!response.ok) {
                throw new Error(`ML service responded with ${response.status}`);
            }

            return (await response.json()) as T;
        } catch (error) {
            this.logger.error(
                `ML request ${path} failed`,
                error instanceof Error ? error.message : String(error),
            );
            throw new ServiceUnavailableException(
                'ML service is unavailable, try again later',
            );
        }
    }
}
