# Map generator

`build_maps.py` writes `content/maps/village.tmj` and `content/maps/forest.tmj` from the
ASCII layouts in `layouts.py`. Plain Python 3, standard library only.

```sh
python3 scripts/maps/build_maps.py
```

It overwrites both .tmj files. Hand edits made in Tiled are lost on the next run, so after
editing a map in Tiled, either stop regenerating it or copy the change into `layouts.py`.

## How it works
- `layouts.py` holds, per map, a `terrain` grid, a `props` grid of the same size and a list
  of Tiled objects (spawn / npc / enemy / exit) in tile coordinates. Legends are at the top.
- Terrain is autotiled: grass edges, tree masses, log/stone walls, fences and water pick
  their edge and corner tiles from the neighbours. Tree masses thinner than 2 tiles fall back
  to single trees.
- All tile choices (which DawnLike sheet cell is used for what) are constants near the top of
  `build_maps.py`, as (sheet, column, row) in 16 px cells.
- Tileset sizes are read from the real PNGs in `public/assets/dawnlike`.
- Before writing, a BFS over the collision grid from the spawn checks that every exit and
  enemy is reachable (an npc may stand on a blocked cell if a free neighbour is reachable).
  The script fails with the unreachable objects listed.
