import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { errorCodeSchema, type ErrorCode, type ErrorResponse } from '@my-app/types';
import type { Response } from 'express';
import { ZodValidationException } from 'nestjs-zod';
import { z } from 'zod';

const CODE_BY_STATUS: Record<number, ErrorCode> = {
    400: 'VALIDATION_FAILED',
    401: 'UNAUTHORIZED',
    403: 'FORBIDDEN',
    404: 'NOT_FOUND',
    409: 'CONFLICT',
    429: 'RATE_LIMITED',
};

const bodySchema = z.object({ code: errorCodeSchema.optional().catch(undefined), message: z.string() });

/** Turns every error into the one format of the API. */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
    private readonly logger = new Logger(HttpExceptionFilter.name);

    catch(exception: unknown, host: ArgumentsHost) {
        const response = host.switchToHttp().getResponse<Response>();
        const body = this.toBody(exception);
        // An event stream has already sent its headers, there is nothing to answer any more.
        if (response.headersSent) {
            response.end();
            return;
        }
        response.status(body.statusCode).json(body);
    }

    private toBody(exception: unknown): ErrorResponse {
        if (exception instanceof ZodValidationException) {
            return { success: false, error: 'The request is not valid', statusCode: 400, code: 'VALIDATION_FAILED' };
        }
        if (exception instanceof HttpException) {
            const statusCode = exception.getStatus();
            const body = bodySchema.safeParse(exception.getResponse());
            return {
                success: false,
                error: body.data?.message ?? exception.message,
                statusCode,
                code: body.data?.code ?? CODE_BY_STATUS[statusCode] ?? 'INTERNAL_ERROR',
            };
        }
        // The details go to the log only.
        this.logger.error(exception instanceof Error ? exception.stack : String(exception));
        return { success: false, error: 'Internal server error', statusCode: 500, code: 'INTERNAL_ERROR' };
    }
}
