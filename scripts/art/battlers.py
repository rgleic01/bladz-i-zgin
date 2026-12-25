"""Battle sprites for the painted look, sculpted with sculpt.py. All face left (the battle flips enemies to face
the party); 64×64 texels, feet on row 62, shown at 3× like the backdrops.

Each figure is a function of a pose: idle breathing (0..1 over four frames), `strike` (lunging at the party) and
`hurt` (recoiling). The builder turns that into a sheet: idle ×4, strike, hurt.
"""
import math
from dataclasses import replace

from sculpt import Cap, Ell, render

W = H = 64


def swap(parts, glints, pal):
    """The same figure in other ramps (`pal`: ramp → ramp), e.g. a black dog from the wolf."""
    if not pal:
        return parts, glints
    return [replace(p, ramp=pal.get(p.ramp, p.ramp)) for p in parts], [(x, y, pal.get(r, r), s) for x, y, r, s in glints]


def utopiec(breath=0.0, strike=0.0, hurt=0.0, pal=None):
    """A drowned boy gone wrong: a sagging belly on bony legs, hunched, head pushed forward under a sodden red cap,
    weed for hair, skin mottled and wet."""
    sx = -7 * strike + 3 * hurt  # lunge towards the party (left before flipping) or reel back
    b = breath
    hx, hy = 21 + sx - 3 * strike + 2 * hurt, 24 - 0.8 * b + 1 * strike - 3 * hurt
    reach = strike
    skin = dict(blotch=0.22, sheen=0.35, grain=0.04, angle=1.2)
    parts = [
        # far leg and arm, in shadow
        Cap(39 + sx * 0.3, 49, 2, 41 + sx * 0.2, 55, 3, 2.4, 2.0, "drowned", tone=-0.2, **skin),
        Cap(41 + sx * 0.2, 55, 3, 40 + sx * 0.2, 61, 2, 2.0, 1.6, "drowned", tone=-0.22, **skin),
        Ell(39 + sx * 0.2, 61.6, 2, 3.4, 1.4, 2, "drowned", tone=-0.25),
        Cap(43 + sx, 32 + b, 4, 46 + sx - 10 * reach, 44 - 4 * reach, 5, 2.0, 1.5, "drowned", tone=-0.18, **skin),
        Cap(46 + sx - 10 * reach, 44 - 4 * reach, 5, 47 + sx - 12 * reach, 50 - 4 * reach, 5, 1.4, 0.7, "drowned", tone=-0.18),
        # the coat's back: hunched shoulders, soaked dark
        Ell(35 + sx, 36 + b * 0.5, 0, 10.5, 13, 7, "pine", tone=-0.3, grain=0.06, angle=math.pi / 2, flat=0.4, sheen=0.25),
        Cap(37 + sx, 40, 1, 38 + sx, 51, 1, 7, 6, "pine", tone=-0.34, grain=0.08, angle=math.pi / 2, flat=0.45, sheen=0.2),
        Ell(33 + sx, 50, 1, 11, 4, 6, "pine", tone=-0.36, grain=0.1, angle=math.pi / 2, flat=0.4),  # sodden hem
        # near leg: thin, a knobbly knee
        Cap(29 + sx * 0.3, 49, 8, 26 + sx * 0.2, 55, 9, 2.6, 2.3, "drowned", **skin),
        Ell(26 + sx * 0.2, 55, 10, 2.6, 2.2, 2.4, "drowned", tone=0.04),
        Cap(26 + sx * 0.2, 55, 9, 27 + sx * 0.2, 61, 8, 2.1, 1.7, "drowned", tone=-0.04, **skin),
        Ell(25 + sx * 0.2, 61.6, 8, 4.2, 1.4, 3, "drowned", tone=-0.06),
        # the belly: pear-shaped, sagging low, veined
        Ell(31 + sx, 42 + b * 0.3, 6, 12 + 0.8 * b, 10 + 0.5 * b, 10, "drowned", tone=-0.02, blotch=0.3, sheen=0.45),
        Ell(31 + sx, 36 + b * 0.3, 4, 9, 7, 8, "drowned", tone=-0.06, blotch=0.3, sheen=0.3),
        # the coat's open front
        Cap(23 + sx, 29 + b, 10, 20 + sx, 48, 9, 3.0, 3.8, "pine", tone=-0.26, grain=0.08, angle=math.pi / 2, flat=0.35, sheen=0.25),
        # head pushed forward and down, a heavy jaw
        Ell(hx, hy, 13, 8.5, 7.5, 8, "drowned", tone=0.0, blotch=0.25, sheen=0.4),
        Ell(hx - 3, hy + 5, 15, 5.5, 3.2, 4, "drowned", tone=-0.08, blotch=0.2),
        # weed hanging from under the cap, over the face
        Cap(hx + 6, hy - 4, 14, hx + 9, hy + 9, 13, 1.6, 0.8, "grass", tone=-0.12, sheen=0.3),
        Cap(hx + 2, hy - 5, 17, hx + 1, hy + 4, 18, 1.3, 0.6, "grass", tone=-0.02, sheen=0.3),
        Cap(hx - 3, hy - 5, 17, hx - 6, hy + 1, 18, 1.2, 0.6, "grass", tone=-0.08, sheen=0.3),
        Cap(hx - 7, hy - 3, 15, hx - 9, hy + 6, 15, 1.1, 0.5, "grass", tone=-0.1, sheen=0.3),
        # the red cap, small, soaked and flopped over to the back
        Ell(hx + 1, hy - 5, 16, 7.5, 3.2, 5, "cloak", tone=-0.12, sheen=0.25),
        Cap(hx + 2, hy - 7, 15, hx + 8, hy - 9, 13, 4.5, 1.6, "cloak", tone=-0.1, sheen=0.25),
        Cap(hx + 8, hy - 9, 13, hx + 10, hy - 4, 12, 1.6, 1.0, "cloak", tone=-0.2),
        # near arm: thin, hanging forward, long fingers
        Cap(28 + sx, 31 + b, 16, 23 + sx - 9 * reach, 41 - 8 * reach, 16, 3.0, 2.6, "pine", tone=-0.2, grain=0.06, angle=1.3, flat=0.3, sheen=0.3),
        Cap(23 + sx - 9 * reach, 41 - 8 * reach, 16, 17 + sx - 13 * reach, 48 - 9 * reach, 16, 1.8, 1.4, "drowned", tone=-0.03, **skin),
        Cap(17 + sx - 13 * reach, 48 - 9 * reach, 17, 14 + sx - 16 * reach, 53 - 8 * reach, 17, 1.1, 0.5, "drowned", tone=0.02),
        Cap(18 + sx - 13 * reach, 48 - 9 * reach, 17, 17 + sx - 16 * reach, 54 - 8 * reach, 17, 1.0, 0.5, "drowned", tone=-0.04),
    ]
    ex, ey = hx - 5, hy - 0.5
    glints = [
        # wide, pale, unblinking eyes with pinprick pupils
        (ex, ey, "bone", 6), (ex + 1, ey, "bone", 7), (ex, ey + 1, "bone", 5), (ex + 1, ey + 1, "bone", 6), (ex + 0.5, ey + 0.5, "bark", 0),
        (ex + 5, ey, "bone", 5), (ex + 6, ey, "bone", 6), (ex + 5, ey + 1, "bone", 4), (ex + 6, ey + 1, "bone", 5), (ex + 5.5, ey + 0.5, "bark", 0),
        # a lipless mouth hanging open, wider when it strikes
        *[(hx - 8 + i, hy + 5, "earth", 0) for i in range(6)],
        *[(hx - 7 + i, hy + 6, "earth", 0) for i in range(4 + 2 * int(strike))],
        *[(hx - 6 + i, hy + 7, "earth", 0) for i in range(3 if strike else 0)],
        # water running off it
        (14 + sx - 16 * reach, 55 - 8 * reach + 2 * b, "water", 7),
        (hx - 5, hy + 9 + 2 * b, "water", 7), (hx - 5, hy + 10 + 2 * b, "water", 5),
        (31 + sx, 53 + 3 * b, "water", 6),
        (45 + sx, 50 + 2 * b, "water", 6),
        (hx + 9, hy + 11 + 2 * b, "water", 7),
    ]
    parts, glints = swap(parts, glints, pal)
    return render(W, H, parts, seed=3, glints=glints)


def wolf(breath=0.0, strike=0.0, hurt=0.0, pal=None):
    """A lean grey wolf, head low, eyes catching the light. Strike: a lunge with bared teeth; hurt: it shies back."""
    sx = -6 * strike + 3 * hurt
    b = breath
    head_dx, head_dy = -4 * strike + 2 * hurt, 3 * strike - 4 * hurt
    hx, hy = 13 + sx + head_dx, 30 + head_dy
    fur = dict(grain=0.06, angle=0.15, vgrad=0.22)
    gape = strike
    F = "wolf"
    parts = [
        # far legs, in shadow
        Cap(28 + sx, 44, 1, 29 + sx - 4 * strike, 53, 1, 2.6, 1.8, F, tone=-0.24, **fur),
        Cap(29 + sx - 4 * strike, 53, 1, 28 + sx - 6 * strike, 60, 1, 1.7, 1.5, F, tone=-0.26),
        Ell(27 + sx - 6 * strike, 61.4, 1, 2.8, 1.3, 2, F, tone=-0.3),
        Cap(50 + sx, 41, 1, 55 + sx + 2 * strike, 50, 1, 3.6, 2.4, F, tone=-0.26, **fur),
        Cap(55 + sx + 2 * strike, 50, 1, 53 + sx + 3 * strike, 60, 1, 1.7, 1.4, F, tone=-0.3),
        Ell(52 + sx + 3 * strike, 61.4, 1, 2.8, 1.3, 2, F, tone=-0.32),
        # tail, low and bushy, dark tip
        Cap(55 + sx, 35, 4, 60 + sx + 1 * hurt, 46 - 4 * strike, 5, 3.0, 3.2, F, tone=-0.08, grain=0.22, angle=1.2, vgrad=0.15),
        Cap(60 + sx + 1 * hurt, 46 - 4 * strike, 5, 61 + sx + 1 * hurt, 51 - 4 * strike, 5, 3.0, 1.4, F, tone=-0.3, grain=0.2, angle=1.4),
        # body: haunches, ribs, deep chest; darker along the spine, paler below
        Ell(46 + sx, 37, 6, 10, 8.5, 8, F, tone=-0.02, **fur),
        Ell(34 + sx, 37 + 0.3 * b, 8, 13, 8 + 0.6 * b, 9, F, tone=0.0, **fur),
        Ell(23 + sx, 37 + head_dy * 0.3, 11, 7, 9, 8, F, tone=0.1, grain=0.08, angle=1.3, vgrad=0.25),  # chest
        # the ruff: shaggy tufts down the neck and chest
        *[Cap(19 + sx + i * 2.2, 31 + i * 1.5 + head_dy * 0.4, 14, 17 + sx + i * 2.2, 37 + i * 1.6 + head_dy * 0.4, 14, 1.6, 0.6, F,
              tone=0.12 - 0.04 * i, grain=0.1, angle=1.3) for i in range(4)],
        # near legs: long and thin, angled joints, big paws
        Cap(48 + sx, 40, 12, 53 + sx + 2 * strike, 49, 12, 4.4, 2.4, F, tone=-0.02, **fur),
        Cap(53 + sx + 2 * strike, 49, 12, 50 + sx + 3 * strike, 60, 12, 1.9, 1.6, F, tone=-0.08),
        Ell(49 + sx + 3 * strike, 61.4, 12, 3.2, 1.4, 2, F, tone=-0.12),
        Cap(23 + sx, 43, 14, 22 + sx - 6 * strike, 52 - 2 * strike, 14, 3.0, 1.9, F, tone=0.02, **fur),
        Cap(22 + sx - 6 * strike, 52 - 2 * strike, 14, 20 + sx - 8 * strike, 60, 14, 1.8, 1.6, F, tone=-0.02),
        Ell(19 + sx - 8 * strike, 61.4, 14, 3.2, 1.4, 2, F, tone=-0.06),
        # neck and head, carried low
        Cap(26 + sx, 32, 13, hx + 4, hy, 15, 6.5, 4.8, F, tone=0.03, grain=0.08, angle=0.6, vgrad=0.2),
        Ell(hx + 1, hy, 16, 5.6, 4.8, 5.2, F, tone=0.06, grain=0.08, angle=0.3, vgrad=0.15),
        # long muzzle (the jaw drops on the strike)
        Cap(hx - 2, hy + 0.5 - gape, 18, hx - 12, hy + 2 - gape, 18, 2.8, 1.7, F, tone=0.12, vgrad=0.2),
        Cap(hx - 2, hy + 3 + gape, 17, hx - 10, hy + 3.5 + 2 * gape, 17, 1.9, 1.2, F, tone=-0.04),
        # small ears, laid back when it lunges
        Cap(hx + 3, hy - 3.5, 15, hx + 4 + 3 * strike, hy - 8.5 + 3 * strike, 15, 1.8, 0.5, F, tone=0.0),
        Cap(hx + 5.5, hy - 3, 13, hx + 7.5 + 3 * strike, hy - 7.5 + 3 * strike, 13, 1.8, 0.5, F, tone=-0.2),
    ]
    glints = [
        (hx - 2, hy - 1.5, "ember", 6), (hx - 1, hy - 1.5, "ember", 4),  # eye-shine
        (hx - 13, hy + 1 - gape, "bark", 0), (hx - 12.5, hy + 0 - gape, "bark", 1),  # nose
        *[(hx - 11 + i, hy + 2.4, "earth", 0) for i in range(8 if not strike else 0)],  # mouth line
    ]
    if strike:
        glints += [(hx - 11 + i, hy + 1.2, "bone", 7) for i in range(0, 8, 2)]  # teeth
        glints += [(hx - 9 + i, hy + 3.2, "bone", 6) for i in range(0, 6, 2)]
        glints += [(hx - 11 + i, hy + 2.2, "herb", 2) for i in range(8)]
    parts, glints = swap(parts, glints, pal)
    return render(W, H, parts, seed=5, glints=glints, contour=2.0)


def upior(breath=0.0, strike=0.0, hurt=0.0):
    """A corpse risen from the grave: tall, stooped and gaunt, a grave-stained shroud clinging to the shoulder blades,
    a long grey skull of a face with dark blood at the mouth, long arms and nails.
    Strike: it lunges with its hands; hurt: it reels, head thrown back."""
    sx = -5 * strike + 3 * hurt
    b = breath
    stoop = 5 * strike - 3 * hurt
    hx, hy = 20 + sx - stoop * 0.8, 15 + stoop * 0.6 - 0.6 * b
    reach = strike
    cloth = dict(grain=0.12, angle=math.pi / 2 - 0.08, flat=0.25, vgrad=0.2, blotch=0.35)
    S = "bone"
    G = "livid"  # grey dead skin, flushed
    parts = [
        # far arm, in shadow, hanging long
        Cap(36 + sx, 23 + b * 0.5, 2, 38 + sx - 14 * reach, 37 - 8 * reach, 3, 2.2, 1.8, S, tone=-0.36, **cloth),
        Cap(38 + sx - 14 * reach, 37 - 8 * reach, 3, 36 + sx - 20 * reach, 47 - 12 * reach, 3, 1.4, 1.0, G, tone=-0.25),
        Cap(36 + sx - 20 * reach, 47 - 12 * reach, 3, 35 + sx - 23 * reach, 52 - 12 * reach, 3, 0.8, 0.4, G, tone=-0.3),
        # the shroud: sharp shoulder blades, a hollow back, narrowing to the knees
        Ell(33 + sx - stoop * 0.4, 22 + b * 0.4, 6, 6, 5.5, 5, S, tone=-0.14, **cloth),
        Ell(27 + sx - stoop * 0.5, 22 + b * 0.4, 9, 6, 5, 5, S, tone=-0.1, **cloth),
        Cap(31 + sx - stoop * 0.3, 25, 6, 30 + sx, 48, 6, 7.5, 6.5, S, tone=-0.2, **cloth),
        # torn strips hanging to the shins
        *[Cap(25 + i * 2.6 + sx, 47, 8 - abs(i - 2), 24 + i * 2.8 + sx + (i % 2), 51 + (5, 2, 6, 1, 4, 3)[i], 8 - abs(i - 2), 1.5, 0.6, S,
              tone=-0.24 - 0.03 * i, grain=0.1, angle=math.pi / 2, flat=0.3, blotch=0.3) for i in range(6)],
        # bare shins and long feet, grey
        Cap(27 + sx * 0.3, 51, 4, 26 + sx * 0.2, 61, 4, 1.6, 1.3, G, tone=-0.12),
        Ell(24 + sx * 0.2, 61.5, 4, 3.8, 1.3, 2, G, tone=-0.16),
        Cap(34 + sx * 0.3, 51, 2, 35 + sx * 0.2, 61, 2, 1.5, 1.2, G, tone=-0.26),
        Ell(34 + sx * 0.2, 61.5, 2, 3.4, 1.2, 2, G, tone=-0.3),
        # the fallen hood behind the neck, and a thin neck
        Ell(hx + 7, hy + 6, 6, 6, 4.5, 4, S, tone=-0.26, **cloth),
        Cap(29 + sx - stoop * 0.5, 21, 9, hx + 2, hy + 5, 11, 2.6, 2.0, G, tone=-0.14),
        # a long skull of a face: high bald crown, heavy brow, hollow cheek, long jaw
        Ell(hx + 1, hy - 1, 11, 5.4, 6.2, 5.5, G, tone=0.06, blotch=0.3),
        Ell(hx - 2, hy - 1.2, 14.5, 3.2, 1.0, 1.2, G, tone=0.06),  # brow
        Ell(hx - 1, hy + 5, 12, 3.8, 3.2, 3.5, G, tone=-0.06, blotch=0.2),  # jaw
        # near arm: reaching, long fingers with long nails
        Cap(26 + sx - stoop * 0.4, 23 + b * 0.5, 14, 20 + sx - 12 * reach, 36 - 10 * reach, 15, 2.6, 2.0, S, tone=-0.06, **cloth),
        Cap(20 + sx - 12 * reach, 36 - 10 * reach, 15, 15 + sx - 18 * reach, 45 - 14 * reach, 16, 1.4, 1.1, G, tone=0.0, blotch=0.2),
        *[Cap(15 + sx - 18 * reach, 45 - 14 * reach, 16 + k, 12.5 + sx - 21 * reach + k, 51 - 14 * reach + (k % 2), 16 + k, 0.8, 0.45, G,
              tone=-0.02 + 0.04 * k) for k in range(3)],
    ]
    ex, ey = hx - 3, hy + 0.2
    glints = [
        # sunken sockets with a dull red spark
        (ex, ey, "bark", 0), (ex + 1, ey, "bark", 0), (ex, ey + 1, "bark", 1), (ex + 0.5, ey + 0.5, "ember", 3),
        (ex + 3.6, ey, "bark", 0), (ex + 4.6, ey, "bark", 1), (ex + 4.1, ey + 0.5, "ember", 2),
        (hx - 3.5, hy + 2.5, G, 2), (hx - 3.5, hy + 3.5, G, 2),  # the hollow under the cheekbone
        # mouth: open, dark, blood at the lip and the chin
        *[(hx - 4 + i, hy + 5, "herb", 0) for i in range(4)],
        *[(hx - 4 + i, hy + 6, "herb", 1) for i in range(3 if strike else 2)],
        (hx - 4.5, hy + 6.5, "herb", 3), (hx - 4.2, hy + 7.5, "herb", 2), (hx - 2, hy + 8, "herb", 2),
        # long nails
        (12.5 + sx - 21 * reach, 52 - 14 * reach, "bone", 6), (13.5 + sx - 21 * reach, 52 - 14 * reach, "bone", 5),
    ]
    return render(W, H, parts, seed=7, glints=glints, contour=2.2)


def hero(breath=0.0, strike=0.0, hurt=0.0):
    """The stranger, as on the map: a faded red hood and short cape over a brown wool tunic, dark trousers and boots,
    a plain sword held low. Faces left, towards the enemies. Strike: a step and a forward cut; hurt: he staggers back."""
    sx = -3 * strike + 3 * hurt
    b = breath
    lean = -3 * strike + 2 * hurt
    hx, hy = 27 + sx + lean, 15 - 0.5 * b + 1 * strike
    cloth = dict(grain=0.08, angle=math.pi / 2, flat=0.2, vgrad=0.2)
    sword_tip = (5 + sx - 1 * strike, 52 - 19 * strike - 4 * hurt)
    hand = (19 + sx - 4 * strike, 39 - 6 * strike - 2 * hurt)
    shoulder = (30 + sx + lean * 0.8, 23 + b * 0.3)
    elbow = (28.5 + sx - 4 * strike + lean * 0.4, 33 - 5 * strike - 1 * hurt)
    parts = [
        # the cape's back and the far side of the coat
        Cap(34 + sx + lean * 0.5, 25, 1, 36 + sx + 2 * strike, 36 + b * 0.3, 1, 5.5, 6.5, "cloak", tone=-0.2, **cloth),
        # far leg
        Cap(35 + sx * 0.4, 44, 3, 38 + sx * 0.2 + 3 * strike, 59, 3, 2.7, 2.2, "bark", tone=-0.12),
        Ell(37.5 + sx * 0.2 + 3 * strike, 60.6, 3, 3.6, 2.0, 2, "wood", tone=-0.3),
        # near leg, stepping forward on the strike
        Cap(29 + sx * 0.4, 44, 9, 27 + sx * 0.2 - 4 * strike, 59, 9, 2.9, 2.3, "bark", tone=0.0, grain=0.06, angle=math.pi / 2),
        Ell(25.5 + sx * 0.2 - 4 * strike, 60.6, 9, 4, 2.0, 2, "wood", tone=-0.2),
        # the tunic: brown wool, to mid-thigh, belted
        Cap(31 + sx + lean * 0.6, 26, 6, 32 + sx, 43, 6, 6.2, 6.4, "wood", tone=-0.16, **cloth),
        Ell(32 + sx, 36, 12, 7.2, 1.2, 1.5, "bark", tone=0.0),  # belt
        Ell(36.5 + sx, 39, 12, 2.4, 2.8, 2.5, "bark", tone=0.1),  # pouch at the hip
        # the short cape over the shoulders
        Ell(31 + sx + lean * 0.8, 24 + b * 0.3, 8, 9.5, 6.5, 6, "cloak", tone=0.0, **cloth),
        Cap(33 + sx + lean * 0.6, 26, 9, 35 + sx + 1 * strike, 31 + b * 0.3, 9, 5.0, 4.2, "cloak", tone=-0.1, **cloth),
        # the hood: no face, only shadow inside it
        Ell(hx + 1.5, hy, 10, 6.5, 7, 6, "cloak", tone=0.04, grain=0.06, angle=1.0),
        Cap(hx + 2, hy - 5, 10, hx + 5, hy - 7, 9, 3.0, 1.4, "cloak", tone=-0.02),  # the hood's point, falling back
        Ell(hx - 2.5, hy + 2, 13, 2.8, 3.6, 3, "bark", tone=-0.7, grain=0.0),
        Cap(hx - 5.5, hy - 2.5, 15, hx + 1, hy - 4, 15, 1.6, 2.0, "cloak", tone=0.08),  # the hood's rim over the brow
        # near arm: from the shoulder under the cape, the upper arm hangs at his side to the elbow, the forearm
        # comes forward to the sword hand. The sleeve is a shade darker than the coat so the arm reads apart from it.
        Cap(shoulder[0], shoulder[1], 14, elbow[0], elbow[1], 15, 2.7, 2.3, "wood", tone=-0.22, **cloth),
        Cap(elbow[0], elbow[1], 15, hand[0] + 1.5, hand[1] - 0.5, 16, 2.3, 2.0, "wood", tone=-0.2, **cloth),
        Cap(hand[0] + 2.6, hand[1] - 1.1, 16.5, hand[0] + 1.4, hand[1] - 0.4, 16.5, 2.1, 2.0, "bark", tone=0.05),  # leather cuff
        Ell(shoulder[0] + 0.5, shoulder[1] + 0.5, 16, 4.2, 3.2, 3, "cloak", tone=-0.04, **cloth),  # the cape falls over the shoulder
        Ell(hand[0], hand[1], 17, 1.8, 1.8, 1.8, "skin", tone=0.0),
        # the sword: crossguard and blade
        Cap(hand[0] - 2, hand[1] - 1 + 2 * strike, 18, hand[0] + 2, hand[1] + 1 - 2 * strike, 18, 0.8, 0.8, "stone", tone=-0.1),
        Cap(hand[0] - 0.5, hand[1] + 0.5, 18, sword_tip[0], sword_tip[1], 18, 0.95, 0.5, "birch", tone=0.0, sheen=0.6),
    ]
    glints = [
        (sword_tip[0], sword_tip[1], "birch", 7),
    ]
    return render(W, H, parts, seed=11, glints=glints, contour=2.2)


def sheet_frames(figure):
    """Idle ×4 (breathing in and out), strike, hurt."""
    idle = [figure(breath=b) for b in (0.0, 0.5, 1.0, 0.5)]
    return idle + [figure(strike=1.0), figure(hurt=1.0)]


BOSS = 96  # bosses get a bigger frame: 96×96, feet on row 94


def scaled(parts, glints, k):
    """The same sculpture at another size (for the map sprite)."""
    out = []
    for p in parts:
        if isinstance(p, Ell):
            out.append(replace(p, cx=p.cx * k, cy=p.cy * k, cz=p.cz * k, rx=max(0.6, p.rx * k), ry=max(0.6, p.ry * k), rz=p.rz * k))
        else:
            out.append(replace(p, x0=p.x0 * k, y0=p.y0 * k, z0=p.z0 * k, x1=p.x1 * k, y1=p.y1 * k, z1=p.z1 * k, r0=max(0.6, p.r0 * k), r1=max(0.5, p.r1 * k)))
    return out, [(x * k, y * k, r, s) for x, y, r, s in glints]


def leszy(breath=0.0, strike=0.0, hurt=0.0, k=1.0):
    """The lord of the forest: a tall, stooped old man of bark and moss, a long beard of grey lichen, deep sockets
    with a pale green glint, branches growing from his head like a crown of antlers, long arms with twig fingers,
    legs that split into roots. Strike: he lunges and rakes with his near hand; hurt: he reels back."""
    sx = -7 * strike + 4 * hurt
    b = breath
    stoop = 5 * strike - 4 * hurt
    hx, hy = 36 + sx - stoop, 30 + stoop * 0.5 - 0.8 * b
    reach = strike
    bark = dict(grain=0.22, angle=math.pi / 2, flat=0.15, blotch=0.15)
    moss = dict(blotch=0.4, grain=0.08, angle=1.0, flat=0.2)
    lichen = dict(grain=0.3, angle=math.pi / 2, flat=0.3, vgrad=0.25)
    B_, M, L = "bark", "grass", "cabbage"
    parts = [
        # far arm, in shadow, hanging long
        Cap(58 + sx, 38 + b * 0.5, 2, 62 + sx - 16 * reach, 56 - 10 * reach, 3, 3.6, 2.8, B_, tone=-0.3, **bark),
        Cap(62 + sx - 16 * reach, 56 - 10 * reach, 3, 60 + sx - 24 * reach, 70 - 14 * reach, 3, 2.6, 1.8, B_, tone=-0.32, **bark),
        *[Cap(60 + sx - 24 * reach, 70 - 14 * reach, 3, 58 + sx - 28 * reach + k * 2, 77 - 13 * reach + (k % 2), 3, 1.0, 0.4, B_, tone=-0.34)
          for k in range(3)],
        # far leg, rooted
        Cap(56 + sx * 0.3, 64, 3, 59 + sx * 0.1, 92, 3, 4.2, 3.4, B_, tone=-0.3, **bark),
        Cap(59 + sx * 0.1, 91, 3, 66, 94, 3, 1.8, 0.8, B_, tone=-0.34),
        Cap(58 + sx * 0.1, 91, 3, 53, 94.5, 3, 1.6, 0.7, B_, tone=-0.34),
        # the body: a twisted trunk, narrow at the waist, the back hunched
        Cap(50 + sx - stoop * 0.5, 39, 7, 52 + sx, 66, 7, 11.5, 8.0, B_, tone=-0.08, **bark),
        Ell(54 + sx - stoop * 0.6, 38 + b * 0.4, 5, 12, 9, 9, B_, tone=-0.14, **bark),  # the hump of the back
        # near leg: long, knotted at the knee, splitting into roots at the foot
        Cap(46 + sx * 0.3, 64, 10, 43 + sx * 0.15, 78, 11, 4.6, 3.8, B_, tone=0.0, **bark),
        Ell(43 + sx * 0.15, 78, 12, 3.8, 3.2, 3.5, B_, tone=0.04, **bark),  # knee
        Cap(43 + sx * 0.15, 78, 11, 44 + sx * 0.1, 91, 10, 3.6, 3.0, B_, tone=-0.04, **bark),
        Cap(44 + sx * 0.1, 90, 10, 34, 94, 11, 2.2, 0.8, B_, tone=-0.02),
        Cap(44 + sx * 0.1, 90, 10, 40, 95, 12, 1.8, 0.7, B_, tone=-0.06),
        Cap(44 + sx * 0.1, 90, 10, 51, 94.5, 9, 1.8, 0.7, B_, tone=-0.12),
        # moss growing up the legs and the hips
        # a mantle of moss over the shoulders and the hump, hanging in ragged strands
        Ell(50 + sx - stoop * 0.7, 35 + b * 0.4, 9, 14, 8, 10, M, tone=-0.16, **moss),
        # lumps and tufts in the moss: some greener, some gone brown
        *[Ell(42 + k * 3.1 + sx - stoop * 0.7, 30.5 + (0, -1.5, -2.5, -2, -1.5, -0.5, 1, 2.5)[k] + b * 0.4 + (k % 2), 14 + (k % 3), 2.6 + (k % 2), 2.0, 2.0,
              ("oak", M, M, "thatch", M, "oak", M, M)[k], tone=(-0.02, 0.04, -0.06, -0.14, 0.0, -0.08, -0.1, -0.16)[k], **moss) for k in range(8)],
        *[Cap(40 + i * 3.6 + sx - stoop * 0.6, 40, 10 + (i < 3) * 2, 39 + i * 3.7 + sx - stoop * 0.5 + (i % 2), 46 + (6, 10, 4, 9, 5, 8, 3)[i], 10, 1.6, 0.6, M,
              tone=-0.12 - 0.02 * i, **moss) for i in range(7)],
        # the neck, thrust forward
        Cap(46 + sx - stoop * 0.7, 36, 11, hx + 4, hy + 5, 13, 4.0, 3.2, B_, tone=-0.12, **bark),
        # a long face of bark: high crown, heavy brow, a knot of a nose, a long jaw
        Ell(hx + 1, hy, 14, 6.0, 7.0, 6, "wood", tone=0.0, grain=0.25, angle=math.pi / 2, blotch=0.2),
        Ell(hx - 2.5, hy - 1.5, 18, 4.0, 1.4, 1.5, "wood", tone=0.06),  # brow
        Ell(hx - 5.5, hy + 2, 17, 2.2, 2.0, 2.0, "wood", tone=0.08),  # nose
        Ell(hx - 1, hy + 6, 15, 4.4, 3.2, 4, "wood", tone=-0.08, grain=0.2, angle=math.pi / 2),  # jaw
        # the beard: long grey-green lichen from the jaw to the belly, swinging a little as he breathes
        *[Cap(hx - 4.5 + i * 1.3, hy + 7, 17 - abs(i - 3) * 0.6, hx - 6 + i * 1.5 + b * 0.5 - 2 * strike + (i % 3 - 1), hy + 17 + (6, 12, 9, 16, 11, 7, 13, 4)[i], 16.5 - abs(i - 3) * 0.6,
              1.3, 0.4, "drowned", tone=0.06 - 0.06 * (i % 3), **lichen) for i in range(8)],
        # the crown of branches: antler-like, growing up and back from the brow
        Cap(hx + 2, hy - 5, 12, hx + 8, hy - 18, 11, 1.7, 1.0, B_, tone=0.04),
        Cap(hx + 8, hy - 18, 11, hx + 6, hy - 26, 11, 1.0, 0.5, B_, tone=0.06),
        Cap(hx + 8, hy - 18, 11, hx + 19, hy - 22, 11, 0.9, 0.5, B_, tone=0.0),
        Cap(hx + 14, hy - 20, 11, hx + 17, hy - 28, 11, 0.7, 0.4, B_, tone=0.0),
        Cap(hx + 5, hy - 12, 11, hx + 0, hy - 17, 11, 0.9, 0.5, B_, tone=0.06),
        Cap(hx - 2, hy - 5, 16, hx - 6, hy - 17, 15, 1.7, 1.0, B_, tone=0.08),
        Cap(hx - 6, hy - 17, 15, hx - 15, hy - 21, 15, 1.0, 0.5, B_, tone=0.1),
        Cap(hx - 12, hy - 20, 15, hx - 14, hy - 28, 15, 0.7, 0.4, B_, tone=0.1),
        Cap(hx - 6, hy - 17, 15, hx - 3, hy - 25, 15, 0.9, 0.5, B_, tone=0.08),
        Cap(hx - 4, hy - 11, 15, hx - 10, hy - 13, 15, 0.9, 0.5, B_, tone=0.1),
        # a few leaves still on the branches
        Ell(hx - 15, hy - 21, 16, 1.8, 1.2, 1, "oak", tone=0.1),
        Ell(hx + 19, hy - 22, 12, 1.8, 1.2, 1, "oak", tone=-0.05),
        Ell(hx - 10, hy - 13, 16, 1.5, 1.0, 1, "rust", tone=0.05),
        # near arm: long, knotted, raking forward with twig fingers
        Cap(44 + sx - stoop * 0.8, 40 + b * 0.5, 19, 38 + sx - 14 * reach, 56 - 12 * reach, 20, 4.0, 3.0, B_, tone=0.02, **bark),
        Ell(38 + sx - 14 * reach, 56 - 12 * reach, 21, 3.0, 2.8, 3, B_, tone=0.06, **bark),  # elbow knot
        Cap(38 + sx - 14 * reach, 56 - 12 * reach, 20, 33 + sx - 22 * reach, 69 - 16 * reach, 21, 2.8, 2.0, B_, tone=0.0, **bark),
        *[Cap(33 + sx - 22 * reach, 69 - 16 * reach, 22, 29 + sx - 27 * reach + k * 2.2, 77 - 15 * reach + (k % 2) * 2, 22 + k * 0.3, 1.1, 0.4, B_,
              tone=0.04 + 0.02 * k) for k in range(4)],
    ]
    ex, ey = hx - 4, hy + 0.5
    glints = [
        # deep sockets under the brow, a pale green glint in each
        (ex, ey, "bark", 0), (ex + 1, ey, "bark", 0), (ex - 1, ey, "bark", 0), (ex, ey + 1, "bark", 0),
        (ex + 4, ey, "bark", 0), (ex + 5, ey, "bark", 0), (ex + 4, ey + 1, "bark", 0),
        (ex, ey + 0.2, "cabbage", 7), (ex + 4.4, ey + 0.2, "cabbage", 6),
        # a crack of a mouth inside the beard
        *[(hx - 5 + i, hy + 5.5, "bark", 0) for i in range(4)],
    ]
    if k != 1.0:  # the map sprite: smaller, only the eyes kept as glints
        parts, glints = scaled(parts, glints[7:9], k)
        size = int(round(BOSS * k))
        return render(size, size, parts, seed=13, glints=glints, contour=2.2)
    return render(BOSS, BOSS, parts, seed=13, glints=glints, contour=2.2)
