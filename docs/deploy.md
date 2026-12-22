# Deploy

| Part | Where |
|---|---|
| frontend | Vercel, root directory `apps/frontend` |
| backend, worker, Redis | one machine, `docker-compose.prod.yml` |
| PostgreSQL | Supabase, free plan |

## Database

Turn off the Data API in the Supabase project settings. The game talks to PostgreSQL directly, and the API would open the tables to the internet.
Use the session pooler address as `DATABASE_URL`. From your computer:

```sh
DATABASE_URL='…' bun run db:deploy
```

## Machine

`.env.production` next to `docker-compose.prod.yml`, never committed:

```sh
DATABASE_URL=…
CORS_ORIGINS=https://<game>.vercel.app
PUBLIC_URL=https://<game>.vercel.app
# API_PORT=4000   if this port is taken on the machine
```

```sh
docker compose -f docker-compose.prod.yml up -d --build
```

The API listens on `127.0.0.1` only. The web server that is already on the machine sends the free subdomain to it over HTTPS.
For `/api/belt/stream` it must not buffer answers, and its read timeout must be longer than 30 seconds.

## Vercel

One variable: `NEXT_PUBLIC_API_URL=https://<api subdomain>/api`.

## Alerts

Point a free uptime monitor at `https://<api subdomain>/api/health`. It answers 503 when the worker has been silent for a minute,
and does not answer at all when the machine is gone.
