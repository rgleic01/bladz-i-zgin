"""Area 4's enemies, sculpted like beasts.py (lit from the upper left, facing left): the sea wraith, Wendt's
smuggler, the sea topielica, the giant Stolem and the boss Smętek (both 96×96). Each figure is
`fn(breath, strike, hurt)` → (parts, glints, size, seed); beasts.battle() and beasts.small() render them.
"""
import math

from battlers import BOSS, W, swap
from beasts import drowned_woman, human
from sculpt import Cap, Ell

PI2 = math.pi / 2


def sea_wraith(b=0.0, strike=0.0, hurt=0.0):
    """Morski upiór: a drowned sailor risen from the surf. Bloated grey skin, a rag of a striped shirt, a sodden
    knitted cap, weed over one shoulder; below the waist he is only dripping tatters. Strike: both arms out."""
    sx = -6 * strike + 4 * hurt
    hx, hy = 27 + sx - 3 * strike, 18 - 0.7 * b + 2 * strike - 2 * hurt
    D, S = "drowned", "bone"
    skin = dict(blotch=0.35, sheen=0.4, grain=0.04, angle=1.2)
    cloth = dict(grain=0.1, angle=PI2, flat=0.3, blotch=0.35, vgrad=0.35)
    reach = strike
    parts = [
        Cap(37 + sx, 27, 3, 41 + sx - 15 * reach, 37 - 5 * reach, 3, 2.0, 1.6, D, tone=-0.24, **skin),  # far arm
        Cap(41 + sx - 15 * reach, 37 - 5 * reach, 3, 40 + sx - 22 * reach, 46 - 7 * reach, 3, 1.5, 0.8, D, tone=-0.26),
        Cap(33 + sx * 0.6, 27, 6, 34 + sx * 0.3, 46, 6, 6.5, 6.0, S, tone=-0.2, **cloth),  # shirt
        *[Ell(32.5 + sx * 0.5, 30 + i * 3.5, 11.5, 6.4 - i * 0.2, 0.9, 2.5, "woad", tone=-0.1) for i in range(5)],  # stripes
        # below the waist: tatters of shirt and water, longer and thinner downwards
        *[Cap(29 + sx * 0.3 + i * 2.6, 45, 6, 28 + sx * 0.2 + i * 2.6 + (i % 2) * 1.5, 52 + (4, 8, 3, 9, 6)[i] + 2 * b, 6, 1.6, 0.4,
              S if i % 2 else D, tone=-0.3, **cloth) for i in range(5)],
        Cap(30 + sx * 0.4, 37, 8, 36 + sx * 0.4, 46, 8, 1.0, 1.0, "thatch", tone=-0.2),  # a rope round the waist
        Ell(33 + sx * 0.7, 27 + 0.3 * b, 8, 7.4, 4.4, 4, D, tone=-0.1, **skin),  # shoulders
        Cap(36 + sx * 0.7, 22, 10, 40 + sx * 0.5, 40, 9, 1.4, 0.8, "grass", tone=-0.1, sheen=0.4),  # weed over the shoulder
        Cap(hx + 2, hy + 5, 9, 32 + sx * 0.8, 24, 9, 2.0, 2.4, D, tone=-0.05),  # neck
        Ell(hx, hy, 10, 5.2, 5.8, 5, D, tone=0.04, **skin),  # the swollen head
        Ell(hx + 1.5, hy - 3.5, 12, 5.6, 3.2, 4, "woad", tone=-0.35, grain=0.25, angle=0.0),  # sodden cap
        Cap(hx + 5, hy - 2, 12, hx + 8, hy + 2, 11, 1.4, 1.0, "woad", tone=-0.4),  # its sagging tail
        Cap(27 + sx, 27 + b * 0.4, 15, 24 + sx - 10 * reach, 38 - 8 * reach, 15, 2.0, 1.6, D, tone=0.0, **skin),  # near arm
        Cap(24 + sx - 10 * reach, 38 - 8 * reach, 15, 21 + sx - 16 * reach, 46 - 9 * reach, 15, 1.6, 0.8, D, tone=0.02, **skin),
        *[Cap(21 + sx - 16 * reach, 46 - 9 * reach, 16, 18 + sx - 19 * reach + k * 1.5, 50 - 8 * reach, 16, 0.5, 0.3, D, tone=0.05) for k in range(3)],
    ]
    glints = [(hx - 3, hy - 0.5, "water", 7), (hx - 2, hy - 0.5, "water", 6), (hx + 0.8, hy - 0.5, "water", 6),  # pale eyes
              *[(hx - 3 + i, hy + 3 + 0.6 * strike, "bark", 0) for i in range(3)],  # the slack mouth
              (hx - 2, hy + 4 + strike, "bark", 0),
              *[(29 + sx * 0.2 + i * 2.6, 58 + (4, 8, 3, 9, 6)[i] * 0.6 + 3 * b, "water", 7) for i in range(5)],  # drips
              (19 + sx - 19 * reach, 52 - 8 * reach + 2 * b, "water", 7)]
    return parts, glints, W, 47


def smuggler(b=0.0, strike=0.0, hurt=0.0):
    """Przemytnik: one of Wendt's quiet men (beasts.human, kind "smuggler")."""
    return human(b, strike, hurt, "smuggler")


SEA = {"black": "grass", "bone": "water", "drowned": "cabbage"}


def sea_topielica(b=0.0, strike=0.0, hurt=0.0):
    """Topielica morska: the marsh's drowned girl come back from the sea: kelp for hair, the shift gone grey-blue
    with salt, the skin sea-green, a string of amber at the throat."""
    parts, glints, size, seed = drowned_woman(b, strike, hurt)
    parts, glints = swap(parts, glints, SEA)
    sx = -6 * strike + 4 * hurt
    hx, hy = 28 + sx - 3 * strike, 17 - 0.6 * b + 2 * strike - 2 * hurt
    glints = glints + [(hx - 1 + i * 1.6, hy + 7.5 + (i % 2) * 0.5, "amber", 6 - (i % 2)) for i in range(4)]
    return parts, glints, size, seed + 2


def stolem(b=0.0, strike=0.0, hurt=0.0):
    """Stolem: a giant of the Kashubian dunes, hunched under his own weight, skin like wet sand, a beard like dune
    grass, a boulder in both hands. Strike: the boulder comes down; hurt: he staggers back."""
    sx = -6 * strike + 5 * hurt
    hx, hy = 38 + sx - 4 * strike, 34 - b + 6 * strike - 4 * hurt
    S, F = "sand", "wolf"
    skin = dict(blotch=0.3, grain=0.08, angle=0.6, sheen=0.15, vgrad=0.2)
    fur = dict(grain=0.25, angle=PI2, flat=0.3, vgrad=0.2)
    lift = 1 - strike  # the boulder is held high, then brought down
    bx, by = 34 + sx - 10 * strike, 14 + 40 * strike - 2 * b
    parts = [
        Cap(64 + sx * 0.3, 66, 3, 67 + sx * 0.2, 90, 3, 8.0, 6.0, S, tone=-0.28, **skin),  # far leg
        Ell(66 + sx * 0.2, 93, 3, 8, 2.2, 4, S, tone=-0.32),
        Cap(66 + sx, 42, 2, bx + 14, by + 6 + 8 * lift, 2, 6.5, 5.0, S, tone=-0.3, **skin),  # far arm up to the stone
        Ell(58 + sx * 0.6, 50 + 0.5 * b, 8, 20 + b, 19 + 0.6 * b, 14, S, tone=-0.12, **skin),  # the vast hunched back
        Ell(56 + sx * 0.6, 68, 10, 15, 6, 10, F, tone=-0.1, **fur),  # fur round the hips
        *[Cap(46 + sx * 0.6 + i * 5, 70, 11, 45 + sx * 0.6 + i * 5 + (i % 2) * 2, 77 + (3, 1, 4, 2, 3)[i], 11, 2.4, 1.0, F, tone=-0.15, **fur)
          for i in range(5)],
        Cap(50 + sx * 0.3, 70, 12, 46 + sx * 0.2, 90, 12, 8.5, 6.5, S, tone=-0.04, **skin),  # near leg
        Ell(44 + sx * 0.2, 93, 12, 9, 2.3, 4, S, tone=-0.1),
        Cap(48 + sx, 40, 14, hx + 4, hy + 2, 15, 8.0, 6.0, S, tone=0.0, **skin),  # neck, thick and low
        Ell(hx, hy, 16, 8.5, 8.0, 8, S, tone=0.05, **skin),  # the small head on the huge body
        Ell(hx + 1, hy - 5, 17, 7.5, 3.6, 6, "thatch", tone=-0.15, grain=0.35, angle=PI2),  # brow of grass-hair
        *[Cap(hx - 6 + i * 2.2, hy + 4, 19, hx - 7 + i * 2.4 + (i % 2), hy + 14 + (6, 9, 7, 10, 8, 5)[i], 18.5, 1.8, 0.6, "thatch", tone=0.0 - 0.05 * (i % 3),
              grain=0.3, angle=PI2) for i in range(6)],  # beard like dune grass
        Cap(44 + sx, 40 + 0.5 * b, 21, bx - 2, by + 8 + 10 * lift, 21, 7.0, 5.5, S, tone=0.02, **skin),  # near arm
        Ell(bx, by, 24, 15, 12, 12, "stone", tone=-0.05, blotch=0.4, grain=0.1, angle=0.8),  # the boulder
        Ell(bx - 5, by - 4, 25, 5, 3, 3, "stone", tone=0.12, blotch=0.3),
        Ell(bx + 4, by + 5, 25, 4, 3, 3, "oak", tone=-0.2, blotch=0.5),  # moss
    ]
    glints = [(hx - 4, hy - 1, "bark", 0), (hx - 3, hy - 1, "ember", 3), (hx + 1, hy - 1, "bark", 0), (hx + 2, hy - 1, "ember", 2),
              *[(hx - 4 + i, hy + 3.5, "earth", 0) for i in range(5)]]
    if strike:
        glints += [(bx - 14 + i * 5, by + 14 + (i % 2) * 3, "sand", 6) for i in range(6)]  # sand flying
    return parts, glints, BOSS, 53


def smetek(b=0.0, strike=0.0, hurt=0.0):
    """Smętek: the spirit of the lakes and the sea, tall and thin as a mast, in a long coat of kelp that hangs into
    black water where his legs should be; a pale fish face, round eyes that glow green, a lipless mouth, hair like
    weed to the waist, fingers too long. Strike: one long arm sweeps and the sea follows; hurt: he shrinks back."""
    sx = -7 * strike + 6 * hurt
    hx, hy = 42 + sx - 5 * strike, 20 - b + 3 * strike - 4 * hurt
    K, P = "grass", "drowned"
    kelp = dict(grain=0.12, angle=PI2, flat=0.35, sheen=0.3, vgrad=0.45, blotch=0.35)
    skin = dict(blotch=0.2, sheen=0.45, grain=0.03, angle=1.2)
    reach = strike
    parts = [
        Ell(50 + sx * 0.3, 90, 1, 30, 3.5, 4, "water", tone=-0.45, sheen=0.5, grain=0.15, angle=0.0),  # the black water he stands in
        Cap(62 + sx, 30, 3, 70 + sx + 4 * reach, 52, 3, 3.0, 2.0, K, tone=-0.3, **kelp),  # far arm
        Cap(70 + sx + 4 * reach, 52, 3, 72 + sx + 2 * reach, 68, 3, 1.8, 1.0, P, tone=-0.35, **skin),
        *[Cap(72 + sx + 2 * reach, 68, 3, 71 + sx + k * 2, 76, 3, 0.6, 0.3, P, tone=-0.3) for k in range(3)],  # long fingers
        Cap(hx + 6, hy - 2, 4, hx + 14, hy + 40, 4, 6.0, 4.0, "black", tone=0.1, grain=0.4, angle=PI2, sheen=0.3),  # hair down the back
        Cap(52 + sx * 0.7, 28, 6, 54 + sx * 0.3, 84, 6, 7.0, 13.0, K, tone=-0.22, **kelp),  # the long kelp coat
        *[Cap(43 + sx * 0.3 + i * 4, 76, 7, 42 + sx * 0.2 + i * 4 + (i % 2) * 2, 86 + (2, 4, 1, 5, 3, 2)[i] + 2 * b, 7, 2.2, 0.8,
              K if i % 2 else "pine", tone=-0.3, **kelp) for i in range(6)],  # its hem trailing into the water
        Ell(52 + sx * 0.7, 28 + 0.3 * b, 8, 9.0, 4.8, 5, K, tone=-0.12, **kelp),  # narrow shoulders
        Cap(hx + 3, hy + 6, 9, 50 + sx * 0.8, 25, 9, 2.4, 2.8, P, tone=-0.1, **skin),  # neck, too long
        Ell(hx, hy, 10, 6.6, 8.0, 6, P, tone=-0.02, **skin),  # the pale fish face
        Ell(hx - 2.5, hy + 4.5, 12, 4.2, 1.2, 2, "black", tone=-0.2),  # the wide lipless mouth
        *[Cap(hx - 4 + i * 2.2, hy - 6, 12, hx - 5 + i * 2.4 + (i % 2), hy + 6 + (8, 12, 5, 14)[i], 12, 1.2, 0.5, "black", tone=0.12, sheen=0.35,
              grain=0.3, angle=PI2) for i in range(4)],  # weed hair over the brow and down
        Ell(hx + 1, hy - 6, 11.5, 6.4, 3.0, 5, "black", tone=0.1, sheen=0.3),
        *[Ell(hx + 1 + (i - 1.5) * 3.2, hy - 9 + abs(i - 1.5) * 0.8, 13, 1.3, 1.6, 1.2, "bone", tone=0.1 - 0.1 * (i % 2)) for i in range(4)],  # a crown of shells
        Cap(44 + sx, 30 + 0.5 * b, 15, 36 + sx - 12 * reach, 46 - 18 * reach, 15, 3.2, 2.2, K, tone=-0.1, **kelp),  # near arm
        Cap(36 + sx - 12 * reach, 46 - 18 * reach, 15, 28 + sx - 22 * reach, 58 - 26 * reach, 16, 2.0, 1.2, P, tone=0.0, **skin),
        *[Cap(28 + sx - 22 * reach, 58 - 26 * reach, 17, 23 + sx - 28 * reach + k * 2, 64 - 26 * reach + (k % 2) * 2, 17, 0.6, 0.3, P, tone=0.05)
          for k in range(4)],  # long fingers
    ]
    ex, ey = hx - 3, hy - 1
    glints = [*[(ex + dx, ey + dy, "cabbage", 7) for dx in range(3) for dy in range(3) if (dx, dy) != (1, 1)], (ex + 1, ey + 1, "bark", 0),
              *[(ex + 5 + dx, ey + dy, "cabbage", 6) for dx in range(2) for dy in range(3)], (ex + 5.5, ey + 1, "bark", 0),
              *[(32 + i * 6, 86 + (i % 2), "water", 7) for i in range(7)]]  # foam on the black water
    if strike:
        glints += [(10 + i * 4, 40 + (i * 7) % 15, "water", 7) for i in range(8)]  # the wave he throws
    return parts, glints, BOSS, 59


# enemy id → (figure, map scale) and the enemies.json ids that share a figure
SCULPTED = {
    "morski-upior": (sea_wraith, 0.48),
    "przemytnik": (smuggler, 0.44),
    "topielica-morska": (sea_topielica, 0.44),
    "stolem": (stolem, 0.40),
    "smetek": (smetek, 0.42),
}
ENEMIES = {
    "morski-upior": ["morski-upior"],
    "przemytnik": ["przemytnik", "przemytnik-2"],
    "topielica-morska": ["topielica-morska"],
    "stolem": ["stolem"],
    "smetek": ["boss-smetek"],
}
