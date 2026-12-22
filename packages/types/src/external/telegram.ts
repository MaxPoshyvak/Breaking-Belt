import { z } from 'zod';

/** Every answer of the Telegram Bot API. */
export const telegramAnswerSchema = z.object({
    ok: z.boolean(),
    error_code: z.number().int().optional(),
    description: z.string().optional(),
    parameters: z.object({ retry_after: z.number().int().optional() }).optional(),
});
export type TelegramAnswer = z.infer<typeof telegramAnswerSchema>;
