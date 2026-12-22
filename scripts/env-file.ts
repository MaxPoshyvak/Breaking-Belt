import { randomBytes } from 'node:crypto';

interface EnvFile {
    text: string;
    example: string;
}

const LINE = /^([A-Z][A-Z0-9_]*)=(.*)$/;
const readValues = (text: string) =>
    new Map(text.split(/\r?\n/).flatMap((line) => {
        const found = LINE.exec(line);
        return found ? [[found[1]!, found[2]!] as const] : [];
    }));

/**
 * Adds the variables that are in the example but not in the file. What is already there never changes.
 * A `*_SECRET` that is empty in the example gets a random value, the same one in every file that has it.
 */
export const completeEnv = (files: readonly EnvFile[], random = () => randomBytes(32).toString('hex')): string[] => {
    const secrets = new Map<string, string>();
    for (const { text } of files) {
        for (const [name, value] of readValues(text)) if (name.endsWith('_SECRET') && value) secrets.set(name, value);
    }
    const secretOf = (name: string) => {
        const value = secrets.get(name) ?? random();
        secrets.set(name, value);
        return value;
    };
    return files.map(({ text, example }) => {
        const values = readValues(text);
        const fill = (line: string) => {
            const [, name, value] = LINE.exec(line) ?? [];
            return name?.endsWith('_SECRET') && !value ? `${name}=${secretOf(name)}` : line;
        };
        if (text.trim() === '') return example.split('\n').map(fill).join('\n');

        const filled = text.split(/\r?\n/).map(fill).join('\n');
        const added = [...readValues(example)].filter(([name]) => !values.has(name));
        if (added.length === 0) return filled;
        return `${filled.trimEnd()}\n${added.map(([name, value]) => fill(`${name}=${value}`)).join('\n')}\n`;
    });
};
