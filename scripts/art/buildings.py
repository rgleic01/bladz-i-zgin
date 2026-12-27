"""Polish village architecture, painted light-first like pix.py: log walls, thatch and shingle roofs,
wattle fences, palisades, the well with its sweep (żuraw), wayside crosses, graves and the yard's clutter.

Light comes from the upper left. Every painter returns a pix.Canvas (or several); map builders place them.
Shared by every map with buildings (village, gosciniec, miasteczko, pamiec1, ...).
"""
import math

import numpy as np
from scipy import ndimage as ndi

from pix import NAMES, Canvas, fbm

T = 16


def _streaks(h, w, rng, along="y", cell=5):
    """Fibre-like noise: fast across, slow along (straw, wood grain)."""
    if along == "y":
        base = fbm(max(2, h // cell + 2), w, 1.3, rng, 2)
        return np.repeat(base, cell, 0)[:h] if base.shape[0] * cell >= h else np.resize(base, (h, w))
    base = fbm(h, max(2, w // cell + 2), 1.3, rng, 2)
    return np.repeat(base, cell, 1)[:, :w]


# ---- walls ---------------------------------------------------------------------------------------

def log_face(w, seed, door=None, door_open=False, windows=(), lime=False, h=24, ends=True, shutters="paint", herbs=()):
    """The south face of a log house, `h` px tall (a tile and a half): logs on a fieldstone footing,
    notched corners sticking out 3 px. `door`: x of the door's left edge inside w; windows: [(x, lit)].
    Whitewashed walls (lime) keep only faint lines where the logs meet. Returns (canvas, x offset)."""
    rng = np.random.default_rng(seed)
    side = 3 if ends else 0
    c = Canvas(w + side * 2, h)
    grain = ndi.zoom(fbm(h, (w + side * 2) // 6 + 3, 1.2, rng, 2), (1, 6), order=1)[:, :w + side * 2]
    foot = 3
    logs, y = [], 0
    while y < h - foot:
        n = int(rng.integers(3, 5)) if not lime else 4
        logs.append((y, min(y + n, h - foot)))
        y += n
    for i, (y0, y1) in enumerate(logs):
        n = y1 - y0
        for y in range(y0, y1):
            u = (y - y0) / max(1, n - 1)
            for x in range(side, side + w):
                if lime:
                    v = 0.6 - 0.08 * u + (grain[y, x] - 0.5) * 0.08 - 0.08 * (x - side) / w - (0.12 if y == y1 - 1 else 0)
                    c.put(x, y, v, "lime")
                else:
                    v = 0.6 - 0.34 * u + (grain[y, x] - 0.5) * 0.26 - 0.06 * (x - side) / w
                    c.put(x, y, v, "wood")
            if y == y1 - 1 and not lime:
                for x in range(side, side + w):  # the chinking: clay and moss between the logs
                    r = rng.random()
                    c.put(x, y, 0.1 if r < 0.7 else 0.32, "earth" if r < 0.92 else "grass")
        if ends:  # notched corners: alternate logs stick out further, their cut ends catch the light
            reach = side if i % 2 == 0 else side - 1
            for y in range(y0, y1 - (0 if lime else 1)):
                for k in range(reach):
                    c.put(side - 1 - k, y, 0.66 - 0.1 * k - 0.2 * ((y - y0) / n), "wood")
                    c.put(side + w + k, y, 0.3 - 0.06 * k - 0.1 * ((y - y0) / n), "wood")
            c.put(side - reach, y0 + n // 2, 0.84, "bone")
    for y in range(h - foot, h):  # fieldstone footing
        for x in range(side - 1, side + w + 1):
            c.put(x, y, 0.46 - 0.12 * (y - h + foot) + rng.uniform(-0.12, 0.12) - 0.14 * ((x + y * 3) % 6 == 0), "stone")
    for y in range(4):  # the eave's shadow
        c.light[y, :] *= (0.45, 0.6, 0.75, 0.9)[y]
    wy = h // 2 - 4
    for wx, lit in windows:
        window(c, side + wx, wy, lit, rng, shutters)
    for hx in herbs:  # bundles of herbs drying under the eave
        for k in range(6):
            c.put(side + hx + (k % 2), 2 + k, 0.52 - 0.05 * k, "grass" if hx % 3 else "herb")
        c.put(side + hx, 1, 0.3, "wood")
    if door is not None:
        doorway(c, side + door, h, door_open, rng)
    c.outline()
    return c, side


def window(c, x, y, lit, rng, shutters="paint"):
    """A small window, 7×7 in a frame, a cross bar; shutters each side (painted blue, or bare wood)."""
    for yy in range(y - 1, y + 8):
        for xx in range(x - 1, x + 8):
            c.put(xx, yy, 0.64 if yy == y - 1 else 0.2 if yy == y + 7 else 0.36, "wood")
    for yy in range(y, y + 6):
        for xx in range(x, x + 6):
            if lit:
                c.put(xx, yy, 0.55 + 0.32 * (yy - y) / 5 + rng.uniform(-0.05, 0.05), "ember")
            else:
                c.put(xx, yy, 0.1 + (0.22 if xx - x + yy - y < 3 else 0), "water")
    for xx in range(x, x + 6):
        c.put(xx, y + 2, 0.14, "wood")
    for yy in range(y, y + 6):
        c.put(x + 3, yy, 0.14, "wood")
    if shutters:
        for sx, light in ((x - 3, 0.52), (x + 7, 0.32)):
            for yy in range(y - 1, y + 8):
                for xx in range(sx, sx + 2):
                    c.put(xx, yy, light - 0.1 * (yy in (y + 1, y + 5)), shutters)


def doorway(c, x, h, open_, rng):
    """A plank door 10 px wide under a lintel log. Open: a hole, so whoever stands in it shows through
    (the ground paints the inside)."""
    top = max(1, h - 19)
    for yy in range(top, h):
        for xx in range(x, x + 10):
            edge = xx in (x, x + 9)
            if edge:
                c.put(xx, yy, 0.58 if xx == x else 0.2, "wood")
            elif open_:
                c.mask[yy, xx] = False
            else:
                c.put(xx, yy, 0.36 + 0.1 * ((xx - x) % 3 == 1) - 0.14 * ((xx - x) % 3 == 0) + rng.uniform(-0.04, 0.04), "wood")
    for xx in range(x - 2, x + 12):
        c.put(xx, top - 1, 0.7, "wood")
        c.put(xx, top, 0.3, "wood")
    if not open_:
        for yy in (top + 4, h - 5):
            for xx in range(x + 2, x + 6):
                c.put(xx, yy, 0.55, "stone")
        c.put(x + 7, top + 9, 0.8, "stone")


def stone_face(w, seed, windows=(), h=28):
    """Fieldstone wall (the church): rounded grey stones bedded in dark mortar, moss at the foot,
    narrow arched windows, a lime band under the eave."""
    rng = np.random.default_rng(seed)
    c = Canvas(w, h)
    for y in range(h):
        for x in range(w):
            c.put(x, y, 0.16 + rng.uniform(-0.03, 0.03), "stone")
    y = 3
    while y < h:
        rh = int(rng.integers(3, 6))
        x = -int(rng.integers(0, 4))
        while x < w:
            sw = int(rng.integers(4, 9))
            c.ellipse(x + sw / 2, y + rh / 2, sw / 2, rh / 2 + 0.3, "stone", 0.44 + rng.uniform(-0.12, 0.12) - 0.1 * (x > w * 0.8), 0.55)
            x += sw + 1
        y += rh
    for x in range(w):
        for y in range(0, 3):
            c.put(x, y, (0.5, 0.42, 0.26)[y], "lime")
        for y in range(h - 4, h):
            if rng.random() < 0.5 - 0.1 * (h - y):
                c.put(x, y, 0.3 + rng.uniform(0, 0.15), "grass")
    for y in range(3):
        c.light[y, :] *= (0.5, 0.65, 0.8)[y]
    for wx in windows:  # narrow arched window with a deep reveal
        for yy in range(6, 20):
            for xx in range(wx - 1, wx + 6):
                arch = yy < 8 and xx in (wx - 1, wx + 5)
                if arch:
                    continue
                edge = xx in (wx - 1, wx + 5) or yy == 6
                c.put(xx, yy, 0.62 if edge and xx == wx - 1 else 0.3 if edge else 0.1 + 0.1 * (yy < 10), "lime" if edge else "water")
        for xx in range(wx - 2, wx + 7):
            c.put(xx, 20, 0.55, "lime")
    c.outline()
    return c


# ---- roofs ---------------------------------------------------------------------------------------
# Seen from above and the front (3/4 view). Light from the upper left: north and west slopes are lit,
# south and east ones in shade. Forms:
#   hip    four slopes, a short ridge along the length (the inn)
#   ew     two slopes, ridge along the length, boarded ends left and right
#   front  ridge running away from us, a boarded gable facing the road with carved crossed ends (koniki)
FACE_LIGHT = np.array([0.64, 0.56, 0.42, 0.29, 0.47])  # N, W, S, E, gable


def roof(w, h, seed, form="hip", material="thatch", ridge=0.3, gable=None, notch=None, chimney=None, nest=None,
         moss=0.3, soot=0.0, lumpy=0.0, top=0):
    """A roof w×h px; `top` extra px of empty canvas above it (for a turret or a chimney's smoke hood).
    notch: (x0, x1) cut out of the north eave over a door. Returns (canvas, info) where info has the
    chimney top and ridge positions in canvas pixels."""
    rng = np.random.default_rng(seed)
    c = Canvas(w, h + top)
    yy, xx = np.mgrid[0:h, 0:w]
    ry, cx = h * ridge, (w - 1) / 2
    if form == "hip":
        rl = max(4.0, w - h * 1.05)
        half = (w - rl) / 2
        stack = np.stack([yy / ry, xx / half, (h - 1 - yy) / (h - 1 - ry), (w - 1 - xx) / half])
        face, up = stack.argmin(0), np.clip(stack.min(0), 0, 1)
        ridge_line = [(x, int(ry)) for x in range(int(half), int(w - half))]
    elif form == "ew":
        dn, ds = yy / ry, (h - 1 - yy) / (h - 1 - ry)
        face, up = np.where(dn < ds, 0, 2), np.clip(np.minimum(dn, ds), 0, 1)
        ridge_line = [(x, int(ry)) for x in range(2, w - 2)]
    else:  # front
        gh = gable or int(min(w * 0.3, h * 0.45))
        dw, de = xx / cx, (w - 1 - xx) / cx
        face, up = np.where(xx <= cx, 1, 3), np.clip(np.minimum(dw, de), 0, 1)
        apex = h - 1 - gh
        tri = (yy > apex) & (np.abs(xx - cx) < (yy - apex) * cx / gh + 0.5)
        face = np.where(tri, 4, face)
        ridge_line = [(int(round(cx)), y) for y in range(1, apex + 1)]
    tiny = rng.random((h, w))
    patch = fbm(h, w, 9, rng)
    lump = (fbm(h, w, 14, rng) - 0.5) * lumpy
    # weathered thatch goes silver-grey: lighter than the ground, so the roofs read as forms at dusk
    light = FACE_LIGHT[face] * (1.22 if material == "thatch" else 1.0) - (0.06 if material == "thatch" else 0) + 0.12 * up + lump
    # distance from the eave, along the fall line; position across it
    dist = np.choose(face, [yy, xx, h - 1 - yy, w - 1 - xx, yy * 0])
    across = np.choose(face, [xx, yy, xx, yy, xx])
    along_y = (face == 0) | (face == 2) | (face == 4)
    slope = face < 4
    if material == "thatch":
        # combed straw: noise stretched along the fall line (smoothly, so no blocks), rain-darkened runs
        fy = ndi.zoom(fbm(h // 7 + 3, w, 1.2, rng, 2), (7, 1), order=1)[:h, :w]
        fx = ndi.zoom(fbm(h, w // 7 + 3, 1.2, rng, 2), (1, 7), order=1)[:h, :w]
        fibre = np.where(along_y, fy, fx)
        runs = np.where(along_y, ndi.zoom(fbm(4, w, 6, rng, 2), (h / 4 + 0.01, 1), order=1)[:h, :w],
                        ndi.zoom(fbm(h, 4, 6, rng, 2), (1, w / 4 + 0.01), order=1)[:h, :w])
        # soft layers as the thatcher laid them, wavy, plus big soft lumps
        band = 0.06 * np.sin(dist / 5.5 + (patch - 0.5) * 6 + (fibre - 0.5) * 2)
        soft_lumps = (fbm(h, w, 11, rng, 2) - 0.5) * 0.16
        light = light + (fibre - 0.5) * 0.17 + (tiny - 0.5) * 0.06 + (patch - 0.5) * 0.08 + band + soft_lumps - 0.09 * (runs > 0.64)
        # the thick cut eave: a lit roll, then the straw ends, then the dark edge
        bulge = np.select([dist == 0, dist == 1, dist == 2, dist == 3, dist == 4, dist == 5], [-0.34, -0.14, 0.04, 0.18, 0.12, 0.05], 0)
        light = light + bulge * np.where(face == 2, 1.25, 1.0)
        ends = (dist <= 2) & (((across + (tiny * 3).astype(int)) % 3) == 0)
        light = light - 0.12 * ends
        name = "thatch"
    elif material == "tile":  # ceramic tiles (dachówka): rows of round-ended tiles, each lit along its curve
        row = dist // 4
        k = dist % 4
        across_s = across + (row % 2) * 2
        u = (across_s % 4) / 3.0
        curve = 0.1 * np.cos((u - 0.3) * math.pi)
        weather = (np.abs(np.sin((across_s // 4) * 78.233 + row * 12.9898 + seed) * 43758.5453) % 1 - 0.5) * 0.12
        lip = np.select([k == 3, k == 2, k == 1, k == 0], [-0.2, 0.02, 0.06, 0.04], 0)
        light = light * 0.92 + curve + lip + weather + (tiny - 0.5) * 0.05 + (patch - 0.5) * 0.08 - 0.22 * (dist == 0)
        name = "rust"
    else:  # shingle (gont): rows of narrow boards of uneven width, staggered
        row = dist // 3
        k = dist % 3
        width = 3 + (np.abs(np.sin(row * 12.9898 + seed) * 43758.5453) % 1 * 3).astype(int)
        cell = (across + row * 2) // width
        weather = (np.abs(np.sin(cell * 78.233 + row * 12.9898 + seed) * 43758.5453) % 1 - 0.5) * 0.1
        seam = ((across + row * 2) % width == 0) & (k < 2)
        light = light + weather + np.select([k == 2, k == 1, k == 0], [0.04, 0.0, -0.15], 0) - 0.06 * seam + (tiny - 0.5) * 0.05 + (patch - 0.5) * 0.08
        light = light + 0.08 * (dist <= 1) - 0.25 * (dist == 0)
        name = "wood"
    for y in range(h):
        for x in range(w):
            if slope[y, x]:
                c.put(x, y + top, float(np.clip(light[y, x], 0.03, 0.9)), name)
    # moss and lichen: clumps on the shaded slopes, low down and along edges, each with a dark underside
    clump = fbm(h, w, 7, rng)
    m = slope & (clump + (patch - 0.5) * 0.5 + (tiny - 0.5) * 0.12 > 1 - moss * 0.32) & (up < 0.6) & ((face >= 2) | (dist < 8)) & (dist > 1)
    under = m & ~np.roll(m, -1, 0)
    lit_top = m & ~np.roll(m, 1, 0)
    for mask_, v in ((m, None), (under, 0.12), (lit_top, 0.55)):
        mm = np.pad(mask_, ((top, 0), (0, 0)))
        c.ramp[mm] = NAMES.index("grass" if material == "thatch" else "cabbage")
        c.light[mm] = np.clip((c.light[mm] - 0.06) if v is None else v, 0.05, 0.7)
    if soot:
        s = np.pad((fbm(h, w, 6, rng) > 1 - soot) & slope & (up > 0.2), ((top, 0), (0, 0)))
        c.light[s] *= 0.55
    for x in range(w):  # the dark gap under the front eave
        if slope[h - 1, x]:
            c.put(x, top + h - 1, 0.04, name)
    if material == "thatch":  # the back eave is ragged: straw ends of uneven length
        for x in range(1, w - 1):
            if slope[0, x] and tiny[1, x] < 0.35:
                c.mask[top, x] = False
            elif slope[0, x]:
                c.put(x, top, 0.78, name)
    # the ridge
    for x, y in ridge_line:
        if form == "front":
            for d, v in ((-1, 0.72), (0, 0.5), (1, 0.26)):
                c.put(x + d, top + y, v + (tiny[y, x] - 0.5) * 0.12, name)
        else:
            for d, v in ((-1, 0.74), (0, 0.5), (1, 0.26)):
                c.put(x, top + y + d, v + (tiny[y, x] - 0.5) * 0.12, name)
            if material == "thatch" and form == "hip" and x % 9 == 4:  # sticks crossed over the ridge (kozły)
                c.put(x, top + y - 2, 0.35, "wood"), c.put(x + 1, top + y - 3, 0.62, "wood")
                c.put(x + 1, top + y - 2, 0.2, "wood"), c.put(x, top + y - 3, 0.5, "wood")
    if form == "ew":  # boarded ends
        for y in range(h):
            for x, v in ((0, 0.66), (1, 0.46), (w - 2, 0.3), (w - 1, 0.14)):
                c.put(x, top + y, v - 0.1 * (y > ry), "wood")
        for x, sgn in ((1, -1), (w - 2, 1)):  # carved ends crossing over the ridge
            c.line(x, top + ry + 1, x + sgn * 4, top + ry - 5, 1.4, 1, "wood", 0.62 if sgn < 0 else 0.4)
    if form == "front":
        gable_face(c, w, h, top, cx, h - 1 - gh, gh, rng)
    if material == "thatch" and form != "front":  # thatch rounds over at the corners
        r = 7
        for cy_, cx_ in ((r, r), (r, w - 1 - r), (h - 1 - r, r), (h - 1 - r, w - 1 - r)):
            for y in range(h):
                for x in range(w):
                    if (y < r if cy_ == r else y > h - 1 - r) and (x < r if cx_ == r else x > w - 1 - r):
                        if (y - cy_) ** 2 + (x - cx_) ** 2 > r * r:
                            c.mask[top + y, x] = False
    info = {"ridge": ridge_line, "top": top}
    if chimney is not None:
        cy_ = ry if form != "front" else int(h * 0.35)
        info["chimney"] = clay_chimney(c, chimney, int(cy_) + top, rng, soot > 0)
    if nest is not None:
        stork_nest(c, nest, int(ry) + top, rng)
    if notch:
        x0, x1 = notch
        for x in range(x0, x1):
            for y in range(0, 8):
                c.mask[top + y, x] = False
        for x in range(x0 - 1, x1 + 1):
            c.put(x, top + 8, 0.7, name), c.put(x, top + 9, 0.42, name)
        for y in range(0, 9):
            c.put(x0 - 1, top + y, 0.64, name), c.put(x1, top + y, 0.16, name)
    return c, info


def gable_face(c, w, h, top, cx, apex, gh, rng):
    """The boarded gable facing the road: vertical boards, a carved sun (słoneczko) with a dark vent in its
    middle, barge boards crossing at the top into a pair of carved horse heads (koniki)."""
    for y in range(apex + 1, h):
        half = (y - apex) * cx / gh
        for x in range(int(np.ceil(cx - half)), int(cx + half) + 1):
            seam = (x - int(cx)) % 4 == 0
            v = 0.56 - 0.18 * seam + 0.05 * ((y + x * 3) % 11 == 0) + rng.uniform(-0.04, 0.04) - 0.06 * (x > cx)
            v -= 0.24 * max(0, 1 - (y - apex) / 6)  # under the ridge's overhang
            c.put(x, top + y, v, "wood")
    sy = apex + gh * 0.55  # the sun: rays carved round a vent
    for k in range(12):
        a = math.pi * k / 11
        for r in range(3, 8):
            c.put(cx + math.cos(a) * r, top + sy - math.sin(a) * r * 0.9, 0.74 if k < 6 else 0.62, "bone")
    for x in range(int(cx - 2), int(cx + 3)):
        for y in range(int(sy - 2), int(sy + 1)):
            c.put(x, top + y, 0.05, "wood")
    for y in range(h - 3, h):  # tie beam
        for x in range(1, w - 1):
            c.put(x, top + y, 0.62 if y == h - 3 else 0.3, "wood")
    for k in range(gh + 8):  # barge boards, running past the apex into the koniki
        y = h - 1 - k
        for side, v in ((-1, 0.76), (1, 0.42)):
            x = cx + side * (cx - k * cx / gh)
            c.put(x, top + y, v, "wood"), c.put(x - side, top + y, v - 0.2, "wood"), c.put(x + side, top + y, v - 0.32, "wood")
    for side in (-1, 1):  # horse heads: neck, head, ear
        hx, hy = cx - side * 7, top + apex - 7
        for d in range(3):
            c.put(hx - side * d, hy - d * 0.5, 0.78 if side < 0 else 0.5, "wood")
        c.put(hx - side * 3, hy - 1, 0.8 if side < 0 else 0.52, "wood"), c.put(hx - side * 3, hy, 0.6, "wood")
        c.put(hx - side * 2, hy - 2, 0.7, "wood")


def clay_chimney(c, x, ry, rng, sooty=False):
    """A short whitewashed clay chimney on the ridge, its top blackened. Returns its top centre (x, y)."""
    for y in range(ry - 7, ry + 2):
        for xx in range(x, x + 6):
            v = (0.5 if xx < x + 2 else 0.3) - 0.06 * (y - ry + 7) / 9 + rng.uniform(-0.04, 0.04)
            c.put(xx, y, v - (0.18 if y < ry - 3 else 0), "stone" if sooty else "earth")
    for xx in range(x - 1, x + 7):
        c.put(xx, ry - 8, 0.06, "bark"), c.put(xx, ry - 7, 0.22, "bark")
    return (x + 3, ry - 8)


def stork_nest(c, x, ry, rng):
    """An empty stork's nest (the storks left in August) on a cart wheel on the ridge."""
    for k in range(80):
        a, r = rng.uniform(0, 2 * math.pi), math.sqrt(rng.random()) * 6
        px, py = x + math.cos(a) * r * 1.2, ry - 2 + math.sin(a) * r * 0.7
        c.put(px, py, 0.25 + 0.4 * (math.sin(a) < 0) + rng.uniform(-0.1, 0.1), "wood")
    for k in range(18):
        a = rng.uniform(math.pi, 2 * math.pi)
        c.put(x + math.cos(a) * 7, ry - 2 + math.sin(a) * 4.2, 0.65, "thatch")
    c.ellipse(x, ry - 3, 3.2, 1.6, "earth", 0.08, 0.1)


# ---- fences and palisades ------------------------------------------------------------------------

def wattle_ew(w, seed, h=12, broken=False):
    """A woven hazel fence along a row: stakes every few pixels, withies woven over and under."""
    rng = np.random.default_rng(seed)
    c = Canvas(w, h + 3)
    stakes = list(range(1, w, int(rng.integers(5, 8))))
    for i, sx in enumerate(stakes):
        top = int(rng.integers(0, 3))
        for y in range(top, h + 2):
            c.put(sx, y, 0.6, "wood"), c.put(sx + 1, y, 0.3, "wood")
    for band in range(3):
        y0 = 3 + band * 3
        for x in range(w):
            if broken and 0.4 * w < x < 0.55 * w and band == 2:
                continue
            k = (x + band * 3) // 6
            wave = 1 if k % 2 else 0
            light = 0.5 + 0.18 * wave - 0.12 * band + rng.uniform(-0.06, 0.06)
            c.put(x, y0 + wave, light, "wood"), c.put(x, y0 + wave + 1, light - 0.22, "wood")
    c.outline()
    return c


def wattle_ns(seed, h=16, rise=7):
    """A woven fence running down the map: its lit west face seen at a slant, stakes poking up."""
    rng = np.random.default_rng(seed)
    c = Canvas(6, h + rise)
    for y in range(h + rise):
        u = y / (h + rise)
        weave = ((y // 3) % 2)
        c.put(1, y, 0.55 + 0.12 * weave + rng.uniform(-0.05, 0.05), "wood")
        c.put(2, y, 0.42 + 0.12 * (1 - weave), "wood")
        c.put(3, y, 0.2, "wood")
    for sy in range(0, h + rise, 6):
        top = sy - 2
        for y in range(top, top + 4):
            c.put(2, y, 0.68, "wood"), c.put(3, y, 0.3, "wood")
    c.outline()
    return c


def palisade_ew(w, seed, h=30):
    """Sharpened stakes side by side, lashed with withies: the village's north wall. Uneven heights, a
    pale point on each, now and then a fresh replacement stake."""
    rng = np.random.default_rng(seed)
    c = Canvas(w, h)
    x = 0
    while x < w:
        sw = int(rng.integers(4, 7))
        top = int(rng.integers(0, 6))
        fresh = rng.random() < 0.12
        for y in range(top, h):
            u = (y - top) / (h - top)
            for k in range(sw):
                tip = y - top < 5
                if tip and abs(k - (sw - 1) / 2) > (y - top) * 0.6:
                    continue
                v = 0.6 - 0.46 * k / max(1, sw - 1) - 0.22 * u + rng.uniform(-0.04, 0.04) + (0.14 if fresh else 0)
                c.put(x + k, y, v + (0.18 if tip and k < sw / 2 else 0), "bone" if tip and fresh else "wood")
        x += sw
    for y in (int(h * 0.38), int(h * 0.72)):  # the lashing
        for xx in range(w):
            c.put(xx, y, 0.42 if xx % 3 else 0.2, "earth"), c.put(xx, y + 1, 0.16, "earth")
    for xx in range(w):  # damp and moss at the foot
        for y in range(h - 4, h):
            if rng.random() < 0.35:
                c.put(xx, y, 0.22 + rng.uniform(0, 0.12), "grass")
    c.outline()
    return c


def palisade_ns(seed, h=30, per_tile=3):
    """A palisade running down the map, one tile's worth, seen edge on from the west: a strip of round
    stakes, each a step lower, so their points make a saw-tooth."""
    rng = np.random.default_rng(seed)
    c = Canvas(16, T + h)
    for i in range(per_tile):
        base = T + h - 1 - (per_tile - 1 - i) * (T // per_tile)
        top = base - h + int(rng.integers(0, 4))
        for y in range(top, base + 1):
            u = (y - top) / max(1, base - top)
            for k in range(10):
                if y - top < 5 and abs(k - 4.5) > (y - top) * 0.95:
                    continue
                v = 0.66 - 0.52 * (k / 9) ** 0.8 - 0.18 * u + rng.uniform(-0.04, 0.04)
                c.put(3 + k, y, v + (0.12 if y - top < 5 and k < 5 else 0), "wood")
        lash = top + int(h * 0.38)
        for k in range(10):
            c.put(3 + k, lash, 0.4, "earth"), c.put(3 + k, lash + 1, 0.16, "earth")
    c.outline()
    return c


# ---- the well, crosses, graves ------------------------------------------------------------------

def well_zuraw(seed):
    """A log-framed well with its sweep: a forked post, the long arm high over the well, the pole and bucket
    hanging down into it, a stone lashed to the short arm. Feet at the bottom centre of the well."""
    rng = np.random.default_rng(seed)
    w, h = 60, 64
    c = Canvas(w, h)
    cx, base = 38, h - 1  # the well's centre and foot
    # the curb: a square of logs with dark water inside
    for y in range(base - 12, base + 1):
        for x in range(cx - 8, cx + 8):
            inner = cx - 5 <= x < cx + 5 and base - 10 <= y < base - 5
            if inner:
                c.put(x, y, 0.08 + 0.2 * (x + y < cx + base - 15), "water")
            else:
                rim = y < base - 9 or y >= base - 5
                v = (0.66 if x < cx - 4 else 0.4) - (0.12 if y > base - 5 else 0) + rng.uniform(-0.06, 0.06)
                c.put(x, y, v if rim else v - 0.08, "wood")
    for y in range(base - 4, base + 1):
        for x in range(cx - 8, cx + 8):
            c.put(x, y, 0.42 - 0.07 * (y - base + 4) + 0.12 * ((x - cx) % 5 == 0) - 0.14 * (x > cx + 4), "wood")
    # the forked post
    px = cx - 15
    c.line(px, base, px, base - 30, 3, 2.4, "wood", 0.5)
    c.line(px, base - 30, px - 2, base - 35, 1.4, 1, "wood", 0.55)
    c.line(px + 1, base - 30, px + 3, base - 35, 1.4, 1, "wood", 0.4)
    # a lantern on a peg: the one warm light in the square
    c.line(px + 1, base - 26, px + 4, base - 26, 1, 1, "wood", 0.5)
    c.line(px + 4, base - 26, px + 4, base - 24, 1, 1, "stone", 0.3)
    for y in range(base - 24, base - 17):
        for x in range(px + 2, px + 7):
            frame = x in (px + 2, px + 6) or y in (base - 24, base - 18)
            c.put(x, y, (0.5 if x < px + 4 else 0.25) if frame else 0.92 - 0.06 * (y - base + 23), "stone" if frame else "ember")
    for x in range(px + 3, px + 6):
        c.put(x, base - 25, 0.4, "stone")
    # the arm: pivot at the fork; short end down-left with its stone, long end high over the well
    pivot = (px, base - 32)
    tip = (cx + 3, 3)
    tail = (px - 12, base - 22)
    c.line(tail[0], tail[1], tip[0], tip[1], 2.2, 1.2, "wood", 0.6)
    c.ellipse(tail[0] + 1, tail[1] + 2, 3.2, 2.6, "stone", 0.5, 0.5)
    c.line(tail[0] + 1, tail[1] - 1, tail[0] + 1, tail[1] + 1, 1, 1, "earth", 0.4)
    # the pole straight down to the bucket, just above the curb
    for y in range(tip[1], base - 15):
        c.put(tip[0], y, 0.55, "wood"), c.put(tip[0] + 1, y, 0.25, "wood")
    for y in range(base - 17, base - 12):
        for x in range(tip[0] - 2, tip[0] + 4):
            c.put(x, y, (0.6 if x < tip[0] + 1 else 0.3) - 0.05 * (y - base + 17), "wood")
    for x in range(tip[0] - 2, tip[0] + 4):
        c.put(x, base - 15, 0.6, "stone")
    c.outline()
    return c


def wayside_cross(seed):
    """Boża Męka: a tall wooden cross with a little tin roof over the crossing and a pale carved figure."""
    rng = np.random.default_rng(seed)
    c = Canvas(26, 44)
    x = 13
    c.line(x, 43, x, 6, 3, 3, "wood", 0.5)
    c.line(x - 9, 15, x + 9, 15, 2.6, 2.6, "wood", 0.55)
    for y in range(2, 8):  # the roof over the crossing, then the tin
        half = 3 + (y - 2) * 1.4
        for xx in range(int(x - half), int(x + half) + 1):
            c.put(xx, y, 0.66 - 0.36 * (xx - x + half) / (2 * half) + 0.1 * (y == 7), "stone")
    c.ellipse(x, 20, 1.6, 4.5, "bone", 0.62, 0.4)  # the figure
    c.ellipse(x, 14.5, 1.4, 1.5, "bone", 0.7, 0.3)
    c.line(x - 6, 15, x + 6, 15, 1, 1, "bone", 0.55)
    for k in range(14):  # a faded ribbon and a bunch of dry flowers tied on
        c.put(x + 2 + (k % 3), 24 + k // 3 * 2, 0.4 + 0.1 * (k % 2), "herb" if k < 8 else "rust")
    for xx in range(x - 4, x + 5):
        c.put(xx, 42, 0.4, "stone"), c.put(xx, 43, 0.2, "stone")
    c.outline()
    return c


def grave(kind, seed):
    """A village grave: a low mound and a wooden cross. kinds: plain, roofed, leaning, wreath, broken, scraped."""
    rng = np.random.default_rng(seed)
    c = Canvas(20, 30)
    c.ellipse(10, 26, 7.5, 3.4, "earth", 0.36, 0.34, 0.25, rng)
    for _ in range(10):
        c.put(rng.uniform(3, 17), rng.uniform(23, 29), rng.uniform(0.3, 0.55), "grass")
    lean = {"leaning": 3.5, "broken": 0}.get(kind, rng.uniform(-0.8, 0.8))
    top = 13 if kind == "broken" else 4
    c.line(10, 26, 10 + lean, top, 2.2, 2, "wood", 0.5)
    if kind != "broken":
        bar = top + 5
        c.line(5 + lean * 0.7, bar, 15 + lean * 0.7, bar - 0.5, 2, 2, "wood", 0.55)
    else:
        c.put(9, top - 1, 0.7, "wood"), c.put(11, top, 0.3, "wood")
        c.line(13, 26, 18, 23, 1.6, 1.4, "wood", 0.4)  # its arm lies in the grass
    if kind == "roofed":
        for y in range(top - 3, top):
            for xx in range(int(10 - 2 - (y - top + 3)), int(10 + 3 + (y - top + 3))):
                c.put(xx, y, 0.6 - 0.1 * (xx > 10), "wood")
    if kind == "wreath":
        for a in np.linspace(0, 2 * math.pi, 16, endpoint=False):
            c.put(10 + math.cos(a) * 3, 15 + math.sin(a) * 3, 0.5 + 0.2 * (math.cos(a) < 0), "rust")
    if kind == "scraped":
        for y in range(13, 19):
            for xx in range(8, 13):
                c.put(xx, y, 0.42 + rng.uniform(-0.04, 0.04), "wood")
        for k in range(5):  # scratch marks where the name was
            c.put(8.5 + k, 15 + (k % 2), 0.78, "bone")
    c.outline()
    return c


def candle_stone(seed):
    c = Canvas(10, 14)
    rng = np.random.default_rng(seed)
    c.ellipse(5, 11, 4.4, 2.6, "stone", 0.42, 0.45, 0.2, rng)
    c.line(5, 10, 5, 5, 2, 2, "bone", 0.75)
    c.put(5, 3, 0.95, "ember"), c.put(5, 2, 0.8, "ember"), c.put(4, 4, 0.7, "ember")
    c.outline()
    return c


# ---- yard clutter --------------------------------------------------------------------------------

def woodpile(seed, w=18, rows=3, roof=False):
    rng = np.random.default_rng(seed)
    c = Canvas(w, rows * 4 + 6)
    for r in range(rows):
        y = c.h - 3 - r * 4
        x = 1 + (r % 2) * 2
        while x < w - 2:
            c.ellipse(x + 1.5, y, 1.9, 1.9, "wood", 0.55 + rng.uniform(-0.1, 0.1), 0.4)
            c.put(x + 1, y - 1, 0.85, "bone")
            x += 4
    if roof:
        for y in range(0, 3):
            for x in range(-1, w + 1):
                c.put(x, y, 0.62 - 0.2 * y, "wood")
    c.outline()
    return c


def barrel(seed, w=12, h=14):
    rng = np.random.default_rng(seed)
    c = Canvas(w, h)
    c.ellipse(w / 2, h / 2 + 1, w / 2 - 0.5, h / 2 - 1, "wood", 0.48, 0.5)
    for y in (3, h - 4):
        for x in range(1, w - 1):
            c.put(x, y, 0.62 if x < w / 2 else 0.4, "stone")
    c.ellipse(w / 2, 3, w / 2 - 1.5, 1.6, "wood", 0.32 + rng.uniform(0, 0.15), 0.2)
    c.outline()
    return c


def sack(seed):
    c = Canvas(12, 13)
    c.ellipse(6, 8, 5, 4.5, "bone", 0.42, 0.5)
    c.ellipse(6, 3.5, 2, 2, "bone", 0.5, 0.4)
    c.outline()
    return c


def chopping_anvil(seed, hot=True):
    """The smith's anvil on its stump, a bar glowing on it, a quench tub beside."""
    c = Canvas(28, 22)
    c.ellipse(10, 18, 6, 3.4, "wood", 0.45, 0.4)
    c.line(10, 19, 10, 12, 9, 9, "wood", 0.42)
    for y in range(7, 11):
        for x in range(3 + (y == 7), 18 - (y == 10) * 2):
            c.put(x, y, 0.62 - 0.1 * (y - 7) - 0.15 * (x > 14), "stone")
    for x in range(1, 4):
        c.put(x, 8, 0.55, "stone")
    if hot:
        for x in range(7, 14):
            c.put(x, 6, 0.75 + 0.2 * (x == 10), "ember")
    c.ellipse(23, 16, 4.4, 5, "wood", 0.4, 0.4)
    c.ellipse(23, 12.5, 3.4, 1.5, "water", 0.3, 0.3)
    c.outline()
    return c


def tool_rack(seed):
    """Scythe, pitchfork and flail leaning on a rail."""
    c = Canvas(22, 30)
    c.line(2, 29, 2, 12, 2, 2, "wood", 0.5), c.line(19, 29, 19, 12, 2, 2, "wood", 0.4)
    c.line(1, 13, 21, 13, 1.6, 1.6, "wood", 0.55)
    c.line(6, 29, 9, 2, 1.2, 1, "wood", 0.55)  # scythe
    for k in range(9):
        c.put(9 + k, 2 + k * 0.25, 0.85 - k * 0.03, "stone")
    c.line(13, 29, 13, 4, 1.2, 1, "wood", 0.5)  # pitchfork
    for d in (-2, 0, 2):
        c.line(13 + d, 4, 13 + d, 0, 1, 1, "stone", 0.6)
    c.line(16, 29, 17, 8, 1.2, 1, "wood", 0.45)  # flail
    c.line(17, 8, 15, 3, 1.6, 1.6, "wood", 0.6)
    c.outline()
    return c


def notice_board(seed):
    rng = np.random.default_rng(seed)
    c = Canvas(22, 26)
    for x in (3, 18):
        c.line(x, 25, x, 3, 2, 2, "wood", 0.5 if x == 3 else 0.35)
    for y in range(4, 15):
        for x in range(2, 20):
            c.put(x, y, 0.42 + 0.08 * (y % 4 == 0) - 0.1 * (x > 16) + rng.uniform(-0.04, 0.04), "wood")
    for y in range(1, 4):  # a little roof
        for x in range(0, 22):
            c.put(x, y, 0.62 - 0.14 * y, "wood")
    for px, py, pw, ph in ((4, 6, 5, 6), (10, 5, 6, 4), (11, 10, 4, 4), (16, 8, 3, 5)):
        for y in range(py, py + ph):
            for x in range(px, px + pw):
                c.put(x, y, 0.7 - 0.08 * (y - py) / ph + rng.uniform(-0.04, 0.04), "bone")
        c.put(px + 1, py + 1, 0.3, "bone"), c.put(px + 2, py + 1, 0.3, "bone")
        c.put(px + pw // 2, py, 0.2, "herb")
    c.outline()
    return c


def tavern_sign(seed):
    """A pole with a wiecha: the bundle of green branches that says beer is sold here."""
    rng = np.random.default_rng(seed)
    c = Canvas(20, 40)
    c.line(6, 39, 6, 4, 2.4, 2, "wood", 0.5)
    c.line(6, 6, 15, 6, 1.6, 1.4, "wood", 0.55)
    for k in range(70):
        a, r = rng.uniform(0, 2 * math.pi), math.sqrt(rng.random())
        x, y = 15 + math.cos(a) * r * 3.6, 13 + math.sin(a) * r * 5.6
        c.put(x, y, 0.3 + 0.4 * (math.cos(a) < 0) + rng.uniform(-0.1, 0.1), "spruce" if k % 4 else "rust")
    c.line(15, 6, 15, 8, 1, 1, "earth", 0.4)
    c.outline()
    return c


def table_benches(seed, w=44):
    """An outdoor table with two benches (the tavern's)."""
    c = Canvas(w, 18)
    for y in range(4, 9):
        for x in range(2, w - 2):
            c.put(x, y, 0.62 - 0.05 * (y - 4) - 0.12 * (x > w - 6) + 0.06 * ((x * 7) % 11 == 0), "wood")
    for x in (4, w - 6):
        c.line(x, 9, x, 13, 2, 2, "wood", 0.3)
    for y0 in (0, 13):
        for x in range(4, w - 4):
            c.put(x, y0, 0.55, "wood"), c.put(x, y0 + 1, 0.28, "wood")
    c.put(10, 3, 0.8, "bone"), c.put(11, 3, 0.6, "bone")
    c.put(w - 14, 3, 0.5, "rust"), c.put(w - 13, 3, 0.4, "rust")
    c.outline()
    return c


def cabbage(seed):
    rng = np.random.default_rng(seed)
    c = Canvas(10, 9)
    for k in range(7):
        a = k / 7 * 2 * math.pi + rng.uniform(-0.2, 0.2)
        c.ellipse(5 + math.cos(a) * 2.6, 5 + math.sin(a) * 1.8, 2.4, 1.8, "cabbage", 0.35 + 0.15 * (math.cos(a) < 0), 0.4)
    c.ellipse(5, 4.5, 2.4, 2.2, "cabbage", 0.58, 0.4)
    c.outline()
    return c


def sprouts(seed):
    rng = np.random.default_rng(seed)
    c = Canvas(12, 8)
    for x in range(1, 11, 3):
        for k in range(int(rng.integers(3, 6))):
            c.put(x + (k % 2), 7 - k, 0.3 + 0.1 * k, "grass")
    return c


def pots_on_stakes(seed):
    """Clay pots drying upside down on the fence stakes."""
    c = Canvas(16, 14)
    for x, y in ((3, 6), (9, 4), (13, 7)):
        c.ellipse(x, y, 2.6, 2.4, "rust", 0.5, 0.5)
        c.line(x, y + 2, x, 13, 1, 1, "wood", 0.4)
    c.outline()
    return c


def jars(seed, pale=False):
    c = Canvas(14, 14)
    for x, y, r in ((4, 9, 3.4), (9, 10, 3.0), (7, 6, 2.6)):
        c.ellipse(x, y, r, r * 1.05, "bone" if pale else "rust", 0.46, 0.5)
        c.put(x, y - r, 0.1, "earth")
    c.outline()
    return c


def bed(seed, w=14, h=26):
    """A wooden bed with a striped woollen blanket and a straw pillow."""
    c = Canvas(w, h)
    for y in range(h):
        for x in range(w):
            frame = x in (0, w - 1) or y in (0, h - 1)
            if frame:
                c.put(x, y, 0.55 if x == 0 or y == 0 else 0.25, "wood")
            elif y < 7:
                c.put(x, y, 0.62, "thatch")
            else:
                stripe = ((y - 7) // 3) % 3
                c.put(x, y, [0.5, 0.36, 0.62][stripe] - 0.12 * (x > w - 4), ["herb", "wood", "bone"][stripe])
    c.outline()
    return c


def chest(seed, painted=True):
    """A painted dowry chest (skrzynia malowana)."""
    c = Canvas(16, 12)
    for y in range(2, 12):
        for x in range(1, 15):
            c.put(x, y, (0.42 if y > 4 else 0.6) - 0.12 * (x > 12), "paint" if painted else "wood")
    for x, y in ((4, 7), (11, 7)):
        c.put(x, y, 0.6, "herb"), c.put(x + 1, y, 0.5, "herb"), c.put(x, y - 1, 0.6, "ember")
    for x in range(1, 15):
        c.put(x, 4, 0.2, "wood")
    c.outline()
    return c


def table(seed, w=30, h=14, benches=True):
    c = Canvas(w, h)
    for y in range(3, h - 3):
        for x in range(2, w - 2):
            c.put(x, y, 0.58 - 0.04 * (y - 3) + 0.06 * ((x * 5 + y) % 9 == 0) - 0.1 * (x > w - 5), "wood")
    if benches:
        for y0 in (0, h - 2):
            for x in range(3, w - 3):
                c.put(x, y0, 0.5, "wood"), c.put(x, y0 + 1, 0.25, "wood")
    c.put(8, 5, 0.85, "bone"), c.put(9, 5, 0.6, "bone"), c.put(w - 9, 6, 0.55, "rust")
    c.outline()
    return c


def shelf(seed):
    c = Canvas(16, 18)
    for y in (4, 10, 16):
        for x in range(1, 15):
            c.put(x, y, 0.55, "wood"), c.put(x, y + 1, 0.25, "wood")
    for x, y, r in ((4, 2.5, 1.8), (9, 2.5, 2), (5, 8.5, 2), (11, 8.5, 1.6), (8, 14.5, 2)):
        c.ellipse(x, y, r, r, "rust" if x % 2 else "bone", 0.5, 0.4)
    c.outline()
    return c


def stool(seed):
    c = Canvas(8, 8)
    c.ellipse(4, 3, 3.4, 2, "wood", 0.55, 0.3)
    c.line(2, 4, 2, 7, 1, 1, "wood", 0.3), c.line(6, 4, 6, 7, 1, 1, "wood", 0.3)
    return c


def cradle(seed, child=False):
    """An old wooden cradle on rockers, heaped with dried herbs (the herbwoman's, in Powrót), or with the child asleep
    in it under a blanket (Pamięć II). Seen from above and the front: the rim a light frame, the near side boards, the
    rockers curling out at the ends."""
    rng = np.random.default_rng(seed)
    c = Canvas(16, 13)
    for x in range(0, 16):  # the rockers, curled up at the ends
        c.put(x, 12 - (x in (0, 15)), 0.34, "wood")
    for y in range(7, 12):  # the near side: two boards
        for x in range(2, 14):
            c.put(x, y, (0.52 if y < 9 else 0.4) - 0.1 * (x > 11) + 0.12 * (x == 2), "wood")
    for x in range(2, 14):
        c.put(x, 9, 0.24, "wood")
    for y in range(1, 7):  # the inside, seen over the rim
        for x in range(3, 13):
            c.put(x, y, 0.16, "wood")
    for x in range(2, 14):  # the rim: far edge and near edge, the left one worn pale by a hand
        c.put(x, 1, 0.5, "wood"), c.put(x, 7, 0.74 if x < 6 else 0.6, "wood")
    for y in range(1, 8):
        c.put(2, y, 0.72, "wood"), c.put(13, y, 0.42, "wood")
    if child:  # a woollen blanket to the chin, a small round head on a linen pillow
        c.ellipse(6, 3.6, 2.3, 1.8, "bone", 0.7, 0.3)
        c.ellipse(6, 3.8, 1.5, 1.4, "skin", 0.6, 0.35)
        c.put(5, 3, 0.3, "wood"), c.put(6, 3, 0.35, "wood")  # hair
        for y in range(3, 7):
            for x in range(8, 13):
                c.put(x, y, 0.5 - 0.06 * (y - 3) + 0.08 * ((x + y) % 3 == 0), "herb")
        c.outline()
        return c
    for _ in range(22):  # dried bunches heaped inside, a few over the rim
        x, y = rng.uniform(4, 12), rng.uniform(1.5, 6)
        name = ("grass", "thatch", "cabbage")[int(rng.integers(3))]
        c.ellipse(x, y, rng.uniform(0.8, 1.5), rng.uniform(0.7, 1.1), name, rng.uniform(0.36, 0.6), 0.3)
    c.outline()
    return c


def wall_shelf(seed):
    """A short board on two pegs, hung on a log wall (the toy stands on it)."""
    c = Canvas(14, 8)
    for x in range(1, 13):
        c.put(x, 5, 0.58, "wood"), c.put(x, 6, 0.28, "wood")
    for x in (3, 10):
        c.put(x, 7, 0.3, "wood")
    c.put(10, 3, 0.5, "bone"), c.put(10, 4, 0.42, "bone"), c.put(11, 4, 0.36, "rust")  # a little pot
    c.outline()
    return c


def toy_horse(seed):
    """The little wooden horse the silent man carved (Pamięć I): pale limewood, a dark eye, on the shelf."""
    c = Canvas(8, 7)
    body = [
        "....HH..",
        "...HHHh.",
        "HHHHHh..",
        "HHHHHh..",
        ".h..h...",
        ".h..h...",
    ]
    for y, row in enumerate(body):
        for x, ch in enumerate(row):
            if ch != ".":
                c.put(x, y, 0.82 if ch == "H" else 0.55, "thatch")
    c.put(5, 0, 0.2, "wood")  # the eye
    c.put(0, 1, 0.5, "thatch")  # the tail
    c.outline()
    return c


def strongbox(seed):
    c = Canvas(16, 12)
    for y in range(2, 12):
        for x in range(1, 15):
            c.put(x, y, 0.36 - 0.1 * (x > 12) + 0.18 * (y == 2), "wood")
    for x in (1, 7, 14):
        for y in range(2, 12):
            c.put(x, y, 0.55, "stone")
    c.put(7, 6, 0.85, "ember")
    c.outline()
    return c


def haystack(seed, w=30, h=34):
    """A stóg: hay piled round a tall pole, raked smooth on top, darker and greener near the ground."""
    rng = np.random.default_rng(seed)
    c = Canvas(w, h)
    cx = w / 2
    for y in range(4, h):
        u = (y - 4) / (h - 5)
        half = (w / 2 - 1) * min(1, 0.25 + u * 1.4) * (1 - 0.15 * max(0, u - 0.8) / 0.2)
        for x in range(int(cx - half), int(cx + half) + 1):
            nx = (x - cx) / max(1, half)
            v = 0.62 - 0.36 * nx - 0.1 * u + rng.uniform(-0.08, 0.08)
            c.put(x, y, v, "thatch")
    for y in range(0, 6):
        c.put(cx, y, 0.5, "wood")
    c.outline()
    return c


def beehive(seed):
    """A log hive (kłoda) standing upright, a little roof of boards, a dark entrance."""
    c = Canvas(12, 22)
    c.line(6, 21, 6, 6, 8, 8, "wood", 0.46)
    for y in range(2, 6):
        for x in range(0, 12):
            c.put(x, y, 0.62 - 0.12 * (y - 2), "wood")
    c.ellipse(6, 13, 1.4, 1.8, "earth", 0.02, 0.05)
    c.outline()
    return c


def hen(seed, frame, colour="bone"):
    """A small hen; frames: 0 standing, 1 pecking, 2 head up, 3 scratching."""
    c = Canvas(10, 9)
    c.ellipse(5, 5, 3.4, 2.6, colour, 0.55, 0.5)
    tail = (1.5, 2.5)
    c.put(tail[0], tail[1], 0.45, colour), c.put(tail[0] + 1, tail[1] + 1, 0.5, colour)
    head = {0: (8, 2.5), 1: (8.5, 5.5), 2: (8, 1.5), 3: (8, 3)}[frame]
    c.ellipse(head[0], head[1], 1.3, 1.3, colour, 0.65, 0.3)
    c.put(head[0], head[1] - 1.5, 0.6, "herb")
    c.put(head[0] + 1.6, head[1] + 0.2, 0.75, "ember")
    for x in (4, 6):
        c.put(x + (frame == 3) * (x == 6), 8, 0.6, "ember")
    c.outline()
    return c


def cat(seed, frame):
    """A grey cat curled up (frame 0) or lifting its head (1)."""
    c = Canvas(12, 8)
    c.ellipse(6, 5, 4.8, 2.6, "stone", 0.5, 0.5)
    hy = 3.4 if frame else 4.6
    c.ellipse(9.5, hy, 1.8, 1.6, "stone", 0.56, 0.4)
    c.put(9, hy - 1.8, 0.6, "stone"), c.put(10.5, hy - 1.8, 0.5, "stone")
    c.line(1, 6, 3, 7, 1, 1, "stone", 0.4)
    c.outline()
    return c


CAT_SITTING = (  # hand-placed: d dark, m fur, l pale chest and paws, e eye; facing left, tail along the ground
    ".d...d....",
    ".dd.dd....",
    ".mmmmm....",
    ".emmem....",
    ".mmmmd....",
    "..lmd.....",
    "..lmmd....",
    ".lmmmmd...",
    ".lmmdmd...",
    ".lmmmmd..d",
    ".llmmmmd.d",
    "..ll.mmddd",
)


def cat_sitting(seed, frame):
    """Jan and Kasia's cat, black with a white chest, sitting up beside Dobrawa at the grave (Powrót): pricked ears, a white chest,
    the tail along the ground and curling up, two amber eyes, so it reads as a cat even in the mist. Frame 1 blinks."""
    c = Canvas(10, 12)
    tone = {"d": 0.08, "m": 0.2, "l": 0.8}  # a black-and-white cat: dark reads against the mist, the white chest gives the shape
    for y, row in enumerate(CAT_SITTING):
        for x, ch in enumerate(row):
            if ch == "e":
                c.put(x, y, 0.2 if frame else 0.85, "wolf" if frame else "rust")
            elif ch != ".":
                c.put(x, y, tone[ch], "wolf")
    c.outline()
    return c


def bell_turret(c, x, base, seed, s=1.5):
    """A sygnaturka on the church ridge: a boarded tower, an open bell chamber, a shingled cap rising to
    an onion and an iron cross. `s` scales it."""
    rng = np.random.default_rng(seed)
    bw, bh = int(7 * s), int(15 * s)
    for y in range(base - bh, base + 1):  # boarded body
        for xx in range(x - bw, x + bw):
            seam = (xx - x) % 3 == 0
            v = (0.6 if xx < x - bw / 3 else 0.42 if xx < x + bw / 3 else 0.24) - 0.12 * seam + rng.uniform(-0.03, 0.03)
            c.put(xx, y, v, "wood")
    ch0, ch1 = base - bh + 2, base - bh + int(7 * s)
    for y in range(ch0, ch1):  # the bell chamber: two dark openings, the bell in the left
        for xx in list(range(x - bw + 2, x - 1)) + list(range(x + 1, x + bw - 2)):
            c.put(xx, y, 0.04, "wood")
    c.ellipse(x - bw / 2, (ch0 + ch1) / 2 + 1, 2.2, 2.6, "stone", 0.6, 0.5)
    ch = int(12 * s)
    for y in range(base - bh - ch, base - bh):  # the cap
        half = bw + 1 - (base - bh - y) * (bw + 1) / ch * 0.85
        for xx in range(int(x - half), int(x + half) + 1):
            v = 0.62 - 0.44 * (xx - x + half) / (2 * half + 1) - 0.14 * (y % 3 == 0)
            c.put(xx, y, v, "wood")
    oy = base - bh - ch - 3
    c.ellipse(x - 0.5, oy, 3 * s / 1.5, 3.4 * s / 1.5, "wood", 0.5, 0.5)  # onion
    c.line(x - 0.5, oy - 3, x - 0.5, oy - 12, 1, 1, "stone", 0.32)
    c.line(x - 3.5, oy - 9, x + 2.5, oy - 9, 1, 1, "stone", 0.32)
    for xx in range(x - bw - 1, x + bw + 1):
        c.put(xx, base - bh, 0.14, "wood")


def gate_post(seed):
    """A tall oak post at the end of the palisade, with a little shingled cap."""
    rng = np.random.default_rng(seed)
    c = Canvas(14, 44)
    for y in range(6, 44):
        for x in range(3, 11):
            c.put(x, y, 0.62 - 0.42 * (x - 3) / 7 - 0.1 * (y > 38) + rng.uniform(-0.04, 0.04), "wood")
    for y in range(0, 6):
        for x in range(0, 14):
            if abs(x - 6.5) <= y * 1.3 + 1:
                c.put(x, y, 0.6 - 0.3 * (x > 7) - 0.12 * (y % 2), "wood")
    for x in range(3, 11):
        c.put(x, 18, 0.3, "stone"), c.put(x, 30, 0.3, "stone")
    c.outline()
    return c


def door_shut(seed, w=12, h=16):
    """A shut church door: dark oak planks, two iron bands and a ring (Powrót: the priest has gone)."""
    c = Canvas(w, h)
    for y in range(h):
        for x in range(w):
            seam = x % 4 == 0
            c.put(x, y, (0.16 if seam else 0.3 + 0.05 * ((x * 3 + y) % 5 == 0)) - 0.08 * (x > w - 3), "wood")
    for y in (3, h - 5):
        for x in range(w):
            c.put(x, y, 0.42 if x < w - 2 else 0.25, "stone")
    c.put(w - 4, h // 2, 0.6, "stone"), c.put(w - 4, h // 2 + 1, 0.3, "stone")
    c.outline()
    return c


def notebook(seed):
    """The herbwoman's notebook lying open (Powrót): two pale pages, a dark cover, a few lines of writing."""
    c = Canvas(10, 7)
    for y in range(1, 7):
        for x in range(0, 10):
            c.put(x, y, 0.2, "wood")  # the cover, showing round the pages
    for y in range(1, 6):
        for x in range(1, 9):
            if x != 5:
                c.put(x, y, 0.86 - 0.08 * (x > 5), "bone")
    for x, y in ((2, 2), (3, 2), (6, 2), (7, 2), (2, 4), (7, 4)):  # a few faint words
        c.put(x, y, 0.62, "bone")
    c.outline()
    return c


def salt_wagon(seed):
    """The salt merchant's covered wagon (Pamięć II), waiting by the inn before dawn: a canvas hood on hoops over a
    plank bed, two big wheels on the near side, sacks of salt at the tail, the shafts resting on the ground to the
    left, a lantern hung at the front. 36 × 26, its feet (the wheels' bottom) on the last row."""
    r = np.random.default_rng(seed)
    c = Canvas(36, 26)
    for y in range(12, 19):  # the plank bed, seen a little from above
        for x in range(6, 33):
            c.put(x, y, 0.46 - 0.02 * (y - 12) - 0.12 * (x % 6 == 0) + r.uniform(-0.03, 0.03), "wood")
    for x in range(6, 33):
        c.put(x, 12, 0.62, "wood"), c.put(x, 18, 0.2, "wood")
    for y in range(1, 13):  # the hood: off-white canvas, a dome, darker in its folds and on the right
        half = 13.5 * math.sqrt(max(0.0, 1 - ((12.5 - y) / 12.5) ** 2))
        for x in range(int(19.5 - half), int(19.5 + half) + 1):
            fold = 0.1 * ((x - 8) % 7 == 0)
            c.put(x, y, 0.6 - 0.014 * (x - 6) - fold - 0.06 * (y < 3), "bone")
    for hx in (9, 16, 23, 30):  # the hoops showing through
        for y in range(3, 13):
            c.put(hx, y, 0.4, "bone")
    for sx, sy in ((30, 15), (33, 16), (31, 17)):  # sacks of salt at the tail
        c.ellipse(sx, sy, 2.6, 2.2, "bone", 0.66, 0.4)
    for wx in (12, 27):  # the wheels
        for a in range(28):
            t = a / 28 * 2 * math.pi
            c.put(wx + 5.5 * math.sin(t), 20 + 5.2 * math.cos(t), 0.34, "wood")
        for k in range(3):
            t = k / 3 * math.pi
            c.line(wx - 4.6 * math.cos(t), 20 - 4.4 * math.sin(t), wx + 4.6 * math.cos(t), 20 + 4.4 * math.sin(t), 1, 1, "wood", 0.28)
        c.ellipse(wx, 20, 1.3, 1.3, "stone", 0.5, 0.3)
    c.line(6, 17, 0, 23, 1.4, 1.2, "wood", 0.42)  # the shafts, down on the ground (the horse is in the inn's stable)
    c.line(6, 15, 1, 21, 1.4, 1.2, "wood", 0.36)
    c.put(5, 7, 0.4, "stone"), c.put(5, 8, 0.4, "stone")  # the lantern on its hook: lit
    for x, y, v in ((4, 9, 0.9), (5, 9, 0.95), (6, 9, 0.85), (4, 10, 0.8), (5, 10, 0.9), (6, 10, 0.75), (5, 11, 0.5)):
        c.put(x, y, v, "ember")
    c.outline()
    return c


def bark_names():
    """Jan's strip of birch bark nailed to Powrót's notice board (pw-q7): a wide strip curling at both ends, the birch's
    dark horizontal lenticels, short charcoal rows of names, the last row left empty. 13 × 8."""
    c = Canvas(13, 8)
    for y in range(1, 7):
        for x in range(13):
            if (x in (0, 12) and y in (1, 6)):
                continue  # ragged corners
            roll = x <= 1 or x >= 11  # the ends curl towards the viewer: rounder, shaded
            light = (0.5 + 0.18 * (x in (0, 12))) if roll else 0.76 - 0.06 * (y == 6)
            c.put(x, y, light, "birch")
    for x, y in ((3, 1), (4, 1), (8, 1), (9, 6), (10, 6), (5, 6)):  # lenticels: short dark dashes along the grain
        c.put(x, y, 0.2, "bark")
    for row, x0, x1 in ((2, 3, 9), (4, 3, 8)):  # two rows of names in charcoal, broken into words; row 5 stays empty
        for x in range(x0, x1):
            if (x - x0) % 4 != 3:
                c.put(x, row, 0.3, "stone")
    c.put(6, 1, 0.55, "stone"), c.put(6, 0, 0.3, "stone")  # the nail
    c.outline()
    return c
