import { recentBeltQuerySchema, recentBeltSchema } from '@my-app/types';
import { createZodDto } from 'nestjs-zod';

export class RecentBeltQueryDto extends createZodDto(recentBeltQuerySchema) {}
export class RecentBeltDto extends createZodDto(recentBeltSchema) {}
