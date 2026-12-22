type Level = 'info' | 'warn' | 'error';

/** One JSON line per message. Never pass titles with editor names, tokens or whole events here. */
const write = (level: Level, message: string, data: Record<string, unknown> = {}) => {
    console[level](JSON.stringify({ time: new Date().toISOString(), level, message, ...data }));
};

export const log = {
    info: (message: string, data?: Record<string, unknown>) => write('info', message, data),
    warn: (message: string, data?: Record<string, unknown>) => write('warn', message, data),
    error: (message: string, data?: Record<string, unknown>) => write('error', message, data),
};

export const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));
