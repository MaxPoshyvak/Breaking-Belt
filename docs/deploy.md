# Deploy

| Part | Where |
|---|---|
| frontend | Vercel, root directory `apps/frontend` |
| backend, worker, Redis, PostgreSQL | Max's Oracle machine in Paris, `/opt/breaking-belt`, `docker-compose.prod.yml` |

The machine is shared with other projects, so the game has hard limits: 2 GB of memory and 1 core for everything. Each lives in `/opt/<name>`, and one Caddy in `/opt/proxy` gives all of them HTTPS.
Back up a file on the machine before changing it, and ask Max before any change there.

## First time on the machine

1. `/opt/breaking-belt/deploy.sh` is a copy of `deploy/deploy.sh`.
2. `/opt/breaking-belt/env/app.env`, mode 600, never committed. No quotes around values:

```sh
POSTGRES_USER=game
POSTGRES_PASSWORD=<openssl rand -hex 24>
POSTGRES_DB=breaking_belt
DATABASE_URL=postgresql://game:<the same password>@db:5432/breaking_belt
CORS_ORIGINS=https://<game>.vercel.app
PUBLIC_URL=https://<game>.vercel.app
JWT_SECRET=<openssl rand -hex 32>
SERVER_SECRET=<openssl rand -hex 32, the same one goes to Vercel>
```

3. `/opt/breaking-belt/backup.sh` is a copy of `deploy/backup.sh`, started daily by the crontab of the user `deploy`.
4. `/opt/proxy/caddy/sites/breaking-belt.caddy` is a copy of `deploy/breaking-belt.caddy`. Validate the config, then reload Caddy without a restart.

## Sign-in and the Telegram bot

Every line is optional. Without its lines a provider is off: the button is hidden, and without the bot token nobody gets messages.

| Variable | Vercel | `app.env` on the machine |
|---|---|---|
| `GOOGLE_CLIENT_ID` | yes | yes |
| `GOOGLE_CLIENT_SECRET` | yes | |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | yes | yes |
| `TELEGRAM_CLIENT_ID` | yes | yes |
| `TELEGRAM_CLIENT_SECRET` | yes | |
| `TELEGRAM_BOT_TOKEN` | | yes |

Set them on the machine first: a button on the site must not lead to a backend that does not know the provider.
On your own computer they go to `apps/frontend/.env`, and `bun run dev` copies the shared ones to the backend. The bot token goes to `apps/worker/.env`.

The address a provider sends the player back to is `<site>/api/auth/callback/<google | github | telegram>`, where `<site>` is `https://breaking-belt.vercel.app` or `http://localhost:3000`.

- **Google** (console.cloud.google.com, Google Auth Platform): an External app with the privacy page `<site>/privacy`, scope `openid` only, published to production. Then a client of the type "Web application" with both return addresses.
- **GitHub** (Settings, Developer settings, OAuth Apps): one app with both return addresses (**Add callback URL**).
- **Telegram** (@BotFather, the bot, Login Widget): add the site and the return address to Allowed URLs, then copy Client ID and Client Secret. Telegram does not say whether `localhost` is allowed. The bot token must be of the same bot.

## Reports of errors

The site, the API and the worker send their errors to Max's Project Hub with its package `hubsnag`, and Project Hub writes to Telegram. Without a key nothing is sent, and on your own computer nothing is sent even with it.

| Variable | Where |
|---|---|
| `NEXT_PUBLIC_PROJECT_HUB_API_KEY` | Vercel, Production only |
| `PROJECT_HUB_API_KEY` | `app.env` on the machine |

Both hold the same key of one project in Project Hub (Max, 2026-12-24). Everybody can see it in the code of the site. It can only send, but somebody could send junk with it and use up the limit of 60 requests a minute. If that happens, give the machine a key of its own. `PROJECT_HUB_URL` in `app.env` is only for an address other than the public one.

- What is sent: the error, its stack, the page or the route, the version and the browser. Secrets, queries of addresses, museum keys and values from Prisma queries are cut out first, see `packages/error-reports`.
- The same error is sent once a minute at most, and there are at most 20 reports a minute from each part of the game.
- Refusals such as "not enough money" are not errors. Another site that does not answer is reported after an hour.
- Project Hub writes about a **new** error once. It writes again only when the error comes back after "Resolved", so close an error there after fixing it.

## Every deploy

A push to `main` updates everything by itself: Vercel builds the site, and the `deploy` job in `.github/workflows/checks.yml` updates the machine after green checks.
The site is ready a few minutes before the backend, so a new site must work with the previous backend for that long. New variables go to both places before the merge.

The job logs in as `deploy` with the repository secret `VM_DEPLOY_KEY`. On the machine that key can only start `deploy.sh`, but the script runs whatever code it gets, so keep the key as safe as the machine itself.
`deploy/known_hosts` is the public key of the machine. `/opt/breaking-belt/deploy.sh` does not update itself: after changing `deploy/deploy.sh`, copy it there by hand.

By hand, if GitHub is not available:

```sh
git archive --format=tar.gz HEAD | ssh <machine> 'sudo -u deploy /opt/breaking-belt/deploy.sh'
```

The script builds the images, copies the database to `backups/` (7 last copies stay), runs the migrations and starts the new version.
If it does not become healthy in 3 minutes, the previous version comes back. Migrations are not undone.
The daily copy also goes outside the machine once `env/backup.env` has `BACKUP_UPLOAD_URL`. Needed before players have accounts (M4).

## Speed of long absences

Fills a separate database with 7 days of belt, measures, and deletes it. The game keeps running, but the database is busy for about a minute.

```sh
cd /opt/breaking-belt/releases/$(cat /opt/breaking-belt/current)
ENV_FILE=/opt/breaking-belt/env/app.env TAG=$(cat /opt/breaking-belt/current) docker compose -f docker-compose.prod.yml exec backend node dist/commands/measure-settle
```

## Vercel

A push to `main` deploys by itself. Set new variables here and on the machine before that. The game needs three, and sign-in needs those from the table above:

- `NEXT_PUBLIC_API_URL=https://breaking-belt.88-96-34-23.sslip.io/api`
- `AUTH_SECRET`: `openssl rand -hex 32`
- `SERVER_SECRET`: the same as on the machine. With it the API believes the visitor address that the frontend passes on, so the limit on new guests counts visitors and not Vercel.

## Alerts

`https://breaking-belt.88-96-34-23.sslip.io/api/health` answers 503 when the worker has been silent for a minute, and does not answer at all when the machine is gone.

1. Project Hub checks this address and the site, as two monitored links of the project, and writes to Telegram after two failed checks in a row.
2. Project Hub lives on the same machine, so it is silent when the whole machine is down. Nothing outside watches that for now (Max, 2026-12-24). A free monitor could check the same address.
