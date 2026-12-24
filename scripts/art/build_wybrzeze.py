"""The Baltic shore (wybrzeże), painted from its layout (scripts/maps/layouts.py WYBRZEZE): wind-bent pines along
the north and west, the sandy road from Kruczyn to Mewin, the fishing village (three thatched huts and Gertruda's
tarred smokehouse, smoking), a yard fenced with grey driftwood rails where nets and split fish hang to dry, the
wayside cross. South of it marram dunes, then the beach: dry rippled sand, a wrack line of weed and shells, wet sand,
and the grey sea with its waves rolling in. The pier on its posts, boats moored beside it, the wreck at the west end,
and the beacon tower on its spit: a squat stone tower with a fire burning on top.

Output (public/assets/looks/wybrzeze/): ground.png, water.png (the sea, animated), bridge.png (the pier),
atlas.png/.json, scene.json. Roofs fade while the hero is near or inside, as in the village.
Run: python3 scripts/art/build_wybrzeze.py [--preview]
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "maps")]
from layouts import WYBRZEZE  # noqa: E402
import buildings as B  # noqa: E402
from mapkit import (T, Layout, Placer, Sprites, bake_shadows, darken, dot as _dot, grass_blades, pad, preview, write_pack)  # noqa: E402
from pix import NAMES, Canvas, boulder, bush, dead_tree, fbm, leaf_mass, pine  # noqa: E402

rng = np.random.default_rng(1440)
L = Layout(WYBRZEZE)
GH, GW, H, W, grid, props, yy, xx = L.GH, L.GW, L.H, L.W, L.grid, L.props, L.yy, L.xx
cells, up = L.cells, L.up
DITHER = L.DITHER
FRAMES = 8


def soft(mask, sigma, warp, cell=9):
    return L.soft(mask, sigma, warp, rng, cell)


# Buildings: tile box (x0, y0, x1, y1) inclusive; the front wall is row y1.
HOUSES = {
    "chata1": dict(box=(14, 3, 19, 7), door=(16, 7), form="hip", mat="thatch", lime=True, windows=[(12, True), (66, False)], chimney=0.7, moss=0.45, ridge=0.36),
    "wedzarnia": dict(box=(22, 2, 28, 7), door=(25, 7), form="ew", mat="shingle", windows=[(92, False)], chimney=0.5, soot=0.5, moss=0.2, ridge=0.38, tar=True),
    "chata2": dict(box=(31, 3, 36, 7), door=(33, 7), form="ew", mat="thatch", windows=[(14, True), (70, True)], chimney=0.28, moss=0.35, ridge=0.38),
    "chata3": dict(box=(26, 11, 31, 15), door=(28, 11), form="hip", mat="thatch", lime=True, windows=[(14, False), (64, True)], chimney=0.62, moss=0.55, ridge=0.36),
    "latarnia": dict(box=(37, 24, 43, 29), door=(40, 24), form="hip", mat="shingle", stone=True, windows=[20, 88], ridge=0.4, moss=0.3),
}
building = np.zeros((GH, GW), bool)
for spec in HOUSES.values():
    x0, y0, x1, y1 = spec["box"]
    building[y0:y1 + 1, x0:x1 + 1] = True

pines = cells("P")
sea = cells("~") | cells("|")
pier = cells("|")
floor = (cells("_") | cells("=")) & building
walls = building & ~floor
fence = cells("f")
path_cells = cells(",") & ~building
doors = cells("D")
rows = np.arange(GH)[:, None] * np.ones((1, GW), int)
beach = path_cells & (rows >= 16)
spit = path_cells & (rows >= 22)
road = path_cells & (rows >= 8) & (rows <= 9)
yard = path_cells & (rows >= 10) & (rows <= 14) & (np.arange(GW)[None, :] >= 13) & (np.arange(GW)[None, :] <= 21)
trail = path_cells & ~beach & ~road & ~yard
wreck = cells("_") & ~building

big, mid, small = fbm(H, W, 90, rng), fbm(H, W, 22, rng), fbm(H, W, 5, rng, 2)
pine_f = soft(pines, 8.0, 0.25, 20)
road_f = soft(road | doors, 4.0, 0.5)
trail_f = soft(trail | yard, 3.0, 0.5)

# ---- land: heath and grass in the north, sand creeping in towards the dunes, the beach pale sand
kind = np.full((H, W), NAMES.index("grass"))
light = 0.36 + (big - 0.5) * 0.22 + (mid - 0.5) * 0.18 + (small - 0.5) * 0.12
heather = (mid + (big - 0.5) * 0.8 + (small - 0.5) * 0.4 > 0.62) & (yy < 8 * T)
kind[heather] = NAMES.index("heather")
light[heather] = (0.36 + (mid - 0.5) * 0.14 + (small - 0.5) * 0.18)[heather]
# how sandy the grass is: more towards the sea, in blowouts
sandy = np.clip((yy - 9.5 * T) / (6 * T), 0, 1) * 0.9 + (mid - 0.5) * 0.7 + (small - 0.5) * 0.3 + (big - 0.5) * 0.4
sandy += 0.35 * np.clip(1 - np.abs(yy - 8.5 * T) / (2.6 * T), 0, 1)  # the road's verges are sandy too
dune = sandy > 0.42
kind[dune] = NAMES.index("sand")
light[dune] = (0.5 + (big - 0.5) * 0.12 + (mid - 0.5) * 0.1 + (small - 0.5) * 0.1 - 0.06 * (sandy < 0.5))[dune]
# under the pines: needles, dark
under = (pine_f + (mid - 0.5) * 0.6) > 0.55
kind[under] = NAMES.index("rust")
light[under] = (0.16 + (mid - 0.5) * 0.18 + (small - 0.5) * 0.14)[under]
# the road: sandy earth, two ruts; trails through the dunes; the yard trodden flat
rd = (road_f > 0.5) | ((road_f > 0.25) & (road_f + (small - 0.5) * 0.9 + DITHER * 0.12 > 0.5))
kind[rd] = NAMES.index("sand")
ruts = np.zeros((H, W))
for cy in (8.62, 9.38):
    line = cy * T + (fbm(1, W, 50, rng) - 0.5)[0] * 5
    ruts += np.exp(-((yy - line[None]) / 1.2) ** 2)
ruts *= np.clip(0.4 + (mid - 0.5) * 1.6, 0, 1)
light[rd] = (0.44 + (big - 0.5) * 0.1 + (mid - 0.5) * 0.12 + (small - 0.5) * 0.12 - 0.2 * ruts)[rd]
tr = ((trail_f > 0.5) | ((trail_f > 0.25) & (trail_f + (small - 0.5) * 0.9 + DITHER * 0.12 > 0.5))) & ~rd
kind[tr] = NAMES.index("sand")
light[tr] = (0.47 + (mid - 0.5) * 0.12 + (small - 0.5) * 0.12)[tr]
# the beach
bp = up(beach & ~spit).astype(bool)
ripple = np.sin(xx * 0.21 + yy * 0.83 + (mid - 0.5) * 9 + (small - 0.5) * 2)
kind[bp] = NAMES.index("sand")
ripple_amt = np.clip((mid - 0.35) * 2, 0, 1)  # ripples only in patches, where the wind has had its way
light[bp] = (0.58 + (big - 0.5) * 0.1 + (mid - 0.5) * 0.08 + (0.04 * (ripple > 0.65) - 0.03 * (ripple < -0.75)) * ripple_amt)[bp]
# wet sand: the last of the beach before the sea darkens and shines
wet_y = 21.35 * T + (fbm(1, W, 40, rng) - 0.5)[0] * 8
wetness = np.clip((yy - wet_y[None]) / 6, 0, 1)
light[bp] -= (0.2 * wetness)[bp]
kind[bp & (wetness > 0.5)] = NAMES.index("drowned")
light[bp & (wetness > 0.5) & (small > 0.66)] += 0.14  # sky in the wet
# the spit to the tower: shingle, wet at its edges
sp = up(spit).astype(bool)
kind[sp] = NAMES.index("stone")
light[sp] = (0.42 + (small - 0.5) * 0.26 + (mid - 0.5) * 0.1)[sp]
# shingle: rounded stones, lit on top, in wet dark sand; the spit's edges ragged where the sea has eaten them
gy_, gx_ = np.mgrid[0:H:3, 0:W:3]
for sy, sx in zip(gy_.ravel(), gx_.ravel()):
    sy, sx = sy + int(rng.integers(0, 3)), sx + int(rng.integers(0, 3))
    if sy < H and sx < W and sp[sy, sx]:
        r_ = rng.uniform(0.8, 1.8)
        v_ = rng.uniform(0.36, 0.6)
        for py in range(int(sy - r_), int(sy + r_) + 1):
            for px in range(int(sx - r_ - 1), int(sx + r_) + 2):
                if 0 <= py < H and 0 <= px < W and ((px - sx) / (r_ + 0.5)) ** 2 + ((py - sy) / r_) ** 2 < 1:
                    kind[py, px] = NAMES.index("stone")
                    light[py, px] = v_ + 0.12 * (py < sy) - 0.1 * (py > sy)
between = sp & (small > 0.62)
kind[between] = NAMES.index("drowned")
light[between] = 0.22
# floors inside (seen when a roof fades): boards; the tower's flags
fl = up(floor).astype(bool)
board = (yy // 4) % 2
seam = (yy % 4 == 3) | (((xx + (yy // 4) * 7) % 23) == 0)
kind[fl] = NAMES.index("wood")
light[fl] = (0.4 + 0.05 * board - 0.2 * seam + (small - 0.5) * 0.1)[fl]
lx0, ly0, lx1, ly1 = HOUSES["latarnia"]["box"]
lt = np.zeros((GH, GW), bool)
lt[ly0:ly1 + 1, lx0:lx1 + 1] = True
lf = up(lt & floor).astype(bool)
flag = ((yy % 8 == 7) | (((xx + (yy // 8) * 5) % 10) == 9))
kind[lf] = NAMES.index("stone")
light[lf] = (0.44 - 0.2 * flag + (small - 0.5) * 0.1)[lf]
wl = up(walls).astype(bool)
kind[wl] = NAMES.index("wood")
light[wl] = (0.3 + (small - 0.5) * 0.2)[wl]
lw = up(lt & walls).astype(bool)
kind[lw] = NAMES.index("stone")
light[lw] = (0.32 + (small - 0.5) * 0.2)[lw]
shade = ndi.gaussian_filter(np.roll(up(pines), (5, 3), (0, 1)), 6)
light -= 0.2 * shade

art = Canvas(W, H)
art.light, art.ramp, art.mask = np.clip(light, 0.02, 0.95), kind, np.ones((H, W), bool)


def dot(x, y, value, name):
    _dot(art, x, y, value, name)


# Interiors: the inside of the north wall as a dark face; a doorway in it where there is one.
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    name = "stone" if spec.get("stone") else "wood"
    for y in range(y0 * T, y0 * T + T):
        for x in range((x0 + 1) * T, x1 * T):
            uu = (y - y0 * T) % 4
            dot(x, y, 0.3 - 0.06 * uu + (small[y, x] - 0.5) * 0.1 - 0.12 * (uu == 3), name)
    for y in range((y0 + 1) * T, (y0 + 1) * T + 5):
        for x in range((x0 + 1) * T, x1 * T):
            art.light[y, x] *= 0.62 + 0.08 * (y - (y0 + 1) * T)
    dx, dy = spec["door"]
    if dy == y0:
        for y in range(y0 * T + 1, y0 * T + T):
            for x in range(dx * T + 3, dx * T + 13):
                dot(x, y, 0.44 + 0.06 * (y - y0 * T) / T, "sand")
    else:
        for y in range(dy * T, dy * T + T):
            for x in range(dx * T + 3, dx * T + 13):
                dot(x, y, 0.3 + 0.25 * (y - dy * T) / T, "wood" if (x - dx * T) % 4 else "ember" if y < dy * T + 6 else "wood")
        for x in range(dx * T + 2, dx * T + 14):
            dot(x, dy * T + T - 2, 0.55, "stone"), dot(x, dy * T + T - 1, 0.3, "stone")
# the smokehouse floor is sooty, a fire pit glows in the middle
sx0, sy0, sx1, sy1 = HOUSES["wedzarnia"]["box"]
for y in range((sy0 + 1) * T, sy1 * T):
    for x in range((sx0 + 1) * T, sx1 * T):
        art.light[y, x] *= 0.72
for k in range(160):
    a, r = rng.uniform(0, 2 * math.pi), rng.uniform(0, 7)
    dot(25.5 * T + math.cos(a) * r * 1.3, 4.0 * T + math.sin(a) * r, 0.5 + 0.4 * (r < 3) * rng.random(), "ember" if r < 4.5 else "stone")

no_grass_kinds = {NAMES.index(n) for n in ("wood", "stone", "sand", "drowned")}


def no_grass(iy, ix):
    k = art.ramp[iy, ix]
    if k in no_grass_kinds or rd[iy, ix] or tr[iy, ix]:
        return True
    return under[iy, ix] and rng.random() < 0.85


grass_blades(art, rng, light, 14000, no_grass)
grass_blades(art, rng, light, 4000, lambda y, x: no_grass(y, x) or not heather[y, x], "heather", (1, 3))
# marram grass on the dunes: pale wiry blades leaning in the wind (towards the east)
for _ in range(9000):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 8))
    if dune[y, x] and not rd[y, x] and not tr[y, x] and art.ramp[y, x] == NAMES.index("sand") and 10 * T < y < 16.4 * T and rng.random() < 0.55:
        ln = int(rng.integers(3, 7))
        art.line(x, y, x + ln * 0.5, y - ln, 1, 1, "thatch", rng.uniform(0.45, 0.7))
        art.put(x, y + 1, 0.26, "sand")
# the wrack line: a ragged band of dried weed, shells and bits of wood along the beach's high-water mark
wrack_y = 19.6 * T + (fbm(1, W, 30, rng) - 0.5)[0] * 12
clumps = fbm(1, W, 9, rng)[0]
for _ in range(1300):
    x = int(rng.integers(2, W - 2))
    if clumps[x] < 0.5 and rng.random() < 0.92:
        continue
    y = int(wrack_y[x] + rng.normal(0, 1.6 + 4 * clumps[x]))
    if 0 <= y < H and bp[y, x]:
        r = rng.random()
        if r < 0.75:
            dot(x, y, rng.uniform(0.3, 0.42), "drowned"), dot(x + 1, y, 0.36, "drowned")
        elif r < 0.9:
            dot(x, y, rng.uniform(0.7, 0.9), "bone")
        else:
            art.line(x, y, x + rng.integers(3, 7), y + rng.integers(-1, 2), 1, 1, "birch", 0.6)
# shells and pebbles scattered on the beach, and where the layout has pebbles
for _ in range(900):
    y, x = int(rng.integers(0, H)), int(rng.integers(0, W))
    if bp[y, x] and rng.random() < 0.5:
        dot(x, y, rng.uniform(0.5, 0.85), "bone" if rng.random() < 0.6 else "stone")
for cy, row_ in enumerate(props[:GH]):
    for cx, ch in enumerate(row_):
        if ch == "o":
            for _ in range(14):
                x, y = cx * T + rng.uniform(1, 15), cy * T + rng.uniform(2, 15)
                dot(x, y, rng.uniform(0.4, 0.65), "stone"), dot(x + 1, y, 0.3, "stone"), dot(x, y + 1, 0.18, "stone")
# footpaths across the beach: the sand darker and churned from the trails to the pier and the spit
for x0_, x1_ in ((9.5, 22.5), (36.5, 40), (22.5, 22.5)):
    for _ in range(600):
        t_ = rng.random()
        x = (x0_ + (x1_ - x0_) * t_) * T + rng.normal(0, 3)
        y = (16 + 5.6 * t_) * T + rng.normal(0, 3)
        if 0 <= int(y) < H and 0 <= int(x) < W and bp[int(y), int(x)]:
            art.light[int(y), int(x)] -= 0.06
# the yard: nets spread out on the sand to mend, fish scales glinting
for nx, ny, nw, nh in ((15.2, 11.4, 3.4, 1.6), (17.6, 12.6, 2.6, 1.2)):
    for y in range(int(ny * T), int((ny + nh) * T)):
        for x in range(int(nx * T), int((nx + nw) * T)):
            if ((x + y) % 4 == 0 or (x - y) % 4 == 0) and small[y, x] > 0.25:
                dot(x, y, 0.22, "wolf")
for _ in range(240):
    y, x = int(rng.integers(10 * T, 15 * T)), int(rng.integers(13 * T, 22 * T))
    if art.ramp[y, x] == NAMES.index("sand") and rng.random() < 0.5:
        dot(x, y, 0.92, "lime")
# the wreck at the west end: a grey weathered hull lying on its side, half buried; ribs curving out of the sand
wx0, wx1 = 4.6 * T, 11.2 * T
for x in range(int(wx0), int(wx1)):
    u = (x - wx0) / (wx1 - wx0)
    keel_y = 21.7 * T + 3 * math.sin(u * math.pi * 0.9)
    gun_y = keel_y - 14 * math.sin(min(1, u * 1.3) * math.pi * 0.85)  # the side that is still out of the sand
    for y in range(int(gun_y), int(keel_y)):
        if 7.9 * T < x < 8.9 * T and y > gun_y + 2:  # a hole stove in the side (the chest lies here)
            continue
        strake = int((y - gun_y) / 2.6)
        buried = small[y, x] + (y - gun_y) / 14 > 1.05
        if buried:
            dot(x, y, 0.5 + (small[y, x] - 0.5) * 0.1, "sand")
        else:
            dot(x, y, 0.34 - 0.14 * ((y - gun_y) % 2.6 < 1) + (small[y, x] - 0.5) * 0.12 - 0.08 * (u > 0.8), "birch")
    for k in range(2):
        dot(x, gun_y - k, 0.62 - 0.3 * k, "birch")
for rx in (5.2, 6.0, 6.8, 9.6, 10.4):  # ribs: pale bent timbers standing above the hull
    for k in range(9):
        a = k / 8
        dot(rx * T + 3 * a * a, 21.1 * T - 6 * a, 0.6 - 0.12 * a, "birch")
        dot(rx * T + 3 * a * a + 1, 21.1 * T - 6 * a, 0.28, "bark")
art.line(10.8 * T, 20.3 * T, 13.4 * T, 19.6 * T, 2.4, 1.6, "birch", 0.52)  # the mast, broken off
for k in range(20):
    dot(13.4 * T - k * 0.9 + rng.normal(0, 0.6), 19.7 * T + 2 + k * 0.1, 0.22, "wolf")  # rope trailing from it
ground = art.rgba(0.42)

# ---- the sea --------------------------------------------------------------------------------------
# distance from land, in px, inside the sea's tiles; the waterline recedes by a varying amount so the swash has
# somewhere to run, but water never reaches walkable ground
sea_px = up(sea).astype(bool)
land_dist = ndi.distance_transform_edt(np.pad(sea_px, ((T, T), (T, T)), mode="edge"))[T:-T, T:-T]
around_tower = np.zeros((H, W), bool)
around_tower[21 * T:, 35 * T:] = True
margin = np.where(around_tower, 1.0 + 5.0 * fbm(H, W, 7, rng), 3.5 + 4.5 * fbm(H, W, 30, rng))
FAR = 7.6 * T
depth = np.clip((land_dist - margin) / FAR, 0, 1)
offshore = np.clip(yy - 22 * T, 0, None) + (fbm(H, W, 40, rng) - 0.5) * 6  # px out from the beach
near_tower = (np.hypot(xx - 40.5 * T, (yy - 26.5 * T) * 1.2) < 7 * T)
water_frames = Image.new("RGBA", (W * 2, H * math.ceil(FRAMES / 2)))
cycle = 26
rip = fbm(H, W, 6, rng, 2)
rip2 = fbm(H, W, 14, rng, 2)
for f in range(FRAMES):
    a = 2 * math.pi * f / FRAMES
    reach = margin - 2.6 * (0.5 + 0.5 * math.sin(a))  # the swash runs up and back
    wet = sea_px & (land_dist > np.maximum(reach, 0.6))
    v = 0.36 - 0.16 * depth + (rip - 0.5) * 0.12 + (rip2 - 0.5) * 0.1 + 0.05 * np.sin(xx / 7 + yy / 3 - a * 2)
    # rollers: lines of constant distance from shore, moving in; they whiten as they near the beach
    phase = (offshore + f * cycle / FRAMES + (rip2 - 0.5) * 10 + np.sin(xx / 37) * 3) % cycle
    crest = (phase < 1.6 + 1.4 * (rip > 0.5)) & (offshore < FAR * 1.1) & (rip2 > 0.32) & ~near_tower
    v[crest] += (0.28 * (1 - depth))[crest]
    foam = wet & ((land_dist < reach + 3 + 2 * rip) | (crest & (offshore < 26) & (rip > 0.4)))
    c = Canvas(W, H)
    c.region(wet & ~foam, np.clip(v, 0.03, 0.9), "water")
    c.region(foam, np.clip(0.66 + (rip - 0.5) * 0.4 - 0.12 * (land_dist > reach + 4), 0.3, 0.95), "lime")
    img = c.rgba(0.5)
    img[..., 3] = np.where(wet, 255, 0)
    water_frames.paste(Image.fromarray(img), ((f % 2) * W, (f // 2) * H))


# ---- the pier: planks along the way you walk, posts standing out of the water
def boardwalk(mask):
    by, bx = np.nonzero(mask)
    x0, x1, y0, y1 = bx.min() * T + 1, (bx.max() + 1) * T - 1, by.min() * T - 4, (by.max() + 1) * T + 2
    c = Canvas(W, H)
    for y in range(y0, y1):
        n = (y - y0) // 4
        off = [0, 1, 0, 0, -1, 1, 0][n % 7]
        for x in range(x0 + off, x1 + off):
            v = 0.48 + 0.1 * math.sin(n * 2.1) + (small[y % H, x % W] - 0.5) * 0.3
            c.put(x, y, 0.12 if (y - y0) % 4 == 3 else v, "birch" if n % 5 else "wood")
    for y in range(y0 + 6, y1 + 2, 14):
        for x in (x0 - 2, x1 + 1):
            for d in range(-6, 4):
                c.put(x, y + d, 0.52 if d < -2 else 0.24, "wood")
                c.put(x + 1, y + d, 0.32 if d < -2 else 0.12, "wood")
    for y in range(y1 - 2, y1 + 2):  # the end: a crossbeam
        for x in range(x0 - 3, x1 + 3):
            c.put(x, y, 0.4 if y < y1 else 0.16, "wood")
    img = c.rgba(0.4)
    return img[y0 - 6:y1 + 4, x0 - 4:x1 + 4], (int(x0 - 4), int(y0 - 6))


bridge_pack = boardwalk(pier)

# ---- sprites ------------------------------------------------------------------------------------
sprites = Sprites()
add = sprites.add
info = {}


def bent_pine(seed, w=30, h=46):
    """A pine bent by the sea wind: crown swept to the east."""
    c = pine(w, h, seed)
    out = Canvas(w + 8, h)
    for y in range(h):
        shift = int(round(6 * (1 - y / h) ** 2))
        for field in ("light", "ramp", "mask"):
            getattr(out, field)[y, shift:shift + w] = getattr(c, field)[y]
    return out


for i in range(5):
    add(f"pine{i}", pad(bent_pine(1500 + i, 28 + (i % 3) * 3, 42 + (i % 2) * 8)), amp=0.6)
add("pine-big", pad(bent_pine(1510, 34, 56)), amp=0.6)


def marram(seed):
    r = np.random.default_rng(seed)
    c = Canvas(14, 12)
    for _ in range(16):
        x = r.uniform(3, 10)
        ln = r.uniform(5, 11)
        c.line(x, 11, x + ln * 0.45, 11 - ln, 1, 1, "thatch", r.uniform(0.45, 0.72))
    c.outline()
    return c


for i in range(3):
    add(f"marram{i}", pad(marram(1520 + i)), amp=0.5, start=0.0)


def sea_kale(seed):
    """A low clump of grey-green sea kale, a few pale flowers."""
    r = np.random.default_rng(seed)
    c = bush(16, 10, seed, "drowned")
    for _ in range(4):
        c.put(r.uniform(3, 13), r.uniform(1, 5), 0.85, "bone")
    return c


for i in range(2):
    add(f"kale{i}", sea_kale(1525 + i))
add("snag", dead_tree(22, 30, 1530, 0.5))
add("snag-pale", dead_tree(20, 26, 1531, 0.6))
for i in range(3):
    add(f"rock{i}", boulder(16 + i * 3, 12 + i * 2, 1535 + i, moss=False))
add("erratic", boulder(24, 18, 1539))


def fence_ew(seed, kind_="plain"):
    """Grey driftwood rails between posts; nets or split fish hung over them."""
    r = np.random.default_rng(seed)
    c = Canvas(16, 18)
    for x in (1, 14):
        c.line(x, 17, x, 4, 2, 2, "birch", 0.42)
    for y in (7, 12):
        c.line(0, y, 15, y + r.uniform(-0.5, 0.5), 1.4, 1.4, "birch", 0.55)
    if kind_ == "net":
        for y in range(6, 17):
            for x in range(1, 15):
                if (x + y) % 3 == 0 or (x - y) % 3 == 0:
                    c.put(x, y + (0 if x % 5 else 1), 0.26 + 0.06 * (y < 8), "wolf")
        for x in range(2, 15, 4):
            c.put(x, 6, 0.6, "ember"), c.put(x + 1, 6, 0.4, "ember")  # cork floats
    elif kind_ == "fish":
        for x in range(2, 15, 3):
            for k in range(6):
                c.put(x, 8 + k, 0.62 - 0.05 * k, "bone" if k < 4 else "stone")
                c.put(x + 1, 8 + k, 0.42 - 0.04 * k, "sand")
    c.outline()
    return c


def fence_ns(seed):
    c = Canvas(8, 22)
    c.line(4, 21, 4, 2, 2, 2, "birch", 0.42)
    c.line(3, 4, 3, 20, 1, 1, "birch", 0.56)
    c.outline()
    return c


for i, k in enumerate(("plain", "net", "fish", "net", "plain")):
    add(f"fence{i}", fence_ew(1540 + i, k))
add("fence-ns0", fence_ns(1546)), add("fence-ns1", fence_ns(1547))


def boat(seed, frame):
    """A fishing boat seen from above: pointed at both ends, clinker planks lit along the gunwale, thwarts,
    a pair of oars shipped, nets heaped in the stern."""
    c = Canvas(36, 16)
    dy = frame * 0.6
    for y in range(16):
        for x in range(36):
            u = (x - 17.5) / 17
            half = 6.2 * (1 - abs(u) ** 1.7)
            v = y - 8 - dy
            if abs(v) < half:
                rim = abs(v) > half - 1.6
                inside = abs(v) < half - 1.6 and abs(u) < 0.86
                if rim:
                    c.put(x, y, 0.62 if v < 0 else 0.4, "birch")
                elif inside:
                    c.put(x, y, 0.3 + 0.08 * ((x // 3) % 2) - 0.08 * (v > 0), "wood")
                else:
                    c.put(x, y, 0.44, "wood")
    for tx in (12, 18, 24):
        for y in range(4, 13):
            if c.mask[y, tx]:
                c.put(tx, y, 0.56, "birch")
    c.line(5, 7 + dy, 29, 6 + dy, 1, 1, "birch", 0.66)
    c.ellipse(29, 8 + dy, 2.4, 2, "wolf", 0.34, 0.3)
    c.outline()
    return c


sprites["boat"] = [boat(1550, (0, 0, 1, 1)[f]).rgba(0.45) for f in range(4)]  # anim sprites need 4 frames
sprites["boat-b"] = [boat(1551, (1, 1, 0, 0)[f]).rgba(0.45) for f in range(4)]


def gull(seed, frame):
    c = Canvas(8, 7)
    head = (4 + (1 if frame == 1 else 0), 2)
    c.ellipse(3.6, 4, 2.8, 1.6, "lime", 0.78, 0.3)
    c.ellipse(4.2, 3.6, 1.6, 0.9, "stone", 0.55, 0.2)  # grey back
    c.put(*head, 0.9, "lime"), c.put(head[0] + 1, head[1], 0.6, "ember")
    c.put(3, 6, 0.4, "ember"), c.put(5, 6, 0.4, "ember")
    c.outline()
    return c


for k in range(2):
    sprites[f"gull{k}"] = [gull(1555 + k, (0, 0, 0, 1)[(f + k) % 4]).rgba(0.45) for f in range(4)]

add("cross", B.wayside_cross(1560))
add("candle", B.candle_stone(1561))
for i in range(3):
    add(f"barrel{i}", B.barrel(1562 + i, 11 + i, 13 + i % 2))
add("sack0", B.sack(1566)), add("sack1", B.sack(1567))
add("wood0", B.woodpile(1568, 18, 3, False)), add("wood1", B.woodpile(1569, 16, 2, False))
add("pots", B.pots_on_stakes(1570)), add("jars", B.jars(1571))
add("bed", B.bed(1572)), add("shelf", B.shelf(1573)), add("stool", B.stool(1574))
add("table", B.table(1575, 26, 14, False)), add("strongbox", B.strongbox(1576))
add("weed0", bush(14, 9, 1577, "grass")), add("weed1", bush(12, 8, 1578, "drowned"))


# Houses: log or stone fronts, thatch or shingle roofs; the beacon tower on the stone house.
def beacon_tower(c, x, base, seed):
    """A squat round stone tower standing out of the roof, battlements, an iron fire basket burning on top."""
    r = np.random.default_rng(seed)
    w0, w1, top_y = 17, 15, 26
    for y in range(top_y, base):
        t_ = (y - top_y) / (base - top_y)
        half = w1 + (w0 - w1) * t_
        for xx_ in range(int(x - half), int(x + half) + 1):
            u = (xx_ - x) / half
            course = (y // 3) % 2
            joint = y % 3 == 2 or (xx_ + course * 3) % 6 == 0
            val = 0.5 - 0.3 * u - 0.1 * joint + r.uniform(-0.03, 0.03) - 0.12 * abs(u) ** 3
            c.put(xx_, y, val, "stone")
    for y in range(base - 30, base - 18):  # a slit window glowing
        c.put(x - 3, y, 0.8, "ember"), c.put(x - 2, y, 0.6, "ember")
    for k in range(-w1, w1 + 1):  # battlements
        if (k + w1) % 4 < 2:
            for y in range(top_y - 4, top_y):
                c.put(x + k, y, 0.56 - 0.26 * (k + w1) / (2 * w1), "stone")
    for y in range(top_y - 9, top_y - 3):  # the iron basket
        for k in range(-5, 6):
            if (k + y) % 2 == 0 or y == top_y - 4:
                c.put(x + k, y, 0.12, "bark")
    flames = [(0, 12, 3.2), (-2, 9, 2.4), (2, 10, 2.2), (0, 15, 1.4)]
    for fx, fh, fw in flames:
        for k in range(fh):
            half = fw * (1 - k / fh)
            for xx_ in range(int(x + fx - half), int(x + fx + half) + 1):
                c.put(xx_, top_y - 8 - k, 0.98 - 0.25 * k / fh - 0.1 * abs(xx_ - x - fx) / max(half, 1), "ember")


for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    seed = sum(map(ord, key))
    fw = (x1 - x0 + 1) * T
    dx, dy = spec["door"]
    door_local = dx * T - x0 * T + 3 if dy == y1 else None
    if spec.get("stone"):
        face, side = B.stone_face(fw, seed, windows=spec["windows"]), 0
    else:
        face, side = B.log_face(fw, seed, door=door_local, door_open=True, windows=spec["windows"], lime=spec.get("lime", False))
        if spec.get("tar"):
            face.light[face.ramp == NAMES.index("wood")] *= 0.62
    add(f"wall-{key}", face)
    roof_bottom = (y1 + 1) * T - face.h + 3
    rw, rh = fw + 8, roof_bottom - (y0 * T - 6)
    top = 64 if spec.get("stone") else 14
    chim = int(rw * spec["chimney"]) if spec.get("chimney") is not None else None
    roof, ri = B.roof(rw, rh, seed, spec["form"], spec["mat"], ridge=spec.get("ridge", 0.4), chimney=chim,
                      moss=spec.get("moss", 0.3), soot=spec.get("soot", 0.0), top=top)
    if spec.get("stone"):  # stone slabs instead of shingles; the tower over the east end
        roof.ramp[roof.mask] = NAMES.index("stone")
        roof.light[roof.mask] *= 0.85
        beacon_tower(roof, rw - 26, top + int(rh * 0.62), seed)
        ri["fire"] = (rw - 26, 10)
    if spec.get("tar"):
        roof.light[roof.mask] *= 0.8
    roof.outline()
    add(f"roof-{key}", roof)
    info[key] = dict(roof_box=(x0 * T - 4, y0 * T - 6 - top, x0 * T - 4 + rw, roof_bottom), ri=ri, side=side, fw=fw, fh=face.h)

# ---- placement ----------------------------------------------------------------------------------
solid_props = L.prop_cells("KiWALRrBbt{-}sGgkejJn$ZOuxyYUm@%")
blocked = pines | building | fence | sea | solid_props
placer = Placer(L, ~(pines | sea), blocked)
items, put = placer.items, placer.put

# pines: every pine cell gets one, jittered; the deep ones dim
for cy in range(GH):
    for cx in range(GW):
        if pines[cy, cx] and (rng.random() < 0.8 or cy in (0, 1)):
            k = int(rng.integers(5))
            put(f"pine{k}" if rng.random() < 0.85 else "pine-big", cx * T + 8 + rng.uniform(-4, 4), (cy + 1) * T - rng.uniform(0, 4))

for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    inf = info[key]
    rx0, ry0, rx1, ry1 = inf["roof_box"]
    put(f"wall-{key}", x0 * T + inf["fw"] / 2, (y1 + 1) * T)
    put(f"roof-{key}", (rx0 + rx1) / 2, ry1, roof=[x0 * T, y0 * T, (x1 + 1) * T, (y1 + 1) * T], z=(y1 + 1) * T - 1)

# the yard fence: rails east-west with nets and fish on some, posts north-south
fk = 0
for cy in range(GH):
    for cx in range(GW):
        if not fence[cy, cx]:
            continue
        ew = (cx > 0 and fence[cy, cx - 1]) or (cx + 1 < GW and fence[cy, cx + 1])
        if ew:
            put(f"fence{fk % 5}", cx * T + 8, (cy + 1) * T - 1)
            fk += 1
        else:
            put(f"fence-ns{cy % 2}", cx * T + 8, (cy + 1) * T)

INDOOR = {"B": "bed", "b": "shelf", "t": "table", "h": "stool", "Z": "strongbox", "j": "jars", "n": "pots"}
for cy, row_ in enumerate(props[:GH]):
    for cx, ch in enumerate(row_):
        x, y = cx * T + 8, cy * T + 14
        v = (cx * 7 + cy * 3) % 3
        if ch == "y":
            put(f"pine{(cx + cy) % 5}", x, cy * T + 15)
        elif ch == "x":
            put("snag-pale" if cy >= 16 else "snag", x, cy * T + 15)
        elif ch == "@":
            put("erratic", x, cy * T + 15)
        elif ch == "K":
            put("cross", x, cy * T + 15)
        elif ch == "i":
            put("candle", x, y)
        elif ch == "O":
            put(f"barrel{v}", x, y)
        elif ch == "u":
            put(f"sack{cx % 2}", x, y)
        elif ch == "L":
            put(f"wood{v % 2}", x, y)
        elif ch == '"':
            put(f"marram{v}", x + rng.uniform(-2, 2), y)
        elif ch == "v":
            put(f"kale{v % 2}" if cy >= 12 else f"weed{v % 2}", x, y)
        elif ch in INDOOR:
            put(INDOOR[ch], x, y)
# marram clumps scattered over the dunes (walkable, low)
for _ in range(70):
    cx, cy = int(rng.integers(0, GW)), int(rng.integers(10, 17))
    if L.grid[cy][cx] == "." and not building[cy, cx] and props[cy][cx] == " " and dune[cy * T + 8, cx * T + 8]:
        put(f"marram{int(rng.integers(3))}", cx * T + rng.uniform(3, 13), cy * T + rng.uniform(8, 15))
# rocks round the tower's foot and the spit, in the water
for rx, ry, k in ((38.4, 23.9, 0), (42.6, 23.8, 1), (36.5, 26.2, 2), (44.4, 27.4, 0), (36.4, 29.6, 1), (44.5, 29.7, 2), (38.0, 22.9, 0)):
    put(f"rock{k}", rx * T, ry * T)
# boats moored by the pier, and one drawn up at the water's edge
put("boat", 20.2 * T, 23.9 * T)
put("boat-b", 24.6 * T, 25.2 * T)
put("boat", 31.5 * T, 22.9 * T)
# gulls on the beach and one on a pier post
for name, gx, gy in (("gull0", 12.6, 18.4), ("gull1", 13.4, 18.9), ("gull0", 27.3, 17.4), ("gull1", 34.2, 20.4), ("gull0", 21.6, 22.2)):
    put(name, gx * T, gy * T)

for it in items:  # on the open sea nothing is in a thicket's gloom
    if it["s"].startswith(("boat", "rock")):
        it.pop("d", None)

# ---- shadows
cast = np.zeros((H, W))
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    m = np.zeros((H, W))
    m[y0 * T + 4:(y1 + 1) * T + 6, x0 * T + 6:(x1 + 1) * T + 9] = 1
    cast = np.maximum(cast, ndi.gaussian_filter(m, 2.2) * 0.8)
cast[up(building).astype(bool)] = 0
darken(L, ground, cast)
bake_shadows(L, ground, items, sprites, light_only=("gull", "marram", "kale", "weed", "candle"),
             skip=("roof-", "wall", "pine", "boat", "rock"))

smoke, windows = [], []
for key, inf in info.items():
    if "chimney" in inf["ri"]:
        cx_s, cy_s = inf["ri"]["chimney"]
        smoke.append([inf["roof_box"][0] + cx_s, inf["roof_box"][1] + cy_s])
# the smokehouse breathes out of its gable ends too
sx = info["wedzarnia"]["roof_box"]
smoke += [[sx[0] + 10, sx[1] + 30], [sx[2] - 10, sx[1] + 30]]
for key, spec in HOUSES.items():
    if spec.get("stone"):
        continue
    x0, y0, x1, y1 = spec["box"]
    fh = info[key]["fh"]
    for wx, lit in spec["windows"]:
        if lit:
            windows.append([x0 * T + wx + 3 + 3, (y1 + 1) * T - fh + fh // 2 - 4 + 3])
fire = info["latarnia"]["ri"]["fire"]
fire_px = (info["latarnia"]["roof_box"][0] + fire[0], info["latarnia"]["roof_box"][1] + fire[1])
write_pack("wybrzeze", L, ground, sprites, items, water=water_frames, water_count=FRAMES, bridge=bridge_pack,
           extra={"smoke": smoke, "windows": windows,
                  "anim": {"gull0": 900, "gull1": 1100, "boat": 1300, "boat-b": 1500}, "blink": {"window": 1, "on": 50, "off": 14}})
print("window lights (tiles):", [[round(x / T - 0.5, 2), round(y / T - 0.5, 2)] for x, y in windows])
print("beacon fire (tiles):", [round(fire_px[0] / T - 0.5, 2), round(fire_px[1] / T - 0.5, 2)])
if "--preview" in sys.argv:
    preview(L, ground, sprites, items, "/private/tmp/claude-501/s/496264975625/scratchpad/art/wyb-preview.png",
            water=water_frames, overlays=[bridge_pack])
