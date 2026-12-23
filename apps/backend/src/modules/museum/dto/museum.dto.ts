import { museumKeyParamSchema, museumSchema, publicMuseumSchema, shareMuseumRequestSchema } from '@my-app/types';
import { createZodDto } from 'nestjs-zod';

export class MuseumDto extends createZodDto(museumSchema) {}
export class ShareMuseumRequestDto extends createZodDto(shareMuseumRequestSchema) {}
export class MuseumKeyParamDto extends createZodDto(museumKeyParamSchema) {}
export class PublicMuseumDto extends createZodDto(publicMuseumSchema) {}
