import { z } from 'zod';

/** Every answer of the Telegram Bot API. */
export const telegramAnswerSchema = z.object({
    ok: z.boolean(),
    error_code: z.number().int().optional(),
    description: z.string().optional(),
    parameters: z.object({ retry_after: z.number().int().optional() }).optional(),
});
export type TelegramAnswer = z.infer<typeof telegramAnswerSchema>;

/** Messages to the bot. Everything that is not a private text message only moves the counter. */
export const telegramUpdatesSchema = z.object({
    result: z.array(
        z.object({
            update_id: z.number().int(),
            message: z
                .object({
                    chat: z.object({ id: z.number().int(), type: z.literal('private') }),
                    text: z.string(),
                    from: z.object({ language_code: z.string().optional() }).optional(),
                })
                .optional()
                .catch(undefined),
        }),
    ),
});
export type TelegramUpdate = z.infer<typeof telegramUpdatesSchema>['result'][number];
