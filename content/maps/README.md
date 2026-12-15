# Maps

Maps are made in [Tiled](https://www.mapeditor.org/) and saved here as **JSON (`.tmj`)**.
The file name is the map key, e.g. `town-test.tmj` → `town-test`. New maps are picked up
automatically; no code changes needed.

Test a map in the browser: run `npm run dev` and open `/?world=<map-key>`
(plain `/?world` opens `town-test`). Arrow keys or WASD to walk; E or Space next to an `npc` object opens a test dialogue.

## Rules the loader checks
- Orthogonal map, **not** infinite, 16×16 tiles.
- Tilesets must be **embedded** in the map (Tiled: *Map → Embed Tilesets*), not external `.tsx`.
- Every tileset image must come from `/public`, e.g. `public/assets/dawnlike/Objects/Wall.png`.
  Tiled stores the path relative to the map file (`../../public/assets/...`), which is fine.

## Layers
- **Tile layers** are drawn in order, bottom to top. Name them freely (e.g. `Ground`, `Decor`).
- **`Collision`** (tile layer): paint any tile where the player cannot walk.
  It is hidden in the game; its tiles only mark blocked cells.
- **`Objects`** (object layer): rectangles with a *Class* (Tiled 1.9+; older versions call it *Type*):

| Class | Meaning | Properties |
|-------|---------|------------|
| `spawn` | Where the player appears. Exactly one per map. | none |
| `npc` | NPC position. | `npc`: NPC id in content (planned); `challenge`: e.g. `listening:strzyga`, started after talking (test wiring) |
| `enemy` | Visible wandering enemy. | `enemy`: enemy id (planned) |
| `exit` | Walking into it leaves the map. | `target`: map key to load (planned) |

Unknown classes are rejected with an error, so typos show up straight away.

## Files
- `town-test.tmj`: DawnLike's example *Town* map, converted from the pack's old `.tmx` for testing.
  Its collision and objects were generated automatically, so they are rough.
