#!/usr/bin/env python3
"""Build the Area 1 Tiled maps (village + forest) from ASCII layouts.

    python3 scripts/maps/build_maps.py          # writes content/maps/village.tmj, forest.tmj and prolog.tmj
    python3 scripts/maps/build_maps.py prolog   # only the named maps

Standard library only. Each map is two ASCII grids of the same size:

  TERRAIN  ground, walls, trees, water. Autotiled: edge and corner tiles are
           picked from the neighbours, so draw shapes, not tiles.
  PROPS    single-tile objects drawn on top (furniture, shrine, crops...).
           A space means "nothing".

plus a list of Tiled objects (spawn / npc / enemy / exit) in tile coordinates.

The output is ordinary Tiled JSON (embedded tilesets, orthogonal, 16x16), so
Rob can keep editing the .tmj files in Tiled. NOTE: rerunning this script
overwrites the .tmj files, so hand edits made in Tiled are lost. Once the maps
are being edited by hand, treat this script as the record of the first draft.

Before writing, the script checks that every exit, npc and enemy can be
reached from the spawn (BFS over the Collision layer) and fails loudly if not.
"""

from __future__ import annotations

import json
import struct
import sys
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MAPS_DIR = ROOT / "content" / "maps"
DAWNLIKE = ROOT / "public" / "assets" / "dawnlike"
TILE = 16

# ---------------------------------------------------------------------------
# Tilesets. Sizes are read from the real PNGs, never hard-coded.
# ---------------------------------------------------------------------------

SHEETS = [  # (tileset name, path under public/assets/dawnlike)
    ("Floor", "Objects/Floor.png"),
    ("Wall", "Objects/Wall.png"),
    ("Tree0", "Objects/Tree0.png"),
    ("Pit0", "Objects/Pit0.png"),
    ("Hill0", "Objects/Hill0.png"),
    ("Decor0", "Objects/Decor0.png"),
    ("Ground0", "Objects/Ground0.png"),
    ("Fence", "Objects/Fence.png"),
    ("Door0", "Objects/Door0.png"),
    ("Chest0", "Items/Chest0.png"),
]


def png_size(path: Path) -> tuple[int, int]:
    with path.open("rb") as handle:
        header = handle.read(24)
    if header[:8] != b"\x89PNG\r\n\x1a\n":
        raise SystemExit(f"Not a PNG: {path}")
    return struct.unpack(">II", header[16:24])


class Tilesets:
    def __init__(self) -> None:
        self.entries = []
        self.by_name = {}
        firstgid = 1
        for name, rel in SHEETS:
            width, height = png_size(DAWNLIKE / rel)
            columns, rows = width // TILE, height // TILE
            entry = {
                "columns": columns,
                "firstgid": firstgid,
                "image": f"../../public/assets/dawnlike/{rel}",
                "imageheight": height,
                "imagewidth": width,
                "margin": 0,
                "name": name,
                "spacing": 0,
                "tilecount": columns * rows,
                "tileheight": TILE,
                "tilewidth": TILE,
            }
            self.entries.append(entry)
            self.by_name[name] = entry
            firstgid += columns * rows

    def gid(self, sheet: str, col: int, row: int) -> int:
        entry = self.by_name[sheet]
        rows = entry["tilecount"] // entry["columns"]
        if not (0 <= col < entry["columns"] and 0 <= row < rows):
            raise SystemExit(f"Tile {sheet} ({col},{row}) is outside the sheet")
        return entry["firstgid"] + row * entry["columns"] + col


TS = Tilesets()

# ---------------------------------------------------------------------------
# Tile choices. Coordinates are (column, row) in 16 px cells of the sheet.
# A "block" is the top-left cell of one autotile group in a DawnLike sheet.
# ---------------------------------------------------------------------------

# Floor.png ground blocks (7x3 cells: 3x3 patch, vertical strip, single, horizontal strip).
GRASS_MOSS = ("Floor", 7, 9)      # muted green grass on brown earth (village)
GRASS_DARK = ("Floor", 7, 12)     # cold blue-grey undergrowth on grey earth (forest)
MUD = ("Floor", 1, 22)            # plain brown earth: paths, yards (matches GRASS_MOSS edges)
FOREST_EARTH = ("Floor", 1, 25)   # plain grey earth: forest paths (matches GRASS_DARK edges)
PLANKS = ("Floor", 1, 31)         # dark wooden floor inside huts
FLAGSTONES = ("Floor", 1, 13)     # dark stone floor inside the skarbiec
COLLISION_TILE = ("Floor", 15, 0)  # red swatch; only marks blocked cells

# Per-map ground palette: grass patch block + the plain earth that matches its edges.
PALETTES = {
    "village": {"grass": GRASS_MOSS, "earth": MUD},
    "forest": {"grass": GRASS_DARK, "earth": FOREST_EARTH},
    # Area 4: blue-grey dune grass on pale sand; paths and the beach are bare sand.
    "coast": {"grass": ("Floor", 7, 3), "earth": ("Floor", 1, 16)},
}

# Tree0.png blocks (6x3 cells: 3x3 mass, single tree, inner corners).
OAKS = ("Tree0", 0, 6)            # dark, muddy deciduous trees
PINES = ("Tree0", 0, 18)          # dark grey-green pines
WILLOWS = ("Tree0", 6, 33)        # grey-blue drooping trees (bog)

# Wall.png line-wall blocks (layout like the mask in rows 0-2).
LOG_WALL = ("Wall", 7, 9)         # weathered log walls of huts
PALISADE = ("Wall", 7, 12)        # darker logs for the palisade
STONE_WALL = ("Wall", 0, 12)      # dark stone for the skarbiec
BRICK_WALL = ("Wall", 14, 21)     # red-brown brick: the Hanseatic port (Area 4)
FENCE = ("Fence", 0, 6)           # grey weathered wooden fence

# Pit0.png water block (8x2 cells).
WATER = ("Pit0", 0, 16)           # dark water with an earth bank
SEA = ("Pit0", 0, 14)             # the Baltic: grey-blue water with a stony bank (Area 4)

DOOR = ("Door0", 0, 0)            # plain wooden door

# Single props: char -> (sheet, col, row, blocks movement)
PROPS = {
    "K": ("Decor0", 0, 11, True),    # wooden wayside cross: kapliczka
    "Q": ("Decor0", 3, 20, True),    # weathered stone figure: forest kapliczka
    "i": ("Decor0", 0, 8, True),     # candle
    "W": ("Decor0", 0, 20, True),    # stone well (basin)
    "A": ("Decor0", 4, 7, True),     # anvil / workbench
    "R": ("Decor0", 2, 11, True),    # weapon rack
    "r": ("Decor0", 3, 11, True),    # sword rack
    "L": ("Decor0", 6, 11, True),    # stacked firewood
    "B": ("Decor0", 0, 9, True),     # bed
    "b": ("Decor0", 2, 9, True),     # shelf
    "t": ("Decor0", 1, 7, True),     # round table
    "h": ("Decor0", 0, 7, False),    # chair
    "{": ("Decor0", 0, 10, True),    # long table, left
    "-": ("Decor0", 1, 10, True),    # long table, middle
    "}": ("Decor0", 2, 10, True),    # long table, right
    "s": ("Decor0", 0, 21, True),    # signboard
    "G": ("Decor0", 3, 17, True),    # plain gravestone
    "g": ("Decor0", 4, 18, True),    # broken gravestone
    "k": ("Decor0", 1, 11, True),    # skull totem
    "X": ("Decor0", 0, 19, False),   # cobweb
    "e": ("Decor0", 6, 10, True),    # upright coffin
    "j": ("Decor0", 1, 3, True),     # clay jar
    "J": ("Decor0", 3, 3, True),     # pale jar
    "n": ("Decor0", 6, 3, True),     # pots
    "$": ("Chest0", 0, 0, True),     # wooden chest
    "Z": ("Chest0", 4, 0, True),     # iron strongbox
    "O": ("Chest0", 0, 1, True),     # barrel
    "u": ("Chest0", 0, 2, True),     # sack
    "c": ("Ground0", 0, 3, False),   # cabbage
    "p": ("Ground0", 2, 3, False),   # sprouts
    '"': ("Ground0", 2, 0, False),   # dry grass tuft
    "v": ("Ground0", 1, 1, False),   # low weeds
    "*": ("Ground0", 6, 2, False),   # dark red flowers
    "o": ("Ground0", 4, 0, False),   # pebbles
    "x": ("Tree0", 9, 3, True),      # dead black tree
    "y": ("Tree0", 3, 18, True),     # lone pine
    "Y": ("Tree0", 3, 6, True),      # lone oak
    "U": ("Tree0", 9, 33, True),     # lone willow
    "m": ("Tree0", 3, 30, True),     # giant toadstool
    "@": ("Hill0", 11, 3, True),     # dark boulder
    "%": ("Door0", 0, 2, True),      # iron bars (the jail's cell fronts)
}

# Terrain chars. kind: what the cell is; ground: which fill goes under it.
TERRAIN = {
    ".": "grass",
    ",": "path",
    ":": "soil",
    "_": "planks",
    "=": "flagstones",
    "w": "water",
    "~": "sea",
    "T": "oaks",
    "P": "pines",
    "V": "willows",
    "#": "logwall",
    "H": "palisade",
    "S": "stonewall",
    "B": "brickwall",
    "D": "door",
    "f": "fence",
    "|": "bridge_ns",
    "/": "bridge_ew",
}
TREE_KINDS = {"oaks": OAKS, "pines": PINES, "willows": WILLOWS}
WALL_KINDS = {"logwall": LOG_WALL, "palisade": PALISADE, "stonewall": STONE_WALL, "brickwall": BRICK_WALL}
BLOCKING_KINDS = {"water", "sea", "brickwall", "oaks", "pines", "willows", "logwall", "palisade", "stonewall", "fence"}
# Kinds that count as "grass" for the grass edge autotile (grass is drawn under them).
GRASSY = {"grass", "oaks", "pines", "willows", "fence", "palisade", "water"}

# ---------------------------------------------------------------------------
# Autotile helpers. Each returns (col, row) offsets inside a block.
# ---------------------------------------------------------------------------


def floor_patch(n: bool, s: bool, e: bool, w: bool) -> tuple[int, int]:
    """Floor.png patch block: 3x3 + vertical strip (col 3) + single (5,0) + horizontal strip (4-6,1)."""
    if not e and not w:
        if not n and not s:
            return (5, 0)
        return (3, 0 if not n else (2 if not s else 1))
    if not n and not s:
        return (4 if not w else (6 if not e else 5), 1)
    return (0 if not w else (2 if not e else 1), 0 if not n else (2 if not s else 1))


def tree_mass(n, s, e, w, ne, nw, se, sw) -> tuple[int, int]:
    """Tree0.png block: 3x3 mass, single (3,0), inner corners in cols 4-5."""
    if (not n and not s) or (not e and not w):
        return (3, 0)
    if n and s and e and w:
        missing = [not ne, not nw, not se, not sw]
        if missing == [False, False, False, False]:
            return (1, 1)
        if not nw and not se and ne and sw:
            return (4, 2)
        if not ne and not sw and nw and se:
            return (5, 2)
        if not se:
            return (4, 0)
        if not sw:
            return (5, 0)
        if not ne:
            return (4, 1)
        return (5, 1)
    return (0 if not w else (2 if not e else 1), 0 if not n else (2 if not s else 1))


LINE_WALL = {  # (n, s, e, w) -> offset, following the line mask in Wall.png / Fence.png
    (0, 0, 1, 1): (1, 0), (0, 0, 1, 0): (1, 0), (0, 0, 0, 1): (1, 0),
    # A wall end pointing south (only a north neighbour) shows the log face (3,0), not a black top.
    (1, 1, 0, 0): (0, 1), (1, 0, 0, 0): (3, 0), (0, 1, 0, 0): (0, 1),
    (0, 1, 1, 0): (0, 0), (0, 1, 0, 1): (2, 0), (1, 0, 1, 0): (0, 2), (1, 0, 0, 1): (2, 2),
    (0, 1, 1, 1): (4, 0), (1, 0, 1, 1): (4, 2), (1, 1, 1, 0): (3, 1), (1, 1, 0, 1): (5, 1),
    (1, 1, 1, 1): (4, 1), (0, 0, 0, 0): (1, 1),
}


def pit(n: bool, e: bool, w: bool) -> tuple[int, int]:
    """Pit0.png block: top row shows the bank, second row open water; col 4 is 1 wide."""
    if not e and not w:
        return (4, 0 if not n else 1)
    return (0 if not w else (2 if not e else 1), 0 if not n else 1)


def at(block, offset):
    sheet, bx, by = block
    return TS.gid(sheet, bx + offset[0], by + offset[1])


# ---------------------------------------------------------------------------
# Map building
# ---------------------------------------------------------------------------


def parse_grid(text: str, name: str, width: int | None = None) -> list[str]:
    """Rows between the opening and closing triple quotes. With width given, short rows
    are padded with spaces (editors like to strip trailing spaces from the props grid)."""
    rows = text.split("\n")
    if rows and rows[0] == "":
        rows = rows[1:]
    if rows and rows[-1] == "":
        rows = rows[:-1]
    if width is None:
        width = len(rows[0])
    else:
        rows = [row.ljust(width) for row in rows]
    for index, row in enumerate(rows):
        if len(row) != width:
            raise SystemExit(f"{name}: row {index} is {len(row)} wide, expected {width}")
    return rows


def build(spec: dict) -> dict:
    key = spec["key"]
    terrain = parse_grid(spec["terrain"], f"{key} terrain")
    height, width = len(terrain), len(terrain[0])
    props = parse_grid(spec["props"], f"{key} props", width)
    if len(props) != height:
        raise SystemExit(f"{key}: props grid has {len(props)} rows, terrain has {height}")

    kinds = []
    for y, row in enumerate(terrain):
        line = []
        for x, char in enumerate(row):
            if char not in TERRAIN:
                raise SystemExit(f"{key}: unknown terrain char {char!r} at ({x},{y})")
            line.append(TERRAIN[char])
        kinds.append(line)

    def kind(x, y):
        if 0 <= x < width and 0 <= y < height:
            return kinds[y][x]
        return None

    grass_block = PALETTES[spec["palette"]]["grass"]
    earth = PALETTES[spec["palette"]]["earth"]
    size = width * height
    ground = [0] * size
    walls = [0] * size
    props_layer = [0] * size
    collision = [0] * size
    blocked = [[False] * width for _ in range(height)]

    for y in range(height):
        for x in range(width):
            i = y * width + x
            k = kinds[y][x]

            # Ground layer
            if k in GRASSY:
                def g(dx, dy):
                    other = kind(x + dx, y + dy)
                    return other is None or other in GRASSY
                ground[i] = at(grass_block, floor_patch(g(0, -1), g(0, 1), g(1, 0), g(-1, 0)))
            elif k in ("planks", "door", "logwall"):
                ground[i] = TS.gid(*PLANKS)
            elif k in ("flagstones", "stonewall", "brickwall"):
                ground[i] = TS.gid(*FLAGSTONES)
            else:  # path, soil, bridges
                ground[i] = TS.gid(*earth)

            if k in ("water", "sea"):
                same = lambda dx, dy: kind(x + dx, y + dy) in (k, "bridge_ew", "bridge_ns", None)
                ground[i] = at(WATER if k == "water" else SEA, pit(same(0, -1), same(1, 0), same(-1, 0)))
            elif k == "bridge_ew":
                ground[i] = TS.gid("Floor", 5, 31)
            elif k == "bridge_ns":
                ground[i] = TS.gid("Floor", 3, 31)

            # Structures layer: trees, walls, fences, doors
            if k in TREE_KINDS:
                t = lambda dx, dy: kind(x + dx, y + dy) in (*TREE_KINDS, None)
                walls[i] = at(TREE_KINDS[k], tree_mass(t(0, -1), t(0, 1), t(1, 0), t(-1, 0),
                                                       t(1, -1), t(-1, -1), t(1, 1), t(-1, 1)))
            elif k in WALL_KINDS:
                same = lambda dx, dy: kind(x + dx, y + dy) in (k, "door")
                key4 = tuple(int(v) for v in (same(0, -1), same(0, 1), same(1, 0), same(-1, 0)))
                walls[i] = at(WALL_KINDS[k], LINE_WALL[key4])
            elif k == "fence":
                same = lambda dx, dy: kind(x + dx, y + dy) == "fence"
                key4 = tuple(int(v) for v in (same(0, -1), same(0, 1), same(1, 0), same(-1, 0)))
                walls[i] = at(FENCE, LINE_WALL[key4])
            elif k == "door":
                walls[i] = TS.gid(*DOOR)

            if k in BLOCKING_KINDS:
                blocked[y][x] = True

            # Props layer
            char = props[y][x]
            if char != " ":
                if char not in PROPS:
                    raise SystemExit(f"{key}: unknown prop char {char!r} at ({x},{y})")
                sheet, col, row, solid = PROPS[char]
                props_layer[i] = TS.gid(sheet, col, row)
                if solid:
                    blocked[y][x] = True

            if blocked[y][x]:
                collision[i] = TS.gid(*COLLISION_TILE)

    objects = []
    for index, (obj_type, name, x, y, w, h, properties) in enumerate(spec["objects"], start=1):
        obj = {
            "height": h * TILE,
            "id": index,
            "name": name,
            "rotation": 0,
            "type": obj_type,
            "visible": True,
            "width": w * TILE,
            "x": x * TILE,
            "y": y * TILE,
        }
        if properties:
            obj["properties"] = [
                {"name": pname, "type": "string", "value": value} for pname, value in sorted(properties.items())
            ]
        objects.append(obj)

    # Doors a quest opens later (spec "opensLater": cells with a solid prop that a quest's scenery removes,
    # e.g. the jail's cell doors) count as open for the check, so what lies behind them must still be reachable.
    opened = [row[:] for row in blocked]
    for ox, oy in spec.get("opensLater", []):
        opened[oy][ox] = False
    check_reachability(key, spec["objects"], opened, width, height)

    def tile_layer(layer_id, name, data, visible=True, opacity=1):
        return {
            "data": data, "height": height, "id": layer_id, "name": name, "opacity": opacity,
            "type": "tilelayer", "visible": visible, "width": width, "x": 0, "y": 0,
        }

    layers = [
        tile_layer(1, "Ground", ground),
        tile_layer(2, "Structures", walls),
        tile_layer(3, "Props", props_layer),
        tile_layer(4, "Collision", collision, visible=False, opacity=0.5),
        {
            "draworder": "topdown", "id": 5, "name": "Objects", "objects": objects, "opacity": 1,
            "type": "objectgroup", "visible": True, "x": 0, "y": 0,
        },
    ]
    return {
        "compressionlevel": -1,
        "height": height,
        "infinite": False,
        "layers": layers,
        "nextlayerid": len(layers) + 1,
        "nextobjectid": len(objects) + 1,
        "orientation": "orthogonal",
        "renderorder": "right-down",
        "tiledversion": "1.12.2",
        "tileheight": TILE,
        "tilesets": TS.entries,
        "tilewidth": TILE,
        "type": "map",
        "version": "1.10",
        "width": width,
    }


def check_reachability(key, objects, blocked, width, height) -> None:
    types = [o[0] for o in objects]
    if types.count("spawn") != 1:
        raise SystemExit(f"{key}: needs exactly one spawn, found {types.count('spawn')}")
    for obj_type, *_ in objects:
        if obj_type not in ("spawn", "npc", "enemy", "exit", "shrine", "creature", "chest", "relic", "trigger", "arrival"):
            raise SystemExit(f"{key}: invalid object type {obj_type}")
    spawn = next(o for o in objects if o[0] == "spawn")
    sx, sy = spawn[2], spawn[3]
    if blocked[sy][sx]:
        raise SystemExit(f"{key}: spawn ({sx},{sy}) is on a blocked cell")
    seen = {(sx, sy)}
    queue = deque([(sx, sy)])
    while queue:
        x, y = queue.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < width and 0 <= ny < height and not blocked[ny][nx] and (nx, ny) not in seen:
                seen.add((nx, ny))
                queue.append((nx, ny))
    problems = []
    for obj_type, name, x, y, w, h, _ in objects:
        cells = [(cx, cy) for cx in range(x, x + w) for cy in range(y, y + h)]
        if obj_type in ("exit", "enemy", "spawn", "shrine", "creature", "chest", "relic", "trigger", "arrival"):
            ok = any(cell in seen for cell in cells)
        else:  # npc: may stand on a blocked cell if a free neighbour is reachable
            ok = any(
                (cx + dx, cy + dy) in seen
                for cx, cy in cells
                for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))
            )
        if not ok:
            problems.append(f"{obj_type} {name!r} at ({x},{y})")
    if problems:
        raise SystemExit(f"{key}: not reachable from spawn ({sx},{sy}): " + "; ".join(problems))
    print(f"{key}: {len(seen)} walkable cells reachable; all {len(objects)} objects reachable")


# ---------------------------------------------------------------------------
# Maps
# ---------------------------------------------------------------------------

sys.dont_write_bytecode = True  # no __pycache__ next to the layouts
sys.path.insert(0, str(Path(__file__).resolve().parent))
from layouts import LOCH, BAGNA, FOREST, GORY, GOSCINIEC, MIASTECZKO, PAMIEC1, PAMIEC2, PORT, POWROT, PROLOG, PRZELECZ, VILLAGE, WYBRZEZE  # noqa: E402


def to_json(tiled_map: dict) -> str:
    """Like Tiled: indented JSON, but each tile layer's data written one map row per line."""
    width = tiled_map["width"]
    rows_by_marker = {}
    for index, layer in enumerate(tiled_map["layers"]):
        if layer["type"] == "tilelayer":
            marker = f"__DATA_{index}__"
            data = layer["data"]
            rows_by_marker[marker] = ",\n  ".join(
                ", ".join(str(v) for v in data[r : r + width]) for r in range(0, len(data), width)
            )
            layer["data"] = marker
    text = json.dumps(tiled_map, indent=1)
    for marker, rows in rows_by_marker.items():
        text = text.replace(f'"{marker}"', f"[{rows}]")
    return text + "\n"


def main() -> None:
    wanted = set(sys.argv[1:])
    for spec in (VILLAGE, FOREST, PROLOG, BAGNA, PAMIEC1, GOSCINIEC, MIASTECZKO, LOCH, WYBRZEZE, PORT, POWROT, PAMIEC2, GORY, PRZELECZ):
        if wanted and spec["key"] not in wanted:
            continue
        out = MAPS_DIR / f"{spec['key']}.tmj"
        out.write_text(to_json(build(spec)))
        print(f"wrote {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
