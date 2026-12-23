import { z } from 'zod';
import { eventTypeSchema, sourceUrlSchema } from './event';

/** A picture on the wall as everybody may see it: only the event and the day it came. */
export const museumPictureSchema = z.object({
    type: eventTypeSchema,
    title: z.string(),
    url: sourceUrlSchema,
    caughtAt: z.number().int(),
});
export type MuseumPicture = z.infer<typeof museumPictureSchema>;

/** The address of a public museum. It can not be guessed, and it says nothing about the player. */
export const museumKeySchema = z.string().regex(/^[\w-]{16}$/);
export const museumKeyParamSchema = z.object({ key: museumKeySchema });

/** `GET /museum`: the museum of the player, the newest picture first. */
export const museumSchema = z.object({
    pictures: z.array(museumPictureSchema.extend({ eventId: z.number().int().positive() })),
    /** Null while nobody else can see it. */
    key: museumKeySchema.nullable(),
});
export type Museum = z.infer<typeof museumSchema>;

/** `PATCH /museum` */
export const shareMuseumRequestSchema = z.object({ isPublic: z.boolean() });

/** `GET /museums/:key`, for everybody. It must never say whose museum it is. */
export const publicMuseumSchema = z.object({ pictures: z.array(museumPictureSchema) });
export type PublicMuseum = z.infer<typeof publicMuseumSchema>;
