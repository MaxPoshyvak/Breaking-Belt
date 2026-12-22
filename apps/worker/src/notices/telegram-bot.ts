import { telegramAnswerSchema, telegramUpdatesSchema, type TelegramUpdate } from '@my-app/types';

const TIMEOUT_MS = 10_000;
/** Telegram did not say how long to wait. */
const DEFAULT_WAIT_SECONDS = 30;

export type SendResult =
    | { status: 'sent' }
    /** The bot may not write to this user any more. */
    | { status: 'blocked' }
    /** Telegram does not accept this message. Trying again will not help. */
    | { status: 'rejected'; reason: string }
    /** Try again later. */
    | { status: 'later'; seconds: number };

/** The address holds the token of the bot, so it never gets into an error or a log. */
export class TelegramBot {
    constructor(
        private readonly token: string,
        private readonly apiUrl = 'https://api.telegram.org',
    ) {}

    /**
     * New messages to the bot. Telegram holds the answer until there is one, or until the time is over.
     * Asking from `offset` tells Telegram that everything before it is done. Null when Telegram did not answer.
     */
    async getUpdates(offset: number, waitSeconds: number, stopping: AbortSignal): Promise<TelegramUpdate[] | null> {
        const response = await fetch(`${this.apiUrl}/bot${this.token}/getUpdates`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ offset, timeout: waitSeconds, allowed_updates: ['message'] }),
            signal: AbortSignal.any([stopping, AbortSignal.timeout(waitSeconds * 1000 + TIMEOUT_MS)]),
        }).catch(() => null);
        return telegramUpdatesSchema.safeParse(await response?.json().catch(() => null)).data?.result ?? null;
    }

    async send(chatId: string, html: string): Promise<SendResult> {
        const response = await fetch(`${this.apiUrl}/bot${this.token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: chatId,
                text: html,
                parse_mode: 'HTML',
                link_preview_options: { is_disabled: true },
            }),
            signal: AbortSignal.timeout(TIMEOUT_MS),
        }).catch(() => null);
        const answer = telegramAnswerSchema.safeParse(await response?.json().catch(() => null)).data;
        if (answer?.ok) return { status: 'sent' };

        const code = answer?.error_code ?? response?.status ?? 0;
        const reason = answer?.description ?? '';
        if (code === 403 || (code === 400 && /chat not found/i.test(reason))) return { status: 'blocked' };
        if (code === 400) return { status: 'rejected', reason };
        // 401 and 404 mean a wrong token. The messages wait until it is fixed.
        return { status: 'later', seconds: answer?.parameters?.retry_after ?? DEFAULT_WAIT_SECONDS };
    }
}
