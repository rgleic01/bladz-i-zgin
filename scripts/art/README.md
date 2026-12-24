# Painted looks (visual test)

Our own art, drawn by script: no packs, no image generator.

```sh
python3 scripts/art/build_forest.py   # public/assets/looks/forest
python3 scripts/art/build_marsh.py    # public/assets/looks/battle-marsh
```

Needs numpy, scipy and Pillow. Add `--preview` for a picture in /tmp.

- `pix.py`: palettes and the plant painters (light first, then a short colour ramp).
- `mapkit.py`: what every map needs: the layout as masks and organic shapes, grass, pebbles, leaves, banks,
  animated water, a plank bridge, placement with depth, baked contact shadows, the atlas and `scene.json`.
- `backdrop.py`: what every battle backdrop needs: dithered gradients, haze, layer compositing, saving.
- Builders call these in a fixed order with one seeded generator, so a rebuild is pixel-identical; check with a
  pixel diff after touching shared code (the forest and the marsh must not change).
- Needs a Python with numpy, scipy and Pillow (e.g. `python3 -m venv ~/artvenv && ~/artvenv/bin/pip install numpy scipy pillow`).
- The forest is painted from the same ASCII layout as its tile map (`scripts/maps/layouts.py`). If that
  layout changes, run both builders. Play stays in `content/maps/forest.tmj`.
- `content/looks.json` says which maps and battles use a painted look. `?look=old` shows the old tiles.
- Trees are only as tall as the blocked ground behind them allows, so they don't hide paths; one that
  covers the player fades.
