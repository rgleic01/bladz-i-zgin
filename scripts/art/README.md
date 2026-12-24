# Painted looks (visual test)

Our own art, drawn by script: no packs, no image generator.

```sh
python3 scripts/art/build_forest.py   # public/assets/looks/forest
python3 scripts/art/build_marsh.py    # public/assets/looks/battle-marsh
```

Needs numpy, scipy and Pillow. Add `--preview` for a picture in /tmp.

- `pix.py`: palettes and the plant painters (light first, then a short colour ramp).
- The forest is painted from the same ASCII layout as its tile map (`scripts/maps/layouts.py`). If that
  layout changes, run both builders. Play stays in `content/maps/forest.tmj`.
- `content/looks.json` says which maps and battles use a painted look. `?look=old` shows the old tiles.
- Trees are only as tall as the blocked ground behind them allows, so they don't hide paths; one that
  covers the player fades.
