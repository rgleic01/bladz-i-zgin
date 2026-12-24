"""Characters for the painted look: map and battle sheets into public/assets/looks/characters.

    python scripts/art/build_characters.py [--preview]

Map sprites are hand-drawn pixel grids (characters.py); battle sprites are sculpted and lit (battlers.py).
Battle sheets: 6 frames of 64×64 (bosses 96×96, looks.json `battleSize`) in a row: idle ×4, strike, hurt. Map idle sheets: 4 frames in a row.
content/looks.json `characters` says which enemies use them and their map frame sizes.
"""
import os
import sys

import numpy as np
from PIL import Image

import battlers as B
import characters as C

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "assets", "looks", "characters")


def row(frames):
    return C.sheet(frames, len(frames))


def save(img, name):
    img.save(os.path.join(OUT, name), optimize=True)
    print(name, img.size)
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    sheets = [save(C.sheet(C.hero_walk(), 4), "hero-walk.png")]
    leszy_map = [C.rim(B.leszy(breath=b, k=0.46)) for b in (0.0, 0.5, 1.0, 0.5)]
    for name, frames in (("utopiec", C.utopiec_map()), ("wilk", C.wolf_map()), ("upior", C.upior_map()), ("leszy", leszy_map)):
        sheets.append(save(row(frames), f"{name}-map.png"))
    for name, figure in (("hero", B.hero), ("utopiec", B.utopiec), ("wilk", B.wolf), ("upior", B.upior), ("leszy", B.leszy)):
        sheets.append(save(row(B.sheet_frames(figure)), f"{name}-battle.png"))
    if "--preview" in sys.argv:
        w = max(s.width for s in sheets)
        out = Image.new("RGBA", (w, sum(s.height + 4 for s in sheets)), (40, 46, 50, 255))
        y = 0
        for s in sheets:
            out.alpha_composite(s, (0, y))
            y += s.height + 4
        out.resize((out.width * 3, out.height * 3), 0).save("/tmp/characters.png")


if __name__ == "__main__":
    main()
