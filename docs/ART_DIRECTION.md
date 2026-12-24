# Art direction

The painted look replaces the DawnLike tiles and sprites, one map at a time. **Reference: the forest map and the marsh
battle** (`?world=forest`, `?battle=utopiec`; `&look=old` compares). New work must look as if the same hand made it on a
good day. Aim higher than the reference where you can: it is the floor, not the ceiling.

**In one line:** a cold, wet, living Polish folk-horror world in crisp pixel art, where firelight is the only comfort.

## 1. What makes it work (keep these everywhere)
- **One pixel size on the map.** 16 texels per tile, shown at 3×. Never mix pixel densities, never scale a sprite by a
  fraction, never blur or smooth the art. Only light, mist and glows are soft.
- **Light first, colour second.** Paint a lightness field, then map it to a short ramp (6–8 steps) with slight ordered dither
  (`scripts/art/pix.py`). Light comes from the upper left; shadows fall down and to the right; everything standing has a contact shadow.
- **Muted ramps, one warm accent.** Moss, slate, bone, rust. Saturated colour belongs to fire, candles and lit windows, and
  to the one signature effect of the area. Shadows lean blue-black, never pure black.
- **Three depths of value.** Where you can walk is clearest and lightest; its edges have the most detail and contrast; what
  you can't reach sinks into the dark. The eye should find the path in under a second.
- **Organic edges.** No visible grid: paths fray, water has banks, ground changes in patches, walls lean a little.
- **Everything breathes, quietly.** Wind in gusts, water, smoke, flicker, one or two kinds of drifting particle. Never all at once.

## 2. Variety
Repetition is what made the old maps look cheap. Before calling a map done, look for it.
- At least 3 variants of anything placed more than five times; at least 5 for what fills the screen (trees, houses, wall sections).
  Variants differ in **silhouette**, not only colour.
- Mix sizes: big, medium and small shapes in every screenful. Break rows and even spacing. Cluster, then leave a gap.
- Every screenful has **one thing worth looking at**: a crooked shrine, a cart in the mud, a lit window, a drowned bell. No screen is only filler.
- Every map has its own ground, its own plants, its own building materials and **one landmark** you'd recognise from a thumbnail.
- Use the script's randomness with a fixed seed, then place the important things by hand.

## 3. Coherence
- All ramps, plants, materials and helpers live in `scripts/art/pix.py` and shared modules. Extend them; don't fork them per map.
- An area gets new ramps only if the shared ones can't say it. About 70% of any screen comes from shared ramps, 30% from the area.
- Neighbouring maps share something at their border (the forest's spruces at the village fence, the marsh's reeds at the forest's edge).
- A battle backdrop shows the place you were just standing in: same plants, same weather, same light.
- **It must be Poland**: log cottages with thatch or shingle and carved gables, clay stoves, wells with a sweep (żuraw), wattle fences,
  roadside shrines (kapliczki), storks' nests, willows with cut crowns, brick Gothic in the port, wooden highland houses. No generic fantasy
  inns, no Japanese or Tudor village kit. If unsure what something looked like, look it up.

## 4. Per area (palette, weather and effects: WORLD_PLAN §9)
| Map | Feel | Landmark | Living details | Battle backdrop |
|---|---|---|---|---|
| prolog | a road that goes nowhere, mist closing in | the border gate and palisade | shapes between trees, mist rolling across the road | – |
| village | poor, wary, warm behind its shutters | the great linden by the chapel or well | chimney smoke, hens, a lit window going dark | village edge at dusk |
| forest ✔ | old, watching | the kapliczka | sway, fireflies, moonlight | **deep forest** (still needed: wolves, Leszy) |
| bagna | sick green, everything half sunk | the drowned chapel | bubbles, wisps, sinking planks | marsh ✔ |
| gosciniec | open, exposed, straw and crows | the gallows at the crossroads | wind over rye, dust, crows lifting off | crossroads field |
| miasteczko | crowded, brick and mud, torchlight | the town hall and its bell | stalls, puddles with torch reflections, washing lines | – |
| loch | tight, wet stone, one torch | the barred cell row | dripping, rats, torch shadows | dungeon corridor |
| wybrzeze | huge grey sky, wind | the lighthouse and its beam | surf, gulls, dune grass, nets | beach in a storm |
| port | rich, cold, suspicious; brick Gothic, amber | the crane | rigging, lapping water, lanterns | quay at night |
| pamiec1 | the village 25 years ago, too warm, too bright | the same linden, young | blossom, dust in sunbeams | – |

Area 5 and 6 maps get built in this look from the start. Landmarks and details above are suggestions: check them against each map's layout,
quests and story, and don't invent anything that contradicts them.

## 5. Characters and creatures
The old 16×16 sprites are now the weakest part.
- **Map sprites:** about 20×28 texels (people), same pixel size as the world, feet at the bottom centre. Hero: 4 directions × 4 walk frames.
  Others: 2–4 idle frames facing both ways. Collision bodies stay as they are.
- **Battle sprites are separate drawings**, about 64×64 (bosses up to 128×112), shown at 3× like the backdrop: idle (4 frames), strike, hurt.
- **Recognisable by silhouette alone**, at arm's length. Give each one a single strong idea: the utopiec is bloated and dripping,
  the Leszy is a tree that has noticed you, Sroka is all sharp edges and quick hands.
- People are individuals: age, build, posture, headgear and trade differ. No recoloured twins among named characters.
- Creatures come from Slavic folklore, not from a generic bestiary. Unsettling before gory.
- A thin dark rim and a lighter value than the ground, so they stand out on every map.
- Drawing characters by code is hard. If a first batch doesn't reach the quality of the backgrounds, stop and tell Rob: he can get
  them from an artist or an image generator, and we clean up and re-ramp them here. Don't ship weak ones.

## 6. Play comes first
- Nothing hides an enemy, chest, NPC, quest spot or exit. Tall things only where blocked ground behind them allows; whatever covers the hero fades.
- Blocked ground looks blocked, open ground looks open. Things quests mention by look or position must stay recognisable and in place
  (search the area's quests for the map's `at` spots and directions before painting it).
- Text stays readable over any backdrop. Collisions, objects, layouts and saves don't change for looks.
- Smooth on Rob's laptop; about 1 MB of art per map at most.

## 7. How to make a map
1. Read its layout, quests, places and atmosphere entry. List what must stay visible and what the landmark is.
2. Paint it with a builder in `scripts/art/` from the layout. Move what the forest builder does that every map needs into a shared module first.
3. Look at the whole map, then at several game-sized screenshots at real zoom. Judge them against the reference side by side.
4. Name the three weakest things and fix them. Do this **at least twice**. First drafts are never the finished thing.
5. Register it in `content/looks.json`, walk the whole map, start a fight, run `npm run check`.

**Checklist:** Would you stop scrolling for this screenshot? · Can you find the path at once? · Can you spot two identical things side by side? ·
Is it clearly this place and not the last one? · Is it clearly the same game? · Is it Poland? · Is everything important visible?
