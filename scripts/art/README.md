# Painted looks (visual test)

Our own art, drawn by script: no packs, no image generator.

```sh
python3 scripts/art/build_forest.py          # public/assets/looks/forest
python3 scripts/art/build_marsh.py           # public/assets/looks/battle-marsh
python3 scripts/art/build_village.py         # public/assets/looks/village
python3 scripts/art/build_village_battle.py  # public/assets/looks/battle-village
python3 scripts/art/build_forest_battle.py   # public/assets/looks/battle-forest
python3 scripts/art/build_bagna.py           # public/assets/looks/bagna
python3 scripts/art/build_prolog.py          # public/assets/looks/prolog
python3 scripts/art/build_gosciniec.py       # public/assets/looks/gosciniec
python3 scripts/art/build_gosciniec_battle.py  # public/assets/looks/battle-gosciniec
python3 scripts/art/build_miasteczko.py      # public/assets/looks/miasteczko
python3 scripts/art/build_loch.py            # public/assets/looks/loch
python3 scripts/art/build_loch_battle.py     # public/assets/looks/battle-loch
python3 scripts/art/build_wybrzeze.py        # public/assets/looks/wybrzeze
python3 scripts/art/build_port.py            # public/assets/looks/port (brick pieces shared in town.py)
python3 scripts/art/build_village.py --memory  # public/assets/looks/pamiec1 (the village in summer, 25 years ago)
python3 scripts/art/build_characters.py      # public/assets/looks/characters  # also the townsfolk (folk.py → characters/folk, f-… entries in content/looks.json)
```

Needs numpy, scipy and Pillow. Add `--preview` for a picture in /tmp.

- `pix.py`: palettes and the plant painters (light first, then a short colour ramp).
- `mapkit.py`: what every map needs: the layout as masks and organic shapes, grass, pebbles, leaves, banks,
  animated water, a plank bridge, placement with depth, baked contact shadows, the atlas and `scene.json`.
- `backdrop.py`: what every battle backdrop needs: dithered gradients, haze, layer compositing, saving.
- `buildings.py`: Polish village architecture: log walls (plain or whitewashed), thatch and shingle roofs in three
  forms (hipped, two-slope, gable to the road with a carved sun and koniki), the church's fieldstone wall and bell
  turret, palisades, wattle, the żuraw well, the wayside cross, graves and yard clutter, hens and a cat. For every map
  with houses (village, gosciniec, miasteczko, pamiec1).
- Characters: map sprites are drawn by hand as pixel grids, one letter per pixel and shade (`characters.py`); code adds
  the walk cycle, idle frames and the dark rim. Battle sprites (`battlers.py`) are sculpted from rounded parts in
  `sculpt.py` (ellipsoids and tapered limbs, lit from the upper left onto the shared ramps, with dark contours where
  parts overlap), so a pose is just numbers: idle ×4, strike, hurt.
- A house is two items: its front wall (1½ tiles tall, an open door is a hole) and its roof, which carries a `roof`
  box and sorts at the front wall (`z`). The game fades a roof as the hero comes near or goes in, and thins the wall
  while he is inside, so nobody indoors stays hidden. `scene.json` may also list `smoke` (chimneys), `windows`
  (glows; `blink` makes one go dark now and then) and `anim` (sprites with their own frames).
- Builders call these in a fixed order with one seeded generator, so a rebuild is pixel-identical; check with a
  pixel diff after touching shared code (the forest and the marsh must not change).
- Needs a Python with numpy, scipy and Pillow (e.g. `python3 -m venv ~/artvenv && ~/artvenv/bin/pip install numpy scipy pillow`).
- The forest is painted from the same ASCII layout as its tile map (`scripts/maps/layouts.py`). If that
  layout changes, run both builders. Play stays in `content/maps/forest.tmj`.
- `content/looks.json` says which maps and battles use a painted look. `?look=old` shows the old tiles.
- Trees are only as tall as the blocked ground behind them allows, so they don't hide paths; one that
  covers the player fades.
