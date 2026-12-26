# Breaking Belt — Spec

A pixel-art factory game in the browser. The items on the belt are real events from the internet: Wikipedia edits, AI news, new AI models. You catch them with robot arms, pack them, sell them and upgrade the factory. It can also message you on Telegram when something you care about happens.

- Visual reference: `docs/design.pdf` (screens, machines, economy; text in Ukrainian, in-game labels in English)
- Style rules, sizes and colors taken from it: `docs/style.md`
- Architecture: `ARCHITECTURE.md`. Deviations are listed in §14 and must be added to its ADR table.
- The UI is in two languages, English and Ukrainian (§4). Code, comments and docs are in English.

## 1. Goals

1. A visitor understands the game and makes the first sale within 10 seconds, with no sign-up.
2. The factory keeps working while the player is away, without the server simulating every factory.
3. Portfolio piece: the hard parts (live ingest, deterministic offline settlement, safe concurrent sales) are real and tested.

Not goals for v1: making money, trading between players, chat, leaderboards.

## 2. Rules that never change

- The main belt never stops.
- While the player is away only the warehouse fills up. Money appears only when the player sells.
- Every upgrade changes what the factory can do, or a clear physical limit (speed, space).
- Notifications never earn money.
- The server is the only authority on money, stock and upgrades. The client only animates.

## 3. Core loop

1. Boxes ride the main belt from bottom to top. Whatever nobody takes burns in the furnace at the top.
2. Each line has an arm. The arm takes boxes that match its filter, if it is ready and there is room.
3. The box passes the machines on the line and lands in the warehouse.
4. The player sells: black market now for less, or by truck for the full price.
5. Money buys upgrades and new lines.

### New factory

Line 1 with a level 1 arm and filter set to Wikipedia, three empty machine slots, 12 boxes in the warehouse (8 `edit`, 2 `big_edit`, 2 `new_article`, worth $42 by truck at base prices), a truck waiting, $0.

## 4. Screens

### Factory (`/`)

- Main belt is vertical, on the left, moving **up** into the furnace.
- Lines are horizontal, go **right** to the warehouse, and stack **downwards**. A new line is always added below the last one.
- Vertical scroll shows more lines. The factory and the warehouse lie side by side and move together, like desktops on a Mac: with the `→` and `←` keys, the HUD button, a sideways swing on the touchpad or a finger.
- Clicking any box opens a card: what happened, when, link to the source.
- Pointing at a box or a product shows its name and its price by truck today. After a machine has worked on it, the sign also lists what every machine has added. When a machine makes a thing dearer, the money it added floats up next to it.
- An empty slot shows `+` and opens the machine picker: a card for every machine with a picture, what it does and its main effect. It fits on a laptop screen without scrolling.
- Every window has a cross at the top right. The cross and the title stay in sight while the rest scrolls.
- When a line takes nothing, a short note stands under its sign, never over a machine: "Arm is waiting" or "Warehouse is full". Pointing at it says why, the windows of the line and of the combiner say it in full.
- The sign of a line has its number and what its arm takes: a name, or small pictures of the boxes when there are several, then the words of the filter in yellow. What does not fit is `+2` and dots.
- HUD: money, orders (from the second line on, yellow when one can be delivered), warehouse fill, small notices ("Truck is waiting", a new or a ready order), one settings button.
- Notices stand in low plates side by side above the first line, never over its machines. A full warehouse and the button that sells are one notice. While a machine is being moved they are gone. In a window narrower than 1280 pixels a ready order has no notice, its button is yellow.
- After an absence a window says how many boxes were caught, what they bring, the rare ones by name, and that the warehouse is full, if it is.

### Warehouse (to the right of the factory, same page)

- Goods are kept on the left: one rack with a bay for each event type and each product, a small safe with 3 places, a workbench and a stand with the two newest pictures of the museum. All three open on a click; the upgrades of the warehouse and the truck are inside the workbench.
- Goods are sold on the right: the truck, the counter of the black market and, from the second line on, the smaller truck for orders. A click on it opens the orders.
- One click or one drag moves 1, 10 or all boxes of a kind; the player chooses how many. A click carries boxes to the truck, or to the black market while there is no truck. Nothing is sold before the player presses the button.
- The truck can be loaded only while it is here.
- "Choose by hand" lists everything in stock with the price of one thing for the chosen way to sell, and shows the sum at the bottom.
- "Load best" fills the truck with the most valuable stacks. Loading is client-side until the player presses "Send".
- **The look of this screen may change later.** Keep the warehouse scene replaceable: no game logic or price math in it.

### Phones

The same game in the browser, with the same rules. A window narrower than 640 or lower than 480 CSS pixels gets this layout; everything bigger looks as described above. It is made for phones from 360 pixels wide.

- **Upright:** the whole width of the factory fits the screen, with all three machine slots, and it scrolls down. Two screens and the orders are buttons at the bottom, the settings are a gear at the top. Notices stand above the buttons. A ready order has no notice, because its button is yellow and always in sight.
- **Upright, warehouse:** from top to bottom: the rack, how many boxes to take, the truck, the black market, the second truck. The truck and its buttons are in reach without scrolling on most phones.
- **On its side:** the same picture as on a computer, a little closer, and both screens scroll down. Notices stand at the bottom right. The title and the buttons of a window are lower than usual, so more of its content is seen.
- In the window of a packer the filter is offered above the shelves. On a computer it stands under them.
- A finger does everything the mouse does:
  - a tap on a box or near it opens its card, and the sign with the price stays at the box until the card is closed. The card takes the half of the screen where the box is not;
  - a tap on "Arm is waiting" opens the window of the line, which says why in full;
  - a machine that is being moved stays lifted, and a tap on a lit place puts it there. The factory still scrolls meanwhile;
  - in the warehouse a finger that starts on a box drags it, and the screen scrolls by itself near an edge. A finger anywhere else scrolls. A tap sends boxes to the truck, as a click does.

### First visit and settings

- The first visit opens one small dialog over the running factory: language and sound. The browser language and "sound off" are preselected, so one click on "Play" is enough. It is shown once; the choice is kept in a cookie. The 10 seconds from §1 are counted from that click.
- The switch in the first visit is for everything that is heard. In the settings the music has its own switch, separate from the sounds.
- The settings button in the HUD works for guests too. A guest sees only language, sound and music. A signed-in user also sees connected accounts, time zone, sign out everywhere and account deletion.
- There are no separate language or sound buttons on the game screen.

### Seasons

- Around the New Year (20 December to 10 January, UTC, the same for everyone) the yard is under snow: decorated pines, a snowman, gifts, garlands on the furnace and along the lines, falling snow. The warehouse has a tree, a garland and snow on the road.
- A season changes only the look and the music: no rules, no prices, no texts.
- The days of a season are in one place, `shared/lib/season/season.ts`. Halloween is planned next.
- With `prefers-reduced-motion` no snow falls and the lights do not blink.

### Languages

English and Ukrainian from the first release. Both are complete: no screen, error or Telegram message exists in only one of them.

- `next-intl`. English at `/`, Ukrainian at `/uk`. First visit follows the browser language, English if it is neither.
- An `EN / UA` switch in the first-visit dialog and in settings. It changes the language without a reload and without resetting the scenes. The choice is kept in a cookie and, for saved users, in `User.locale`.
- Everything is translated: HUD, labels inside the Pixi scenes, machine and event type names, dialogs, errors, the away report, page metadata, Telegram messages.
- Event titles are **not** translated. They stay in the language of the source.
- Plurals use ICU messages. Ukrainian needs `one`, `few` and `many`: 1 коробка, 2 коробки, 5 коробок.
- Numbers, dates and money go through `Intl` with the current locale. Money is always `$`.
- Labels in the scenes resize to their text. Ukrainian is often longer, so no fixed-width signs.

### Fonts

Checked against the full Ukrainian alphabet, including Ґ Є І Ї Й and the apostrophe.

| Font | Use | Note |
|---|---|---|
| Galmuri9 | labels in the scenes, digits and `$` drawn twice as thick | complete, letters 9 pixels tall. Chosen after Tiny5, whose letters of 5 pixels were hard to read |
| Press Start 2P | logo and large headings | complete, but capital Й Ї Ґ look like small letters: don't set Ukrainian in all caps |
| Onest | HUD, buttons, box cards, dialogs, settings, any longer text | normal readable font, complete |

- Do **not** use Pixelify Sans: the package we tested lacks the capital letters І, О, П.
- Onest and Press Start 2P come from Google Fonts. Load them with `next/font`, subsets `latin` and `cyrillic`. Galmuri9 is not there: a copy cut down to Latin and Cyrillic lies next to the page with its license (OFL).
- Pixel fonts are used only at whole multiples of their pixel grid, so the pixels stay square.
- Pixi must wait until the fonts are loaded before drawing text.

## 5. Events

### 5.1 Sources in v1

**Wikipedia** — `https://stream.wikimedia.org/v2/stream/recentchange` (Server-Sent Events, public)

- The server closes connections after 15 minutes. Reconnect with `Last-Event-ID` to continue from the same place.
- Send a descriptive `User-Agent` with a contact: the public address of the game, not a personal email.
- Drop events where `meta.domain === 'canary'`, bot edits, and anything outside the article namespace (`namespace !== 0`).
- Use only `type: edit` and `type: new`. The belt takes every language Wikipedia, more than 300 of them, but not the ones for testing the software. The rule lives in `apps/worker/src/config/sources.ts`.
- Somebody who creates more than 3 new articles in 10 minutes (`MASS_AUTHOR`) works like a bot, even without the bot flag. The rest of their articles is ignored: neither on the belt nor in the counters. Without this one person on a small Wikipedia can create 20 articles a minute for hours.

**AI news** — RSS, polled every 5 minutes

- `https://openai.com/news/rss.xml`
- `https://deepmind.google/blog/rss.xml`
- `https://huggingface.co/blog/feed.xml`
- `https://blog.google/innovation-and-ai/technology/ai/rss/`
- `https://mistral.ai/news/rss`
- `https://techcrunch.com/category/artificial-intelligence/feed/` (its terms ask for the source name and a link to the article, the box card shows both)
- Hacker News items with 20+ points matching AI keywords. If a story lives on a site we don't link to, the box opens its Hacker News discussion
- Anthropic has no official RSS feed. Catch Claude releases through news and Hacker News items that link to `anthropic.com`.
- Check every feed URL and its terms before wiring it in. Deduplicate by canonical URL. Stories older than 12 hours are ignored.

### 5.2 Types

| Code | Rule | Base price | Target on belt |
|---|---|---|---|
| `edit` | Wikipedia edit, small | $2 | 38 / min |
| `big_edit` | Wikipedia edit that adds a lot of text (1,000+ bytes) | $5 | 12 / min |
| `new_article` | `type: new` | $8 | up to 9 / min |
| `hot_topic` | same article edited by 3+ different people within 60 min; at most once per article per 6 h | $25 | about 440 a day |
| `ai_news` | item from an AI source | $40 | 1 per 4 min |
| `ai_release` | new AI model: official source or link to it, plus release keywords | $500 | rare |
| `earthquake` | USGS, magnitude 2.5 and more, the whole world | $15, always | about 55 a day |
| `rocket_launch` | Launch Library 2, a launch to orbit that went well | $300 | rare, about 0.8 a day |

`ai_release` and `rocket_launch` are the **rare** types. An `earthquake` costs the same whatever its magnitude and never gets dearer or cheaper, and it has no jackpot effects, because people may be hurt. For the same reason a failed launch is not a box. Prices, thresholds and rates are starting guesses. Measure the real rates in the first week and tune the thresholds.

Measured on 2026-12-22 in four windows of the day, events a minute on all Wikipedias:

| | Quietest | Busiest |
|---|---|---|
| `edit` | 108 | 226 |
| `big_edit` | 5.6 | 9.9 |
| `new_article`, with the limit for one author | 3.7 | 8.4 |
| `hot_topic`, with 5 people | 0 | 0.1 |

So there are always enough small edits, and they take the places that the other types leave free. With 5 different people a hot topic came only about 60 times a day, so three recipes could hardly be made. Max chose 3 people on 2026-12-23: about 440 a day, one in 3–4 minutes.

Keyword rules make mistakes, so there is a small admin action "not a release" that reclassifies an event to `ai_news`. In v1 it is a command in `apps/worker`, there is no admin screen. Boxes that are already caught do not change.

Earthquakes and launches, checked on 2026-12-23:

- USGS: the feed `2.5_day.geojson`, every 5 minutes, explosions in quarries are skipped, older than 6 hours are ignored. The data is in the public domain; USGS asks to be named, the box card does it. In a week there were 51 a day, in a month 83, because big ones have many aftershocks. The number of an earthquake can change, so all its numbers are compared.
- Launch Library 2: every 30 minutes, without a key (it allows 15 questions an hour). It gives no page for people, so the box opens the page of the same launch on `spacelaunchnow.app`, which shows the same data. Launches older than 48 hours are ignored, suborbital ones too.
- The source of both for the filter is `earth`, "Earth and space". So a line that catches earthquakes also takes the rockets.

### 5.3 The belt

The world has one belt, the same for everyone. It has a slot every second, 60 per minute (`SLOT_SECONDS`). For each slot the worker picks:

1. a waiting `ai_release`, then `rocket_launch`, `ai_news`, `hot_topic` and `earthquake`;
2. otherwise a random recent Wikipedia event: 63% `edit`, 21% `big_edit`, 16% `new_article`.

If there is nothing, the slot stays empty. Randomness exists only here, in the worker.

The worker fills every slot 30 seconds ahead (`BELT_LEAD_SECONDS`). Everybody knows the box while it is still riding from the edge of the screen, so the arms on the screen take exactly what the server counts, and a change applies at once.

`slotAt` is the moment when the box reaches the eighth line. Lines stand 3 slots apart, so the box is at the seventh line 3 seconds later and at the first one 21 seconds later, no matter how many lines the player has.

### 5.4 Prices

- The worker keeps one counter per type per day, counted **before** sampling.
- Multiplier = `clamp(sqrt(expected / actual), 0.5, 2)`. Common types use the last 24 h, rare types the last 30 days.
- Recomputed once a day, and moves at most 20% per day. The job runs every hour and does nothing when the prices of the day are ready, so a night without the worker is not a day without prices.
- `expected` is `EXPECTED_PER_DAY` in `balance.ts`. The numbers come from the measurement in §5.2 and have to be checked after a week. They count events on all Wikipedias, so they change together with the list of sources.
- Until a type has 7 days of data (30 for rare), the multiplier is 1.
- Prices are the same for all players. A stack is valued at the moment of sale.
- No AI is used for pricing.

### 5.5 Content safety

- Store and show only the article title, wiki, type, time and link. Never store or show editor names or edit comments. Editor ids for `hot_topic` and for the limit of new articles are hashed and kept in memory only.
- Titles are rendered as plain text. A basic blocklist hides obscene titles.

## 6. Lines, arms, filters

- Up to 8 lines. Three full arms take 36 boxes a minute and eight take 96, so with many lines the boxes of the dear types run out first, and a line for small edits is the one that always has work.
- A box passes the **lowest line first**, then the next one up. If two filters match, the lower line gets it.
- Arm cooldown = `60 / rate` seconds. When an arm takes a box at time `t`: `readyAt = max(readyAt, t - 1) + cooldown`. This keeps the average exact on a 1-second grid (checked for all five rates).
- An arm takes a box only if there is a free warehouse slot for it, counting what the machines still hold (§7).

Filter levels:

| Level | Can select |
|---|---|
| 1 | one source (Wikipedia or AI) |
| 2 | one exact type |
| 3 | several types and up to 5 keywords (case-insensitive, matched on the title) |

**Rare boxes** are always taken by the lowest line whose source matches. They ignore cooldown, chosen type and keywords. They go to the safe; if the safe is full, to the warehouse; if both are full, they burn.

Changing a filter within its level is free.

The player only picks pictures of boxes, grouped by source. There is no switch between kinds of filters: "all of Wikipedia", "one type" or "several types and words" follows from what is picked. The rare box of a source is shown next to the others with "always", because the arm takes it anyway.

## 7. Machines

Three slots per line, processed left to right.

| Machine | Effect |
|---|---|
| Combiner | Joins parts from two neighbouring lines into a product that costs more than the parts |
| Scanner | Price ×1.5. One thing every 20 seconds, or every 10 with upgrades. The rest rides past unscanned |
| Packer | 10 identical things become 1 pack: price ×1.3, takes 1 slot. Needs filter level 2+ |
| Notifier | Free. Sends a copy of matching events to Telegram. The box continues. Needs filter level 2+ |

- Machines can be moved between slots and lines for free. "Move" in the window of the machine closes it, the machine follows the mouse and the places that fit light up. A click on one of them puts it there, Esc or a click elsewhere leaves it where it was. With the keyboard the same places are buttons.
- A machine can be removed for 70% (`REFUND_PERCENT`) of what the last one of its kind cost, and for the same share of its own filter and speed. Buying it again costs the full price, so buying and removing never earns. What waits inside goes to the warehouse, so there must be room for it. Lines and their upgrades are not given back.
- Clicking a machine opens its window: what it does, how it is doing now, what waits inside (on shelves like in the warehouse) and its settings. "Move" and "Remove" stand at the bottom of every machine window, always in sight, with what they cost or bring. "Remove" asks once more.
- The window of the combiner has two parts: on the left what lies in it and which line brings what, on the right the recipes. It shows only its own two lines, not the whole factory. Two buttons say on which of these lines the product leaves.
- "Apply" always stands at the bottom right of a window.
- The window of a scanner or a packer sells its upgrades and, once the filter is bought, shows its settings: the player picks pictures of boxes and products.
- One packer, one scanner and one notifier per line. At most 4 combiners.
- Rare boxes skip all machines.
- A line needs a free warehouse slot only for what really comes out of its machines. A part that stays in a tray and a box that waits in a packer take no slot. If there is no room for a finished pack or product, the arm leaves the box that would finish it on the belt.
- The notifier is offered in the game from M4, when there is somebody to send to.

### Combiner

- It stands on two neighbouring lines and takes the same slot on both.
- It has one recipe at a time. The first part comes from the upper line, the second from the lower one; a button swaps them. A part on the wrong line rides past, so the player has to plan which line catches what.
- The product leaves on the lower line, or on the upper one if the player chooses so. It goes through the machines of that line to the right of the combiner. The choice is free, and the arrows on the machine show it. Both lines go on with everything that the combiner did not take.
- It takes only plain boxes and plain products. Scanned things and packs ride past.
- The player can also put parts in by hand: every tray in the window has a button that moves one plain thing of this part from the warehouse, one click for one thing, free. There is no "fill all" and nothing happens by itself. A full tray takes no more. The other button sends the whole tray back to the warehouse, as much as there is room for. When the thing completes the recipe, the product leaves at once and goes through the machines to the right, as usual. In a simulation with the real engine, one hour of clicking earned about 5–14% more than the best layout without clicks, and catching everything overnight to craft by hand brought less than a tenth of what a planned layout with packers brings.
- Each tray holds 10 of its part. A part that has no room is surplus: it rides on through the next machines to the warehouse and is sold as usual. The last 20% of the warehouse (`COMBINER.keptPercent`) are kept from surplus: from there on the arm leaves it on the belt, so that a long absence still has room for products. There is no setting for this. It was half at first, but then arms stood in front of a half-empty warehouse. In a simulation of 8 layouts and absences of 2, 8 and 24 hours, keeping nothing earned 81% of the best result, 20% earned 89% and half 95%. Over a night of 8 hours 20% earns 84% and half 92%.
- Changing the recipe is free. The old parts go to the warehouse, so there must be room for them. When the combiner moves, the parts stay inside.

| Product | Code | Parts | Multiplier | Base price |
|---|---|---|---|---|
| Digest | `digest` | 3 `edit` + 1 `big_edit` | ×2.5 | $27.50 |
| Checked article | `checked_article` | 3 `edit` + 1 `new_article` | ×2 | $28 |
| Report | `report` | 2 `big_edit` + 1 `hot_topic` | ×1.8 | $63 |
| Exclusive | `exclusive` | 1 `ai_news` + 4 `big_edit` | ×5 | $300 |
| Front page | `front_page` | 1 `checked_article` + 1 `hot_topic` | ×3 | $117 |
| Sensation | `sensation` | 1 `report` + 2 `new_article` | ×2.5 | $127.50 |
| Map of the day | `day_map` | 1 `earthquake` + 3 `new_article` | ×2.5 | $97.50 |

The front page and the sensation need two combiners in a row: the first one, for example, on lines 1 and 2, the second one on lines 2 and 3, further right. A row can also go up, when the first one sends its product to the upper line. The multiplier counts once, on today's prices of all the boxes inside: the multiplier of the first product is not added.

The game says what is missing: the window of the combiner lists first the recipes that the lines can already make, and shows which line has to catch what. It also warns when the arm takes a part only by the words in its filter, because then few of them come.

### Scanner and packer

- While the scanner rests, a yellow scale on its screen fills up. When it is ready, the screen is green.
- The scanner takes a plain box or product, once. It does not take packs, so it is useful only to the left of the packer.
- The packer takes boxes, products and scanned things. Each kind waits separately, scanned and plain never share a pack. When it moves to another line, what waits in it goes to the warehouse, so there must be room for it. Every shelf in its window has a button that sends its goods to the warehouse, free, as unpacked things. If there is little room, as much as fits goes and the rest stays. Every shelf also has a button that adds one thing of its kind from the warehouse, one click for one thing, so the player can finish a pack. It works only on a shelf where something already waits. A pack finished by hand rides out of the packer when the window is closed. In a simulation with the real engine, an hour of clicking earned about 4–12% more with planned layouts.
- A scanner and a packer can get a filter, bought once for each machine: take only these types, or all except these. What the filter does not let in rides on as if the machine was not there, and does not make the scanner busy. Setting it is free. Goods that wait in the packer and are not let in any more go to the warehouse, so there must be room for them. Right after buying, the filter lets everything in.
- The speed of the scanner is bought for each one apart: 20 → 15 → 12 → 10 seconds. The filter and the speed move together with the machine.
- Order of the multipliers: parts × recipe, then ×1.5 for the scanner, ×1.3 for the pack, and ×1.3 or ×2 for an order. Do not add more multipliers.

### Notifier rules

- Fires when a matching event appears on the belt, even if the arm is busy or the warehouse is full.
- `edit`, `big_edit`, `new_article` and `earthquake` send instant messages only with keywords. Without keywords they go to the digest.
- At most 20 instant messages per user per day. The rest go into one digest at 20:00 in the user's time zone.
- If the bot is blocked, turn notifications off and show it in the HUD. Signing in with Telegram once more turns them on again.
- The bot says hello once after Telegram is connected, and again after it was blocked and connected anew. It answers `/start` the same way; a chat without a factory gets a link to the game.
- One notifier per line. It works only while Telegram is connected: otherwise its lamp is red, and clicking it offers to connect.
- A box counts as sent for a player once, also after a retry and when two lines match it.
- `ai_news`, `ai_release`, `hot_topic` and `rocket_launch` are always sent right away, up to the daily limit.
- For a rare box, the notifier on the line that takes the box sends the message.
- Messages describe the event only. They don't say where the box went, because the factory is not settled at that moment.
- The digest shows the warehouse fill. The digest job settles the factory in memory for that one number and saves nothing.

## 8. Warehouse and selling

| Way | Price | Rule |
|---|---|---|
| Black market | 70% | any amount, instantly |
| Truck | 100% | 20 slots at level 1. It waits until sent; the next one comes 5 minutes after departure |
| Order truck | 130% or 200% | only a whole order, at any moment, see below |

- Stock is stored as stacks: `(type, scanned, packed) → count`. The type is an event type or a product.
- A rare box from the safe is sold like any other box: it takes one truck slot, or goes to the black market for 70%. It can also hang in the museum.
- When the warehouse is full, lines stop and new boxes burn. The safe and the notifier keep working.
- Money is stored as integer cents. Round down per stack.

### Orders

- The first one comes right after the second line is bought, then one every 30 minutes. An order lives 8 hours. At most 3 are open: while they are, no new ones come.
- It asks for 1–2 kinds of goods that the factory makes: as much as fits in the truck of the player, but not more than the factory makes in 20 minutes. How much that is comes from the real rules, run over a made-up ordinary belt (`forecast.ts`). When there is a packer on the way, it asks for packs. Lines with keywords do not count: nobody knows when a keyword comes up.
- Every third one is special: one product that the factory does not make now, but could with another recipe in one of its combiners and other filters. Without a combiner every order is usual.
- A usual order pays ×1.3, a special one ×2, at the prices of the moment of delivery. Scanned goods count too, are taken first and keep their ×1.5.
- The second truck takes only a whole order. It does not hold the first truck and has no 5 minutes to wait.
- "Load best" leaves the goods of open orders alone. By hand the player can sell them.
- Refusing is free. The next order still comes by the timetable.
- Orders are a part of `settle`: they depend only on the factory, the number of the order and the time, so a long absence gives the same orders as many short visits.
- In a simulation orders add 5–30% to the income of a player who sells by hand before leaving, about 15% with an hour a day. With visits of 15 minutes special orders are rarely worth the change.

### Museum

- A rare box from the safe can hang in a frame instead of being sold. It leaves the safe, so its place is free again. The number of frames has no limit.
- It brings no money. It can go back to the safe when there is a place, and be sold from there.
- Each picture shows what it was, the title, the day it was caught and a link to the source. The newest event is first.
- A guest has a museum too. A public page needs an account, and the player turns it on.
- The public page opens without signing in, at `/museum/<key>`. The key is random. The page says nothing about the player: no name, no money, no factory. Search engines are asked not to list it.
- Turning the page off kills its address. The next one is new.

## 9. Upgrades

| Upgrade | Levels | Cost of each step |
|---|---|---|
| Arm, per line | 5 → 6.5 → 8 → 10 → 12 boxes/min | $60, $500, $3,000, $12,000 |
| Filter, per line | 1 → 2 → 3 | $150, $4,000 |
| Warehouse | 100 → 160 → 250 → 400 → 600 slots | $120, $800, $4,000, $16,000 |
| Truck | 20 → 30 → 45 → 60 slots | $200, $1,500, $8,000 |
| New line | 2nd to 8th | $400, $8,000, $25,000, $50,000, $100,000, $200,000, $400,000 |
| Line belts, all lines at once | ×1 → ×1.5 → ×2 → ×3 speed | $80, $400, $2,000 |
| Packer | 1st, 2nd, 3rd, then each | $1,000, $3,000, $9,000, $20,000 |
| Combiner | 1st to 4th | $700, $20,000, $50,000, $100,000 |
| Scanner | 1st, 2nd, 3rd, then each | $3,000, $15,000, $40,000, $60,000 |
| Speed of a scanner, each one apart | 20 → 15 → 12 → 10 seconds | $2,500, $7,000, $15,000 |
| Filter of a scanner or a packer, each one apart | one | $1,500 |

The speed of the line belts is only for looks: what an arm takes is counted at once, so a faster belt brings no more money, and the game says so. The main belt is the same for all players, and nobody can buy a faster one.

Total: $1,835,880. All of these numbers live in `packages/engine/src/balance.ts` and nowhere else.

Pace from a simulation with the real rules, the measured rates of events and orders. The player always picks the best layout, so real players are slower:

| | 1 hour a day | 4 × 15 min a day |
|---|---|---|
| 2nd line | day 1 | day 1 |
| 3rd line | day 3 | day 1 |
| 4th line | day 4 | day 2 |
| 6th line | day 7 | day 3 |
| 8th line | day 12 | day 5 |
| Everything bought | day 13 | day 5 |

What the lines bring, everything else at the highest level, the player is here, with orders:

| Lines | 3 on the old belt (30 a minute) | 3 | 4 | 5 | 6 | 8 |
|---|---|---|---|---|---|---|
| $ a minute | 214 | 262 | 411 | about 410 | 482 | 553 |

The fifth line alone brings little, the sixth completes the third pair for a combiner.

Faster scanners: with all of them at 10 seconds the same layouts earn about 4–14% more, and the first step gives the most of it. Fewer than 10 seconds would add almost nothing, because a line makes 3–5 products a minute. The table of the pace above was made before the scanner speed and the filters.

The same model says that no layout is the best one always. While the player is here the best last machine on a line is mostly the scanner; over a night, when the warehouse fills up, it is mostly the packer. The best recipe depends on how many hot topics there are.

## 10. How the factory works while you are away

The server does **not** tick factories. It stores what was on the belt and calculates a factory only when someone looks at it.

- `BeltMinute`: one row per minute with up to 60 entries `[slot, type, eventId]`. Kept for 7 days. `slotSeconds` says how far apart the slots of this minute are: minutes from before 2026-12-23 have 2 seconds, and nobody rewrites them.
- `Factory.takenSlots`: boxes that a lower line took while the settled moment is between two lines. At most a few numbers.
- `Factory.settledAt`: the time up to which the factory is calculated.

`settle(factory, minutes, matches, now)` is a pure function in `packages/engine`:

1. Go through the belt slots from `settledAt` to `now`, oldest first.
2. Offer each box to the lines, lowest first, using the rules in §6–7.
3. Return the new state and a report: boxes caught, estimated value, rare boxes.

Details:

- If `settledAt` is older than 7 days, start from 7 days ago.
- Read minutes in chunks of 6 hours. Once all lines are stopped, skip ordinary boxes and check only rare ones.
- Keyword filters: the backend finds matching event ids with one query per window and passes them in as `matches`. The engine does no I/O.
- `bun run measure:settle` measures an absence of 7 days on a full belt, in a database of its own.
- "While you were away" is shown after a break of 10 minutes or more (`AWAY_MINUTES`), if the arms took anything. The value is what the new boxes would bring by truck. The server repeats the report for 5 minutes in case an answer is lost; the browser shows it once, in one tab.
- The same function runs in the browser between server syncs, so the animation shows what the server will calculate.
- `settle` runs at the start of every factory read and every mutation, inside the same transaction.

**Required property:** settling once from A to C gives exactly the same state as settling A to B and then B to C.

## 11. Accounts

### Guest first

- `/` shows a live starter factory without creating anything in the database.
- On the first action (first sale, first upgrade) the client calls `POST /auth/guest`, and the action is applied to the new factory. Bots and drive-by visits create no rows.
- The boxes the guest has already seen being caught must not disappear. The client sends the time the page was opened, and the new factory is settled from that time, but from no more than 30 minutes ago.
- Guest creation is rate-limited per IP.
- Tell the guest plainly: clearing the browser loses the factory unless they sign in.
- Guests inactive for 90 days are deleted.

### Sign-in: Google, GitHub or Telegram

All three are one-button OAuth/OIDC redirects through NextAuth. The user picks any of them and can connect more later in settings.

| Provider | NextAuth sends | Backend verifies |
|---|---|---|
| Google | `id_token` | signature (JWKS), `iss`, `aud`, `exp` |
| Telegram | `id_token` | signature (JWKS), `iss = https://oauth.telegram.org`, `aud` = bot id, `exp` |
| GitHub | `access_token` | token belongs to **our** OAuth app (GitHub "check a token" endpoint); its answer already has the user id |

Telegram notes:

- Standard OIDC with PKCE. Discovery: `https://oauth.telegram.org/.well-known/openid-configuration`. Client id, secret and redirect URLs are set in @BotFather.
- Telegram refuses the long `state` that NextAuth makes, so this provider relies on PKCE alone. Google and GitHub use both.
- There is no UserInfo endpoint; read claims from the `id_token`. NextAuth needs one in the discovery document, so the addresses are set by hand in our provider.
- Scopes: `openid profile telegram:bot_access`. The last one lets our bot message the user, so no separate bot step is needed. Do not request the phone number.

Google is asked only for `openid` and GitHub for no scope at all. We keep the id of the account at the provider and nothing else: no name, email or picture. A provider without keys in the environment is switched off and its button is hidden, so the game also runs without any keys.

### Tokens

`POST /auth/guest` and `POST /auth/oauth` both return our own `accessToken` + `refreshToken`. The guest is a NextAuth Credentials provider. From there the flow is ARCHITECTURE.md §5 unchanged: the refresh token stays in the server-side cookie. `User.tokenVersion` allows "sign out everywhere".

### Guest → account

1. Before the redirect, the client calls `POST /auth/upgrade-token` with the guest session. The one-time token (10 min) is kept in an HttpOnly cookie.
2. The NextAuth callback sends it with the provider token to `POST /auth/oauth`.
3. New identity → it is attached to the guest user, progress is kept.
4. Identity already has a factory → that saved factory is opened. Warn **before** the redirect that this can happen. The guest factory is kept for 7 days, then deleted.

### Rules

- Never merge accounts by email. Connecting another provider works only while signed in: it is the same flow with an upgrade token, and the token says whose account it is.
- If a signed-in player connects an identity that belongs to another account, nothing changes and an error is shown. Only a guest moves to the saved factory.
- The access token stops working at once after "sign out everywhere" and after deletion: the API compares `tokenVersion` on every request.
- An identity belongs to one user. If it is taken, show an error.
- The last sign-in method cannot be disconnected.
- A Google or GitHub user connects Telegram with the same OIDC flow when they place a notifier.
- Settings has "Delete my account and factory".
- A privacy page in both languages is linked from the site. Google requires one for a public sign-in.

## 12. System

```text
Wikipedia SSE ─┐
AI RSS ────────┴─> worker: classify → belt → Postgres
                     │                         │
                     └── Redis pub/sub ──> backend ── SSE ──> browser (PixiJS)
                     └── notifier ──> Telegram bot
```

- **apps/worker** — holds the Wikipedia connection, polls feeds, classifies, builds the belt, writes `BeltMinute` and counters, recomputes prices, sends notifications, cleans up. Must run 24/7 on a host that does not sleep. Only one instance builds the belt (Redis lock).
- **apps/backend** — REST API, auth, SSE broadcast of the belt.
- **apps/frontend** — Next.js on Vercel. PixiJS draws both scenes; React draws HUD, dialogs and settings.
- **packages/engine** — pure game rules and `balance.ts`.

If the worker was down, the minutes are missing and nothing is caught for them. The Wikipedia stream resumes, but do not rebuild past belt minutes.

The counters and the place in the stream are saved in one transaction, and only if the place is still where this worker left it. So a restart, or a frozen worker that wakes up after another one took over, never counts an event twice.

### Hosting

Everything runs on free plans.

| Part | Where |
|---|---|
| frontend | Vercel, free `*.vercel.app` address |
| backend, worker, Redis, PostgreSQL | Max's Oracle Cloud virtual machine in Paris, Docker Compose, free subdomain with HTTPS |

- Redis stays on the machine: BullMQ polls it all the time, which eats the request limits of free hosted Redis.
- PostgreSQL is on the machine too. The worker writes every minute, so the database never idles, and a plan that counts compute hours (Neon free: 100 CU-hours a month) runs out. Supabase free allows 2 active projects, and both are taken by other projects.
- The machine is shared with other projects, so the game gets at most 2 GB of memory and 1 core. The database is copied every day, also to a place outside the machine.
- Oracle may reclaim an Always Free machine that stays idle for 7 days. Watch the machine and get an alert when the worker stops.

### Data model

```text
User          id, isGuest, tokenVersion, locale?, timezone?, digestDay?, deleteAfter?, createdAt, lastSeenAt
Identity      id, userId, provider, providerUserId, telegramId?, canMessage     unique(provider, providerUserId), unique(userId, provider)
UpgradeToken  userId (pk), tokenHash, expiresAt                                 works once, 10 minutes
Factory       id, userId (unique), moneyCents, warehouseLevel, truckLevel, lineBeltLevel, truckReadyAt, settledAt, takenSlots (json), orders (json)?, away (json)?, museumKey?, version
Line          factoryId, position, armLevel, filterLevel, filter (json), armReadyAt, packBuffer (json)   key(factoryId, position)
LineMachine   factoryId, line, slot, kind, state (json)                          key(factoryId, line, slot)
Stack         factoryId, type, scanned, packed, count                            key(factoryId, type, scanned, packed)
SafeItem      factoryId, eventId, type, title, url, caughtAt                     key(factoryId, eventId)
MuseumItem    factoryId, eventId, type, title, url, caughtAt, hungAt             key(factoryId, eventId)
Event         id, type, source, title, url, occurredAt, meta (json), storyKey?, createdAt   kept 8 days
BeltMinute    minute (pk), slotSeconds, boxes (json)                                   kept 7 days
StreamPosition source (pk), position, savedAt
TypeDayCount  type, day, count                                                   kept forever
TypePrice     type, day, multiplier
ActionLog     factoryId, idempotencyKey, response, createdAt                     unique(factoryId, idempotencyKey), kept 24 h
Notification  id, userId, eventId, status, sentAt                                unique(userId, eventId), deleted with the event
```

`SafeItem` and `MuseumItem` copy the title and link so they survive the 7-day cleanup.

Lines are numbered from 1 at the top and machine places from 1 on the left. The numbers never change, so they are also the ids. A combiner is stored with the upper of its two lines. `LineMachine.state` holds the recipe and the trays of a combiner, and when a scanner is ready again.

### API

```text
GET    /belt/stream                     SSE, public
GET    /belt/recent                     last 2 minutes, or everything after `?since`, public
GET    /events/:id                      box card, public
GET    /prices                          public
GET    /health                          public, 503 when the belt has stopped

POST   /auth/guest | /auth/oauth | /auth/refresh | /auth/upgrade-token
POST   /auth/logout-all                 raises tokenVersion
GET    /me      DELETE /me
PATCH  /me                              { locale?, timezone? }
DELETE /me/identities/:id               the last one stays

GET    /factory                         settles, returns state + away report
POST   /factory/lines
POST   /factory/upgrades                { kind, line?, slot? }
PATCH  /factory/lines/:position/filter
POST   /factory/machines                buy { kind, line, slot }, a combiner also { recipe, isFlipped }
PATCH  /factory/machines                move { from: { line, slot }, to: { line, slot } }
DELETE /factory/machines/:line/:slot    gives back a part of the price
PATCH  /factory/machines/filter         { place: { line, slot }, filter: { mode, types } }
PATCH  /factory/machines/shelf          { place: { line, slot }, goods }, empties one shelf of a packer
PATCH  /factory/combiners               { place: { line, slot }, settings: { recipe, isFlipped, isOutputUp } }
POST   /factory/sales                   { via: 'truck' | 'black_market', stacks | 'best', safeEventIds? }
POST   /factory/orders/:id/delivery     the whole order at once
DELETE /factory/orders/:id              refuses it, free
POST   /factory/museum/:eventId         from the safe to the wall
DELETE /factory/museum/:eventId         back to the safe, if it has a place

GET    /museum                          the player's own pictures and the address of the public page
PATCH  /museum                          { isPublic }, only with an account
GET    /museums/:key                    public, only type, title, link and the time it was caught
```

Errors also carry a stable `code` (for example `NOT_ENOUGH_MONEY`). The frontend translates the code; the English `error` text is a fallback and is for logs.

Every factory mutation:

1. requires an `Idempotency-Key` header; a repeat returns the stored response;
2. opens a transaction and locks the factory row (`SELECT … FOR UPDATE`);
3. runs `settle`, checks money, stock and limits, applies the change;
4. returns the full new factory state.

## 13. Milestones

Every milestone ends deployed and playable.

### M0 — One evening: is it fun?

A single throwaway page, no backend: the browser reads the Wikipedia stream, boxes ride the belt, one arm takes them, a counter grows. If it is not fun to watch and poke at, stop here.

### M1 — World

- [ ] Monorepo set up per ARCHITECTURE.md, plus `apps/worker` and `packages/engine`
- [ ] Worker reads both sources, survives reconnects, writes `BeltMinute` and counters
- [ ] All visitors see the same belt within about 2 seconds of each other
- [ ] Clicking a box opens its card
- [ ] Both languages, the switch and the fonts work, also inside the Pixi scene

### M2 — Factory

- [x] Lines, arms, filters, packer, warehouse, safe, truck, black market, upgrades
- [x] Guest factory is created on the first action
- [x] First sale is possible within 10 seconds of opening the page
- [x] The client and the server agree on the state after every sync

### M3 — Away

- [x] `settle` with the split property from §10 covered by tests
- [ ] A 7-day absence settles in under 1 second
- [x] "While you were away" report
- [x] Two tabs cannot sell the same stock

### M4 — Accounts and Telegram

- [x] Google, GitHub and Telegram sign-in, guest progress is kept
- [x] Connect and disconnect providers, delete account
- [x] Notifier with daily limit and digest

### M5 — Launch

- [x] Final sprites and sound (muted by default), one consistent style
- [x] First-visit dialog with language and sound
- [x] Combiner with 6 recipes and scanner
- [ ] Balance checked with 3–5 real people
- [x] 60 fps on an ordinary laptop, `prefers-reduced-motion` respected
- [x] Every screen checked in both languages, no cut-off or missing text
- [x] README with a GIF and a short "how it works"

Rough plan: the M0 evening, then about one day each. If time runs out, cut the third line first, then disconnecting providers. Do not cut M3.

### M6 — Later

Agreed with Max on 2026-12-22. It is made in parts, one after another: each part is tested, shown to Max and live before the next one starts. Until a part is built, §5–9 describe the game as it is now.

- **M6.0 New Year yard.** See §4, Seasons.
- **M6.1 Orders and the second truck.** See §8, Orders.
- **M6.2 Faster belt and lines 4–8.** See §5.1–5.3, §6 and §9.
- **M6.3 New goods and the museum.** See §5.2, §7 and §8, Museum.
- **M6.4 Phones.** See §4, Phones.

Email notifications are dropped: the game keeps no emails, and Telegram does the same job.

## 14. Rows to add to the ADR table in ARCHITECTURE.md

| Decision | Reason |
|---|---|
| `apps/worker` and `packages/engine` added to the monorepo | 24/7 ingest must not live in the API; game rules must be identical in the browser and on the server |
| Sign-in through Google, GitHub or Telegram plus a guest Credentials provider; `POST /auth/oauth` and `POST /auth/guest` instead of `POST /auth/login` | Play without sign-up, no passwords. The rest of §5 is unchanged |
| No workspaces and no `/dashboard`. `/` is the game (public, guest allowed), `/settings` is open to guests with language, sound and music only | One factory per user; the game must open instantly |
| Factories are settled on read from stored belt minutes, no per-factory jobs | Cost depends on active players, not on all factories |
| The Wikipedia stream is a long-lived connection in the worker, not a BullMQ job | It is an endless stream; polling, cleanup and notifications stay in BullMQ |
| `ErrorResponse` gets an extra `code` field | The UI is bilingual, so the frontend translates errors by code |
| `next-intl`, English at `/`, Ukrainian at `/uk` | Two full languages and shareable links in both |
| Frontend on Vercel; backend, worker, Redis and PostgreSQL on one Oracle Cloud machine | Free, and the worker never sleeps |
| PixiJS for the scenes, React for UI around them | Dozens of moving sprites at 60 fps without React re-renders |

## 15. Open questions

- Real event rates and thresholds: measure in M1.
- Final look of the warehouse screen.
