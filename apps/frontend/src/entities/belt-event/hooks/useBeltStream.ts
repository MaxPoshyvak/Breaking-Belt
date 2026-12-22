'use client';

import { beltSlotSchema } from '@my-app/types';
import { useEffect, useState } from 'react';
import { beltEventService } from '../api/belt-event.service';
import { BeltTimeline } from '../model/belt-timeline';

const FIRST_RETRY_MS = 1000;
const MAX_RETRY_MS = 30_000;
/** A slot comes every 2 seconds, also an empty one. */
const SILENCE_MS = 12_000;

/**
 * Follows the shared belt while the tab is visible. A hidden tab lets the connection go
 * and catches up when it returns.
 */
export const useBeltStream = () => {
    const [timeline] = useState(() => new BeltTimeline());
    const [isLost, setIsLost] = useState(false);

    useEffect(() => {
        let source: EventSource | null = null;
        let recent: AbortController | null = null;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let retryMs = FIRST_RETRY_MS;

        const disconnect = () => {
            clearTimeout(timer);
            source?.close();
            recent?.abort();
            source = null;
        };

        const fail = () => {
            disconnect();
            setIsLost(true);
            timer = setTimeout(connect, retryMs);
            retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
        };

        const waitForNext = () => {
            clearTimeout(timer);
            timer = setTimeout(fail, SILENCE_MS);
        };

        const connect = () => {
            disconnect();
            const stream = new EventSource(beltEventService.streamUrl());
            const request = new AbortController();
            // Read before the stream adds new slots and hides the gap.
            const since = timeline.knownUntil;
            source = stream;
            recent = request;
            waitForNext();

            // First the live stream, then the last minutes: this way no slot falls between them.
            stream.onopen = async () => {
                try {
                    const belt = await beltEventService.getRecent(since, request.signal);
                    if (!request.signal.aborted) timeline.addRecent(belt, Date.now());
                } catch {
                    if (!request.signal.aborted) fail();
                }
            };
            stream.onmessage = ({ data }: MessageEvent<string>) => {
                const slot = beltSlotSchema.safeParse(JSON.parse(data));
                if (!slot.success) return;
                timeline.addSlot(slot.data, Date.now());
                retryMs = FIRST_RETRY_MS;
                setIsLost(false);
                waitForNext();
            };
            stream.onerror = fail;
        };

        const onVisibility = () => {
            if (document.hidden) disconnect();
            else connect();
        };
        onVisibility();
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            document.removeEventListener('visibilitychange', onVisibility);
            disconnect();
        };
    }, [timeline]);

    return { timeline, isLost };
};
