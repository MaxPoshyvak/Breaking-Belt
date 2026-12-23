# Breaking Belt

A pixel-art factory game in the browser. The boxes on the belt are real events from the internet: somebody has just edited Wikipedia, a new article has appeared, an AI company has released a model, a rocket has reached orbit.

![Arms take boxes from the belt, a packer presses ten of them into a pack, and a truck takes the goods away](docs/images/game.gif)

**Play: [breaking-belt.vercel.app](https://breaking-belt.vercel.app)** (English and Ukrainian, no sign-up)

## How it works

- The live stream of Wikipedia edits, several news feeds, earthquakes (USGS) and rocket launches (Launch Library 2) come to one worker. It sorts them and puts one box on the belt every second. The belt is the same for everybody.
- An arm takes the boxes that match its filter, the machines on the line work on them, and they land in the warehouse. The rest burns in the furnace.
- You sell by truck for the full price, or on the black market at once for less, and buy faster arms, smarter filters, machines and new lines.
- The factory works while you are away. Nothing runs for it in the meantime: when you come back, the server reads the stored belt and works out what your arms have caught.

What is interesting inside:

- **One set of rules.** `packages/engine` is pure code that both the browser and the server run, so the picture never promises something the server will not pay for. A property test checks that settling a week at once gives the same as settling it piece by piece.
- **Safe money.** The server alone decides about money and stock. Every change has an idempotency key and locks the factory, so two tabs can not sell the same box.
- **No picture or sound files in the game.** All sprites are drawn by code pixel by pixel, and every sound is computed in the browser.

Next.js, PixiJS, NestJS, PostgreSQL, Redis, Turborepo and Bun. Rules of the game: `docs/spec.md`. Code structure: `ARCHITECTURE.md`. Look and sound: `docs/style.md`.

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
