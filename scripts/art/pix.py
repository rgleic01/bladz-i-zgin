"""Pixel-art toolkit: noise, palettes, and foliage that is modelled in light and then quantised.

Every sprite is painted as a lightness field (0..1) plus a ramp number, and only at the end mapped
to a short colour ramp with a little ordered dither. That keeps the pixels crisp, the palette small
and the light direction (upper left, cold moon) the same on everything.
"""
import math
import numpy as np
from PIL import Image

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0 - 0.47


def ramp(*hexes):
    return np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in hexes], float)


RAMPS = {
    # muted, cold, foggy (moss, slate, bone, rust); dark to light
    "spruce": ramp("081216", "0c1a1f", "122729", "1a3734", "284a40", "3b5f4b", "587a59", "839a74"),
    "pine": ramp("0a1417", "10201f", "1a3029", "284432", "3a5a3a", "547443", "768f55", "a0ae73"),
    "oak": ramp("0f1412", "1a2018", "28301f", "3a4327", "505930", "6c713d", "8d8c50", "b0a86c"),
    "rust": ramp("170f0f", "281715", "40221a", "5e3220", "804628", "a16034", "bd8048", "d4a468"),
    "bark": ramp("0d0f12", "17181b", "242225", "352f2f", "4a403b", "63564b", "80715f", "a19178"),
    "birch": ramp("1a1e22", "33393d", "555c5d", "7d837f", "a2a69c", "c1c2b4", "d8d6c6", "ebe7d8"),
    "stone": ramp("0f1418", "1a2127", "283139", "3a454d", "505c62", "6b777a", "8b9592", "b0b5ab"),
    "grass": ramp("0e1718", "14211f", "1b2d28", "243b31", "31503b", "456746", "638255", "8a9f6c"),
    "earth": ramp("14131a", "1f1c20", "2d2727", "3d342f", "50443a", "675848", "80705a", "9c8c71"),
    "water": ramp("07121a", "0b1c26", "102a35", "183c47", "24535c", "3c7276", "6b9d98", "b4d0c4"),
    "bone": ramp("1b1a1e", "38343a", "5b5550", "82796b", "a89d86", "c7bca1", "ddd4bb", "f1ead6"),
    "ember": ramp("2a1010", "5a2016", "8f3a1c", "c25f24", "e8902f", "f7b84d", "fddc83", "fff4c8"),
    "herb": ramp("1a0d14", "3a1420", "661c2b", "962a36", "c04646", "db7060", "eda184", "f8d2b4"),
    # Added for the village (2026-12-24). Appended, so the forest's ramp numbers don't move.
    "thatch": ramp("16140f", "28221b", "3e3427", "564836", "6f5e45", "8a7656", "a5916b", "c1ad86"),  # old straw, weathered grey-gold
    "wood": ramp("110f10", "221c1b", "352a25", "4a3a30", "614c3c", "7b624d", "967c62", "b29a7c"),  # grey-brown logs and boards
    "lime": ramp("1b1f25", "343b42", "566065", "7c8585", "a0a7a2", "bec3b9", "d6d8cb", "eae9dc"),  # whitewash, cold
    "paint": ramp("0b1418", "122431", "1b3546", "26495b", "355f70", "4f7884", "7096a0", "9bb6bb"),  # faded blue shutters and trim
    "cabbage": ramp("0f1716", "17262a", "213a3a", "2f4f4a", "446a5e", "62866f", "86a283", "b2c0a0"),  # blue-green kale and cabbage
    "skin": ramp("1a1213", "35221f", "573a31", "7d5544", "a1735a", "bf9474", "d6b394", "ead2b6"),  # weathered faces and hands
    "cloak": ramp("170d0f", "2c1518", "461d21", "60292a", "783833", "8e4b3e", "a3644e", "b88466"),  # faded madder red
    "drowned": ramp("111816", "1c2724", "2c3a35", "425148", "5b6a5e", "7a8778", "9ea795", "c3c7b2"),  # grey-green drowned skin
    "wolf": ramp("111213", "1d1e20", "2c2c2d", "403f3d", "57544f", "716c64", "8f887d", "b0a899"),  # warm grey fur
    "livid": ramp("161013", "261a1f", "3b2a2f", "553e41", "715455", "8e6d6a", "ab8a83", "c6aba0"),  # a corpse that has fed: grey with a flush
    "sand": ramp("1a1816", "2c2823", "433c33", "5d5445", "7a6f5a", "978a70", "b2a487", "cbbda0"),  # pale grey-ochre heath sand
    "heather": ramp("150f14", "24181f", "36222b", "4a2d36", "5f3a41", "75494c", "8c5b58", "a47069"),  # dry heather, dusky mauve-brown
}
NAMES = list(RAMPS)


def value_noise(h, w, cell, rng, tile=False):
    gh, gw = max(1, round(h / cell)), max(1, round(w / cell))
    g = rng.random((gh + 1, gw + 1))
    if tile:
        g[-1] = g[0]
        g[:, -1] = g[:, 0]
    y = np.linspace(0, gh, h, endpoint=False)
    x = np.linspace(0, gw, w, endpoint=False)
    yi, xi = y.astype(int), x.astype(int)
    fy, fx = y - yi, x - xi
    fy, fx = (fy * fy * (3 - 2 * fy))[:, None], (fx * fx * (3 - 2 * fx))[None]
    a, b = g[yi][:, xi], g[yi][:, xi + 1]
    c, d = g[yi + 1][:, xi], g[yi + 1][:, xi + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(h, w, cell, rng, octaves=3, tile=False):
    total, amp, out = 0, 1.0, np.zeros((h, w))
    for _ in range(octaves):
        out += amp * value_noise(h, w, max(cell, 1), rng, tile)
        total += amp
        amp *= 0.5
        cell /= 2
    return out / total


class Canvas:
    """light: 0..1, ramp: index into NAMES, mask: painted or not."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.light = np.zeros((h, w))
        self.ramp = np.zeros((h, w), int)
        self.mask = np.zeros((h, w), bool)

    def put(self, x, y, light, name):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.light[y, x] = light
            self.ramp[y, x] = NAMES.index(name)
            self.mask[y, x] = True

    def region(self, m, light, name):
        self.light[m] = light[m] if isinstance(light, np.ndarray) else light
        self.ramp[m] = NAMES.index(name)
        self.mask |= m

    def ellipse(self, cx, cy, rx, ry, name, base=0.5, gain=0.45, rough=0.0, rng=None):
        yy, xx = np.mgrid[0:self.h, 0:self.w]
        nx, ny = (xx - cx) / rx, (yy - cy) / ry
        r2 = nx * nx + ny * ny
        edge = 1.0 + (rough * (rng.random(r2.shape) - 0.5) if rng is not None else 0)
        m = r2 <= edge
        nz = np.sqrt(np.clip(1 - r2, 0, 1))
        lam = -0.55 * nx - 0.62 * ny + 0.55 * nz
        self.region(m, np.clip(base + gain * (lam - 0.35), 0, 1), name)

    def line(self, x0, y0, x1, y1, w0, w1, name, base=0.45):
        """A tapering limb, lit from the left."""
        n = int(max(abs(x1 - x0), abs(y1 - y0)) * 1.5) + 1
        for i in range(n + 1):
            t = i / n
            x, y, w = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w0 + (w1 - w0) * t
            half = w / 2
            for d in range(int(math.floor(-half + 0.5)), int(math.ceil(half - 0.5)) + 1):
                if abs(y1 - y0) >= abs(x1 - x0):
                    self.put(x + d, y, base - 0.32 * d / max(1, half), name)
                else:
                    self.put(x, y + d, base - 0.32 * d / max(1, half), name)

    def outline(self, light=0.02):
        """Darkens the silhouette's lower and right rim: separation without a cartoon outline."""
        m = self.mask
        right = m & ~np.pad(m, ((0, 0), (0, 1)))[:, 1:]
        below = m & ~np.pad(m, ((0, 1), (0, 0)))[1:, :]
        edge = right | below
        self.light[edge] = np.minimum(self.light[edge], light + self.light[edge] * 0.45)

    def rgba(self, dither=0.5, haze=None):
        yy, xx = np.mgrid[0:self.h, 0:self.w]
        d = BAYER[yy % 4, xx % 4] * dither
        out = np.zeros((self.h, self.w, 4), np.uint8)
        for index, name in enumerate(NAMES):
            sel = self.mask & (self.ramp == index)
            if not sel.any():
                continue
            colours = RAMPS[name]
            step = np.clip(np.round(self.light * (len(colours) - 1) + d), 0, len(colours) - 1).astype(int)
            out[sel, :3] = colours[step[sel]]
            out[sel, 3] = 255
        return out


def sway(img, phase, amp, start=0.12):
    """Leans a sprite by whole pixels, more towards the top: wind without blurred pixels."""
    h = img.shape[0]
    out = np.zeros_like(img)
    for y in range(h):
        k = max(0.0, (h - 1 - y) / h - start)
        s = int(round(amp * k ** 1.3 * math.sin(phase + k * 1.4)))
        if s > 0:
            out[y, s:] = img[y, :-s]
        elif s < 0:
            out[y, :s] = img[y, -s:]
        else:
            out[y] = img[y]
    return out


# ---- plants -------------------------------------------------------------------------------------

def spruce(w, h, seed, name="spruce"):
    """Tiers of drooping boughs, back to front and bottom to top, lit from the upper left."""
    rng = np.random.default_rng(seed)
    c = Canvas(w, h)
    cx = w / 2 - 0.5
    trunk = max(2, h // 22)
    c.line(cx, h - 1, cx, h * 0.45, trunk + 1.5, 1, "bark", 0.34)
    for k in (-1, 1):
        c.line(cx, h - 3, cx + k * (trunk + 1), h - 1, 1.4, 1, "bark", 0.25)
    bottom, top = h - max(5, h * 0.11), 2
    tiers = max(4, int(h / 6.5))
    for i in range(tiers):
        t = i / (tiers - 1)
        y = bottom + (top + 5 - bottom) * t ** 0.92
        r = (w / 2 - 2) * (1 - t) ** 0.8 * rng.uniform(0.84, 1.0) + 1.4
        boughs = max(6, int(r * 1.9))
        angles = np.sort(np.linspace(-math.pi / 2, 1.5 * math.pi, boughs, endpoint=False) % (2 * math.pi))
        order = sorted(angles, key=lambda a: math.sin(a))
        for a in order:
            a += rng.uniform(-0.12, 0.12)
            rr = r * rng.uniform(0.76, 1.06)
            ex, front = math.cos(a) * rr, math.sin(a)
            droop = 1.0 + rr * 0.26 + front * rr * 0.2
            n = max(3, int(rr * 1.4))
            shade = 0.36 - 0.24 * math.cos(a) + 0.11 * front + 0.16 * t + rng.uniform(-0.06, 0.06)
            for s in range(n + 1):
                u = s / n
                px = cx + ex * u
                py = y + droop * u ** 1.5 - (1.0 if u > 0.86 else 0)
                thick = 1 + int((1 - u) * rr * 0.16 + 0.7)
                for d in range(-1, thick + 1):
                    light = shade + 0.24 * u - 0.17 * (d + 1) + rng.uniform(-0.05, 0.05)
                    c.put(px, py + d, float(np.clip(light, 0.03, 0.95)), name)
    c.line(cx, 0, cx, 5, 1, 1, name, 0.6)
    c.outline()
    return c


def pine(w, h, seed):
    """A Scots pine: bare leaning trunk, rust-coloured high up, flat clouds of needles."""
    rng = np.random.default_rng(seed)
    c = Canvas(w, h)
    lean = rng.uniform(-3, 3)
    cx = w / 2 - 0.5 - lean / 2
    c.line(cx, h - 1, cx + lean * 0.5, h * 0.5, 4.4, 3, "bark", 0.42)
    c.line(cx + lean * 0.5, h * 0.5, cx + lean, h * 0.16, 3, 1.4, "rust", 0.52)
    for k in (-1, 1):
        c.line(cx, h - 3, cx + k * 4, h - 1, 1.6, 1, "bark", 0.3)
    clouds = []
    for i in range(6):
        t = i / 5
        side = (-1) ** i
        yy = h * (0.5 - 0.36 * t)
        xx = cx + lean * t + side * w * rng.uniform(0.13, 0.26) * (1 - t * 0.7)
        c.line(cx + lean * (0.4 + 0.6 * t), yy + 5, xx, yy + 1, 1.6, 1, "bark", 0.35)
        clouds.append((yy, xx, w * rng.uniform(0.23, 0.31) * (1 - t * 0.28), h * rng.uniform(0.055, 0.08)))
    for yy, xx, rx, ry in sorted(clouds, reverse=True):
        leaf_mass(c, xx, yy, rx, ry, "pine", rng, 0.42)
    c.outline()
    return c


def leaf_mass(c, cx, cy, rx, ry, name, rng, base=0.42, dab=2):
    """A lump of foliage made of small overlapping leaf dabs shaded like a sphere."""
    n = int(rx * ry * 1.5)
    pts = []
    for _ in range(n):
        a, r = rng.uniform(0, 2 * math.pi), math.sqrt(rng.random())
        pts.append((r * math.sin(a), r * math.cos(a)))
    pts.sort(key=lambda p: -p[0] * 0.0 + p[0])
    for ny, nx in sorted(pts, key=lambda p: -p[0]):
        lam = -0.42 * nx - 0.58 * ny
        light = base + 0.42 * lam + rng.uniform(-0.09, 0.09)
        x, y = cx + nx * rx, cy + ny * ry
        for dx in range(dab):
            c.put(x + dx, y, np.clip(light, 0.04, 0.95), name)
        c.put(x + rng.integers(0, dab), y + 1, np.clip(light - 0.16, 0.03, 0.9), name)


def broadleaf(w, h, seed, name="oak", trunk="bark"):
    rng = np.random.default_rng(seed)
    c = Canvas(w, h)
    cx = w / 2 - 0.5
    tw = 3 if trunk == "birch" else 5
    c.line(cx, h - 1, cx + rng.uniform(-2, 2), h * 0.4, tw + 1, tw - 1, trunk, 0.55 if trunk == "birch" else 0.4)
    if trunk == "birch":
        for _ in range(h // 7):
            y, x = rng.integers(int(h * 0.5), h - 2), int(cx) + rng.integers(-1, 2)
            c.put(x, y, 0.05, "bark")
            c.put(x + 1, y, 0.1, "bark")
    else:
        for k in (-1, 1):
            c.line(cx, h - 4, cx + k * 5, h - 1, 2, 1, trunk, 0.32)
    for k in (-1, 1):
        c.line(cx, h * 0.55, cx + k * w * 0.25, h * 0.33, 2.2, 1, trunk, 0.35)
    lumps = []
    for i in range(9 if w > 30 else 6):
        a = rng.uniform(0, 2 * math.pi)
        lumps.append((h * 0.3 + math.sin(a) * h * 0.15, cx + math.cos(a) * w * 0.25))
    lumps.append((h * 0.22, cx))
    for y, x in sorted(lumps, reverse=True):
        up = (h * 0.45 - y) / h
        leaf_mass(c, x, y, w * 0.21, h * 0.125, name, rng, 0.3 + up * 0.55)
    c.outline()
    return c


def dead_tree(w, h, seed, spread=0.55):
    rng = np.random.default_rng(seed)
    c = Canvas(w, h)

    def grow(x, y, a, length, width, depth):
        steps = 3
        for _ in range(steps):
            nx, ny = x + math.cos(a) * length / steps, y - math.sin(a) * length / steps
            c.line(x, y, nx, ny, width, max(1, width * 0.85), "bark", 0.46)
            x, y, width, a = nx, ny, max(1, width * 0.85), a + rng.uniform(-0.25, 0.25)
        if depth == 0:
            return
        for k in ((-1, 1) if rng.random() < 0.85 else (1,)):
            grow(x, y, a + k * rng.uniform(spread * 0.5, spread * 1.4), length * rng.uniform(0.55, 0.82), width * 0.7, depth - 1)

    grow(w / 2, h - 1, math.pi / 2 + rng.uniform(-0.12, 0.12), h * 0.36, max(3, h / 13), 4)
    for k in (-1, 0.4, 1):
        c.line(w / 2, h - 4, w / 2 + k * h / 9, h - 1, 2, 1, "bark", 0.3)
    c.outline(0.0)
    return c


def bush(w, h, seed, name="spruce"):
    rng = np.random.default_rng(seed)
    c = Canvas(w, h)
    for _ in range(5):
        x = rng.uniform(w * 0.26, w * 0.74)
        leaf_mass(c, x, h * rng.uniform(0.5, 0.68), w * 0.25, h * 0.3, name, rng, rng.uniform(0.3, 0.44))
    c.outline()
    return c


def fern(w, h, seed, name="grass"):
    rng = np.random.default_rng(seed)
    c = Canvas(w, h)
    for a in np.linspace(0.25, math.pi - 0.25, 7):
        a += rng.uniform(-0.1, 0.1)
        length = h * rng.uniform(0.75, 1.0)
        for s in range(int(length) + 1):
            u = s / length
            x = w / 2 + math.cos(a) * s * 0.95
            y = h - 1 - math.sin(a) * s * 0.95 + 4.5 * u * u
            light = 0.3 + 0.45 * u + (0.1 if math.cos(a) < 0 else -0.04)
            c.put(x, y, light, name)
            if s % 2 and u > 0.2:
                c.put(x, y + 1, light - 0.18, name)
                c.put(x + (1 if math.cos(a) > 0 else -1), y - 1, light - 0.05, name)
    return c


def boulder(w, h, seed, moss=True):
    rng = np.random.default_rng(seed)
    c = Canvas(w, h)
    c.ellipse(w * 0.6, h * 0.62, w * 0.36, h * 0.36, "stone", 0.38, 0.5, 0.22, rng)
    c.ellipse(w * 0.4, h * 0.52, w * 0.36, h * 0.46, "stone", 0.46, 0.55, 0.18, rng)
    n = fbm(h, w, 5, rng)
    c.light = np.clip(c.light + (n - 0.5) * 0.35, 0, 1)
    if moss:
        yy = np.mgrid[0:h, 0:w][0]
        c.ramp[c.mask & (yy < h * 0.42) & (n > 0.42)] = NAMES.index("grass")
    c.outline()
    return c
