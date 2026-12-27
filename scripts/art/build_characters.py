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
import beasts
import coast
import folk
import dobrawa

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
    sheets.append(save(C.sheet(dobrawa.walk(), 4), "dobrawa-walk.png"))  # Pamięć II: the player walks as her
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


def build_enemies(sheets):
    """The rest of the enemies (beasts.py, and recolours of the wolf and the utopiec): map and battle sheets into
    characters/folk/e-<name>-map.png and -battle.png, with their looks.json entries (e-<name>)."""
    looks = {}

    def add(name, enemies, map_frames, battle_frames, boss=False):
        sheets.append(save(row(map_frames), f"folk/e-{name}-map.png"))
        sheets.append(save(row(battle_frames), f"folk/e-{name}-battle.png"))
        h, w = map_frames[0].shape[:2]
        entry = {"enemies": enemies, "map": f"characters/folk/e-{name}-map.png", "width": w, "height": h,
                 "battle": f"characters/folk/e-{name}-battle.png"}
        if boss:
            entry["battleSize"] = B.BOSS
        looks[f"e-{name}"] = entry

    for module in (beasts, coast):  # coast.py: Area 4
        for name, (fn, k) in module.SCULPTED.items():
            frames = beasts.battle(fn)
            add(name, module.ENEMIES[name], beasts.small(fn, k), frames, boss=frames[0].shape[0] == B.BOSS)
    black = {"wolf": "black", "ember": "herb"}
    dog_keys = {ch: ("black", step) if ramp == "stone" else ("herb", 4) if ramp == "ember" else (ramp, step)
                for ch, (ramp, step) in C.WOLF_KEYS.items()}
    add("czarny-pies", ["czarny-pies"], C.idle_frames(C.WOLF, {**dog_keys, "b": ("black", 3), "B": ("black", 2), "n": ("black", 1)}, "wolf"),
        B.sheet_frames(lambda **kw: B.wolf(pal=black, **kw)))
    old = {"drowned": "livid", "pine": "wolf", "cloak": "black", "grass": "drowned"}
    old_keys = {ch: (old.get(ramp, ramp), step) for ch, (ramp, step) in C.UTOPIEC_KEYS.items()}
    add("stary-utopiec", ["stary-utopiec"], C.idle_frames(C.UTOPIEC, old_keys, "utopiec"),
        B.sheet_frames(lambda **kw: B.utopiec(pal=old, **kw)))
    # Powrót's upiory are Area 1's upiór, grown stronger in the mist
    looks["e-upior-mgly"] = {"enemies": ["upior-mgly"], "map": "characters/upior-map.png", "width": 20, "height": 28,
                             "battle": "characters/upior-battle.png"}
    # the crossroads wolf is a wolf
    looks["e-wilk-wilkolaka"] = {"enemies": ["wilk-wilkolaka"], "map": "characters/wilk-map.png", "width": 30, "height": 17,
                                 "battle": "characters/wilk-battle.png"}
    return looks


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
    for sid, recipe in folk.RELIC.items():  # relic-stage figures; ghosts are drawn see-through in the game
        sheets.append(save(row(folk.frames(recipe)), f"folk/c-{sid}.png"))
        looks[f"c-{sid}"] = {"map": f"characters/folk/c-{sid}.png", "width": 20, "height": 28, "creatures": [sid]}
        if recipe.get("lower") == "float":
            looks[f"c-{sid}"]["ghost"] = True
    sheets.append(save(row(folk.echo_frames()), "folk/pw-echo.png"))  # Powrót's echo: a wisp, see-through
    looks["f-pw-echo"] = {"map": "characters/folk/pw-echo.png", "width": 20, "height": 28, "npcs": ["pw-echo"]}
    sheets.append(save(row(folk.chest_frames()), "folk/c-chest.png"))
    looks["c-chest"] = {"map": "characters/folk/c-chest.png", "width": 16, "height": 14}
    looks.update(build_enemies(sheets))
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
    lines = [ln.rstrip(",") for ln in block.split("\n") if not ln.startswith(('    "f-', '    "c-', '    "e-'))]
    lines += [f'    "{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in looks.items()]
    with open(path, "w") as f:
        f.write(head + '  "characters": {\n' + ",\n".join(lines) + "\n  },\n" + tail)
    return sheets


if __name__ == "__main__":
    main()
