import { BadRequestException, createParamDecorator, ExecutionContext } from '@nestjs/common';
import { idempotencyKeySchema } from '@my-app/types';
import type { Request } from 'express';
import { apiError } from '../../common/api-error';

/** The browser makes one key per click and repeats it when it asks again. */
export const IdempotencyKey = createParamDecorator((_: unknown, context: ExecutionContext): string => {
    const key = idempotencyKeySchema.safeParse(context.switchToHttp().getRequest<Request>().get('idempotency-key'));
    if (!key.success) {
        throw new BadRequestException(apiError('VALIDATION_FAILED', 'The Idempotency-Key header must be a UUID'));
    }
    return key.data;
});
