"""The jail under the town hall (loch), painted from its layout (scripts/maps/layouts.py LOCH): damp dressed-stone
walls with niter streaks and moss, wet flagstones, a drain down the corridor, straw in the cells, iron bars along
the cell fronts, chains on the walls. The store room in the west, the jailer's guard room in the east, and the
stair going up to the town hall with grey daylight coming down it. Torches in iron sconces.

Walls are painted into the ground (nobody walks on them): a face where a wall looks south onto the floor, a dark
top elsewhere. Only things that stand get sprites. The middle bar of each cell front is the cell's door: its item
names the prop tile (`prop`), so it disappears when a quest opens the door.

Output (public/assets/looks/loch/): ground.png, atlas.png/.json, scene.json.
Run: python3 scripts/art/build_loch.py [--preview]
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "maps")]
from layouts import LOCH  # noqa: E402
import buildings as B  # noqa: E402
from mapkit import (T, Layout, Placer, Sprites, bake_shadows, dot as _dot, preview, write_pack)  # noqa: E402
from pix import NAMES, Canvas, fbm  # noqa: E402

rng = np.random.default_rng(1430)
L = Layout(LOCH)
GH, GW, H, W, grid, props, yy, xx = L.GH, L.GW, L.H, L.W, L.grid, L.props, L.yy, L.xx
cells, up = L.cells, L.up

wall = cells("S")
floor = cells("=") | cells("D")
doors = cells("D")
stair = np.zeros((GH, GW), bool)
stair[0:7, 15:17] = True  # the stairwell up to the town hall
cell_rooms = np.zeros((GH, GW), bool)
cell_rooms[10:16, :] = True
cell_rooms &= floor
corridor = np.zeros((GH, GW), bool)
corridor[7:9, 1:31] = True
big, mid, small = fbm(H, W, 60, rng), fbm(H, W, 16, rng), fbm(H, W, 4, rng, 2)

kind = np.full((H, W), NAMES.index("stone"))
light = np.zeros((H, W))

# ---- floors: big wet flagstones, joints dark, puddles; straw in the cells; worn steps up the stair
fl = up(floor).astype(bool)
row = yy // 8
off = (row % 2) * 5 + (np.abs(np.sin(row * 7.1)) * 4).astype(int)
col = (xx + off) // 10
hsh = np.abs(np.sin(col * 12.9898 + row * 78.233) * 43758.5453) % 1
joint = (yy % 8 == 7) | ((xx + off) % 10 == 9)
light_f = 0.34 + (hsh - 0.5) * 0.12 + (big - 0.5) * 0.12 + (small - 0.5) * 0.08 - 0.18 * joint
light_f += 0.04 * (((xx + off) % 10 < 2) & ((yy % 8) < 2))  # worn lit corner of each flag
kind[fl] = NAMES.index("stone")
light[fl] = light_f[fl]
# the guard room has a plank floor (warmer, lived in); the store room is packed earth with stones in it
guard = np.zeros((H, W), bool)
guard[1 * T:6 * T, 20 * T:31 * T] = True
guard &= fl
plank = (yy + (xx // 24) * 5) % 7 == 6
seam = (xx % 24 == 23) & ((yy // 7 + xx // 24) % 2 == 0)
ph = np.abs(np.sin((yy // 7) * 3.7 + (xx // 24) * 1.3))
kind[guard] = NAMES.index("wood")
light[guard] = (0.3 + (ph - 0.5) * 0.1 + (small - 0.5) * 0.06 - 0.14 * (plank | seam) + (mid - 0.5) * 0.06)[guard]
store = np.zeros((H, W), bool)
store[1 * T:6 * T, 1 * T:11 * T] = True
store &= fl
kind[store] = NAMES.index("earth")
light[store] = (0.3 + (mid - 0.5) * 0.14 + (small - 0.5) * 0.1)[store]
# the stair: steps across, each lit at its nose, paler towards the top where the daylight comes in
st = up(stair).astype(bool)
step = (yy % 6)
light[st] = (0.3 + 0.32 * (1 - yy / (8 * T)) + np.select([step == 0, step == 1, step == 5], [0.14, 0.06, -0.14], 0) + (small - 0.5) * 0.06)[st]
kind[st] = NAMES.index("stone")
# the drain down the corridor: a channel of dark water
drain = up(corridor).astype(bool) & (np.abs(yy - 8 * T) < 2)
kind[drain] = NAMES.index("water")
light[drain] = (0.16 + (small - 0.5) * 0.1 + 0.12 * (yy < 8 * T - 1))[drain]
# damp: darker in patches and along the walls
near_wall = ndi.distance_transform_edt(fl)
light[fl] -= (0.1 * np.exp(-near_wall / 5) + 0.08 * (mid > 0.6))[fl]

art = Canvas(W, H)
art.light, art.ramp, art.mask = np.clip(light, 0.02, 0.95), kind, np.ones((H, W), bool)


def dot(x, y, value, name):
    _dot(art, x, y, value, name)


# straw scattered over the cell floors, thicker in heaps
cr = up(cell_rooms).astype(bool)
beds = np.zeros((H, W))
for cy, row_ in enumerate(props[:GH]):
    for cx, ch in enumerate(row_):
        if ch == "B":
            beds = np.maximum(beds, np.exp(-(((xx - cx * T - 8) / 22) ** 2 + ((yy - cy * T - 8) / 14) ** 2)))
for _ in range(9000):
    y, x = int(rng.integers(0, H)), int(rng.integers(0, W - 4))
    if cr[y, x] and rng.random() < 0.12 + 0.88 * beds[y, x] + 0.2 * (mid[y, x] > 0.62):
        art.line(x, y, x + rng.integers(2, 5), y + rng.integers(-1, 2), 1, 1, "thatch", rng.uniform(0.3, 0.6))
# straw blown into the corridor and the rooms, a little
for _ in range(800):
    y, x = int(rng.integers(0, H)), int(rng.integers(0, W - 4))
    if fl[y, x] and not cr[y, x] and not st[y, x] and rng.random() < 0.5:
        art.line(x, y, x + rng.integers(2, 4), y + rng.integers(-1, 2), 1, 1, "thatch", rng.uniform(0.25, 0.45))
# puddles where the water seeps in
for _ in range(16):
    y, x = int(rng.integers(T, H - T)), int(rng.integers(T, W - T))
    if not fl[y, x] or st[y, x]:
        continue
    rx, ry = rng.uniform(3, 8), rng.uniform(1.4, 2.6)
    for py in range(int(y - ry - 1), int(y + ry + 2)):
        for px in range(int(x - rx - 1), int(x + rx + 2)):
            d = ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2 + (small[py % H, px % W] - 0.5) * 0.6
            if d < 1 and fl[py, px]:
                dot(px, py, 0.14 + 0.16 * (py < y - ry * 0.3), "water")
# rat droppings and a few bones in the cells
for _ in range(60):
    y, x = int(rng.integers(0, H)), int(rng.integers(0, W))
    if cr[y, x]:
        dot(x, y, 0.1, "earth")
for _ in range(6):
    ys, xs = np.nonzero(cr)
    j = int(rng.integers(len(ys)))
    for d in range(4):
        dot(xs[j] + d, ys[j], 0.6, "bone")

# ---- walls: faces where a wall looks onto the floor below it, dark tops elsewhere
for cy in range(GH):
    for cx in range(GW):
        if not wall[cy, cx]:
            continue
        x0, y0 = cx * T, cy * T
        face = cy + 1 < GH and floor[cy + 1, cx]
        for y in range(y0, y0 + T):
            for x in range(x0, x0 + T):
                if face and y >= y0 + 3:
                    # dressed blocks: 5 px courses, staggered, each block lit on its upper left, wet towards the foot
                    yy_ = y - y0 - 3
                    course = (y - 3) // 5
                    bx = (x + (course % 2) * 6) // 12
                    h_ = abs(math.sin(bx * 12.9898 + course * 78.233) * 43758.5453) % 1
                    j = (y - 3) % 5 == 4 or (x + (course % 2) * 6) % 12 == 11
                    v = 0.3 + (h_ - 0.5) * 0.12 - 0.14 * j + 0.06 * ((y - 3) % 5 == 0) - 0.2 * (yy_ / 13) ** 1.5
                    dot(x, y, v + 0.04, "wolf")
                else:
                    # the top of the wall: rough dark stone seen from above
                    # the top of the wall: rough dark stone seen from above, its edges lit where they meet the floor
                    rim = (cy + 1 < GH and floor[cy + 1, cx] and False) or (cy > 0 and floor[cy - 1, cx] and y - y0 < 2) \
                        or (cx > 0 and floor[cy, cx - 1] and x - x0 < 2) or (cx + 1 < GW and floor[cy, cx + 1] and x0 + T - 1 - x < 1)
                    rough = (small[y, x] - 0.5) * 0.1 + (mid[y, x] - 0.5) * 0.06
                    dot(x, y, (0.3 if rim else 0.07) + rough, "bark" if not rim else "stone")
        if face:  # the lip where the top meets the face; niter streaks and moss at the foot
            for x in range(x0, x0 + T):
                dot(x, y0 + 2, 0.22, "stone"), dot(x, y0 + 3, 0.5, "stone")
            if rng.random() < 0.35:  # a faint niter streak now and then
                sx = x0 + int(rng.integers(2, T - 2))
                for k in range(int(rng.integers(3, 8))):
                    dot(sx, y0 + 4 + k, art.light[y0 + 4 + k, sx] + 0.1 - 0.015 * k, "drowned")
            for x in range(x0, x0 + T):
                if rng.random() < 0.4:
                    dot(x, y0 + T - 1, 0.3 + rng.uniform(0, 0.1), "grass")
        # the floor just below a face lies in its shadow
        if face:
            for y in range(y0 + T, y0 + T + 4):
                for x in range(x0, x0 + T):
                    art.light[y, x] *= 0.6 + 0.1 * (y - y0 - T)
        # a side wall throws a little shadow onto the floor east of it
        if cx + 1 < GW and floor[cy, cx + 1]:
            for y in range(y0, y0 + T):
                for x in range(x0 + T, x0 + T + 3):
                    art.light[y, x] *= 0.7 + 0.1 * (x - x0 - T)
# doorways in the walls between the rooms and the corridor: an oak frame, a threshold stone
for cy, cx in zip(*np.nonzero(doors)):
    x0, y0 = cx * T, cy * T
    for y in range(y0, y0 + T):
        for x in (x0, x0 + 1, x0 + T - 2, x0 + T - 1):
            dot(x, y, 0.5 if x < x0 + 2 else 0.22, "wood")
    for x in range(x0 + 2, x0 + T - 2):
        dot(x, y0 + T - 3, 0.5, "stone"), dot(x, y0 + T - 2, 0.3, "stone")
# chains on the back walls of the rooms and the corridor: an iron ring, a hanging length, a manacle
for x0, y0 in ((3 * T + 4, 0 * T + 5), (8 * T + 6, 0 * T + 5), (27 * T + 4, 6 * T + 5), (11 * T + 8, 6 * T + 5)):
    dot(x0, y0, 0.62, "stone"), dot(x0 + 1, y0, 0.4, "stone")
    for k in range(1, 9):
        dot(x0 + (k % 2), y0 + k, 0.5 - 0.02 * k, "stone")
    dot(x0 - 1, y0 + 9, 0.5, "stone"), dot(x0 + 2, y0 + 9, 0.3, "stone"), dot(x0, y0 + 10, 0.3, "stone"), dot(x0 + 1, y0 + 10, 0.3, "stone")
# cobwebs where the layout has them, and in the corners
for cy, row_ in enumerate(props[:GH]):
    for cx, ch in enumerate(row_):
        if ch == "X":
            x0, y0 = cx * T, cy * T
            for k in range(7):
                a = k / 6 * math.pi / 2
                for r in range(1, 12):
                    dot(x0 + 1 + math.cos(a) * r, y0 + 1 + math.sin(a) * r, 0.6, "bone") if rng.random() < 0.6 else None
            for r in (4, 8, 11):
                for k in range(12):
                    a = k / 11 * math.pi / 2
                    dot(x0 + 1 + math.cos(a) * r, y0 + 1 + math.sin(a) * r, 0.5, "bone") if rng.random() < 0.7 else None
# sconce marks: soot above each torch on the wall faces
TORCHES = [(1, 7), (30, 7), (22, 1), (8, 7), (23, 7), (3, 1), (28, 1)]  # floor tiles under a wall face
for cx, cy in TORCHES:
    x0, y0 = cx * T + 8, (cy - 1) * T + 4 if wall[cy - 1, cx] else cy * T
    for y in range(y0 - 6, y0 + 4):
        for x in range(x0 - 3, x0 + 4):
            if 0 <= y < H and art.ramp[y, x] == NAMES.index("stone"):
                art.light[y, x] *= 0.6 + 0.04 * abs(x - x0)
ground = art.rgba(0.42)

# daylight falling down the stair: a pale wash on the steps
glow = np.clip(1 - yy / (7 * T), 0, 1) * up(stair)
ground[..., :3] = np.clip(ground[..., :3] * (1 + 0.25 * glow[..., None]) + np.array([20, 26, 30]) * glow[..., None] * 0.6, 0, 255).astype(np.uint8)


# ---- sprites ------------------------------------------------------------------------------------
sprites = Sprites()
add = sprites.add


def bars(seed, door=False):
    """One tile of a cell front: iron bars into a beam above and the floor; a door has a frame, a cross band and a
    lock plate."""
    r = np.random.default_rng(seed)
    c = Canvas(16, 30)
    for x in range(16):  # the beam the bars hang from
        c.put(x, 1, 0.5, "wood"), c.put(x, 2, 0.32, "wood"), c.put(x, 3, 0.16, "wood")
    for bx in (2, 6, 10, 14):
        for y in range(4, 30):
            c.put(bx, y, 0.5 - 0.05 * (y > 26) + r.uniform(-0.04, 0.04), "stone"), c.put(bx + 1, y, 0.2, "stone")
            if r.random() < 0.08:
                c.put(bx, y, 0.42, "rust")
    if door:
        for y in range(4, 30):
            c.put(0, y, 0.46, "stone"), c.put(15, y, 0.22, "stone")
        for x in range(16):
            c.put(x, 15, 0.5, "stone"), c.put(x, 16, 0.2, "stone")
        for y in range(13, 19):
            for x in range(11, 15):
                c.put(x, y, 0.4 - 0.06 * (x - 11), "stone")
        c.put(12, 16, 0.05, "bark")
    c.outline()
    return c


for i in range(3):
    add(f"bars{i}", bars(500 + i))
add("bars-door", bars(510, True))


def torch(seed):
    """A torch in an iron sconce: the bracket, a pitch-dark head, a flame."""
    c = Canvas(10, 20)
    c.line(5, 19, 5, 9, 1.6, 1.6, "stone", 0.3)
    c.line(2, 14, 8, 14, 1, 1, "stone", 0.3)
    c.line(5, 10, 5, 6, 3, 2.4, "wood", 0.22)
    for y, w_, v in ((5, 3, 0.7), (4, 3, 0.86), (3, 2, 0.95), (2, 1, 0.98), (1, 1, 0.9)):
        for x in range(5 - w_ // 2, 5 - w_ // 2 + w_):
            c.put(x, y, v, "ember")
    return c


add("torch0", torch(520))
add("torch1", torch(521))


def straw_bed(seed):
    """A heap of old straw for a bed, a grey blanket thrown over it."""
    r = np.random.default_rng(seed)
    c = Canvas(18, 12)
    c.ellipse(9, 7, 8, 4.4, "thatch", 0.4, 0.5, 0.4, r)
    c.ellipse(11, 6.5, 4.5, 3, "wolf", 0.5, 0.4)
    for _ in range(14):
        x, y = r.uniform(1, 17), r.uniform(3, 11)
        c.put(x, y, r.uniform(0.4, 0.7), "thatch")
    c.outline()
    return c


def bucket(seed):
    c = Canvas(10, 10)
    c.ellipse(5, 6, 3.6, 3.4, "wood", 0.42, 0.5)
    c.ellipse(5, 3.4, 3, 1.2, "bark", 0.08, 0.1)
    for x in range(2, 9):
        c.put(x, 6, 0.44, "stone")
    c.outline()
    return c


add("straw-bed0", straw_bed(530)), add("straw-bed1", straw_bed(531))
add("bucket", bucket(532))
add("rack", B.tool_rack(533)), add("shelf", B.shelf(534))
add("chest", B.chest(535, False)), add("strongbox", B.strongbox(536))
add("table", B.table(537, 26, 14, False)), add("stool", B.stool(538))
for i in range(2):
    add(f"barrel{i}", B.barrel(540 + i, 11 + i, 13 + i))
add("sack0", B.sack(542)), add("jars", B.jars(543)), add("jars-pale", B.jars(544, True))
add("wood0", B.woodpile(545, 16, 3, False))
add("candle", B.candle_stone(546))

# ---- placement ----------------------------------------------------------------------------------
blocked = wall | L.prop_cells("%ZbRujJOLB$it")
placer = Placer(L, ~wall, blocked)
items, put = placer.items, placer.put
OPENS = {tuple(p) for p in LOCH.get("opensLater", [])}
SIMPLE = {"Z": "strongbox", "$": "chest", "b": "shelf", "R": "rack", "u": "sack0", "j": "jars", "J": "jars-pale", "L": "wood0", "t": "table", "h": "stool"}
k = 0
for cy, row_ in enumerate(props[:GH]):
    for cx, ch in enumerate(row_):
        x, y = cx * T + 8, cy * T + 15
        if ch == "%":
            if (cx, cy) in OPENS:
                put("bars-door", x, y, prop=[cx, cy])
            else:
                put(f"bars{k % 3}", x, y)
                k += 1
        elif ch == "B":
            put(f"straw-bed{cx % 2}", x, y - 1)
            put("bucket", x + 10, y - 6) if cx % 3 == 0 else None
        elif ch == "O":
            put(f"barrel{cx % 2}", x, y - 1)
        elif ch == "i":
            put("candle", x, y - 1)
        elif ch in SIMPLE:
            put(SIMPLE[ch], x, y - 1)
# torches on the wall faces, above the floor tile below them
lights = []
for cx, cy in TORCHES:
    wy = cy - 1 if wall[cy - 1, cx] else cy
    put(f"torch{cx % 2}", cx * T + 8, wy * T + 15, z=(wy + 1) * T)
    lights.append([cx, wy + 0.4])

bake_shadows(L, ground, items, sprites, light_only=("candle",), skip=("bars", "torch"))
write_pack("loch", L, ground, sprites, items)
print("torch lights (tiles):", lights)
if "--preview" in sys.argv:
    preview(L, ground, sprites, items, "/private/tmp/claude-501/s/496264975625/scratchpad/art/loch-preview.png")
