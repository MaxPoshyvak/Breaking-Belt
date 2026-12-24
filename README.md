<div align="center">

<h1><img src="docs/images/title.png" width="420" alt="Breaking Belt"></h1>

**A pixel-art factory game where every box on the belt really happened.**

Somebody has just edited Wikipedia. The ground has moved in Chile. A rocket has reached orbit.<br>
Moments later it rides past your robot arm. Catch it, turn it into something dearer, sell it.

[![Play now](https://img.shields.io/badge/play_now-breaking--belt.vercel.app-c49638?style=flat-square)](https://breaking-belt.vercel.app)
![English and Ukrainian](https://img.shields.io/badge/languages-English_%7C_Українська-5f8a3c?style=flat-square)
[![Checks](https://github.com/MaxPoshyvak/Breaking-Belt/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/MaxPoshyvak/Breaking-Belt/actions/workflows/checks.yml)

<a href="https://breaking-belt.vercel.app"><img src="docs/images/game.gif" width="100%" alt="Three arms catch boxes from the belt, machines work on them, then the best goods are loaded into a truck and sold for $6,982.75"></a>

**[Play in the browser](https://breaking-belt.vercel.app)**. Free, no sign-up, works on a phone too.

[The boxes](#the-boxes) · [How to play](#how-to-play) · [How it works](#how-it-works) · [Run it locally](#run-it-locally) · [Project map](#project-map)

</div>

## The boxes

Nothing on the belt is made up. Click any box to see what happened, when, and where to read more.

<p><img src="docs/images/card.gif" width="100%" alt="The mouse clicks a passing box, and a card opens with the title of the Wikipedia article, the time and a link to the change"></p>

| | Box | What has happened | Price |
|:-:|---|---|--:|
| <img src="docs/images/boxes/edit.png" width="36" alt=""> | **Small edit** | Somebody changed an article in one of more than 300 Wikipedias | $2 |
| <img src="docs/images/boxes/big_edit.png" width="36" alt=""> | **Big edit** | Somebody added 1,000 bytes of text or more | $5 |
| <img src="docs/images/boxes/new_article.png" width="36" alt=""> | **New article** | Wikipedia has one more page | $8 |
| <img src="docs/images/boxes/earthquake.png" width="36" alt=""> | **Earthquake** | Magnitude 2.5 or more, anywhere in the world | $15 |
| <img src="docs/images/boxes/hot_topic.png" width="36" alt=""> | **Hot topic** | Three different people edited the same article within an hour | $25 |
| <img src="docs/images/boxes/ai_news.png" width="36" alt=""> | **AI news** | A fresh story from an AI company, TechCrunch or Hacker News | $40 |
| <img src="docs/images/boxes/rocket_launch.png" width="36" alt=""> | **Rocket launch** | A rocket has reached orbit. Rare | $300 |
| <img src="docs/images/boxes/ai_release.png" width="36" alt=""> | **New AI model** | Somebody has released a new model. Very rare | $500 |

These are base prices. Most of them move once a day: the fewer such events there are in the world, the dearer the box.

## How to play

**1. Catch.** The belt never stops, and what nobody takes burns in the furnace. Every line has an arm with a filter: a source, one type of box, or your own words in the title.

**2. Plan.** Raw boxes are cheap, machines make them dearer. Every line has three places for them, and the order matters.

| Machine | What it does | What you can set |
|---|---|---|
| **Combiner** | Joins boxes from two neighbouring lines into a product | The recipe, and which of the two lines the product leaves on |
| **Scanner** | Adds 50% to the price, one thing at a time | What it takes, and its speed: from 20 seconds a scan down to 10 |
| **Packer** | Presses ten of the same into one pack for 30% more | What it takes. A shelf that never fills up can be emptied into the warehouse |
| **Notifier** | Writes to you in Telegram about the events on its line | The types and the words you care about |

<p><img src="docs/images/combine.gif" width="100%" alt="Small edits from the first line and a big edit from the second one become a digest, which rides on to the scanner and the packer"></p>

<details>
<summary><b>All seven recipes</b></summary>
<br>

| | Product | Made of | Worth |
|:-:|---|---|--:|
| <img src="docs/images/boxes/digest.png" width="36" alt=""> | **Digest** | 3 small edits + 1 big edit | $27.50 |
| <img src="docs/images/boxes/checked_article.png" width="36" alt=""> | **Checked article** | 3 small edits + 1 new article | $28 |
| <img src="docs/images/boxes/report.png" width="36" alt=""> | **Report** | 2 big edits + 1 hot topic | $63 |
| <img src="docs/images/boxes/day_map.png" width="36" alt=""> | **Map of the day** | 1 earthquake + 3 new articles | $97.50 |
| <img src="docs/images/boxes/front_page.png" width="36" alt=""> | **Front page** | 1 checked article + 1 hot topic | $117 |
| <img src="docs/images/boxes/sensation.png" width="36" alt=""> | **Sensation** | 1 report + 2 new articles | $127.50 |
| <img src="docs/images/boxes/exclusive.png" width="36" alt=""> | **Exclusive** | 1 AI news + 4 big edits | $300 |

The front page and the sensation need two combiners in a row.

</details>

<p><img src="docs/images/scanner.gif" width="100%" alt="The window of a scanner: it gets a filter that lets small edits ride past, and then a higher speed"></p>

**3. Rebuild.** Lift a machine and put it in another place, for free, as often as you like. Remove one, and 70% of its price comes back.

<p><img src="docs/images/move.gif" width="100%" alt="A scanner is lifted from the first line, the free places light up, and it is put on the second line behind the combiner"></p>

**4. Sell.** The truck pays the full price but needs five minutes to come back. The black market takes everything at once for 70%. Orders pay up to double, if you can put the whole order together in time. They start with the second line.

<p><img src="docs/images/order.gif" width="100%" alt="A special order for five reports and three front pages is delivered for $1,332, and the green truck drives away"></p>

**5. Leave.** The factory works while you sleep. When you are back, a report says what the arms have caught, up to seven days of it.

<table>
<tr>
<td width="36%" rowspan="2"><img src="docs/images/phone.gif" alt="The same factory on a phone: the lines, the warehouse and a truck that leaves with the goods"><br><b>On a phone</b><br>The same factory, made for a finger.</td>
<td><img src="docs/images/museum.png" alt="Two rocket launches in golden frames on a brick wall, with their names, dates and links"><br><b>The museum</b><br>Sell a rare box, or hang it on the wall and share the page.</td>
</tr>
<tr>
<td><img src="docs/images/winter.png" alt="The factory under snow with garlands along the lines and a snowman"><br><b>The New Year yard</b><br>From 20 December to 10 January everything is under snow.</td>
</tr>
</table>

## How it works

```mermaid
flowchart LR
    W[Wikipedia<br>live stream] --> K
    N[AI news<br>RSS, Hacker News] --> K
    E[Earthquakes, launches<br>USGS, Launch Library 2] --> K
    K[Worker<br>sorts events,<br>one box a second] --> P[(PostgreSQL)]
    K -- Redis --> B[Backend<br>NestJS]
    P <--> B
    B -- live belt, SSE --> F[Browser<br>Next.js + PixiJS]
    F -- sales, upgrades --> B
    K --> T[Telegram bot]
    G{{packages/engine<br>the rules of the game}} -.-> B
    G -.-> F
```

One worker listens to the world and puts one box on the belt every second. The belt is the same for every player.

The parts that were interesting to build:

- **A factory that works without working.** The server runs no timers for the players. It keeps the belt of the last seven days, and when you come back, it plays your factory over the part you missed. A player who is away costs almost nothing.
- **One set of rules.** `packages/engine` is pure code: no clock, no database, no randomness. The browser and the server both run it, so the picture never promises what the server will not pay for. A test checks that going from A to C at once gives the same factory as going from A to B and then to C.
- **Money that can't be doubled.** Only the server decides about money and stock. Every change locks the factory and carries an idempotency key, so two open tabs can't sell the same box, and a repeated request changes nothing.
- **No picture or sound files in the game.** Code draws every sprite pixel by pixel, and the browser computes every sound and all the music.
- **Two complete languages.** English and Ukrainian, down to the signs in the scene and the Telegram messages. A test fails when one of them lacks a text.
- **It tells when it breaks.** Errors from the browser, the API and the worker come to the author's Telegram, with secrets cut out of them first.
- **Respect for people behind the events.** Names of Wikipedia editors are never stored or shown, and an earthquake costs the same however strong it is.

| Part | Built with |
|---|---|
| Game and site | Next.js 16, React 19, PixiJS 8, Tailwind CSS 4, TanStack Query, next-intl |
| API | NestJS 12, Prisma 7, PostgreSQL 16, Server-Sent Events |
| Worker | Bun, BullMQ, Redis 7 |
| Shared | TypeScript 6, Zod 4, Turborepo |

## Run it locally

You need [Bun](https://bun.sh) 1.5, Node.js 22.12 or newer, and Docker.

```sh
git clone https://github.com/MaxPoshyvak/Breaking-Belt.git
cd Breaking-Belt
bun run dev
```

Open [localhost:3000](http://localhost:3000). That is all: `bun run dev` installs the packages, opens Docker if it is closed (on a Mac), fills the `.env` files, starts PostgreSQL and Redis, updates the tables and runs the apps. No keys are needed. Sign-in and the Telegram bot stay off until you add yours, see [docs/deploy.md](docs/deploy.md).

| Command | What it does |
|---|---|
| `bun run lint`, `bun run typecheck`, `bun run test` | The checks that run on every push |
| `bun run db:migrate` | Makes a migration after a change in `schema.prisma` |
| `bun run measure:settle` | Shows how long a factory needs to catch up after 7 days. Stop `bun run dev` first: it builds the backend |
| `bun run ai:not-a-release <event id>` | Turns a wrong "new AI model" into ordinary AI news |

> [!NOTE]
> The tests that need PostgreSQL and Redis are skipped unless `TEST_DATABASE_URL` and `TEST_REDIS_URL` are set. They empty the tables, so give them their own database.

## Project map

```text
apps/
  frontend/    the game and the site
  backend/     API, sign-in, the live belt
  worker/      listens to the sources, builds the belt, writes to Telegram
packages/
  engine/      the rules and all balance numbers, pure code
  types/       shared Zod schemas and types
  error-reports/  what the author hears when something breaks
  database/    Prisma schema and client
```

- [docs/spec.md](docs/spec.md): the rules of the game, the economy, the API
- [ARCHITECTURE.md](ARCHITECTURE.md): how the code is organised, and why
- [docs/style.md](docs/style.md): how the game looks and sounds

Found a bug or have an idea? [Open an issue](https://github.com/MaxPoshyvak/Breaking-Belt/issues).

## Thanks

To [Wikimedia](https://stream.wikimedia.org), [USGS](https://earthquake.usgs.gov) and [Launch Library 2](https://thespacedevs.com/llapi) for keeping their data open, and to the makers of the fonts Galmuri, Press Start 2P and Onest.
