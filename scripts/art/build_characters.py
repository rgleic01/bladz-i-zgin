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
import folk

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
    sheets += build_folk()
    if "--preview" in sys.argv:
        w = max(s.width for s in sheets)
        out = Image.new("RGBA", (w, sum(s.height + 4 for s in sheets)), (40, 46, 50, 255))
        y = 0
        for s in sheets:
            out.alpha_composite(s, (0, y))
            y += s.height + 4
        out.resize((out.width * 3, out.height * 3), 0).save("/tmp/characters.png")


def build_folk():
    """Townsfolk (folk.py): one 4-frame idle sheet per look into characters/folk, and their looks.json entries
    (content/looks.json `characters`, names f-<id>, rewritten in place)."""
    os.makedirs(os.path.join(OUT, "folk"), exist_ok=True)
    looks, done, sheets = {}, {}, []
    ids = {**{k: ("one", r) for k, r in folk.FOLK.items()}, **{k: ("group", g) for k, g in folk.GROUPS.items()}}
    companions = {"jan", "sroka"}
    for npc, (kind, recipe) in ids.items():
        key = id(recipe)
        if key in done:  # the same person under two ids (Hanka at the trial, Sroka as companion)
            entry = looks[done[key]]
            entry["companions" if npc in companions else "npcs"].append(npc)
            continue
        frames = folk.frames(recipe) if kind == "one" else folk.group(*recipe)
        name = f"f-{npc}"
        sheets.append(save(row(frames), f"folk/{npc}.png"))
        h, w = frames[0].shape[:2]
        entry = {"map": f"characters/folk/{npc}.png", "width": w, "height": h, "npcs": [], "companions": []}
        if npc in folk.BATTLE:
            sheets.append(save(row(folk.battle_frames(recipe)), f"folk/{npc}-battle.png"))
            entry["battle"] = f"characters/folk/{npc}-battle.png"
        entry["companions" if npc in companions else "npcs"].append(npc)
        looks[name] = entry
        done[key] = name
    for cid, recipe in folk.CREATURES.items():
        sheets.append(save(row(folk.frames(recipe)), f"folk/c-{cid}.png"))
        looks[f"c-{cid}"] = {"map": f"characters/folk/c-{cid}.png", "width": 20, "height": 28, "creatures": [cid]}
    for cid, frames in folk.raw_creatures().items():
        sheets.append(save(row(frames), f"folk/c-{cid}.png"))
        looks[f"c-{cid}"] = {"map": f"characters/folk/c-{cid}.png", "width": 20, "height": 28, "creatures": [cid]}
    sheets.append(save(row(folk.chest_frames()), "folk/c-chest.png"))
    looks["c-chest"] = {"map": "characters/folk/c-chest.png", "width": 16, "height": 14}
    for entry in looks.values():
        for k in ("npcs", "companions"):
            if k in entry and not entry[k]:
                del entry[k]
    # content/looks.json: replace the f-… lines at the end of `characters` (text, so the rest of the file stays as written)
    import json
    path = os.path.join(os.path.dirname(__file__), "..", "..", "content", "looks.json")
    text = open(path).read()
    head, rest = text.split('  "characters": {\n', 1)
    block, tail = rest.split("\n  },\n", 1)
    lines = [ln.rstrip(",") for ln in block.split("\n") if not ln.startswith(('    "f-', '    "c-'))]
    lines += [f'    "{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in looks.items()]
    with open(path, "w") as f:
        f.write(head + '  "characters": {\n' + ",\n".join(lines) + "\n  },\n" + tail)
    return sheets


if __name__ == "__main__":
    main()
