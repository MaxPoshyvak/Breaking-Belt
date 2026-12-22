/**
 * Turns an event that was wrongly called a new AI model into ordinary AI news.
 * Usage: bun run ai:not-a-release <event id>
 */
import { eventIdParamSchema } from '@my-app/types';
import { readEnv } from '../config/env';
import { createPrisma, WorldStore } from '../store/world-store';

const id = eventIdParamSchema.safeParse({ id: process.argv[2] });
if (!id.success) {
    console.error('Usage: bun run ai:not-a-release <event id>');
    process.exit(1);
}

const prisma = createPrisma(readEnv().DATABASE_URL);
const changed = await new WorldStore(prisma).markNotRelease(id.data.id);
console.log(changed ? `Event ${id.data.id} is now AI news.` : `Event ${id.data.id} is not a release, nothing changed.`);
await prisma.$disconnect();
process.exit(changed ? 0 : 1);
