# Breaking Belt

A pixel-art factory game in the browser where the boxes on the belt are real internet events. Rules: `docs/spec.md`.

## Run it locally

You need [Bun](https://bun.sh) 1.5, Node.js 22.12 or newer, and Docker.

```sh
bun install
bun run dev                          # http://localhost:3000
```

`bun run dev` does the rest: installs new packages, opens Docker if it is closed (on a Mac), fills the `.env` files, starts PostgreSQL
and Redis, updates the tables and runs the apps.

Checks: `bun run lint`, `bun run typecheck`, `bun run test`. The tests that need PostgreSQL and Redis are skipped
unless `TEST_DATABASE_URL` and `TEST_REDIS_URL` are set. They empty the tables, so give them their own database.

`bun run measure:settle` shows how long a factory needs to catch up after 7 days. Stop `bun run dev` first: it builds the backend.

`bun run ai:not-a-release <event id>` turns a wrong "new AI model" into ordinary AI news.
