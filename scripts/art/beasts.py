"""The rest of the enemies, sculpted like battlers.py (sculpt.py parts, lit from the upper left, facing left):
will-o'-wisp, raven, marsh viper, mud thing, drowned woman, bandit, town guard, and the bosses Wodnik and the
werewolf (96×96). Each figure is `fn(breath, strike, hurt)` → (parts, glints, size, seed); `battle()` renders the
six-frame sheet and `small()` the map sprite (the same sculpture scaled down, like the Leszy's).
"""
import math

import numpy as np

import folk
from battlers import BOSS, W, scaled
from pix import RAMPS
from sculpt import Cap, Ell, render

for _name, _ramp in folk.EXTRA.items():  # woad, ochre, madder, black, fur, iron, amber for the sculptor too
    RAMPS.setdefault(_name, np.array(_ramp))

PI2 = math.pi / 2


def wisp(b=0.0, strike=0.0, hurt=0.0):
    """Błędny ognik: a pale, cold marsh light the size of a head, a hollow face in it, a wavering tail of light
    behind; it hangs above the ground with a faint ring of mist under it."""
    cx, cy = 32 - 12 * strike + 4 * hurt, 28 - 2.5 * b + 2 * hurt
    s = 1 - 0.25 * hurt
    lick = (b - 0.5) * 2
    G = "cabbage"
    parts = [
        Cap(cx + 4, cy + 4, 2, cx + 18 + 2 * lick, cy + 10 - lick, 2, 6.0 * s, 1.0, G, tone=0.0 - 0.2 * hurt),
        Cap(cx + 16, cy + 9, 2, cx + 26 - lick, cy + 6 + lick, 2, 2.4 * s, 0.5, G, tone=-0.05),
        Ell(cx, cy + 1, 4, 10 * s + 3 * strike, 11 * s, 9, G, tone=0.12 - 0.2 * hurt, grain=0.1, angle=PI2),
        Cap(cx + 1, cy - 6, 6, cx + 3 - lick, cy - 15 * s, 6, 5.0 * s, 0.6, G, tone=0.18 - 0.2 * hurt),
        Ell(cx - 1, cy + 2, 10, 6 * s, 6.5 * s, 5, G, tone=0.42 - 0.2 * hurt),
    ]
    ex, ey = cx - 5, cy
    glints = [(ex, ey, "spruce", 0), (ex + 1, ey, "spruce", 0), (ex, ey + 1, "spruce", 0), (ex + 1, ey + 1, "spruce", 1),
              (ex + 5, ey, "spruce", 0), (ex + 5, ey + 1, "spruce", 0), (ex + 4, ey, "spruce", 1),
              (ex + 2, ey + 5, "spruce", 1), (ex + 3, ey + 5, "spruce", 0), (ex + 2, ey + 6, "spruce", 0),
              (cx + 14, cy - 8 + 3 * b, "cabbage", 7), (cx - 12, cy - 12 - 2 * b, "cabbage", 7), (cx + 22, cy + 1 - 2 * b, "cabbage", 6)]
    return parts, glints, W, 21


def raven(b=0.0, strike=0.0, hurt=0.0):
    """Kruk: a big raven on the ground, shaggy throat, heavy beak. Strike: wings up, a stab of the beak."""
    sx = -5 * strike + 3 * hurt
    hx, hy = 23 + sx - 5 * strike, 34 - 0.6 * b + 2 * strike - 3 * hurt
    K = "black"
    feather = dict(grain=0.14, angle=0.3, sheen=0.35)
    wing = strike
    parts = [
        # the far wing: folded, or flung up on the strike
        Cap(40 + sx, 40, 1, 52 + sx + 4 * wing, 22 - 6 * wing, 1, 4.5 + 2 * wing, 1.0, K, tone=-0.25, **feather) if wing else
        Ell(40 + sx, 43, 1, 7, 4, 3, K, tone=-0.3),
        Cap(42 + sx, 46, 2, 57 + sx, 51 + b * 0.3, 2, 3.6, 1.6, K, tone=-0.18, **feather),  # tail
        Cap(36 + sx, 51, 2, 36 + sx, 60, 2, 0.9, 0.7, "bark", tone=-0.1),  # far leg
        Ell(34 + sx, 44 + 0.3 * b, 6, 11, 8 + 0.4 * b, 8, K, tone=0.0, **feather),  # body
        Ell(37 + sx, 43, 10, 10, 5.5, 3, K, tone=0.06, grain=0.22, angle=0.15, sheen=0.4),  # folded near wing
        Cap(31 + sx, 51, 9, 30 + sx, 60, 9, 1.0, 0.8, "bark", tone=0.1),  # near leg
        *[Cap(30 + sx, 60.5, 9, 26 + sx + 2.5 * k, 61.5, 9, 0.6, 0.4, "bark", tone=0.1) for k in range(3)],
        Cap(30 + sx, 40, 8, hx + 3, hy + 2, 9, 5.0, 4.4, K, tone=0.02, **feather),  # neck
        *[Cap(hx + 1 + i * 1.6, hy + 3, 11, hx - 1 + i * 2, hy + 9 + (i % 2) * 2, 11, 1.0, 0.4, K, tone=0.05) for i in range(4)],  # hackles
        Ell(hx + 1, hy, 10, 5.2, 4.6, 5, K, tone=0.08, sheen=0.4, grain=0.08),  # head
        Cap(hx - 3, hy - 0.2, 12, hx - 12, hy + 1.8, 12, 2.0, 0.4, "stone", tone=-0.25, sheen=0.5),  # beak
        Cap(hx - 3, hy + 1.2, 11, hx - 9, hy + 2.6 + 2 * strike, 11, 1.2, 0.3, "stone", tone=-0.35),
    ]
    if wing:  # the near wing spread up and forward
        parts.append(Cap(38 + sx, 40, 13, 46 + sx, 16, 13, 6.0, 1.2, K, tone=0.08, grain=0.3, angle=1.3, sheen=0.3))
        parts += [Cap(44 + sx + i * 2, 18 + i * 3, 13.5, 52 + sx + i * 3, 12 + i * 4, 13.5, 1.4, 0.5, K, tone=0.04) for i in range(4)]
    glints = [(hx - 1, hy - 1.2, "bone", 6), (hx - 1, hy - 0.2, "bark", 0),
              (36 + sx, 40, "paint", 5), (40 + sx, 41, "paint", 4), (hx + 2, hy - 3, "paint", 4)]
    return parts, glints, W, 23


def viper(b=0.0, strike=0.0, hurt=0.0):
    """Żmija bagienna: a grey-brown marsh viper with the dark zigzag, coiled, head raised to strike."""
    sx = 3 * hurt
    hx, hy = 25 - 14 * strike + sx, 37 + 4 * strike - 4 * hurt - 0.8 * b
    S = "wolf"
    scales = dict(blotch=0.45, grain=0.1, angle=0.2, sheen=0.3)
    parts = [
        Ell(40, 58, 2, 14, 4.2, 4, S, tone=-0.12, **scales),
        Ell(37, 54, 4, 11.5, 3.8, 4, S, tone=-0.06, **scales),
        Cap(48, 59, 3, 56, 61, 3, 2.4, 0.6, S, tone=-0.14, **scales),  # tail tip
        Ell(38, 50, 6, 9, 3.4, 4, S, tone=-0.02, **scales),
        Cap(34, 49, 8, 31 + sx - 6 * strike, 43 - 1 * strike, 9, 4.2, 3.8, S, tone=0.0, **scales),
        Cap(31 + sx - 6 * strike, 43 - 1 * strike, 9, hx + 3, hy + 2, 10, 3.8, 3.0, S, tone=0.04, **scales),
        Ell(hx, hy, 12, 6.2, 3.8, 4, S, tone=0.06, sheen=0.35, blotch=0.2),
        Cap(hx - 2, hy + 0.6, 13, hx - 7, hy + 1.4, 13, 2.8, 1.5, S, tone=0.1),
    ]
    zig = [(36 + i * 2, 49 + (i % 2), "bark", 0) for i in range(-3, 4)] + [(38 + i * 2, 53 + (i % 2), "bark", 0) for i in range(-4, 5)]
    zig += [(40 + i * 2, 57 + (i % 2), "bark", 0) for i in range(-5, 6)]
    zig += [(32 + sx - 6 * strike * k / 3 - k * 0.6 + (k % 2), 47 - k * 2, "bark", 0) for k in range(4)]
    zig += [(hx + 1 + i, hy - 1.5 + (i % 2), "bark", 0) for i in range(-1, 4)]
    glints = zig + [(hx - 3, hy - 1, "herb", 4), (hx - 3, hy - 0.2, "bark", 0)]
    if strike or b > 0.7:  # the forked tongue
        glints += [(hx - 7, hy + 1.5, "herb", 3), (hx - 8, hy + 1, "herb", 3), (hx - 8, hy + 2, "herb", 3)]
    if strike:
        glints += [(hx - 5, hy + 2.4, "bone", 7), (hx - 3, hy + 2.4, "bone", 7)]
    return parts, glints, W, 25


def mud(b=0.0, strike=0.0, hurt=0.0):
    """Błotnik: marsh mud that stood up, reeds and roots in it, two ember eyes; it reaches out with a dripping arm."""
    sx = -4 * strike + 3 * hurt
    hx, hy = 28 + sx, 33 - 1.2 * b + 2 * hurt
    M = "earth"
    wet = dict(blotch=0.5, sheen=0.55, grain=0.06, angle=PI2)
    reach = strike
    parts = [
        Cap(48 + sx, 40, 2, 58 + sx, 22, 2, 0.8, 0.5, "oak", tone=-0.1),
        Cap(46 + sx, 42, 2, 52 + sx, 26, 2, 0.7, 0.4, "thatch", tone=0.0),
        Cap(50 + sx, 46, 2, 61 + sx, 36, 2, 0.7, 0.4, "oak", tone=-0.15),
        Ell(36 + sx * 0.3, 53, 4, 17, 10, 10, M, tone=-0.1, **wet),
        Ell(40 + sx * 0.5, 45 + 0.4 * b, 6, 11, 10, 8, M, tone=-0.04, **wet),
        Ell(hx, hy, 9, 8.5, 7.5, 7, M, tone=0.02, **wet),
        Ell(44 + sx, 38, 10, 4, 3.5, 3, "grass", tone=-0.05, blotch=0.4),  # moss on the shoulder
        Cap(hx + 5, hy - 3, 8, hx + 12, hy - 14, 8, 0.7, 0.4, "oak", tone=0.05),
        Ell(hx + 2, hy - 6, 12, 3.5, 1.6, 2, "grass", tone=-0.1, blotch=0.4),
        Cap(32 + sx, 42 + 0.5 * b, 12, 22 + sx - 10 * reach, 50 - 10 * reach, 13, 4.0, 3.0, M, tone=0.0, **wet),
        Cap(22 + sx - 10 * reach, 50 - 10 * reach, 13, 16 + sx - 14 * reach, 57 - 12 * reach, 13, 3.0, 1.6, M, tone=0.04, **wet),
        *[Cap(16 + sx - 14 * reach, 57 - 12 * reach, 14, 12 + sx - 17 * reach + 2 * k, 61 - 11 * reach + (k % 2), 14, 0.9, 0.4, "bark", tone=0.0)
          for k in range(3)],
        Ell(22, 61.5, 3, 7, 1.4, 2, M, tone=-0.2, sheen=0.5),
        Ell(48, 61.7, 3, 6, 1.2, 2, M, tone=-0.22, sheen=0.5),
    ]
    glints = [(hx - 4, hy - 1, "ember", 6), (hx - 3, hy - 1, "ember", 4), (hx + 1, hy - 1, "ember", 5),
              *[(hx - 4 + i, hy + 3, "earth", 0) for i in range(5)],
              (hx - 6, hy + 6 + 3 * b, "earth", 6), (35 + sx, 60 - 2 * b, "earth", 6), (16 + sx, 59 + 2 * b, "water", 6)]
    return parts, glints, W, 27


def drowned_woman(b=0.0, strike=0.0, hurt=0.0):
    """Topielica: a drowned girl in a stained linen shift, black hair hanging wet over her face and shoulders,
    thin arms reaching. Strike: she lurches forward, both hands out; hurt: she sways back."""
    sx = -6 * strike + 4 * hurt
    hx, hy = 28 + sx - 3 * strike, 17 - 0.6 * b + 2 * strike - 2 * hurt
    D, L, K = "drowned", "bone", "black"
    cloth = dict(grain=0.12, angle=PI2, flat=0.3, blotch=0.3, sheen=0.2, vgrad=0.25)
    hair = dict(sheen=0.5, grain=0.3, angle=PI2)
    reach = strike
    parts = [
        Cap(36 + sx, 27, 3, 40 + sx - 14 * reach, 38 - 6 * reach, 3, 1.5, 1.2, D, tone=-0.22, sheen=0.3),  # far arm
        Cap(40 + sx - 14 * reach, 38 - 6 * reach, 3, 39 + sx - 20 * reach, 45 - 8 * reach, 3, 1.1, 0.6, D, tone=-0.24),
        Cap(hx + 4, hy - 2, 4, hx + 8, hy + 20, 4, 6.0, 3.0, K, tone=-0.15, **hair),  # the hair's mass behind
        Cap(33 + sx * 0.7, 27, 6, 35 + sx * 0.3, 57, 6, 5.5, 8.5, L, tone=-0.14, **cloth),  # the shift
        *[Cap(31 + sx * 0.3 + i * 3, 52, 7, 30 + sx * 0.3 + i * 3 + (i % 2), 59 + (i % 2), 7, 2.4, 1.2, L, tone=-0.24, **cloth) for i in range(4)],
        Ell(33 + sx * 0.4, 61, 8, 2.4, 1.4, 2, D, tone=-0.05), Ell(39 + sx * 0.3, 61.3, 5, 2.2, 1.3, 2, D, tone=-0.2),
        Ell(33 + sx * 0.8, 27 + 0.3 * b, 8, 7.0, 4.2, 4, L, tone=-0.08, **cloth),  # shoulders
        Cap(hx + 2, hy + 5, 9, 32 + sx * 0.8, 24, 9, 1.8, 2.0, D, tone=-0.05),  # neck
        Ell(hx, hy, 10, 4.6, 5.4, 5, D, tone=0.06, sheen=0.35, blotch=0.15),
        Ell(hx + 1.5, hy - 3, 12, 5.2, 3.2, 4, K, tone=0.0, **hair),  # crown, wet and flat
        *[Cap(hx - 3.5 + i * 1.7, hy - 4, 13, hx - 4 + i * 1.9 + (i % 2) * 0.8, hy + 8 + (6, 10, 3, 12, 8)[i], 13, 1.2, 0.5, K, tone=0.02, **hair)
          for i in range(5)],  # strands over the face and down the chest
        Cap(27 + sx, 27 + b * 0.4, 15, 24 + sx - 10 * reach, 37 - 8 * reach, 15, 1.6, 1.3, D, tone=0.0, sheen=0.3),  # near arm
        Cap(25 + sx - 10 * reach, 37 - 8 * reach, 15, 21 + sx - 15 * reach, 44 - 9 * reach, 15, 1.3, 0.6, D, tone=0.02, sheen=0.3),
        *[Cap(21 + sx - 15 * reach, 44 - 9 * reach, 16, 18 + sx - 18 * reach + k * 1.5, 48 - 8 * reach, 16, 0.5, 0.3, D, tone=0.05) for k in range(3)],
    ]
    glints = [(hx - 3, hy - 0.5, "bone", 7), (hx - 2, hy - 0.5, "bark", 0),
              *[(hx - 3 + i, hy + 3.5, "earth", 0) for i in range(2 + int(strike))],
              (hx - 4, hy + 14 + 3 * b, "water", 7), (36 + sx * 0.3, 55 + 3 * b, "water", 6), (18 + sx - 18 * reach, 49 - 8 * reach + 2 * b, "water", 7)]
    return parts, glints, W, 29


def human(b=0.0, strike=0.0, hurt=0.0, kind="zboj"):
    """A man with a weapon, built like the hero (battlers.hero): the bandit hooded with an axe, the town guard in a
    kettle hat and tabard with a halberd."""
    guard = kind == "guard"
    smuggler = kind == "smuggler"
    sx = -3 * strike + 3 * hurt
    lean = -3 * strike + 2 * hurt
    hx, hy = 27 + sx + lean, 15 - 0.5 * b + 1 * strike
    cloth = dict(grain=0.08, angle=PI2, flat=0.2, vgrad=0.2)
    hood, tunic, legs = ("woad", "woad", "bark") if guard else ("black", "drowned", "black") if smuggler else ("pine", "earth", "bark")
    hand = (19 + sx - 4 * strike, 39 - 6 * strike - 2 * hurt)
    shoulder = (30 + sx + lean * 0.8, 23 + b * 0.3)
    elbow = (28.5 + sx - 4 * strike + lean * 0.4, 33 - 5 * strike - 1 * hurt)
    parts = [
        Cap(35 + sx * 0.4, 44, 3, 38 + sx * 0.2 + 3 * strike, 59, 3, 2.8, 2.3, legs, tone=-0.12),
        Ell(37.5 + sx * 0.2 + 3 * strike, 60.6, 3, 3.6, 2.0, 2, "wood", tone=-0.3),
        Cap(29 + sx * 0.4, 44, 9, 27 + sx * 0.2 - 4 * strike, 59, 9, 3.0, 2.4, legs, tone=0.0, grain=0.06, angle=PI2),
        Ell(25.5 + sx * 0.2 - 4 * strike, 60.6, 9, 4, 2.0, 2, "wood", tone=-0.2),
        Cap(31 + sx + lean * 0.6, 26, 6, 32 + sx, 44, 6, 6.6, 7.0, tunic, tone=-0.12, **cloth),
        Ell(32 + sx, 36, 12, 7.4, 1.2, 1.5, "bark", tone=0.0),
    ]
    if guard:
        parts += [
            Cap(30 + sx + lean * 0.5, 27, 12.5, 30 + sx, 44, 12.5, 3.2, 3.6, "ochre", tone=-0.3, **cloth),  # tabard
            Ell(hx + 1, hy + 1, 10, 5.0, 5.8, 5, "skin", tone=0.0),  # face
            Ell(hx + 1.5, hy - 3.5, 12, 5.6, 3.4, 5, "iron", tone=0.0, sheen=0.6),  # the kettle hat's crown
            Ell(hx + 1.5, hy - 1.5, 13, 9.5, 1.4, 7, "iron", tone=-0.05, sheen=0.5),  # brim
        ]
        weapon = [Cap(hand[0] + 0.5, hand[1] - 32 + 4 * strike, 18, hand[0] + 1.5, hand[1] + 20, 18, 0.8, 0.8, "wood", tone=0.0),
                  Cap(hand[0] + 0.5, hand[1] - 34 + 4 * strike, 18.5, hand[0] - 5, hand[1] - 30 + 4 * strike, 18.5, 2.6, 1.0, "iron", tone=0.05, sheen=0.6),
                  Cap(hand[0] + 0.5, hand[1] - 38 + 4 * strike, 18.5, hand[0] + 0.5, hand[1] - 32 + 4 * strike, 18.5, 0.7, 0.4, "iron", tone=0.1)]
    elif smuggler:
        # Wendt's quiet man: a tarred oilskin coat, a knitted cap pulled low, a black beard, a boat hook
        parts += [
            Ell(31 + sx + lean * 0.8, 24 + b * 0.3, 8, 8.0, 4.6, 5, tunic, tone=-0.18, sheen=0.35, **cloth),  # coat's shoulders, tarred
            Cap(31 + sx + lean * 0.6, 28, 11, 33 + sx, 50, 11, 6.0, 7.6, tunic, tone=-0.25, sheen=0.3, **cloth),  # long coat skirts
            Ell(hx + 1, hy + 1, 10, 5.0, 5.8, 5, "skin", tone=-0.05),  # face
            Ell(hx + 0.5, hy + 4.5, 12, 4.6, 3.4, 4, "black", tone=0.1, grain=0.2, angle=PI2),  # beard
            Ell(hx + 1.5, hy - 3, 12.5, 5.8, 3.6, 5, "woad", tone=-0.25, grain=0.25, angle=0.0),  # knitted cap
            Cap(hx - 3.5, hy - 1.2, 13.5, hx + 6, hy - 1.6, 13.5, 1.4, 1.4, "woad", tone=-0.1, grain=0.3, angle=0.0),  # its rolled rim
        ]
        tip = (hand[0] - 2 - 2 * strike, hand[1] - 26 + 10 * strike)
        weapon = [Cap(hand[0] + 1, hand[1] + 14, 18, tip[0], tip[1], 18, 0.8, 0.8, "wood", tone=0.0),
                  Cap(tip[0], tip[1], 18.5, tip[0] - 4, tip[1] - 2, 18.5, 0.9, 0.6, "iron", tone=0.05, sheen=0.6),
                  Cap(tip[0] - 4, tip[1] - 2, 18.5, tip[0] - 5, tip[1] + 2, 18.5, 0.6, 0.4, "iron", tone=0.1, sheen=0.6)]
    else:
        parts += [
            Ell(31 + sx + lean * 0.8, 24 + b * 0.3, 8, 9.0, 6.0, 6, hood, tone=-0.05, **cloth),  # hood's cape
            Ell(hx + 1.5, hy, 10, 6.5, 7, 6, hood, tone=0.0, grain=0.06, angle=1.0),
            Ell(hx - 2.5, hy + 2, 13, 2.8, 3.6, 3, "bark", tone=-0.7),
            Cap(hx - 5.5, hy - 2.5, 15, hx + 1, hy - 4, 15, 1.6, 2.0, hood, tone=0.06),
        ]
        tip = (hand[0] - 9 - 4 * strike, hand[1] + 10 - 22 * strike)
        weapon = [Cap(hand[0], hand[1], 18, tip[0], tip[1], 18, 0.9, 0.8, "wood", tone=0.05),
                  Cap(tip[0] + 1, tip[1] - 3, 18.5, tip[0] - 1, tip[1] + 3, 18.5, 2.4, 1.2, "iron", tone=0.0, sheen=0.6)]
    parts += [
        Cap(shoulder[0], shoulder[1], 14, elbow[0], elbow[1], 15, 2.7, 2.3, tunic, tone=-0.2, **cloth),
        Cap(elbow[0], elbow[1], 15, hand[0] + 1.5, hand[1] - 0.5, 16, 2.3, 2.0, tunic, tone=-0.18, **cloth),
        Ell(hand[0], hand[1], 17, 1.8, 1.8, 1.8, "skin", tone=0.0),
        *weapon,
    ]
    glints = []
    if guard:
        glints = [(hx - 2, hy, "bark", 0), (hx + 1.5, hy, "bark", 0), *[(hx - 2.5 + i, hy + 3, "wood", 2) for i in range(4)]]
    elif smuggler:
        glints = [(hx - 2, hy + 0.5, "bark", 0), (hx + 1.5, hy + 0.5, "bark", 0), (hx - 1, hy + 3.5, "earth", 0), (hx, hy + 3.5, "earth", 0)]
    else:
        glints = [(hx - 3.5, hy + 1, "ember", 4), (hx - 1.5, hy + 1, "ember", 3)]  # eyes in the hood's shadow
    return parts, glints, W, 31 if guard else 37 if smuggler else 33


def wodnik(b=0.0, strike=0.0, hurt=0.0):
    """The Wodnik: a squat old water-man, fat and frog-wide, in a sodden green coat that drips from the left tail,
    a red cap, a beard of weed, webbed hands. Strike: he heaves forward, arm up, water flying; hurt: he rocks back."""
    sx = -7 * strike + 5 * hurt
    hx, hy = 34 + sx - 3 * strike, 38 - b + 2 * strike - 3 * hurt
    D, G = "drowned", "pine"
    skin = dict(blotch=0.28, sheen=0.42, grain=0.04, angle=1.2)
    coat = dict(grain=0.03, angle=PI2, flat=0.45, sheen=0.15, vgrad=0.3)
    reach = strike
    parts = [
        Cap(66 + sx, 50, 2, 76 + sx, 64, 2, 4.0, 3.2, G, tone=-0.3, **coat),  # far arm
        Cap(76 + sx, 64, 2, 75 + sx, 74, 2, 3.0, 2.4, D, tone=-0.25, **skin),
        Cap(60 + sx * 0.3, 74, 3, 62 + sx * 0.2, 91, 3, 5.0, 4.2, D, tone=-0.22, **skin),  # far leg
        Ell(61 + sx * 0.2, 93, 3, 6, 1.8, 3, D, tone=-0.28),
        Ell(60 + sx, 60, 2, 12, 17, 9, G, tone=-0.38, **coat),  # coat's back
        Cap(64 + sx, 66, 3, 69 + sx, 88, 3, 5, 3, G, tone=-0.4, **coat),  # the dripping left tail
        Ell(50 + sx * 0.7, 66 + 0.5 * b, 8, 18 + b, 16 + 0.6 * b, 14, D, tone=-0.2, blotch=0.5, sheen=0.4),  # belly
        Cap(44 + sx * 0.3, 76, 12, 42 + sx * 0.2, 91, 12, 6.0, 5.0, D, tone=0.0, **skin),  # near leg
        Ell(40 + sx * 0.2, 93, 12, 7.5, 2.0, 3, D, tone=-0.04),
        Cap(37 + sx, 46, 14, 35 + sx, 78, 14, 6.0, 9.0, G, tone=-0.24, **coat),  # coat's open front
        Cap(60 + sx, 48, 13, 63 + sx, 78, 13, 5.0, 7.0, G, tone=-0.34, **coat),
        Cap(hx + 10, hy - 6, 9, hx + 16, hy + 26, 9, 3.0, 1.4, "grass", tone=-0.18, sheen=0.3),  # weed hair down the back
        Ell(hx, hy, 15, 13, 10.5, 11, D, tone=-0.08, **skin),  # the wide frog head
        Ell(hx - 3, hy + 7, 17, 10, 4.5, 8, D, tone=-0.14, **skin),
        *[Cap(hx - 9 + i * 2.4, hy + 9, 19 - abs(i - 3) * 0.4, hx - 10 + i * 2.6 + (i % 2) * 2 - 2 * strike, hy + 22 + (8, 14, 10, 18, 12, 6, 15, 9)[i], 18.5,
              1.6, 0.5, "grass", tone=0.02 - 0.05 * (i % 3), sheen=0.35, grain=0.2, angle=PI2) for i in range(8)],
        Ell(hx + 2, hy - 8, 17, 11, 4.2, 7, "cloak", tone=-0.06, sheen=0.25),  # red cap
        Cap(hx + 4, hy - 10, 16, hx + 13, hy - 12, 14, 5.5, 2.0, "cloak", tone=-0.04, sheen=0.25),
        Cap(hx + 13, hy - 12, 14, hx + 15, hy - 5, 13, 2.0, 1.2, "cloak", tone=-0.16),
        Cap(40 + sx, 52 + 0.5 * b, 21, 30 + sx - 6 * reach, 64 - 8 * reach, 21, 4.6, 4.0, G, tone=-0.16, **coat),  # near arm
        Cap(30 + sx - 6 * reach, 64 - 8 * reach, 21, 22 + sx - 12 * reach, 70 - 16 * reach, 22, 3.2, 2.6, D, tone=-0.08, **skin),
        Ell(20 + sx - 12 * reach, 72 - 17 * reach, 23, 4.2, 3.4, 2.5, D, tone=-0.04, sheen=0.4),  # webbed hand
    ]
    ex, ey = hx - 7, hy - 2
    glints = [
        (ex, ey, "bone", 7), (ex + 1, ey, "bone", 6), (ex, ey + 1, "bone", 6), (ex + 1, ey + 1, "bone", 5), (ex + 0.5, ey + 0.5, "bark", 0),
        (ex + 8, ey, "bone", 6), (ex + 9, ey, "bone", 5), (ex + 8, ey + 1, "bone", 5), (ex + 9, ey + 1, "bone", 4), (ex + 8.5, ey + 0.5, "bark", 0),
        *[(hx - 12 + i, hy + 6, "earth", 0) for i in range(11)],
        *[(hx - 11 + i, hy + 7, "earth", 0) for i in range(9 if strike else 0)],
        (69 + sx, 90 + 3 * b, "water", 7), (68 + sx, 93, "water", 6), (hx - 2, hy + 30 + 3 * b, "water", 7),
        (20 + sx - 12 * reach, 77 - 17 * reach + 3 * b, "water", 7),
    ]
    if strike:
        glints += [(12 + i * 3, 30 + (i * 7) % 11, "water", 7) for i in range(6)]
    return parts, glints, BOSS, 41


def werewolf(b=0.0, strike=0.0, hurt=0.0):
    """Wilkołak z rozstajów: a man gone wolf, upright and hunched, grey fur, rags of a linen shirt at the waist,
    long clawed arms, a wolf's head low and forward. Strike: a raking slash; hurt: he rears back, head up."""
    sx = -6 * strike + 4 * hurt
    hx, hy = 30 + sx - 5 * strike, 30 - b + 4 * strike - 5 * hurt
    F = "wolf"
    fur = dict(grain=0.1, angle=1.3, vgrad=0.2)
    reach = strike
    gape = strike
    parts = [
        Cap(62 + sx, 40, 2, 67 + sx, 58, 2, 4.0, 3.2, F, tone=-0.28, **fur),  # far arm
        Cap(67 + sx, 58, 2, 66 + sx, 74, 2, 3.0, 2.2, F, tone=-0.3, **fur),
        *[Cap(66 + sx, 74, 2, 64 + sx + k * 2, 80, 2, 0.8, 0.4, "bone", tone=-0.2) for k in range(3)],
        Cap(62 + sx * 0.3, 62, 3, 67 + sx * 0.2, 76, 3, 6.0, 4.0, F, tone=-0.26, **fur),  # far leg
        Cap(67 + sx * 0.2, 76, 3, 63 + sx * 0.1, 91, 3, 3.6, 2.6, F, tone=-0.3, **fur),
        Ell(60 + sx * 0.1, 93, 3, 5, 1.8, 3, F, tone=-0.34),
        Cap(64 + sx, 62, 4, 82 + sx + 2 * hurt, 74 - 6 * strike, 4, 4.0, 2.2, F, tone=-0.14, grain=0.25, angle=1.0),  # tail
        Ell(57 + sx * 0.6, 62, 6, 11, 9, 8, F, tone=-0.08, **fur),  # hips
        Ell(53 + sx * 0.8, 47 + 0.5 * b, 8, 14, 16 + 0.6 * b, 10, F, tone=-0.02, **fur),  # chest and hunched back
        Ell(56 + sx * 0.6, 63, 10, 11.5, 4.5, 8, "bone", tone=-0.28, blotch=0.4, flat=0.4, grain=0.12, angle=PI2),  # shirt rags
        *[Cap(50 + sx * 0.6 + i * 4, 64, 11, 49 + sx * 0.6 + i * 4 + (i % 2) * 2, 70 + (5, 2, 6, 3)[i], 11, 1.6, 0.6, "bone", tone=-0.3, blotch=0.3)
          for i in range(4)],
        Cap(50 + sx * 0.3, 64, 12, 45 + sx * 0.2, 78, 12, 6.5, 4.6, F, tone=0.0, **fur),  # near leg
        Cap(45 + sx * 0.2, 78, 12, 49 + sx * 0.1, 91, 12, 3.8, 2.8, F, tone=-0.04, **fur),
        Ell(45 + sx * 0.1, 93, 12, 5.5, 1.8, 3, F, tone=-0.08),
        *[Cap(41 + sx + i * 2.4, 32 + i * 2 + b * 0.3, 15, 38 + sx + i * 2.4, 40 + i * 2.2, 15, 2.0, 0.7, F, tone=0.1 - 0.03 * i, grain=0.1, angle=1.3)
          for i in range(5)],  # the ruff
        Cap(48 + sx, 38, 13, hx + 5, hy + 1, 15, 7.0, 5.5, F, tone=0.02, **fur),  # neck
        Ell(hx + 1, hy, 16, 7.5, 6.5, 7, F, tone=0.06, grain=0.08, angle=0.3, vgrad=0.15),
        Cap(hx - 3, hy + 0.5 - gape, 18, hx - 16, hy + 3 - gape, 18, 3.8, 2.4, F, tone=0.1, vgrad=0.2),  # muzzle
        Cap(hx - 3, hy + 4.5 + gape, 17, hx - 14, hy + 5 + 3 * gape, 17, 2.6, 1.6, F, tone=-0.04),  # jaw
        Cap(hx + 3, hy - 5, 15, hx + 5 + 3 * strike, hy - 13 + 3 * strike, 15, 2.4, 0.6, F, tone=0.0),  # ears
        Cap(hx + 6.5, hy - 4, 13, hx + 9 + 3 * strike, hy - 11 + 3 * strike, 13, 2.4, 0.6, F, tone=-0.2),
        Cap(46 + sx, 40 + 0.5 * b, 20, 38 + sx - 8 * reach, 56 - 22 * reach, 20, 4.6, 3.6, F, tone=0.02, **fur),  # near arm
        Cap(38 + sx - 8 * reach, 56 - 22 * reach, 20, 30 + sx - 18 * reach, 68 - 26 * reach, 21, 3.4, 2.6, F, tone=0.0, **fur),
        *[Cap(30 + sx - 18 * reach, 68 - 26 * reach, 22, 26 + sx - 24 * reach + k * 2.4, 74 - 24 * reach + (k % 2), 22, 1.0, 0.4, "bone", tone=0.1)
          for k in range(4)],
    ]
    glints = [(hx - 3, hy - 2, "ember", 6), (hx - 2, hy - 2, "ember", 4), (hx + 1.5, hy - 2.5, "ember", 4),
              (hx - 17, hy + 2 - gape, "bark", 0), (hx - 16.5, hy + 1 - gape, "bark", 1)]
    if strike:
        glints += [(hx - 15 + i, hy + 3.4, "bone", 7) for i in range(0, 11, 2)]
        glints += [(hx - 13 + i, hy + 4.6, "bone", 6) for i in range(0, 9, 2)]
        glints += [(hx - 15 + i, hy + 4, "herb", 2) for i in range(11)]
    else:
        glints += [(hx - 15 + i, hy + 4.2, "earth", 0) for i in range(11)]
    return parts, glints, BOSS, 43


def bandit(b=0.0, strike=0.0, hurt=0.0):
    return human(b, strike, hurt, "zboj")


def guard(b=0.0, strike=0.0, hurt=0.0):
    return human(b, strike, hurt, "guard")


def battle(fn):
    """Idle ×4, strike, hurt."""
    out = []
    for b, s, h in ((0, 0, 0), (0.5, 0, 0), (1, 0, 0), (0.5, 0, 0), (0, 1, 0), (0, 0, 1)):
        parts, glints, size, seed = fn(b, s, h)
        out.append(render(size, size, parts, seed=seed, glints=glints, contour=2.2))
    return out


def small(fn, k):
    """The map sprite: four idle frames of the same sculpture at scale k, trimmed to its box."""
    frames = []
    for b in (0, 0.5, 1, 0.5):
        parts, glints, size, seed = fn(b, 0, 0)
        p, g = scaled(parts, glints, k)
        n = int(round(size * k))
        frames.append(render(n, n, p, seed=seed, glints=g, contour=2.2))
    alpha = np.max([f[..., 3] for f in frames], axis=0) > 0
    ys, xs = np.where(alpha)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return [f[y0:y1, x0:x1].copy() for f in frames]


# enemy id → (figure, map scale); enemies.json ids that share a figure are listed together in the builder
SCULPTED = {
    "ognik": (wisp, 0.5),
    "kruk": (raven, 0.42),
    "zmija": (viper, 0.42),
    "blotnik": (mud, 0.42),
    "topielica": (drowned_woman, 0.44),
    "zboj": (bandit, 0.44),
    "straz": (guard, 0.44),
    "wodnik": (wodnik, 0.42),
    "wilkolak": (werewolf, 0.42),
}
ENEMIES = {
    "ognik": ["ognik", "roj-ognikow", "roj-ognikow-2"],
    "kruk": ["kruki", "kruki-2"],
    "zmija": ["zmija-bagienna"],
    "blotnik": ["blotnik"],
    "topielica": ["topielica"],
    "zboj": ["zboj"],
    "straz": ["straz-miejska"],
    "wodnik": ["boss-wodnik"],
    "wilkolak": ["boss-wilkolak"],
}
