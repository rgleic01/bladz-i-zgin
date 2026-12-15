"""ASCII layouts for the Area 1 maps. Edit here, then run build_maps.py.

TERRAIN legend (autotiled; see TERRAIN in build_maps.py)
  .  grass             ,  earth path / yard    :  tilled soil
  _  wooden floor      =  stone floor          w  water
  T  oak forest        P  pine forest          V  willow thicket
  #  log wall (hut)    H  palisade             S  stone wall
  D  door              f  fence                /  bridge (east-west)   |  bridge (north-south)

PROPS legend: one character per single-tile prop; the full list with tiles and
  collision is PROPS in build_maps.py. The ones used here:
  K wayside cross (kapliczka)   Q stone figure (forest kapliczka)   i candle
  W well   s signboard   A anvil   R/r weapon racks   L firewood   B bed
  b shelf   t round table   h chair   { - } long table   $ chest   Z strongbox
  O barrel   u sack   j/J jars   n pots   G grave   g broken grave   k skull totem
  X cobweb   c cabbage   p sprouts   " dry grass   v weeds   * red flowers
  o pebbles   x dead tree   y lone pine   Y lone oak   U lone willow
  m giant toadstool   @ boulder
  A space means nothing. Props are drawn on top of the terrain cell below them.

OBJECTS: (type, name, x, y, width, height, properties) in tiles.
  type is one of spawn / npc / enemy / exit / shrine / creature / chest / relic (the game rejects anything else).
  creature: a slot for a speaking creature (which one is drawn per run); chest: a whisper-locked chest;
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
        ("npc", "bakalarz", 26, 18, 1, 1, {"npc": "bakalarz"}),  # at the stone church's door: the parish school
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
