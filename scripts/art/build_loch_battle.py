"""Paints the jail battle backdrop (the corridor under the town hall) as layers (344x180, shown at 3x) in
public/assets/looks/battle-loch/.

  python3 scripts/art/build_loch_battle.py [--preview]

Back to front: sky (the barrel vault overhead, its stones lost in the dark), far (the end wall: an arch over the stair
with grey daylight coming down it), water (frames: the drain and the puddles, torchlight trembling in them), mid
(cell fronts down both sides, torches in sconces), ground (wet flagstones going away, the drain down the middle),
front (bars of the nearest cell and a hanging chain, dark). Enemies stand left, the party right, as in every backdrop.
"""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from backdrop import H, W, blank, blend, over, save, xx, yy  # noqa: E402
from pix import NAMES, Canvas, fbm  # noqa: E402

HORIZON, FRAMES = 70, 6
VX = 172  # the vanishing point: the corridor runs straight away from us
rng = np.random.default_rng(1431)
n1, n2 = fbm(H, W, 30, rng), fbm(H, W, 4, rng, 1)
def pier_dx(n):
    """Screen distance from the middle of the n-th pier's centre (bay 2.5 of a 3-unit bay)."""
    u = 3 * n + 2.5
    return 56 + 116 * 2.4 / u


TORCHES = []
for n, side_ in ((0, -1), (0, 1), (1, -1), (1, 1)):
    dx = pier_dx(n)
    TORCHES.append((int(VX + side_ * dx), int(HORIZON - 0.2 * (dx - 56))))


TL = np.zeros((H, W))
for tx, ty in TORCHES:
    TL += np.exp(-(((xx - tx) / 70) ** 2 + ((yy - ty) / 50) ** 2)) * (1 if ty < 60 else 0.6)

# ---- sky: the vault
sky = np.zeros((H, W, 4), np.uint8)
depth = np.clip((HORIZON - yy) / HORIZON, 0, 1)  # 1 at the top (near), 0 at the far end
course = ((HORIZON - yy) / np.maximum(0.06, 1 - depth * 0.9)) % 7 < 1  # courses of the vault, closer together far off
t = 0.16 + 0.2 * TL - 0.08 * course + (n1 - 0.5) * 0.06 - 0.1 * depth
sky[..., :3] = blend([(4, 6, 9), (12, 15, 19), (26, 28, 30), (52, 44, 38), (96, 70, 48)], t)
sky[..., 3] = 255

# ---- far: the end wall, an arch over the stair, daylight down it
far = blank()
wall_c = Canvas(W, H)
for y in range(HORIZON - 40, HORIZON + 4):
    for x in range(VX - 56, VX + 56):
        c_ = (y // 4)
        joint = y % 4 == 3 or (x + (c_ % 2) * 4) % 8 == 7
        wall_c.put(x, y, 0.22 - 0.1 * joint + (n2[y, x] - 0.5) * 0.06 + 0.12 * TL[y, x], "stone")
for y in range(HORIZON - 30, HORIZON + 4):  # the arch, and the stair going up in it
    half = 14 if y > HORIZON - 22 else 14 * math.sqrt(max(0, 1 - ((HORIZON - 22 - y) / 8) ** 2))
    for x in range(int(VX - half), int(VX + half) + 1):
        step = (y - (HORIZON - 30)) % 3 == 0
        wall_c.put(x, y, 0.62 - 0.012 * (y - HORIZON + 30) - 0.1 * step, "stone")
far = over(far, wall_c.rgba(0.4), 0, 0)
# grey daylight coming down the stair, spilling a little onto the floor in front of the arch
day = np.clip(1 - np.hypot((xx - VX) / 26, (yy - HORIZON + 14) / 22), 0, 1) ** 1.6
far[..., :3] = np.clip(far[..., :3] + (np.array([70, 84, 92.0]) * day[..., None]) * (far[..., 3:] > 0), 0, 255).astype(np.uint8)

# ---- ground: flagstones in perspective, a drain down the middle; puddles are holes for the water layer
z = np.clip((yy - HORIZON) / (H - HORIZON), 0, 1)
g = Canvas(W, H)
solid = yy > HORIZON
dist = 1 / np.maximum(z, 0.03)
across = (xx - VX) / np.maximum(z, 0.03) / 40
row_j = (dist * 2.2) % 1 < 0.08 + 0.04 * z
col_j = np.abs((across + (np.floor(dist * 2.2) % 2) * 0.5) % 1) < 0.04 + 0.03 * z
light = 0.24 + (n1 - 0.5) * 0.1 + (n2 - 0.5) * 0.06 + 0.3 * TL - 0.12 * (row_j | col_j)
g.region(solid, np.clip(light, 0.03, 0.9), "stone")
drain = solid & (np.abs(xx - VX) < 2 + 14 * z)
pud_f = np.zeros((H, W))
for px, py, rx, ry in ((150, 104, 16, 3), (212, 128, 22, 4), (92, 160, 28, 5), (262, 166, 20, 4)):
    pud_f = np.maximum(pud_f, 1 - (((xx - px) / rx) ** 2 + ((yy - py) / ry) ** 2))
puddle = ((pud_f + (n2 - 0.5) * 0.4 > 0.2) & solid) | drain
for _ in range(500):  # straw on the floor
    y, x = int(rng.integers(HORIZON + 2, H)), int(rng.integers(2, W - 6))
    if not puddle[y, x]:
        ln = 1 + int(4 * (y - HORIZON) / 110)
        g.line(x, y, x + ln, y + rng.integers(-1, 2), 1, 1, "thatch", 0.3 + 0.3 * TL[y, x])
g.mask[puddle] = False
ground = g.rgba(0.5)
far_dark = np.clip(1 - z / 0.5, 0, 1) ** 1.5 * 0.6
ground[..., :3] = (ground[..., :3] * (1 - far_dark[..., None]) + np.array([6, 8, 11.0]) * far_dark[..., None]).astype(np.uint8)

frames = []
for f in range(FRAMES):
    a = 2 * math.pi * f / FRAMES
    img = np.zeros((H, W, 4), np.uint8)
    rip = fbm(H, W, 5, np.random.default_rng(f), 2)
    tt = 0.26 + 0.6 * TL + 0.12 * (yy < HORIZON + 20) * (0.85 + 0.15 * np.sin(a + xx / 30)) + (rip - 0.5) * 0.12
    img[..., :3] = blend([(4, 8, 12), (16, 24, 30), (40, 46, 48), (110, 80, 50), (190, 130, 70)], tt)
    img[..., 3] = np.where(puddle, 255, 0)
    frames.append(img)

# ---- the side walls and cell fronts, drawn on the ground layer (it covers mid), and ribs across the vault.
# A point on a side wall at screen distance dx from the middle is at depth 1/zw along the corridor, and at height
# v up the wall: blocks and openings are laid out in those coordinates, so they shrink into the distance.
side = Canvas(W, H)
for x in range(W):
    dx = abs(x - VX)
    if dx <= 56:
        continue
    zw = (dx - 56) / (VX - 56)
    depth_ = 1 / zw
    for y in range(H):
        v = (y - HORIZON) / (dx - 56)  # -0.75 at the top of the wall, 0.62 at its foot
        if not (-0.75 < v < 0.62):
            continue
        u = depth_ * 2.4
        bay = u % 3  # two units of cell front, one of pier
        tl = TL[y, x]
        fog = min(1.0, 0.25 + zw)  # far off, everything sinks into the dark
        if bay < 2 and v > -0.42:  # an opening: the dark cell, iron bars across it
            barpos = (bay * 4.2) % 1
            if v < -0.36 or abs(v - 0.1) < 0.025:  # the lintel beam and a cross band
                side.put(x, y, (0.22 + 0.3 * tl) * fog, "wood" if v < -0.36 else "stone")
            elif barpos < 0.2:
                side.put(x, y, (0.34 + 0.32 * tl - 0.1 * (barpos > 0.1)) * fog, "stone")
            else:
                side.put(x, y, (0.03 + 0.05 * tl) * fog, "bark")
        else:  # dressed stone: courses up the wall, blocks staggered along it
            course = math.floor(v * 14)
            bu = (u * 1.6 + (course % 2) * 0.5)
            joint = (v * 14) % 1 < 0.14 or bu % 1 < 0.06
            h_ = abs(math.sin(math.floor(bu) * 12.9898 + course * 78.233) * 43758.5453) % 1
            val = 0.2 + 0.36 * tl + (h_ - 0.5) * 0.08 - 0.12 * joint + 0.04 * ((v * 14) % 1 > 0.8)
            side.put(x, y, val * fog, "stone")
for d in (1.25, 1.9, 2.9, 4.6):  # transverse ribs of the vault, an arch at each depth
    s_ = 1 / d
    hw, yt = 56 + 116 * s_, HORIZON - 0.75 * 116 * s_
    rise = 26 * s_ + 6
    for x in range(int(VX - hw), int(VX + hw) + 1):
        q = (x - VX) / hw
        ya = yt - rise * (1 - q * q)
        for k in range(max(1, int(5 * s_))):
            yy_ = int(ya) - k
            if 0 <= yy_ < H:
                side.put(x, yy_, (0.3 - 0.05 * k + 0.25 * TL[max(yy_, 0), x]) * min(1, 0.3 + s_), "stone")
sim = side.rgba(0.4)
ground = over(ground, sim, 0, 0)


def torch(s=1.0):
    c = Canvas(int(10 * s) + 2, int(22 * s))
    c.line(c.w / 2, c.h - 1, c.w / 2, c.h * 0.45, 1.6 * s, 1.6 * s, "stone", 0.34)
    c.line(c.w / 2, c.h * 0.5, c.w / 2, c.h * 0.28, 3 * s, 2.4 * s, "wood", 0.24)
    for k, v in enumerate((0.72, 0.88, 0.96, 0.99)):
        for x in range(int(c.w / 2 - (3 - k) * s / 1.5), int(c.w / 2 + (3 - k) * s / 1.5) + 1):
            c.put(x, c.h * 0.26 - k * 1.6 * s, v, "ember")
    return c


for tx, ty in TORCHES:
    s = min(1.0, 0.35 + (abs(tx - VX) - 56) / 116)
    tc = torch(s)
    ground = over(ground, tc.rgba(0.3), tx - tc.w // 2, ty - tc.h // 3)

# ---- front: the nearest cell's bars at the right edge, a chain at the left, dark
front = []
for f in range(4):
    im = blank()
    c = Canvas(60, H)
    for bx in range(4, 60, 11):
        for y in range(0, H):
            c.put(bx, y, 0.34, "stone"), c.put(bx + 1, y, 0.22, "stone"), c.put(bx + 2, y, 0.1, "stone")
    for x in range(60):
        for y in (20, 21, 22):
            c.put(x, y, 0.3 if y == 20 else 0.12, "stone")
    im = over(im, c.rgba(0.3), W - 28, 0)
    ch = Canvas(12, 90)
    sw = math.sin(2 * math.pi * f / 4) * 1.5
    for k in range(0, 84, 4):
        x = 6 + sw * k / 84
        ch.ellipse(x, k + 2, 1.6 if (k // 4) % 2 else 1, 2, "stone", 0.34, 0.4)
    im = over(im, ch.rgba(0.3), 14, -2)
    im[..., :3] = (im[..., :3] * 0.5).astype(np.uint8)
    front.append(im)

save("loch", {"sky": sky, "far": far, "mid": blank(), "ground": ground}, frames, front,
     "/private/tmp/claude-501/s/496264975625/scratchpad/art/loch-battle.png" if "--preview" in sys.argv else None)
