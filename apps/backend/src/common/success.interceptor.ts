import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { SSE_METADATA } from '@nestjs/common/constants';
import type { SuccessResponse } from '@my-app/types';
import { map, Observable } from 'rxjs';

/** Wraps every answer in `{ success: true, data }`. Event streams are sent as they are. */
@Injectable()
export class SuccessInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
        if (Reflect.getMetadata(SSE_METADATA, context.getHandler())) return next.handle();
        return next.handle().pipe(map((data): SuccessResponse<unknown> => ({ success: true, data })));
    }
}
