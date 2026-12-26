"""Townsfolk for the painted look: people put together from parts (body, face, hair, headwear, garments, props),
each part a small hand-drawn grid of class letters that a person's recipe colours. Frames are 20×28 like the hero
(groups 34×28), feet on the last row, facing the camera; four idle frames: still, breath in, breath in with a small
gesture, still. Light from the upper left (docs/ART_DIRECTION.md §5).

Class letters in the grids:
  1 2 3 4 0  main garment, light → dark (0 = the seam between arm and body)
  5 6 7 8    legs: trousers or skirt
  a b c      apron, bodice or tabard over the garment
  L m        belt and buckle
  S s t e    skin light, mid, shadow; eyes
  H h k      hair light, mid, dark
  W w v      headwear light, mid, dark;  F f fur trim
  B b        boots
  P p q      prop colours (per prop, below)
"""
import numpy as np

from characters import rim
from pix import RAMPS

W, H = 20, 28


def ramp_between(a, b):
    """An 8-step ramp from dark colour a to light colour b, through a warm-cool lift like the others."""
    a, b = np.array(a, float), np.array(b, float)
    return [tuple(a + (b - a) * (i / 7) ** 0.9) for i in range(8)]


EXTRA = {
    "woad": ramp_between((14, 18, 30), (150, 168, 190)),  # a faded woad blue
    "ochre": ramp_between((30, 22, 12), (214, 178, 104)),
    "madder": ramp_between((26, 10, 12), (206, 112, 92)),
    "black": ramp_between((10, 11, 14), (96, 94, 100)),
    "fur": ramp_between((22, 16, 12), (176, 150, 116)),
    "iron": ramp_between((14, 16, 20), (190, 196, 196)),
    "amber": ramp_between((40, 14, 4), (255, 214, 120)),
}


def colour(ramp, step):
    r = EXTRA.get(ramp) or RAMPS[ramp]
    return tuple(int(c) for c in r[max(0, min(7, step))])


# ---- parts ---------------------------------------------------------------------------------------------------------
# Each part: (x, y, rows). Faces sit at x 7..12, the body at x 5..14.

FACE = (7, 3, [
    "SSSSSs",
    "SSSSst",
    "SeSSet",
    "SSSSst",
    "sSttst",
    ".Ssst.",
    "..st..",
])

# hair: drawn over the face; grids 8 wide from x 6
HAIR = {
    "short": (6, 1, [
        "..HHHh..",
        ".HHHHhhk",
        ".Hh...hk",
        ".h.....k",
    ]),
    "long": (6, 1, [
        "..HHHh..",
        ".HHHHhh.",
        ".HHH.hhk",
        ".Hh...hk",
        ".Hh...hk",
        ".Hh...hk",
        ".hh...kk",
        ".hk...kk",
        "..k....k",
    ]),
    "braid": (6, 1, [
        "..HHHh..",
        ".HHHhhh.",
        ".HHhhhhk",
        ".Hh...hk",
        ".h.....k",
        "......hk",
        "......hk",
        "......Hk",
        "......hk",
        ".......k",
        "......Hk",
        "......hk",
        "......w.",
    ]),
    "bald": (6, 1, [
        "..SSSs..",
        ".SSSSsst",
        ".h....hk",
        ".h.....k",
    ]),
    "bowl": (6, 1, [
        "..HHHh..",
        ".HHHHhh.",
        ".HHHHhhk",
        ".Hh...hk",
        ".hh...hk",
    ]),
    "wild": (5, 1, [
        "..HHhHh...",
        ".HHHHHhhk.",
        "HHHhHhhhkk",
        ".Hhh...hhk",
        ".Hh.....kk",
        "..h.....k.",
    ]),
}

BEARD = {
    "full": (7, 6, [
        "h....k",
        "hHhhhk",
        ".HHhk.",
        "..hk..",
    ]),
    "long": (7, 6, [
        "h....k",
        "hHhhhk",
        ".HHhk.",
        ".HHhk.",
        ".Hhhk.",
        "..hk..",
    ]),
    "moustache": (7, 7, [
        ".hHhk.",
        "h....k",
    ]),
    "stubble": (7, 7, [
        "k.kk.k",
        ".k..k.",
    ]),
}

HAT = {
    "cap": (6, 0, [
        "........",
        "..WWWw..",
        ".WWWWwwv",
        "vvvvvvvv",
    ]),
    "kerchief": (5, 0, [
        "..........",
        "...WWWw...",
        "..WWWWwwv.",
        "..WWWWwwv.",
        "..W....wv.",
        ".WW....vv.",
        ".WW....vv.",
        ".Ww....vv.",
        ".Www..wvv.",
        "..WwwwvvW.",
        "..WWwvvvv.",
        "....wv....",
    ]),
    "coif": (5, 0, [
        "..........",
        "...WWWW...",
        "..WWWWWwv.",
        "..WWWWWwv.",
        "..W....wv.",
        "..W....wv.",
        "..W....wv.",
        "..Ww...vv.",
        "...ww.vv..",
    ]),
    "hood": (5, 0, [
        "...WWWw...",
        "..WWWWwwv.",
        ".WWWWWwwvv",
        ".WWWwwwvvv",
        ".WW....wvv",
        ".WW....wvv",
        ".WW....vvv",
        ".Ww....vvv",
        ".Wwv..vvvv",
        "WWwwwvvvvvv",
    ]),
    "kolpak": (6, 0, [
        "..WWWw..",
        ".WWWWwwv",
        ".WWWWwwv",
        "FFFFFfff",
    ]),
    "kettle": (4, 0, [
        "....WWw.....",
        "...WWWwwv...",
        "...WWWwwv...",
        "..WWWwwwvv..",
        "vvvvvvvvvvvv",
    ]),
    "beret": (5, 0, [
        "..........",
        "...WWWWw..",
        "..WWWWWwwv",
        ".WWWWWwwvv",
        "..vvvvvvv.",
    ]),
    "skullcap": (6, 1, [
        "...WWw..",
        "..WWWwv.",
    ]),
    "brim": (3, 0, [
        "..............",
        ".....WWWw.....",
        "....WWWWwwv...",
        "....WWWwwwv...",
        "vvwwwwwwwwwvvv",
        ".vvvvvvvvvvvv.",
    ]),
    "bandana": (6, 1, [
        "..WWWw..",
        ".WWWWwwv",
        ".WWWwwvvv",
        "........vv",
    ]),
}

# bodies: garment rows from the collar down; legs separately. x 5..14 is the 10-px body.
TORSO = {
    "man": (5, 10, [
        "...1233...",
        ".11122334.",
        "1201122034",
        "1201122034",
        "1201122034",
        "1201122034",
        "120LLmL034",
        "1201122034",
        "SS112233ts",
        "s01122330t",
        ".01122330.",
    ]),
    "stout": (4, 10, [
        "...112233...",
        ".1111222334.",
        "120111222034",
        "120111222034",
        "120111222034",
        "120111222034",
        "120111222034",
        "120LLLmLL034",
        "120111222034",
        "SS01112230ts",
        "s.01112230.t",
        "...011223...",
    ]),
    "woman": (5, 10, [
        "...1233...",
        ".11122334.",
        "1201122034",
        "1201122034",
        "1201122034",
        "120LLmL034",
        "1201122034",
        "SS112233ts",
        "s01122330t",
    ]),
    "robe": (5, 10, [
        "...1233...",
        ".11122334.",
        "1201122034",
        "1201122034",
        "1201122034",
        "1201122034",
        "1201122034",
        "1201122034",
        "SS112233ts",
        "s11112233t",
        ".11112233.",
        ".11112223.",
        "1111222334",
        "1111222334",
        "1111222334",
        "1111222334",
        "0111122230",
    ]),
    "child": (6, 15, [
        "..1233..",
        ".112233.",
        "10112203",
        "10112203",
        "10LLmL03",
        "S011220t",
        "s011223t",
        ".011223.",
    ]),
}

LEGS = {
    "man": (7, 20, [
        "556677",
        "556677",
        "556877",
        "556877",
        "BBb.Bb",
        "BBbBBb",
        "bbb.bb",
    ]),
    "skirt": (4, 18, [
        "..55566677..",
        ".5555666777.",
        ".5555666777.",
        ".5555666778.",
        ".55556667788",
        "555556667788",
        "555556667788",
        "555556667788",
        "855556667788",
        "...bb..bb...",
    ]),
    "robe": (5, 27, [
        "..bb..bb..",
    ]),
    "child": (7, 23, [
        "556677",
        "556877",
        "556877",
        "BBb.Bb",
        "bbb.bb",
    ]),
    "childskirt": (5, 22, [
        "..556677..",
        ".55566677.",
        ".55566677.",
        "5555666778",
        "5555666778",
        "...b..b...",
    ]),
}

APRON = {
    "long": (7, 16, ["aaaabb", "aaaabc", "aaaabc", "aaaabc", "aaaabc", "aaabbc", "aaabbc", "aaabbc", "aabbcc", "abbbcc"]),
    "short": (7, 16, ["aaaabb", "aaaabc", "aaaabc", "aaabbc", "aabbcc"]),
    "leather": (6, 11, [".aa..bb.", ".aa..bb.", "aaaaabbc", "aaaaabbc", "aaaaabbc", "aaaaabbc", "aaaabbbc", "aaaabbbc", "aaaabbcc", "aaabbbcc", "aabbbccc", ".abbbcc."]),
    "bodice": (7, 12, ["aa..bb", "aaabbb", "aaabbc", "aaabbc", "aaabbc"]),
    "tabard": (7, 11, ["aaaabb", "aaaabc", "aaaabc", "aammbc", "aaaabc", "aaaabc", "aaaabc", "aaabbc", "aaabbc", "aabbcc"]),
    "sash": (7, 16, ["aaaabb"]),
    "chain": (7, 11, ["m....m", ".m..m.", "..mm..", "..aa.."]),
    "furcollar": (5, 10, ["..FFFFf...", ".FFFFFFff.", "FF......ff"]),
    "shawl": (4, 10, ["....aaab....", "..aaaaaabb..", ".aaaaaaabbc.", "aaaaaaabbbcc", ".aaaaaabbcc.", "...aaabbc...", ".....ab....."]),
    "cloak": (4, 10, ["...aaaabb...", "..aaaaaabbc.", ".aa......bcc", "aa........cc", "aa........cc", "aa........cc", "aa........cc", "aa........cc", "aa........cc", "aa........cc", "ab........cc", "ab........cc", "bb........cc", "bc........cc", "bc........cc", ".c.........c"]),
}

# props: drawn last; their own colours per prop
PROPS = {
    "staff": (15, 5, ["pP", "pp"] + ["p."] * 21, {"P": ("wood", 6), "p": ("wood", 3)}),
    "spear": (15, 0, [".P.", "PPq", ".Pq", ".p.", ".p."] + [".p."] * 23, {"P": ("iron", 6), "q": ("iron", 3), "p": ("wood", 3)}),
    "halberd": (14, 0, ["..P.", "PPPq", "PP.q", "..p.", "..p."] + ["..p."] * 23, {"P": ("iron", 6), "q": ("iron", 3), "p": ("wood", 3)}),
    "hammer": (14, 14, ["PPPq", ".p..", ".p..", ".p..", ".p.."], {"P": ("iron", 5), "q": ("iron", 2), "p": ("wood", 4)}),
    "basket": (1, 16, [".p..p.", "p....p", "PPPPPq", "PpPpPq", "PPPPPq", ".qqqq."], {"P": ("thatch", 6), "p": ("thatch", 4), "q": ("thatch", 2)}),
    "herbs": (2, 15, [".Pp.", "PpPp", ".pq.", "..q.", "..q."], {"P": ("grass", 6), "p": ("herb", 5), "q": ("grass", 3)}),
    "book": (7, 14, ["PPPPPq", "PppppQ", "PppppQ", "PPPPPq"], {"P": ("cloak", 4), "p": ("bone", 6), "q": ("cloak", 2), "Q": ("bone", 4)}),
    "ledger": (7, 14, ["PPPPPq", "PmmmmQ", "PppppQ", "PPPPPq"], {"P": ("wood", 4), "p": ("bone", 6), "q": ("wood", 2), "Q": ("bone", 4), "m": ("bone", 3)}),
    "keys": (12, 17, ["P.", "PP", ".q", "P.", ".q"], {"P": ("iron", 6), "q": ("iron", 3)}),
    "lantern": (15, 15, [".p.", "PPP", "QqQ", "QqQ", "PPP"], {"P": ("iron", 4), "p": ("iron", 2), "Q": ("iron", 3), "q": ("ember", 6)}),
    "scroll": (5, 13, ["PPPPPPPPPq", "p.mmmmm.pq", "p.mmm.m.pq", "PPPPPPPPPq"], {"P": ("bone", 6), "p": ("bone", 4), "q": ("bone", 3), "m": ("bark", 3)}),
    "bell": (15, 11, [".p.", "PPq", "PPq", "PPPq"], {"P": ("ochre", 6), "q": ("ochre", 3), "p": ("wood", 3)}),
    "rolled": (3, 15, ["P", "p", "p", "P"], {"P": ("bone", 6), "p": ("bone", 4)}),
    "tankard": (15, 16, ["PPq", "ppq", "ppqq", "ppq"], {"P": ("bone", 7), "p": ("wood", 5), "q": ("wood", 2)}),
    "fish": (15, 18, [".P", "Pq", "Pq", "Pq", "Pq", "qQ"], {"P": ("drowned", 6), "q": ("drowned", 4), "Q": ("drowned", 2)}),
    "net": (12, 11, ["P.P.", ".P.P", "P.P.", ".PpP", "PpPp", ".pPp", "PpPp", ".pp."], {"P": ("thatch", 5), "p": ("thatch", 3)}),
    "candle": (15, 15, [".q", ".P", ".P", ".P"], {"P": ("bone", 7), "q": ("ember", 6)}),
    "oar": (16, 2, ["P", "P"] + ["p"] * 18 + ["PP", "Pq", "Pq", "Pq", "qq"], {"P": ("wood", 5), "p": ("wood", 4), "q": ("wood", 2)}),
    "gaff": (15, 1, ["PP.", "..P", ".pq"] + [".p."] * 24, {"P": ("iron", 5), "q": ("iron", 3), "p": ("wood", 4)}),
    "amber": (7, 15, ["P.P.P.", ".q.q.q", "PqPqPq"], {"P": ("amber", 6), "q": ("amber", 4)}),
    "toy": (8, 17, ["PPq", "Ppq"], {"P": ("wood", 6), "q": ("wood", 3), "p": ("wood", 5)}),
    "sack": (13, 6, [".PPq", "PPPqq", "PPpqq", "PPpqq", ".Pqq"], {"P": ("bone", 5), "p": ("bone", 4), "q": ("bone", 2)}),
    "sword": (13, 16, ["q", "P", "P", "P", "P", "p"], {"P": ("iron", 5), "q": ("iron", 3), "p": ("iron", 2)}),
    "spyglass": (14, 15, ["PPPq", "..pq"], {"P": ("ember", 3), "q": ("rust", 2), "p": ("wood", 3)}),
    "cup": (15, 17, ["PPq", "pPq", ".q."], {"P": ("ember", 3), "q": ("rust", 2), "p": ("rust", 4)}),
    "sickle": (15, 9, [".PPq", "P..q", "...q", "..Pq", ".p..", ".p..", ".p.."], {"P": ("iron", 6), "q": ("iron", 3), "p": ("wood", 4)}),
    "distaff": (15, 4, [".PPp", "PPpp", ".Ppq", ".Pq.", "..q.", "..q."] + ["..q."] * 12, {"P": ("bone", 6), "p": ("bone", 4), "q": ("wood", 3)}),
    "paddle": (15, 13, [".PP", "PPq", "PPq", "Ppq", ".q.", ".q.", ".q."], {"P": ("wood", 6), "p": ("wood", 5), "q": ("wood", 3)}),
    "scarf": (15, 14, ["PPq", "PPq", "Pqq", ".Pq", ".Pq", "..q"], {"P": ("madder", 5), "q": ("madder", 3)}),
    "reeds": (2, 10, ["P.q.", "PpqP", ".pPq", ".pq.", ".pq.", "..q.", "..q.", ".pq.", ".pq."], {"P": ("thatch", 6), "p": ("oak", 4), "q": ("oak", 2)}),
    "karabela": (13, 17, ["P.", ".q", ".q", ".q", ".qq", "..q"], {"P": ("ochre", 6), "q": ("iron", 5)}),
    "claws": (3, 18, ["P..........P", "Pq........qP", ".q........q."], {"P": ("bone", 6), "q": ("bone", 3)}),
    "spade": (14, 5, ["PPP", ".p.", ".p.", ".p.", ".p.", ".p.", ".p.", ".p.", ".p.", ".p.", ".p.", ".p.", ".p.", "QQq", "QQq", "QQq", ".q."],
              {"P": ("wood", 6), "p": ("wood", 3), "Q": ("iron", 5), "q": ("iron", 3)}),
    "rope": (15, 0, ["p", "P"] * 7 + ["p", "P", "pp", "Pp", ".p"], {"P": ("thatch", 5), "p": ("thatch", 3)}),
    "broom": (14, 4, ["..p."] * 14 + [".PPq", "PPpq", "PpPq", "P.Pq"], {"P": ("thatch", 6), "p": ("wood", 3), "q": ("thatch", 3)}),
    "bowl": (1, 17, ["PPPPq", ".pqq."], {"P": ("wood", 5), "p": ("wood", 3), "q": ("wood", 2)}),
    "pouch": (12, 17, ["PPq", "Ppq", ".q."], {"P": ("wood", 5), "q": ("wood", 2), "p": ("wood", 4)}),
}

# spirits' forms (recipe keys face, lower): faces drawn over the human face at (7, 3); lowers replace the legs.
# q Q: void-dark; m: beak or nose (ochre); X x y: the recipe's extra colour (teeth, sockets' glow).
FACES = {
    "skull": ["SSSSSs", "SqqSqq", "SqeSeq", "SSqqSt", "sXyXyt", ".ssst.", "..st.."],
    "owl": ["SSSSSs", "XXSSXX", "XeSSeX", "XXmmXX", "SSmmSs", ".SssS.", "..st.."],
    "void": ["qqqqqq", "qqqqqq", "qeqqeq", "qqqqqq", "qQqqQq", ".qqqq.", "..qq.."],
    "crone": ["SSSSSs", "SSSSst", "SeSSet", "SSmmst", "tSmmSt", ".Smst.", "..st.."],
    "fangs": ["SSSSSs", "SSSSst", "SeSSet", "SSSSst", "sqqqqt", ".XssX.", "..st.."],
}
LOWERS = {
    # a hem that thins into tatters; it floats, so the figure bobs and its bottom rows fade (dithered)
    "float": (4, 17, [
        "..11122233..",
        ".1111222334.",
        ".1111222334.",
        ".1111222334.",
        "111112223344",
        "111112223344",
        "11.11222.334",
        "1..11.22..34",
        "1...1..2...4",
        "....1......4",
    ]),
    "hooves": (7, 20, [
        "556677",
        "556677",
        "556.77",
        ".56.7.",
        ".56.67",
        ".5...6",
        "BB..Bb",
        "bb..bb",
    ]),
    "talons": (6, 21, [
        "..5..6..",
        "..5..6..",
        "..T..T..",
        "..T..T..",
        "..T..T..",
        ".TtT.TtT",
        "T..TT..T",
    ]),
}
HAIR["flowing"] = (5, 1, [
    "...HHHh...",
    "..HHHHhh..",
    "..HHH.hhk.",
    ".HHh...hkk",
    ".HHh...hkk",
    ".HHh...hkk",
    ".Hhh...hkk",
] + [".Hh.....kk"] * 9 + [".hh.....kk", ".h......k.", ".h.......k", "h........k", ".........k"])

# spirits' extras: (where, part). "head" moves with the head, "behind" is drawn under the body, "front" over it.
EXTRA_PARTS = {
    "horns": ("head", (5, 0, ["X........X", "Xx......xX", ".xX....Xy.", "..y....y.."])),
    "smallhorns": ("head", (6, 1, ["x......x", "Xy....Xy"])),
    "wreath": ("head", (6, 1, [".yXxXy..", "XxyXxyXx"])),
    "eye": ("head", (7, 4, [".XXXX.", "SXeeXS", ".xXXx."])),
    "tail": ("lower", (4, 18, [
        "..55566677..",
        "..55566677..",
        "...5566677..",
        "...556677...",
        "....56677...",
        "....56678...",
        ".....6778...",
        "....XX778...",
        "...XXxx8yy..",
        "..XXx..yyy..",
    ])),
    "wings": ("behind", (0, 8, [
        "..xx..............xx",
        ".xXX..............Xx",
        "xXXx..............xXx"[:20],
        "xXxx..............xxX"[:20],
        "XXxy..............yxX"[:20],
        "Xxxy..............yxx",
        "xxy................yx",
        "xy..................y",
        "y...................y",
    ])),
    "pelt": ("front", (3, 10, ["...1.1....1.1...", "..11......11.4..", ".1..........4...", "................", "1............4..", ".1..........4...", "................", ".1..........4...", "1............4..", "................", ".11........44..."])),
    "devtail": ("behind", (13, 18, ["...x", "....x", "....x", "...x.", "..x..", ".xXx."])),
    "shroud": ("front", (4, 18, ["..XXXxxxxy..", ".XXXXxxxxyy.", ".XXXXxxxxyy.", "XXXXxxxxxyyy", "XXXXxxxxxyyy", "XXXxxxxxyyyy", "XXXxxxxxyyyy", "XXxxxxxxyyyy", "XX.xxx.xy.yy"])),
    "cloud": ("head", (1, -2, ["....XXX....XX.....", "..XXXxxXXXXxxXX...", ".XxxxxxxxxxxxxxXX.", "Xxxxxyyxxxyyxxxxx.", ".xyyyy..y...yyyx..", "..y.....X.....y...", ".......X..........", "........X........."])),
}

# ---- recipes -------------------------------------------------------------------------------------------------------


def garment(ramp, top=6):
    """Classes 1..4 and 0 from a ramp, top = the lit step."""
    return {"1": (ramp, top), "2": (ramp, top - 1), "3": (ramp, top - 2), "4": (ramp, top - 3), "0": (ramp, top - 4)}


def legs(ramp, top=4):
    return {"5": (ramp, top), "6": (ramp, top - 1), "7": (ramp, top - 2), "8": (ramp, top - 3)}


def three(prefix, ramp, top):
    a, b, c = prefix
    return {a: (ramp, top), b: (ramp, top - 1), c: (ramp, top - 2)}


SKIN = {"fair": 6, "ruddy": 5, "weathered": 4}
HAIRC = {"blond": ("thatch", 6), "brown": ("wood", 4), "dark": ("bark", 5), "grey": ("stone", 6), "white": ("bone", 6),
         "red": ("rust", 5), "black": ("black", 4), "auburn": ("cloak", 5)}


def person(body="man", coat=("earth", 5), trousers=("earth", 3), skin="ruddy", hair="short", haircol="brown", beard=None,
           hat=None, hatc=("earth", 4), over=(), overc=("bone", 6), belt=("wood", 3), boots=("wood", 2), props=(),
           old=False, lean=0, skinramp="skin", eyes=("bark", 0), extras=(), extrac=("bone", 6), face=None, lower=None):
    """A recipe: what to draw and in which colours. Spirits may change the skin ramp and the eyes and add `extras`
    (horns, a wreath, a fish tail, wings: EXTRA_PARTS) coloured by `extrac`."""
    return dict(body=body, coat=coat, trousers=trousers, skin=skin, hair=hair, haircol=haircol, beard=beard, hat=hat,
                hatc=hatc, over=over if isinstance(over, (list, tuple)) else (over,), overc=overc, belt=belt, boots=boots,
                props=props, old=old, lean=lean, skinramp=skinramp, eyes=eyes, extras=extras, extrac=extrac, face=face,
                lower=lower)


def keys_for(r):
    k = {}
    k.update(garment(*r["coat"]) if r["coat"][0] else {})
    k.update(legs(*r["trousers"]))
    s = SKIN[r["skin"]]
    sr = r.get("skinramp", "skin")
    k.update({"S": (sr, s), "s": (sr, s - 1), "t": (sr, s - 2), "e": r.get("eyes", ("bark", 0))})
    xc = r.get("extrac", ("bone", 6))
    k.update({"X": (xc[0], xc[1]), "x": (xc[0], xc[1] - 2), "y": (xc[0], xc[1] - 4)})
    k.update({"q": ("black", 0), "Q": ("black", 1), "T": ("ochre", 5)})
    hr, hs = HAIRC[r["haircol"]]
    k.update(three("Hhk", hr, hs))
    k.update(three("Wwv", *r["hatc"]))
    k.update({"F": ("fur", 6), "f": ("fur", 4)})
    oc = r["overc"]
    k.update({"a": (oc[0], oc[1]), "b": (oc[0], oc[1] - 1), "c": (oc[0], oc[1] - 2)})
    plain = r.get("spirit") and r["belt"][0] != "ochre"  # a spirit's belt is only a fold, no buckle
    k.update({"L": (r["belt"][0], r["belt"][1]), "m": (r["belt"][0], r["belt"][1]) if plain else ("ochre", 5)})
    k.update({"B": (r["boots"][0], r["boots"][1] + 1), "b": r["boots"]})
    return k


def draw(img, part, keys, dx=0, dy=0):
    x0, y0, rows = part[:3]
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in keys:
                yy, xx = y0 + y + dy, x0 + x + dx
                if 0 <= yy < img.shape[0] and 0 <= xx < img.shape[1]:
                    img[yy, xx, :3] = colour(*keys[ch])
                    img[yy, xx, 3] = 255


def figure(r, frame=0):
    """One 20×28 frame of a recipe."""
    k = keys_for(r)
    img = np.zeros((H, W, 4), np.uint8)
    body = r["body"]
    child = body.startswith("child")
    floats = r.get("lower") == "float"
    up = -1 if frame in (1, 2) and not floats else 0
    head_dy = (1 if r["old"] else 0) + (5 if child else 0) + up
    upper = np.zeros_like(img)
    lower = np.zeros_like(img)

    # lower body first: legs, skirt or the robe's feet
    leg_part = {"man": "man", "stout": "man", "woman": "skirt", "robe": "robe", "child": "child", "childskirt": "childskirt"}[body]
    if "tail" in r.get("extras", ()):
        draw(lower, EXTRA_PARTS["tail"][1], k)
    elif r.get("lower"):
        lk = {**k, "t": ("ochre", 3)} if r["lower"] == "talons" else k
        draw(lower, LOWERS[r["lower"]], lk)
    else:
        draw(lower, LEGS[leg_part], k)
    for name in r.get("extras", ()):
        where, part = EXTRA_PARTS[name]
        if where == "behind":
            draw(lower, part, k)
    if body == "woman" and "long" in r["over"]:
        draw(lower, (APRON["long"][0], APRON["long"][1], APRON["long"][2][2:]), k, dy=2)

    torso = TORSO["child" if child else body]
    draw(upper, torso, k)
    if body == "robe" and not r.get("spirit"):
        draw(upper, (10, 11, ["4"] + ["4", "m"] * 7 + ["4", "4"]), k)
        draw(upper, (6, 26, ["00000000"]), k)
    for name in r["over"]:
        part = APRON[name]
        if body == "woman" and name == "long":
            part = (part[0], part[1], part[2][:2])
        if child:
            part = (part[0], part[1] + 5, part[2][:5])
        draw(upper, part, k)
    face = FACE
    draw(upper, face, k, dx=r["lean"], dy=head_dy - up)
    if r.get("face"):
        draw(upper, (7, 3, FACES[r["face"]]), k, dx=r["lean"], dy=head_dy - up)
    if r["hair"]:
        draw(upper, HAIR[r["hair"]], k, dx=r["lean"], dy=head_dy - up)
    if r["beard"]:
        draw(upper, BEARD[r["beard"]], k, dx=r["lean"], dy=head_dy - up)
    if r["hat"]:
        draw(upper, HAT[r["hat"]], k, dx=r["lean"], dy=head_dy - up)
    for name in r.get("extras", ()):
        where, part = EXTRA_PARTS[name]
        if where == "head":
            draw(upper, part, k, dx=r["lean"], dy=head_dy - up)
        elif where == "front":
            draw(upper, part, k)
    # the upper body breathes: up a pixel on frames 1 and 2, over the legs
    img = lower
    shifted = np.roll(upper, up, axis=0)
    if up:
        shifted[-1] = 0
    m = shifted[..., 3] > 0
    img[m] = shifted[m]
    for name in r["props"]:
        x0, y0, rows, pk = PROPS[name]
        gesture = 1 if frame == 2 and name in ("bell", "lantern", "tankard", "fish", "candle", "spyglass", "cup") else 0
        bob = up if y0 > 8 and name not in ("staff", "spear", "halberd", "oar", "gaff") else 0
        draw(img, (x0, y0, rows), pk, dy=bob - gesture)
    if floats:  # hovering: two pixels up, bobbing; the tatters fade out in a dither
        img = np.roll(img, -2 - (0, 1, 1, 0)[frame], axis=0)
        img[-3:] = 0
        yy, xx = np.mgrid[0:H, 0:W]
        gone = ((yy >= 20) & ((yy + xx) % 3 == 0)) | ((yy >= 22) & ((yy + xx) % 2 == 0)) | (yy >= 24)
        img[gone] = 0
    return img


def frames(r):
    return [rim(figure(r, f)) for f in range(4)]


def group(recipes, offsets, width=34):
    """Several people in one frame (children playing, men at the inn): later ones in front."""
    out = []
    for f in range(4):
        img = np.zeros((H, width, 4), np.uint8)
        for r, (dx, dy) in zip(recipes, offsets):
            fig = rim(figure(r, (f + dx) % 4 if r.get("offbeat") else f))
            fig = np.roll(fig, dy, axis=0)
            for y in range(H):
                for x in range(W):
                    if fig[y, x, 3] and 0 <= x + dx < width:
                        img[y, x + dx] = fig[y, x]
        out.append(img)
    return out


P = person
FOLK = {
    # ---- Area 1, the village: undyed wool and linen, a few dyed things on the people who matter
    "soltys": P(coat=("woad", 5), trousers=("earth", 4), hair="short", haircol="brown", beard="full", hat="cap",
                hatc=("woad", 3), over="sash", overc=("madder", 5), belt=("madder", 4)),
    "kupiec": P(body="stout", coat=("rust", 5), trousers=("earth", 3), hair="short", haircol="dark", beard="moustache",
                hat="kolpak", hatc=("rust", 3), belt=("wood", 2), props=("pouch",)),
    "karczmarz": P(body="stout", coat=("rust", 5), trousers=("earth", 3), hair="bald", haircol="brown",
                   beard="moustache", over="long", overc=("bone", 7), props=("tankard",)),
    "kowal": P(coat=("bone", 4), trousers=("bark", 3), skin="weathered", hair="bald", haircol="dark", beard="full",
               over="leather", overc=("wood", 3), props=("hammer",)),
    "zielarka": P(body="woman", coat=("bone", 6), trousers=("pine", 4), hair=None, hat="kerchief", hatc=("pine", 5),
                  over=("bodice", "long"), overc=("oak", 4), props=("herbs",)),
    "straznik": P(coat=("earth", 6), trousers=("earth", 3), skin="weathered", hair="short", haircol="dark",
                  beard="stubble", hat="kettle", hatc=("iron", 5), over="tabard", overc=("rust", 4),
                  belt=("wood", 2), props=("spear",)),
    "bakalarz": P(body="robe", coat=("black", 5), trousers=("black", 3), skin="fair", hair="bowl", haircol="brown",
                  hat="skullcap", hatc=("black", 3), props=("book",)),
    "skarbnik": P(coat=("oak", 5), trousers=("earth", 3), hair="bald", haircol="grey", beard="long", old=True,
                  belt=("wood", 2), props=("keys", "staff")),
    # ---- Area 2, the hamlet on the lake: drab, damp, darker
    "benedykt": P(body="robe", coat=("wolf", 5), trousers=("wolf", 3), hair="bald", haircol="white", beard="long",
                  old=True, props=("staff",)),
    "tadek": P(body="child", coat=("bone", 5), trousers=("earth", 3), skin="fair", hair="bowl", haircol="blond",
               belt=("wood", 2), props=("candle",)),
    "lucja": P(body="woman", coat=("black", 4), trousers=("black", 3), skin="fair", hair=None, hat="kerchief",
               hatc=("black", 3), over="shawl", overc=("wolf", 4)),
    "teodor": P(coat=("drowned", 5), trousers=("earth", 3), skin="weathered", hair="short", haircol="grey",
                beard="full", hat="hood", hatc=("bark", 4), props=("lantern",)),
    "ignacy": P(coat=("earth", 5), trousers=("earth", 3), hair="short", haircol="brown", beard="stubble",
                belt=("wood", 2), props=("candle",)),
    # ---- Area 3, Kruczyn: a town, so colour, livery and fur
    "a3-herold": P(coat=("madder", 5), trousers=("woad", 4), skin="fair", hair="bowl", haircol="blond",
                   hat="beret", hatc=("woad", 4), over="tabard", overc=("ochre", 6), props=("bell", "rolled")),
    "a3-kramarka": P(body="woman", coat=("bone", 6), trousers=("ochre", 4), hair=None, hat="kerchief",
                     hatc=("madder", 5), over=("bodice", "long"), overc=("woad", 4), props=("basket",)),
    "a3-kupiec": P(body="stout", coat=("pine", 4), trousers=("earth", 3), hair="short", haircol="red",
                   beard="full", hat="kolpak", hatc=("pine", 3), over="furcollar", props=("pouch",)),
    "a3-skarbnik": P(body="robe", coat=("woad", 4), trousers=("woad", 2), hair="bald", haircol="grey",
                     beard="moustache", hat="kolpak", hatc=("black", 3), props=("keys",)),
    "a3-mistrz-cechu": P(body="stout", coat=("madder", 4), trousers=("black", 3), hair="short", haircol="grey",
                         beard="full", hat="kolpak", hatc=("madder", 2), over=("furcollar", "chain"),
                         overc=("ember", 4)),
    "a3-pisarz": P(body="robe", coat=("heather", 5), trousers=("heather", 3), skin="fair", hair="bowl",
                   haircol="dark", hat="skullcap", hatc=("black", 3), props=("ledger",)),
    "a3-karczmarz": P(body="stout", coat=("oak", 5), trousers=("earth", 3), hair="short", haircol="black",
                      beard="full", over="long", overc=("bone", 6), props=("tankard",)),
    "a3-proboszcz": P(body="robe", coat=("black", 4), trousers=("black", 2), skin="fair", hair="bald",
                      haircol="grey", hat="skullcap", hatc=("black", 2), over="sash", overc=("bone", 7),
                      props=("book",)),
    "a3-kasia": P(body="woman", coat=("bone", 6), trousers=("madder", 4), skin="fair", hair="braid",
                  haircol="blond", over=("bodice",), overc=("madder", 4)),
    "a3-straznik": P(coat=("woad", 5), trousers=("woad", 3), skin="weathered", hair="short", haircol="brown",
                     beard="moustache", hat="kettle", hatc=("iron", 6), over="tabard", overc=("ochre", 5),
                     props=("halberd", "sword")),
    "a3-sroka": P(coat=("wolf", 5), trousers=("bark", 3), skin="fair", hair="wild", haircol="black",
                  hat=None, over="cloak", overc=("bark", 4), belt=("wood", 2)),
    "a3-klucznik": P(body="stout", coat=("bark", 5), trousers=("bark", 3), skin="weathered", hair="bald",
                     haircol="dark", beard="stubble", belt=("wood", 2), props=("keys",)),
    "a3-hanka": P(body="woman", coat=("earth", 5), trousers=("earth", 3), skin="weathered", hair=None, hat="kerchief",
                  hatc=("bone", 5), over="shawl", overc=("oak", 4), old=True, props=("staff",)),
    "a3-sedzia": P(body="robe", coat=("madder", 4), trousers=("madder", 2), hair="short", haircol="grey",
                   beard="long", hat="kolpak", hatc=("black", 3), over="furcollar"),
    # ---- Area 4, the port: Hanseatic dark wool, berets, sea-weathered fishers
    "a4-herold": P(coat=("woad", 5), trousers=("madder", 4), skin="fair", hair="short", haircol="brown",
                   hat="beret", hatc=("madder", 4), over="tabard", overc=("bone", 6), props=("bell", "rolled")),
    "a4-pisarz": P(body="robe", coat=("black", 5), trousers=("black", 3), skin="fair", hair="bowl", haircol="grey",
                   hat="beret", hatc=("black", 3), props=("ledger",)),
    "a4-sluzaca": P(body="woman", coat=("woad", 5), trousers=("woad", 3), skin="fair", hair=None, hat="coif",
                    hatc=("bone", 7), over="long", overc=("bone", 6), props=("keys",)),
    "a4-starszy-kantoru": P(body="robe", coat=("black", 4), trousers=("black", 2), hair="short", haircol="white",
                            beard="full", hat="beret", hatc=("madder", 3), over=("furcollar", "chain"),
                            overc=("ember", 4)),
    "a4-kupiec-lubecki": P(body="stout", coat=("woad", 4), trousers=("black", 3), skin="fair", hair="short",
                           haircol="blond", beard="moustache", hat="beret", hatc=("black", 3), over="furcollar",
                           props=("pouch",)),
    "a4-celnik": P(coat=("pine", 5), trousers=("earth", 3), hair="short", haircol="brown", beard="moustache",
                   hat="brim", hatc=("black", 3), props=("ledger",)),
    "a4-kapitan-portu": P(coat=("woad", 4), trousers=("earth", 3), skin="weathered", hair="short", haircol="grey",
                          beard="full", hat="cap", hatc=("woad", 3), over="cloak", overc=("woad", 3),
                          props=("spyglass",)),
    "a4-karczmarz": P(body="stout", coat=("rust", 4), trousers=("earth", 3), hair="bald", haircol="red",
                      beard="full", over="long", overc=("bone", 6), props=("cup",)),
    "a4-szczupak": P(coat=("bark", 5), trousers=("bark", 3), skin="weathered", hair="short", haircol="dark",
                     beard="stubble", hat="bandana", hatc=("madder", 4), over="cloak", overc=("black", 4),
                     props=("sword",)),
    "a4-rudy": P(body="stout", coat=("oak", 4), trousers=("earth", 3), skin="ruddy", hair="wild", haircol="red",
                 beard="full", props=("sack",)),
    "a4-wendt": P(coat=("black", 5), trousers=("black", 3), skin="weathered", hair="short", haircol="blond",
                  beard="full", hat="cap", hatc=("black", 3), over="furcollar", props=("spyglass",)),
    "a4-kupiec-portowy": P(body="stout", coat=("earth", 6), trousers=("earth", 3), hair="short", haircol="brown",
                           beard="moustache", over="long", overc=("bone", 5), props=("lantern",)),
    "a4-bursztyniarz": P(coat=("ochre", 5), trousers=("earth", 3), skin="weathered", hair="short", haircol="dark",
                         beard="stubble", hat="cap", hatc=("ochre", 3), props=("amber",)),
    "a4-skarbnik": P(body="robe", coat=("pine", 4), trousers=("pine", 2), hair="bald", haircol="grey",
                     beard="moustache", hat="beret", hatc=("black", 3), props=("keys",)),
    "a4-gertruda": P(body="woman", coat=("rust", 4), trousers=("earth", 3), skin="ruddy", hair=None, hat="coif",
                     hatc=("bone", 6), over="long", overc=("bark", 5), props=("fish",)),
    "a4-rybak": P(coat=("thatch", 5), trousers=("earth", 3), skin="weathered", hair="short", haircol="white",
                  beard="long", hat="brim", hatc=("thatch", 4), old=True, props=("gaff",)),
    "a4-rybaczka": P(body="woman", coat=("drowned", 5), trousers=("earth", 3), skin="weathered", hair=None,
                     hat="kerchief", hatc=("woad", 5), over="long", overc=("bone", 5), props=("basket",)),
    "a4-bartek": P(coat=("wolf", 5), trousers=("earth", 3), skin="weathered", hair="short", haircol="brown",
                   beard="full", hat="cap", hatc=("wolf", 3), props=("net",)),
    "a4-zona-bartka": P(body="woman", coat=("wolf", 5), trousers=("woad", 3), skin="weathered", hair=None,
                        hat="kerchief", hatc=("bone", 5), over=("bodice", "long"), overc=("bark", 4)),
    # ---- Pamięć I: twenty-five years earlier, summer clothes
    "pm1-akuszerka": P(body="woman", coat=("earth", 6), trousers=("earth", 4), skin="ruddy", hair=None,
                       hat="kerchief", hatc=("bone", 6), over="shawl", overc=("oak", 5)),
    "pm1-kobieta": P(body="woman", coat=("bone", 7), trousers=("pine", 5), skin="fair", hair=None, hat="kerchief",
                     hatc=("madder", 5), over=("bodice", "long"), overc=("oak", 5)),
    "pm1-milczacy": P(coat=("earth", 5), trousers=("earth", 3), skin="weathered", hair="short", haircol="dark",
                      beard="full", belt=("wood", 2), props=("toy",)),
    # ---- companions
    "jan": P(coat=("bone", 5), trousers=("earth", 3), skin="fair", hair="short", haircol="blond", beard="stubble",
             belt=("wood", 2)),
}
# the trial, and the jail: the same woman
FOLK["a3-hanka-sad"] = FOLK["a3-hanka"]
FOLK["sroka"] = FOLK["a3-sroka"]
# Powrót (Area 4): the same villagers, mute in the mist; Zbyszko's spear lies in the grass
for _k in ("soltys", "kupiec", "karczmarz", "kowal", "bakalarz", "skarbnik"):
    FOLK[f"pw-{_k}"] = FOLK[_k]
FOLK["pw-straznik"] = {**FOLK["straznik"], "props": ()}
FOLK["pw-dobrawa"] = FOLK["zielarka"]  # part 2: the herbwoman at her husband's grave
# Pamięć II (pm2-…, map pamiec2): the same night-era people as Pamięć I, set after GROUPS below
# companions fight: they get battle sheets
BATTLE = {"jan", "a3-sroka"}

GROUPS = {
    "pm1-dzieci": ([P(body="childskirt", coat=("bone", 7), trousers=("madder", 5), skin="fair", hair="braid",
                      haircol="blond"),
                    P(body="child", coat=("bone", 6), trousers=("earth", 4), skin="fair", hair="bowl",
                      haircol="brown")], [(2, 0), (13, 0)]),
    "pm1-wojtek": ([P(body="robe", coat=("wolf", 6), trousers=("wolf", 4), hair="bald", haircol="white",
                      beard="long", old=True, props=("staff",)),
                    P(coat=("woad", 6), trousers=("earth", 4), hair="short", haircol="brown", hat="cap",
                      hatc=("woad", 4), over="sash", overc=("madder", 5), belt=("madder", 4))], [(0, 0), (14, 0)]),
    "pm1-karczma": ([P(body="stout", coat=("oak", 6), trousers=("earth", 4), hair="short", haircol="black",
                       beard="full", props=("tankard",)),
                     P(coat=("bone", 6), trousers=("earth", 4), hair="bowl", haircol="blond", beard="moustache",
                       props=("tankard",))], [(0, 0), (14, 0)]),
}

# Pamięć II: her husband and Hanka as in Pamięć I; young Wojtek and the neighbour taken out of Pamięć I's pairs
FOLK["pm2-maz"] = FOLK["pm1-milczacy"]
FOLK["pm2-hanka"] = FOLK["pm1-akuszerka"]
FOLK["pm2-wojtek"] = GROUPS["pm1-wojtek"][0][1]
FOLK["pm2-sasiad"] = {**GROUPS["pm1-karczma"][0][1], "props": ()}  # one of the men at the inn, without his tankard
# the salt merchant: a man of the road, not of a town (no fur, no kolpak): broad hat, travelling cloak, a salt sack
FOLK["pm2-kupiec"] = P(coat=("earth", 6), trousers=("bark", 3), skin="ruddy", hair="short", haircol="brown",
                       beard="stubble", hat="brim", hatc=("bark", 4), over="cloak", overc=("wolf", 4), belt=("wood", 2),
                       props=("sack",))


def battle_frames(r):
    """Six 64×64 battle frames for a companion (idle ×4, strike, hurt): the map figure at 2×, feet two rows up.
    The strike lunges toward the enemies (left), the hurt frame flinches back and pales."""
    out = []
    for f in range(6):
        base = rim(figure(r, f if f < 4 else 0))
        big = base.repeat(2, axis=0).repeat(2, axis=1)
        img = np.zeros((64, 64, 4), np.uint8)
        dx = {4: -6, 5: 4}.get(f, 0)
        x0, y0 = 12 + dx, 64 - 2 - big.shape[0]
        img[y0:y0 + big.shape[0], x0:x0 + big.shape[1]] = big
        if f == 5:
            rgb = img[..., :3].astype(float)
            img[..., :3] = np.clip(rgb * 0.8 + np.array([60, 20, 20]), 0, 255).astype(np.uint8) * (img[..., 3:] > 0)
        out.append(img)
    return out


# ---- speaking creatures (content/area*/creatures.json) -------------------------------------------------------------
# Human-shaped spirits are people with odd skin, eyes and extras; the rest are drawn as grids (RAW below).
GLOW = ("ember", 6)
RED = ("herb", 4)
CREATURES = {
    "poludnica": P(body="woman", coat=("bone", 7), trousers=("bone", 6), skin="fair", skinramp="lime", hair="flowing",
                   haircol="blond", extras=("wreath",), extrac=("thatch", 7), eyes=GLOW, lower="float", props=("sickle",)),
    "strzyga": P(body="woman", coat=("wolf", 4), trousers=("ochre", 4), skin="fair", skinramp="lime", hair="wild",
                 haircol="black", face="owl", eyes=RED, extras=("wings",), extrac=("bone", 6), lower="talons",
                 props=("claws",)),
    "bies": P(body="man", coat=("black", 4), trousers=("fur", 5), skin="weathered", skinramp="black", hair="wild",
              haircol="black", face="fangs", eyes=GLOW, extras=("horns", "devtail", "pelt"), extrac=("bone", 6),
              boots=("black", 1), lower="hooves", props=("claws",)),
    "kikimora": P(body="woman", coat=("heather", 5), trousers=("ochre", 4), skin="weathered", skinramp="drowned",
                  hair="wild", haircol="grey", old=True, face="crone", eyes=GLOW, over="shawl", overc=("bark", 4),
                  lower="talons", props=("distaff", "claws")),
    "boginka": P(body="woman", coat=("bone", 6), trousers=("bone", 5), skin="fair", skinramp="drowned", hair="flowing",
                 haircol="black", eyes=("water", 7), lower="float", props=("paddle", "claws")),
    "zmora": P(body="robe", coat=("black", 3), trousers=("black", 2), skin="fair", skinramp="livid", hair=None,
               hat="hood", hatc=("black", 3), face="void", eyes=GLOW, lower="float", props=("claws",)),
    "planetnik": P(body="robe", coat=("stone", 5), trousers=("stone", 3), skin="weathered", skinramp="lime",
                   hair="wild", haircol="white", beard="long", eyes=("water", 7), extras=("cloud",), extrac=("lime", 6),
                   lower="float", props=("staff",)),
    "morowa-dziewica": P(body="woman", coat=("bone", 7), trousers=("bone", 6), skin="fair", skinramp="lime",
                         hair="flowing", haircol="white", face="skull", extrac=("bone", 7), eyes=RED, lower="float",
                         props=("scarf", "claws")),
    "rusalka": P(body="woman", coat=("cabbage", 6), trousers=("cabbage", 5), skin="fair", skinramp="drowned",
                 hair="flowing", haircol="blond", extras=("wreath",), extrac=("herb", 6), eyes=("water", 7),
                 lower="float", props=("claws",)),
    "dziwozona": P(body="woman", coat=("oak", 4), trousers=("earth", 3), skin="weathered", skinramp="drowned",
                   hair="flowing", haircol="dark", face="crone", eyes=GLOW, over="shawl", overc=("grass", 4),
                   lower="talons", props=("staff", "claws")),
    "wiedzma-z-trzcin": P(body="woman", coat=("pine", 3), trousers=("pine", 2), skin="weathered", skinramp="drowned",
                          hair="long", haircol="grey", hat="hood", hatc=("oak", 3), face="void", eyes=GLOW,
                          lower="float", props=("reeds", "claws")),
    "boruta": P(body="stout", coat=("madder", 4), trousers=("fur", 5), skin="ruddy", hair="short", haircol="black",
                beard="moustache", hat="kolpak", hatc=("black", 3), over="furcollar", face="fangs", eyes=GLOW,
                extras=("smallhorns", "devtail"), extrac=("bone", 6), belt=("ochre", 5), lower="hooves",
                props=("karabela",)),
    "skrzat": P(body="child", coat=("wolf", 5), trousers=("ochre", 4), lower="talons", skin="weathered", hair="wild", haircol="grey",
                face="owl", eyes=GLOW, extrac=("bone", 5), hat="cap", hatc=("madder", 4)),
    "wieszczy": P(body="robe", coat=("bone", 5), trousers=("bone", 4), skin="ruddy", skinramp="herb", hair="wild",
                  haircol="grey", face="skull", extrac=("bone", 6), eyes=GLOW, extras=("shroud",), lower="float",
                  props=("claws",)),
    "syrena": P(body="woman", coat=("water", 5), trousers=("water", 5), skin="fair", skinramp="lime", hair="flowing",
                haircol="auburn", eyes=("water", 7), extras=("tail",), extrac=("water", 7), props=("claws",)),
    "licho": P(body="robe", coat=("livid", 4), trousers=("livid", 3), skin="weathered", skinramp="livid",
               hair="wild", haircol="grey", extras=("eye",), extrac=("bone", 7), eyes=RED, lower="float",
               props=("claws",)),
}
# the relic gauntlets' stage figures (content/area*/relic.json stages, by stage id); "float" ones are ghosts
RELIC = {
    "a1-relic-1": P(body="woman", coat=("drowned", 4), trousers=("drowned", 3), skin="fair", skinramp="drowned",
                    hair="flowing", haircol="dark", eyes=("water", 7), extras=("wreath",), extrac=("herb", 4),
                    lower="float", props=("claws",)),
    "a1-relic-2": P(body="robe", coat=("woad", 1), trousers=("woad", 0), skin="fair", hair=None, hat="hood",
                    hatc=("woad", 1), face="void", eyes=("water", 7), over=("cloak",), overc=("woad", 2), lower="float",
                    props=("claws",)),
    "a1-relic-3": P(body="man", coat=("pine", 4), trousers=("fur", 4), skin="ruddy", skinramp="madder", hair="wild",
                    haircol="black", face="fangs", eyes=GLOW, extras=("horns", "devtail", "pelt"), extrac=("bone", 6),
                    over=("furcollar",), boots=("black", 1), lower="hooves", props=("candle", "claws")),
    "a2-relic-1": P(body="man", coat=("oak", 3), trousers=("oak", 2), skin="fair", skinramp="lime", hair="wild",
                    haircol="dark", face="skull", extrac=("bone", 5), eyes=GLOW, over=("leather",), overc=("earth", 3),
                    lower="float",
                    props=("spade",)),
    "a2-relic-2": P(body="woman", coat=("stone", 4), trousers=("stone", 3), skin="weathered", skinramp="drowned",
                    hair="long", haircol="white", hat="kerchief", hatc=("bone", 4), face="crone", old=True,
                    over=("shawl",), overc=("drowned", 4), eyes=("water", 7), lower="float", props=("net",)),
    "a2-relic-3": P(body="robe", coat=("bark", 4), trousers=("bark", 3), skin="weathered", skinramp="lime", hair="bald",
                    haircol="white", beard="long", old=True, eyes=GLOW, lower="float", props=("rope",)),
    "a3-relic-1": P(body="man", coat=("stone", 3), trousers=("earth", 3), skin="weathered", hair="long", haircol="grey",
                    beard="full", hat="hood", hatc=("earth", 3), old=True, eyes=("bone", 7), over=("cloak",),
                    overc=("earth", 2), props=("staff", "bowl")),
    "a3-relic-2": P(body="woman", coat=("earth", 4), trousers=("earth", 3), skin="ruddy", hair=None, hat="kerchief",
                    hatc=("heather", 4), old=True, over=("long",), overc=("bone", 5), props=("broom",)),
    "a3-relic-3": P(body="robe", coat=("stone", 4), trousers=("stone", 3), skin="fair", skinramp="lime", hair="bald",
                    haircol="grey", old=True, eyes=GLOW, over=("tabard",), overc=("bone", 6), lower="float",
                    props=("keys", "claws")),
    "a4-relic-1": P(body="woman", coat=("woad", 3), trousers=("earth", 3), skin="weathered", hair=None,
                    haircol="white", hat="kerchief", hatc=("bone", 5), old=True, over=("shawl",), overc=("madder", 4),
                    props=("amber",)),
    "a4-relic-2": P(body="woman", coat=("black", 3), trousers=("black", 2), skin="fair", hair=None, hat="kerchief",
                    hatc=("black", 2), over=("long",), overc=("black", 4), props=("candle",)),
    "a4-relic-3": P(body="man", coat=("woad", 4), trousers=("woad", 3), skin="fair", skinramp="lime", hair="short",
                    haircol="white", beard="full", hat="brim", hatc=("woad", 2), eyes=("water", 7), lower="float",
                    props=("lantern",)),
}
for _r in RELIC.values():
    if _r.get("lower") in ("float", "hooves"):
        _r["spirit"] = True
        if _r["belt"][0] != "ochre":
            _r["belt"] = _r["coat"]
for _r in CREATURES.values():  # spirits wear no belts or buttons
    _r["spirit"] = True
    if _r["belt"][0] != "ochre":
        _r["belt"] = (_r["coat"][0], _r["coat"][1] - 1)

# small or shapeless things, by hand: (rows, keys); facing the camera, feet on the last row
RAW = {
    "uboze": ([
        "......hh..hh........",
        ".....hHhhhhkh.......",
        "....hHHhhhhhkk......",
        "....hHooHhoohk......",
        "....hHoeHhoekk......",
        "...hhHHhSshhkkk.....",
        "...hHHhhsshhhkk.....",
        "..hHHhhhhhhhhkkk....",
        "..hHhhhhhhhhhhkk....",
        "..hHhhhhhhhhhhkk....",
        "..hhhhhhhhhhhkkk....",
        "...SshhhhhhhhkSs....",
        "....hhhhhhhhkk......",
        "....Ss.....Ss.......",
    ], {"H": ("wood", 5), "h": ("wood", 4), "k": ("wood", 2), "o": ("bone", 6), "e": ("bark", 0), "S": ("skin", 4), "s": ("skin", 3)}),
    "klobuk": ([
        ".......kk...........",
        "......kHHk..........",
        ".....kHHhhk.........",
        ".....HeHhhk.........",
        "....YYHhhhk.........",
        "...YyHHhhhkk........",
        ".....HHhhhkkk.......",
        "....HHhhhhkkkk......",
        "...HHhhhhkkkkkk.....",
        "...HhhhhhkkkkkKk....",
        "...hhhhhkkkkkKKK....",
        "....hhhkkkkkKK.Kd...",
        ".....kkkkkk.....d...",
        "......Y..Y......d...",
        ".....YY.YY..........",
    ], {"H": ("black", 5), "h": ("black", 4), "k": ("black", 2), "K": ("black", 1), "e": ("ember", 6), "Y": ("ochre", 6), "y": ("ochre", 4), "d": ("water", 6)}),
    "latawiec": ([
        "....XXXXxxxxxxx.....",
        "..XXxxxxxxyyxxxxx...",
        ".XxxxyyxxxxxyyxxX...",
        "..xxxxxXxxxxxxxx....",
        "...xxyXeXxeXyyx.....",
        "....xxxxxxxxxx......",
        ".....XxxyyxxX.......",
        "......xxxxxx........",
        ".....xyyxxx.........",
        "......xxxxyy........",
        ".......xxxx.........",
        "......yyxx..........",
        ".......xxy..........",
        "........xx..........",
        ".......ty.t.........",
        "......t..tt.........",
    ], {"X": ("sand", 6), "x": ("sand", 4), "y": ("sand", 2), "e": ("bark", 0), "t": ("thatch", 5)}),
    "purtk": ([
        "....X.......X.......",
        "....Xx.....xX.......",
        ".....xGGGGgx........",
        "....GGGGggggg.......",
        "....GeeGggeeg.......",
        "....GGGGgggggq......",
        ".....GgooooggqT.....",
        "......GGgggg..T.....",
        "....GGRRRrrrgg.T....",
        "...Gg.RRRrrr.gq.T...",
        "...g..RRRrrr..q..T..",
        "......RRRrrr.....T..",
        "......Gg..gq....T...",
        ".....GGg..ggq.......",
    ], {"X": ("bone", 5), "x": ("bone", 3), "G": ("grass", 5), "g": ("grass", 4), "q": ("grass", 2), "e": ("ember", 6), "o": ("bone", 6), "R": ("madder", 4), "r": ("madder", 2), "T": ("grass", 3)}),
}


def raw_frames(name):
    """Four idle frames for a hand-drawn creature: the top half bobs; the whirlwind sways."""
    rows, keys = RAW[name]
    base = np.zeros((H, W, 4), np.uint8)
    g = np.zeros((len(rows), W, 4), np.uint8)
    draw(g, (0, 0, rows), keys)
    base[H - g.shape[0]:, :g.shape[1]] = g
    out = []
    for f in range(4):
        img = base.copy()
        if name == "latawiec":
            sway = (0, 1, 0, -1)[f]
            img[: H - 6] = np.roll(base[: H - 6], sway, axis=1)
        elif f in (1, 2):
            cut = H - 4
            img[:cut] = np.roll(base[:cut], -1, axis=0)
            img[cut - 1] = base[cut - 1]
        out.append(rim(img))
    return out


def raw_creatures():
    return {name: raw_frames(name) for name in RAW}


# ---- the chest of the side trials: iron-bound oak, closed and open (16×14) ----------------------------------------
CHEST_KEYS = {"W": ("wood", 6), "w": ("wood", 5), "v": ("wood", 4), "u": ("wood", 3), "d": ("wood", 1),
              "I": ("iron", 6), "i": ("iron", 4), "j": ("iron", 2), "o": ("ochre", 6), "g": ("ember", 5), "G": ("amber", 6)}
CHEST_CLOSED = [
    "................",
    "................",
    "..WWWWWWWWWWWw..",
    ".WWIWWWWWWWIwwv.",
    ".wwIwwwwwwwIvvu.",
    ".jjjjjjoojjjjjj.",
    ".vvIvvvoovvIvuu.",
    ".vvIvvvvvvvIuuu.",
    ".vvIvvvvvvvIuuu.",
    ".uuIuuuuuuuIuud.",
    ".uuIuuuuuuuIudd.",
    ".jjjjjjjjjjjjjj.",
    "..d..........d..",
    "................",
]
CHEST_OPEN = [
    "..wwwwwwwwwwwv..",
    ".wIvvvvvvvvvIvu.",
    ".vIuuuuuuuuuIuu.",
    ".jjjjjjjjjjjjjj.",
    ".ddGgdGddgGdddd.",
    ".jGjgjjjjgjjGjj.",
    ".vvIvvvoovvIvuu.",
    ".vvIvvvvvvvIuuu.",
    ".vvIvvvvvvvIuuu.",
    ".uuIuuuuuuuIuud.",
    ".uuIuuuuuuuIudd.",
    ".jjjjjjjjjjjjjj.",
    "..d..........d..",
    "................",
]


def chest_frames():
    out = []
    for rows in (CHEST_CLOSED, CHEST_OPEN, CHEST_CLOSED, CHEST_OPEN):
        img = np.zeros((14, 16, 4), np.uint8)
        draw(img, (0, 0, rows), CHEST_KEYS)
        out.append(rim(img))
    return out


# ---- Powrót's echo: the last words people said, hanging in the mist. Not a person: a soft pale wisp with the
# ghost of a head and shoulders, see-through, no outline, drifting a little from frame to frame.
def echo_frames():
    rng = np.random.default_rng(91)
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    noise = rng.random((4, H, W))
    out = []
    for f in range(4):
        sway = (0.0, 0.6, 1.0, 0.4)[f]
        bob = (0.0, -0.5, -0.8, -0.3)[f]
        head = np.exp(-(((xx - 10 - sway * 0.3) / 3.2) ** 2 + ((yy - 8 - bob) / 3.4) ** 2))
        body = np.exp(-(((xx - 10 - sway * (yy - 12) / 14) / (5.5 - 0.12 * np.clip(yy - 16, 0, None))) ** 2
                        + ((yy - 17 - bob) / 7.5) ** 2))
        a = np.clip(np.maximum(head, body * 0.9), 0, 1)
        a *= 0.75 + 0.5 * (noise[f] - 0.5)  # grainy, like the painted mist
        a *= np.clip((H - 1 - yy) / 6, 0, 1) * 0.6 + 0.4 * (yy < H - 8)  # frays away at the bottom
        hollow = np.exp(-(((np.abs(xx - 10 - sway * 0.3) - 1.6) / 0.8) ** 2 + ((yy - 8.2 - bob) / 0.8) ** 2))
        light = 1.0 - 0.14 * (xx - 6) / 10 - 0.3 * hollow
        rgb = np.stack([226 * light, 234 * light, 240 * light], -1)  # paler than the mist, so it stands out of it
        img = np.zeros((H, W, 4), np.uint8)
        img[..., :3] = np.clip(rgb, 0, 255)
        alpha = np.round(np.clip(a * 235, 0, 220) / 22) * 22  # hard steps, as everything here is dithered
        img[..., 3] = alpha.astype(np.uint8)
        out.append(img)
    return out
