"""ASCII layouts for the Area 1 maps. Edit here, then run build_maps.py.

TERRAIN legend (autotiled; see TERRAIN in build_maps.py)
  .  grass             ,  earth path / yard    :  tilled soil
  _  wooden floor      =  stone floor          w  water
  T  oak forest        P  pine forest          V  willow thicket
  #  log wall (hut)    H  palisade             S  stone wall       B  brick wall (port)
  ~  sea (Area 4)
  D  door              f  fence                /  bridge (east-west)   |  bridge (north-south)

PROPS legend: one character per single-tile prop; the full list with tiles and
  collision is PROPS in build_maps.py. The ones used here:
  K wayside cross (kapliczka)   Q stone figure (forest kapliczka)   i candle
  W well   s signboard   A anvil   R/r weapon racks   L firewood   B bed
  b shelf   t round table   h chair   { - } long table   $ chest   Z strongbox
  O barrel   u sack   j/J jars   n pots   G grave   g broken grave   k skull totem   % iron bars
  X cobweb   c cabbage   p sprouts   " dry grass   v weeds   * red flowers
  o pebbles   x dead tree   y lone pine   Y lone oak   U lone willow
  m giant toadstool   @ boulder
  A space means nothing. Props are drawn on top of the terrain cell below them.

OBJECTS: (type, name, x, y, width, height, properties) in tiles.
  type is one of spawn / npc / enemy / exit / shrine / creature / chest / relic (the game rejects anything else).
  creature: a slot for a speaking creature (which one is drawn per run; property fixed=<id>: that creature's own spot); chest: a whisper-locked chest;
  relic: a relic-gauntlet stage, property "stage" (1, 2, 3).
"""

VILLAGE = {
    "key": "village",
    "palette": "village",  # mossy grass, brown mud (see PALETTES in build_maps.py)
    # 0         1         2         3
    # 0123456789012345678901234567890123456789
    "terrain": """
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
TTTTT..TTTTTT....TTTTTTTT.....TTTTTTTTTT
TTT.HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH.TTT
TT..H..............................H.TTT
TT..H.########.........##########..H.TTT
TT....#______#..#####..#________#..H.TTT
TTT...#______#..#___#..#________#..H.TTT
TTT...#______#..#___#..#________#..H.TTT
TTT...#______#..#___#..#________#..H.TTT
TTT...###D####..##D##..#________#..H.TTT
TT.......,........,....####D#####..H.TTT
TT.......,.....,,,,,,,,....,.......H.TTT
TT.......,.....,,,,,,,,....,.........TTT
TT.......,.....,,,,,,,,....,.........TTT
TT.,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
TT.,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
TT...,,,,,,,...,,,,,,,,...,.....,....TTT
TT...,,,,,,,...,,,,,,,,...,.....,....TTT
TT...###D###...,,,,,,,,.SSDSSSff,ffH.TTT
TT...#_____#.##D##......S====Sf:::fH.TTT
TT...#_____#.#___#......S====Sf:::fH.TTT
TT...#_____#.#___#......S====Sf:::fH.TTT
TT...#######.#####......SSSSSSf:::fH.TTT
TT..........ffffffff..........f:::fH.TTT
TTT.........f::::::f..........fffffHTTTT
TTTTT.......ffffffffTTTTTTTTTT.....HTTTT
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
""",
    "props": """





                                    y
   x   B    b           O        O
                 j J     {-} {-}
          hth            hhh hhh    "
   "   $         O n uO h
                     s  Ot    OO
   v Y
  * *        v        O
  iKi         "  s     o     hth
      o             W
                                 v  v

     L     Lo               v o
    G A   R   u
  G         L
    G B   r                    ccc
                O        $  $  ppp
  G   L   A   B p        Z ZZ  ccc  "
  x                            ppp
   G                 v      "  ccc
           v cccccc          "




""",
    "objects": [
        ("spawn", "spawn", 19, 15, 1, 1, {}),
        # Language first: the guard keeps you in the village until quest a1-q2 sets a1-gate-open.
        ("exit", "to-forest", 39, 15, 1, 2, {"target": "forest", "locked": "true", "unlockFlag": "a1-gate-open", "lockedBy": "straznik"}),
        ("shrine", "kapliczka", 3, 14, 1, 1, {}),  # in front of the wayside cross (3,13)
        ("npc", "soltys", 10, 8, 1, 1, {"npc": "soltys"}),
        ("npc", "kupiec", 18, 8, 1, 1, {"npc": "kupiec"}),
        ("npc", "karczmarz", 28, 9, 1, 1, {"npc": "karczmarz"}),
        ("npc", "kowal", 7, 17, 1, 1, {"npc": "kowal"}),
        ("npc", "zielarka", 14, 21, 1, 1, {"npc": "zielarka"}),
        ("npc", "straznik", 34, 14, 1, 1, {"npc": "straznik"}),
        ("npc", "bakalarz", 27, 21, 1, 1, {"npc": "bakalarz"}),
        ("npc", "skarbnik", 23, 17, 1, 1, {"npc": "skarbnik"}),  # at the stone church's door: the parish school
        # Side content (SIDE.md): what stands in each slot is drawn per run.
        ("creature", "pole", 33, 18, 1, 1, {}),          # by the field gate (the południca's noon)
        ("creature", "podworze", 22, 24, 1, 1, {}),      # south yard
        ("creature", "palisada", 36, 8, 1, 1, {}),       # east strip inside the palisade
        ("chest", "skrzynia-kat", 5, 4, 1, 1, {}),       # north-west corner
        ("chest", "skrzynia-wschod", 36, 6, 1, 1, {}),
        ("chest", "skrzynia-poludnie", 11, 25, 1, 1, {}),
    ],
}

FOREST = {
    "key": "forest",
    "palette": "forest",  # cold blue-grey undergrowth, grey earth
    # 0         1         2         3         4
    # 01234567890123456789012345678901234567890123
    "terrain": """
TTTTTTPPPPPPPPPPPPPPwwPPPPPPPPPPPPPPPPPPPPPP
TTTTTPPPPPPPPPPPPPPPwwPPPPPPPPPPPPPPPPPPPPPP
TTTTTPPPPPPPPPPPPPPPwwPPPPPPPPPPPPPP...PPPPP
TTTTTTTPPP...PPPPPPPwwPPPPPPPPPPPP.......PPP
TTTTTTTP.......PPPPPwwPPPPPPPPPPP.........PP
TTTTTTP.........PPPPwwPPPPPPPPPP...........P
TTTTTPP.........PPPwwPPPPPPPPPPP........,,,,
TTTTTTP.........PPPwwPPPPPPPPPPP........,,,,
TPPTTTTP...,,..PPPPwwPPPPPPPPPPPP..,,.....PP
PPPPTTPPPP,,,PPPPPPwwPPPPPPPPPPPP,,,,....PPP
PPPPPPPPPP,,PPPPPPPwwPPPPPPPPPPP,,,,...PPPPP
PPPPPPPPPP,,PPPPPPPwwPPPPPPP.PP,,,PPPPPPPPPP
PPP...PPPP,,PPPPPPPwwPPPP.....,,,PPPPPPPPPPP
P.......P,,,PPPPPPwwPPPP......,,.PPPPPPPPPPP
P.......P,,PPPPPPPwwPPPP.........PPPPPPPPPPP
,,,,,,,,,,,,,,,,,,//,,,,,,,,......PPPPPPPPPP
,,,,,,,,,,,,,,,,,,//,,,,,,,,.....PPPPPPPPPPP
P.......PPPPPPPPPPwwPPPP.........PPPPPPPPPPP
PPP...PPPPPPPPPPPPwwPPPPP...,,..PPPPPPPPPPPP
PPPPPPPPPPPPPPPPPPwwPPPPPPPP,,PPPPPPPPPPPPPP
PTTTTPPPPPPPTTPPPPwwPPPPPPPP,,,PPPPPPPPPPPPP
TTTTTTPPPPPTTTPPPPPwwPPPPPPPP,,.....PPPPPPPP
TTTTTTTTTTTTTTTPPPPwwPPPPP...,,,......PPPPPP
TTTTTTTTTTTTTTTTPPPwwPPPPP....,,,......PPPPP
TTTTTTTTTTTTTTTTTPPwwPPPPP.....wwwww...PPPPP
TTTTTTTTTTTTTTTTTPPwwPPPP....wwwwwwwww..PPPP
TTTTTTTTTTTTTTTTTPPwwPPPPP...wwwwwwwww.PPPPP
TTTTTTTTTTTTTTTTPPPPwwPPP.....wwwwww....PPPP
TTTTTTTTTTTTTTTTPPPPwwPPPPP...........PPPPPP
TTTTTTTTTTTTTTTPPPPPwwPPPPPPP.......PPPPPPPP
TTTTTTTTTTTTTTPPPPPPwwPPPPPPPPPPPPPPPPPPPPPP
TTTTTTTTTTTTTPPPPPPPwwPPPPPPPPPPPPPPPPPPPPPP
""",
    "props": """



                                  m k   m
          iQi                    X
          * *
         o
        v    "
                                 m       m
                                       k
                                    o

                           v
   v o                   x    "


                       o
      "       o           o    @
                      v



                          U
                              g     v U

                             U

                         U  v          U
                                     "



""",
    "objects": [
        ("spawn", "spawn", 2, 15, 1, 1, {}),
        ("exit", "to-village", 0, 15, 1, 2, {"target": "village"}),
        # Area gate: after the leszy falls, the mist asks its questions (gate:a1-gate); passing opens the way.
        ("exit", "to-bagna", 43, 6, 1, 2, {"target": "bagna", "locked": "true", "unlockFlag": "a1-gate-passed",
                                           "challenge": "gate:a1-gate", "challengeRequires": "a1-leszy-defeated"}),
        ("shrine", "kapliczka", 11, 5, 1, 1, {}),  # in front of the stone figure (11,4)
        ("enemy", "wilk-path", 13, 16, 1, 1, {"enemy": "wilk"}),
        ("enemy", "wilk-clearing", 28, 14, 1, 1, {"enemy": "wilk"}),
        ("enemy", "wilk-north", 32, 10, 1, 1, {"enemy": "wilk"}),
        ("enemy", "utopiec-bog", 33, 23, 1, 1, {"enemy": "utopiec"}),
        ("enemy", "boss-leszy", 39, 6, 1, 1, {"enemy": "boss-leszy"}),
        ("creature", "zachod", 3, 13, 1, 1, {}),
        ("creature", "polana", 30, 14, 1, 1, {}),
        ("creature", "mokradla", 34, 22, 1, 1, {}),
        ("creature", "jar", 29, 28, 1, 1, {}),
        ("chest", "skrzynia-krzaki", 8, 7, 1, 1, {}),
        ("chest", "skrzynia-polnoc", 36, 9, 1, 1, {}),
        ("chest", "skrzynia-bagno", 27, 24, 1, 1, {}),
        ("chest", "skrzynia-zachod", 1, 13, 1, 1, {}),
        ("relic", "relikwia-1", 4, 17, 1, 1, {"stage": "1"}),
        ("relic", "relikwia-2", 11, 16, 1, 1, {"stage": "2"}),
        ("relic", "relikwia-3", 31, 28, 1, 1, {"stage": "3"}),
    ],
}


PROLOG = {
    "key": "prolog",
    "palette": "forest",
    # „Granica” (content/prolog.json, WORLD_PLAN §3.3): a misty forest road east to the village palisade.
    # Trigger strips across the road play the voices in order; the gate trigger starts Zbyszko's scene.
    # The gate is an open gap in the palisade (x 94, y 7-9); the scene starts before the player reaches it.
    "terrain": """
PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPHPPPPP
PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPHPPPPP
PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPHPPPPP
PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP.PPPP..PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPHPPPPP
PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP........PP.P..PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP.PPP..PPPPPPPPPPHHHHHH
PP.PPPPPPPPPPPPPPPPPPPPP.PPP......,,,,,,,,,......P.PPPPPPPPPPPPPPPPPPPPPPPPP..P.P...PPPPP.P.PPH.....
P..PPPPPPPPPPPPPPPPPPPP..P.P,,,,,,,,,,,,,,,,,,,,,...P.PPPPPPPPPPPPPPPPP.P.....,,,,,,..........H.....
P,,.....PP.PPPPPPP...P.,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,P.....P.P..P.PP.....P,,,,,,,,,,,,,,,,,,,,,.....
P,,,,,,,..PP..PP..,,,,,,,,,,,,,,,,.........,,,,,,,,,,,,,,,,....P....,,,,,,,,,,,,,,,,,,,,,,,,,,,.....
P,,,,,,,,,,,,,,,,,,,,,,,,,,,.....P.PP..PP.P....PP,,,,,,,,,,,,,,,,,,,,,,,,,,,,,....P.,,,,,,,,,,,.....
P..,,,,,,,,,,,,,,,,,,,,.P...PP.P.PPPPPPPPPPP.P.P.....,,,,,,,,,,,,,,,,,,,,,....PP..............H.....
PPP..P..,,,,,,,,,,...P..PPPPPPPPPPPPPPPPPPPPPPPPPP..P..PP..,,,,,,,,,....P.PP..PPPPPPPPPPPPPPPPH.....
PPPP.PPPP....PPP.....P.PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP.PPP....P....PP.PPPPPPPPPPPPPPPPPPPPPPPHHHHHH
PPPPPPPPPP..PP.PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP..PP.PPPPPPPPPPPPPPPPPPPPPPPPPPPPHPPPPP
PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPHPPPPP
PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPHPPPPP
""",
    "props": """






                        "                        ox                          x      "   "
                                                                     v@
            "
                            @                 @
                       "  o     @                                           "o        "
    "                                                "                      x
                 v                                     "
           @  v


""",
    "objects": [
        ("spawn", "spawn", 2, 8, 1, 1, {}),
        ("trigger", "prolog-1", 6, 2, 1, 12, {}),
        ("trigger", "prolog-2", 14, 2, 1, 12, {}),
        ("trigger", "follower-1", 22, 2, 1, 12, {}),
        ("trigger", "prolog-3", 30, 2, 1, 12, {}),
        ("trigger", "prolog-4", 38, 2, 1, 12, {}),
        ("trigger", "follower-2", 46, 2, 1, 12, {}),
        ("trigger", "prolog-5", 54, 2, 1, 12, {}),
        ("trigger", "prolog-6", 62, 2, 1, 12, {}),
        ("trigger", "follower-3", 70, 2, 1, 12, {}),
        ("trigger", "prolog-7", 78, 2, 1, 12, {}),
        ("trigger", "gate", 89, 5, 2, 7, {"guardX": "95", "guardY": "8"}),  # Zbyszko waits inside the gate
    ],
}



def _stretch_prolog(spec: dict) -> dict:
    """Rob (2026-12-18): the road was ~30 s and the voices ran together. Lengthen it by repeating the
    middle stretch of forest road (x 3-88, which meets itself at the seams), and space the triggers by
    each line's length plus a quiet gap, at the mist walking speed (48 px/s = 3 tiles/s)."""
    def grid(text):
        # Like build_maps.parse_grid: only the newline right after/before the quotes is dropped
        # (the props grid starts with empty rows).
        rows = text.split("\n")
        rows = rows[1:] if rows and rows[0] == "" else rows
        rows = rows[:-1] if rows and rows[-1] == "" else rows
        width = max(len(row) for row in rows)
        return [row.ljust(width) for row in rows]

    def stretch(rows):
        return ["".join([row[:89], row[3:89], row[3:89], row[89:]]) for row in rows]

    terrain = stretch(grid(spec["terrain"]))
    props = stretch(grid(spec["props"]))
    shift = 2 * (89 - 3)  # how far the gate and the palisade move east
    # Seconds each line lasts (its recording), in trigger order; content/prolog.json has the texts.
    order = [("prolog-1", 7.2), ("prolog-2", 3.9), ("follower-1", 2.8), ("prolog-3", 3.5), ("prolog-4", 3.7),
             ("follower-2", 3.4), ("prolog-5", 4.5), ("prolog-6", 4.9), ("follower-3", 3.5), ("prolog-7", 4.5)]
    quiet = 4.0
    tiles_per_second = 3
    objects = [obj for obj in spec["objects"] if obj[0] != "trigger"]
    x = 6
    last = x
    for name, seconds in order:
        objects.append(("trigger", name, x, 2, 1, 12, {}))
        last = x
        x += round((seconds + quiet) * tiles_per_second)
    gate_x = 89 + shift
    if last > gate_x - 15:
        raise SystemExit(f"prolog: the last trigger (x {last}) is too close to the gate at {gate_x}")
    objects.append(("trigger", "gate", gate_x, 5, 2, 7, {"guardX": str(95 + shift), "guardY": "8"}))
    return {**spec, "terrain": "\n" + "\n".join(terrain) + "\n", "props": "\n" + "\n".join(props) + "\n", "objects": objects}


PROLOG = _stretch_prolog(PROLOG)

BAGNA = {
    "key": "bagna",
    "palette": "forest",  # cold undergrowth, grey earth: the marsh reuses the forest's ground for now
    # Area 2 "Bagna" (WORLD_PLAN §3.2): west entrance from the forest, kapliczka (stone figure), a channel with a
    # bridge, the stilt hamlet (two huts, north), the mere, and the drowned chapel on an island (south-east),
    # reached by a boardwalk where the Wodnik waits by his pots. Notice board (s) at 31,7 between the huts
    # (content/world.json noticeBoards).
    # 0         1         2         3         4
    # 012345678901234567890123456789012345678901234567
    "terrain": """
VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV
VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV
VVVVVVV..............ww.#####..######...VVVVVVVV
VVVVVVV..............ww.#___#..#____#...VVVVVVVV
VVVVVVV..............ww.#___#..#____#...VVVVVVVV
VV...................ww.##D##..##D###...VVVVVVVV
,,,,,,,,,,,,,........ww.,,,,,,,,,,,,,.........VV
,,,,,,,,,,,,,........ww.....,,................VV
VV.........,,........ww.....,,....wwww........VV
VV.........,,........ww.....,,....wwww........VV
VV.........,,........ww.....,,....wwww........VV
VV.........,,........ww.....,,....wwww........VV
VV.........,,........ww.....,,................VV
VV.........,,........ww.....,,................VV
VV.........,,,,,,,,,,//,,,,,,,,,,,,,,,,,,,,,,,,,
VV.........,,,,,,,,,,//,,,,,,,,,,,,,,,,,,,,,,,,,
VV.......wwww..........................,,.....VV
VV.......wwww..........................,,.....VV
VV.......wwww.....wwwwwwwwwww....wwwwww||wwwwwVV
VV.......wwww...wwwwwwwwwwwwwww..wwwwww||wwwwwVV
VV..............wwwwwwwwwwwwwww..wwwwww||wwwwwVV
VV..............wwwwwwwwwwwwwww..wwwSSS=DSSSSwVV
VVVVVVVVVV......wwwwwwwwwwwwwww..wwwS=======SwVV
VVVVVVVVVV......wwwwwwwwwwwwwww..wwwS=======SwVV
VVVVVVVVVV......wwwwwwwwwwwwwww..wwwS=======SwVV
VVVVVVVVVV......wwwwwwwwwwwwwww..wwwS=======SwVV
VVVVVVVVVV..VVVVwwwwwwwwwwwwwww..wwwS=======SwVV
VVVVVVVVVV..VVVVwwwwwwwwwwwwwww..wwwSSSSSSSSSwVV
VVVVVVVVVV..VVVV..wwwwwwwwww.....wwwwwwwwwwwwwVV
VVVVVVVVVV..VVVV.................wwwwwwwwwwwwwVV
VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV
VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV
""",
    "props": """



                         B j    t
                                   n


                               s

    "            x       "
       iQi         v      U
              "
                           v  "             U
     U    v                        x

                  "
                                 "   n    n
               U               U         n  "



        x
             U
                                      g   g

                                      g



                               U


""",
    "objects": [
        ("spawn", "spawn", 2, 6, 1, 1, {}),
        ("exit", "to-forest", 0, 6, 1, 2, {"target": "forest"}),
        # Area 3 gate: Area 2's gate challenge „Próba trzcin” (content/area2/gate.json), once the Wodnik is beaten.
        ("exit", "to-gosciniec", 47, 14, 1, 2, {"target": "gosciniec", "locked": "true", "unlockFlag": "a2-gate-passed",
                                                 "challenge": "gate:a2-gate", "challengeRequires": "a2-wodnik-defeated"}),
        ("shrine", "kapliczka", 8, 11, 1, 1, {}),  # in front of the stone figure (8,10)
        # Every marsh fight needs Jan (balance.test.ts, "Area 2"), so the enemies wake once he has joined.
        ("enemy", "zmije-polana", 15, 9, 1, 1, {"enemy": "zmija-bagienna", "afterFlag": "a2-jan-joined"}),
        ("enemy", "blotnik-kaluze", 14, 17, 1, 1, {"enemy": "blotnik", "afterFlag": "a2-jan-joined"}),
        ("enemy", "ogniki-zachod", 5, 18, 1, 1, {"enemy": "roj-ognikow", "afterFlag": "a2-jan-joined"}),
        ("enemy", "topielica-brzeg", 30, 16, 1, 1, {"enemy": "topielica", "afterFlag": "a2-jan-joined"}),
        ("enemy", "stary-utopiec-sadzawka", 33, 12, 1, 1, {"enemy": "stary-utopiec", "afterFlag": "a2-jan-joined"}),
        ("enemy", "boss-wodnik", 40, 17, 1, 1, {"enemy": "boss-wodnik", "afterFlag": "a2-jan-joined"}),
        # Speaking creatures: 4 slots for 6 Area 2 creatures (content/area2/creatures.json), drawn per run.
        ("creature", "kanal", 19, 4, 1, 1, {}),          # by the channel, south of the hamlet path
        ("creature", "laka", 26, 8, 1, 1, {}),           # the meadow between the channel and the hamlet
        ("creature", "sadzawka", 42, 10, 1, 1, {}),      # east of the mere
        ("creature", "trzciny", 13, 21, 1, 1, {}),       # the south-west reeds
        # The hamlet's people (content/area2/npcs.json).
        ("npc", "benedykt", 27, 6, 1, 1, {"npc": "benedykt"}),  # the yard, where the path from the road arrives
        ("npc", "tadek", 30, 9, 1, 1, {"npc": "tadek"}),        # on the grass by the hamlet path
        ("npc", "lucja", 34, 6, 1, 1, {"npc": "lucja"}),        # by the door of hut 2
        ("npc", "teodor", 36, 6, 1, 1, {"npc": "teodor"}),      # the yard's east end, by the watch fire
        ("npc", "ignacy", 38, 16, 1, 1, {"npc": "ignacy"}),     # where the chapel boardwalk starts
        # Relic gauntlet „Gliniany garnek” (content/area2/relic.json): peat pits, the lake shore, the drowned chapel's steps.
        ("relic", "garnek-1", 9, 13, 1, 1, {"stage": "1"}),      # the peat pits west of the kapliczka path
        ("relic", "garnek-2", 31, 22, 1, 1, {"stage": "2"}),     # the lake shore by the chapel's moat
        ("relic", "garnek-3", 40, 23, 1, 1, {"stage": "3"}),     # inside the chapel door (past the Wodnik)
        # Whisper-locked chests (content/area2/chests.json).
        ("chest", "skrzynia-polnoc", 8, 3, 1, 1, {}),            # north-west corner
        ("chest", "skrzynia-laka", 45, 8, 1, 1, {}),             # the east meadow
        ("chest", "skrzynia-poludnie", 11, 28, 1, 1, {}),        # the dead-end path south
    ],
}


# Pamięć I (WORLD_PLAN §3.3): the village twenty-five years ago, lived as a small child. Same ground as VILLAGE;
# only the memory's people (content/area2-pamiec1/npcs.json, spots from docs/plans/polish-brief-pamiec1.md).
# No exits, kapliczka, creatures or chests: the memory ends when its last quest sets pm1-done.
PAMIEC1 = {
    **VILLAGE,
    "key": "pamiec1",
    "objects": [
        ("spawn", "spawn", 19, 15, 1, 1, {}),                                    # by the well
        ("npc", "pm1-dzieci", 18, 8, 1, 1, {"npc": "pm1-dzieci"}),               # market square: hide-and-seek
        ("npc", "pm1-wojtek", 10, 8, 1, 1, {"npc": "pm1-wojtek"}),               # the sołtys's house: the elders
        ("npc", "pm1-karczma", 28, 9, 1, 1, {"npc": "pm1-karczma"}),             # the inn
        ("npc", "pm1-milczacy", 7, 17, 1, 1, {"npc": "pm1-milczacy"}),           # the forge yard, carving
        ("npc", "pm1-kobieta", 14, 21, 1, 1, {"npc": "pm1-kobieta"}),            # the herb hut
        ("npc", "pm1-akuszerka", 27, 21, 1, 1, {"npc": "pm1-akuszerka"}),        # the stone church
    ],
}


# Powrót (WORLD_PLAN §3.4 interlude; brief docs/plans/polish-brief-powrot.md): the Area 1 village again, swallowed by the
# mist. Same ground as VILLAGE; the road from the port comes in at the east gate. No chests or relic (they would clash
# with Area 4's), no gate. The pw- villagers (content/area4-powrot/npcs.json) arrive with Round 2, at the brief's tiles.
def _with_props(props, cells):
    """A copy of a props block with single cells changed: {(x, y): char}."""
    rows = props.split("\n")
    for (x, y), ch in cells.items():
        row = rows[y + 1].ljust(x + 1)
        rows[y + 1] = row[:x] + ch + row[x + 1:]
    return "\n".join(rows)


POWROT = {
    **VILLAGE,
    "key": "powrot",
    # The church door is shut (a solid prop on the door, painted as a closed door; the key step reaches it from 26,18).
    # The little horse on the herbwoman's shelf is tied to a non-solid prop tile on her floor (15,22) that pw-q4's
    # scenery clears when it's taken (a tile on the wall itself would take the wall's collision with it).
    # The cradle (16,22) is solid: a solid prop under the painted one.
    "props": _with_props(VILLAGE["props"], {(26, 19): "%", (15, 22): "X", (16, 22): "n"}),
    "objects": [
        ("spawn", "spawn", 37, 15, 1, 1, {}),                          # just inside the east gate
        ("exit", "to-port", 39, 15, 1, 2, {"target": "port"}),         # back up the road to Mewin
        ("exit", "to-gory", 2, 15, 1, 2, {"target": "gory", "locked": "true", "unlockFlag": "pw-act-done"}),  # the road west, to the mountains (Area 5): shut until the act ends, then "not built yet"
        ("npc", "pw-dobrawa", 4, 24, 1, 1, {"npc": "pw-dobrawa"}),
        # upiory in the mist: in the back lanes and corners, at least 6 tiles from every quest spot, echo, NPC and
        # the main road (they wander 2.5 tiles), so no scene has to be fought through
        ("enemy", "upior-lane-north", 8, 4, 1, 1, {"enemy": "upior-mgly"}),     # the lane behind the sołtys's house
        ("enemy", "upior-west", 4, 7, 1, 1, {"enemy": "upior-mgly"}),           # the west strip, by the trees
        ("enemy", "upior-palisade", 36, 7, 1, 1, {"enemy": "upior-mgly"}),      # inside the east palisade
        ("enemy", "upior-south-east", 32, 24, 1, 1, {"enemy": "upior-mgly"}),   # the south-east corner  # part 2: at her husband's grave (the scraped cross, 3,24), humming
        ("shrine", "kapliczka", 3, 14, 1, 1, {}),                      # the wayside cross: rest, no campfire memory
        ("arrival", "chata", 15, 21, 1, 1, {}),                        # waking from Pamięć II in the herbwoman's hut
        # Round 2 (PR #21): the villagers, mute, where Area 1 had them; Wojciech and Wit outside their locked doors.
        ("npc", "pw-straznik", 34, 14, 1, 1, {"npc": "pw-straznik"}),
        ("npc", "pw-soltys", 10, 11, 1, 1, {"npc": "pw-soltys"}),
        ("npc", "pw-karczmarz", 28, 9, 1, 1, {"npc": "pw-karczmarz"}),
        ("npc", "pw-kowal", 7, 17, 1, 1, {"npc": "pw-kowal"}),
        ("npc", "pw-kupiec", 18, 8, 1, 1, {"npc": "pw-kupiec"}),
        ("npc", "pw-bakalarz", 28, 18, 1, 1, {"npc": "pw-bakalarz"}),
        ("npc", "pw-skarbnik", 23, 17, 1, 1, {"npc": "pw-skarbnik"}),
        ("npc", "pw-echo", 4, 21, 1, 1, {"npc": "pw-echo"}),           # the neighbour's echo, only during pw-q2's key step
        # Speaking creatures: 2 slots for Powrót's 3 (bezimienny, licho, nocnica), drawn per run.
        ("creature", "mgla-pole", 33, 18, 1, 1, {}),                   # by the field gate
        ("creature", "mgla-podworze", 22, 24, 1, 1, {}),               # the south yard
    ],
}


# Area 3 „Gościniec i Miasteczko” (WORLD_PLAN §3.2; brief docs/plans/polish-brief-area3.md). Generated by a small script
# (fields, roads, walls), then kept as plain ASCII like the others.
# gosciniec: the high road east of the marshes. Rye and stubble fields in fences, the trade route crossing at the
# rozstaje (roadside cross = kapliczka at 28,12; the gallows tree at 34,17), the clearing at the south end where the
# Wilkołak z rozstajów will wait. Enemies come with the Area 3 enemy roster.
GOSCINIEC = {
    "key": "gosciniec",
    "palette": "village",
    # 0         1         2         3         4
    # 012345678901234567890123456789012345678901234567
    "terrain": """
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
TTTTTT........................,,..............TT
TTTTTT........................,,..............TT
TT...............ffffffffff...,,...ffffffffff.TT
TT..fffffffffff..f::::::::f...,,...f::::::::f.TT
TT..f:::::::::f..f::::::::f...,,...f::::::::f.TT
TT..f:::::::::f..f::::::::f...,,...f::::::::f.TT
TT..f:::::::::f..f::::::::f...,,...f::::::::f.TT
TT..f:::::::::f..f::::::::f...,,...f::::::::f.TT
TT..f:::::::::f..f::::::::f...,,...f::::::::f.TT
TT..fffff,fffff..ffff,fffff...,,...ffff,fffff.TT
TT.........................,,,,,,,,...........TT
TT.........................,,,,,,,,...........TT
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
TT.........................,,,,,,,,...........TT
TT.........................,,,,,,,,...........TT
TT..fffff,ffffff..............,,...ffff,fffff.TT
TT..f::::::::::f..............,,...f::::::::f.TT
TT..f::::::::::f..............,,...f::::::::f.TT
TT..f::::::::::f..............,,...f::::::::f.TT
TT..f::::::::::f..............,,...f::::::::f.TT
TT..f::::::::::f..............,,...f::::::::f.TT
TT..f::::::::::f..............,,...ffffffffff.TT
TT..ffffffffffff..........................TTTTTT
TT........................................TTTTTT
TT........................................TTTTTT
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
""",
    "props": """












  y                         K    o           y
        *         "                  *      v


            v           "               "
                           o      x


                        Y
                Y

                    uu


                             @
                               x @


""",
    "objects": [
        ("spawn", "spawn", 3, 14, 1, 1, {}),
        ("exit", "to-bagna", 0, 14, 1, 2, {"target": "bagna"}),
        ("exit", "to-miasteczko", 47, 14, 1, 2, {"target": "miasteczko"}),
        ("shrine", "kapliczka", 28, 13, 1, 1, {}),       # in front of the roadside cross (28,12)
        # Speaking creatures: 2 slots for the road's 3 (wieszczy, morowa-dziewica, bies), drawn per run.
        ("creature", "pola-zachod", 16, 13, 1, 1, {}),     # by the west fields
        ("creature", "rozstaje", 37, 13, 1, 1, {}),        # just east of the crossroads
        ("chest", "skrzynia-las", 6, 2, 1, 1, {}),          # the north-west forest edge
        ("chest", "skrzynia-polana", 40, 27, 1, 1, {}),     # south-east, below the last field
        ("chest", "skrzynia-miedza", 3, 26, 1, 1, {}),      # the south-west balk
        # Enemies (content/enemies.json, Area 3), off the road itself so the way to town stays open.
        ("enemy", "zboj-las", 9, 3, 1, 1, {"enemy": "zboj"}),              # by the north-west chest
        ("enemy", "zboj-wschod", 41, 2, 1, 1, {"enemy": "zboj"}),          # the north-east forest edge
        ("enemy", "kruki-pole", 21, 7, 1, 1, {"enemy": "kruki"}),          # in the north field
        ("enemy", "kruki-poludnie", 40, 21, 1, 1, {"enemy": "kruki"}),     # in the south-east field
        ("enemy", "psy-szubienica", 36, 20, 1, 1, {"enemy": "czarny-pies"}),  # below the gallows tree
        ("enemy", "wilki-polana", 20, 26, 1, 1, {"enemy": "wilk-wilkolaka"}),  # the south clearing, west of the lair
        ("enemy", "boss-wilkolak", 30, 26, 1, 1, {"enemy": "boss-wilkolak"}),  # his lair among the boulders
    ],
}

# miasteczko: the walled market town (named Kruczyn in content). West gate from the gościniec, east gate on to the coast
# (Area 4; locked until the gate „Próba targu” is passed). The rynek with stalls, the well and the notice board (17,11);
# the ratusz (court, the loch below: door 21,8), the parish church with the silent sygnaturka (door 34,10), the cech
# (guild house, door 8,9), the karczma (door 8,20), houses (door 34,21), the baker's (door 19,24). A cross at the
# church corner is the town's kapliczka (29,12).
MIASTECZKO = {
    "key": "miasteczko",
    "palette": "village",
    # 0         1         2         3         4
    # 01234567890123456789012345678901234567890123
    "terrain": """
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
..SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS..
..S...............SSSSSSSS.....SSSSSSSS..S..
..S.#########.....S======S.....S======S..S..
..S.#_______#.....S======S.....S======S..S..
..S.#_______#.....S======S.....S======S..S..
..S.#_______#.....S======S.....S======S..S..
..S.#_______#.....SSSDSSSS.....S======S..S..
..S.####D####........,,........S======S..S..
..S.....,......==============..SSSDSSSS..S..
..S.....,......==============.....,......S..
..S.....,......==============.....,......S..
..S.....,......==============.....,......S..
..S.....,......==============.....,......S..
,,,,,,,,,,,,,,,==============,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,==============,,,,,,,,,,,,,,,
..S.....,......==============.....,......S..
..S.....,......==============.....,......S..
..S.....,......==============.....,......S..
..S.####D####..==============.....,......S..
..S.#_______#..==============..###D####..S..
..S.#_______#......,...........#______#..S..
..S.#_______#......,...........#______#..S..
..S.#_______#...###D####.......#______#..S..
..S.#_______#...#______#.......#______#..S..
..S.#########...#______#.......########..S..
..S.............#______#.................S..
..S.............########.................S..
..SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS..
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
""",
    "props": """




               Y   b    b  g G  i K  i L
     j   bbb        th Z         i  i
      th   J  ccp          G G
          b   pcc  j    O       hh  hh
     $                      *   hh  hh

               O            u
           "     s      utOO
     Y       OO      W       K          O
                tuj    O               v




            L        tjJ            OOu
                tuu      tnn
                                        O
      hh   b   u            O
      {-} t                     B    B
       hh h   O             Y
           O                    b  ht   "
     L    OO     O   uu         L    n  v

   "             nj  tL u   OO      L   v
        LLO                          u



""",
    "objects": [
        ("spawn", "spawn", 4, 15, 1, 1, {}),
        ("exit", "to-gosciniec", 0, 15, 1, 2, {"target": "gosciniec"}),
        # Area 3 gate „Próba targu” (content/area3/gate.json), once the Wilkołak is beaten.
        ("exit", "to-wybrzeze", 43, 15, 1, 2, {"target": "wybrzeze", "locked": "true", "unlockFlag": "a3-gate-passed",
                                               "challenge": "gate:a3-gate", "challengeRequires": "a3-wilkolak-defeated"}),
        # Area 3 people (round 6, content/area3/npcs.json _notes).
        ("npc", "a3-herold", 19, 14, 1, 1, {"npc": "a3-herold"}),             # the crier on the square
        ("npc", "a3-kramarka", 16, 20, 1, 1, {"npc": "a3-kramarka"}),         # south-west stall (the cure)
        ("npc", "a3-kupiec", 25, 10, 1, 1, {"npc": "a3-kupiec"}),             # behind the north-east stall (shop)
        ("npc", "a3-skarbnik", 23, 6, 1, 1, {"npc": "a3-skarbnik"}),          # below the town strongbox (bank)
        ("npc", "a3-mistrz-cechu", 7, 7, 1, 1, {"npc": "a3-mistrz-cechu"}),   # guild hall, by the table
        ("npc", "a3-pisarz", 9, 22, 1, 1, {"npc": "a3-pisarz"}),              # inn, east of the long table
        ("npc", "a3-karczmarz", 10, 24, 1, 1, {"npc": "a3-karczmarz"}),       # inn, by the barrel
        ("npc", "a3-proboszcz", 32, 9, 1, 1, {"npc": "a3-proboszcz"}),        # church, inside the door
        ("npc", "a3-kasia", 20, 12, 1, 1, {"npc": "a3-kasia"}),               # by the well (visibleWhen a3-q3); later the inn (positions)
        ("npc", "a3-straznik", 22, 20, 1, 1, {"npc": "a3-straznik"}),         # south edge of the square
        ("npc", "a3-sedzia", 20, 4, 1, 1, {"npc": "a3-sedzia"}),              # the judge, town hall (during a3-q12)
        ("npc", "a3-hanka-sad", 21, 6, 1, 1, {"npc": "a3-hanka-sad"}),        # the accused, opposite (during a3-q12)
        ("shrine", "kapliczka", 29, 13, 1, 1, {}),        # in front of the cross (29,12)
        # Speaking creatures: 1 slot for the town's 2 (skrzat, uboze). Boruta (a haggle) has his own fixed spot.
        ("creature", "zaulek", 39, 22, 1, 1, {}),           # the alley behind the houses
        ("creature", "boruta", 26, 26, 1, 1, {"fixed": "boruta"}),
        ("trigger", "z-lochu", 21, 9, 1, 1, {}),  # out of the jail (loch): in front of the town hall door  # a quiet corner behind the baker's, by the south wall
        # Relic „Sygnaturka”: the beggar on the church steps, the sweeper in the nave, the sexton at the tower stairs.
        ("relic", "sygnaturka-1", 34, 11, 1, 1, {"stage": "1"}),   # the church steps, below the door (34,10)
        ("relic", "sygnaturka-2", 34, 7, 1, 1, {"stage": "2"}),    # the nave
        ("relic", "sygnaturka-3", 35, 5, 1, 1, {"stage": "3"}),    # the altar end, between the candles: the tower stairs
        ("chest", "skrzynia-mur", 3, 3, 1, 1, {}),          # inside the north-west corner of the wall
        ("chest", "skrzynia-podworze", 40, 28, 1, 1, {}),   # south-east yard
        ("chest", "skrzynia-piekarz", 14, 27, 1, 1, {}),    # behind the baker's
    ],
}


LOCH = {
    "key": "loch",
    "palette": "village",
    # The jail under the town hall (Area 3). Cells along the south, behind iron bars (prop %); the middle bar
    # of each cell front is its door (a quest's `scenery` with goneAfter opens it).
    # 0         1         2         3
    # 01234567890123456789012345678901
    "terrain": """
SSSSSSSSSSSSSSS==SSSSSSSSSSSSSSS
S==========SSSS==SSSS==========S
S==========SSSS==SSSS==========S
S==========SSSS==SSSS==========S
S==========SSSS==SSSS==========S
S==========SSSS==SSSS==========S
SSSSSSDSSSSSSSS==SSSSSSSSDSSSSSS
S==============================S
S==============================S
SS=====SS=====SS=====SS=====SSSS
SS=====SS=====SS=====SS=====SSSS
SS=====SS=====SS=====SS=====SSSS
SS=====SS=====SS=====SS=====SSSS
SS=====SS=====SS=====SS=====SSSS
SS=====SS=====SS=====SS=====SSSS
SS=====SS=====SS=====SS=====SSSS
SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS
""",
    "props": """


  Z $ $  b            i       R
                        hth
  R  u   jJ           O       L


 i                            i
            O
  %%%%%  %%%%%  %%%%%  %%%%%
      X  X               X




  B          B  u   B  B   B

""",
    # The cell doors (the middle bar of each cell front), opened by quests: cell 1 (4,9), the player's cell 2 (11,9),
    # cell 3 (18,9), cell 4 (25,9).
    "opensLater": [(4, 9), (11, 9), (18, 9), (25, 9)],
    "objects": [
        ("spawn", "cela", 11, 12, 1, 1, {}),
        # Round 7 people (content/area3/npcs.json): shown until she joins / until the escape (visibleWhen).
        ("npc", "a3-sroka", 6, 12, 1, 1, {"npc": "a3-sroka"}),         # cell 1, by the wall (her steps play at 9,12)
        ("npc", "a3-klucznik", 24, 4, 1, 1, {"npc": "a3-klucznik"}),   # the jailer, guard room
        ("npc", "a3-hanka", 18, 12, 1, 1, {"npc": "a3-hanka"}),        # cell 3 (her step plays at 13,12)               # the player's cell (cell 2); the arrest puts him here
        # The guard wakes in the riot (choice 3, a3-escape-riot): two in the corridor between the cells and the stairs.
        ("enemy", "straz-korytarz", 13, 8, 1, 1, {"enemy": "straz-miejska", "afterFlag": "a3-escape-riot"}),
        ("enemy", "straz-schody", 15, 4, 1, 1, {"enemy": "straz-miejska", "afterFlag": "a3-escape-riot"}),
        ("exit", "to-miasteczko", 15, 0, 2, 1, {"target": "miasteczko", "entry": "z-lochu", "locked": "true", "unlockFlag": "a3-escaped"}),
    ],
}


# wybrzeze: Area 4's shore. The road along the dunes runs from Kruczyn's east gate (west edge) to Mewin (east edge).
# North of it the fishing village: hut 1 (door 16,7), Gertruda's smokehouse (door 25,7), hut 2 (door 33,7), a fenced
# drying yard (gate 17,10); south of it hut 3, the kłobuk's house (door 28,11). The beach below, a pier (22, 22–26),
# and the lighthouse on its spit (door 40,24; inside 38–42, 25–28). A wayside cross is the kapliczka (24,10).
WYBRZEZE = {
    "key": "wybrzeze",
    "palette": "coast",
    # 0         1         2         3         4
    # 012345678901234567890123456789012345678901234567
    "terrain": """
PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP
PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP
PPPPPPPPPP............#######...........PPPPPPPP
PPPPPPPPPP....######..#_____#..######...PPPPPPPP
PPPPPPPPPP....#____#..#_____#..#____#...PPPPPPPP
PPPPPPPPPP....#____#..#_____#..#____#...........
PPPP..........#____#..#_____#..#____#...........
..............##D###..###D###..##D###...........
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
.........,,..ffff,ffff..............,,..........
.........,,..f,,,,,,,f....##D###....,,..........
PPPPPP...,,..f,,,,,,,f....#____#....,,..........
PPPPPP...,,..f,,,,,,,f....#____#....,,..........
PPPPPP...,,..fffffffff....#____#....,,..........
PPPPPP...,,...............######....,,..........
PPPPPP,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
PPPPPP,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,___,__,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
~~~~~~~~~~~~~~~~~~~~~~|~~~~~~~~~~~~~~~~,,,~~~~~~
~~~~~~~~~~~~~~~~~~~~~~|~~~~~~~~~~~~~~~~,,,~~~~~~
~~~~~~~~~~~~~~~~~~~~~~|~~~~~~~~~~~~~~SSSDSSS~~~~
~~~~~~~~~~~~~~~~~~~~~~|~~~~~~~~~~~~~~S=====S~~~~
~~~~~~~~~~~~~~~~~~~~~~|~~~~~~~~~~~~~~S=====S~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~S=====S~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~S=====S~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~SSSSSSS~~~~
""",
    "props": """
                                                
                                                
                                                
           y           LL  n                    
               B  b             B ht            
            y                         y         
               O       O   j       u   "    y   
      "     O       u        O                  
                                                
                    "                           
                        K                       
        v     O     u                           
            "              t  B          "   y  
       y      u    OO  "          y             
                         v j  n  "          "   
                  "                           v 
                                                
        @                         x           o 
                 x         o                    
              o                              @  
       x  O o        O u       @                
                                            o   
                                                
                                                
                                                
                                      i   i     
                                                
                                                
                                      O   Z     
                                                
""",
    "objects": [
        ("spawn", "spawn", 2, 9, 1, 1, {}),
        ("exit", "to-miasteczko", 0, 8, 1, 2, {"target": "miasteczko"}),
        ("exit", "to-port", 47, 8, 1, 2, {"target": "port"}),
        ("shrine", "kapliczka", 24, 11, 1, 1, {}),        # in front of the wayside cross (24,10)
        # Speaking creatures: 2 slots for the shore's 3 (klobuk, syrena, boginka), drawn per run.
        ("creature", "wies", 32, 11, 1, 1, {}),           # by hut 3, the kłobuk's house
        ("creature", "plaza", 16, 19, 1, 1, {}),          # on the beach, west of the pier
        # Whisper-locked chests (content/area4/chests.json).
        ("chest", "skrzynia-wydmy", 44, 13, 1, 1, {}),    # the dunes east of the fishing village
        ("chest", "skrzynia-wrak", 8, 21, 1, 1, {}),      # the wreck at the beach's west end (planks, a broken mast)
        # The relic gauntlet „Bursztynowe serce” (content/area4/relic.json).
        ("relic", "serce-1", 14, 20, 1, 1, {"stage": "1"}),   # Marta on the beach
        ("relic", "serce-2", 13, 9, 1, 1, {"stage": "2"}),    # the keeper's widow, on the road by hut 1
        ("relic", "serce-3", 39, 22, 1, 1, {"stage": "3"}),   # the keeper's ghost, beside the path to the lighthouse door
        # Area 4 NPCs (content/area4/npcs.json), at the tiles in their _notes.
        ("npc", "a4-gertruda", 25, 5, 1, 1, {"npc": "a4-gertruda"}),
        ("npc", "a4-rybak", 24, 21, 1, 1, {"npc": "a4-rybak"}),
        ("npc", "a4-rybaczka", 11, 7, 1, 1, {"npc": "a4-rybaczka"}),
        ("npc", "a4-bartek", 30, 18, 1, 1, {"npc": "a4-bartek"}),
        ("npc", "a4-zona-bartka", 30, 9, 1, 1, {"npc": "a4-zona-bartka"}),
        # Enemies (content/enemies.json, Area 4), off the road. Smętek is a4-q8's step fight, not a map enemy.
        ("enemy", "przemytnicy-wydmy", 42, 5, 1, 1, {"enemy": "przemytnik", "afterFlag": "a4-signal-seen"}),  # NE dunes
        ("enemy", "upior-plaza", 36, 20, 1, 1, {"enemy": "morski-upior"}),          # the beach east of the pier
        ("enemy", "topielica-wrak", 3, 20, 1, 1, {"enemy": "topielica-morska"}),    # the surf by the wreck
        ("enemy", "stolem-wydmy", 44, 15, 1, 1, {"enemy": "stolem"}),               # the far dunes, below the dune chest
    ],
}

# port: Mewin, the walled Hanseatic port. West gate (0, 11–12) from the shore. North row: the kantor (counting house,
# door 7,8), the customs house (door 18,7), the harbour master (door 27,7), the tavern by the quay (door 39,8). South
# row: warehouse 1 (door 7,13), warehouse 2 (door 17,14), houses (door 39,13). The square in the middle with the well
# (27,13) and the notice board (25,11); the quay (rows 22–23) and three piers into the harbour (x 8–9, 20–21, 33–34).
PORT = {
    "key": "port",
    "palette": "village",
    # 0         1         2         3         4
    # 012345678901234567890123456789012345678901234567
    "terrain": """
BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB
B==============================================B
B==BBBBBBBBBB==BBBBBBB==BBBBBBBB==BBBBBBBBBBB==B
B==B________B==B_____B==B______B==B_________B==B
B==B________B==B_____B==B______B==B_________B==B
B==B________B==B_____B==B______B==B_________B==B
B==B________B==B_____B==B______B==B_________B==B
B==B________B==BBBDBBB==BBBDBBBB==B_________B==B
B==BBBBDBBBBB=====================BBBBBDBBBBB==B
B==============================================B
B==============================================B
===============================================B
===============================================B
B==BBBBDBBBB======================BBBBBDBBBBB==B
B==B_______B==BBBDBBB=============B_________B==B
B==B_______B==B_____B=============B_________B==B
B==B_______B==B_____B=============B_________B==B
B==B_______B==B_____B=============B_________B==B
B==B_______B==B_____B=============B_________B==B
B==BBBBBBBBB==BBBBBBB=============BBBBBBBBBBB==B
B==============================================B
B==============================================B
B_______________________________________________
B_______________________________________________
~~~~~~~~||~~~~~~~~~~||~~~~~~~~~~~||~~~~~~~~~~~~~
~~~~~~~~||~~~~~~~~~~||~~~~~~~~~~~||~~~~~~~~~~~~~
~~~~~~~~||~~~~~~~~~~||~~~~~~~~~~~||~~~~~~~~~~~~~
~~~~~~~~||~~~~~~~~~~||~~~~~~~~~~~||~~~~~~~~~~~~~
~~~~~~~~||~~~~~~~~~~||~~~~~~~~~~~||~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
""",
    "props": """
                                                
                                                
                                                
    Zb     b    b   Z    b   ht    OO      b    
                                                
         {-}                          {-}       
                O   u    j               ht     
    $      $                       B            
                                                
                                                
                                                
                         s    K
                                                
                           W                    
    OO    u                        B       b    
               O   u                            
      $                                         
          O      u                              
    uu    O    j   J                t      Z    
                                                
                                                
  OO                                        O   
            uuO           O$  R         u       
                                                
                                                
                                                
                                                
                                                
                                                
                                                
""",
    "objects": [
        ("spawn", "spawn", 2, 11, 1, 1, {}),
        ("exit", "to-wybrzeze", 0, 11, 1, 2, {"target": "wybrzeze"}),
        ("shrine", "kapliczka", 30, 12, 1, 1, {}),        # in front of the cross in the square (30,11)
        # Speaking creatures: 1 slot for the port's 2 (purtk, zmora), drawn per run.
        ("creature", "nabrzeze", 31, 21, 1, 1, {}),       # on the quay
        # Area 4 gate „Próba fal” (content/area4/gate.json): the harbour master lets you out by the quay's land gate,
        # onto the road south (Powrót). Once Smętek is beaten.
        ("exit", "to-powrot", 47, 22, 1, 2, {"target": "powrot", "locked": "true", "unlockFlag": "a4-gate-passed",
                                             "challenge": "gate:a4-gate", "challengeRequires": "a4-smetek-defeated"}),
        # Whisper-locked chest: warehouse 2, with the jars.
        ("chest", "skrzynia-spichrz", 19, 16, 1, 1, {}),
        # Area 4 NPCs (content/area4/npcs.json), at the tiles in their _notes.
        ("npc", "a4-herold", 26, 15, 1, 1, {"npc": "a4-herold"}),
        ("npc", "a4-pisarz", 6, 5, 1, 1, {"npc": "a4-pisarz"}),
        ("npc", "a4-sluzaca", 5, 6, 1, 1, {"npc": "a4-sluzaca"}),
        ("npc", "a4-starszy-kantoru", 8, 4, 1, 1, {"npc": "a4-starszy-kantoru"}),
        ("npc", "a4-kupiec-lubecki", 9, 6, 1, 1, {"npc": "a4-kupiec-lubecki"}),
        ("npc", "a4-celnik", 18, 5, 1, 1, {"npc": "a4-celnik"}),
        ("npc", "a4-kapitan-portu", 27, 5, 1, 1, {"npc": "a4-kapitan-portu"}),
        ("npc", "a4-karczmarz", 37, 4, 1, 1, {"npc": "a4-karczmarz"}),
        ("npc", "a4-szczupak", 41, 4, 1, 1, {"npc": "a4-szczupak"}),
        ("npc", "a4-rudy", 42, 4, 1, 1, {"npc": "a4-rudy"}),
        ("npc", "a4-wendt", 35, 23, 1, 1, {"npc": "a4-wendt"}),
        ("npc", "a4-kupiec-portowy", 12, 23, 1, 1, {"npc": "a4-kupiec-portowy"}),
        ("npc", "a4-bursztyniarz", 24, 21, 1, 1, {"npc": "a4-bursztyniarz"}),
        ("npc", "a4-skarbnik", 37, 16, 1, 1, {"npc": "a4-skarbnik"}),
    ],
}


# Pamięć II (brief docs/plans/polish-brief-powrot.md, Round 3): the same village on the night Dobrawa gives her child to
# the salt merchant, lived as her. Pamięć I's village after dark (build_village.py --night). She starts at home, the
# child asleep in the cradle; the merchant's wagon waits by the inn (two solid cells under the painted wagon, 33–34,13).
# No exits, chests, shrine or creatures. The pm2- people (content/area4-pamiec2/npcs.json) come with Round 3, at the
# brief's tiles.
PAMIEC2 = {
    **VILLAGE,
    "key": "pamiec2",
    "props": _with_props(VILLAGE["props"], {(33, 13): "u", (34, 13): "u", (16, 22): "n"}),  # wagon; the cradle
    "objects": [
        ("spawn", "spawn", 15, 21, 1, 1, {}),                          # in her hut, by the cradle
        ("npc", "pm2-sasiad", 21, 15, 1, 1, {"npc": "pm2-sasiad"}),                  # at the well
        ("npc", "pm2-hanka", 27, 21, 1, 1, {"npc": "pm2-hanka"}),                   # in the church
        ("npc", "pm2-kupiec", 33, 12, 1, 1, {"npc": "pm2-kupiec"}),                  # by his wagon (once pm2-q1 is done)
        ("npc", "pm2-wojtek", 10, 8, 1, 1, {"npc": "pm2-wojtek"}),                   # in the sołtys's house
        ("npc", "pm2-maz", 7, 17, 1, 1, {"npc": "pm2-maz"}),                      # by the forge fire; at the wagon (33,14) for the farewell
    ],
}


# gory: Area 5's valley (placeholder, 2026-12-27, until the painted map; the brief's Places table follows it).
# The road from Powrót comes in on the east edge (rows 14-15) and runs west past the village to the cave of the
# sleeping knights (stone, 2-8 x 11-18, mouth at 8,14-15). Village: the inn (door 29,12), the wooden church
# (door 37,12), a house (door 28,18), the gaździna's house (door 36,18), the kapliczka (cross 22,13), the notice
# board (33,13). The path north (x 20-21) passes the hala and the szałas (door 10,7) and climbs to the mine (przelecz).
GORY = {
    "key": "gory",
    "palette": "forest",
    "terrain": """
PPPPPPPPPPPPPPPPPPPP,,PPPPPPPPPPPPPPPPPPPPPPPPPP
PPPPPPPPPPPPPPPPPPPP,,PPPPPPPPPPPPPPPPPPPPPPPPPP
PP.PPPPPP...........,,..................PPPPPPPP
PP.PPPPPP...........,,..................PPPPPPPP
PP.PPPPP#####.......,,..................PPPPPPPP
PP.PPPPP#___#.......,,..................PPPPPPPP
PP.PPPPP#___#.......,,........................PP
PP......##D##.......,,........................PP
PP..................,,....#######.#######.....PP
PP..................,,....#_____#.#_____#.....PP
PP..................,,....#_____#.#_____#.....PP
PPSSSSSSS...........,,....#_____#.#_____#.....PP
PPS=====S...........,,....###D###.###D###.....PP
PPS=====S...........,,......,........,........PP
PPS======,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
PPS======,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
PPS=====S...................,.......,.........PP
PPS=====S...................,.......,.........PP
PPSSSSSSS.................##D##...##D##.......PP
PP........................#___#...#___#.......PP
PP........................#___#...#___#.......PP
PP........................#####...#####.......PP
PPPPPPPPPPP...................................PP
PPPPPPPPPPP...................................PP
PPPPPPPPPPP.............................PPPPPPPP
PPPPPPPPPPP.............................PPPPPPPP
PPPPPPPPPPP.............................PPPPPPPP
PPPPPPPPPPP.............................PPPPPPPP
PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP
PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP
""",
    "props": """
                                                
                                                
                                                
                 "            @                 
                        @                       
         u O  "                                 
                                   @            
                                                
                "                         y     
      "                        O     i          
             "             hth     h   h        
                                                
           y                                    
    B B               K          s              
                                                
                                                
    B B                                         
               @                                
                                                
                           B       B            
            @                        $      @   
                                                
                        y                       
                                                
                 @                              
                      @        y                
                                                
                                                
                                                
                                                
""",
    "objects": [
        ("spawn", "spawn", 44, 14, 1, 1, {}),
        ("exit", "to-powrot", 47, 14, 1, 2, {"target": "powrot"}),           # back east, to the swallowed village
        ("exit", "to-przelecz", 20, 0, 2, 1, {"target": "przelecz"}),        # up past the hala to the mine
        ("shrine", "kapliczka", 22, 14, 1, 1, {}),                           # below the wayside cross
        # Speaking creatures: 2 slots for gory's 3 (wila, bebok, planetnik; content/area5/creatures.json), drawn per run.
        ("creature", "hala", 14, 9, 1, 1, {}),                               # on the pasture
        ("creature", "zagroda", 31, 24, 1, 1, {}),                           # south of the village
    ],
}


# przelecz: the mine's mouth (stone, 3-12 x 3-9, mouth 7-8,9), the old forge (door 16,12), miners' huts (doors 6,21
# and 14,21), the switchbacks up (x 20-21 → row 19 → x 35-36 → row 11 → x 27-28) to the pass (22-33 x 2-4) and the
# road down to the castle on the north edge (27-28, 0; shut until the Area 5 gate). Placeholder, 2026-12-27.
PRZELECZ = {
    "key": "przelecz",
    "palette": "forest",
    "terrain": """
PPPPPPPPPPPPPPPPPPPPPPPPPPP,,PPPPPPPPPPPPPPPPPPP
PPPPPPPPPPPPPPPPPPPPPPPPPPP,,PPPPPPPPPPPPPPPPPPP
PP....................,,,,,,,,,,,,....PPPPPPPPPP
PP.SSSSSSSSSS.........,,,,,,,,,,,,....PPPPPPPPPP
PP.S========S.........,,,,,,,,,,,,....PPPPPPPPPP
PP.S========S..............,,.........PPPPPPPPPP
PP.S========S..............,,.........PPPPPPPPPP
PP.S========S..............,,.........PPPPPPPPPP
PP.S========S.######.......,,.........PPPPPPPPPP
PP.SSSS==SSSS.#____#.......,,.........PPPPPPPPPP
PP.....,,.....#____#.......,,.................PP
PP.....,,.....#____#.......,,,,,,,,,,.........PP
PPPPPP.,,.....##D###...............,,.........PP
PPPPPP.,,.......,..................,,.PPPPPPPPPP
PPPPPP.,,.......,..................,,.PPPPPPPPPP
PPPPPP.,,.......,..................,,.PPPPPPPPPP
PPPPPP.,,.......,..................,,.PPPPPPPPPP
PPPPPP.,,.......,..................,,.PPPPPPPPPP
PP.....,,.......,..................,,.PPPPPPPPPP
PP....,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,.........PP
PP..................,,........................PP
PP..##D###..##D###..,,........................PP
PP..#____#..#____#..,,..PPPPPPPPPPPPPPPPPPPPPPPP
PP..#____#..#____#..,,..PPPPPPPPPPPPPPPPPPPPPPPP
PP..######..######..,,..PPPPPPPPPPPPPPPPPPPPPPPP
PP..................,,..PPPPPPPPPPPPPPPPPPPPPPPP
PP..................,,..PPPPPPPPPPPPPPPPPPPPPPPP
PP..................,,..PPPPPPPPPPPPPPPPPPPPPPPP
PPPPPPPPPPPPPPPPPPPP,,PPPPPPPPPPPPPPPPPPPPPPPPPP
PPPPPPPPPPPPPPPPPPPP,,PPPPPPPPPPPPPPPPPPPPPPPPPP
""",
    "props": """
                                                
                                                
                                                
                                   @            
                        @                       
     u    O                                     
                               @                
      $                 @                       
                              @                 
               O                                
                A L                             
                                                
                                                
           y          @                         
                                 @              
            @      y                            
                          @                     
                                                
                                                
                                                
                       K               @        
                             y                  
     B       B                                  
                u                               
                                                
                                                
                                                
                                                
                                                
                                                
""",
    "objects": [
        ("spawn", "spawn", 20, 26, 1, 1, {}),
        ("exit", "to-gory", 20, 29, 2, 1, {"target": "gory"}),               # down to the valley
        ("exit", "to-zamek", 27, 0, 2, 1, {"target": "zamek", "locked": "true", "unlockFlag": "a5-gate-passed"}),  # the castle road (Area 6)
        ("shrine", "kapliczka", 23, 21, 1, 1, {}),                           # the cross at the first bend
        # Speaking creatures: 1 slot for przelecz's 2 (latawiec, dziwozona), drawn per run.
        ("creature", "piarg", 31, 15, 1, 1, {}),                             # on the scree between the legs
    ],
}
