"""Battle sprites sculpted from rounded parts and lit like the backdrops (docs/ART_DIRECTION.md §5).

A figure is a list of parts in texel space (x right, y down, z towards the viewer):
    Ell(cx, cy, cz, rx, ry, rz, ramp)                   an ellipsoid
    Cap(x0, y0, z0, x1, y1, z1, r0, r1, ramp)           a limb: a tapered capsule from (x0, y0) to (x1, y1)
Each pixel takes the part nearest the viewer, is lit from the upper left with the shared ramps, and gets a dark
contour where a nearer part overlaps a farther one, then the usual outer rim. Parts may carry `tone` (shifts the
ramp step), `grain` (fur or cloth noise, with a direction) and `flat` (less roundness, for cloth).
Poses are plain numbers, so idle, strike and hurt frames come from the same figure with different arguments.
"""
from dataclasses import dataclass

import numpy as np

from scipy import ndimage as ndi

from pix import BAYER, RAMPS

LIGHT = np.array([-0.55, -0.7, 0.62])
LIGHT = LIGHT / np.linalg.norm(LIGHT)
RIM = np.array([10, 12, 17])


@dataclass
class Ell:
    cx: float
    cy: float
    cz: float
    rx: float
    ry: float
    rz: float
    ramp: str
    tone: float = 0.0
    grain: float = 0.0
    angle: float = 0.0  # grain direction, radians
    flat: float = 0.0
    blotch: float = 0.0  # mottled dark patches (drowned skin, rot)
    sheen: float = 0.0  # wet highlight
    vgrad: float = 0.0  # darker on top (<0) or below (>0), across the part


@dataclass
class Cap:
    x0: float
    y0: float
    z0: float
    x1: float
    y1: float
    z1: float
    r0: float
    r1: float
    ramp: str
    tone: float = 0.0
    grain: float = 0.0
    angle: float = 0.0
    flat: float = 0.0
    blotch: float = 0.0  # mottled dark patches (drowned skin, rot)
    sheen: float = 0.0  # wet highlight
    vgrad: float = 0.0  # darker on top (<0) or below (>0), across the part


def _ell(p, xx, yy):
    u, v = (xx - p.cx) / p.rx, (yy - p.cy) / p.ry
    q = 1 - u * u - v * v
    inside = q > 0
    dz = np.sqrt(np.clip(q, 0, 1))
    z = p.cz + p.rz * dz
    n = np.stack([u / p.rx, v / p.ry, dz / p.rz], -1)
    return inside, z, n


def _cap(p, xx, yy):
    ax, ay = p.x1 - p.x0, p.y1 - p.y0
    length2 = ax * ax + ay * ay or 1e-6
    t = np.clip(((xx - p.x0) * ax + (yy - p.y0) * ay) / length2, 0, 1)
    px, py = p.x0 + ax * t, p.y0 + ay * t
    r = p.r0 + (p.r1 - p.r0) * t
    dx, dy = xx - px, yy - py
    d2 = dx * dx + dy * dy
    inside = d2 < r * r
    dz = np.sqrt(np.clip(r * r - d2, 0, None))
    z = p.z0 + (p.z1 - p.z0) * t + dz
    n = np.stack([dx, dy, dz], -1) / np.maximum(r, 1e-6)[..., None] if np.ndim(r) else np.stack([dx, dy, dz], -1) / max(r, 1e-6)
    return inside, z, n


def render(w, h, parts, seed=0, ambient=0.2, dither=0.45, contour=2.5, glints=()):
    """Parts to an RGBA array. `glints`: (x, y, ramp, step) pixels painted last (eyes, wet highlights)."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    xx += 0.5
    yy += 0.5
    zbuf = np.full((h, w), -1e9)
    owner = np.full((h, w), -1)
    normal = np.zeros((h, w, 3))
    for i, p in enumerate(parts):
        inside, z, n = (_ell if isinstance(p, Ell) else _cap)(p, xx, yy)
        win = inside & (z > zbuf)
        zbuf[win] = z[win]
        owner[win] = i
        normal[win] = n[win]
    mask = owner >= 0
    nn = normal / np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-6)
    lam = np.clip(nn @ LIGHT, 0, 1)
    light = ambient + (1 - ambient) * lam
    out = np.zeros((h, w, 4), np.uint8)
    d = BAYER[(yy.astype(int)) % 4, (xx.astype(int)) % 4] * dither
    noise = rng.random((h, w))
    blotches = ndi.gaussian_filter(rng.random((h, w)), 2.2)
    blotches = (blotches - blotches.mean()) / (blotches.std() + 1e-6)
    half = LIGHT + np.array([0, 0, 1.0])
    half = half / np.linalg.norm(half)
    spec = np.clip(nn @ half, 0, 1) ** 18
    for i, p in enumerate(parts):
        sel = owner == i
        if not sel.any():
            continue
        value = light.copy()
        if p.flat:
            value = value * (1 - p.flat) + (ambient + (1 - ambient) * 0.55) * p.flat
        if p.grain:
            # streaks along the grain direction: fur, folds, wet strands
            c, s = np.cos(p.angle), np.sin(p.angle)
            along = xx * c + yy * s
            across = -xx * s + yy * c
            streak = np.sin(across * 1.7 + np.sin(along * 0.35 + i) * 1.3)
            value = value + p.grain * (0.6 * streak + 0.4 * (noise - 0.5))
        if p.vgrad:
            cy = p.cy if isinstance(p, Ell) else (p.y0 + p.y1) / 2
            ry = p.ry if isinstance(p, Ell) else max(abs(p.y1 - p.y0) / 2 + max(p.r0, p.r1), 1)
            value = value + p.vgrad * np.clip((yy - cy) / ry, -1, 1)
        if p.blotch:
            value = value - p.blotch * np.clip(blotches - 0.3, 0, None)
        if p.sheen:
            value = value + p.sheen * spec
        value = value + p.tone
        colours = RAMPS[p.ramp]
        step = np.clip(np.round(value * (len(colours) - 1) + d - 0.2), 0, len(colours) - 1).astype(int)
        out[sel, :3] = colours[step[sel]]
        out[sel, 3] = 255
    # inner contours: a pixel whose neighbour is a clearly nearer part goes dark (much nearer, for the same colour)
    ramp_of = np.array([p.ramp for p in parts])
    edge = np.zeros((h, w), bool)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        nz = np.roll(np.roll(zbuf, dy, 0), dx, 1)
        no = np.roll(np.roll(owner, dy, 0), dx, 1)
        same = ramp_of[np.clip(no, 0, None)] == ramp_of[np.clip(owner, 0, None)]
        edge |= mask & (no >= 0) & (no != owner) & (nz - zbuf > np.where(same, contour * 2.5, contour))
    out[edge, :3] = (out[edge, :3] * 0.45).astype(np.uint8)
    for x, y, ramp, step in glints:
        x, y = int(x), int(y)
        if 0 <= x < w and 0 <= y < h:
            out[y, x, :3] = RAMPS[ramp][step]
            out[y, x, 3] = 255
    return rim(out)


def rim(img):
    m = img[..., 3] > 0
    ring = np.zeros_like(m)
    ring[1:] |= m[:-1]
    ring[:-1] |= m[1:]
    ring[:, 1:] |= m[:, :-1]
    ring[:, :-1] |= m[:, 1:]
    ring &= ~m
    out = img.copy()
    out[ring, :3] = RIM
    out[ring, 3] = 255
    return out
