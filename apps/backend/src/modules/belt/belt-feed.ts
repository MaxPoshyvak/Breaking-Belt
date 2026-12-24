import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { BELT_CHANNEL, beltSlotSchema, type BeltSlot } from '@my-app/types';
import { captureException } from 'hubsnag/node';
import Redis from 'ioredis';
import { Observable, Subject } from 'rxjs';
import { watchRedis } from '../../common/watch-redis';
import { ENV, type Env } from '../../config/env';

/** Listens to the worker. All open browsers share this one Redis subscription. */
@Injectable()
export class BeltFeed implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(BeltFeed.name);
    private readonly subject = new Subject<BeltSlot>();
    private readonly redis: Redis;
    readonly slots: Observable<BeltSlot> = this.subject.asObservable();
    lastSlotAt: number | null = null;

    constructor(@Inject(ENV) env: Env) {
        this.redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
        watchRedis(
            this.redis,
            (line) => {
                this.logger.error(line);
                captureException({ name: 'RedisError', message: line });
            },
            (line) => this.logger.log(line),
        );
        this.redis.on('message', (_channel, message) => this.receive(message));
    }

    onModuleInit() {
        // Not awaited: the API starts even when Redis is away, and ioredis subscribes again by itself.
        this.redis.subscribe(BELT_CHANNEL).catch((error: Error) => this.logger.error(`Redis: ${error.message}`));
    }

    onModuleDestroy() {
        this.subject.complete();
        this.redis.disconnect();
    }

    private receive(message: string) {
        let json: unknown;
        try {
            json = JSON.parse(message);
        } catch {
            json = undefined;
        }
        const slot = beltSlotSchema.safeParse(json);
        if (!slot.success) {
            this.logger.warn('Skipped a belt message that is not valid');
            return;
        }
        this.lastSlotAt = slot.data.slotAt;
        this.subject.next(slot.data);
    }
}
