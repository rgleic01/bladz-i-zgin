"""What every painted battle backdrop needs: 344×180 layers shown at 3× (sky, far, mid, water, ground, front).

BattleScene puts the enemies on the left and the party on the right, so a backdrop's ground has two places to
stand. Gradients are sampled in hard steps with ordered dither, so they stay pixel art.
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

from pix import BAYER, fbm

W, H = 344, 180
LOOKS = Path(__file__).resolve().parents[2] / "public/assets/looks"
yy, xx = np.mgrid[0:H, 0:W]
D = BAYER[yy % 4, xx % 4]
FOG = np.array([88, 116, 112.0])


def blend(stops, t, n=22):
    """Colour stops sampled in hard steps with ordered dither."""
    t = np.clip(np.round(np.clip(t, 0, 1) * n + D * 0.9) / n, 0, 1)
    pos = np.linspace(0, 1, len(stops))
    return np.stack([np.interp(t, pos, [s[c] for s in stops]) for c in range(3)], -1)


def haze(img, amount, colour=FOG):
    """Pushes a layer back into the air."""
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


def polygon_field(points, warp, rng, blur=4, cell=12):
    """A soft-edged shape from a polygon: > 0.5 inside."""
    m = Image.new("L", (W, H))
    ImageDraw.Draw(m).polygon(points, fill=255)
    return ndi.gaussian_filter(np.array(m) / 255.0, blur) + (fbm(H, W, cell, rng) - 0.5) * warp


def sheet(images, cols):
    rows = math.ceil(len(images) / cols)
    out = Image.new("RGBA", (W * cols, H * rows))
    for i, im in enumerate(images):
        out.paste(Image.fromarray(im), (i % cols * W, i // cols * H))
    return out


def save(key, layers, water_frames, front_frames, preview_path=None):
    """layers: {"sky", "far", "mid", "ground"} arrays; water and front: lists of frames."""
    out = LOOKS / f"battle-{key}"
    out.mkdir(parents=True, exist_ok=True)
    for name in ("sky", "far", "mid", "ground"):
        Image.fromarray(layers[name]).save(out / f"{name}.png")
    sheet(water_frames, 3).save(out / "water.png")
    sheet(front_frames, 2).save(out / "front.png")
    print([(p.name, p.stat().st_size // 1024) for p in sorted(out.iterdir())])
    if preview_path:
        im = layers["sky"]
        for layer in (layers["far"], water_frames[0], layers["mid"], layers["ground"], front_frames[0]):
            im = over(im, layer, 0, 0)
        Image.fromarray(im).convert("RGB").resize((W * 4, H * 4), 0).save(preview_path)
    return out
