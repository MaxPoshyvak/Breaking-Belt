# Breaking Belt — Style

How the game looks. Measured from the pictures in `docs/design.pdf`, which are true pixel art at 640×360. There are no source sprites, so we redraw them from these pictures. If a picture and this file disagree, ask Max.

## Grid

- Base scene: 640×360, integer scaling only, nearest-neighbour filtering. No half pixels, no rotation of finished sprites, no smooth scaling.
- One art pixel is one scene pixel everywhere. Don't mix pixel sizes in one scene.

| Element | Size in scene pixels, about |
|---|---|
| HUD bar | 24 high, full width |
| Box on the belt | 15×15 (`edit` 15×13, `big_edit` 15×17, `ai_news`, `ai_release` and `rocket_launch` 17×17) |
| Pack (10 boxes) | 20×16 |
| Main belt | 31 wide, 39 with rails |
| Line belt | 23 high |
| Wooden deck under a line | 60 high |
| Distance between lines | 84, exactly three places on the main belt |
| Machine | 58×48, the antenna and the hopper stick out above |
| Combiner | one body over two lines, as wide as a machine |
| Product | about as big as a box |
| Empty slot | 60×48, dashed |
| Furnace | 73×49, plus the chimney |
| Rack in the warehouse | 3×2 bays, 122×77 each, in one frame. When the factory makes products: 3×4 bays, 122×38 each |
| Sign with a label | 16 high, width follows the text |
| Letters on signs | 9 high, 1 pixel thick; digits and `$` 2 pixels thick |

On a phone:

- An art pixel is still a whole number of screen pixels. Upright the scene is 356 to about 430 art pixels wide, on its side at least 640.
- The machines stand closer to each other: 62 to 108 from one left edge to the next instead of always 108. Nothing is drawn smaller.
- The rack is 2 bays wide. Things on the floor stand in one column to the right of the pipe.
- Buttons are at least 36 CSS pixels high. The gear of the settings is pixel art in the color of the text.

## Light, outline, texture

- Light comes from the top left: a lighter edge on top and left, a darker edge on the bottom and right.
- Outline: 1 pixel, near black `#1a1918`. Every object has it. No pure black.
- Shadow: a flat dark shape, about 30% opacity, moved down and right. No blur.
- Large surfaces (grass, stone, steel) have fine noise of a few close shades. Small sprites have clean flat colors.
- Glow only on fire and on the rare box, in hard steps, not as a soft gradient.

## Highlight

- What the mouse or the focus is on gets a 1 pixel yellow line around its real shape. The shape is never filled and never a rectangle around the object.

## Colors

Median colors of each surface. Shades for light and dark edges are built around them.

| Where | Color |
|---|---|
| Grass outside | `#5f8a3c`, with trees, bushes, flowers, stones and at most two ponds |
| Wood under belts | `#8a5a3c` |
| Belt | `#383737` |
| Belt rail | `#969286` |
| Belt arrows, dashed slots | muted yellow, close to `#c49638` |
| Brick | `#814730` |
| Chimney | `#60605e` |
| HUD bar | `#3e3e3c` |
| Sign | `#31312f` |
| Main button and notice | `#4a422c` |
| Arm | `#bf7324` |
| Packer | `#c49638` with black hazard stripes |
| Notifier | `#687896` |
| Scanner | `#537d81` |
| Combiner | brick red with vents, a dark board with the recipe and a grey gear |
| Working light | `#5cca62` |
| Warehouse floor | `#656665` |
| Road | `#484848` |
| Shelf post / board | `#3d5471` / `#ce7828` |
| Safe | `#4c5258` |
| Black market | `#3f2f39`, red and cream awning |
| Truck | `#c65e2a`, order truck `#407286` |

## Boxes

Each type is recognised by shape and color together, never by color alone.

| Type | Look | Main color |
|---|---|---|
| `edit` | a small newspaper page | `#dcd6c4` |
| `big_edit` | the same page on a stack of paper | `#dcd6c4` |
| `new_article` | green box with a white plus | `#7cae78` |
| `hot_topic` | red box with a flame | `#983624`, flame `#f07c2c` |
| `ai_news` | a teal chip with cream pins | `#2d6561`, pins `#c8b87c` |
| `ai_release` | a gold gift with a ribbon and a glow | `#e4ac30`, ribbon `#976317` |
| pack | a cardboard box with tape, and on its side a small picture of what is inside: the same picture with a few rows and columns left out. In windows it also has a yellow ×10 | light brown |
| scanned | the same thing with a small barcode | black on white |
| `earthquake` | a grey box with a crack, no glow and no sparks | `#7f7973` |
| `rocket_launch` | a rocket in the night sky in a gold frame, with the glow of a rare box | `#2d3a68`, frame `#ffc936` |

Products of the combiner. The PDF has no pictures of them, these are our own:

| Product | Look |
|---|---|
| `digest` | a bundle of small pages with a blue ribbon |
| `checked_article` | a page with a round green seal and a tick |
| `report` | a red folder with a photo of a fire |
| `exclusive` | a dark teal case with a gold star |
| `front_page` | a newspaper with a thick headline and a red picture |
| `sensation` | a loud yellow burst with an exclamation mark |
| `day_map` | an unfolded map with red rings where the ground shook |

## Museum

- A brick wall as in the warehouse, `#7d4632` with `#5d3021` between the bricks. No light spots and no glow.
- Frames are gold: `#c9a23f`, light edge `#f3d57a`, dark edge `#8a6a22`. Inside is cream paper with the box at 4 pixels for one.
- In the warehouse it is a dark green board on legs with two small frames. An empty frame is dark.

## New Year

- The same yard under snow: every tree, bush and stone stays in its place. No new pixel size, outline or light.
- Snow is a little blue, so white flakes, boxes and signs stay easy to see: ground `#ccd9e6`, heaps `#dbe6f1`, light edge `#f4f8fc`, dark edge `#b4c7db`. Shadows on it are blue.
- Snow never lies on a belt, on a machine or on a text. It is melted around the furnace.
- Lights are 2×2 bulbs in red, yellow, blue, green and pink. Every second one shines, and they change places every 0.9 seconds.

## Interface

- Panels, buttons and signs are parts of the factory: dark steel plates with a 1 pixel outline, a lighter top edge and small rivets in the corners.
- Text on plates is cream. Money, counters and the main action are yellow `#ffcc57`. A finished goal is green.
- Sign-in buttons: Google orange, GitHub grey, Telegram blue, on a steel plate in a wooden frame.
- The cross that closes a window is a steel button at the top right. It turns red under the mouse and in focus.
- The sign with a price: the name in cream, the price in yellow, and under a thin line every step in grey, what a machine has added in green.
- A window is made of dark plates (`Card`), one for each thing it is about. Wide windows have two columns. The main buttons stand at the bottom and do not scroll away.
- What can be chosen is a tile with a picture and a name. The chosen one has a yellow frame, not only a yellow text.
- Icons are 13×13 pixels in the colors of the factory (`shared/ui/pixel-icons.ts`), shown at two CSS pixels for one, small ones at one. An icon always has a text next to it. The marks of Google, GitHub and Telegram are drawn the same way in one color.
- An upgrade has a picture of the thing and one lamp for every level.
- What lies inside a machine stands on the shelves of the warehouse, with a shade in every free place.
- Pictures of machines in the picker are drawn by the same code as in the factory, on the same deck and belt.
- Fonts and where they are used: `docs/spec.md` §4.
- The screen stays calm. No glassmorphism, purple gradients, glow blobs, emoji icons or rounded SaaS cards.

## Movement

- Boxes move at a steady speed. The arm swings, grips and puts the box down. It is old and rusty: it creeps back slowly, so the way back takes about the whole cooldown. If the next box is further away, it waits over the main belt and sways a little. When it may not take anything, it rests over its own line, so waiting never looks like slow work. This changes only the look, not how often it takes a box. Fire has a few frames.
- With `prefers-reduced-motion` only the movement needed to understand the game stays.

- What happens in the game is also seen: a box flares up in the furnace, the packer shakes and presses, the scanner runs a beam over the box, the gear of the combiner turns and the product drops out on the lower line, the notifier sends waves, coins fly after a sale, the truck closes its door and drives away.
- Small life around it goes on slowly: smoke, wind in the grass, shadows of clouds, the cat. All of it stops with `prefers-reduced-motion`.

## Upgrades

- An arm looks its level: dull and rusty at level 1, freshly painted at the highest one.

## Sound

- Off until the player turns it on, in the first-visit dialog or in the settings.
- Computed in `shared/lib/sound`, no files. Everything is iron, wood, air and coins, with a small room around it.
- What happens often is quiet (a grab, a box in the fire). What the player did, or waits for, is louder (a sale, a rare box, the truck).
- Each screen has its own quiet background. In a hidden tab there is silence.
- A sound comes from the side where the thing stands on the screen.

### Music

- Quiet, behind the sounds, with its own switch. The pieces take turns, with a pause of 8-16 seconds between them.
- Merry, never sad: quick, mostly major chords, with a light step of bass and drum.
- Played by a music box, small bells, a xylophone, a whistle, a kalimba and a bass, from notes in `shared/lib/sound/music/pieces.ts`. No files.
- Usual days: two merry pieces made for the game. New Year: "Deck the Halls" (an old Welsh tune), "Shchedryk" by Mykola Leontovych and "Jingle Bells" by James Pierpont, in our own arrangements. Take only our own music or music so old that nobody owns it.

## Check before adding a sprite

1. Right size from the table, drawn at 1:1.
2. Colors from this file, no new palette.
3. Outline, light from the top left, flat shadow.
4. Looks right next to the neighbours in the scene, not alone.
