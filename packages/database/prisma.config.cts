import path from 'node:path';
import 'dotenv/config';

export default {
    schema: path.join(__dirname, 'prisma/schema.prisma'),
    migrations: { path: path.join(__dirname, 'prisma/migrations') },
    datasource: {
        url: process.env.DATABASE_URL,
    },
};
