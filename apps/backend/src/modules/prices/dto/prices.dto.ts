import { pricesSchema } from '@my-app/types';
import { createZodDto } from 'nestjs-zod';

export class PricesDto extends createZodDto(pricesSchema) {}
