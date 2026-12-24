"""What every painted map needs: the layout as masks, organic shapes, ground details, banks and water,
a plank bridge, placement with depth, baked contact shadows, the sprite atlas and the scene file.

A map's builder (build_forest.py, build_village.py, ...) paints its own ground and plants with these and
with pix.py. Everything takes the builder's random generator, and is called in the builder's own order,
so a map rebuilds pixel for pixel.

Play never lives here: collisions, objects and quest spots stay in content/maps/<key>.tmj.
"""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

from pix import BAYER, NAMES, Canvas, fbm, sway

T = 16  # texels per tile
LOOKS = Path(__file__).resolve().parents[2] / "public/assets/looks"
SHADOW_RGB = np.array([6, 14, 20])  # shadows lean blue-black, never pure black


class Layout:
    """A map's ASCII layout (scripts/maps/layouts.py) as tile masks and pixel grids."""

    def __init__(self, spec):
        self.spec = spec
        terrain = [row for row in spec["terrain"].split("\n") if row]
        self.GH, self.GW = len(terrain), len(terrain[0])
        props = spec["props"].split("\n")[1:]
        self.props = [(row + " " * self.GW)[:self.GW] for row in props] + [" " * self.GW] * self.GH
        self.H, self.W = self.GH * T, self.GW * T
        self.grid = np.array([list(r) for r in terrain])
        self.yy, self.xx = np.mgrid[0:self.H, 0:self.W]
        self.DITHER = BAYER[self.yy % 4, self.xx % 4]

    def cells(self, chars):
        return np.isin(self.grid, list(chars))

    def prop_cells(self, chars):
        return np.array([[ch in chars for ch in row] for row in self.props[:self.GH]])

    def up(self, mask):
        """A tile mask at pixel size."""
        return np.kron(mask.astype(float), np.ones((T, T)))

    def soft(self, mask, sigma, warp, rng, cell=9):
        """A tile mask turned into an organic shape: blurred, its edge pushed about by noise."""
        pad = np.pad(self.up(mask), T * 2, mode="edge")
        f = ndi.gaussian_filter(pad, sigma)[T * 2:-T * 2, T * 2:-T * 2]
        return f + (fbm(self.H, self.W, cell, rng, 3) - 0.5) * warp

    def tile_of(self, x, y):
        return min(self.GH - 1, max(0, int(y) // T)), min(self.GW - 1, max(0, int(x) // T))


def dot(art, x, y, value, name):
    art.put(x, y, float(np.clip(value, 0.02, 0.97)), name)


# ---- ground details --------------------------------------------------------------------------------

def grass_blades(art, rng, light, count, skip, name="grass", tall=(2, 5)):
    """Tufts drawn top to bottom so nearer ones cover farther ones. `skip(iy, ix)` says where none grow."""
    H, W = light.shape
    spots = rng.random((count, 2)) * [H, W]
    for y, x in spots[np.argsort(spots[:, 0])]:
        iy, ix = int(y), int(x)
        if skip(iy, ix):
            continue
        base = light[iy, ix]
        n, lean = int(rng.integers(*tall)), rng.choice([-1, 0, 0, 1])
        for k in range(n):
            dot(art, ix + (lean if k >= n - 1 else 0), iy - k, base - 0.08 + 0.11 * k, name)


def pebbles(art, rng, count, where, H, W, stone_share=0.3):
    """Stones and trodden dents on a path or yard (`where(y, x)`)."""
    for _ in range(count):
        y, x = int(rng.integers(2, H - 2)), int(rng.integers(2, W - 2))
        if where(y, x):
            if rng.random() < stone_share:
                v = rng.uniform(0.5, 0.75)
                for dx in range(int(rng.integers(1, 4))):
                    dot(art, x + dx, y, v - 0.1 * dx, "stone")
                    dot(art, x + dx, y + 1, 0.16, "earth")
            else:
                dot(art, x, y, art.light[y, x] + rng.choice([-0.16, 0.13]), "earth")


def fallen_leaves(art, rng, count, chance, light, H, W, blocked=None, name="rust"):
    """Leaves where `chance(y, x)` says (0..1); `blocked` masks pixels that get none."""
    for _ in range(count):
        y, x = int(rng.integers(1, H - 1)), int(rng.integers(1, W - 2))
        if (blocked is not None and blocked[y, x]) or rng.random() > chance(y, x):
            continue
        v = 0.42 + 0.45 * light[y, x] + rng.uniform(-0.12, 0.16)
        dot(art, x, y, v, name)
        if rng.random() < 0.4:
            dot(art, x + 1, y, v - 0.14, name)


# ---- banks and water -------------------------------------------------------------------------------

def banks(art, water_f, small):
    """A lit lip, then a dark earthen drop on the far side. Returns (water, wet): all water, and the part that moves."""
    water = water_f > 0.5
    bank = ~water & (water_f > 0.24)
    art.light[bank], art.ramp[bank] = (0.3 + (small - 0.5) * 0.4)[bank], NAMES.index("earth")
    drop = water & (ndi.shift(water_f, (6, 0), order=1, mode="nearest") < 0.5)
    wet = water & ~drop
    art.light[drop], art.ramp[drop] = (0.1 + (small - 0.5) * 0.16)[drop], NAMES.index("earth")
    lip = ~water & np.roll(drop, -1, 0)
    art.light[lip] = 0.56
    return water, wet


def water_frames(L, rng, water_f, wet, still, frames, cycle=96):
    """A sheet of `frames` water frames (2 columns): ripples that run in streams, rings that spread in
    still water (`still`, a pixel mask), foam along the banks."""
    H, W, yy, xx = L.H, L.W, L.yy, L.xx
    depth = np.clip((water_f - 0.5) * 2, 0, 1)
    rip = np.tile(fbm(cycle, W, 7, rng, 2, tile=True), (H // cycle + 1, 1))[:H]
    glint = np.tile(fbm(cycle, W, 13, rng, 2, tile=True), (H // cycle + 1, 1))[:H]
    still_a, still_b = fbm(H, W, 16, rng), fbm(H, W, 9, rng)
    sheet = Image.new("RGBA", (W * 2, H * math.ceil(frames / 2)))
    for f in range(frames):
        a = 2 * math.pi * f / frames
        run = np.roll(rip, f * cycle // frames, 0) + 0.35 * np.sin(yy / 5.0 - a * 2 + xx / 3.1)
        flow = 0.4 - 0.2 * depth + (run - 0.5) * 0.3
        flow[(np.roll(glint, f * cycle // frames, 0) > 0.62) & (yy % 3 == 0)] += 0.26
        pond = 0.24 - 0.07 * depth + (still_a - 0.5) * 0.24
        ring = np.sin((still_b * 15 + still_a * 5) - a)
        pond[(ring > 0.93) & (yy % 2 == 0)] += 0.2
        v = np.where(still, pond, flow)
        foam = wet & ((ndi.shift(water_f, (0, 1.5 + 0.7 * math.sin(a)), order=1, mode="nearest") < 0.5) | (ndi.shift(water_f, (0, -1.5 - 0.7 * math.sin(a)), order=1, mode="nearest") < 0.5) | (ndi.shift(water_f, (7, 0), order=1, mode="nearest") < 0.5))
        v[foam] += np.where(still, 0.12, 0.32)[foam]
        c = Canvas(W, H)
        c.region(wet, np.clip(v, 0.02, 0.95), "water")
        sheet.paste(Image.fromarray(c.rgba(0.5)), ((f % 2) * W, (f // 2) * H))
    return sheet


def plank_bridge(L, mask, small):
    """Planks across the way you walk, a log rail each side. Returns (image, (x, y) of its top left)."""
    by, bx = np.nonzero(mask)
    x0, x1, y0, y1 = bx.min() * T - 7, (bx.max() + 1) * T + 7, by.min() * T, (by.max() + 1) * T
    H, W = L.H, L.W
    planks = Canvas(W, H)
    for x in range(x0, x1):
        n = (x - x0) // 5
        off = [0, 1, 0, -1, 1, 0, 1][n % 7]
        for y in range(y0 + off, y1 + off):
            v = 0.52 + 0.1 * math.sin(n * 2.4) + (small[y % H, x % W] - 0.5) * 0.35
            v = 0.12 if (x - x0) % 5 == 4 else v
            planks.put(x, y, v, "bark")
    for y in (y0 - 2, y1):
        for d in range(4):
            for x in range(x0 - 3, x1 + 3):
                planks.put(x, y + d, [0.72, 0.52, 0.34, 0.1][d] + (small[y % H, x] - 0.5) * 0.2, "bark")
    img = planks.rgba(0.4)
    return img[y0 - 4:y1 + 6, x0 - 4:x1 + 4], (int(x0 - 4), int(y0 - 4))


# ---- sprites and placement -------------------------------------------------------------------------

class Sprites(dict):
    """name -> list of frames (RGBA arrays). Swaying ones get four frames."""

    def add(self, name, canvas, amp=0.0, start=0.12):
        img = canvas.rgba(0.45)
        self[name] = [sway(img, 2 * math.pi * f / 4, amp, start) for f in range(4)] if amp else [img]

    def add_image(self, name, frames):
        self[name] = list(frames)


def pad(c, side=3):
    """Room at the sides for a sprite to sway into."""
    out = Canvas(c.w + side * 2, c.h)
    for field in ("light", "ramp", "mask"):
        getattr(out, field)[:, side:-side] = getattr(c, field)
    return out


class Placer:
    """Where things stand. `d` per item: 0 beside open ground .. 1 deep in blocked ground, where the game dims it."""

    def __init__(self, L, open_ground, blocked):
        self.L, self.blocked, self.items = L, blocked, []
        self.inland = ndi.distance_transform_edt(~open_ground)

    def put(self, name, x, y, **extra):
        cy, cx = self.L.tile_of(x, y)
        d = float(np.clip((self.inland[cy, cx] - 1.2) / 3.2, 0, 1))
        self.items.append({"s": name, "x": int(round(x)), "y": int(round(y)), **({"d": round(d, 2)} if d > 0.02 else {}), **extra})

    def clear_rows(self, cx, cy, limit=7):
        """Blocked rows straight above a cell: how tall something here may be before it hides walkable ground."""
        n = 0
        while n < limit and cy - n - 1 >= 0 and self.blocked[cy - n - 1, cx]:
            n += 1
        return limit if cy - n - 1 < 0 else n


def bake_shadows(L, ground, items, sprites, light_only=("fern", "reeds", "herb"), skip=()):
    """Contact shadows under everything that stands, falling down and to the right, in hard dithered steps."""
    yy, xx = L.yy, L.xx
    shadow = np.zeros((L.H, L.W))
    for it in items:
        if it["s"].startswith(skip):
            continue
        img = sprites[it["s"]][0]
        weak = it["s"].startswith(light_only)
        rx = min(17, img.shape[1] * 0.4)
        ry, cx, cy = rx * 0.42, it["x"] + rx * 0.35, it["y"] - 1
        ys, xs = slice(max(0, int(cy - ry) - 1), int(cy + ry) + 2), slice(max(0, int(cx - rx) - 1), int(cx + rx) + 2)
        d = ((xx[ys, xs] - cx) / rx) ** 2 + ((yy[ys, xs] - cy) / ry) ** 2
        shadow[ys, xs] = np.maximum(shadow[ys, xs], np.clip(1.25 - d, 0, 1) * (0.25 if weak else 0.6))
    darken(L, ground, shadow)
    return shadow


def darken(L, ground, amount, strength=0.72):
    """Darkens the ground towards the shadow colour, in five dithered steps."""
    k = 1 - np.round(np.clip(amount, 0, 1) * 5 + L.DITHER * 0.8) / 5 * strength
    ground[..., :3] = (ground[..., :3] * k[..., None] + SHADOW_RGB * (1 - k[..., None])).astype(np.uint8)


# ---- output ----------------------------------------------------------------------------------------

def write_pack(key, L, ground, sprites, items, water=None, water_count=0, bridge=None, extra=None, colours=96):
    """Writes public/assets/looks/<key>/: ground.png, water.png and bridge.png (when there are any),
    atlas.png/.json and scene.json. Returns the folder."""
    out = LOOKS / key
    out.mkdir(parents=True, exist_ok=True)
    Image.fromarray(ground).convert("RGB").quantize(colours, dither=Image.Dither.NONE).save(out / "ground.png", optimize=False)
    if bridge is not None:
        Image.fromarray(bridge[0]).save(out / "bridge.png")
    if water is not None:
        water.save(out / "water.png")
    flat = sorted(((n, f, im) for n, fs in sprites.items() for f, im in enumerate(fs)), key=lambda s: -s[2].shape[0])
    AW, x, y, rowh, frames_json, spots = 1024, 1, 1, 0, {}, []
    for n, f, im in flat:
        h, w = im.shape[:2]
        if x + w + 2 > AW:
            x, y, rowh = 1, y + rowh + 2, 0
        spots.append((im, x, y))
        frames_json[f"{n}/{f}"] = {"frame": {"x": x, "y": y, "w": w, "h": h}, "rotated": False, "trimmed": False, "spriteSourceSize": {"x": 0, "y": 0, "w": w, "h": h}, "sourceSize": {"w": w, "h": h}}
        x, rowh = x + w + 2, max(rowh, h)
    AH = 1 << math.ceil(math.log2(y + rowh + 2))
    atlas = Image.new("RGBA", (AW, AH))
    for im, ax, ay in spots:
        atlas.paste(Image.fromarray(im), (ax, ay))
    atlas.save(out / "atlas.png")
    (out / "atlas.json").write_text(json.dumps({"frames": frames_json, "meta": {"image": "atlas.png", "size": {"w": AW, "h": AH}, "scale": "1"}}, separators=(",", ":")))
    items.sort(key=lambda i: i.get("z", i["y"]))
    scene = {"width": L.W, "height": L.H, "waterFrames": water_count}
    if bridge is not None:
        scene["bridge"] = {"x": bridge[1][0], "y": bridge[1][1]}
    scene.update({"sway": sorted(n for n, fs in sprites.items() if len(fs) > 1), "items": items, **(extra or {})})
    (out / "scene.json").write_text(json.dumps(scene, separators=(",", ":")))
    print(len(items), "things,", len(sprites), "sprites, atlas", AW, AH, [(p.name, p.stat().st_size // 1024) for p in sorted(out.iterdir())])
    return out


def preview(L, ground, sprites, items, path, water=None, overlays=()):
    """The whole map as one picture (water frame 0, overlays, then everything standing, dimmed by depth)."""
    im = Image.fromarray(ground).convert("RGBA")
    if water is not None:
        im.alpha_composite(water.crop((0, 0, L.W, L.H)))
    for img, (ox, oy) in overlays:
        layer = Image.new("RGBA", im.size)
        layer.paste(Image.fromarray(img), (ox, oy))
        im = Image.alpha_composite(im, layer)
    for it in sorted(items, key=lambda i: i.get("z", i["y"])):
        px = sprites[it["s"]][0].copy()
        px[..., :3] = px[..., :3] * (1 - 0.5 * it.get("d", 0))
        s = Image.fromarray(px)
        layer = Image.new("RGBA", im.size)
        layer.paste(s, (it["x"] - s.width // 2, it["y"] - s.height))
        im = Image.alpha_composite(im, layer)
    im.save(path)
    return im
