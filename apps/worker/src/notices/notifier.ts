import { digestTypes, isRare, isWorthNotice, NOTIFIER } from '@my-app/engine';
import { reportProblem } from '../lib/error-reports';
import { log } from '../lib/log';
import { localTime } from './local-time';
import type { NoticeStore, Watcher } from './notice-store';
import type { TelegramBot } from './telegram-bot';
import { digestText, noticeText, welcomeText } from './texts';

const MINUTE_MS = 60_000;
/** Boxes that passed longer ago are not news. A short restart of the worker still loses nothing. */
const LOOK_BACK_MS = MINUTE_MS;
/** A message this late goes to the evening list. */
const TOO_LATE_MS = 15 * MINUTE_MS;

/** Writes to players about the events they watch (docs/spec.md §7). */
export class Notifier {
    /** Telegram has asked for a break. */
    private quietUntil = 0;

    constructor(
        private readonly store: NoticeStore,
        private readonly bot: TelegramBot,
        private readonly publicUrl: string,
    ) {}

    async sendNotices(now: Date): Promise<void> {
        const watchers = await this.store.getWatchers();
        if (watchers.length > 0) {
            const belt = await this.store.getBelt(new Date(now.getTime() - LOOK_BACK_MS));
            for (const watcher of watchers) {
                const found = belt.filter((event) => isWorthNotice(watcher, event));
                const rareFirst = found.sort((a, b) => Number(isRare(b.type)) - Number(isRare(a.type)));
                if (found.length > 0) await this.store.addNotices(watcher, rareFirst.map(({ id }) => id), now);
            }
        }
        await this.store.postponeOld(new Date(now.getTime() - TOO_LATE_MS));
        await this.sendPending(now);
    }

    /** Says hello to everybody who has just connected Telegram, so they see that it works. */
    async sendWelcomes(now: Date): Promise<void> {
        if (now.getTime() < this.quietUntil) return;
        for (const { id, userId, chatId, locale } of await this.store.getUnwelcomed()) {
            if (!(await this.store.claimWelcome(id))) continue;
            const result = await this.bot.send(chatId, welcomeText(locale, this.publicUrl));
            if (result.status === 'later') {
                await this.store.returnWelcome(id);
                this.pause(now, result.seconds);
                return;
            }
            if (result.status === 'rejected') log.warn('Telegram refused a welcome', { reason: result.reason });
            if (result.status === 'blocked') await this.store.turnOff(userId);
        }
    }

    private async sendPending(now: Date) {
        if (now.getTime() < this.quietUntil) return;
        const blocked = new Set<string>();
        for (const { id, userId, chatId, locale, event } of await this.store.getPending()) {
            if (blocked.has(userId) || !(await this.store.claim(id, now))) continue;
            const result = await this.bot.send(chatId, noticeText(event, locale));
            if (result.status === 'sent') continue;
            if (result.status === 'later') {
                await this.store.setStatus(id, 'pending');
                this.pause(now, result.seconds);
                return;
            }
            await this.store.setStatus(id, 'failed');
            if (result.status === 'rejected') log.warn('Telegram refused a message', { reason: result.reason });
            if (result.status === 'blocked') {
                blocked.add(userId);
                await this.store.turnOff(userId);
            }
        }
    }

    /** Runs every minute. Each player gets the list once, in the first run after 20:00 on their clock. */
    async sendDigests(now: Date): Promise<void> {
        if (now.getTime() < this.quietUntil) return;
        for (const watcher of await this.store.getWatchers()) {
            const { day, hour } = localTime(now, watcher.timezone);
            if (hour !== NOTIFIER.digestHour || watcher.digestDay === day) continue;
            if (!(await this.store.claimDigest(watcher, day))) continue;
            try {
                if (!(await this.sendDigest(watcher, now))) return;
            } catch (error) {
                await this.store.returnDigest(watcher);
                reportProblem('Could not send an evening list', error);
            }
        }
    }

    /** False when Telegram asks to wait. */
    private async sendDigest(watcher: Watcher, now: Date): Promise<boolean> {
        const { userId, chatId, locale } = watcher;
        const warehouse = await this.store.getFill(userId, now);
        if (!warehouse) return true;
        const events = await this.store.getWaiting(userId, now);
        const counts = await this.store.countEvents(digestTypes(watcher), now);
        const result = await this.bot.send(chatId, digestText({ events, counts, warehouse }, locale, this.publicUrl));
        switch (result.status) {
            case 'sent':
                await this.store.markListed(events.map(({ id }) => id));
                return true;
            case 'later':
                await this.store.returnDigest(watcher);
                this.pause(now, result.seconds);
                return false;
            case 'blocked':
                await this.store.turnOff(userId);
                return true;
            case 'rejected':
                log.warn('Telegram refused an evening list', { reason: result.reason });
                return true;
        }
    }

    private pause(now: Date, seconds: number) {
        this.quietUntil = now.getTime() + seconds * 1000;
        log.warn('Telegram asks to wait', { seconds });
    }
}
