import { recentBeltSchema } from '@my-app/types';
import { createZodDto } from 'nestjs-zod';

export class RecentBeltDto extends createZodDto(recentBeltSchema) {}
