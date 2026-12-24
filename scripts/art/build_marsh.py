"""Paints the marsh battle backdrop as layers (344x180, shown at 3x) in public/assets/looks/battle-marsh/.

  python3 scripts/art/build_marsh.py      (needs numpy, scipy and Pillow)

Back to front: sky, far (treeline), mid (drowned trees), water (frames), ground (the two banks), front.
The banks sit where BattleScene puts the fighters: enemies left, the party right.
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pix import BAYER, NAMES, Canvas, boulder, broadleaf, dead_tree, fbm, fern, spruce, sway  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / "public/assets/looks/battle-marsh"
W, H, HORIZON, FRAMES = 344, 180, 54, 6
rng = np.random.default_rng(966)
yy, xx = np.mgrid[0:H, 0:W]
D = BAYER[yy % 4, xx % 4]
FOG = np.array([88, 116, 112.0])
MOON = (118, 21)


def blend(stops, t):
    """Colour stops sampled in hard steps with ordered dither, so gradients stay pixel art."""
    n = 22
    t = np.clip(np.round(np.clip(t, 0, 1) * n + D * 0.9) / n, 0, 1)
    pos = np.linspace(0, 1, len(stops))
    return np.stack([np.interp(t, pos, [s[c] for s in stops]) for c in range(3)], -1)


def haze(img, amount, colour=FOG):
    out = img.astype(float)
    out[..., :3] = out[..., :3] * (1 - amount) + colour * amount
    return np.clip(out, 0, 255).astype(np.uint8)


def over(base, img, x, y):
    im = Image.fromarray(base)
    layer = Image.new("RGBA", im.size)
    layer.paste(Image.fromarray(img), (int(x), int(y)))
    return np.array(Image.alpha_composite(im, layer))


def blank():
    return np.zeros((H, W, 4), np.uint8)


# ---- sky: moon behind torn cloud
sky = np.zeros((H, W, 4), np.uint8)
dist = np.hypot(xx - MOON[0], (yy - MOON[1]) * 1.05)
cloud = np.array([ndi.zoom(fbm(H, W // 4, 14, rng, 4), (1, 4), order=1)[:, :W]])[0]
t = np.clip(yy / (HORIZON + 6), 0, 1) ** 1.25 * 0.62 + np.exp(-dist / 38) * 0.42
t += (cloud - 0.5) * 0.5 * (0.3 + np.exp(-dist / 70))
sky[..., :3] = blend([(9, 17, 24), (17, 32, 39), (34, 56, 61), (66, 93, 92), (116, 142, 132), (172, 190, 170)], t)
sky[..., 3] = 255
disc = dist < 10.5
face = 0.86 + 0.14 * (fbm(H, W, 6, rng) > 0.5) - np.clip((xx - MOON[0] + yy - MOON[1]) / 60, -0.1, 0.2)
veil = np.clip((cloud - 0.56) * 5, 0, 0.75)
moon = np.array([232, 230, 205]) * face[..., None]
sky[disc, :3] = (moon * (1 - veil[..., None]) + sky[..., :3] * veil[..., None])[disc]
for _ in range(46):
    x, y = rng.integers(W), rng.integers(30)
    if dist[y, x] > 34 and cloud[y, x] < 0.5:
        sky[y, x, :3] = [126, 146, 146]

# ---- far treeline, two depths of haze
far = blank()
for amount, y, sizes, step in ((0.72, HORIZON + 1, (12, 24), 5), (0.52, HORIZON + 4, (18, 34), 9)):
    x = -8
    while x < W + 8:
        h = int(rng.integers(*sizes))
        s = spruce(max(8, int(h * 0.52)), h, int(rng.integers(1e6))) if rng.random() < 0.8 else dead_tree(int(h * 0.9), int(h * 1.1), int(rng.integers(1e6)))
        far = over(far, haze(s.rgba(), amount), x - s.w // 2, y - s.h)
        x += step * rng.uniform(0.5, 1.5)

# ---- drowned trees standing in the water, with their reflections
mid = blank()
for x, y, kind, size, amount in ((22, 70, "w", 58, 0.34), (170, 66, "d", 50, 0.42), (196, 63, "d", 34, 0.5), (148, 62, "s", 30, 0.5), (222, 65, "s", 46, 0.44), (76, 63, "d", 38, 0.5), (330, 66, "s", 62, 0.36), (306, 63, "s", 48, 0.44)):
    seed = int(x * 7 + 1)
    c = {"w": lambda: broadleaf(54, size, seed), "d": lambda: dead_tree(int(size * 0.95), size, seed), "s": lambda: spruce(int(size * 0.5), size, seed)}[kind]()
    im = haze(c.rgba(), amount)
    mir = haze(im[::-1][: int(size * 0.7)], 0.45, np.array([20, 42, 48.0]))
    mir[1::3] = np.roll(mir[1::3], 1, 1)
    mir[(np.arange(len(mir)) % 4) == 3, :, 3] = 0
    mir[..., 3] = (mir[..., 3] * np.linspace(0.75, 0.1, len(mir))[:, None]).astype(np.uint8)
    mid = over(mid, mir, x - c.w // 2, y)
    mid = over(mid, im, x - c.w // 2, y - size)

# ---- water: ripples stretched by perspective, a path of moonlight
z = np.clip((yy - HORIZON) / (H - HORIZON), 0, 1)
frames = []
strips = [fbm(H * 2, W * 2, 16, rng, 3, tile=True) for _ in range(2)]
for f in range(FRAMES):
    a = 2 * math.pi * f / FRAMES
    u = (xx - W / 2) / (0.35 + 1.5 * z) + W
    v = 210 * np.log1p(z * 7) / 2
    def look(tex, du, dv):
        return tex[((v * 1.6 + dv) % (H * 2)).astype(int), ((u * 0.42 + du) % (W * 2)).astype(int)]
    r = look(strips[0], 7 * math.cos(a), 5 * math.sin(a)) * 0.6 + look(strips[1], -6 * math.sin(a), 5 * math.cos(a)) * 0.4
    t = 0.66 - 0.5 * z ** 0.42 + (r - 0.5) * 0.5
    beam = np.exp(-(((xx - MOON[0]) / (7 + 34 * z)) ** 2))
    t += beam * (0.1 + 0.5 * (r > 0.56 - 0.05 * z)) * (1 - 0.55 * z)
    img = np.zeros((H, W, 4), np.uint8)
    img[..., :3] = blend([(6, 15, 20), (11, 27, 34), (21, 45, 51), (43, 72, 75), (82, 111, 106), (178, 195, 172)], t)
    img[..., 3] = np.where(yy >= HORIZON, 255, 0)
    frames.append(img)

# ---- the banks
def bank_mask(points, warp):
    m = Image.new("L", (W, H))
    from PIL import ImageDraw
    ImageDraw.Draw(m).polygon(points, fill=255)
    f = ndi.gaussian_filter(np.array(m) / 255.0, 4) + (fbm(H, W, 12, rng) - 0.5) * warp
    return f


left = bank_mask([(-20, 78), (40, 72), (92, 80), (136, 98), (150, 122), (132, 148), (150, 172), (150, 200), (-20, 200)], 0.34)
right = bank_mask([(214, 74), (246, 62), (300, 58), (370, 54), (370, 200), (176, 200), (186, 164), (206, 140), (196, 110)], 0.34)
f = np.maximum(left, right)
solid = f > 0.5
g = Canvas(W, H)
n1, n2, n3 = fbm(H, W, 40, rng), ndi.zoom(fbm(H * 2, W, 12, rng), (0.5, 1), order=1), fbm(H, W, 3, rng, 1)
light = 0.36 + (n1 - 0.5) * 0.4 + (n2 - 0.5) * 0.45 + (n3 - 0.5) * 0.14
light += 0.16 * np.exp(-(((xx - 78) / 70) ** 2 + ((yy - 100) / 30) ** 2)) + 0.12 * np.exp(-(((xx - 250) / 50) ** 2 + ((yy - 84) / 20) ** 2))
light -= 0.24 * np.clip((yy - 118) / 62, 0, 1)
g.region(solid, np.clip(light, 0.03, 0.9), "earth")
mossy = solid & (n1 + (n3 - 0.5) * 0.3 > 0.47)
g.ramp[mossy] = NAMES.index("grass")
g.light[mossy] -= 0.03
puddle = solid & (f > 0.8) & (n2 < 0.275)
g.light[puddle] = (0.2 + 0.2 * np.exp(-((yy - 70) / 40.0) ** 2) + (n3 - 0.5) * 0.05)[puddle]
g.ramp[puddle] = NAMES.index("water")
far_rim = puddle & ~np.roll(puddle, 1, 0)  # the far rim catches the sky
g.light[far_rim] = 0.62
# The near edge of each bank drops into the water: a lit lip, then dark wet earth, roots and all.
for k in range(7):
    edge = solid & ~np.roll(solid, -(k + 1), 0) & np.roll(solid, -k, 0) & (yy < H - 9)
    g.light[edge], g.ramp[edge] = [0.05, 0.09, 0.12, 0.17, 0.2, 0.5, 0.62][k] + (n3[edge] - 0.5) * 0.16, NAMES.index("earth")
top_edge = solid & ~np.roll(solid, 1, 0)
g.light[top_edge] = 0.6
for y, x in sorted((int(rng.integers(HORIZON, H)), int(rng.integers(2, W - 2))) for _ in range(5200)):
    if not solid[y, x] or not mossy[y, x] or n2[y, x] < 0.44:
        continue
    scale = 1 + int(3.2 * (y - HORIZON) / 126 + rng.random())
    base, lean = g.light[y, x] if g.ramp[y, x] == NAMES.index("grass") else 0.3, rng.choice([-1, 0, 0, 1])
    base = 0.36 + (n1[y, x] - 0.5) * 0.5 - 0.2 * max(0, (y - 118) / 62)
    for k in range(scale + 1):
        g.put(x + (lean if k == scale else 0), y - k, np.clip(base - 0.12 + 0.3 * k / (scale + 1), 0.04, 0.8), "grass")
for _ in range(240):
    y, x = int(rng.integers(HORIZON, H)), int(rng.integers(2, W - 2))
    if solid[y, x]:
        g.put(x, y, rng.uniform(0.3, 0.6), "rust")
ground = g.rgba(0.5)


def reeds(seed, w, h, count, dark=0.0):
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    for _ in range(count):
        x, n, lean = r.uniform(w * 0.16, w * 0.84), int(r.uniform(h * 0.5, h - 2)), r.uniform(-0.17, 0.17) * h
        thick = 2 if h > 50 else 1
        for k in range(n):
            u = k / n
            for d in range(thick if u < 0.75 else 1):
                c.put(x + lean * u ** 2 + d, h - 1 - k, 0.16 + 0.42 * u - 0.1 * d - dark, "oak")
        if r.random() < 0.38:
            for k in range(max(4, h // 9)):
                for d in range(thick + (h > 50)):
                    c.put(x + lean + d, h - n - 1 + k, 0.5 - 0.1 * d - dark, "rust")
    return c


stuff = []
for i, (x, y) in enumerate([(8, 80), (30, 77), (128, 100), (139, 128), (120, 152), (206, 110), (212, 80), (198, 140), (322, 62), (184, 172), (3, 124), (146, 176)]):
    stuff.append((y, x, reeds(400 + i, 20, int(16 + (y - 60) * 0.13), 12)))
for i, (x, y, s) in enumerate([(112, 88, 14), (226, 76, 11), (18, 104, 18), (290, 66, 12), (134, 146, 16)]):
    stuff.append((y, x, boulder(int(s * 1.35), s, 500 + i)))
for i, (x, y) in enumerate([(44, 82), (98, 146), (60, 160), (238, 100), (214, 128), (334, 80), (270, 66), (20, 146)]):
    stuff.append((y, x, fern(int(13 + y / 12), int(9 + y / 16), 600 + i)))
stuff.append((78, 336, dead_tree(66, 76, 41)))
stuff.append((84, 2, dead_tree(64, 82, 77)))
for y, x, c in sorted(stuff, key=lambda s: s[0]):
    im = c.rgba()
    sh = ((xx - x - c.w * 0.1) / (c.w * 0.5)) ** 2 + ((yy - y + 1) / max(2, c.w * 0.14)) ** 2 < 1
    sh &= ground[..., 3] > 0
    ground[sh, :3] = (ground[sh, :3] * 0.6).astype(np.uint8)
    ground = over(ground, haze(im, max(0, 0.24 - (y - 60) / 260)), x - c.w // 2, y - c.h)

# ---- foreground: near-black reeds and a branch, out of the light
front = []
for f in range(4):
    im = blank()
    for i, (x, h, n) in enumerate([(14, 70, 13), (44, 50, 9), (166, 34, 8), (186, 46, 9), (-4, 92, 9)]):
        c = reeds(700 + i, 54, h, n, 0.2)
        im = over(im, sway(c.rgba(), 2 * math.pi * f / 4 + i, 2.6, 0.05), x - 27, H - h + 12)
    im[..., :3] = (im[..., :3] * 0.5).astype(np.uint8)
    front.append(im)

OUT.mkdir(parents=True, exist_ok=True)
for name, im in (("sky", sky), ("far", far), ("mid", mid), ("ground", ground)):
    Image.fromarray(im).save(OUT / f"{name}.png")


def sheet(images, cols):
    rows = math.ceil(len(images) / cols)
    out = Image.new("RGBA", (W * cols, H * rows))
    for i, im in enumerate(images):
        out.paste(Image.fromarray(im), (i % cols * W, i // cols * H))
    return out


sheet(frames, 3).save(OUT / "water.png")
sheet(front, 2).save(OUT / "front.png")
print([(p.name, p.stat().st_size // 1024) for p in sorted(OUT.iterdir())])
if "--preview" in sys.argv:
    im = sky
    for layer in (far, frames[0], mid, ground, front[0]):
        im = over(im, layer, 0, 0)
    Image.fromarray(im).convert("RGB").resize((W * 4, H * 4), 0).save("/tmp/marsh.png")
