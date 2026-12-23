import { createHmac, randomBytes } from 'node:crypto';

/** Lives only as long as the process, so nobody can turn a hash back into a name. */
const KEY = randomBytes(32);

/** Tells editors apart without keeping their names. */
export const editorHash = (editor: string): string => createHmac('sha256', KEY).update(editor).digest('base64');
