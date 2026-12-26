"""Dobrawa, young (Pamięć II: the player walks as her). A walk sheet like the hero's (characters.hero_walk): 20×28
frames, rows down, left, right, up (BootScene's PLAYER_FACINGS), 4 frames each. Her colours are the herbwoman's
from Area 1 (folk.FOLK["zielarka"]: pine kerchief, oak bodice, linen), twenty-five years younger: a long skirt
instead of the hero's trousers, so only her shoes show under the hem as she walks.
"""
import numpy as np

from characters import grid, mirror, paste, rim

W, H = 20, 28

KEYS = {
    # kerchief (pine), light from the upper left
    "A": ("pine", 6), "B": ("pine", 5), "C": ("pine", 4), "D": ("pine", 3), "E": ("pine", 2),
    # skin, eyes, a strand of brown hair
    "S": ("skin", 6), "s": ("skin", 5), "t": ("skin", 4), "e": ("bark", 0), "h": ("wood", 4), "H": ("wood", 5),
    # linen blouse
    "L": ("bone", 6), "l": ("bone", 5), "n": ("bone", 3),
    # laced bodice (oak)
    "U": ("oak", 5), "V": ("oak", 4), "Y": ("oak", 3), "Z": ("oak", 2),
    # the long skirt (heather, a dyed wool) and its apron string
    "P": ("heather", 5), "p": ("heather", 4), "q": ("heather", 3), "Q": ("heather", 2), "k": ("wood", 2),
    # shoes
    "O": ("wood", 3), "o": ("wood", 1),
}


def rows(spec):
    """(left offset, pixels) per row → 20-wide strings."""
    return [("." * x + r).ljust(W, ".")[:W] for x, r in spec]


DOWN = rows([
    (0, ""),
    (8, "BBCC"),
    (7, "BAABCC"),
    (6, "BAABBCCD"),
    (6, "BHhhhhCD"),
    (6, "BSSsssCD"),
    (6, "BSesesCD"),
    (6, "BSssstDD"),
    (6, "DDsttsDE"),
    (7, "DLllnD"),
    (5, "lLUVVVYnn"),
    (5, "LlUVVVYYn"),
    (5, "LlUUVVYYn"),
    (5, "LlUVVVYZn"),
    (5, "llkkkkkkn"),
    (5, "SPPPppqqt"),
    (5, "PPPpppqqQ"),
    (5, "PPPpppqqQ"),
    (4, "PPPPpppqqQ"),
    (4, "PPPPpppqqQ"),
    (4, "PPPpppqqqQ"),
    (4, "PPPpppqqQQ"),
    (4, "PPPpppqqQQ"),
    (4, "PPppppqqQQ"),
    (4, "QPppppqqQQ"),
    (4, "QQqqqqqQQQ"),
])

UP = rows([
    (0, ""),
    (8, "BBCC"),
    (7, "BAABCC"),
    (6, "BAABBCCD"),
    (6, "BAABBCCD"),
    (6, "BAABBCCD"),
    (6, "BABBCCDD"),
    (6, "BBBCCDDD"),
    (6, "DBCCDDDE"),
    (7, "DCDDE"),
    (5, "lLUVVVYnn"),
    (5, "LlUVVVYYn"),
    (5, "LlUUVVYYn"),
    (5, "LlUVVVYZn"),
    (5, "llkkkkkkn"),
    (5, "SPPPppqqt"),
    (5, "PPPpppqqQ"),
    (5, "PPPpppqqQ"),
    (4, "PPPPpppqqQ"),
    (4, "PPPPpppqqQ"),
    (4, "PPPpppqqqQ"),
    (4, "PPPpppqqQQ"),
    (4, "PPPpppqqQQ"),
    (4, "PPppppqqQQ"),
    (4, "QPppppqqQQ"),
    (4, "QQqqqqqQQQ"),
])

# facing left; right is the mirror. The kerchief's knot hangs at the back of her head.
LEFT = rows([
    (0, ""),
    (8, "BBCC"),
    (7, "BAABCC"),
    (6, "BAABBCCD"),
    (6, "hHAABCCDD"),
    (6, "SSsBCCDD"),
    (5, "SesstCDDE"),
    (6, "SsstCDDE"),
    (7, "stDDDED"),
    (7, "LlnDE"),
    (7, "LUVVYn"),
    (7, "LUVVYZ"),
    (7, "UUVVYZ"),
    (7, "UVVVYZ"),
    (7, "kkkkkk"),
    (7, "PPppqQ"),
    (7, "PPppqqQ"),
    (6, "PPPppqqQ"),
    (6, "PPPppqqQ"),
    (6, "PPPpppqQ"),
    (6, "PPPpppqqQ"),
    (5, "PPPPpppqQ"),
    (5, "PPPpppqqQ"),
    (5, "PPPpppqqQ"),
    (5, "QPPppppqQ"),
    (5, "QQqqqqqQQ"),
])

# the near arm in side view: a linen sleeve and hand, three swings (back, middle, forward)
ARM = {-1: ["Ll", "Ll", ".Ll", ".Ll", "..s"], 0: ["Ll", "Ll", "Ll", "Ll", "s."], 1: ["Ll", "Ll", "Ll", "lL", "s."]}


def down_frame(f, back=False):
    """f: 0 left foot forward, 1 pass (up), 2 right foot forward, 3 pass (up)."""
    img = np.zeros((H, W, 4), np.uint8)
    bob = 1 if f % 2 else 0
    # the shoes peep out under the hem: the forward one lower and further out
    feet = {0: ((7, 27), (11, 26)), 1: ((7, 26), (11, 26)), 2: ((7, 26), (11, 27)), 3: ((7, 26), (11, 26))}[f]
    for side, (x, y) in enumerate(feet):
        paste(img, grid(["OOo"[: 3]] if side == 0 else ["Ooo"], KEYS), x, y)
    body = grid(UP if back else DOWN, KEYS)
    hem = {0: 1, 2: -1}.get(f, 0) * (-1 if back else 1)
    if hem:  # the skirt swings opposite the stepping foot
        body[20:] = np.roll(body[20:], hem, axis=1)
    paste(img, body, 0, -bob + 0)
    return rim(img)


def side_frame(f):
    """Facing left. The skirt's front edge kicks out with the forward foot."""
    img = np.zeros((H, W, 4), np.uint8)
    bob = 1 if f % 2 else 0
    spread = {0: 2, 1: 0, 2: -2, 3: 0}[f]
    for near, dx in ((False, -spread), (True, spread)):
        x = 8 - dx
        lift = 1 if (f == 1 and near) or (f == 3 and not near) else 0
        paste(img, grid(["OOOo" if near else "Oooo"], KEYS), x - 1, 26 - lift)
    body = grid(LEFT, KEYS)
    if spread:  # the hem follows the leading foot
        body[21:] = np.roll(body[21:], -1 if spread > 0 else 1, axis=1)
    paste(img, body, 0, -bob)
    swing = {0: 1, 1: 0, 2: -1, 3: 0}[f]
    paste(img, grid(ARM[swing], KEYS), 9 - (1 if swing > 0 else 0), 10 - bob)
    return rim(img)


def walk():
    down = [down_frame(f) for f in range(4)]
    left = [side_frame(f) for f in range(4)]
    right = [mirror(im) for im in left]
    up = [down_frame(f, back=True) for f in range(4)]
    return down + left + right + up
