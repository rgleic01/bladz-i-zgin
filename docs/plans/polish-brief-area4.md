# Brief: Area 4 „Wybrzeże” (the coast), early B2

For the Polish content session. Like Area 3, Area 4 comes in **rounds**. For each round: write the files it names
straight into the repo, run `npm run check`, push a branch `content/area4-<round>` (e.g. `content/area4-r1`) and open a
pull request. In the PR, list anything you're unsure about and any check that fails. Claude Code reviews, merges,
voices the lines and builds the code side. Keep `"reviewed": false` everywhere. Rob says "next" between rounds.

**Checks that may fail, and that's fine:** a round can land before its map or a format marked "new" exists in code.
If a check fails *only* because of that, say so in the PR and leave it; Claude Code fixes it on merge. Anything else
that fails is yours to fix.

Read first:
- `docs/WORLD_PLAN.md`: §2 (the story, the letter, choice 4), §3.2 (Area 4 row), §4.2 (Sroka), §6, §7 (B2), §10.
- `content/area1/README.md` and `content/area1/SIDE.md` (schemas).
- The Area 3 files in `content/area3/` (the closest models; copy their shape) and `docs/plans/polish-brief-area3.md`
  (formats: `crier`, `number`, haggling, testimony; NPC `visibleWhen` / `positions`; steps with `at`).
- `content/letter.json`: the lines locked until `a4-letter-turns`.

---

## Area 4 in short
- **Where:** past the market town's east gate the road runs north to the **Baltic**: pine woods thin into **dunes**
  (*wydmy*), then a grey shore with wrecks and amber in the wrack line. Along the shore: a **fishing village**
  (nets, smoke-houses), a **lighthouse** on a spit (*latarnia*), and a walled **Hanseatic port town** (*name it;
  plausible, fictional, not a real town*) with a harbour, a counting house (*kantor*) of foreign merchants, a customs
  house, warehouses (*spichrze*), a tavern by the quay. Smugglers use the dunes.
- **Look and sound:** cold light, salt, wind, gulls; brick and tar in the port. Many voices are **fast**: the port talks
  quickly, and Sroka is at home here (see the new `pace` field).
- **The player:** an outsider, **male**; masculine forms are fine. **Never use his name.**
- **Party:** Jan (mute, bark notes; if `a2-jan-voice`, short broken sentences) and **Sroka** (fast, slangy, guarded).
  Choice 4 can send Sroka away at the end of the area.

### Story beats (WORLD_PLAN §2, §10; clue table row 4). Hints, never explanations.
1. **Arrival on the coast.** The mist is thinner by the sea, but the port is full of jars, the same „słoje” the guild
   paid, shipped north and back again. Nobody says what's in them.
2. **The Hanseatic scribe.** A foreign merchant's scribe (*pisarz kantoru*) who writes Polish carefully and formally:
   the **Pan/Pani** register. He keeps copies of everything; he can read a seal.
3. **The ship log** (*dziennik okrętowy*): entries for jars delivered „dla pana na wieży” (for the lord in the tower).
4. **The smugglers' plan.** Smugglers move jars past the customs house by night. Overheard plans (fast speech, cant
   Sroka can translate). Optional side to this: the player can inform or keep quiet (no big flag needed; small
   reactions only).
5. **Racibor's sealed contract.** A copy of a contract under the castle seal, **25 years old**, in the archive of the
   counting house. The scribe reads the seal; the name on it is not spoken (Racibor's name belongs to Area 5).
6. **Smętek's lighthouse.** **Smętek**, the lake-and-sea spirit of Kashubian lore, has taken the lighthouse; the
   light is out and ships break on the spit. He is the boss (weak to **light, iron, amber**: a reading should hint it).
7. **The letter turns.** After the lighthouse, enough of the player's letter becomes readable: its last lines read
   „Zamek czeka na ciebie.” It was bait. The quest that shows this sets **`a4-letter-turns`** (the letter's locked
   lines l14–l15 unblur once that flag is set and their words are known).
8. **Sroka's confession (choice 4).** She forged the letter, for money, to buy her brother out of the castle mines.
   She saw the elders' names in the castle archive; **one was Wojciech**. **Forgive her** (flag `a4-sroka-forgiven`)
   or **send her away** (flag `a4-sroka-sent-away`: she leaves the party; Claude Code adds `leaveParty`). Either way
   no one says the player's name.
9. **Act ending:** the road leads back south, towards the first village (**Powrót**, the next brief). The relic
   **Bursztynowe serce** (the verse of memory) and the gate **„Próba fal”** (fast speech) close the area.

### Monsters
- Battle enemies (no language; Claude Code does the numbers): new **Morski upiór**, **Przemytnik** (smuggler),
  **Stolem** (an elite giant of Kashubian lore); returning **Topielica morska** (a sea version of Area 2's topielica);
  boss **Smętek** (weak to light, iron, amber).
- Speaking creatures (listening duels): new **Kłobuk** (a house spirit in the shape of a wet bird), **Purtk** (a
  Kashubian devil), **Syrena**; returning **Zmora** and **Boginka** (same ids as Area 1, harder, new lines: „Znowu ty?…”).

---

## Language: early B2 (WORLD_PLAN §7)
**A gentle step from Area 3 (Rob, 2026-12-23).** Area 3 is already a challenge, and the whole game now tops out at
upper B2 in Area 6, so Area 4 is *early* B2: Area 3's difficulty with Area 4's new grammar and a little speed, not a
jump. Keep sentences a touch shorter than you would for full B2, one new difficulty per item (fast **or** a hard
grammar point **or** an inference, rarely all three), and glossaries generous.
- **Grammar in focus:** **aspect in context** (which verb form the story needs: *przychodził / przyszedł*, *pisał /
  napisał*), the **Pan/Pani register** (formal address: *Czy pan zechce…*, *Proszę pani…*, *Państwo pozwolą…*),
  **participles**, for recognition only (*płynący statek, zapieczętowany list, zapomniane imię*; no question turns on an adverbial *pisząc…*), **reported speech** (*Powiedział,
  że…*, *Zapytała, czy…*, *Kazał, żeby…*).
- **Listening style:** a little faster (1.1×), with light elisions, in the port and in Sroka's lines (new `pace`, below); the scribe and the
  officials are formal and slower.
- **Answer language ramp:** Polish questions and options **by default** (`"lang": "pl"`), worded a level below the
  lines. English (`"lang": "en"`) only for the first items of a new format (`pace: "fast"`: the first ~10 fast items)
  and for the hardest difficulty-3 items if Polish options would give the answer away. Mark which in `_note`.
- **Readings:** 250–350 words (notes and notices shorter): contracts, ship logs, letters, customs notices, the
  lighthouse keeper's log. Formal and legal register welcome; glossary generous.

### Words Area 4 must teach (the letter)
Each of these lemmas must appear in at least one Area 4 glossary with `base` **exactly** as written:
**pisać / napisać, podróż, umowa.**

### New: `"pace": "fast"` on a listening line (built 2026-12-23: scripts/audio/lines.mjs; 1.1× in Area 4, 1.15× in Area 5, 1.2× in Area 6, never above 1.2)
Any listening line can carry `"pace": "fast"`: Claude Code renders it about 10% faster in Area 4 (the slow-replay button still
works; it applies to any voiced line, so creature, gate and quest lines can use it too). Use it for the port, the smugglers, Sroka at speed, the crowd on the quay; **not** for the scribe or officials.
Fast lines should be natural connected speech (*dzie idziesz? / gdzie idziesz?* is too far; but *no to co, idziemy?*,
*weź no*, *a bo ja wiem*), always correct Polish in writing. Give each fast item a `keyPhrase` the explanation quotes.

### Sroka's speech
She is fast, slangy and guarded; she code-switches into thieves' cant (*frajer, fant, kapuś, glina* only if it fits
the period: prefer older street words, and flag any modern ones in `_note`). Voice **`sroka`** (her own voice) for
every Sroka line from now on.

---

## Rounds

### Round 1: readings (12–15) + speaking creatures
- `content/area4/readings.json` (shape of Area 3's): include the **sealed contract** (a copy, legal register, 25 years
  old, the seal described, the lord's name not written out: „…podpisał Pan na Zamku…”), the **ship log** (entries
  „dla pana na wieży”), 2–3 **letters** (the scribe's, a merchant's, one smuggler's note), customs and harbour
  notices, the **lighthouse keeper's log** (the light going out; Smętek's weaknesses hinted: light, iron, amber).
- `content/area4/creatures.json`: Kłobuk, Purtk, Syrena (new); Zmora, Boginka (returning: new items at B2, new lines).
  5–6 items each, the formats of Area 3's creatures. One Syrena item may carry a clue (her song is the opposite of the
  lullaby: it makes you forget).

### Round 2–4: the listening bank (≈170 items in 3 files: `content/area4/listening/a.json`, `b.json`, `c.json`)
- All existing formats (incl. `crier` for the port's crier and `number` for prices and tides) at early B2; **about a
  quarter of the items fast** (`pace`).
- Topics: the port, the counting house, customs, ships and weather, fishing, amber, smuggling, the lighthouse, the
  mist arriving by sea, the jars. Seeds for later rounds are welcome (as in Area 3's bank C notes).
- **Register items:** some `who` / `tone` items hinge on Pan/Pani vs *ty* (who is speaking to whom, how formal, why).
- **Reported speech items:** someone retells what another said; the question checks what was actually said.

### Round 2 in detail: listening bank A (`content/area4/listening/a.json`, 60 items)
Copy the shape of `content/area3/listening/a.json` (top-level `reviewed`, `_notes`, `items`), ids `a4-l-<format>-NNN`
(e.g. `a4-l-gist-001`; the creature items already use `a4-l-cr-…`, so no clash).
- **Mix (60):** 6 gist, 6 detail, 5 heard, 5 response, 4 gap, 4 notSaid, 6 who, 5 tone, 4 sequence, 4 dictation,
  5 crier, 6 number. Difficulty about 12 × 1, 30 × 2, 18 × 3. At least 18 overheard items (2–3 voices).
- **Fast lines:** about 20 items carry `"pace": "fast"` on their lines (the quay, the tavern, the smugglers, the
  fishwives). The first 10 fast items you write (mark them in `_note`) keep English questions and options; after that,
  fast items are in Polish like everything else. Never a fast dictation in bank A (fast dictation comes in the gate).
- **Answer language:** Polish by default, a level below the lines (`"lang": "pl"`). English only for the first fast
  items above and for `number` items (as in Area 3). Polish question and options for `crier` from now on.
- **Register (6+ items):** `who` and `tone` items where the answer turns on Pan/Pani vs *ty*: who is the stranger,
  who is the servant, who is being polite on purpose, who drops the formal address mid-sentence and why.
- **Reported speech (6+ items):** someone retells what another said (*Mówił, że…*, *Kazała, żeby…*, *Pytał, czy…*);
  the question checks what was *actually* said, or who said it.
- **Aspect in context:** 4+ `gap` / `detail` items where the right answer is the other aspect of the same verb
  (*zamykali / zamknęli*, *płynął / dopłynął*).
- **Participles:** let them occur naturally (*zatopiony statek*, *przemycone słoje*, *zapalona latarnia*); one or two
  `heard` items may turn on one.
- **Keep the Round 1 facts** (readings `_notes`): Mewin; Bertold the scribe; Klaus Wendt and the cog „Święta
  Gertruda”; Gertruda's smokehouse, where smugglers meet; Szczupak and Rudy; the light goes out just after midnight;
  the keeper died a month ago; the evening customs officer is bought; the port closes to foreign ships from St Martin's
  to Candlemas; Sroka is known on the coast. Don't contradict them; build on them.
- **Story hints, small:** the jars going north „do wieży”; the light going out; the mist that comes in from the sea
  and takes the names of ships; a fisherwoman who can't remember her drowned son's name. Nothing about the letter
  turning, Sroka's forgery, the elders or Racibor.
- **Voices:** old-man, old-woman, man, man-deep, man-gruff, guard, woman, child, crier (the port's crier), sroka
  (only if Sroka speaks; she can comment on overheard talk in 2–3 items). No creature voice in the bank.
- **Topics to spread across the 60:** the quay and unloading; customs and tolls; the counting house and its
  foreigners; ships, wind and weather; fishing and the smokehouse; amber gathering; the tavern; the lighthouse; the
  mist from the sea; prices and tides (`number`).
- `_notes`: the counts, the fast items, the English ones, and any new facts you fix (for later rounds).

### Round 3 in detail: listening bank B (`content/area4/listening/b.json`, 55 items)
Same shape and id pattern as bank A (`a4-l-<format>-NNN`), numbering **on from bank A** (e.g. `a4-l-gist-007`), so
no id clashes. Read bank A's `_notes` first and keep every fact it fixed (listed under Round 6 below).
- **Mix (55):** 5 gist, 6 detail, 5 heard, 4 response, 4 gap, 4 notSaid, 5 who, 5 tone, 4 sequence, 5 dictation,
  4 crier, 4 number. Difficulty no harder than bank A: about 12 × 1, 30 × 2, 13 × 3. At least 18 overheard items.
- **Fast lines: about 14 items**, all in Polish now (the English warm-up ended with bank A's first 10). No fast
  dictation. A fast item's question is one of the easier ones (difficulty 1–2): the speed is the challenge. Keep
  Sroka's fast lines short and plain: run-together phrases blur even at 1.1×.
- **Answer language:** Polish for everything except `number` items (English, as before).
- **Register (5+), reported speech (5+), aspect (4+):** as in bank A, with new situations: a foreign merchant who
  gets Pan/Pani wrong, a servant retelling her master's orders (*kazał, żeby…*), a fisherwoman telling what the
  customs officer *asked* (*pytał, czy…*), aspect pairs such as *ważyć / zważyć*, *wędzić / uwędzić*,
  *zbierać / zebrać*.
- **Topics bank A covered lightly; give each about 8–10 items:**
  - **Amber gathering:** the morning after a storm, sieving seaweed, raw vs polished amber, telling amber from glass
    or resin (it floats in salt water, it smells of pine when warmed), children racing the gatherers, Marta (bank A).
  - **The smokehouse:** Gertruda's work (rinse, salt overnight, hang in smoke: bank A's sequence-001), wood for the
    smoke (alder, juniper), her prices (a kopa for ten), who comes in at night and why she pretends not to see.
  - **Weather at sea:** wind direction and what it means for sailing (from the land: ships leave; bank A's gist-005),
    squalls, autumn storms, fog banks, water under the keel (wind, not tides: number-004), sailors' sayings.
  - **The counting house's foreign merchants:** Lübeck merchants and their Polish (a foreign accent can be written
    as slightly wrong word order or a missing ending in the *text*, but keep it understandable and flag it in
    `_note`), weights and measures, the ledger and the scribe Bertold, the closure at St Martin's two weeks away.
- **Also keep some** of the quay, customs, the tavern and the lighthouse, so the bank still feels like the port.
- **Story hints, a notch stronger than bank A:** the jars' seal is the castle's; the eight missing jars; the torch
  signal seen on a night the light was out; someone in the fishing village who has started forgetting words, not
  only names. Still nothing about the letter turning, Sroka's forgery, the elders or Racibor.
- **Voices:** as bank A. The scribe Bertold keeps voice `man` (Claude Code may give him his own voice later).
- `_notes`: the counts, the fast items and any new facts you fix.

### Round 4 in detail: listening bank C (`content/area4/listening/c.json`, 55 items)
The last bank. Same shape, ids continuing from bank B (e.g. `a4-l-gist-012`). Read banks A and B and their `_notes`;
keep every fact they fixed (listed under Round 6).
- **Mix (55):** 5 gist, 5 detail, 5 heard, 5 response, 4 gap, 4 notSaid, 5 who, 5 tone, 4 sequence, 4 dictation,
  4 crier, 5 number. Difficulty like bank B: about 12 × 1, 30 × 2, 13 × 3. At least 18 overheard items.
- **Fast lines: about 14 items** (1.1×), in Polish, difficulty 1–2 only; no fast dictation (that comes in the gate).
  Sroka's fast lines short and plain, as in bank B. That makes about 42 fast items across the three banks, a quarter.
- **Answer language:** Polish, except `number` items (English).
- **Register (5+), reported speech (5+), aspect (4+)**, as before, with situations not yet used: a child talking
  to an official, the harbour master to a skipper, a widow to the priest; reported speech of an order passed down a
  chain (*kapitan kazał bosmanowi, żeby…*); aspect pairs not yet used (*zapalać / zapalić*, *gasnąć / zgasnąć*,
  *tonąć / utonąć*, *szukać / znaleźć*).
- **Topics banks A and B left thin; give each about 6–8 items:**
  - **The lighthouse and its dead keeper:** who keeps the oil now, how the keeper was found a month ago, the widow,
    the stair, the gallery, children dared to touch the door. (Bank A and B gave it 7 items between them.)
  - **The fishing village and its families:** mending boats, the catch, wives waiting on the shore, a wedding put off,
    children (the `child` voice has only 3 lines so far), Bartek getting worse.
  - **The tavern:** dice, songs, sailors from other ports, the keeper who hears everything, a fight broken up.
  - **Sea beliefs:** iron nails in the boat, a lamp kept burning, amber in a pocket „for memory”, never whistling at
    sea, the drowned who call from the water. These quietly hint at Smętek's weaknesses (light, iron, amber).
  - **Night on the coast:** the watch, the dunes, sounds over the water.
- **Story hints, a notch stronger than bank B:**
  - Singing from the spit on nights the light is out, and people who went towards it and came back not knowing
    their own names (or didn't come back).
  - A figure seen on the lighthouse gallery after midnight, though the tower is locked.
  - The jars carried aboard the „Święta Gertruda” by night; someone says they go „do wieży”, and someone else hushes
    him.
  - The forgetting spreads from names to words to faces: Bartek forgets his boat; a wife forgets her husband's face.
  - Still nothing about the letter turning, Sroka's forgery, the elders or Racibor.
- **Voices:** as before (the merchant `man-deep` if he returns; his broken Polish only in his own lines, flagged in
  `_note`). More `child` and `old-man` than banks A and B had; `sroka` in 3–4 items.
- `_notes`: the counts, the fast items and any new facts you fix.

### Places (Area 4 maps, built 2026-12-23; x, y in tiles, the map's top-left is 0, 0)
For quests (Round 6–7): steps that play at a spot give `at: {map, x, y}`; NPCs need a map and a tile.
**`wybrzeze`** (the shore: dunes, fishing village, beach, lighthouse; 48 × 30):
- **Road** along the dunes, rows 8–9, from Kruczyn's east gate (west edge, 0, 8–9) to Mewin (east edge, 47, 8–9).
- **Fishing village**, north of the road: hut 1 (door 16, 7; inside 15–18, 4–6), **Gertruda's smokehouse** (door
  25, 7; inside 23–27, 3–6), hut 2 (door 33, 7; inside 32–35, 4–6). A fenced **drying yard** for nets (gate 17, 10;
  inside 14–20, 11–13). South of the road, **hut 3** (door 28, 11; inside 27–30, 12–14): a good house for the kłobuk.
- **Kapliczka:** a wayside cross at (24, 10), rest spot (24, 11).
- **Beach:** rows 16–21, all along. Driftwood, boulders, stones. Paths from the road down at x 9–10 and x 36–37.
- **Pier:** a wooden jetty into the sea at x 22, rows 22–26.
- **Lighthouse:** on a spit at the beach's east end (39–41, 22–23); the tower's door (40, 24); inside 38–42, 25–28
  (two candles, a barrel, a strongbox). Smętek's fight is here.
- Creature slots: by hut 3 (32, 11) and on the beach (16, 19).
- Free for NPCs: the road, the beach, the grass around the huts (e.g. 11, 7; 30, 9; 40, 12; 8, 15).

**`port`** (Mewin, the walled Hanseatic port; 48 × 30):
- **West gate** (0, 11–12) from the shore.
- **North row**, left to right: the **kantor** (counting house: door 7, 8; inside 4–11, 3–7; strongbox, shelves,
  a long table, chests: the archive), the **customs house** (door 18, 7; inside 16–20, 3–6), the **harbour master**
  (door 27, 7; inside 25–30, 3–6), the **tavern** by the quay (door 39, 8; inside 35–43, 3–7; barrels, a long table).
- **South row:** **warehouse 1** (door 7, 13; inside 4–10, 14–18; barrels, sacks, a chest), **warehouse 2** (door
  17, 14; inside 15–19, 15–18; jars), **houses** (door 39, 13; inside 35–43, 14–18): the skarbiec branch can go here.
- **The square** (23–31, 10–17): the well (27, 13), the **notice board** (25, 11), a cross: the kapliczka (30, 11;
  rest spot 30, 12). The crier stands here.
- **The quay**, rows 22–23, all along, with crates and barrels; **three piers** into the harbour (x 8–9, 20–21,
  33–34; rows 24–28). A ship's arrival can play on a pier.
- Creature slot: on the quay (31, 21).
- Free for NPCs: the streets (rows 1, 9–10, 20–21; columns 1–2, 13–14, 22, 32–33, 45–46), the square, the quay.

Round 5 adds the chests (dunes, wreck, warehouse): suggest spots from these lists; Claude Code places them.

### Round 5: gate, relic, chests, haggles
- `content/area4/gate.json` „Próba fal”: 30–40 items, about half **fast** listening (1.1×) and a few short fast dictations (8 words or fewer); a few
  register and reported-speech items. Shape of Area 3's gate.
- `content/area4/relic.json` „Bursztynowe serce” (the verse of memory): 3 stages like Area 3's Sygnaturka
  (whoever keeps the amber heart: e.g. an amber gatherer on the shore, a widow in the fishing village, the
  lighthouse keeper's ghost). The verse line belongs to „Pieśń o Świetle” (memory).
- `content/area4/chests.json`: 3 whisper-locked chests (dunes, wreck, warehouse).
- `content/area4/haggles.json`: 2–3 **port haggles** (amber, a passage, a forged pass?) with the Area 3 format; prices
  a little higher than Area 3.

### Round 5 in detail: the gate, the relic, the chests, the haggles
Early B2 throughout, fast lines at 1.1× (`"pace": "fast"`; Claude Code renders them). Copy the shapes of Area 3's
`gate.json`, `relic.json` + `listening/relic.json`, `chests.json` and `haggles.json`. Everything `"reviewed": false`.

**1. The gate „Próba fal” (`content/area4/gate.json`, id `a4-gate`, level `B2`, 36 items).**
- **Who and where:** the harbour master (voice `guard`) on the quay: to leave Mewin by sea for the road south he wants
  proof that the stranger can follow the port at speed. `location`: Claude Code adds the exit (Mewin's south side)
  and fills it in; leave `location.map: "port"` and the rest as Area 3's, with a `_note`.
- **requires.flags:** `["a4-smetek-defeated", "a4-act-done"]` (Claude Code sets the first; Round 7's last quest sets
  the second).
- **Items (36):** 16 listening (ids l01–l16: **8 fast**, 8 normal: register, reported speech, aspect, the coast's
  facts), 8 dictation (d01–d08: **4 short fast**, 4 normal), 4 number (n01–n04, prices and the watch's hours), 4 vocab
  (v01–v04, words from the Area 4 readings, incl. *umowa, podróż*), 4 grammar (g01–g04: aspect, Pan/Pani, reported
  speech, a participle to recognise). **Draw 10:** 5 listening, 2 dictation, 1 number, 1 vocab, 1 grammar; pass at 8.
- **The short fast dictations:** 4–7 words, one voice, one sentence, everyday words the banks have already taught.
  No names (Mewin and Gertruda at most), no numbers, nothing that can be spelled two ways. The speed may join words
  in sound (*no to chodź*, *weź no*), but the written answer is standard Polish; give `accept` for a variant with or
  without a comma-only difference, never for a misspelling. The shape, for example: „Zaraz zgaśnie latarnia, chodźmy.”
  or „Nie gap się, tylko pomóż.” (write your own).
- **Answer language:** Polish (number items English, as in the banks). Difficulty: mostly 2, a few 1 and 3; no
  fast item at 3.
- **Outro:** pass and fail lines for the harbour master (pass: he lets the stranger go, the road south; fail: back to
  the quay to listen). Labels copied from Area 3's with `passTitle`, `failTitle` and `leave` reworded for the port.
- Rewards a little above Area 3's: about 60 grosze, 140 xp and two items (Claude Code checks the ids).

**2. The relic „Bursztynowe serce” (`content/area4/relic.json`, item `bursztynowe-serce`; stage items in
`content/area4/listening/relic.json`, ids `a4-l-relic-N-NN`, 6 per stage, 18 in all).** The verse of **memory** in
„Pieśń o Świetle”: four trochaic lines of eight syllables, AABB like Area 3's, memory and light only, no story.
- **Opens** on arrival (`requires.flags: []`), so its Song power can help against Smętek, like the bell in Area 3.
- **Stage 1, Marta, the old amber gatherer** (voice `old-woman`, a living person), on the beach at (14, 20) on
  `wybrzeze`. She has the heart's cord, or knows where it went. Formats `heard`, `gap`, `response`; difficulty [1, 2].
  hp 3, hearts 3.
- **Stage 2, the keeper's widow** (voice `old-woman` like Marta, so set her apart by what she says: grief, not
  gossip), in the fishing village on the road by hut 1 (13, 9) on `wybrzeze`. Formats `tone`, `who`, `detail`, `dictation`;
  difficulty [2, 2]. hp 3, hearts 3. The keeper wore the heart; she took it off his neck on the stairs.
- **Stage 3, the keeper's ghost** (voice `creature`; alive or not is left open), beside the path to the lighthouse door
  on the spit (39, 22) on `wybrzeze`, only after dark in story terms (the code shows him always). Formats `gist`, `notSaid`,
  `sequence`, `dictation`; difficulty [2, 3]. hp 3, hearts 3. He gives the heart with a hint of Smętek's weaknesses.
- `found` narration (shown once, before stage 1), `outro`, `reward` (about 60 grosze, 140 xp), `lore`, the item's
  Polish name and English description in `content/items.json` (as Area 3 did for the sygnaturka).
- **Fast lines:** 3–4 stage items may be fast (Marta gossips fast); none for the ghost.

**3. Three whisper-locked chests (`content/area4/chests.json`).** Claude Code places them at these spots:
- **The dunes:** east of the fishing village, among the dune grass, at (44, 13) on `wybrzeze`.
- **The wreck:** the west end of the beach by the driftwood, at (8, 21) on `wybrzeze` (Claude Code adds wreck planks
  around it).
- **The warehouse:** warehouse 2 with the jars, in Mewin, at (19, 16) on `port`.
- **The lock:** a new name and voice lines (a ship's chest, salt-crusted, its padlock whispering like the sea), voice
  `creature`, hp 2, hearts 2, formats `heard`, `gap`, `response`, `dictation`, difficulty [1, 2] (gentler than Area
  3's).
- **Loot:** 2 rolls. Money a little above Area 3's: 8, 12, 18, 24 and a rare 35. Items from `content/items.json`
  (amber, candles, iron, salt fish; Claude Code checks the ids). The 8 chest readings from Round 1, one entry each
  (`a4-r-contract-01`, `a4-r-log-01`, `a4-r-letter-01`, `a4-r-letter-02`, `a4-r-note-01`, `a4-r-lighthouse-01`,
  `a4-r-bestiary-01`, `a4-r-chronicle-01`); the bestiary and the lighthouse log weigh a little more, so the
  light / iron / amber hint turns up before the boss.

**4. Port haggles (`content/area4/haggles.json`, 3, `use: "quest"`: Round 6's side quests use them as `haggle`
steps).** The Area 3 shape (round 1 → a fair counter → round 3 closes; an insult leads to the angry round; the
listening trap in the spoken prices). Each buys something that helps against Smętek:
- **`a4-h-amber`:** a polished amber charm from an amber seller on the quay (merchant id `a4-bursztyniarz`).
  Spoken prices 55 → 46 → 42, good at 38; the insult → 65.
- **`a4-h-lantern`:** a storm lantern and oil from the ship chandler (`a4-kupiec-portowy`). 50 → 42 → 38, good at 34;
  the insult → 60.
- **`a4-h-iron`:** an iron gaff (*bosak*) or an iron-shod staff from a fisherman (`a4-rybak`). 45 → 38 → 35, good
  at 32; the insult → 55.
- Claude Code adds the three items and checks the prices against what the player has at that point.
- The Lübeck merchant may sell the amber (his broken Polish in his own lines only, flagged); then use voice
  `man-deep`.

### Round 6: story quests, part 1 + the coast's people (Claude Code builds the maps first; places table added here)
Arrival (a4-q1) → the scribe (Pan/Pani) → the ship log → the smugglers' plan (overheard, fast; Sroka translates) →
the sealed contract in the counting house archive. 2 side quests (3 variants each). NPCs (6–8): the scribe, a harbour
master, a customs officer, a tavern keeper, a fisherwoman, an amber gatherer, a smuggler, the lighthouse keeper's
widow. A **shop** NPC for the port (Claude Code adds stock) and a **skarbiec** NPC (bank lines, same skarbiec).

### Round 6 in detail: story quests part 1 and the coast's people
Files: `content/area4/npcs.json` and `content/area4/quests.json`, the shape of Area 3's (NPC `visibleWhen` /
`positions`, steps with `at`, `listen` / `reading` / `haggle` / `choice` steps; see `docs/plans/polish-brief-area3.md`).
Early B2, fast lines at 1.1× only for the quay, the tavern and Sroka. Quest ids `a4-q1`…`a4-q7`, line ids
`a4-q<N>-NN`. Rewards a little above Area 3's: story quests 20–30 gr and 80–110 xp, side quests 15–20 gr and
60–80 xp (the side quests' haggles cost money). Sroka is in the party for all of Round 6 (choice 4 is Round 7).

**NPCs** (id, who, voice, map and tile; every tile checked against the map's walls). Write each one's lines
for before, during and after the quests that touch them, as in Area 3:
- `a4-herold`: the port's crier on the square, `crier`, port (26, 15).
- `a4-pisarz`: Bertold the scribe, `man`, slow and formal, in the kantor at his table, port (6, 5).
- `a4-sluzaca`: Agnieszka, his servant, `woman`, in the kantor, port (5, 6).
- `a4-starszy-kantoru`: the counting house's elder (*starszy kantoru*), `man-deep`, in the kantor, port (8, 4).
  Not „the elders” of the main story; just the kantor's head.
- `a4-kupiec-lubecki`: the Lübeck merchant, `man-deep`, broken Polish (flag it), in the kantor, port (9, 6).
- `a4-celnik`: the customs officer (the bought evening one), `man-gruff`, in the customs house, port (18, 5).
- `a4-kapitan-portu`: the harbour master, `guard`, in his house, port (27, 5); keeps the tower key and the oil.
- `a4-karczmarz`: the innkeeper who „never hears anything”, `man-gruff`, in the tavern, port (37, 4).
- `a4-szczupak` and `a4-rudy`: the smugglers, `man-gruff` and `man`, in the tavern, port (41, 4) and (42, 4).
- `a4-wendt`: skipper Klaus Wendt of the „Święta Gertruda”, `man-deep`, correct Polish, on the quay by the third
  pier, port (35, 23).
- `a4-kupiec-portowy`: the ship chandler on the quay, `man-gruff`: the port **shop** (Claude Code adds the stock)
  and the seller in `a4-h-lantern`, port (12, 23).
- `a4-bursztyniarz`: the amber seller in `a4-h-amber`, `man`, on the quay street, port (24, 21).
- `a4-skarbnik`: the **skarbiec** branch in the houses, port (37, 16): the same bank lines as Area 3's skarbnik,
  reworded for the port.
- `a4-gertruda`: Gertruda in her smokehouse, `old-woman`, wybrzeze (25, 5).
- `a4-rybak`: the old fisherman who sells the iron gaff in `a4-h-iron`, `old-man`, by the pier, wybrzeze (24, 21).
- `a4-rybaczka`: the fisherwoman who saw a boat and told the officer nothing, `woman`, wybrzeze (11, 7).
- `a4-bartek`: Bartek, losing words, `man`, on the beach, wybrzeze (30, 18).
- `a4-zona-bartka`: Bartek's wife, `woman`, by hut 3, wybrzeze (30, 9).
- Already placed by Round 5 (relic stages, no NPC entry needed): Marta (14, 20), the keeper's widow (13, 9), the
  keeper's ghost (39, 22). Quests may send the player to them; their lines live in `relic.json`.

**Story quests (part 1, in order).**
1. **`a4-q1` „Mewin”**: starts on walking in through the west gate (`startsOn`: port 0–2, 11–12). The crier's news
   (St Martin's closure two weeks off, double mooring after it; the harbour master wants a keeper; ten grosze for
   word of smugglers). People stare at the stranger; Sroka greets half the quay by name and won't say why. Ends at
   the kantor's door.
2. **`a4-q2` „Pan pisarz”**: Bertold, all Pan/Pani, won't open the archive for a stranger. Agnieszka (*ty* from
   him, „panie pisarzu” from her) lets slip his rule: nobody goes in while he's out, not even the elder. Bertold
   sets a test of usefulness: take a message to the customs house and bring back exactly what the officer says
   (reported speech; the officer's answer is evasive). Bank facts: the archive rule, the ledger.
3. **`a4-q3` „Dziennik okrętowy”**: the harbour master and Wendt argue on the quay (night sailing: „Kantor rządzi
   w kantorze. W porcie rządzę ja.”). The harbour master asks the stranger to read the „Święta Gertruda”'s log while
   Wendt is at the tavern: a `reading` step (new text, the shape of Round 1's ship log: entries „dla pana na wieży”,
   jars loaded at night, no customs entry). Ends with the harbour master suspicious of the kantor, not of you.
4. **`a4-q4` „Znak na wydmie”**: in the tavern, Szczupak and Rudy plan the next run (overheard, **fast**: Sroka
   translates the half-words, `at` the tavern). The torch signal (three times, a pause, once more), waiting a night
   in mist, the bought officer's evenings. Then a night on the dunes (`at` wybrzeze, the dunes east of the village):
   the watch changes at nine, midnight and three; the signal; the fisherwoman `a4-rybaczka` admits she saw a boat
   and kept quiet. What the player learns: the jars come off a boat at night and go into the kantor's warehouse.
5. **`a4-q5` „Zapieczętowana umowa”**: into the archive. Bertold is out; Agnieszka has her orders. Either a `choice`
   step (persuade her honestly, or Sroka distracts her with a trick; both work, the lines differ and set
   `a4-agnieszka-trusted` or `a4-agnieszka-tricked`), then a `reading` step: the **sealed contract** (a copy, 25
   years old, „…podpisał Pan na Zamku…”, legal register; the Round 1 reading `a4-r-contract-01` may be reused or a
   fuller copy written). The ledger is eight jars short; the jars are the castle's and only Bertold may count them.
   Ends part 1: `onComplete.setFlags: ["a4-contract-read"]`. Round 7 picks up (the lighthouse, the letter, Sroka).

**Side quests (3 variants each, like Area 3's a3-q6 / a3-q7: the listening content changes per run).**
- **`a4-q6` „Nowy latarnik”** (harbour master, after a4-q1): the stranger takes the keeper's job, two grosze a night.
  Step 1, a `listen` step: the harbour master's terms (variants: the oil, the stair, the hours; reported speech
  of what the old keeper used to do). Step 2, a `haggle` step `a4-h-lantern` with the chandler: a storm lantern,
  because the tower's lamp „gaśnie”. Step 3, back to the harbour master. `onComplete.setFlags:
  ["a4-keeper-hired"]`: Round 7's night in the tower starts from it (the key, the oil, the lantern: the fire the
  old keeper lacked).
- **`a4-q7` „Na złe noce”** (the keeper's widow or Bartek's wife; after relic stage 2 if the widow, else after
  a4-q1): what the keeper carried „on bad nights”: iron and amber. Step 1, a `listen` step (variants: the widow's
  memory, Bartek's wife's fear, old Gertruda's advice). Step 2, a `haggle` step `a4-h-iron` with the old fisherman
  (the iron gaff). Step 3, a `haggle` step `a4-h-amber` with the amber seller (the amber charm, „for memory”).
  Step 4, Bartek on the beach: he knows the stranger's face but not the word for it (a short, sad `listen`). The
  player keeps both items (the bosak is an iron weapon, the amulet a charm); the haggles' prices are in Round 5.

**Use these facts** (the lists under "Facts fixed by bank A/B/C" below): Agnieszka and the archive rule (a4-q2,
a4-q5); the eight missing jars and the elder's order about counting (a4-q5); the torch signal, the dune watch and
the silent fisherwoman (a4-q4); Wendt vs the harbour master, his quiet men, the six sailors and the jars (a4-q3,
a4-q4); the keeper job, the key and the oil (a4-q6); iron, amber and fire, the keeper's last night (a4-q7, with
Round 5's relic thread: Marta braided the cord, the widow lost the heart, the ghost lacked fire); late October and
St Martin's (a4-q1); Bartek, Zośka and Tomek, the forgetting of faces (a4-q7, NPC chatter). Keep Round 7's secrets:
no letter turning, no forgery, no Racibor; Sroka may be uneasy around Bertold, nothing more.

**Facts fixed by bank A (Round 2), for the story quests and NPCs.** Build on them; don't contradict them:
- **The scribe Bertold's servant is Agnieszka** (who-003): she calls him „panie pisarzu”, he says *ty*.
- **The smugglers' signal:** a torch waved three times on the dune, a pause, then once more; only then do the boats
  go out. In mist they can't see it, so they wait for the next night (detail-006). Good for an overheard plan or a
  night watch on the dunes.
- **Klaus Wendt is hiring two men „who can keep quiet”** (*którzy umieją milczeć*) for a voyage north on the
  „Święta Gertruda”, and tells talkers not to bother coming (crier-005). A way aboard, or a way to the jars.
- **The counting house's ledger is eight jars short:** forty jars arrived this year, thirty-two are written down
  (number-006).
- **Late October:** St Martin's is about two weeks away (crier-003), so the port's closure is close and Lübeck's
  merchants are in a hurry. Weather, light and talk should fit late autumn.
- Also from bank A: when the bought evening officer is off, a young honest one stands in, and the smugglers wait
  for the old one to come back (gist-004); the old keeper said the light had gone out before, but only for a moment
  (detail-005); Marta, an old amber gatherer (could be Round 6's amber gatherer); Józef, a widow's drowned husband
  (tone-004).

**Facts fixed by bank B (Round 3).** Build on these too:
- **Bertold lets nobody into the archive while he's out, not even the counting house's elder** (*starszy kantoru*);
  Agnieszka has her orders (detail-009). Getting into the archive needs Bertold, his absence plus a trick, or her.
- **The counting house's elder told Bertold the jars are the castle's, must not be opened, and only Bertold may
  count them** (notSaid-007). The Lübeck merchant's ledger says forty, Bertold's thirty-two (notSaid-008).
- **Foreign merchants still in port after St Martin's stay until Candlemas and pay double mooring** (crier-007):
  the merchant's hurry; a lever in a haggle or a side quest.
- **Scales are checked on the first Monday of the month** (crier-009); weighing on an unchecked scale is fined.
- **The harbour master knows about the torch signals** seen the night the light went out, and calls on whoever gave
  them to come forward (crier-008). An old man saw the signal that night (detail-012).
- **A fisherwoman saw a boat that night and didn't tell the customs officer**, who asked only about a light
  (detail-010). A witness for Round 6.
- **Bartek, a fisherman who is losing words**, not just names (gist-010): he couldn't say „sieć”. The village is
  forgetting ordinary words now; a son no longer knows his mother (tone-009).
- Also from bank B: Gertruda smokes with alder and a little juniper, never pine (gist-009), and smoked the counting
  house's herring in three hours because a merchant was in a hurry (detail-011); the Lübeck merchant speaks broken
  Polish (voice `man-deep`).

**Facts fixed by bank C (Round 4).** The lighthouse and the coast at night:
- **The keeper's death:** found in the morning on the tower stairs, halfway up, an iron bar in his hand, the lamp
  above cold, the door locked from the inside (notSaid-012). On his last night he lit the light twice, because it went
  out twice (detail-014). He kept the light thirty years and burned two jugs of oil a night (number-013). This fits the
  Round 1 keeper's log (his wife brings him an iron bar). Round 7's approach and aftermath should match it.
- **The harbour master keeps the tower key and five nights' oil** (gist-015, number-013): he locked the tower right
  after the funeral. Getting in means his key, his trust or his new keeper.
- **He is hiring a new keeper at two grosze a night;** cowards needn't apply (crier-011). **A quest seed:** the
  stranger takes the job, which brings the key, the oil and the night in the tower before Smętek.
- **A night watch walks the dunes,** changing at nine, at midnight and at three (number-015); whoever meets a watchman
  must stop and say who he is (crier-010). Useful for a night scene on the dunes (the torch signal, bank A).
- **Whistling on the quay after dark is banned,** at the fishermen's request (crier-012; whistling calls the wind).
- **Wendt says he has the counting house's permission to sail at night; the harbour master refuses** („Kantor rządzi
  w kantorze. W porcie rządzę ja.”, who-015). The harbour master is not the counting house's man.
- **The innkeeper saw six sailors carry jars aboard the „Święta Gertruda” by night;** one said „do wieży” and another
  told him to shut up (notSaid-011). The innkeeper „never hears anything”, which is why he's still alive (tone-012).
- **Zośka and Tomek's wedding is put off till spring,** because Tomek can't remember when he proposed (gist-016).
- Also from bank C: three people followed the singing from the spit this month and two came back, without their
  names (crier-013, sequence-012); a tall wet figure was seen on the locked gallery after midnight (detail-017); the
  forgetting has reached faces (gist-014) and Bartek forgets his own boat (who-014). Sea beliefs used: iron nails
  and an iron knife, a lit lamp in the window against the utopce, amber in the pocket „for memory” (the game's own),
  never whistling at sea. The priest is voice `old-man`, the harbour master `guard`, Wendt `man-deep`.

### Round 7: story quests, part 2
Smętek's lighthouse (the boss fight is Claude Code's; write the approach and the aftermath), **the letter turns**
(a quest whose step reads the letter; `onComplete.setFlags: ["a4-letter-turns"]`), **Sroka's confession** (a `choice`
step: options set `a4-sroka-forgiven` / `a4-sroka-sent-away`; her lines differ after each), and the act ending
(the road south; next: Powrót). Campfire talks: **3 new for Sroka** (after the confession only if forgiven: use
`when` flags as in campfire.json), **2 new for Jan** (the sea; Kasia).

### Round 7 in detail: story quests part 2, Sroka's confession, the act ending, campfire talks
Files: **add** to `content/area4/quests.json` (quests `a4-q8`…`a4-q11`, line ids `a4-q<N>-NN`), `content/area4/npcs.json`
(new lines with `when` on the Round 7 flags; one new NPC at most) and `content/campfire.json` (3 Sroka talks, 2 Jan
talks). Same shapes as Round 6. Early B2; fast lines at 1.1× (`"pace": "fast"`) for Sroka and the quay, never for
Smętek (he is slow and heavy: let his lines breathe). Rewards like Round 6's story quests (20–30 gr, 80–110 xp);
the boss pays its own loot, so a4-q8 can pay less. Everything `"reviewed": false`.

**Code ready on main (2026-12-25), so write these straight into the JSON:**
- Step lines may carry `"when": {"flag": …}` / `{"flagNot": …}` (same shape as NPC lines): only the holding lines play.
- Step kind `"letter"` (`title`, optional `narration`/`narrationEn`, `flag`): opens the letter (L) and sets the flag.
- Choice option `"leaveParty": ["sroka"]` on the send-away option (`a4-sroka-sent-away`).
- Step field `"fight": "boss-smetek"` on a4-q8's lamp step: when that step's talk/listen panel closes, the fight
  starts; winning finishes the step (losing replays it). Smętek is `boss-smetek` in `content/enemies.json`;
  give him a `defeatLine` there (`{voice: "creature", text, en, _note}`, like the Wodnik's) for what he says as he falls.
- Gate: `content/area4/gate.json` `requires.flags` becomes `["a4-smetek-defeated", "a4-act-done"]`, and drop
  `a4-smetek-defeated` from the story path's `awaited` (Claude Code does this on merge if you don't).

**What Round 6 left set (flags the player may have now).** Use them in `when` lines; never require the optional ones:
- `a4-contract-read` (a4-q5, story: always set before Round 7 starts).
- `a4-signal-seen` (a4-q4, story: always set).
- `a4-agnieszka-trusted` **or** `a4-agnieszka-tricked` (a4-q5's choice: exactly one of them).
- `a4-keeper-hired` (side quest a4-q6: optional). With it the player holds the **storm lantern** (`latarnia-sztormowa`).
- `a4-bartek-helped` (side quest a4-q7: optional). With it the player holds the **iron gaff** (`bosak`) and the
  **amber amulet** (`bursztynowy-amulet`).
- From the relic thread (Round 5): the player may or may not hold **Bursztynowe serce** (`bursztynowe-serce`).

**New details fixed by Round 6** (PR #17; build on them, don't contradict them):
- The customs officer volunteered an evening alibi nobody asked for („wieczorem to ja śpię”), and Bertold noticed.
- **Twelve jars per drop**, left on a flat stone by the northern rocks „dla pana na wieży”; nobody goes ashore.
- **The tower stair has 123 steps, and the 13th creaks** (the old keeper told everyone to step over it); the door
  at the bottom is locked **from the inside**, always.
- The old keeper's rules: two jugs of oil a night; **never top up a hot lamp**; light at dusk, put out at dawn;
  the worst hours are after midnight; **no sleep before three** („po trzeciej morze się uspokaja”).
- **Agnieszka's shawl** is from Lübeck; Bertold brought it to her (Sroka's trick praised it).
- The dune watchman who let them pass: „Następny nie będzie taki miły.”
- Also: the original contract adds two clauses to the Round 1 copy (only the scribe may count the jars; for every
  missing jar the castle takes „to, czego zamek zażąda”), and the lord's signature lies under a drop of red wax.
  Two of Wendt's men no longer remember their wives' names (the log, day 14). The amber seller knows Sroka „but
  nobody remembers where from”.

**Places for Round 7** (wybrzeze; checked walkable):
- The beach below the spit: (40, 20). The spit itself: (39–41, 22–23); the keeper's ghost (relic stage 3) stands
  at (39, 22).
- The lighthouse door: (40, 24). Inside (the tower's foot, the stair and the lamp are one room on the map):
  just inside the door (40, 25); the foot of the stair (38, 26); the lamp at the back (40, 28); Smętek comes up
  from the sea side, (42, 26). A step's `at` can be any of these.
- The beach at dawn for the confession: (30, 17) (Bartek's stretch of sand, near the water), or the kapliczka on
  the road (24, 11).

**Story quests (part 2, in order).**
1. **`a4-q8` „Latarnia”** (the harbour master; `requires.flags: ["a4-contract-read"]`). The approach, the fight,
   the aftermath.
   - *The key* (`talk`, a4-kapitan-portu): after the contract he trusts the kantor even less; the light must burn
     before St Martin's or ships will break on the spit. **If `a4-keeper-hired`**, he hands his new keeper the key
     and repeats one rule; **otherwise** he hires the stranger on the spot, in two sentences, and hands it over.
     New in code: a step **line** may carry `when` (same shape as NPC `when`: `{ "flag": … }` / `{ "flagNot": … }`);
     it plays only if it holds. Write both versions this way.
   - *The spit at dusk* (`listen`, `at` wybrzeze (40, 20)): singing from the spit (bank C: three followed it this
     month, two came back without their names); Sroka, fast and nervous; the wind.
   - *The door and the stair* (`listen`, `at` (40, 25)): lock the door from the inside (the old keeper's rule; and
     the way he was found); count the stair (123, the 13th creaks: someone forgets to step over it).
   - *The lamp* (`listen`, `at` (40, 28)): lighting it; the old lamp goes out at the first gust. **If
     `a4-keeper-hired`** (line `when`): the storm lantern holds the flame: „the fire the keeper lacked”. Then
     **Smętek speaks** (voice `creature`, slow, never fast; 3–4 lines): he wants names, he takes what the sea is
     owed; a hint that the stranger is a strange catch (his name is missing, not taken: „Ty nie masz czego mi
     oddać.” or similar; no explanation). He is weak to light, iron and amber: let one line show he flinches from
     the flame or the amber. **Claude Code**: the boss fight starts when this step closes (defeatFlag
     `a4-smetek-defeated`); the storm lantern, the gaff and the amulet help in the fight (code side).
   - *Aftermath* (`listen`, `at` (40, 28)), after the fight: the light burns; far out a ship turns away from the
     rocks; the cold goes out of the room. Sroka is quiet for once. A small sign that something is given back (Bartek,
     or Wendt's men, or the two who came back from the singing: one word comes back, not everything).
   - `onComplete`: nothing new (the fight sets `a4-smetek-defeated`); `startQuests: ["a4-q9"]`.
2. **`a4-q9` „Zamek czeka”** (the letter turns; starts when a4-q8 completes). By the lit lamp, the player's letter
   reads differently. Steps:
   - A short `listen` (Sroka, then silence): she asks to see the letter, or notices him reading it, and stops talking
     mid-sentence. No confession yet.
   - **A `letter` step** (new in code: it opens the player's letter, sets `a4-letter-turns` as it opens, and the
     locked lines l14–l15 clear once their words are known: „Zamek czeka na ciebie, a jego pan dotrzymuje umów.
     Należysz do niego od dnia swoich narodzin.”). Write only the step's `id`, `title` and a one-line narration
     before it (`intro`: what the player sees: the light through the paper, words he hadn't been able to read).
   - A closing `listen`: Jan's reaction (a bark note in a `note`-style line if he is mute, or his halting voice
     with `when` `a2-jan-voice`) and Sroka's one line: she knows the hand („Znam ten charakter pisma.”), nothing
     more.
   - `onComplete.setFlags: ["a4-letter-turns"]` too (belt and braces); `startQuests: ["a4-q10"]`.
3. **`a4-q10` „Spowiedź Sroki”** (choice 4; starts when a4-q9 completes; plays at dawn on the beach (30, 17)).
   - A `listen` (Sroka, 5–7 lines, some fast but the key sentences at normal pace): **she forged the letter**, for
     money, paid by the castle's man (no name: „człowiek z zamku”, „zarządca”), to buy her brother out of the castle
     mines (sroka-03); she wrote a mother's words to a stranger abroad and never thought he'd come; she saw the
     **elders' names in the castle archive** when she was paid, and **one was Wojciech** (just the name: no „sołtys”,
     no explanation; the player knows a Wojciech). Reported speech fits (*Kazali mi, żebym…*, *Powiedział, że…*).
   - A `choice` step (as a4-q5's): **forgive her** (`a4-sroka-forgiven`) or **send her away**
     (`a4-sroka-sent-away`). 2–3 lines per option, hers different after each: forgiven, she promises something
     concrete (she'll open what she can in the castle); sent away, she goes without a scene („Wiedziałam, że tak
     będzie.”), maybe a last practical warning. **Claude Code** adds `leaveParty: ["sroka"]` for the sent-away
     option (code side; don't write it).
   - No rewards beyond xp. `startQuests: ["a4-q11"]`.
4. **`a4-q11` „Droga na południe”** (the act ending; starts when a4-q10 completes). The port after the light:
   - The harbour master (lines `when` on `a4-agnieszka-trusted` / `-tricked`: what he heard from the kantor; Bertold
     either knows a friend helped him or suspects a theft) and the way out: **the quay's land gate** to the road
     south, the gate „Próba fal” (his trial, Round 5).
   - One or two goodbyes on the coast (`talk`, short): Bartek's wife or Gertruda (a word come back), Agnieszka
     (`when` on her flag). The smugglers: one line from the innkeeper is enough („Szczupak wyjechał. Nic nie
     słyszałem.”).
   - Sroka's last line in the area **only** `when` `a4-sroka-forgiven`; if sent away she is gone (no lines).
   - `onComplete.setFlags: ["a4-act-done"]` (the gate needs it with `a4-smetek-defeated`). The road leads back
     towards the first village (**Powrót**, next brief): one line can say the mist is thicker to the south.

**NPC lines** (in `npcs.json`, `when` on the new flags): after `a4-smetek-defeated` the port and the village notice
the light (2–4 people, one line each); after `a4-letter-turns` nothing changes for NPCs (it's private). After
choice 4, the amber seller asks where Sroka went (`a4-sroka-sent-away`) or greets her again (`a4-sroka-forgiven`).

**Campfire talks** (`content/campfire.json`, in the existing shapes; ids continue: `sroka-07`…`sroka-09`,
`jan-10`, `jan-11`):
- **Sroka 07–09**, kind `listen`, voice `sroka`, all `when: { "flag": "a4-sroka-forgiven" }` (they never play if
  she was sent away). After the confession, so she can say what she couldn't before: her brother (a name, his age,
  what she'll do when he's out); how you write a mother's voice („synku” was the hardest word); what the archive
  room looked like (no more names than Wojciech). Answer language: Polish for 07, English for 08–09.
- **Jan 10–11**, kind `note` with `spoken` (`when` `a2-jan-voice`), as jan-07…09: **the sea** (he has never seen
  it; a new word for his list) and **Kasia** (she'd be afraid of the water; what he'll tell her). `when`:
  `{ "flag": "a4-contract-read" }` for jan-10 and `{ "flag": "a4-smetek-defeated" }` for jan-11.

**Fix-ups from Round 6** (small; return corrected entries in the same PR):
- **The player keeps the gaff and the amulet** (they're his gear), but `a4-zona-bartka-amb-03` says „Bartek nosi
  bursztyn na szyi” and `a4-bartek-amb-03` „Żelazo. Bursztyn. Pamiętam.” Reword both so Bartek only held them, or
  was shown them (e.g. he held the amber all evening and gave it back).
- `a4-rudy-amb-02` („Rudy jestem, bo rudy, a nie dlatego, że coś ukradłem”): the joke doesn't land, since *rudy*
  has no thief sense. Reword or replace.
- Placeholder names for the port shop's new items (`harpun` „Harpun”, `kord` „Kord”, `brygantyna` „Brygantyna”):
  confirm or rename (Round 8 can do it instead).

Keep for later: Racibor's name (Area 5); the player's name (Area 6); what the jars hold (never say it in Area 4).

### Round 8 (small): review and fill-ins
Attack names for the Area 4 enemies and Smętek, **Smętek's dying line** (`defeatLine`, voice `creature`, a hint), the
port shop's item names, labels for anything new. Return corrected entries only, with a note of what changed.

**Round 8 in detail (Claude Code, 2026-12-25, after merging Round 7).** Already done in Round 7: Smętek's dying line
and the port shop's item names (Harpun, Kord, Brygantyna kept). Files: `content/enemies.json`, `content/world.json`,
`content/area4/*.json`, `content/campfire.json`. Return corrected entries only; every change gets a `_note`.
1. **The Area 4 enemies** (content/enemies.json, written by Claude Code, Polish unreviewed). Confirm or replace each
   name and attack name, and keep them short (battle buttons). Their figures are already drawn: a drowned sailor in a
   striped shirt, Wendt's men with boat hooks, the sea topielica with kelp hair, the dune giant with a boulder, Smętek
   tall in a kelp coat with a crown of shells.
   - `morski-upior` „Morski upiór”: „Lodowaty uścisk”, „Słona fala”
   - `przemytnik` / `przemytnik-2` „Przemytnik” (they come in pairs on the dunes): „Hak”, „Rzut sieci”
   - `topielica-morska` „Topielica morska”: „Wciąga w toń”, „Pieśń z wody”
   - `stolem` „Stolem” (the elite): „Głaz”, „Tupnięcie”, „Ryk”
   - `boss-smetek` „Smętek”: „Zimna toń”, „Szept imion”, „Fala sztormowa”
   Is „Stolem” the right form for one giant (folk tales also have „stolemy”, plural)? Say so in the note.
2. **New label:** world.json `questLog.steps.letter` „List (L)” (the quest log's hint for a letter step). Confirm or
   replace; world.json is already `reviewed: true`, so only this key changes.
3. **Battle intros** (optional, one line each, voice `creature`, not more than 10 words): nothing is said when Smętek's
   fight starts after the lamp step, because his last line in the step („Zabierz to światło…”) leads in. Leave it
   unless the hand-over feels abrupt when you read the step again.
4. **Fill-ins from the playtest** (Claude Code adds them here if the two runs through a4-q8 to a4-q11 find any).
5. **Self-review of Rounds 6 and 7** against the checklist below: glossary forms that no longer match after the
   Round 7 fix-ups (a4-q6-06, a4-rudy-amb-02, a4-bartek-amb-03, a4-zona-bartka-amb-03, a4-q5-13). (Every flag a
   `when` reads is set somewhere: Claude Code checked this on merge.)

Rob decides, not the content session (listed in the PR #18 notes): „Jak się pisze matkę” (sroka-08); „synku” in
sroka-08 before the letter's last word unblurs; the archive in sroka-09 (Area 6 must match it); the 13th stair.

**After Area 4:** a separate brief for **Powrót** (the swallowed first village) and **Pamięć II** (playing Dobrawa).

---

## Checklist before returning (every round)
- [ ] Valid JSON; schema exactly as the model file; ids unique and prefixed `a4-`.
- [ ] Every Polish line has its English; voices only from: old-man, old-woman, man, man-deep, man-gruff, guard, woman,
  child, creature, crier, sroka.
- [ ] Every glossary `form` appears exactly in the lines or text.
- [ ] Questions need inference; the right answer isn't the only one sharing a keyword; wrong options plausible and close.
- [ ] Polish questions and options by default, a level below the lines; English only where this brief allows it.
- [ ] Fast lines (`pace: "fast"`) are natural connected speech, correct in writing, with a `keyPhrase`.
- [ ] Masculine forms for the player are fine; his name appears nowhere; Racibor's name is not spoken yet.
- [ ] Anything uncertain is in `_note` / `_notes`.
