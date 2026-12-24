"""Brick-town pieces shared by the market town (build_miasteczko.py) and the port (build_port.py): brick courses,
brick and plastered fronts, the town wall (east-west and north-south stretches), squat gate towers, the town well."""
import math

import numpy as np
from scipy import ndimage as ndi

import buildings as B
from mapkit import T
from pix import Canvas, fbm


def bricks(c, x0, y0, x1, y1, rng, base=0.46, fade=0.18):
    """Brick courses: 3 px bricks, 7 px long, staggered, in pale mortar; the odd overburnt dark header."""
    for y in range(y0, y1):
        course = (y - y0) // 3
        for x in range(x0, x1):
            joint = (y - y0) % 3 == 2 or (x + course * 4) % 8 == 0
            h_ = np.abs(math.sin(((x + course * 4) // 8) * 12.9898 + course * 78.233) * 43758.5453) % 1
            if joint:
                c.put(x, y, 0.5 - fade * (x - x0) / max(1, x1 - x0), "lime")
            else:
                c.put(x, y, base + (h_ - 0.5) * 0.14 - fade * (x - x0) / max(1, x1 - x0) - 0.18 * (h_ > 0.93), "rust")


def brick_face(w, seed, windows=(), door=None, h=30):
    """A brick front (town hall, church): a fieldstone plinth, brick courses, a lime band under the eave, tall
    pointed windows with leaded panes, a pointed brick arch over the door."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    bricks(c, 0, 3, w, h - 4, r)
    for x in range(w):
        for y in range(0, 3):
            c.put(x, y, (0.6, 0.5, 0.3)[y], "lime")
        for y in range(h - 4, h):
            c.put(x, y, 0.44 - 0.1 * (y - h + 4) + r.uniform(-0.1, 0.1) - 0.12 * ((x + y * 3) % 6 == 0), "stone")
    for y in range(3):
        c.light[y, :] *= (0.5, 0.65, 0.8)[y]
    for wx in windows:  # a lancet: pointed top, a stone frame, lead cames in a lozenge
        for yy_ in range(6, 22):
            for xx_ in range(wx - 1, wx + 6):
                top = 6 + abs(xx_ - (wx + 2)) * 0.9
                if yy_ < top:
                    continue
                edge = xx_ in (wx - 1, wx + 5) or yy_ < top + 1
                if edge:
                    c.put(xx_, yy_, 0.62 if xx_ <= wx + 2 else 0.36, "lime")
                else:
                    came = (xx_ + yy_) % 3 == 0 or (xx_ - yy_) % 3 == 0
                    c.put(xx_, yy_, 0.12 + 0.12 * (yy_ < 11) - 0.06 * came, "water")
        for xx_ in range(wx - 2, wx + 7):
            c.put(xx_, 22, 0.6, "lime")
    if door is not None:
        B.doorway(c, door, h, True, r)
        top = max(1, h - 19)
        for k in range(14):  # the pointed brick arch over it
            ax = door - 2 + k
            ay = top - 2 - (6 - abs(k - 6.5)) * 0.7
            c.put(ax, ay, 0.56, "rust"), c.put(ax, ay + 1, 0.3, "rust")
    c.outline()
    return c


def plaster_face(w, seed, windows=(), door=None, h=30):
    """A whitewashed town hall front: lime plaster gone grey in streaks, brick showing at the corners and round the
    door, tall windows with stone frames and green shutters."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    streak = ndi.zoom(fbm(h, w // 5 + 3, 1.2, r, 2), (1, 5), order=1)[:, :w]
    for y in range(3, h - 4):
        for x in range(w):
            c.put(x, y, 0.62 - 0.14 * x / w + (streak[y, x] - 0.5) * 0.12 - 0.08 * (y > h - 8), "lime")
    bricks(c, 0, 3, 5, h - 4, r, 0.5, 0.1)  # brick quoins
    bricks(c, w - 5, 3, w, h - 4, r, 0.4, 0.1)
    for _ in range(int(w / 12)):  # flaked plaster
        x, y = r.integers(6, w - 8), r.integers(6, h - 8)
        bricks(c, int(x), int(y), int(x) + int(r.integers(3, 7)), int(y) + 3, r, 0.42, 0)
    for x in range(w):
        for y in range(0, 3):
            c.put(x, y, (0.62, 0.52, 0.32)[y], "lime")
        for y in range(h - 4, h):
            c.put(x, y, 0.44 - 0.1 * (y - h + 4) + r.uniform(-0.1, 0.1) - 0.12 * ((x + y * 3) % 6 == 0), "stone")
    for y in range(3):
        c.light[y, :] *= (0.5, 0.65, 0.8)[y]
    for wx in windows:  # tall windows, stone frames, shutters
        for yy_ in range(7, 20):
            for xx_ in range(wx - 1, wx + 7):
                edge = xx_ in (wx - 1, wx + 6) or yy_ in (7, 19)
                c.put(xx_, yy_, (0.7 if yy_ == 7 or xx_ == wx - 1 else 0.38) if edge else 0.12 + 0.12 * (yy_ < 11) - 0.08 * ((xx_ - wx) == 3 or yy_ == 13), "stone" if edge else "water")
        for sx, lv in ((wx - 4, 0.46), (wx + 7, 0.3)):
            for yy_ in range(7, 20):
                for xx_ in range(sx, sx + 3):
                    c.put(xx_, yy_, lv - 0.1 * (yy_ % 4 == 0), "cabbage")
    if door is not None:
        bricks(c, door - 4, 6, door + 14, h - 4, r, 0.48, 0.08)
        B.doorway(c, door, h, True, r)
    c.outline()
    return c


def wall_ew(seed, h=34):
    r = np.random.default_rng(seed)
    c = Canvas(16, h)
    merlon = 6
    for x in range(16):
        crenel = (x % 8) >= 5
        for y in range(0 if not crenel else merlon - 2, h):
            if y < merlon:
                c.put(x, y, 0.56 - 0.2 * ((x % 8) / 5) + r.uniform(-0.04, 0.04), "rust")
            elif y > h - 9:
                c.put(x, y, 0.4 - 0.12 * (y - h + 9) / 9 + r.uniform(-0.1, 0.1) - 0.12 * ((x + y * 3) % 5 == 0), "stone")
    bricks(c, 0, merlon, 16, h - 8, r, 0.44, 0.06)
    for x in range(16):  # the walk's coping
        c.put(x, merlon, 0.62, "stone"), c.put(x, merlon + 1, 0.3, "stone")
    if r.random() < 0.5:  # an arrow slit
        for y in range(merlon + 6, merlon + 14):
            c.put(9, y, 0.06, "bark")
    c.outline()
    return c


def wall_ns(seed, outer=-1, rise=10):
    """A stretch of wall running down the map: its walk from above, the battlements on the outer side."""
    r = np.random.default_rng(seed)
    c = Canvas(16, T + rise)
    for y in range(rise, T + rise):
        for x in range(2, 14):
            c.put(x, y, 0.46 + r.uniform(-0.05, 0.05) - 0.12 * ((y + x // 4) % 4 == 0), "stone")
    mx = (2, 6) if outer < 0 else (10, 14)
    for k in range(2):  # two merlons on the outer edge, each lit on top
        top = rise - 6 + k * 8
        for y in range(top, top + 7):
            for x in range(*mx):
                c.put(x, y, (0.6 if y < top + 3 else 0.42) - 0.08 * (x - mx[0]), "rust")
    c.outline()
    return c


def gate_tower(seed, h=48, w=32):
    """A squat brick tower beside the gate, a pyramid of red tiles on top, a slit window."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    body_top = int(h * 0.42)
    bricks(c, 2, body_top, w - 2, h - 6, r, 0.5, 0.24)
    for y in range(h - 6, h):
        for x in range(1, w - 1):
            c.put(x, y, 0.42 - 0.04 * (y - h + 6) + r.uniform(-0.1, 0.1) - 0.2 * x / w, "stone")
    for y in range(body_top - 1, body_top + 2):
        for x in range(0, w):
            c.put(x, y, 0.6 if y < body_top + 1 else 0.24, "stone")
    for y in range(0, body_top - 1):  # the roof
        half = (y + 1) / body_top * (w / 2)
        for x in range(int(w / 2 - half), int(w / 2 + half) + 1):
            c.put(x, y, 0.6 - 0.4 * (x - w / 2 + half) / (2 * half + 1) - 0.1 * (y % 3 == 0), "rust")
    for y in range(body_top + 8, body_top + 16):
        c.put(w // 2, y, 0.05, "bark"), c.put(w // 2 + 1, y, 0.1, "bark")
    c.outline()
    return c


def town_well(seed):
    """The town well: a ring of dressed stone, a shingled roof on two posts, a windlass and a bucket."""
    r = np.random.default_rng(seed)
    c = Canvas(26, 42)
    c.ellipse(13, 34, 11, 6, "stone", 0.5, 0.5)
    c.ellipse(13, 32, 8, 3.6, "bark", 0.04, 0.1)  # the dark shaft
    for y in range(34, 42):
        for x in range(2, 24):
            if ((x - 13) / 11) ** 2 + ((y - 34) / 7.5) ** 2 < 1 and y >= 34:
                c.put(x, y, 0.5 - 0.3 * (x - 2) / 22 - 0.14 * ((x + (y // 3) * 3) % 6 == 0) + r.uniform(-0.04, 0.04), "stone")
    for px in (4, 21):
        c.line(px, 36, px, 9, 1.8, 1.8, "wood", 0.5)
    c.line(4, 18, 22, 18, 1.6, 1.6, "wood", 0.56)  # the windlass
    c.line(13, 19, 13, 27, 1, 1, "thatch", 0.5)
    c.ellipse(13, 29, 2, 1.6, "wood", 0.44, 0.4)
    for y in range(1, 11):  # the roof
        half = 3 + y * 1.1
        for x in range(int(13 - half), int(13 + half) + 1):
            c.put(x, y, 0.62 - 0.4 * (x - 13 + half) / (2 * half + 1) - 0.12 * (y % 3 == 0), "wood")
    c.outline()
    return c
