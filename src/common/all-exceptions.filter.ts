import {
    ArgumentsHost,
    Catch,
    ExceptionFilter,
    HttpException,
    HttpStatus,
    Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { EntityNotFoundError, QueryFailedError } from 'typeorm';

// Коди помилок MySQL, які означають помилку клієнта, а не сервера
const MYSQL_ERRORS: Record<string, { status: HttpStatus; message: string }> = {
    ER_DUP_ENTRY: {
        status: HttpStatus.CONFLICT,
        message: 'Record already exists',
    },
    ER_NO_REFERENCED_ROW_2: {
        status: HttpStatus.BAD_REQUEST,
        message: 'Related record does not exist',
    },
    ER_ROW_IS_REFERENCED_2: {
        status: HttpStatus.CONFLICT,
        message: 'Record is used by other records',
    },
    ER_WARN_DATA_OUT_OF_RANGE: {
        status: HttpStatus.BAD_REQUEST,
        message: 'Value is out of the allowed range',
    },
    ER_DATA_TOO_LONG: {
        status: HttpStatus.BAD_REQUEST,
        message: 'Value is too long',
    },
};

// Єдиний формат помилки: { statusCode, error, message, path, timestamp }
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
    private readonly logger = new Logger(AllExceptionsFilter.name);

    catch(exception: unknown, host: ArgumentsHost): void {
        const ctx = host.switchToHttp();
        const request = ctx.getRequest<Request>();
        const response = ctx.getResponse<Response>();

        const { status, message } = this.resolve(exception);

        if (status >= 500) {
            this.logger.error(
                `${request.method} ${request.originalUrl}`,
                exception instanceof Error ? exception.stack : String(exception),
            );
        }

        response.status(status).json({
            statusCode: status,
            error: HttpStatus[status]
                ?.toLowerCase()
                .replace(/(^|_)(\w)/g, (_match, sep: string, char: string) =>
                    (sep ? ' ' : '') + char.toUpperCase(),
                ),
            message,
            path: request.originalUrl,
            timestamp: new Date().toISOString(),
        });
    }

    private resolve(exception: unknown): {
        status: number;
        message: string | string[];
    } {
        if (exception instanceof HttpException) {
            const body = exception.getResponse();
            const message =
                typeof body === 'object' && body !== null && 'message' in body
                    ? (body as { message: string | string[] }).message
                    : exception.message;

            return { status: exception.getStatus(), message };
        }

        if (exception instanceof EntityNotFoundError) {
            return { status: HttpStatus.NOT_FOUND, message: 'Record not found' };
        }

        if (exception instanceof QueryFailedError) {
            const code = (exception.driverError as { code?: string } | undefined)
                ?.code;
            const known = code ? MYSQL_ERRORS[code] : undefined;

            if (known) {
                return known;
            }
        }

        return {
            status: HttpStatus.INTERNAL_SERVER_ERROR,
            message: 'Internal server error',
        };
    }
}
