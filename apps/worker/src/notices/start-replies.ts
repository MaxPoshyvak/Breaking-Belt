import type { TelegramUpdate } from '@my-app/types';
import { reportProblem } from '../lib/error-reports';
import { log } from '../lib/log';
import { outages } from '../lib/outages';
import { sleep } from '../lib/sleep';
import type { NoticeStore } from './notice-store';
import type { TelegramBot } from './telegram-bot';
import { strangerText, welcomeText } from './texts';

interface Options {
    /** How long Telegram holds a request when nobody writes. */
    waitSeconds?: number;
    /** The pause after a failed request. */
    retryMs?: number;
}

/** Answers `/start`. Only one process may ask Telegram for messages, so it runs in the leading worker. */
export class StartReplies {
    private readonly stopped = new AbortController();
    private running: Promise<void> | undefined;
    private offset = 0;

    constructor(
        private readonly store: NoticeStore,
        private readonly bot: TelegramBot,
        private readonly publicUrl: string,
        private readonly options: Options = {},
    ) {}

    start() {
        this.running ??= this.run();
    }

    async stop() {
        this.stopped.abort();
        await this.running;
    }

    private async run() {
        const { waitSeconds = 50, retryMs = 30_000 } = this.options;
        const { signal } = this.stopped;
        let isBroken = false;
        while (!signal.aborted) {
            const updates = await this.bot.getUpdates(this.offset, waitSeconds, signal);
            if (signal.aborted) return;
            if (!updates) {
                if (!isBroken) log.warn('Telegram does not give messages to the bot');
                isBroken = true;
                outages.failed('messages to the Telegram bot', 'no answer, or the token is wrong');
                await sleep(retryMs, signal);
                continue;
            }
            isBroken = false;
            outages.worked('messages to the Telegram bot');
            // Moves on first: a message that cannot be answered must not come back forever.
            this.offset = updates.reduce((next, { update_id }) => Math.max(next, update_id + 1), this.offset);
            await this.reply(updates).catch((error) => reportProblem('Could not answer /start', error));
        }
    }

    private async reply(updates: TelegramUpdate[]) {
        // One answer per chat, however many times the button was pressed.
        const chats = new Map<string, string | undefined>();
        for (const { message } of updates) {
            if (message && /^\/start\b/.test(message.text)) chats.set(String(message.chat.id), message.from?.language_code);
        }
        for (const [chatId, language] of chats) {
            const locale = await this.store.getLocale(chatId);
            const text = locale
                ? welcomeText(locale, this.publicUrl)
                : strangerText(language?.startsWith('uk') ? 'uk' : 'en', this.publicUrl);
            await this.bot.send(chatId, text);
        }
    }
}
