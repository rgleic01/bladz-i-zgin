"""Mewin, the walled Hanseatic port (scripts/maps/layouts.py PORT), painted: a brick town wall with battlements and
towers, the kantor (counting house) and the burghers' row under tall stepped brick gables, the plastered customs
house, the harbour master's brick house with its lookout, the half-timbered tavern, a brick granary with stepped
gables and a half-timbered one with hoist hatches. Cobbled streets with a gutter down the middle, the square with its
well, notice board and cross. South of the houses the timber quay, three piers, the harbour's dark water with two
cogs moored and small boats, and a treadwheel crane standing on piles.

Output (public/assets/looks/port/): ground.png, water.png, bridge.png (the piers), atlas.png/.json, scene.json.
Roofs fade while the hero is near or inside. Run: python3 scripts/art/build_port.py [--preview]
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "maps")]
from layouts import PORT  # noqa: E402
import buildings as B  # noqa: E402
from mapkit import (T, Layout, Placer, Sprites, bake_shadows, darken, dot as _dot, preview, write_pack)  # noqa: E402
from pix import NAMES, Canvas, fbm  # noqa: E402
from town import brick_face, bricks, gate_tower, plaster_face, town_well, wall_ew, wall_ns  # noqa: E402

rng = np.random.default_rng(1450)
L = Layout(PORT)
GH, GW, H, W, grid, props, yy, xx = L.GH, L.GW, L.H, L.W, L.grid, L.props, L.yy, L.xx
cells, up = L.cells, L.up
DITHER = L.DITHER
FRAMES = 6

# Buildings: tile box (x0, y0, x1, y1) inclusive; the front wall is row y1. face: brick, plaster or timber (half-
# timbered); gables: stepped brick gables towards the street over a front roof. lit: windows lit (x in the face).
HOUSES = {
    "kantor": dict(box=(3, 2, 12, 8), door=(7, 8), face="brick", windows=[12, 30, 100, 118, 140], lit=[30, 118], gables=2, mat="tile"),
    "celnicy": dict(box=(15, 2, 21, 7), door=(18, 7), face="plaster", windows=[12, 84], lit=[84], form="hip", mat="tile", ridge=0.4, chimney=0.7),
    "kapitanat": dict(box=(24, 2, 31, 7), door=(27, 7), face="brick", windows=[14, 32, 90, 108], lit=[14, 108], form="ew", mat="tile", ridge=0.42, lookout=True),
    "karczma": dict(box=(34, 2, 44, 8), door=(39, 8), face="timber", windows=[14, 40, 100, 128, 150], lit=[14, 40, 100, 150], form="hip", mat="tile", ridge=0.36, chimney=0.3, sign=True),
    "spichrz1": dict(box=(3, 13, 11, 19), door=(7, 13), face="brick", windows=[18, 50, 90, 120], lit=[], gables=2, mat="tile", granary=True),
    "spichrz2": dict(box=(14, 14, 20, 19), door=(17, 14), face="timber", windows=[16, 50, 86], lit=[], gables=1, mat="tile", granary=True),
    "domy": dict(box=(34, 13, 44, 19), door=(39, 13), face="mixed", windows=[12, 44, 70, 104, 130, 160], lit=[44, 130, 160], gables=3, mat="tile"),
}
building = np.zeros((GH, GW), bool)
for spec in HOUSES.values():
    x0, y0, x1, y1 = spec["box"]
    building[y0:y1 + 1, x0:x1 + 1] = True

floor = cells("_") & building
walls = building & ~floor
town_wall = cells("B") & ~building
quay = cells("_") & ~building
sea = cells("~") | cells("|")
piers = cells("|")
street = cells("=") & ~building
doors = cells("D")
square = np.zeros((GH, GW), bool)
square[9:22, 21:34] = True
square &= street

big, mid, small = fbm(H, W, 90, rng), fbm(H, W, 22, rng), fbm(H, W, 5, rng, 2)

# ---- streets: irregular cobbles (Voronoi), worn paler where people walk, a gutter down the middle of the lanes
kind = np.full((H, W), NAMES.index("stone"))
light = np.full((H, W), 0.4)
st = up(street).astype(bool)
seeds = np.zeros((H, W), bool)
gy, gx = np.mgrid[0:H:5, 0:W:6]
jy = np.clip(gy + rng.integers(0, 4, gy.shape), 0, H - 1)
jx = np.clip(gx + rng.integers(0, 5, gx.shape) + (gy // 5 % 2) * 3, 0, W - 1)
seeds[jy, jx] = True
dist, (iy_, ix_) = ndi.distance_transform_edt(~seeds, return_indices=True)
label = iy_ * W + ix_
hsh = np.abs(np.sin(label * 12.9898) * 43758.5453) % 1
edge = np.zeros((H, W), bool)
edge[:, 1:] |= label[:, 1:] != label[:, :-1]
edge[1:, :] |= label[1:, :] != label[:-1, :]
round_ = np.clip(dist / 3.2, 0, 1)
lit_side = ((xx - ix_) + (yy - iy_)) < 0
kind[st] = NAMES.index("stone")
kind[st & (hsh > 0.55)] = NAMES.index("sand")
kind[st & (hsh > 0.97)] = NAMES.index("rust")  # a brick or two among the cobbles
busy = np.clip(ndi.gaussian_filter(up(doors | square).astype(float), 22) * 2.2, 0, 1)
light[st] = (0.5 + (hsh - 0.5) * 0.1 - 0.06 * round_ + 0.06 * lit_side + (big - 0.5) * 0.12 + (mid - 0.5) * 0.08 + 0.05 * busy)[st]
joint = st & edge
kind[joint] = NAMES.index("earth")
light[joint] = (0.32 + (small - 0.5) * 0.08)[joint]
# the square: big dressed flags in a ring round the well, cobbles beyond
wx_, wy_ = 27.5 * T, 13.5 * T
rr = np.hypot(xx - wx_, (yy - wy_) * 1.15)
ring = st & (rr < 3.4 * T)
ang = np.arctan2(yy - wy_, xx - wx_)
ring_joint = (np.abs((rr % 10) - 0) < 1) | (np.abs(((ang + math.pi) * rr / 10) % 2.2) < 0.18)
kind[ring] = NAMES.index("sand")
light[ring] = (0.5 + (small - 0.5) * 0.08 + (mid - 0.5) * 0.06 - 0.16 * ring_joint - 0.06 * (rr > 3.1 * T))[ring]
# gutters: a shallow channel of flat stones down the middle of the lanes, darker and wet
gut = np.zeros((H, W), bool)
for cy in (9.5, 20.5):  # east-west streets: between rows 9-10 and 20-21
    gut |= (np.abs(yy - (cy + 0.5) * T) < 2.2) & st & ~ring
for cx in (13.5, 22.5, 32.5, 45.5):  # north-south lanes
    gut |= (np.abs(xx - (cx + 0.5) * T) < 2) & st & (yy > 2 * T) & (yy < 9 * T) & ~ring
kind[gut] = NAMES.index("stone")
light[gut] = (0.26 + (small - 0.5) * 0.08 + 0.12 * ((yy + xx // 5) % 5 == 0))[gut]
# ---- the quay: heavy planks east-west, nailed to beams; a stone kerb at the water's edge
qp = up(quay).astype(bool)
plank = (yy % 5 == 4)
butt = ((xx + (yy // 5) * 17) % 41 == 0)
pl_h = np.abs(np.sin((yy // 5) * 3.1 + ((xx + (yy // 5) * 17) // 41) * 1.7))
kind[qp] = NAMES.index("wood")
light[qp] = (0.42 + (pl_h - 0.5) * 0.12 + (small - 0.5) * 0.1 - 0.2 * (plank | butt) + (mid - 0.5) * 0.06)[qp]
kerb = qp & (yy >= 24 * T - 3)
kind[kerb] = NAMES.index("stone")
light[kerb] = (0.5 - 0.22 * (yy == 24 * T - 1) - 0.14 * ((xx // 9) % 2) * (yy < 24 * T - 1))[kerb]
# floors inside: boards; walls: brick tops; the town wall's walk
fl = up(floor).astype(bool)
board = (yy // 4) % 2
seam = (yy % 4 == 3) | (((xx + (yy // 4) * 7) % 23) == 0)
kind[fl] = NAMES.index("wood")
light[fl] = (0.42 + 0.05 * board - 0.2 * seam + (small - 0.5) * 0.1)[fl]
wl = up(walls).astype(bool)
kind[wl] = NAMES.index("rust")
light[wl] = (0.3 + (small - 0.5) * 0.14)[wl]
tw = up(town_wall).astype(bool)
kind[tw] = NAMES.index("stone")
light[tw] = (0.3 + (small - 0.5) * 0.2)[tw]
# damp and grime along the walls of the houses and the town wall
near = ndi.distance_transform_edt(~up(building | town_wall).astype(bool))
light[st] -= (0.1 * np.exp(-near / 6))[st]

art = Canvas(W, H)
art.light, art.ramp, art.mask = np.clip(light, 0.02, 0.95), kind, np.ones((H, W), bool)


def dot(x, y, value, name):
    _dot(art, x, y, value, name)


# Interiors: the inside of the north wall, brick; a doorway in it where there is one.
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    for y in range(y0 * T, y0 * T + T):
        for x in range((x0 + 1) * T, x1 * T):
            uu = (y - y0 * T) % 4
            j = uu == 3 or (x + (y // 4) * 4) % 8 == 0
            dot(x, y, 0.3 - 0.05 * uu + (small[y, x] - 0.5) * 0.1 - 0.12 * j, "rust")
    for y in range((y0 + 1) * T, (y0 + 1) * T + 5):
        for x in range((x0 + 1) * T, x1 * T):
            art.light[y, x] *= 0.62 + 0.08 * (y - (y0 + 1) * T)
    dx, dy = spec["door"]
    if dy == y0:
        for y in range(y0 * T + 1, y0 * T + T):
            for x in range(dx * T + 3, dx * T + 13):
                dot(x, y, 0.42 + 0.06 * (y - y0 * T) / T, "stone")
    else:
        for y in range(dy * T, dy * T + T):
            for x in range(dx * T + 3, dx * T + 13):
                dot(x, y, 0.3 + 0.25 * (y - dy * T) / T, "wood" if (x - dx * T) % 4 else "ember" if y < dy * T + 6 else "wood")
        for x in range(dx * T + 2, dx * T + 14):
            dot(x, dy * T + T - 2, 0.55, "stone"), dot(x, dy * T + T - 1, 0.3, "stone")
# litter: straw and fish scales by the quay, puddles in the gutters
for _ in range(900):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 8))
    if (st[y, x] or qp[y, x]) and rng.random() < (0.5 if y > 19 * T else 0.15):
        r = rng.random()
        if r < 0.6:
            art.line(x, y, x + rng.integers(2, 5), y + rng.integers(-1, 2), 1, 1, "thatch", rng.uniform(0.45, 0.7))
        elif r < 0.85:
            dot(x, y, 0.9, "lime")
        else:
            dot(x, y, 0.3, "drowned"), dot(x + 1, y, 0.24, "drowned")
for _ in range(26):
    ys, xs = np.nonzero(gut)
    j = int(rng.integers(len(ys)))
    py, px = ys[j], xs[j]
    rx, ry = rng.uniform(3, 7), rng.uniform(1.4, 2.4)
    for y in range(int(py - ry - 1), int(py + ry + 2)):
        for x in range(int(px - rx - 1), int(px + rx + 2)):
            if 0 <= y < H and 0 <= x < W and st[y, x] and ((x - px) / rx) ** 2 + ((y - py) / ry) ** 2 + (small[y, x] - 0.5) * 0.6 < 1:
                dot(x, y, 0.5 if y < py - ry * 0.3 else 0.2, "water")
# the quay: coiled ropes, iron rings and bollards painted flat (nobody trips on them), tar stains
for bx_ in (5.2, 11.6, 17.4, 23.6, 29.8, 36.2, 42.4):
    cx_, cy_ = bx_ * T, 23.55 * T
    for a in np.linspace(0, 2 * math.pi, 40):
        for r_ in (2.2, 3.6, 5.0):
            dot(cx_ + 9 + math.cos(a) * r_, cy_ + math.sin(a) * r_ * 0.6, 0.5 - 0.06 * r_ / 5, "thatch")
    for y in range(int(cy_ - 3), int(cy_ + 3)):  # a bollard's iron top
        for x in range(int(cx_ - 3), int(cx_ + 3)):
            if (x - cx_) ** 2 + ((y - cy_) * 1.3) ** 2 < 9:
                dot(x, y, 0.5 if y < cy_ else 0.2, "stone")
for _ in range(40):
    y, x = int(rng.uniform(22 * T, 24 * T - 4)), int(rng.uniform(T, W - T))
    rx = rng.uniform(2, 6)
    for k in range(int(rx * 3)):
        dot(x + rng.normal(0, rx / 2), y + rng.normal(0, 1), 0.08, "bark")
ground = art.rgba(0.42)

# ---- the harbour: dark, sheltered water; slow ripples, glints, the quay's reflection
sea_px = up(sea).astype(bool)
land_dist = ndi.distance_transform_edt(np.pad(sea_px, ((T, T), (T, T)), mode="edge"))[T:-T, T:-T]
water_frames = Image.new("RGBA", (W * 2, H * math.ceil(FRAMES / 2)))
rip = fbm(H, W, 7, rng, 2, tile=False)
for f in range(FRAMES):
    a = 2 * math.pi * f / FRAMES
    band = np.sin(yy / 2.6 + xx / 23 - a * 2 + (rip - 0.5) * 5)
    v = 0.22 + (rip - 0.5) * 0.1 + 0.06 * (band > 0.75) - 0.04 * (band < -0.8)
    v += 0.1 * np.exp(-land_dist / 5)  # the quay's lit kerb reflected
    glint = (band > 0.93) & (rip > 0.55) & ((xx + f) % 3 == 0)
    v[glint] += 0.22
    lap = sea_px & (land_dist < 2.4 + 0.8 * np.sin(a + xx / 11))
    c = Canvas(W, H)
    c.region(sea_px & ~lap, np.clip(v, 0.03, 0.9), "water")
    c.region(lap, np.full((H, W), 0.5), "stone")
    img = c.rgba(0.5)
    img[..., 3] = np.where(sea_px, 255, 0)
    water_frames.paste(Image.fromarray(img), ((f % 2) * W, (f // 2) * H))


# ---- the piers: planks along their length on posts
def piers_overlay(mask):
    c = Canvas(W, H)
    lab, n = ndi.label(mask)
    for k in range(1, n + 1):
        by, bx = np.nonzero(lab == k)
        x0, x1, y0, y1 = bx.min() * T + 1, (bx.max() + 1) * T - 1, by.min() * T - 2, (by.max() + 1) * T + 2
        for y in range(y0, y1):
            n_ = (y - y0) // 4
            for x in range(x0, x1):
                v = 0.46 + 0.1 * math.sin(n_ * 2.1 + k) + (small[y % H, x % W] - 0.5) * 0.3
                c.put(x, y, 0.12 if (y - y0) % 4 == 3 else v, "wood")
        for y in range(y0 + 8, y1 + 2, 16):
            for x in (x0 - 2, x1 + 1):
                for d in range(-6, 4):
                    c.put(x, y + d, 0.5 if d < -2 else 0.22, "wood")
                    c.put(x + 1, y + d, 0.3 if d < -2 else 0.1, "wood")
    img = c.rgba(0.4)
    ys, xs = np.nonzero(img[..., 3])
    oy0, oy1, ox0, ox1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return img[oy0:oy1, ox0:ox1], (int(ox0), int(oy0))


bridge_pack = piers_overlay(piers)

# ---- sprites ------------------------------------------------------------------------------------
sprites = Sprites()
add = sprites.add
info = {}


def timber_face(w, seed, windows=(), door=None, h=30, granary=False):
    """A half-timbered front (mur pruski): dark oak posts, rails and braces, panels of lime plaster or brick;
    small leaded windows; on a granary, shuttered hatches instead."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    for y in range(3, h - 4):
        for x in range(w):
            c.put(x, y, 0.62 - 0.12 * x / w + r.uniform(-0.03, 0.03), "lime")
    if granary:  # brick-filled panels
        bricks(c, 0, 3, w, h - 4, r, 0.42, 0.12)
    for x in range(w):
        for y in range(h - 4, h):
            c.put(x, y, 0.42 - 0.1 * (y - h + 4) + r.uniform(-0.08, 0.08), "stone")
        for y in (3, 4, 15, 16, h - 5):
            c.put(x, y, 0.3 if y in (3, 15) else 0.16, "wood")
    posts = list(range(0, w, 14))
    for i, px in enumerate(posts):
        for y in range(3, h - 4):
            c.put(px, y, 0.32, "wood"), c.put(px + 1, y, 0.18, "wood")
        if i % 2 == 0 and px + 14 < w:  # a brace in the lower panel
            for k in range(12):
                c.put(px + 1 + k, h - 6 - k * 0.8, 0.28, "wood")
    for x in range(w):  # a lime band under the eave
        for y in range(3):
            c.put(x, y, (0.5, 0.42, 0.26)[y], "lime")
    for wx in windows:
        if granary:  # a shuttered hatch
            for y in range(6, 14):
                for x in range(wx, wx + 7):
                    c.put(x, y, 0.36 - 0.1 * ((x - wx) % 3 == 2), "wood")
        else:
            for y in range(6, 14):
                for x in range(wx, wx + 6):
                    edge_ = x in (wx, wx + 5) or y in (6, 13)
                    c.put(x, y, 0.5 if edge_ else 0.12 + 0.1 * (y < 9) - 0.06 * ((x + y) % 3 == 0), "wood" if edge_ else "water")
    if door is not None:
        B.doorway(c, door, h, True, r)
    c.outline()
    return c


def stepped_gable(c, cx, base, gw, gh, seed, plaster=False):
    """A tall stepped gable (Hanseatic brick Gothic): steps up both edges, each capped with lit stone, blind
    lancet panels and two small windows in it."""
    r = np.random.default_rng(seed)
    steps = 5
    for y in range(base - gh, base + 1):
        k = int((base - y) / gh * steps)  # which step we are on
        half = gw / 2 * (1 - k / steps)
        if k >= steps:
            half = gw / 2 / steps * 0.6
        for x in range(int(cx - half), int(cx + half) + 1):
            course = (y // 3) % 2
            j = y % 3 == 2 or (x + course * 4) % 8 == 0
            shade_ = 0.16 * (x - cx + half) / (2 * half + 1)
            if plaster:
                c.put(x, y, 0.62 - shade_ - 0.04 * j + r.uniform(-0.02, 0.02), "lime")
            else:
                h_ = abs(math.sin(((x + course * 4) // 8) * 12.9898 + (y // 3) * 78.233) * 43758.5453) % 1
                c.put(x, y, (0.36 if j else 0.6 + (h_ - 0.5) * 0.14 - 0.16 * (h_ > 0.94)) - shade_, "rust")
    for k in range(steps + 1):  # the stone coping on each step
        yk = int(base - gh * k / steps)
        half = gw / 2 * (1 - k / steps) if k < steps else gw / 2 / steps * 0.6
        for side in (-1, 1):
            x_edge = cx + side * half
            for x in range(int(min(x_edge, x_edge - side * 4)), int(max(x_edge, x_edge - side * 4)) + 1):
                c.put(x, yk, 0.7 if side < 0 else 0.42, "stone")
    for k in range(3):  # blind lancets: recessed pointed panels with whitewashed backs
        bx = int(cx - gw * 0.24 + k * gw * 0.24) - 2
        y_top = base - int(gh * (0.62 if k == 1 else 0.48))
        for y in range(y_top, base - 3):
            for x in range(bx, bx + 4):
                if y < y_top + 2 and x in (bx, bx + 3):
                    continue
                c.put(x, y, (0.2 if x == bx else 0.5 - 0.06 * (x - bx)) if not plaster else 0.42, "rust" if (x == bx or plaster) else "lime")
    for wx_ in (cx - 5, cx + 3):  # two small windows
        for y in range(base - int(gh * 0.35), base - int(gh * 0.35) + 5):
            c.put(wx_, y, 0.12, "water"), c.put(wx_ + 1, y, 0.16, "water")


def lit_panes(face, xs, y0=6, y1=22):
    """Turns the panes of the windows at these x into warm lit glass."""
    for wx in xs:
        for y in range(y0, min(y1, face.h)):
            for x in range(wx, wx + 6):
                if 0 <= x < face.w and face.mask[y, x] and face.ramp[y, x] == NAMES.index("water"):
                    face.ramp[y, x] = NAMES.index("ember")
                    face.light[y, x] = 0.62 + 0.12 * (y < y0 + 5)


for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    seed = sum(map(ord, key)) + 7
    fw = (x1 - x0 + 1) * T
    dx, dy = spec["door"]
    door_local = dx * T - x0 * T + 3 if dy == y1 else None
    kind_ = spec["face"]
    if kind_ == "plaster":
        face = plaster_face(fw, seed, windows=spec["windows"], door=door_local)
    elif kind_ == "timber":
        face = timber_face(fw, seed, windows=spec["windows"], door=door_local, granary=spec.get("granary", False))
    elif kind_ == "mixed":  # the burghers' row: brick, plaster, brick
        face = brick_face(fw, seed, windows=spec["windows"], door=door_local)
        mid_ = plaster_face(fw // 3, seed + 1, windows=[12])
        for f_ in ("light", "ramp", "mask"):
            getattr(face, f_)[:, fw // 3:fw // 3 + mid_.w] = getattr(mid_, f_)
    else:
        face = brick_face(fw, seed, windows=spec["windows"], door=door_local)
    if spec.get("granary"):  # a hoist beam over the middle, a rope hanging from it
        for y in range(0, 12):
            face.put(fw // 2, y, 0.5 - 0.02 * y, "thatch")
    lit_panes(face, spec["lit"])
    add(f"wall-{key}", face)
    roof_bottom = (y1 + 1) * T - face.h + 3
    rw, rh = fw + 8, roof_bottom - (y0 * T - 6)
    n = spec.get("gables", 0)
    top = 30 if n else 30 if spec.get("lookout") else 14
    if n:  # a row of tall stepped gables, each on its own front roof
        roof = Canvas(rw, rh + top)
        ri = {}
        for k in range(n):
            gw = rw // n + (rw % n if k == n - 1 else 0)
            part, pi = B.roof(gw, rh, seed + k * 17, "front", "tile", ridge=0.4, moss=0.15, top=top)
            ox = k * (rw // n)
            for f_ in ("light", "ramp", "mask"):
                getattr(roof, f_)[:, ox:ox + gw][part.mask] = getattr(part, f_)[part.mask]
            roof.mask[:, ox:ox + gw] |= part.mask
        roof.light[roof.mask] *= 0.7  # the roofs behind sit back in shadow; the gables stand in front, lit
        gable_mask = np.zeros_like(roof.mask)
        for k in range(n):
            gw = rw // n + (rw % n if k == n - 1 else 0)
            ox = k * (rw // n)
            before = roof.mask.copy()
            roof.mask[:] = False
            stepped_gable(roof, ox + gw / 2 - 0.5, rh + top - 1, gw - 6, int(rh * 0.62) + 14, seed + k,
                          plaster=(kind_ == "mixed" and k == 1))
            gable_mask |= roof.mask
            roof.mask |= before
        rim = ndi.binary_dilation(gable_mask) & ~gable_mask & roof.mask  # a dark line round each gable's steps
        roof.light[rim] = 0.06
        roof.ramp[rim] = NAMES.index("bark")
    else:
        chim = int(rw * spec["chimney"]) if spec.get("chimney") is not None else None
        roof, ri = B.roof(rw, rh, seed, spec["form"], spec["mat"], ridge=spec.get("ridge", 0.4), chimney=chim, moss=0.15, top=top)
    if spec.get("lookout"):  # a little square lookout on the ridge, a lantern in it
        lx, ly = rw // 2 + 18, int(rh * spec["ridge"]) + top
        bricks(roof, lx - 7, ly - 16, lx + 7, ly + 1, np.random.default_rng(seed), 0.5, 0.22)
        for y in range(ly - 13, ly - 6):
            for x in range(lx - 3, lx + 3):
                roof.put(x, y, 0.72 + 0.1 * (y < ly - 10), "ember")
        for y in range(ly - 26, ly - 16):
            half = (y - ly + 27) * 0.8
            for x in range(int(lx - half), int(lx + half) + 1):
                roof.put(x, y, 0.58 - 0.4 * (x - lx + half) / (2 * half + 1), "rust")
        ri["lantern"] = (lx, ly - 10)
    roof.outline()
    add(f"roof-{key}", roof)
    info[key] = dict(roof_box=(x0 * T - 4, y0 * T - 6 - top, x0 * T - 4 + rw, roof_bottom), ri=ri, fw=fw, fh=face.h)

for i in range(5):
    add(f"wall{i}", wall_ew(1700 + i))
    add(f"wall-ns-w{i}", wall_ns(1720 + i, -1))
    add(f"wall-ns-e{i}", wall_ns(1730 + i, 1))
add("tower-gate0", gate_tower(1740, 40, 22))
add("tower-gate1", gate_tower(1741, 40, 22))
add("tower-corner0", gate_tower(1742, 50, 30))
add("tower-quay", gate_tower(1743, 44, 28))
add("well", town_well(1760))
add("cross", B.wayside_cross(1790))
add("board", B.notice_board(1791))
for i in range(3):
    add(f"barrel{i}", B.barrel(1810 + i, 11 + i, 13 + i))
add("sack0", B.sack(1814)), add("sack1", B.sack(1815))
add("jars", B.jars(1819)), add("jars-pale", B.jars(1820, True))
add("bed", B.bed(1822)), add("chest", B.chest(1823)), add("strongbox", B.strongbox(1824))
add("table", B.table(1825, 26, 14, False)), add("long-table", B.table(1826, 46, 14, True)), add("shelf", B.shelf(1827)), add("stool", B.stool(1828))
add("rack", B.tool_rack(1829))
add("sign", B.tavern_sign(1830))


def crate(seed):
    r = np.random.default_rng(seed)
    c = Canvas(14, 14)
    for y in range(3, 14):
        for x in range(1, 13):
            c.put(x, y, (0.5 if y < 6 else 0.4) - 0.14 * x / 14 - 0.12 * (x in (1, 12) or y in (6, 13)) + r.uniform(-0.03, 0.03), "wood")
    for k in range(10):
        c.put(2 + k, 7 + k * 0.6, 0.3, "wood")
    c.outline()
    return c


add("crate0", crate(1831)), add("crate1", crate(1832))


def cog(seed, frame, w=96, h=72):
    """A Hanseatic cog moored stern-on: a deep round hull of overlapping planks, castles fore and aft, one mast
    with its sail furled on the yard, rigging, a lantern at the stern. Seen from the quay, a little above."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    bob = frame * 0.6
    hy0, hy1 = h - 30, h - 2  # the hull
    for y in range(int(hy0), h):
        for x in range(4, w - 4):
            u = (x - w / 2) / (w / 2 - 4)
            top = hy0 + 6 * u * u - (8 if abs(u) > 0.62 else 0) + bob  # castles raise the ends
            bottom = hy1 - 10 * u ** 4 + bob
            if top <= y <= bottom:
                strake = int((y - top) / 3)
                v = 0.46 - 0.1 * (strake % 2) - 0.2 * (y - top) / (bottom - top + 1) - 0.12 * max(0, u) + r.uniform(-0.02, 0.02)
                c.put(x, y, v, "wood")
                if y - top < 1.2:
                    c.put(x, y, 0.62, "birch")  # the gunwale's lit edge
    for x in range(10, w - 10):  # the deck seen inside the bulwark
        u = (x - w / 2) / (w / 2 - 4)
        if abs(u) < 0.6:
            for y in range(int(hy0 - 4 + bob), int(hy0 + 1 + bob)):
                c.put(x, y, 0.36 - 0.1 * ((x // 4) % 2), "wood")
    mx = w / 2 + 2
    c.line(mx, hy0 + bob, mx, 4, 2.4, 2, "wood", 0.44)  # the mast
    c.line(mx - 30, 18, mx + 30, 18, 1.6, 1.6, "wood", 0.48)  # the yard, the sail furled along it
    for x in range(int(mx - 28), int(mx + 28)):
        for y in range(15, 21):
            if abs(y - 18) < 2.6 - abs(x - mx) / 40:
                c.put(x, y, 0.7 - 0.1 * (y > 18) + r.uniform(-0.04, 0.04), "bone")
    for k, (ax, ay) in enumerate(((10, hy0 - 6), (w - 10, hy0 - 6), (14, hy0 - 2), (w - 14, hy0 - 2))):  # shrouds and stays
        c.line(ax, ay + bob, mx, 6 + k * 3, 1, 1, "bark", 0.3)
    c.line(mx, 4, mx + 6, 1, 1, 1, "cloak", 0.56)  # a pennant
    c.line(mx + 6, 1, mx + 12, 3, 1, 1, "cloak", 0.5)
    c.ellipse(w - 9, hy0 - 12 + bob, 1.6, 2, "ember", 0.95, 0.2)  # the stern lantern
    c.outline()
    return c


sprites["cog"] = [cog(1840, (0, 0, 1, 1)[f]).rgba(0.45) for f in range(4)]  # anim sprites need 4 frames
sprites["cog-b"] = [cog(1841, (1, 1, 0, 0)[f], 84, 66).rgba(0.45) for f in range(4)]


def skiff(seed, frame):
    c = Canvas(30, 14)
    for y in range(14):
        for x in range(30):
            u = (x - 14.5) / 14
            half = 5.4 * (1 - abs(u) ** 1.7)
            v = y - 7 - frame * 0.6
            if abs(v) < half:
                rim = abs(v) > half - 1.4
                c.put(x, y, (0.6 if v < 0 else 0.36) if rim else 0.3 + 0.06 * ((x // 3) % 2), "birch" if rim else "wood")
    for tx in (10, 19):
        for y in range(4, 11):
            if c.mask[y, tx]:
                c.put(tx, y, 0.54, "birch")
    c.outline()
    return c


sprites["skiff"] = [skiff(1845, (0, 1, 1, 0)[f]).rgba(0.45) for f in range(4)]


def crane(seed):
    """A timber treadwheel crane on piles: a square tower of beams, the great wheel in it, a jib leaning out over
    the quay with a hook and a bale hanging."""
    c = Canvas(40, 74)
    for px in (8, 30):
        c.line(px, 73, px, 18, 2.4, 2.2, "wood", 0.42)
    for y in (30, 50, 70):
        c.line(7, y, 31, y, 1.6, 1.6, "wood", 0.4)
    c.line(8, 70, 30, 30, 1.2, 1.2, "wood", 0.32)
    c.line(30, 70, 8, 30, 1.2, 1.2, "wood", 0.3)
    for a in np.linspace(0, 2 * math.pi, 90):  # the treadwheel
        c.put(19 + math.cos(a) * 9, 46 + math.sin(a) * 9, 0.5, "wood")
        c.put(19 + math.cos(a) * 8, 46 + math.sin(a) * 8, 0.3, "wood")
    for k in range(8):
        a = k * math.pi / 4
        c.line(19, 46, 19 + math.cos(a) * 8, 46 + math.sin(a) * 8, 1, 1, "wood", 0.34)
    for y in range(8, 19):  # its little roof
        half = (y - 6) * 1.6
        for x in range(int(19 - half), int(19 + half) + 1):
            c.put(x, y, 0.56 - 0.36 * (x - 19 + half) / (2 * half + 1) - 0.1 * (y % 3 == 0), "wood")
    c.line(19, 16, 4, 2, 2, 1.4, "wood", 0.5)  # the jib
    c.line(4, 2, 4, 26, 1, 1, "thatch", 0.5)  # the rope
    c.ellipse(4, 29, 3.2, 2.6, "sack" if "sack" in NAMES else "thatch", 0.5, 0.4)
    c.outline()
    return c


add("crane", crane(1850))


def gull(seed, frame):
    c = Canvas(8, 7)
    head = (4 + (1 if frame == 1 else 0), 2)
    c.ellipse(3.6, 4, 2.8, 1.6, "lime", 0.78, 0.3)
    c.ellipse(4.2, 3.6, 1.6, 0.9, "stone", 0.55, 0.2)
    c.put(*head, 0.9, "lime"), c.put(head[0] + 1, head[1], 0.6, "ember")
    c.outline()
    return c


for k in range(2):
    sprites[f"gull{k}"] = [gull(1855 + k, (0, 0, 0, 1)[(f + k) % 4]).rgba(0.45) for f in range(4)]
sprites["cat"] = [B.cat(1858, f).rgba(0.4) for f in (0, 0, 1, 0)]

# ---- placement ----------------------------------------------------------------------------------
solid_props = L.prop_cells("KiWALRrBbt{-}sGgkejJn$ZOuxyYUm@%")
blocked = building | town_wall | sea | solid_props
placer = Placer(L, ~(town_wall | sea), blocked)
items, put = placer.items, placer.put

for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    inf = info[key]
    rx0, ry0, rx1, ry1 = inf["roof_box"]
    put(f"wall-{key}", x0 * T + inf["fw"] / 2, (y1 + 1) * T)
    put(f"roof-{key}", (rx0 + rx1) / 2, ry1, roof=[x0 * T, y0 * T, (x1 + 1) * T, (y1 + 1) * T], z=(y1 + 1) * T - 1)

# the town wall: north stretch tall, the sides as walks; towers at the west gate, the corners and the quay end
for cy in range(GH):
    for cx in range(GW):
        if not town_wall[cy, cx]:
            continue
        k = int(rng.integers(5))
        ewn = (cx > 0 and town_wall[cy, cx - 1]) or (cx + 1 < GW and town_wall[cy, cx + 1])
        if ewn and cy == 0:
            put(f"wall{k}", cx * T + 8, (cy + 1) * T - 1)
        else:
            put(f"wall-ns-{'w' if cx < GW // 2 else 'e'}{k}", cx * T + 8, (cy + 1) * T)
put("tower-gate0", 8, 11 * T - 1)  # north of the west gate
put("tower-gate1", 8, 15 * T - 1)  # south, set back so it clears the passage
put("tower-corner0", 10, 1 * T + 2)
put("tower-corner0", W - 10, 1 * T + 2)
put("tower-quay", 8, 24 * T - 1)

INDOOR = {"B": "bed", "b": "shelf", "t": "table", "h": "stool", "$": "chest", "Z": "strongbox", "j": "jars", "J": "jars-pale", "R": "rack"}
for cy, row_ in enumerate(props[:GH]):
    for cx, ch in enumerate(row_):
        x, y = cx * T + 8, cy * T + 14
        v = (cx * 7 + cy * 3) % 3
        on_quay = quay[cy, cx]
        if ch == "K":
            put("cross", x, cy * T + 15)
        elif ch == "W":
            put("well", x, cy * T + 15)
        elif ch == "s":
            put("board", x, cy * T + 15)
        elif ch == "O":
            put(f"barrel{v}", x, y)
        elif ch == "u":
            put(f"crate{cx % 2}" if on_quay and cx % 3 == 0 else f"sack{cx % 2}", x, y)
        elif ch == "{":
            put("long-table", x + T, y)
        elif ch in INDOOR:
            put(INDOOR[ch], x, y)
# the tavern's sign, on its blocked front wall
put("sign", 42 * T + 8, 9 * T - 2, z=9 * T)
# the harbour: two cogs between the piers, a skiff, the crane on its piles east of the third pier
put("cog", 14.6 * T, 28.6 * T)
put("cog-b", 27 * T, 28.4 * T)
put("skiff", 6.0 * T, 25.6 * T)
put("skiff", 39.5 * T, 26.4 * T)
put("crane", 43.6 * T, 25.6 * T)
for it in items:
    if it["s"].startswith(("cog", "skiff", "crane")):
        it.pop("d", None)
# life: gulls on the quay and the square, the cat on the warehouse barrels
for name, gx, gy in (("gull0", 9.6, 23.1), ("gull1", 10.3, 22.6), ("gull0", 31.4, 23.3), ("gull1", 24.4, 18.2), ("gull0", 45.2, 22.4)):
    put(name, gx * T, gy * T)
put("cat", 3 * T + 8, 21 * T + 4)

# ---- shadows
cast = np.zeros((H, W))
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    m = np.zeros((H, W))
    m[y0 * T + 4:(y1 + 1) * T + 7, x0 * T + 6:(x1 + 1) * T + 10] = 1
    cast = np.maximum(cast, ndi.gaussian_filter(m, 2.2) * 0.85)
wall_cast = np.zeros((H, W))
wall_cast[1 * T:1 * T + 10, T:(GW - 1) * T] = 1
wall_cast[T:22 * T, T:T + 6] = 1
cast = np.maximum(cast, ndi.gaussian_filter(wall_cast, 2.5) * 0.6)
cast[up(building).astype(bool)] = 0
darken(L, ground, cast)
bake_shadows(L, ground, items, sprites, light_only=("gull", "cat"), skip=("roof-", "wall", "tower", "cog", "skiff", "crane", "sign"))

smoke, windows = [], []
for key, inf in info.items():
    if "chimney" in inf["ri"]:
        cx_s, cy_s = inf["ri"]["chimney"]
        smoke.append([inf["roof_box"][0] + cx_s, inf["roof_box"][1] + cy_s])
for key in ("kantor", "domy", "spichrz1"):  # chimneys behind the gables
    rb = info[key]["roof_box"]
    smoke.append([rb[0] + (rb[2] - rb[0]) * 0.7, rb[1] + 18])
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    fh = info[key]["fh"]
    for wx in spec["lit"]:
        windows.append([x0 * T + wx + 3, (y1 + 1) * T - fh + 14])
lights = []
lb = info["kapitanat"]
lights.append([lb["roof_box"][0] + lb["ri"]["lantern"][0], lb["roof_box"][1] + lb["ri"]["lantern"][1]])
write_pack("port", L, ground, sprites, items, water=water_frames, water_count=FRAMES, bridge=bridge_pack,
           extra={"smoke": smoke, "windows": windows,
                  "anim": {"gull0": 900, "gull1": 1100, "cog": 1700, "cog-b": 1900, "skiff": 1300, "cat": 1400},
                  "blink": {"window": 3, "on": 55, "off": 15}})
print("window lights (tiles):", [[round(x / T - 0.5, 2), round(y / T - 0.5, 2)] for x, y in windows])
print("lookout lantern (tiles):", [[round(x / T - 0.5, 2), round(y / T - 0.5, 2)] for x, y in lights])
if "--preview" in sys.argv:
    preview(L, ground, sprites, items, "/private/tmp/claude-501/s/496264975625/scratchpad/art/port-preview.png",
            water=water_frames, overlays=[bridge_pack])
