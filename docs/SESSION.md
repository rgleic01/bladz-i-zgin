# Session state (read first, keep current)

Sessions sometimes die mid-task. This file says what is in progress so the next one can carry on.
Update it after every step (and commit it with the work). Keep it short: replace finished detail, don't append a diary.

## Standing workflow: Polish content
- Polish content is written by a separate Opus 5.5 session that can now push to the repo (since 2026-12-19).
- Loop: Claude Code pushes a brief to `docs/plans/` → Rob tells the content session "next" → it writes the content into the
  repo, runs `npm run check`, pushes a branch `content/<round>` and opens a PR (summary + doubts) → Claude Code reviews
  (validate, Polish sanity, tests), merges to main, then voices (`npm run audio`), wires up, commits, pushes.
- The content session never pushes to main (main deploys). Delete merged `content/*` branches.

## Done 2026-12-21 (Rob's two small asks)
- Title screen restyled (Cinzel title, Cormorant subtitle/menu, pine silhouettes, embers, soft glow, vignette); the title
  song tries to start on page load (`sound.tryAutoplay`): menu at once if the browser allows, else „Naciśnij…” as before.
- Full screen: ⛶ in the header and F (`src/ui/fullscreen.ts`; the whole page, CSS body.is-fullscreen). Help row added.

## Current task (from 2026-12-24): the painted look (ROADMAP Phase 3, docs/ART_DIRECTION.md)
Rob: replace the whole look map by map; forest + marsh battle (merged 2026-12-24) are the quality floor. One branch and one
approval each; **don't merge before Rob's yes**. Priorities: visual appeal (compose: path, one thing to look at, light and
dark, depth), variety (no wallpaper, silhouettes differ, each map has its landmark), coherence (one hand, shared ramps,
cold + firelight; borders shared; battles look like the place), Poland (log cottages, thatch/shingle, żuraw wells,
wattle, kapliczki), alive but quiet, play first (no collision/layout/quest/save changes). Work: real screenshots side by
side with the forest, name the 3 weakest things, fix, at least twice; say honestly what's still weak.
Order: shared module → village (visual/village: map + village-edge backdrop; stop, show before/after + whole map) →
hero + 3 enemies character test → bagna → deep-forest backdrop → prolog → gosciniec → miasteczko → loch → wybrzeze →
port → pamiec1 → remaining characters. Areas 5–6 in this look from the start.
Tools: art builders need numpy/scipy/Pillow (no system Python has them: a venv, e.g. scratchpad `artvenv`);
`python scripts/art/build_<map>.py [--preview]`; rebuilds are pixel-identical (checked 2026-12-24).
- [x] Merged visual/forest-battle-test (526 tests pass).
- [x] Shared module: scripts/art/mapkit.py (map) + backdrop.py (battle); forest and marsh pixel-identical (pushed to main).
- [x] Village on branch visual/village (NOT merged; waiting for Rob). buildings.py (architecture), build_village.py,
      build_village_battle.py; PaintedLook: optional water/bridge, roofs that fade near the hero, front walls that thin
      while he's inside, chimney smoke, window glows (one goes dark), hens/cat; PaintedBackdrop: per-backdrop "air" in
      looks.json (marsh unchanged); `?battle=<enemy>&backdrop=village` dev route; atmosphere kinds `doorway`, `sky`.
      5 rounds of fixes on the map, 3 on the backdrop. Shots: scratchpad art/compare-*.png, final-whole*.png.
      Open for Rob: roofs fade (vs. open houses); still weak: interiors plain, east palisade reads as a beam, the
      backdrop has no strong light like the marsh's moon, characters are still DawnLike.
- [x] Rob (2026-12-24): keep the fading roofs; merged visual/village to main.
- [x] Character test (visual/characters, merged 2026-12-24; Rob: carry on by code): the hero (map walk 4×4, battle) and
      utopiec, wilk, upiór (map idle, battle idle/strike/hurt). Map: hand-drawn grids (characters.py); battle: sculpted
      (sculpt.py, battlers.py); build_characters.py; looks.json `characters`; src/world/paintedCharacters.ts. Collision
      bodies unchanged (origins moved instead). Painted battles only use battle figures; `?look=old` shows DawnLike.
      Still weak: map creatures plainer than the hero; utopiec on the map still a bit cute; wolf legs stiff; companions,
      NPCs, chests and other enemies are still DawnLike, so they now look smaller and cruder beside the hero.
- [x] Bagna (visual/bagna, merged 2026-12-24; Rob: "looks good"): build_bagna.py, looks.json maps.bagna.
  Weak still: peat pits are plain squares; ground is samey dark moss between landmarks; huts reuse village log/thatch.
- [x] Deep-forest battle backdrop (visual/forest-battle, merged 2026-12-24): build_forest_battle.py, battles.forest
  (forest map + wilk + boss-leszy). Also fixed the hero's battle sword arm (Rob: it seemed to come from his chest).
- [x] Painted Leszy (visual/leszy, merged 2026-12-24): battle 96×96 (`battleSize`), map 44×44 from the same sculpture.
  Weak: face a bit soft; dark on dark on the map (the boss glow carries it).
- [x] Prolog map (visual/prolog, merged 2026-12-24): build_prolog.py (pine heath on sand, ruts, roadside features,
  boundary post, wayside cross, open gate), looks.json maps.prolog, ramps sand + heather, prolog veil 0.7× when painted.
  Hero redrawn on Rob's notes: short red cape + hood, brown tunic with arms, belt, dark trousers, boots; FACELESS
  (only shadow in the hood) on map and in battle. Weak: trunks repeat, veil greys things, side-view hood is a dome.
- [x] Gościniec (visual/gosciniec, merged 2026-12-24): build_gosciniec.py (autumn high road, five
  fields: stubble/plough/cabbage/winter rye/buckwheat, rail + wattle fences, scarecrow, pillar shrine with candle light,
  gallows, robbed cart, wolf clearing, canopy bands on top/bottom edges) and build_gosciniec_battle.py (grey sky, crows,
  field strips, stooks, gallows, oak, the town down the road); looks.json maps + battles.gosciniec; test: zboj on
  gosciniec → gosciniec. Gallery: https://claude.ai/artifact/3UsrGpstLrxsuHL4S9roFQ
  Weak: fields are rectangles, verges blotchy up close, Area 3 enemies still DawnLike.
- [x] Miasteczko (visual/miasteczko, merged 2026-12-24): build_miasteczko.py (brick town wall,
  gate + corner towers clear of the passages, Voronoi cobbles, stalls (no awning at 25,11 where the kupiec stands),
  roofed well, plastered ratusz + clock tower, brick church + sygnaturka, churchyard, 3-gable burgher row);
  buildings.roof gained material "tile" (other maps rebuild identically). No town battles, so no backdrop.
  Screens: arrival opens a listening panel; scratchpad shots2.mjs/whole2.mjs press Escape.
  Gallery: https://claude.ai/artifact/KvztBViG8iNvbgYwDgLLUr. Weak: plain mud lanes, busy cobbles, plain church roof.
- [x] Loch (visual/loch, merged 2026-12-24): build_loch.py (walls painted into the ground,
  wet flags + drain, straw heaped round the beds, plank guard room, earth store room, daylit stair, torches);
  cell doors are items with `prop` [x, y]: PaintedLook hides them once the quest clears that Props tile.
  build_loch_battle.py: vaulted corridor in perspective, barred cells, torches on piers (battles.loch).
  Gallery: https://claude.ai/artifact/1b5EKRavPhqiU48TSawoFP. Weak: bars read as a fence from above,
  map lighting still evenly dim, the battle torches give little warm light.
- [x] Wybrzeze (visual/wybrzeze, merged 2026-12-24): build_wybrzeze.py (animated sea: rollers
  parallel to the beach, swash on wet sand, churning ring round the tower; dunes with marram, wrack line, wreck;
  thatched huts, tarred smokehouse, driftwood net/fish fence, pier, moored boats, gulls, squat beacon tower with fire).
  NOTE: PaintedLook anim sprites must have 4 frames (`& 3`): fewer and the missing frames show atlas frame 0.
  No fights on the coast yet, so no battle backdrop. Gallery: https://claude.ai/artifact/XBWBxZ6aQJecnSCFLX8hoF.
  Weak: boats still a bit grid-like, smokehouse fire glow shows on its roof, pine bands read as trunks + dark.
- [x] Port (visual/port, merged 2026-12-25): build_port.py (stepped Hanseatic brick gables on the
  kantor, granary and burghers' row; plastered customs house; brick harbour master's with a lit lookout; half-timbered
  tavern and granary; cobbled streets with gutters, flagged ring round the well; timber quay with bollards and ropes,
  three piers, harbour water, two cogs and skiffs moored, treadwheel crane). Brick pieces moved from
  build_miasteczko.py into town.py (miasteczko rebuilds identically). No fights yet (Smętek comes with Round 7).
  Gallery: https://claude.ai/artifact/VP4o3vPfnEJf6BxiboFPnR. Weak: cogs flat from above, cobbles still busy,
  blind lancets on the gables are plain grey strips.
- [x] Pamiec1 (visual/pamiec1, merged 2026-12-25)
  https://claude.ai/artifact/4CgntLbXNWgQbyHh364Dxm: build_village.py --memory writes the pamiec1
  pack (same ground; summer: green crowns, linden in blossom, rye, meadow flowers in patches, no puddles, less moss,
  dead trees alive, 3 of 5 graves not dug yet; all pixels lifted and warmed). Plain build_village.py is byte-identical.
  looks.json maps.pamiec1: warm low darkness, sunbeams, motes, bloom. Shots must wait out the title card + fade.
  Gallery: https://claude.ai/artifact/HuHUqvFCgDpG9AdGRgUvHc. Weak: still a little dusky for "summer afternoon",
  the forest edge stays dark, thatch roofs keep their weathered silver.
- [x] Characters (visual/characters, merged 2026-12-25): townsfolk. folk.py builds people from part
  grids (body man/stout/woman/robe/child, face, hair, beard, hat, aprons/bodice/tabard/cloak/fur, props) per recipe;
  build_characters.py writes characters/folk/<id>.png and rewrites the f-… lines of looks.json `characters`
  (npcs/companions lists). Code: looks.ts paintedNpc/paintedCompanion, paintedCharacters.ts placePerson/markerY,
  WorldScene NPCs, QuestDirector markers/moves/figures, BattleScene companions (2× battle sheets). 537 tests OK.
  Gallery: https://claude.ai/artifact/WgzauWE8GS93pX46LYFAtj. NOT done yet: speaking side creatures (creatures.json:
  boginka, syrena, kikimora…), 15 enemies still DawnLike, relic stage figures. Next: branch visual/creatures.
- [x] Creatures (visual/creatures, merged 2026-12-25): speaking creatures (folk.py CREATURES +
  RAW grids; round 2 after Rob: floating tattered ghosts, FACES skull/owl/void/crone/fangs, LOWERS float/hooves/
  talons, flowing hair, no spirit buckles), chest (c-chest), prolog guard; enemies in beasts.py (sculpts: wisp, raven,
  viper, mud, topielica, bandit, guard, Wodnik, werewolf) + recoloured black dog / old utopiec, crossroads wolf reuses
  wilk. Builder writes c-/e- entries. 537 tests OK. Gallery: https://claude.ai/artifact/4CgntLbXNWgQbyHh364Dxm.
  Weak: Boruta mostly a nobleman, wisp cute, raven charcoal, mud thing froggy.
- [x] Relic figures (merged 2026-12-25 on Rob's yes): folk.py RELIC (12 stage figures by
  stage id; "float" ones get `ghost: true` = alpha 0.8 in game), props spade/rope/broom/bowl. SideDirector shows the
  next stage's figure in its glow. Trial and haggle portraits now use painted figures (TrialData/HaggleData `figure`,
  DomPanelScene lookCanvas/paintedFigure), DawnLike portrait only as fallback.
  Gallery: https://claude.ai/artifact/A9WEt9yzPyWWDAzdhH9JPX
  Test trick: set flags via `await import("/src/state/store.ts")` in page.evaluate (localStorage edits get overwritten).
- [x] Hero side view (merged 2026-12-25 on Rob's yes): characters.py HERO_LEFT redrawn (brimmed
  hood over a recessed face shadow, narrower cape, no flared coat tail). Gallery: https://claude.ai/artifact/2dKfRxwhL8a1Ez7rNW8a73
  (The hero looked oversized only because of an old cached sprite: Rob cleared site data.)
- [x] Area 4 enemies (merged 2026-12-25 on Rob's yes): coast.py sculpts (sea wraith,
  smuggler = beasts.human kind "smuggler", sea topielica = drowned_woman recoloured, Stolem and Smętek at 96), built
  by build_characters (e- entries); map spots in layouts.py WYBRZEZE (smugglers after a4-signal-seen; Smętek is
  a4-q8's step fight); battle backdrop battle-coast (build_coast_battle.py; looks.json battles.coast, map wybrzeze).
  Gallery: https://claude.ai/artifact/TrpzokvHAjDx5BCYAYhswR. Weak: smugglers plain, Smętek's water shadow, faint beam.

## Earlier task: Area 4 content
Area 3 „Gościniec i Miasteczko” (B2−). Brief: `docs/plans/polish-brief-area3.md` (2026-12-19), 8 rounds, each a PR
from `content/area3-r<n>`. Decisions made in the brief (tell Rob): three maps (gosciniec, miasteczko, loch); riot frees
Hanka but raises prices, quiet escape → trial by testimony; new formats `crier` (detail + crowd bed, voice `crier`) and
`number` (type digits); haggling (content-defined price per reply); listen steps with `failFlags`.
Code to build, in order (each before the round that needs it):
- [x] R2: formats `crier` + `number` (validation, number box with unit, crowd bed `startCrowd` in sfx.ts, voice `crier` =
      Chirp3-HD-Rasalgethi, school drills „Herold na rynku” / „Liczby i ceny”).
- [x] R5: haggling (2026-12-22). src/side/haggle.ts (engine, validation: rounds branch via `next`, the next round's
      spoken `price` must equal the reply's `result`), content/area*/haggles.json loader, HaggleScene (price never shown
      before the reply), Boruta's duel = one of his `use: "duel"` haggles per run, at his fixed spot (miasteczko 26,26,
      object property fixed=boruta; appears only once haggles exist), quest step `haggle` (pay → item → step done).
      Brief's schema updated. Headless-checked with a throwaway haggle (duel won; buy: too poor, then paid).
      `buyback` haggles are wired (jail, below). Still to do: check cure prices vs the Area 3 economy when R5 arrives.
- [x] Gate `number` items (2026-12-22): gateContent type `number` (answer = whole number, unit, label typeNumber),
      digits box in gateTask, crier lines over the crowd in gates too. Brief updated. Headless-checked (temporary item).
- [x] maps gosciniec + miasteczko (first draft, pulled forward for PR #2), mapAreas, atmosphere, town notice board (17,11).
      Relic stages wait for R5.
- [x] R5 merged (PR #6, 2026-12-22): gate „Próba targu” (36 items), relic Sygnaturka (3 stages), chests, 9 haggles,
      items sygnaturka + a3-lek-na-glos; voiced (141 lines, 1603 total). Code with it:
      Song power „Głos dzwonu” (battle.json `songs`, engine action `song`, event `dazed`): held relic → once per
      battle the hero stuns every enemy for the rest of the round, shields stay. 2 rounds was too strong (Wilkołak L7
      0.98); 1 round: L7 0.43 → 0.61, L6 0.12, alone 0 (balance test). Bell sfx. Bell-locked doors (the traversal half)
      come with places that need them. Relic `requires.flags: []` (Rob: the bell before the Wilkołak); the arrest takes
      the bell too (relics aren't quest items) and the heist returns it; Boruta never sells it. Sprite Items/Music.png 32.
      Relic stages on miasteczko (34,11) (34,7) (35,5); east exit → gate:a3-gate after a3-wilkolak-defeated.
      Bought-back gear re-equips into its empty slot; arrest test expects Boruta to hold the sword.
      **TODO when R7 sets it: add `a3-escaped` to gate.json requires.flags** (and challengeRequires stays the boss flag).
      Economy: cure deals 28–60 gr (before the arrest; fine). Buyback after the jail: miecz 20–50, łuk 18–44, kożuch
      20–45 (targets 58 for all three). Rob (2026-12-23): the heist gives back half the purse (HEIST_PURSE_SHARE,
      confiscation.ts; notice `quests.returnedGold`, unreviewed Polish). R6 still adds a town treasurer with `bank`
      lines at the ratusz strongbox (23,5) (in the brief); riot guards (8–14 each) and zbój (12–22) cover the rest.
- [x] R7 merged (2026-12-23, content/area3-r7b; r7 was an earlier draft, both branches deleted). Code:
      talk/listen `at` (played at a spot; NPC only names the speaker; npcAction skips them), onComplete.setFlagsWhen
      (a3-q12: a3-hanka-saved unless hanged), storyPath plays both choice branches (first/last option) and both reach
      the gate; `awaited` now empty; exits test walks through quest-opened bars; through-wall NPCs exempt from the
      walk check. NPC objects: loch a3-sroka (6,12), a3-klucznik (24,4), a3-hanka (18,12); town a3-sedzia (20,4),
      a3-hanka-sad (21,6). Gate already requires a3-escaped (content). Sroka: skills rzut-nozem (hits 2),
      lepkie-palce (`steals`: enemy's grosze once, kept unless lost), piasek-w-oczy (`weakens` attack 5, 2 rounds),
      srebrny-noz; combo „Szybka ręka” (trust 2; description unreviewed). Labels „Kradzież”, „Osłabienie”.
      Retuned: Strażnik miejski 100 HP/att 9 (fists + Sroka 0.935, alone 0); Wilkołak 260 HP/att 11 for the trio
      (L6 0.25, L7 0.455, bell 0.69, A3 kit 0.63; Jan only 0: fight him after the jail). 87 lines voiced (1772).
      Open: Sroka has the plain "woman" voice (a voice of her own would help).
- [x] Area 4 brief written (docs/plans/polish-brief-area4.md, 8 rounds; Powrót + Pamięć II get their own brief
      after). Code ready for it: `"pace": "fast"` on any voiced line renders at 1.2× (lines.mjs FAST_PACE, own file
      hash; no existing file changed). Still to build for Area 4: maps (before R6), choice 4 `leaveParty: ["sroka"]`
      on the sent-away option's quest, the Bursztynowe serce Song power, Smętek + new enemies' numbers.
- [x] Area 3 R8 merged (PR #11, 2026-12-23): Wilkołak defeatLine, „Szał pełni”, „Pokaż tekst”, act ending a3-q14
      „Wschodnia brama” (Kasia at the inn after the gate; a3-act-done). Voiced. PRs #9/#10 were already closed (R7
      merged last session, with the campfire/storyPath/reachability/trial-flag fixes Rob listed).
- [x] Area 4 R1 merged (PR #12): 13 readings (port town Mewin), 5 creatures, 30 creature items (13 fast lines, 1.2×).
      All 59 new lines voiced (1,831 total).
- [x] Area 4 maps (2026-12-23): `wybrzeze` (dunes road, fishing village, beach, pier, lighthouse spit) and `port`
      (Mewin: kantor, customs, harbour master, tavern, 2 warehouses, houses, square, quay, 3 piers). Builder gained `~`
      sea (Pit0 0,14), `B` brick (Wall 14,21) and a `coast` palette (dune grass on sand). Creature slots: 2 shore,
      1 port; board at port (25,11); kapliczki (24,11) / (30,12). Kept the PR's keys (no rename needed). Music: Rob's
      Suno 18 `coast`, 19 `harbour`; ambience `wybrzeze-amb` (low surf wind 0.06). Sprites: Kłobuk Avian0 6, Purtk
      Demon0 0, Syrena Humanoid0 144. Headless: both maps load, sprites show, no errors. No enemies placed yet.
- [x] Brief: Area 4 Round 2 in detail (bank A, 60 items) + the places table for both maps.
- [x] Area 4 R2 merged (PR #13): bank A, 60 items (`content/area4/listening/a.json`), 85 lines voiced (39 fast, 1.2×);
      manifest 1,916/1,916. Hooked in like Area 3's banks: duels draw by area (creature items first, bank A on
      rematches), the parish school, and later the chests and relic; the board is readings only and quests carry
      their own lines. New test `src/side/areaBanks.test.ts`.
      Fast check (Whisper `small` on 10 fast lines): 1.2× is clear for every voice except **Sroka**, whose base rate is
      1.12, so her fast lines run at 1.34×; „Weź nie żartuj” (tone-003) was heard as „we śnie żartuj”. Left as is; if
      Rob hears slurring, cap fast Sroka (e.g. skip the 1.2× for voices already ≥ 1.1). Brief for R3 asks for short
      fast Sroka lines. The scribe Bertold still uses voice `man`.
- [x] Brief: bank A's new facts (Agnieszka, the torch signal, Wendt's quiet men, eight jars short, late October)
      added under Round 6; "Round 3 in detail" (bank B, 55 items, ≈18 fast, 2 short fast dictations; amber, the
      smokehouse, weather at sea, the foreign merchants).
- [x] Gentler difficulty (Rob, 2026-12-23: Area 3 is already a challenge; the top is upper B2 at 1.2×). Ladder now
      1 B1, 2 B1+, 3 B2− (unchanged), 4 early B2, 5 B2, 6 upper B2 (CLAUDE rules, ROADMAP, WORLD_PLAN §3, §7, Area 4
      brief, letter note). Fast pace by area in scripts/audio/lines.mjs: 1.1× (A4), 1.15× (A5), 1.2× (A6), capped at
      rate 1.2 but never below the voice's own (Sroka 1.12 → 1.2 in A6, 1.12×1.1 → 1.2 cap in A4). Bank A: fast pace
      removed from the 6 difficulty-3 items (14 fast left); 52 lines re-rendered. Bank B brief: 14 fast, no fast
      dictation, difficulty ≤ bank A. Area 3 content untouched.
- [x] Area 4 R3 merged (PR #14): bank B, 55 items (`content/area4/listening/b.json`), 75 lines voiced (fast at 1.1×);
      manifest 1,991/1,991. In the pool automatically (same glob as bank A); areaBanks test now expects ≥ 115 Area 4
      general items with distinct ids. Whisper check: the Lübeck merchant's five broken-Polish lines (man-deep) come
      out word for word and fluent: no glitches, but they sound like a native speaker with bad grammar, not a foreign
      accent. Fine for now; a distinct accented voice for him would be an option later. Fast lines at 1.1× clear
      (only „A łodzie?”, two words, and „będzie szkwał” run together tripped Whisper).
- [x] Brief: Round 3's fast-dictation contradiction fixed (none); bank B's facts under Round 6 (archive rule, the
      castle's jars, double mooring, scale day, the harbour master and the torch, the silent fisherwoman, Bartek);
      "Round 4 in detail" (bank C, 55 items, 14 fast; lighthouse, village families, tavern, sea beliefs, night).
- [x] Area 4 R4 merged (PR #15): bank C, 55 items, 81 lines voiced (fast 1.1×); manifest 2,072/2,072. Area 4 pool
      = banks A–C (170 general items; areaBanks test ≥ 170). 42 fast items across the three banks.
- [x] Brief: bank C's facts under Round 6 (the keeper's death, key and oil, the keeper job at 2 gr/night, the dune
      watch 9/12/3, no whistling, Wendt vs the harbour master, six sailors and the jars, Zośka and Tomek);
      "Round 5 in detail": gate „Próba fal” (36 items, draw 10, pass 8; 8 fast listening + 4 short fast dictations;
      requires a4-smetek-defeated + a4-act-done; harbour master, voice guard; exit on Mewin's south side is ours),
      relic „Bursztynowe serce” (Marta 14,20 · the widow 13,9 · the keeper's ghost 39,22, all wybrzeze), chests
      (wybrzeze 44,13 dunes · 8,21 wreck, add planks · port 19,16 warehouse 2), haggles a4-h-amber / lantern / iron
      (use quest; 55/50/45 start, good at 38/34/32). Spots checked against the layout: none blocks a door.
- [x] Area 4 R5 merged (PR #16): gate „Próba fal”, relic „Bursztynowe serce” (+18 stage items), chests, 3 port
      haggles; 94 lines voiced (gate fast lines at 1.1×: the audio script reads raw JSON, so the gate parser dropping
      `pace` doesn't matter); manifest 2,166/2,166.
      Code side: chests at wybrzeze 44,13 (dunes) and 8,21 (wreck: plank terrain, the dead tree as a broken mast, a
      barrel) and port 19,16 (warehouse 2); relic stages at wybrzeze 14,20 / 13,9 / 39,22; the port's quay gate
      `to-powrot` (47, 22–23, target powrot, not built: "exitUnbuilt") opens the trial after `a4-smetek-defeated`
      (awaited in storyPath.test.ts). gate.json requires.flags stays [] until the fight and R7 exist (the story test
      walks through the last built gate), then ["a4-smetek-defeated", "a4-act-done"].
      Song „Światło pamięci” (battle.json): SongDef gained `light` (a Light burst, power 6 + attack, on every enemy;
      weaknesses and shields count) beside `rounds` (the bell's daze); engine test added; tune vs Smętek later.
      Items: bursztynowy-amulet = charm (+1 def, +8 hp), bosak = iron weapon (power 6, type zelazo),
      latarnia-sztormowa stays a quest item (R7's fire in the tower). Prices fit: ~100–150 gr arriving + ~150 in A4.
      Relic sprite Items/Amulet.png frame 4. Headless: chests, wreck, warehouse, quay gate and Marta's glow render.
- [x] Brief: "Round 6 in detail" (NPC ids and checked tiles, a4-q1…q5 story, a4-q6 „Nowy latarnik” with
      a4-h-lantern → a4-keeper-hired, a4-q7 „Na złe noce” with a4-h-iron + a4-h-amber, facts per quest).
- [x] Area 4 R6 merged (PR #17, 2026-12-24; GitHub shows it "closed", not "merged": the branch was deleted a moment
      before the push landed; the content is in main): 19 NPCs, a4-q1–q5 story, side quests a4-q6/q7. Code with it:
      NPC objects on port/wybrzeze at the tiles in their _notes (layouts.py; all reachable); sprites from Humanoid0 +
      Player0. **Humanoid0 frames 100–103 are empty**: Area 3's Kasia, the stall-keeper and Sroka (NPC and companion)
      had been invisible; fixed (Sroka = Player0 10), and scripts/content/spriteFrames.test.mjs now checks every content
      sprite frame has pixels. Port shop `a4-kupiec-portowy` (shop.json): consumables, podkowa, new harpun/kord (9) and
      brygantyna (def 4), placeholder names for Round 8. bosak power 6 → 7. Wendt moves to the tavern from a4-q3's
      `ask` step (he says he's going there in `argue`). 138 lines voiced (fast 1.1×; Whisper on 4 fast lines: clear);
      manifest 2,304/2,304. New start route `?start=area4` (L8, A3 gear, 3 relics, Jan + Sroka, A1–A3 flags, 130 gr).
      Headless playtest (playwright, teleport + E + right answers): a4-q1…q7 all complete, both a4-q5 branches, read
      steps at (34, 26) and (10, 4), the dunes at wybrzeze (42, 12), Wendt in the tavern (38, 6) from `argue` to `back`
      and back on the quay after; 3 haggles at 34/32/38; gold 130 → 255 (story) → 187 after the haggles; no errors.
- [x] Brief: "Round 7 in detail" (a4-q8 „Latarnia” with the key/spit/door/lamp/aftermath spots in the lighthouse,
      a4-q9 „Zamek czeka” with a new `letter` step, a4-q10 „Spowiedź Sroki” (choice 4), a4-q11 „Droga na południe”
      (a4-act-done), NPC lines, Sroka 07–09 (only if forgiven) + Jan 10–11, Round 6 flags and PR #17's new details,
      fix-ups: Bartek's after-lines vs the player keeping the gaff/amulet, the Rudy joke, the shop names).
- [x] Code for Round 7 (on main, 2026-12-25): step-line `when`, step kind `letter`, choice `leaveParty`, step field
      `fight`, Area 4 enemies (enemies.json; boss-smetek with `weakenedBy`), „Światło pamięci” light 10, Area 4
      balance test. Exits now need all of their gate's requires.flags (exits.ts `challengeOpen`; before, only
      `challengeRequires`, so the port's trial would have opened straight after Smętek, before a4-q9–q11).
- [x] Round 7 merged (PR #18, 2026-12-25): a4-q8–q11, Sroka 07–09 + Jan 10–11, NPC lines after the light, Smętek's
      defeatLine, gate flags. 86 lines voiced (manifest 2,386/2,386). Browser playthroughs (scratchpad a4r7.mjs,
      q1–q11): run 1 lantern + Jan's voice + forgive + honest: Smętek fought at L10 by attack-spam and won, letter
      opens and sets a4-letter-turns, Bartek at (31, 9), Szczupak gone, Sroka stays, the exit opens the gate trial.
      Run 2 no lantern + Jan mute + send away + trick: q8 offered while q6 still active, fight starts (won via a test
      shortcut: Smętek's hp set to 1 in the live battle, since attack-spam can't win without help), Sroka leaves the
      party, trial opens at the exit. No page errors (two unexplained 404s in run 1, gone in run 2).
- [x] Round 8 brief written ("Round 8 in detail"): attack names, the letter label, self-review; Rob decides the PR #18
      doubts (sroka-08 „Jak się pisze matkę” and „synku”, the archive in sroka-09, the 13th stair).
- [x] Round 8 merged (PR #19, 2026-12-25): attack names (Cios bosakiem, Rzut siecią, W głębinę, Śpiew topielicy,
      Rzut głazem; the rest kept), the harbour master's gate lines in pan, a4-q6-04 in ty, glossary forms. 5 lines
      re-voiced (2,386/2,386). Attack names checked on the battle screen (centred flash, fit easily). Rob keeps
      sroka-08 and sroka-09 as written (the 13th stair too).
- [x] Powrót + Pamięć II brief written (docs/plans/polish-brief-powrot.md, 4 rounds) and its Round 1 code (c79c90b):
      format `echo` (src/side/listening.ts ECHO_GAP/filledLine; world.json trial.prompts.echo), `muffled` lines and
      the gap-as-pause in scripts/audio/lines.mjs (MUFFLE_FILTER; ffmpeg in generate.mjs; hash changes only for
      muffled lines: dry run = 0 to generate), readings `board.map` (src/side/content.ts boardReadingsFor; area files
      merge), world.json mapAreas powrot = 4 + a board on powrot (17, 13). Echo panel checked in the browser with a
      throwaway item. Content folder for the act: content/area4-powrot/ (and content/area4-pamiec2/ in Round 3).
      Decisions in the brief (tell Rob): Dobrawa at the grave humming, the priest gone by his own will, the old
      village calls her „Dobrawo”, Hanka arranges the salt merchant, no boss/gate/chests/relic in Powrót.
- [x] Powrót Round 1 merged (PR #20, 2026-12-25): content/area4-powrot/ (6 readings, 40 echoes + 10 muffled, creatures
      bezimienny / licho / nocnica with 6 items each). The PR fixed areaOfPath for `area<N>-<part>/`; I fixed the same
      regex in src/words/catalog.ts (99 Powrót + 24 Pamięć I words now count). 107 lines voiced (2,493/2,493).
      Echo audio reworked after measuring: two voices (child, woman) barely paused at the gap, so echo lines are now
      voiced in two parts (the first ends „…”) joined by ECHO_GAP_SOUND (1.1 s faint brown-noise wind); muffle softened
      to lowpass 2600+3400, lighter echo (Whisper lost s/ś/sz at 1900). Whisper on all 74 muffled lines: words heard,
      gaps heard as breaks; two bad takes re-rendered. PR doubts for Rob: bell season (autumn vs spring), echo-017
      hint, echo-007 rozpaliłem/rozpalałem, Nocnica not in WORLD_PLAN.
- [x] Powrót map (visual/powrot, merged 2026-12-25 on Rob's yes). Gallery:
      https://claude.ai/artifact/F2kyxp714PSsu5pWYoRAvG. layouts.py POWROT (village ground; spawn/exit at the east gate
      → port, kapliczka, creature slots mgla-pole 33,18 and mgla-podworze 22,24), build_village.py --mist (pack
      looks/powrot; village + pamiec1 byte-identical), looks.json maps.powrot (pale darkness #9ba6aa 0.62 = the mist
      wall, playerRadius 136: new optional MapLook field), sound.json powrot: ambience powrot-amb only. Weak: flat
      middle distance, creature placeholders, rime a bit like static. After the yes: the pw- villagers (Round 2), upiory.
      Before Round 3: generalised memories, pamiec2, Dobrawa's walk sheet.
- [x] Powrót Round 2 merged (PR #21, 2026-12-26): pw-q1–q4 (gate → toy, sets pw-toy-found), 7 mute villagers + pw-echo
      + pw-jan label, 7 places, items klucz-od-izby and drewniany-konik. Wired: villagers on powrot.tmj (Area 1 spots;
      Wojciech 10,11, Wit 28,18), pw-echo 4,21 (key step only), church door shut (solid prop 26,19; key reached from
      26,18). Painted: Area 1 figures reused (Zbyszko without spear), echo wisp (folk.echo_frames), cradle of herbs at
      16,22, wall shelf + horse over the bed (horse goes after pickup: scenery marker tile 15,22, not the wall, which
      would lose its collision), shut church door. Code: echo wisp at `at` spots of current all-muffled steps
      (engine echoSpotsOn), mute treasurer's narration before the bank. 33 lines voiced (2,526): echoes ≤ −49 dB
      above 4.5 kHz, Jan/Sroka ≥ −47.5; one bad take of pw-q2-04 re-rendered („Przy studni” heard as „Przez 100 dni”).
      Played twice in the browser (scratchpad pw2play.mjs; Jan's voice + Sroka, then neither): all steps complete,
      no errors. Fixed: wisps lost in the mist (paler), notebook step had nothing to see (painted on the barrel).
- [x] Pamięć II code (main, 2026-12-26): src/world/memory.ts is a list of memories (pm1 unchanged; pm2 starts on
      powrot when pw-toy-found is set, worn walk sheet 'dobrawa', ends on pm2-done, wakes at powrot's new `arrival`
      object 'chata' 15,21; waits for content/area4-pamiec2/memory.json, optional `singer`). BootScene loads other
      walk sheets. Map pamiec2 laid out (spawn 15,21; wagon cells 33-34,13; cradle 16,22 solid, also on powrot),
      area 4, music haven, night atmosphere. Tested in the browser with a throwaway memory.json (in, out, wake in
      the hut; pm1 still works). Brief §Round 3 has "Built for Round 3" + the pamiec2 places table.
      Gotcha: after file edits Vite serves modules with ?t=, so a test's import("/src/state/store.ts") is another
      instance; restart the dev server before scripted flag-setting.
- [x] Pamięć II painted look MERGED (Rob: yes, 2026-12-26), was branch visual/pamiec2: build_village.py --night
      (pamiec1 after dark: lit windows, forge fire, the salt wagon at the inn), looks.json maps.pamiec2, Dobrawa's
      walk sheet (scripts/art/dobrawa.py, looks.json characters.dobrawa). Gallery:
      https://claude.ai/artifact/7bk9bDLZruX9jEwe4M6QcS (files in scratchpad art/pm2/g). Weak: wagon hood blooms,
      flat blue middle, Dobrawa's side view plain, no night-only detail.
- [x] PR #22 merged (Pamięć II content, 2026-12-26): 3 quests pm2-q1..q3, memory.json (stanza 2, singer pm2-dobrawa),
      bells-in-spring fix (a1 plague line 2, pm1-q1-10, the island book). People on pamiec2: sasiad 21,15, hanka 27,21,
      kupiec 33,12 (visibleWhen pm2-q1 done), wojtek 10,8, maz 7,17 (→33,14 for farewell). Looks: maz = pm1-milczacy,
      hanka = pm1-akuszerka (same night era; the trial's old Hanka has a staff), wojtek = pm1-wojtek's young man,
      sasiad = pm1-karczma's blond man without tankard. 48 lines voiced (Whisper OK). Panels: in a memory with its
      own walk sheet, the singer's voice lines get a 'Ty' label (content/world.json dialogue.you). Fix: a spot where
      the NPC's own `at` scene plays beats the NPC on E (the merchant beside the wagon blocked the farewell).
      Played toy → wake with a wrong turn (scratchpad pm2play.mjs). Merchant's painted look: branch, waits for Rob.
- [x] Merchant's painted look MERGED (Rob: yes, 2026-12-26), was visual/pm2-kupiec. Gallery:
      https://claude.ai/artifact/4NYUFdFZ3sKwQCJ4Xf72ke. Broad hat, grey cloak, stubble, salt sack. Merge note:
      looks.json f- lines are rewritten by build_characters, so on merge rebuild characters instead of hand-merging.
- [x] Powrót Round 4 code (main, 2026-12-26): NPC `hum: {track, radius?}` (sound.setNearby, one nearby loop on the
      music bus, silent in battles/moments; src/world/hum.ts), track hum-lullaby = our own tune 'lulaj' in the synth's
      new 'hum' voice. powrot: exit to-gory (2,15-16) locked until pw-act-done, then "not built"; object pw-dobrawa
      (4,24) by the scraped cross, look f-zielarka. Brief: "Built for Round 4". Tested hum levels and the exit in
      the browser.
- [x] PR #23 merged (Powrót Round 4, 2026-12-27): pw-q5..q7 (sets pw-act-done), campfire jan-12 + sroka-10, self-review
      fixes. 29 lines voiced. New: `"muffled": "distant"` (DISTANT_FILTER: highpass 400, lowpass 1900, 3 long
      echoes, ~2-6 dB under ordinary echoes) on pw-q7 'oldest'. Hum under the candle echo: level 0.07, ducked
      under the voice (bus 0.068). Painted items can wait for a scene: scene item `after` ("quest"/"quest:step",
      engine passed()). Played waking → road west + both campfire talks (scratchpad pw4play.mjs; the seed needs
      pm1-done or resting replays Pamięć I).
- [ ] Bark on the board + cat by Dobrawa: branch visual/powrot-r4 (NOT merged; waits for Rob). Gallery:
      https://claude.ai/artifact/LwxVWiFwBRtonc2H8nRcWq. Weak: the cat is a pale blob in the mist.
- [x] Powrót upiory (main, 2026-12-27): enemy upior-mgly (240 HP, look = Area 1 upiór, e-upior-mgly), four on powrot
      at (8,4), (4,7), (36,7), (32,24): ≥6 tiles from every spot/echo/NPC/road. Browser: wander, battle starts.
- [x] Draft docs/plans/polish-brief-area5.md (2026-12-27). STOPPED for Rob to read it; no content until he says go.
      To build before its rounds: line `standard` (R1), `"echo": "mountain"` (R2), format `inscription` + step kind,
      `joinParty`, voice `mscislaw`, maps gory + przelecz (before R5). visual/powrot-r4 (bark on the board, cat by Dobrawa) merged 2026-12-27 on Rob's yes.
- [x] Cat and bark redrawn so they read in the mist (black-and-white sitting cat, hand-placed; curled bark strip), pushed.
- [x] Area 5 prep code (2026-12-27): line `standard` (shown with transcripts: trial, quest, campfire, gate, duel; label
      world.json dialogue.standard „W polszczyźnie ogólnej:”, unreviewed), `"echo": "mountain"` (MOUNTAIN_FILTER),
      content check for both, voice `mscislaw` (Charon 0.86). joinParty already existed. Still to build: format
      `inscription` + step kind, maps gory + przelecz, Mścisław in companions.json. Rob said go on the brief (2026-12-27): Round 1 prompt given to him.
- [x] PR #24 (Area 5 Round 1: 14 readings, 5 creatures, 30 items) merged 2026-12-27. Placeholder maps gory + przelecz
      (scripts/maps/layouts.py GORY/PRZELECZ; 2+1 creature slots; board gory 33,13; castle road shut until
      a5-gate-passed); areaBanks skips rematch until an area has a general bank. 57 lines voiced (Latawiec fast at
      1.15x). Played: Wiła duel won (standard row shown), Latawiec duel won, board readings Adwent/niedźwiedź/przełęcz.
      Note: the dev server reloaded the page twice mid-duel in my scripts (not reproducible; no reload code in game).
      Brief: "Built for Round 2" block + Round 1 facts. NEXT (Rob said start): inscription format, Area 5 enemies +
      Żmij, Mścisław companions.json, painted maps (gallery first).
- [x] Area 5 enemies + Żmij (2026-12-27, main): niedzwiedz, zbojnik-gorski (+ -2, a pair), halny, stolem-gorski,
      boss-zmij (defeatFlag a5-zmij-defeated, 3 actions, weak to spear + iron); placeholder DawnLike sprites, Polish
      names are drafts for Round 8. Levels 11–14 in progression.json; perks for levels 12 + 14 (4 new, draft Polish).
      balance.test "Area 5" (trio, L10 A4 kit): ordinary naive ≤0.75 / smart ≥0.9; Żmij L11 0.10, + harpun 0.42.
      Retune the Żmij once the Area 5 shop, the cold-iron spearhead (weakenedBy, a5-q6) and Mścisław exist.
      Party of four: engine allows 2 companions; decide (pick two at a kapliczka?) when Mścisław goes in.
- [x] Format `inscription` + step kind (2026-12-27, main): src/codex/inscription.ts (parts, fill, validate, spot
      lookup), InscriptionScene (stem+ending buttons, wrong ones struck, voice reads it solved), quest step
      `inscription` (QuestDirector.inscriptionStep), spot inscriptions with own `at` + one-time rewards
      (readInscription), flag `inscription:<id>`, audio walker voices the solved text (inscriptionText), labels
      world.json `inscription` + questLog.steps.inscription (draft Polish), dev route ?inscription=<id>. Browser-checked
      with a temporary file (panel, wrong picks, solved state; spot on gory: E opened it, 10 XP paid once). Brief updated.
      NEXT: Mścisław in companions.json (+ party of four decision), painted maps gory + przelecz (gallery first),
      then painted art for the 5 enemies.
- [x] Dictionary: +1,067 forms (Area 3, round 7, new labels) via one Message Batch, 7,654 forms in all (unreviewed
      Claude glosses, as before). Sroka voice `sroka` (Chirp3 Zephyr 1.12×): 33 lines re-voiced.
- [x] Free transcripts after the fact (Rob, 2026-12-23): quest log (Q) „Tekst” on any quest with finished steps shows
      what was said (engine `heardLines`: finished steps in this run's variant, the chosen option of a choice), with ▶
      and English; a passed listening/quiz result shows its lines. Word cards work on both. Trials, haggles and gate
      duels already showed text after each answer. Not after a miss (retry / campfire talk comes back).
- [x] R6 merged (2026-12-23, PR #8): a3-q1–q5 story, a3-q6/q7 side, 10 NPCs placed (layouts.py; all reachable).
      Code: NPC `visibleWhen` (Kasia from a3-cure-bought), NPC talk uses the sprite's current spot (fixes `positions`
      NPCs answering at their old tile), quest `onComplete.leaveParty` (a3-q5: Jan waits at the inn; R7 rejoins him).
      storyPath test: `awaited` = {a3-escape-riot} until R7 sets it (a guard test fails once it's set: remove it then).
      Content fix: a3-q6 variant wrong target (4,4) was a wall → (3,4). Economy: quest money 15–25 (like Area 2),
      xp ≈ 400 → about level 7 by the arrest. 82 lines voiced (1685).
      **R7 TODO:** the shopkeeper's after-the-riot line (`when: { flag: a3-escape-riot }`) comes in R7; add
      `a3-escaped` to gate.json requires; drop `a3-escape-riot` from storyPath's `awaited`; let talk/listen steps take
      `at` (through-wall eavesdropping, brief); Sroka companion numbers + sprite; retune guard/boss with Sroka.
- [x] Polish review merged (2026-12-23, content/polish-review): haggle priceNow/deal/walked/target reworded, enemy
      „Strażnik miejski”, charm „Srebrny wisior”. Everything else in the list kept as written.
- [x] Miasteczko dressed (2026-12-23): ~90 props (furnished guild hall, town hall, church pews + altar, inn, baker's,
      houses; churchyard, garden, more market goods, woodpiles). Brief's places unchanged; (25,10) and the strongbox spot kept clear.
- [x] Playtest start routes (2026-12-23): `?start=area3` (L6, A1 gear + relics, Jan trust 2, A1–A2 flags, 150 gr),
      `?level=<n>`, `?gold=<n>` (src/dev/startParams.ts; prod too; they write the save). Link: `?world=gosciniec&start=area3`.
- [x] Area 3 shop (2026-12-22): `a3-kupiec` in shop.json (hostile 1.5× after the riot), new tier topor-bojowy 9,
      rohatyna 7, dlugi-miecz 7, kolczuga (def 3, hp 10, spd −1), srebrna-zawieszka; 90–150 gr. Placeholder names for R8;
      R6 adds the NPC a3-kupiec at (25,10). Balance: full kit at L7 → Wilkołak 0.74 (test). Headless: shop panel OK.
- [x] Area 3 music (2026-12-22): Rob's Suno 13 road (gosciniec), 14 market (miasteczko), 15 jail (loch), 17 boss2
      (boss-wilkolak; Rob reuses it for 20 Smętek). New ambience gosciniec-amb, loch-amb. Haven WAV renamed
      ("7, 12, 22-": 22 Pamięć II reuses it), re-encoded. 21 Powrót: wind only. Not placed yet: 10, 16 witch trial,
      18, 19, 23 (places not built). Headless: each map loads its song.
- [x] R6: places table in the brief (2026-12-22): every door, the square's stalls, well and board, the crossroads, fields, gallows tree, clearing.
- [x] Area 3 enemies (2026-12-22): zboj, czarny-pies (pair), kruki (flock of 3), wilk-wilkolaka (pair), straz-miejska
      (placed in the jail, tuned barehanded: see below), boss-wilkolak (silver, fire;
      defeatFlag a3-wilkolak-defeated, boss music). Balance test "Area 3" (hero + Jan, L6 ordinary, boss L7 ≈0.43).
      Placed on gosciniec (7 objects, off the road). Attack names unreviewed (round 8), defeatLine in round 8.
- [x] R7 jail code (2026-12-22): map `loch` (32×17: 4 barred cells, the player's cell 2 at spawn "cela" (11,12), cell
      doors (4|11|18|25, 9) opened by quest `scenery`, evidence room NW, guard room NE, stairs exit locked until
      `a3-escaped`, arriving at trigger "z-lochu" (21,9) in front of the ratusz). Map builder: spec `opensLater` cells
      count as open for the reachability check. Save v11 `confiscated` {items, equipment, gold, sold, returned}
      (+ migration, tests). src/progression/confiscation.ts: quest `onComplete.arrest {map, entry}` takes all but quest
      items + the purse (banked stays), Boruta gets one of each buyback item; `onComplete.returnGear` (the heist) gives
      the rest back and re-equips. Event `world:travel` moves the player and sets the respawn there (cleared on
      walking out). Boruta stays at his spot while he holds sold gear and runs his buyback haggles (buy mode).
      Bare fists (`piesci`, battle.json player.unarmed) when no weapon is equipped. Shops: `hostile {flag, factor}`.
      straz-miejska retuned barehanded (L6 + Jan 0.915, alone 0); two guards in the corridor after `a3-escape-riot`.
      Story path test follows `arrest` to its map. Fixed layouts.py drift: the skarbnik was missing from VILLAGE.
      Brief: jail places table + hooks. Headless-checked: travel → cell, bars block, guards after the riot, fists battle.
      Party of 3 already works (MAX_COMPANIONS 2). Sroka's companion entry waits for her R7 content.
      Rob 2026-12-22: the arrest quest pays no reward (validated); sold-off gear beyond the buyback items stays in the evidence room.
- [x] R7: `failFlags` on listen steps (2026-12-22): one try (oneTry panel, new label dialogue.failedOnce), failing sets
      the flags and finishes the step. Validated (listen only, non-empty). Headless-checked with a throwaway step.
      Known gap: closing the panel before the last answer leaves the step open (a way to retry); fine for now.
- [x] R1 merged (PR #2): 15 readings, 6 creatures (Boruta `duel: "haggle"`: no slot, no items; fixed spot comes with
      haggling), 30 items, voiced. Town = Kruczyn. Mikołaj the salt merchant (a3-r-tally-01) stays (Rob, 2026-12-22).
      Rob approved (2026-12-22) the Wieszczy's „ty siebie jeszcze nie znasz” and the church-sweeper's
      „Ty jesteś stąd… choć sam o tym nie wiesz”.
- [x] R4 merged (2026-12-22): listening bank C (60 items: court, jail, accusation), voiced (83 lines, 1462 total).
      Fixed a3-l-number-011 to four cells (the loch map); brief: Sroka in cell 1, the old woman (Hanka) in cell 3.
      who-015: Rob chose „Wiesz ty” (2026-12-22); line now „Wiesz ty, że… Jeszcze raz pytam: …”. Re-voiced.
- [x] R2 + R3 merged (PRs #3, #4): listening banks A and B, 60 items each (5 crier + 5 number in each), voiced
      (167 lines). Fixed a3-l-gist-007 „dopiero ósmego” → „już ósmego” (the 8th is always after the first Monday).

## Earlier task
Pamięć I, the interlude after Area 2 (WORLD_PLAN §3.3). Brief: `docs/plans/polish-brief-pamiec1.md` (pushed 2026-12-19).
- [x] brief written and pushed; test branch content/push-test deleted
- [x] PR #1 merged (content/area2-pamiec1/: 6 NPCs, pm1-q1 + pm1-q2, memory.json). Plus the „We mgle” fix (a2-l-gist-002).
- [x] code side: map `pamiec1` (layouts.py PAMIEC1 = village ground + memory NPCs), warm atmosphere, camera ×1.3,
      music `haven`, src/world/memory.ts; first kapliczka rest after `a2-gate-passed` → intro → title card → pamiec1;
      `pm1-done` → lullaby → outro → wake at the kapliczka (full HP). Quests start quietly there, text free. NPC `narration`.
- [x] 34 lines voiced; headless check of entry and ending. Unreviewed Polish: all of content/area2-pamiec1/.
- Next: Rob plays it (after the Area 2 gate).

Round 1 of Rob's playtest notes (2026-12-18) is done: see git log. Word bank + dictionary live (save v10).

## Earlier task
Playtest milestone (Rob, 2026-12-17; he is low on tokens and wants long play sessions next): a new game plays
from the prolog to the end of Area 2 without blockers, and he can note problems while playing.
- [x] 1. Jan's real stats: Rob chose „steady” = the tank numbers Area 2 was already tuned for (companions.json).
- [x] 2. Story path: `src/world/storyPath.test.ts` plays the flag/quest/boss/gate chain prolog → a2-q7 and checks every
      story spot is walkable. Found and fixed: marsh enemies (all unwinnable alone) stood between the arrival and the
      hamlet before Jan joins; now enemy objects take `afterFlag` (bagna: `a2-jan-joined`) and wake on the map once
      it is set, never within 4 tiles of the player. Checked in headless Chrome (6 asleep → 6 awake, no errors).
- [x] 3. Playtest notes: N anywhere (not while typing) → note box; saved with map, tile, open scenes, active quest
      steps, last 3 lines heard, open panel text (`src/playtest/`, own localStorage key, no save bump). „All notes”
      or `/?notes` (works on the live site) lists them as Markdown with Copy all / Delete all. Checked in headless Chrome.
- [x] 4. Save backup: „Download save” / „Load save…” in the notes list (N → All notes, or /?notes). Import goes
      through migrate() (bad files refused, nothing changes), keeps the old save as a backup key, reloads.
      `GameStore.exportSave/importSave`, tests in save.test.ts. Checked in headless Chrome.
- Milestone done (2026-12-17). Next: Rob plays prolog → end of Area 2 and brings his notes (Markdown from „Copy all”).
  Test-harness gotcha: `import("/src/state/store.ts")` from page.evaluate may not be the game's store instance; seed
  saves with page.addInitScript writing localStorage before the page loads.

## Earlier task
Area 2 content, round by round (brief: `docs/plans/polish-brief-area2.md`).

## Done
- Round 1: bank A `content/area2/listening/a.json`, 60 items (unreviewed), voiced, pushed. Glosses all 7 Area 2 letter lemmas.
- Code for it: `dictation` format + Polish letter buttons, `lang` (answer ramp), school drill „Dyktando”, school drills limited
  to areas reached, dev route `?drill=<format>&area=<n>` (checked in headless Chrome: playwright-core + system Chrome).

## Next
- [x] Round 2: bank B `b.json`, 60 items (unreviewed), voiced, pushed. Ids continue A's numbering (C continues from B: gist-017, detail-017, heard-015, response-013, gap-013, notSaid-011, who-011, tone-009, sequence-009, dict-015).
- [x] Round 3: bank C `c.json`, 60 items (unreviewed), voiced, pushed. Area 2 listening bank complete: 180 items, 21 dictations.
- [x] Round 4: creatures in (`content/area2/creatures.json`, `listening/creatures.json`), sprites picked, 4 slots on bagna,
      voiced, pushed. Checked in headless Chrome: 4 of 6 placed on bagna. Kikimora has a review `_note` (szyki idiom, yarn).
- [x] Licho's reward nerfed: podkowa (charm) → srebrny-denar (Rob, 2026-12-16).
- [x] Round 5: 14 readings in `content/area2/readings.json` (unreviewed). Code: readings load per area (`readingsByArea`),
      one notice board per area (`world.json` side.noticeBoards; Area 2's at bagna 31,7 in the hamlet, no quest gate yet:
      add afterQuest when the story quests exist), single line breaks kept in readings. Checked in headless Chrome.
      Not placed yet: the chest readings (inscription, chronicle, prayer: round 7 chest loot) and Jan's 3 notes (fixed
      places along his trail, round 8). notice-02 has a review `_note` (the „Wdowy nie poczekają” line).
- [x] Round 6: gate „Próba trzcin” (`content/area2/gate.json`, unreviewed), on bagna's east exit after `a2-wodnik-defeated`.
      Code: gates load per area (`area*/gate.json`), gate dictation items (`isGateAnswerCorrect`). Checked in headless Chrome
      (open it with `game.scene.getScene("World").scene.launch("Challenge", {challengeId: "gate:a2-gate", returnTo: "World"})`;
      the `?challenge=` dev route is broken: it waits for the old WorldMap scene). Pass line has a review `_note` („a nim”).
- [x] Round 7: relic „Gliniany garnek” (3 stages on bagna; stage 3 inside the chapel, past the Wodnik) with the water verse
      (`verse` field, spoken after the outro), item `gliniany-garnek`, 3 chests (Szept bagna, loot incl. the chapel readings).
      Code: relics and chests load per area (`relicByArea`, `chestsByArea`). Checked in headless Chrome.
      Relic `requires.flags` is empty (open from the start): set it when the story quests exist.
      Writer suggested a loot item `szklany-paciorek` (Szklany paciorek z dna, sells 8): not added; ask Rob.
- [x] Round 8: 7 story quests + 5 NPCs (`content/area2/quests.json`, `npcs.json`, unreviewed). New step kinds
      `dictation` and `choice` (QuestPanelScene modes; engine `choose()`, `joinParty()`, `onComplete.joinParty`).
      Quests/NPCs merge from all areas (`mergeQuestFiles`). Relic requires `a2-jan-joined`; board afterQuest a2-q1.
      Checked in headless Chrome (open World, `import("/src/state/store.ts")` to set quest state).
      Not done (in quests.json _notes): Jan's sprite at the reeds target, pots cracking, Ignacy moving by the pots,
      a2-q1 starting on entering the yard, notched piles. Jan's companion stats are still placeholders.
- [x] Round 9: review fixes (attack names, Wodnik defeatLine, combo „Ogień i żelazo”, stats labels) and Jan's six
      campfire talks (content/campfire.json, note + spoken version each). Checked in headless Chrome (`?join=jan`, then
      `scene.getScene("World").campfire()`). All Polish content rounds for Area 2 are done; all of it is `reviewed: false`.
- [x] Code after round 9: yard trigger (quest `startsOn`), Jan's figure in the reeds (step `figure`, `near` 3), the pots
      vanishing (quest `scenery`), Ignacy moving (NPC `positions`), combo description as a battle-menu hint. Pushed.
- [x] Music: Rob's Suno songs (WAVs in ../suno/, list of 31 places he is working through) replace the synthesized
      tracks; `source` tracks in sound.json, split parts, crossfade loops, moments (campfire, nawia). Marsh ambience
      `bagna-amb` much quieter (Rob). Checked in headless Chrome. Pushed one part per push, manifest last.
      Not placed yet: 1 title (no title screen), 10 drowned chapel (needs per-spot map music), 12 Pamięć I.
      More songs (Area 3+) come as Rob makes them: add to sound.json with `source`, `npm run music`, push parts.
- [ ] Rob's review of all Area 2 Polish (reviewed: false everywhere).
- [ ] Per part received: merge, `npm test`, read the Polish, `npm run audio`, `npm run check`, push content, then audio
      in batches < 900 KB with the manifest last.
- [ ] Later: rounds 7–9 (relic and chests, quests and NPCs, review).

## Notes
- Creature audio is big (slow pitched voice): split pushes by size (< 850 KB per push), manifest last.
- A drill with fewer items than a trial needs tops up with other formats (existing draw fallback); fine once the bank is full.
