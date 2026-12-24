"""Characters, drawn by hand as pixel grids (one letter per pixel) and put together by code: walk cycles, the dark
rim, idle frames and sheets (docs/ART_DIRECTION.md §5). Light comes from the upper left like everything else.

A grid is a list of equal-length strings; '.' is empty. KEYS maps a letter to (ramp, step), where step indexes the
ramp's 8 colours in pix.py. Parts are drawn in order, so a later part covers an earlier one.
"""
import math

import numpy as np
from PIL import Image

from pix import RAMPS

RIM = (10, 12, 17)

KEYS = {
    # the hero's cloak and hood (faded madder)
    "A": ("cloak", 6), "B": ("cloak", 5), "C": ("cloak", 4), "D": ("cloak", 3), "E": ("cloak", 2), "F": ("cloak", 1),
    # skin
    "S": ("skin", 6), "s": ("skin", 5), "t": ("skin", 4), "u": ("skin", 3),
    # undyed grey wool coat
    "G": ("stone", 6), "g": ("stone", 5), "h": ("stone", 4), "i": ("stone", 3),
    # leather: belt, shoes, pouch
    "K": ("wood", 4), "k": ("wood", 3), "j": ("wood", 1),
    # linen leg wraps
    "L": ("bone", 6), "l": ("bone", 5), "n": ("bone", 3),
    # iron, eyes, deep shadow
    "m": ("birch", 6), "M": ("stone", 3), "e": ("bark", 0), "x": ("earth", 1),
    # the wool coat below the cape, lit from the left (darker than the linen, so it doesn't read as a skirt)
    "W": ("stone", 5), "w": ("stone", 4), "q": ("stone", 3), "Q": ("stone", 2),
    # dark trousers and boots
    "P": ("earth", 3), "p": ("earth", 2), "N": ("earth", 1), "O": ("wood", 3), "o": ("wood", 1),
}


def grid(rows, keys=KEYS):
    """Strings to an RGBA array."""
    h, w = len(rows), max(len(r) for r in rows)
    out = np.zeros((h, w, 4), np.uint8)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in keys:
                ramp, step = keys[ch]
                out[y, x, :3] = RAMPS[ramp][step]
                out[y, x, 3] = 255
    return out


def paste(dst, src, x, y):
    """Opaque pixels of src over dst at x, y (clipped)."""
    h, w = src.shape[:2]
    for yy in range(h):
        for xx in range(w):
            if src[yy, xx, 3] and 0 <= y + yy < dst.shape[0] and 0 <= x + xx < dst.shape[1]:
                dst[y + yy, x + xx] = src[yy, xx]
    return dst


def rim(img):
    """A dark one-pixel ring round the silhouette (4-neighbours), so the figure reads on every ground."""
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


def mirror(img):
    return img[:, ::-1].copy()


def sheet(frames, cols):
    h, w = frames[0].shape[:2]
    rows = math.ceil(len(frames) / cols)
    out = np.zeros((h * rows, w * cols, 4), np.uint8)
    for i, f in enumerate(frames):
        out[(i // cols) * h:(i // cols + 1) * h, (i % cols) * w:(i % cols + 1) * w] = f
    return Image.fromarray(out)


# ---- the hero: a stranger in a faded red hooded cloak over a grey wool coat ----------------------------------------
# Map frames are 20×28 with the feet on the last row. Top grids are 20 wide; legs are added per walk frame.
HERO_W, HERO_H = 20, 28

HERO_DOWN = [
    "....................",
    "........ECCE........",
    ".......EBBCCE.......",
    "......EBABBCCE......",
    "......BAxxxxDE......",
    "......BAeSteDE......",
    "......BAtSstDE......",
    "......BAuttuDE......",
    "......EBDuuDDE......",
    ".....EDDxxxxDDE.....",
    "....EBAABBBCCDDE....",
    "....BAABBCBBCDDE....",
    "....BABBCBWBCCDE....",
    "....EBBCBWwqCDDE....",
    "....EECCEWwwqDEE....",
    ".....WWWwwqwwqQ.....",
    "....sKKKKKmKKKks....",
    "....QWWwwwqwwqqQ....",
    "....QWWwwwqwwqqQ....",
    "....QWWwwwqwwqqQ....",
    "....QWwwwwqwwqqQ....",
    "....QQwwwqqqwqQQ....",
]

HERO_UP = [
    "....................",
    "........ECCE........",
    ".......EBBCCE.......",
    "......EBABCCCE......",
    "......BABBDCDE......",
    "......BABBDCDE......",
    "......BABBDCDE......",
    "......BBBBDCDE......",
    "......EBBBDDDE......",
    ".....EDBBCDDDEE.....",
    "....EBAABBCCCDDE....",
    "....BAABBCBCDCDE....",
    "....BABBCBBCDCDE....",
    "....EBBCBBCCDDDE....",
    "....EECCEEDDDEEE....",
    ".....WWWwwwwwqQ.....",
    "....sKKKKKKKKKks....",
    "....QWWwwwwwwqqQ....",
    "....QWWwwwqwwqqQ....",
    "....QWWwwwqwwqqQ....",
    "....QWwwwwqwwqqQ....",
    "....QQwwwqqqwqQQ....",
]

# facing left; right is the mirror
HERO_LEFT = [
    "....................",
    "........ECCE........",
    ".......EBBBCE.......",
    "......EBABBCCE......",
    ".....EBABBBCDE......",
    ".....BxxBBBCDE......",
    ".....xetBABCDE......",
    "....uSstBABCDE......",
    ".....tuxBBCDDE......",
    ".....EuxDBCDDEE.....",
    "......xDDBCDDE......",
    ".....EBABBCCDDE.....",
    ".....BABBCBCDDE.....",
    ".....BABCBCCDDEE....",
    ".....EBCBCCDDEEF....",
    "......EECCDDEEEF....",
    "......WWwwwqqQ......",
    "......KKKKKKkk......",
    "......WWwwwqqQ......",
    "......WWwwwqqQ......",
    "......Wwwwwqqq Q....".replace(" ", "q"),
    ".....QWwwwqqqqQ.....",
]

# the near arm in side view: sleeve and hand, three swings (back, middle, forward), drawn over the coat
ARM_LEFT = {
    -1: ["Ww", ".wq", ".wq", "..s"],
    0: ["Ww", "wq", "wq", "s."],
    1: ["Ww", "wq", "w.", "s."],
}


def leg_front(rows, lift):
    """One leg seen from the front: dark trousers to a short boot, 3 px wide; `lift` raises the foot."""
    length = rows - lift
    return ["PpN"] * (length - 2) + ["OOo", "ooo"]


def hero_down_frame(f, back=False):
    """f: 0 left foot forward, 1 pass (up), 2 right foot forward, 3 pass (up)."""
    top = grid(HERO_UP if back else HERO_DOWN)
    img = np.zeros((HERO_H, HERO_W, 4), np.uint8)
    bob = 1 if f % 2 else 0
    hem = {0: 1, 2: -1}.get(f, 0) * (-1 if back else 1)
    lifts = {0: (0, 1), 1: (0, 0), 2: (1, 0), 3: (0, 0)}[f]
    for side, (x0, lift) in enumerate(zip((6, 11), lifts)):
        leg = leg_front(6, lift)
        legimg = grid(leg, {**KEYS, "P": ("earth", 3 - side), "p": ("earth", 2 - side)})
        paste(img, legimg, x0, HERO_H - len(leg) - lift)
    body = top.copy()
    if hem:  # the bottom of the cloak swings opposite the stepping leg
        body[19:] = np.roll(body[19:], hem, axis=1)
    paste(img, body, 0, -bob)
    return rim(img)


def hero_side_frame(f):
    """Facing left. Legs stride from the hip at x 8."""
    img = np.zeros((HERO_H, HERO_W, 4), np.uint8)
    bob = 1 if f % 2 else 0
    spread = {0: 2, 1: 0, 2: -2, 3: 0}[f]
    for near, dx in ((False, -spread), (True, spread)):
        tone = 3 if near else 1  # dark trousers; the far leg in shadow
        for y in range(22, 26):
            t = (y - 22) / 3
            x = 8 - round(dx * t)
            for xx in (x, x + 1, x + 2):
                img[y, xx, :3] = RAMPS["earth"][max(0, tone - (xx - x))]
                img[y, xx, 3] = 255
        x = 8 - dx
        lift = 1 if (f == 1 and near) or (f == 3 and not near) else 0
        for xx, yy in [(x + k, 26 - lift) for k in range(3)] + [(x - 1 + k, 27 - lift) for k in range(4)]:  # a short boot, toe forward
            img[yy, xx, :3] = RAMPS["wood"][(3 if near else 2) if yy == 26 - lift else 1]
            img[yy, xx, 3] = 255
    body = grid(HERO_LEFT)
    if f in (0, 2):  # the cloak's tail lags behind the step
        body[19:] = np.roll(body[19:], 1, axis=1)
    paste(img, body, 0, -bob)
    swing = {0: 1, 1: 0, 2: -1, 3: 0}[f]
    paste(img, grid(ARM_LEFT[swing]), 8 - (1 if swing > 0 else 0), 16 - bob)
    return rim(img)


def hero_walk():
    """16 frames: rows down, left, right, up (BootScene's PLAYER_FACINGS), 4 frames each."""
    down = [hero_down_frame(f) for f in range(4)]
    left = [hero_side_frame(f) for f in range(4)]
    right = [mirror(im) for im in left]
    up = [hero_down_frame(f, back=True) for f in range(4)]
    return down + left + right + up


# ---- creatures on the map: idle frames, facing left (the game flips them) ------------------------------------------

UTOPIEC_KEYS = {
    "R": ("cloak", 6), "r": ("cloak", 4), "c": ("cloak", 2),  # the little red cap
    "P": ("drowned", 6), "p": ("drowned", 5), "q": ("drowned", 4), "Q": ("drowned", 3), "Z": ("drowned", 2),
    "V": ("pine", 4), "v": ("pine", 3), "w": ("pine", 2), "W": ("pine", 1),  # green coat, soaked dark
    "e": ("bark", 0), "o": ("bone", 5), "x": ("earth", 0), "d": ("water", 6), "y": ("grass", 3), "Y": ("grass", 5),
}
UTOPIEC = [
    "...................",
    ".......cRc.........",
    "......cRRrc........",
    ".....cRRRrrc.......",
    "....yYQQPPqqy......",
    "...yQPPPPPPqQy.....",
    "...QoePPPoeqQy.....",
    "...QPPPPPPpqQY.....",
    "...yZqxxxqZQy......",
    "....ZqqqqqZ........",
    "...wvVVVVvwW.......",
    "..wVqPPPPpqvwW.....",
    ".QVPPPPPPPpqqwQ....",
    ".QwPPPPPPPPpqwQ....",
    ".QwPPPPPPPPpqqQ....",
    ".qwPPPPPPPppqqwq...",
    ".ZwqPPPPPppqqwWZ...",
    "..wwqpppppqqwWW....",
    "..WwwqqqqqqwwW.....",
    "...WW.ZZ..WW.......",
    "....QZ....QZ.......",
    "....QZ....QZ.......",
    "...qQZ...qQZ.......",
]

WOLF_KEYS = {
    "F": ("stone", 6), "f": ("stone", 5), "g": ("stone", 4), "h": ("stone", 3), "H": ("stone", 2),
    "b": ("bark", 4), "B": ("bark", 3), "n": ("bark", 2), "e": ("bark", 0), "o": ("ember", 5), "T": ("bone", 6),
}
WOLF = [
    "..............................",
    "...gh.........................",
    "..gFhh........................",
    "..fFgh........................",
    ".gFFfgbbBBnnbbBBnnnbB.........",
    "efFofggbbBBbbbBBbbbbBn........",
    "eFFFfgggfffgggggggghhbBn......",
    ".TfFggggfFFFfffffgggghhBn.....",
    "..hfgggfFFFFfffffggggghhbn....",
    "...hgggfFFFFffffffggghhhhgh...",
    "....hgfffFfffffffggggghhh.hg..",
    "....hgfgg..hgfgggggghhhh...hg.",
    "....hgfg....hgf...hggghh....h.",
    "....hgg.....hgg...hgg.hgh.....",
    "....hg......hg.....hg..hg.....",
    "....hg......hg.....hg..hg.....",
    "...nHh.....nHh....nHh.nHh.....",
]

UPIOR_KEYS = {
    "W": ("bone", 5), "w": ("bone", 4), "v": ("bone", 3), "V": ("bone", 2), "U": ("bone", 1),  # a dirty linen shroud
    "S": ("herb", 4), "s": ("skin", 5), "t": ("skin", 4), "u": ("skin", 3), "z": ("skin", 2),  # grey skin, ruddy cheeks
    "e": ("bark", 0), "o": ("ember", 4), "x": ("herb", 1), "y": ("earth", 3),
}
UPIOR = [
    "....................",
    "......zuuz..........",
    ".....zuttuu.........",
    "....zutsttu.........",
    "....eotsttuz........",
    "....uSSsttuz........",
    "....zxxtsuz.........",
    ".....zuuuzVvV.......",
    "....vwVuzVwwvV......",
    "...vwwWwwwwwvVU.....",
    "..twwWwwwwwvvVU.....",
    ".tuvwWwwwwvvvVVU....",
    "tu..vWwwwwvvvVVU....",
    "tz..vwWwwwvvVVVU....",
    "u.z.vwWwwvvvVVUU....",
    "....vwwWwvvVVVUU....",
    "....vwwwwvvVVVU.....",
    "....VwwwwvvVVVUU....",
    "....VwwwvvvVVUU.....",
    "...VVwwwvvVVVUUU....",
    "...VvwwvvvVVUU.U....",
    "..V.vvwvvVVVU.U.....",
    "..U.VvvvVVVUU..U....",
    "....V.VVU.VU.U......",
    ".....u......u.......",
    ".....t.....tu.......",
    "....tu....ztu.......",
    "...yyy....yyy.......",
]


def idle_frames(rows, keys, kind):
    """Four idle frames from one grid: breathing, drips, a sway."""
    base = grid(rows, keys)
    frames = []
    for f in range(4):
        img = base.copy()
        if kind == "utopiec":
            # the belly swells and water runs down
            if f in (1, 2):
                img[10:18] = np.roll(img[10:18], -1, axis=0)
                img[17] = base[17]
            drop = grid(["d"], keys)
            paste(img, drop, 1, 17 + f % 3)
            paste(img, drop, 15, 17 + (f + 1) % 3)
        elif kind == "wolf":
            if f in (1, 2):  # breathing: the ribcage lifts
                img[4:11, 6:20] = np.roll(base[4:11, 6:20], -1, axis=0)
            if f == 2:  # the tail flicks
                img[9:13, 24:] = np.roll(base[9:13, 24:], -1, axis=1)
        elif kind == "upior":
            lean = (0, 1, 1, 0)[f]  # the head and the reaching arm sway, the feet stay
            img[:15] = np.roll(base[:15], -lean, axis=1)
            if lean:
                img[:15, -1] = 0
        frames.append(rim(img))
    return frames


def utopiec_map():
    return idle_frames(UTOPIEC, UTOPIEC_KEYS, "utopiec")


def wolf_map():
    return idle_frames(WOLF, WOLF_KEYS, "wolf")


def upior_map():
    return idle_frames(UPIOR, UPIOR_KEYS, "upior")
