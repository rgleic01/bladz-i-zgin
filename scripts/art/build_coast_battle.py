"""Paints the coast battle backdrop (the Baltic beach at night) as layers (344x180, shown at 3x) in
public/assets/looks/battle-coast/.

  python3 scripts/art/build_coast_battle.py [--preview]

Back to front: sky (low cloud torn open round the moon), far (the sea's edge, a cog far out, and on the right the
lighthouse on its spit with its lamp lit), water (frames: the swell coming in, the moon's path on it, the surf
breaking), ground (wet sand where the waves run up, dry sand rippled by the wind, the tide line of weed, a dune bank
with marram grass on the left), things on the beach (a wrecked boat's ribs, net poles with a net, driftwood),
front (marram grass and a broken oar). Enemies stand left, the party right, as in every backdrop.
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).resolve().parent))
from backdrop import H, W, blank, blend, haze, over, save, xx, yy  # noqa: E402
from pix import NAMES, Canvas, fbm, sway  # noqa: E402

HORIZON, FRAMES = 58, 6
rng = np.random.default_rng(4471)
MOON = (196, 18)
NIGHT = np.array([40, 56, 66.0])  # haze colour over the sea at night

# ---- sky: low cloud, torn open round the moon
sky = np.zeros((H, W, 4), np.uint8)
streak = ndi.zoom(fbm(H, W // 6 + 2, 6, rng, 3), (1, 6), order=1)[:, :W]
rr = np.hypot((xx - MOON[0]) / 1.6, yy - MOON[1])
glow = np.exp(-(rr / 46) ** 2)
t = 0.22 + np.clip(yy / (HORIZON + 4), 0, 1) ** 1.4 * 0.22 + glow * 0.42
cloud = (streak > 0.5 - 0.18 * glow) & (yy < HORIZON - 3)
edge = cloud & ~np.roll(cloud, 1, 0)
t = np.where(cloud, t - 0.12 + 0.2 * glow * (edge | ((yy % 3) == 0)), t + (streak - 0.5) * 0.05)
sky[..., :3] = blend([(10, 14, 22), (18, 26, 36), (30, 42, 54), (52, 66, 78), (90, 104, 112), (150, 160, 158), (210, 214, 200)], t)
sky[..., 3] = 255
moon = np.hypot(xx - MOON[0], yy - MOON[1]) < 6.5
sky[moon, :3] = blend([(170, 176, 168), (226, 228, 214), (244, 242, 228)], 0.6 + 0.4 * ((MOON[0] - xx) / 8 + 0.3))[moon]
for _ in range(60):  # stars in the gaps
    x, y = int(rng.integers(0, W)), int(rng.integers(0, HORIZON - 6))
    if not cloud[y, x] and glow[y, x] < 0.3:
        sky[y, x, :3] = [150 + int(rng.integers(0, 60))] * 3

# ---- far: the sea's edge, a cog, the lighthouse on its spit
far = blank()
c = Canvas(W, 10)
for x in range(W):
    for y in range(3):
        c.put(x, 7 + y, 0.18 + 0.02 * y, "water")
far = over(far, c.rgba(), 0, HORIZON - 9)


def cog(s=1.0):
    """A Hanseatic cog far out: a round hull, one mast, a square sail half-reefed."""
    w, h = int(22 * s), int(24 * s)
    c = Canvas(w, h)
    for x in range(int(1 * s), int(21 * s)):
        depth = int(6 * s * max(0, 1 - abs(x - 11 * s) / (10.5 * s)) ** 0.4) + 1
        for y in range(h - depth - 1, h):
            c.put(x, y, 0.1 + 0.08 * (y == h - depth - 1), "wood")
    for x in (int(3 * s), int(18 * s)):  # castles fore and aft
        for y in range(h - int(7 * s), h - 3):
            c.put(x, y, 0.16, "wood"), c.put(x + 1, y, 0.16, "wood")
    c.line(11 * s, h - 4, 11 * s, 1, 1, 1, "wood", 0.18)
    for y in range(int(4 * s), int(13 * s)):
        for x in range(int(6 * s), int(16 * s)):
            c.put(x, y, 0.2 + 0.14 * (x > 13 * s) - 0.04 * ((y - 4 * s) // 2 % 2), "bone")  # lit by the moon on the right
    return c


cg = cog(0.9)
far = over(far, haze(cg.rgba(0.3), 0.4, NIGHT), 222, HORIZON - cg.h + 2)


def lighthouse(s=1.0):
    """The lighthouse on its spit: a squat brick tower, the gallery, the lamp lit."""
    w, h = int(20 * s), int(46 * s)
    c = Canvas(w, h)
    for y in range(int(12 * s), h):
        half = (4 + 2.5 * (y - 12 * s) / (h - 12 * s)) * s
        for x in range(int(w / 2 - half), int(w / 2 + half) + 1):
            c.put(x, y, 0.3 - 0.16 * (x - w / 2 + half) / (2 * half) + 0.04 * ((y // 3) % 2), "rust")
    for x in range(int(w / 2 - 6 * s), int(w / 2 + 6 * s) + 1):  # the gallery
        c.put(x, int(11 * s), 0.34, "stone"), c.put(x, int(12 * s), 0.2, "stone")
    for y in range(int(5 * s), int(11 * s)):
        for x in range(int(w / 2 - 3 * s), int(w / 2 + 3 * s) + 1):
            c.put(x, y, 0.96, "ember")
    for y in range(int(1 * s), int(5 * s)):
        half = (y - 1 * s) * 1.2
        for x in range(int(w / 2 - half), int(w / 2 + half) + 1):
            c.put(x, y, 0.22, "stone")
    c.outline()
    return c


LH = (150, HORIZON + 3)
lh = lighthouse(0.85)
spit = Canvas(70, 8)  # the low spit the lighthouse stands on, running out from the right
for x in range(70):
    top = int(5 * (1 - math.sin(min(1, x / 60) * math.pi / 2))) + 1 if x < 60 else 1
    top = min(7, int(1 + 5 * max(0, (24 - x)) / 24))
    for y in range(top, 8):
        spit.put(x, y, 0.16 + 0.05 * (y == top), "stone" if x % 7 else "sand")
far = over(far, haze(spit.rgba(), 0.3, NIGHT), LH[0] - 22, LH[1] - 7)
far = over(far, haze(lh.rgba(0.5), 0.15, NIGHT), LH[0] - lh.w // 2, LH[1] - lh.h)
# the lamp's beam: a soft cone reaching out over the sea, fading with distance
ly = LH[1] - lh.h + 7
across = np.abs((yy - ly) + (xx - LH[0]) * 0.06) / (0.8 + np.abs(xx - LH[0]) * 0.05)
fade = np.clip((xx - 40) / (LH[0] - 40), 0, 1) ** 2
cone = np.clip(1 - across, 0, 1) * fade * (xx < LH[0] - 5) * (yy < HORIZON - 1)
cone = np.round(cone * 4 + (np.indices((H, W))[0] % 2) * 0.4) / 4  # in steps, so it stays pixel art
beam = cone > 0
far[beam, :3] = np.array([236, 200, 128], np.uint8)
far[beam, 3] = (cone[beam] * 110).astype(np.uint8)

# ---- the sea (water layer; it shows wherever the ground has no sand)
z = np.clip((yy - HORIZON) / (H - HORIZON), 0, 1)
shore = 108 - 36 * np.clip((xx - 120) / 150, 0, 1) ** 0.9 + 3 * np.sin(xx / 41 + 0.6) + 1.2 * np.sin(xx / 17 + 1.3)  # where the dry sand starts
swash = shore - 5 - 1.5 * np.sin(xx / 11)  # the reach of the last wave
dune_top = HORIZON + 8 + 58 * (xx / 140.0) ** 1.8 + (fbm(H, W, 6, rng, 2) - 0.5) * 4  # a dune bank rising on the left
dune = (xx < 140) & (yy > dune_top)
sea = (yy < swash) & ~dune
frames = []
swell = [fbm(H, W * 2, 9, rng, 3, tile=True) for _ in range(2)]
moon_path = np.exp(-((xx - MOON[0]) / (8 + 40 * z)) ** 2)
for f in range(FRAMES):
    a = 2 * math.pi * f / FRAMES
    img = np.zeros((H, W, 4), np.uint8)
    rows = np.sin(np.maximum(yy - HORIZON, 0) ** 1.2 * 0.9 - a + (swell[0][yy, (xx + f * 4) % (W * 2)] - 0.5) * 3)
    tt = 0.22 + 0.1 * z + 0.08 * rows + (swell[1][yy, (xx * 2 + f * 6) % (W * 2)] - 0.5) * 0.16
    tt += moon_path * (0.25 + 0.35 * (rows > 0.6)) * (1 - 0.5 * z)
    # surf: two lines of foam rolling in towards the beach
    for k in range(3):
        line = swash - 2 - (5 + 3 * k) * k - 3 * ((f / FRAMES + k / 3) % 1) + 2 * np.sin(xx / (19 + 7 * k) + k)
        foam = (np.abs(yy - line) < 0.5 + 0.7 * (swell[0][yy, xx] > 0.55 + 0.1 * k)) & sea
        tt = np.where(foam, 0.76 - 0.14 * k, tt)
    run = sea & (yy > swash - 2 - 2 * math.sin(a)) & (swell[1][yy, xx] > 0.35)  # the thin sheet of the last wave
    tt = np.where(run, 0.6, tt)
    img[..., :3] = blend([(8, 18, 26), (14, 30, 40), (26, 48, 58), (46, 74, 82), (92, 124, 124), (170, 190, 182), (226, 232, 220)], tt)
    img[..., 3] = np.where(sea & (yy > HORIZON - 1), 255, 0)
    frames.append(img)

# ---- ground: wet sand, dry sand rippled by the wind, the tide line, the dune bank on the left
g = Canvas(W, H)
n1, n2, n3 = fbm(H, W, 36, rng), fbm(H, W, 9, rng), fbm(H, W, 3, rng, 1)
solid = ~sea & (yy > HORIZON)
ripples = np.sin(yy * 1.6 + xx * 0.35 + (n1 - 0.5) * 9) > 0.55
light = 0.34 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.1 + (n3 - 0.5) * 0.05 - 0.07 * ripples
light -= 0.2 * np.clip((yy - 130) / 50, 0, 1)
light += 0.12 * moon_path * (yy < shore + 20)
g.region(solid, np.clip(light, 0.03, 0.9), "sand")
wet = solid & (yy < shore + 3)
g.light[wet] = np.clip(light - 0.12 + 0.22 * moon_path, 0.03, 0.9)[wet]  # wet sand, the moon in it
g.ramp[wet] = NAMES.index("stone")
dune = solid & dune & (yy < shore + 6)
crest = dune & ~np.roll(dune, 1, 0)
g.region(dune, np.clip(0.3 + (n1 - 0.5) * 0.2 + 0.12 * np.exp(-((yy - dune_top) / 5) ** 2) - 0.08 * (yy > shore - 2), 0.03, 0.9), "sand")
g.light[crest] = 0.5
tide = solid & ~wet & (np.abs(yy - (shore + 7 + 3 * np.sin(xx / 9))) < 1.2) & (n3 > 0.35)  # the line of weed and shells
g.ramp[tide] = NAMES.index("grass")
g.light[tide] = np.clip(0.14 + (n3 - 0.5) * 0.2, 0.03, 0.9)[tide]
for _ in range(70):  # shells and pebbles
    y, x = int(rng.integers(HORIZON + 30, H)), int(rng.integers(2, W - 2))
    if solid[y, x] and not wet[y, x]:
        g.put(x, y, rng.uniform(0.45, 0.62), "bone" if rng.random() < 0.6 else "stone")
        g.put(x, y + 1, max(0.05, g.light[y, x] - 0.16), "sand")
for y, x in sorted((int(rng.integers(HORIZON, H)), int(rng.integers(0, 140))) for _ in range(2600)):  # marram on the dune
    if not dune[y, x]:
        continue
    scale = 2 + int(4 * (y - HORIZON) / 100 + rng.random() * 2)
    lean = rng.choice([-1, -1, 0, 1])
    for k in range(scale + 1):
        g.put(x + (lean * k) // max(1, scale // 2), y - k, np.clip(0.2 + 0.32 * k / (scale + 1) + rng.uniform(-0.05, 0.05), 0.04, 0.8),
              "grass" if rng.random() < 0.6 else "thatch")
ground = g.rgba(0.5)
far_haze = np.clip(1 - z / 0.4, 0, 1) ** 1.5 * 0.5
ground[..., :3] = (ground[..., :3] * (1 - far_haze[..., None]) + NIGHT * far_haze[..., None]).astype(np.uint8)
mid = blank()


def wreck(s=1.0):
    """A boat's bones on the sand: the keel half buried, ribs standing up black, a few planks left at the stern."""
    w, h = int(64 * s), int(26 * s)
    c = Canvas(w, h)
    for x in range(int(2 * s), int(62 * s)):
        c.put(x, h - 2 - int(2 * s * math.sin(x / w * math.pi)), 0.2, "wood")
    for i in range(9):
        x0 = int((6 + i * 6.4) * s)
        rib = h - 2 - int(18 * s * math.sin((i + 0.8) / 10 * math.pi))
        for y in range(rib, h - 2):
            bend = int(2 * s * ((h - 2 - y) / (h - rib + 1)) ** 2)
            c.put(x0 - bend, y, 0.3 - 0.12 * (i % 2), "wood"), c.put(x0 - bend + 1, y, 0.18, "wood")
    for y in range(h - int(12 * s), h - 2):  # planks still on at the stern
        for x in range(int(48 * s), int(60 * s)):
            c.put(x, y, 0.26 + 0.06 * ((y // 3) % 2), "wood")
    c.outline()
    return c


def net_poles(s=1.0):
    """Two poles with a net hung to dry between them, sagging, a float or two."""
    w, h = int(44 * s), int(34 * s)
    c = Canvas(w, h)
    for px in (int(3 * s), int(40 * s)):
        for y in range(int(2 * s), h):
            c.put(px, y, 0.34, "wood"), c.put(px + 1, y, 0.2, "wood")
    for x in range(int(5 * s), int(40 * s)):
        top = 3 * s + 4 * s * math.sin((x - 5 * s) / (35 * s) * math.pi)
        for y in range(int(top), int(top + 16 * s)):
            if (x + y) % 3 == 0 or (x - y) % 3 == 0:
                c.put(x, y, 0.36, "thatch")
        if x % int(9 * s) == 0:
            c.put(x, int(top), 0.6, "cloak")
    c.outline()
    return c


def driftwood(s=1.0, seed=0):
    r = np.random.default_rng(seed)
    w, h = int(30 * s), int(8 * s)
    c = Canvas(w, h)
    c.line(1, h - 3, w - 2, h - 4 - r.uniform(0, 2), 2.6 * s, 1.6 * s, "wood", 0.36)
    c.line(w * 0.6, h - 4, w * 0.75, 1, 1, 0.8, "wood", 0.34)
    c.outline()
    return c


things = [
    (int(shore[0, 160] + 14), 160, wreck(1.25)),
    (int(shore[0, 300] + 6), 304, net_poles(0.7)),
    (int(shore[0, 100] + 30), 96, driftwood(1.0, 3)),
    (int(shore[0, 300] + 36), 296, driftwood(0.8, 5)),
]
for y, x, cv in sorted(things, key=lambda t: t[0]):
    im = cv.rgba(0.4)
    sh = ((xx - x - cv.w * 0.1) / (cv.w * 0.5)) ** 2 + ((yy - y + 1) / max(2, cv.w * 0.08)) ** 2 < 1
    sh &= ground[..., 3] > 0
    ground[sh, :3] = (ground[sh, :3] * 0.72).astype(np.uint8)
    ground = over(ground, haze(im, max(0, 0.3 - (y - HORIZON) / 120), NIGHT), x - cv.w // 2, y - cv.h)

# ---- foreground: marram grass at the corners, a broken oar stuck in the sand
front = []
for f in range(4):
    im = blank()
    oar = Canvas(14, 64)
    oar.line(7, 63, 9, 6, 2, 2, "wood", 0.32)
    for y in range(2, 16):
        for x in range(4, 13):
            if abs(x - 8.5) < 3.5 - abs(y - 9) * 0.15:
                oar.put(x, y, 0.36 - 0.2 * (x - 5) / 8, "wood")
    oar.outline()
    im = over(im, oar.rgba(), 318, H - 58)
    for i, (x, h) in enumerate(((-12, 46), (20, 32), (286, 30))):
        cv = Canvas(60, h)
        r = np.random.default_rng(930 + i)
        for k in range(26):
            x0 = r.uniform(4, 56)
            top = r.uniform(1, h * 0.5)
            cv.line(x0, h - 1, x0 + r.uniform(-9, 5), top, 1, 1, "grass" if k % 3 else "thatch", 0.3 + r.uniform(-0.06, 0.08))
        im = over(im, sway(cv.rgba(), 2 * math.pi * f / 4 + i, 2.4, 0.06), x, H - h + 4)
    im[..., :3] = (im[..., :3] * 0.42).astype(np.uint8)
    front.append(im)

save("coast", {"sky": sky, "far": far, "mid": mid, "ground": ground}, frames, front,
     "/private/tmp/claude-501/s/496264975625/scratchpad/art/coast-battle.png" if "--preview" in sys.argv else None)
