# Brief: Area 5 „Góry” (the mountains), B2

**Agreed with Rob (2026-12-27): "go".** The decisions under "Decisions made in this brief" stand.

For the Polish content session. Like Area 4, Area 5 comes in **rounds**. For each round: write the files it names
straight into the repo, run `npm run check`, push a branch `content/area5-<round>` (e.g. `content/area5-r1`) and open
a pull request. In the PR, list anything you're unsure about and any check that fails. Claude Code reviews, merges,
voices the lines and builds the code side. Keep `"reviewed": false` everywhere. Rob says "next" between rounds.

**Checks that may fail, and that's fine:** a round can land before its map or a format marked "new" exists in code.
If a check fails *only* because of that, say so in the PR and leave it; Claude Code fixes it on merge. Anything else
that fails is yours to fix.

Read first:
- `docs/WORLD_PLAN.md`: §2 (the story; Mścisław in §2.4; clue table row 5), §3.2 (Area 5 row), §4.2 (Mścisław),
  §6 (monsters), §7 (B2), §10 (quests, row 5).
- `content/area1/README.md` and `content/area1/SIDE.md` (schemas).
- The Area 4 files in `content/area4/` (the closest models for every file below; copy their shape) and
  `docs/plans/polish-brief-area4.md` (formats `crier`, `number`, haggling, `pace: "fast"`; NPC `visibleWhen` /
  `positions`; steps with `at`, `when` lines, `fight`, `letter`, `choice`).
- `docs/plans/polish-brief-powrot.md` and `content/area4-powrot/` (what the player has just lived through) and
  `content/area4-pamiec2/memory.json` (the lullaby's first two stanzas).
- `content/campfire.json` (Jan's and Sroka's talks so far: sroka-03 and sroka-07 name her brother **Szymek**, in the
  mine under the castle).

---

## Area 5 in short
- **Where:** the road west out of the swallowed village (Powrót's `to-gory` exit) climbs into the **mountains**:
  a high valley with a **góral village** (wooden houses, a small wooden church, a kapliczka), the **summer pasture**
  above it (*hala*, the shepherds' hut *szałas*, the *baca* and his *juhasi*, sheep), pine forest and scree, and
  higher up the **castle's mine** in the mountainside and an **old forge** by its mouth. Above everything, the **high
  pass** (*przełęcz*) on the road to the castle. Name the village (*plausible, fictional, not a real place*).
- **When:** early winter. Late October was the coast; the first snow is on the pass, and the shepherds should have
  brought the sheep down weeks ago but haven't (the mist).
- **Look and sound:** white, granite, pine-black; snow; wind in the passes. Góral fiddles (Claude Code). Voices carry
  and **echo** off the rock (new line effect, below).
- **The player:** an outsider, **male**; masculine forms are fine. **Never his name**, never *synku*.
- **Party:** Jan (mute with bark notes, or short broken sentences if `a2-jan-voice`), **Sroka only if
  `a4-sroka-forgiven`**, and from a5-q3 **Mścisław**. Write anything that depends on who is there with `when`.

### Story beats (WORLD_PLAN §2, §10; clue table row 5). Hints, never explanations.
1. **Arrival.** The mist has reached the high valley, but thinly: the mountain people still talk, fast and in their
   own speech, and they distrust a lowlander (*ceper*: flag it if unsure). The sheep are still up on the pasture
   because the shepherds have stopped coming down: they can't remember the way, or the reason.
2. **The shepherds' stories** (dialect listening). The baca tells of the knights who sleep under the mountain and
   wake „gdy ziemia zamilknie” (when the land falls silent). He's been hearing a horse's hoofbeats from the rock at
   night. The land *is* silent.
3. **Waking Mścisław.** In a cave above the pasture, a hall of sleeping knights. **One** has woken: Mścisław, centuries
   old, archaic speech, who knows his own name and almost nothing else. He swears to ride with the stranger. His
   brothers-in-arms still sleep (his personal quest: will any of them wake, and what is waiting for).
4. **The forge inscriptions.** The old forge at the mine's mouth made the castle's ironwork. Its inscriptions (new
   format `inscription`, below) are worn; read with Mścisław, they name the lord who ordered the work: **Racibor**.
   This is the first time his name is spoken in the game.
5. **The castle's mine.** The miners work under the castle's seal. Everyone says Racibor **died 25 years ago**, of
   the plague year's grief; yet the mine's orders still come „z woli pana Racibora”, and the newest one is dated this
   autumn. Nobody can say who reads the reports.
6. **Mścisław remembers.** Near the mine, or at the cave, he recognises the old signs of **Czarnobóg's priests**
   („Takie znaki ryli kapłani Czarnoboga, nim nas tu położono.”, a model line: write your own). No explanation.
7. **Cold iron.** The **Żmij** (a dragon-serpent of the mountain) sits on the pass and has closed the castle road. He
   is weak to **the spear and cold iron**: the forge quest makes a spearhead the old way (forged cold, or quenched
   in snow-water: flag the lore; Rob doesn't need it accurate, only the Polish).
8. **The blizzard pass and the act ending.** The Żmij falls; a blizzard on the pass; at the top, the road down to the
   castle. The cliffhanger: **Racibor's name** on something fresh (a seal, a waymark, an order in the snow), so the
   player knows the dead man is still giving orders. The relic **Ostroga rycerza** (the verse of the oath) and the
   gate **„Próba echa”** (dialect) close the area.

**Clue B (who am I), row 5:**
- **More of the lullaby:** an old woman of the village (a *gaździna*) hums the same tune and knows a **third stanza**
  (see "Decisions").
- Mścisław, after a few days: „Twoja mowa ma tutejszy zaśpiew.” ("You speak with a local lilt.") The player's
  Polish sounds like it belongs here. No one explains it.

### Decisions made in this brief (Rob: change any of them before Round 1)
1. **The lullaby is a mountain tune.** Dobrawa's mother came from these mountains; the gaździna knows the lullaby's
   first stanzas and a third one the player hasn't heard, but not the last: „ostatnią zwrotkę każda matka układa
   sama” (each mother makes up the last verse herself). That keeps the name-verse Dobrawa's alone (Area 6) and gives
   Mścisław's „tutejszy zaśpiew” a reason. Nobody says Dobrawa's name here.
2. **The mine is the castle's mine, the one Szymek is in.** He is **not** freed in Area 5 (that stays Area 6, where
   Sroka's choice-4 payoff lives). If `a4-sroka-forgiven`, one side quest finds his trace: a miner who knows him and
   says he was taken „wyżej”, up to the castle workings. If Sroka was sent away, the same miner mentions „a girl who
   asked about a boy”, one line.
3. **Mścisław joins in a5-q3 and stays.** The party can then be four (you, Jan, Sroka, Mścisław); Claude Code decides
   whether battles field all four or the player picks two at a kapliczka. Content doesn't depend on it.
4. **Racibor's name is spoken from a5-q4 on, never before.** Earlier lines still say „pan na zamku” or „kasztelan”.
5. **No big choice in Area 5** (WORLD_PLAN has none). Small, flag-only reactions are fine.
6. **Names of the dead** (WORLD_PLAN §5.4) aren't built yet; this brief leaves them out.

### Monsters
- Battle enemies (no language; Claude Code does the numbers and the art): new **Niedźwiedź** (bear), **Zbójnik górski**
  (mountain bandit; they come in pairs), **Halny** (the warm wind as a creature); returning **Stolem górski** (a
  mountain version of Area 4's elite); boss **Żmij** (weak to spear and cold iron: a reading should hint it).
- Speaking creatures (listening duels): new **Wiła** (a mountain spirit, beautiful and vain) and **Bebok** (the
  bogeyman children are threatened with); returning **Płanetnik**, **Latawiec** and **Dziwożona** (same ids as before,
  harder, new lines: „Znowu ty?…”). WORLD_PLAN gives Area 5 two new creatures, not three; that's fine.

---

## Language: B2 (WORLD_PLAN §7)
**A step from Area 4, not a jump.** Area 4 was early B2; Area 5 is B2. One new difficulty per item, as before
(fast **or** dialect **or** an archaic form **or** a hard inference), glossaries still generous. Sentences may be
a little longer than in Area 4.
- **Grammar in focus:**
  - **Diminutives:** forms (*-ek, -ka, -eczek, -uszek, -enka*) and what they do (affection, smallness, politeness,
    irony: *Chodź no, synek, na chwileczkę* vs a sneering *panieneczka*). Recognition and meaning, not production.
  - **Colloquial speech:** particles and fillers (*no, przecież, chyba, niby, weź*), ellipsis, tag questions.
  - **Góral dialect, for recognition** (below).
  - **Archaic forms** in Mścisław's speech (below).
  - Review: aspect, cases (the inscriptions turn on them), reported speech, Pan/Pani.
- **Listening style:** fast lines (`"pace": "fast"`) are now **1.15×** (Claude Code renders them); the village and
  the pasture talk fast, the miners slower and tired. Echo off the rock on some lines (below).
- **Answer language:** Polish questions and options **by default**, a level below the lines. English only for the
  first ~10 dialect items and the first 4 inscriptions, and for difficulty-3 items whose Polish options would give the
  answer away. Mark which in `_note`.
- **Readings:** 300–400 words (notices shorter): **chronicles and oaths** (WORLD_PLAN §7), the mine's orders and
  reports, a shepherd's tally, a forge ledger, the old knights' oath, a legend of the sleeping knights, a bestiary
  page on the Żmij.

### Words Area 5 must teach (the letter)
Each of these lemmas must appear in at least one Area 5 glossary with `base` **exactly** as written:
**ocalać / ocalić, mowa, dotrzymywać / dotrzymać.**

### Góral dialect (for recognition; the gate „Próba echa” tests it)
The player meets dialect to **understand** it, never to produce it. Keep it **light and readable**:
- **Words first:** *baca, juhas, gazda, gaździna, hala, szałas, ciupaga, ceper, hej, kie* (when), *kany* (where),
  *downo* (long ago), *telo* (so much): only words you're sure of; flag any you're not.
- **A few sound changes in spelling**, used sparingly and consistently, only where you're confident they belong to
  Podhale speech (flag each kind you use in `_notes` once). No heavy phonetic spelling: the TTS voices read standard
  Polish, and a word spelled too far from the standard comes out garbled.
- **Every dialect line gets `standard`** (new, below): the same line in standard Polish. Glossaries give the dialect
  form as `form` and the standard lemma as `base`.
- Dialect is for the villagers, the shepherds and the guide. Not for the miners (from all over), Mścisław or the
  party.

### Mścisław's speech
Archaic, formal, slow: *waść / waćpan, azali, jeno, rzec / rzekł, onegdaj, wżdy, iż, albowiem, przeto, niechaj*,
the old vocative *Panie*, inverted word order. **Recognition only**, and never more than one or two archaic forms in
a line, so the line stays understandable. Never fast. Every archaic line gets `standard` too. He never says the
player's name (he doesn't know it) and calls him *młodzieńcze* or *waść*. Voice **`mscislaw`** (**built 2026-12-27**:
a deep, slow, declaiming voice, lower than `man-deep` and `old-man`).

### New, to build before the rounds that use them (Claude Code)
1. **`"standard"` on a line** (**built 2026-12-27**): the same line in standard Polish, shown with the transcript after the
   answer, under the label „W polszczyźnie ogólnej:” (world.json `dialogue.standard`), in bank items, quest and
   campfire transcripts, the gate and creature duels. For dialect and archaic lines. The check
   (scripts/audio/lines.test.mjs) refuses a `standard` that is empty or the same as the text; tag dialect lines
   `"dialect"` in the item's `tags` so Round 8 can find them.
2. **`"echo": "mountain"` on a line** (**built 2026-12-27**; about 3 s of echo tail added): the line plays with a long echo off the rock, the last words
   coming back fainter twice. For the pasture, the pass and the gate. Never on a fast line or a dictation line (the check refuses both).
3. **Format `inscription`** (before Round 5; file `content/area5/inscriptions.json`): a short carved text (1–3
   lines, 10–25 words) with **2–4 worn endings** marked `{1}`, `{2}`…; for each gap, 3–4 options that differ only in
   the ending (case, number, gender). When all gaps are filled right, the voice (usually `mscislaw`) **reads the
   whole inscription aloud**. Shape (an example to show the fields; write your own text):
   ```json
   {
     "id": "a5-i-001",
     "title": "Na kowadle",
     "text": "Kuto w kuźni pod przełęcz{1} na rozkaz pan{2} z zamku.",
     "gaps": [
       { "options": ["ą", "y", "ę", "o"], "answer": "ą", "why": "pod + instrumental (location): pod przełęczą." },
       { "options": ["a", "u", "em", "ie"], "answer": "a", "why": "na rozkaz + genitive: pana." }
     ],
     "en": "Forged in the forge below the pass, by order of the lord of the castle.",
     "voice": "mscislaw",
     "glossary": [{ "form": "Kuto", "base": "kuć", "english": "to forge (impersonal past: it was forged)" }],
     "difficulty": 2, "lang": "pl", "reviewed": false
   }
   ```
   The `why` is English (it explains the case). The archaic flavour belongs to the words; the endings stay
   standard. Only one option per gap may fit: check each against the whole line.
   **Built 2026-12-27.** The file is `{ "inscriptions": [ … ] }`. `npm run check` refuses: marks not {1}…{n} once each
   in order, a gap with no word start before it (`{1}` must sit at the end of a word: an ending, not a whole word),
   2–4 gaps, 3–4 distinct options with the answer among them, an empty `why`, under 10 or over 25 words (counted with
   the answers in), an unknown voice. The panel shows each option as the whole word (stem + ending); wrong picks are
   struck out; once all are right the voice reads the whole text, then the English, the `why`s and the glossary show
   (the glossary only after solving, so don't put a gapped word's ending in its `form` and expect it hidden before).
   Two ways to place one: a quest step `{ "id": "…", "kind": "inscription", "inscription": "a5-i-001", "at": {map,x,y} }`
   (optional `npc` + `lines` play first, e.g. Mścisław), done when solved, a wrong ending costs the perfect bonus; or
   the inscription's own `"at": {map,x,y}` (the cave, the mine's mouth, the waymark): readable any time, and its
   optional `"rewards": { "xp": …, "money": … }` pay the first time. A quest step's inscription has no `at`.
   Reading one sets the flag `inscription:<id>` (usable in `when`).

---

## Rounds

### Round 1: readings (12–15) + speaking creatures
- `content/area5/readings.json` (shape of Area 4's): the **legend of the sleeping knights** (a chronicle's retelling:
  they sleep under the mountain until the land falls silent), the **knights' oath** (old register; this is the
  relic's theme: an oath kept), 2–3 **mine documents** (an order „z woli pana” whose signature is not written out
  yet, a report on output, a list of workers by number, not name), a **shepherd's tally** or the baca's notice
  about the sheep, a **forge ledger** (old, the castle's work), village notices (snow on the pass, a bear seen, the
  church), a letter from the village to the castle never answered, a **bestiary page on the Żmij** (hint: spear and
  cold iron; „żelaza, co ognia nie widziało”, if you can make that work).
- `content/area5/creatures.json`: **Wiła**, **Bebok** (new); **Płanetnik**, **Latawiec**, **Dziwożona** (returning:
  new items at B2, new lines). 5–6 items each, the formats of Area 4's creatures. Dialect may appear in the Wiła's
  items (she's a spirit of these mountains), with `standard`. One item may carry a clue (the Wiła has heard the tune a
  woman hums in the village, and laughs that it has no last verse).
- Racibor's name appears nowhere in Round 1 (the inscriptions are Round 5/6).

### Built for Round 2 (Claude Code, 2026-12-27, after merging Round 1, PR #24)
Write these straight into bank A; all are on main:
- **`"echo": "mountain"`** on a line: the voice stays clear, and the rock gives the end of the line back twice, later
  and fainter (about 3 s of tail). For the pasture, the pass, calls across the valley. **Never** on a `pace: "fast"`
  line or in a dictation item: `npm run check` refuses both. Keep echo items at difficulty 1–2.
- **`"standard"`** on a line: shown under the transcript after the answer (label „W polszczyźnie ogólnej:”) in
  bank items, creature duels, quests, campfire talks and the gate. It must differ from the line's text (checked).
- **Fast lines** in `content/area5/` play at **1.15×** automatically (the Latawiec's nine did).
- **Placeholder maps** `gory` and `przelecz` exist (in `mapAreas`, area 5), with 2 + 1 creature slots and the notice
  board on `gory` at (33, 13). They're rough until the painted maps; the Places table comes before Round 5.
- **Rematches:** once bank A lands, a creature rematch in Area 5 draws from it (the test that waited for it now runs).
- Voice `mscislaw` exists, but he hasn't woken yet: keep him for bank C, as the brief says.

**The Wiła's dialect lines, voiced.** Whisper (a standard-Polish recogniser, so not a judge of dialect) heard every
standard word right. Its dialect slips, for Rob to check by ear: „Jo mu” heard as „Jemu”, „godo” as „go do”,
„Downo” as „Dawno”, „uciekł” as „ucieku”; „ino się” and „mi gra do rana” ran together. Nothing needs respelling
yet; if Rob hears a word garbled, respell it in standard spelling and keep the dialect in the word choice instead.

**Facts fixed by Round 1** (build on them; don't contradict them):
- The village is **Zaturnie**; the wooden church is **św. Mikołaja**, the priest **ksiądz Błażej**.
- The knights' oath had a hundred names; ninety-nine can't be read any more; **Mścisław's** is the one left.
- The lord's name was **ordered filed off** all the castle's ironwork; the smith took off „only as much as I had
  to” (the forge inscriptions, Round 5). The lord „died in the plague year”; the castle sends money for his
  anniversary Mass with a note: „Prosimy nie modlić się za pana. Nie ma takiej potrzeby.”
- The forge ledger mentions **the lord's daughter** once (iron roses; a small coffin ordered, then cancelled after
  three days, the spring the bells stopped). Nobody comments on it; don't explain it.
- **Cold iron** is a stone that fell from the sky, workable without fire; it lies behind the smith's anvil.
- **Humming protects:** the castle bans it in the mine; a grandmother hums all the way to the pasture and back.
- In the mine men are called by number; **number 58** (Szymek) is crossed off the list without a reason.
- Advent: Rorate Masses on Wednesdays and Fridays, wax for two weeks only; the sheep are still on the hala.
- Dialect conventions (keep them): kie, ino, telo, ni, godać; a → o in jo, godo, mo, downo; cz, sz, ż → c, s, z.

### Rounds 2–4: the listening bank (≈165 items in 3 files: `content/area5/listening/a.json`, `b.json`, `c.json`)
Same shape and id pattern as Area 4's (`a5-l-<format>-NNN`, numbering on from bank to bank). All existing formats at
B2, including `crier` (the village crier or the mine's overseer reading orders) and `number` (sheep counts, wages,
the hours of the shifts, distances to the pass).
- **Mix (60 / 55 / 50):** like Area 4's banks, about 12 × difficulty 1, 30 × 2, the rest 3; at least 18 overheard
  items (2–3 voices) per bank.
- **Fast lines:** about 14 items per bank (1.15×), difficulty 1–2 only; never a fast dictation in a bank.
- **Dialect:** about 12 items per bank carry dialect lines (with `standard`). Bank A's first 10 dialect items keep
  English questions and options; after that, Polish. Dialect and fast never in the same item.
- **Diminutives (5+ per bank):** `tone` and `who` items where the answer turns on what a diminutive does (warm,
  mocking, a child's word, a grown man fussing over a lamb).
- **Mountain echo:** about 6 items per bank use `"echo": "mountain"` (bank B onwards, once it's built), all
  difficulty 1–2.
- **Topics, spread across the banks:** the pasture and the sheep (the baca, the juhasi, cheese-making, counting
  sheep, the sheep that should have come down); the village (the wooden church, a wedding, the crier, the inn);
  weather (snow, the halny wind and what it does to people's tempers, avalanches, the pass closing); bears and
  bandits; the mine (shifts, the overseer, accidents, wages paid late, the seal on the orders, men who forget their
  way home); the old forge and its cold anvil; the sleeping knights (hoofbeats from the rock, a light in the cave);
  the mist reaching the valley.
- **Story hints, a notch stronger each bank:** A: the sheep not coming down, the hoofbeats, the mine's seal.
  B: the knights' legend in more detail, an order from the castle dated this autumn, a miner who can't remember his
  own village. C: someone who swears the old lord is dead „od ćwierć wieku”, someone else who says „a kto w takim
  razie podpisuje?” and is hushed. **Racibor's name only from bank C, and only if Round 1's readings haven't
  already spent the reveal**: safer to leave it out of the banks entirely and keep it for a5-q4.
- **Voices:** old-man, old-woman, man, man-deep, man-gruff, guard, woman, child, crier, sroka (only if she speaks:
  2–3 items per bank, never for content she couldn't know), and `mscislaw` once he has woken (bank C: 3–4 items, in
  which he comments on what he hears, archaic, with `standard`). No creature voice in the banks.
- `_notes` per bank: the counts, the fast / dialect / English items and any new facts you fix (later rounds build
  on them, as in Area 4).

### Places (Area 5 maps: Claude Code builds them before Round 5 and fills in this table)
Two maps, about 48 × 30 each, joined at the mine:
- **`gory`**: the valley and the pasture. Arrival from Powrót on the east edge; the góral village (houses, the wooden
  church, the inn, the kapliczka, the crier's spot); the path up to the **hala** and the **szałas**; the **cave of
  the sleeping knights** above the pasture; the gaździna's house.
- **`przelecz`**: the mine's mouth and the **old forge**, the miners' huts, the scree and the switchbacks up to the
  **pass**, the Żmij's ledge, the road down to the castle on the far edge (closed until the gate).
Tiles for NPCs, creature slots, chests and steps' `at` come here, as in Area 4's places table.

### Round 5: gate, relic, chests, haggles, inscriptions
- `content/area5/gate.json` „Próba echa” (id `a5-gate`, level `B2`, 36 items): the **old guide** at the foot of the
  pass (voice `old-man`) won't take the stranger over to the castle until he can follow the mountain's speech.
  `requires.flags: ["a5-zmij-defeated", "a5-act-done"]`. Items: 16 listening (8 dialect with `standard`, 4 echo,
  4 fast), 8 dictation (4 short fast or echo, ≤ 8 words, standard Polish only), 4 number, 4 vocab (incl. *ocalić,
  mowa, dotrzymać*), 4 grammar (diminutives, archaic forms to recognise, a case). **Draw 10:** 5 listening,
  2 dictation, 1 number, 1 vocab, 1 grammar; pass at 8. Pass and fail lines for the guide. Rewards a little above
  Area 4's.
- `content/area5/relic.json` „Ostroga rycerza” (the verse of the **oath**; item `ostroga-rycerza`, stage items in
  `content/area5/listening/relic.json`, 6 per stage). The verse: four trochaic lines of eight syllables, AABB, the
  oath and light only, no story. Opens on arrival. Three stages (a suggestion):
  1. a **shepherd boy** who found a silver spur on the scree (voice `child`; fast, excited; difficulty [1, 2]);
  2. the **gaździna**, who knows whose it was by the old stories (voice `old-woman`, dialect; [2, 2]);
  3. a **sleeping knight** in the cave who murmurs in his sleep (voice `mscislaw` or `man-deep`, rendered distant
     like Powrót's oldest echo; [2, 3]). He gives the spur back „bo słowa dotrzymał” (or similar); a hint at the Żmij.
- `content/area5/chests.json`: 3 whisper-locked chests (on the pasture, in the mine, by the pass), a new lock (a
  shepherd's chest, or a miner's iron box), loot a little above Area 4's.
- `content/area5/haggles.json`: 2–3 haggles, `use: "quest"`: a **sheepskin coat** for the blizzard (from a gazda),
  a **spear shaft** of ash (from a woodcutter or the baca), **rope and crampons** for the pass (from a miner). Prices
  a little higher than Area 4's; Claude Code adds the items.
- `content/area5/inscriptions.json`: **8 inscriptions** (format above): 4 at the old forge (one names **Racibor**:
  used by a5-q4; difficulty rising), 2 in the cave (the knights' names; old, simple), 1 at the mine's mouth, 1 on a
  waymark on the pass (the act ending's cliffhanger can reuse it).

### Round 6: story quests, part 1 + the mountain people
NPCs (8–10): the baca, a juhas, the gaździna, the village crier, the innkeeper, the priest of the wooden church, the
mine's overseer, a miner who knows Szymek, the old smith's widow (who has the forge key), a **shop** NPC and the
**skarbiec** branch. Story quests `a5-q1`…`a5-q5`, line ids `a5-q<N>-NN`:
1. **`a5-q1`** arrival (starts on entering `gory`): stares, dialect, the crier's news (the pass, the sheep, the mine
   hiring), and Jan's bark note or Sroka's comment on the speech.
2. **`a5-q2`** the shepherds' stories: up to the szałas; the baca's legend of the sleeping knights (dialect; a
   `listen` step with `standard` lines); the hoofbeats at night; a night watch on the hala.
3. **`a5-q3`** waking Mścisław: the cave; he wakes (archaic; slow; 5–7 lines); who rules now, how long he slept,
   what silence means; **he swears to ride with the stranger** (a short oath, which the relic's verse later echoes).
   `onComplete.joinParty: ["mscislaw"]` (already in the engine, as Jan's and Sroka's joins; Claude Code adds his
   companions.json entry).
4. **`a5-q4`** the forge inscriptions: the smith's widow and the key; the forge; two or three `inscription` steps
   (new step kind, naming an inscription id); the last one names **Racibor**. Mścisław reads it; the miners' and the
   widow's reactions („Racibor nie żyje od ćwierć wieku.”). `setFlags: ["a5-racibor-named"]`.
5. **`a5-q5`** the castle's mine: the overseer (formal, reported speech of the castle's orders); the order dated this
   autumn, a `reading` step; men who forget their way home. Ends part 1: `setFlags: ["a5-mine-seen"]`.
Side quests (3 variants each): the baca's lost sheep (counting, `number`; dialect), and **Szymek's trace** (only
`when` `a4-sroka-forgiven` as written in Decisions 2; the miner who knows him; a `haggle` for the rope).

### Round 7: story quests, part 2 + campfire talks
1. **`a5-q6`** cold iron: the forge quest (the spearhead for the Żmij; the old smith's way, as Mścisław remembers
   it; a `haggle` for the ash shaft). Mścisław recognises **Czarnobóg's priests' signs** here or at the mine.
2. **`a5-q7`** the Żmij: the approach up the pass (echo lines, the wind), the Żmij speaks (voice `creature`, slow,
   3–4 lines: he guards the castle road for a master; he smells a name on the stranger that isn't there, as Smętek
   did, with different words), the fight (`"fight": "boss-zmij"`), the aftermath.
3. **`a5-q8`** the blizzard pass, the act ending: the storm (a short, tense `listen`; Jan, Sroka and Mścisław with
   `when`); at the top, **Racibor's name on something fresh** (the waymark inscription or a seal in the snow); the
   road down to the castle; the guide's gate. `setFlags: ["a5-act-done"]`.
**Campfire talks** (`content/campfire.json`, existing shapes): **6 for Mścisław** (`mscislaw-01`…`06`; kind
`listen`, archaic, with `standard`; his brothers-in-arms, the last thing he remembers, what he swore, what he makes
of the stranger's „tutejszy zaśpiew” (put this line in one of them), what silence means to a knight); **2 for Jan**
(the mountains; snow; Kasia); **2 for Sroka**, all `when` `a4-sroka-forgiven` (the mine; Szymek's trace). Mścisław's
trust unlocks (WORLD_PLAN §4.3), including the *Ostatnia warta* flag at the top level: Claude Code sets up the
levels in companions.json.

### Round 8 (small): review and fill-ins
Names and attack names for the Area 5 enemies and the Żmij (Claude Code's first drafts are in content/enemies.json:
niedzwiedz, zbojnik-gorski, halny, stolem-gorski, boss-zmij), the four level-12/14 perks in content/perks.json
(fleet-foot „Lekka noga”, steady-heart, thick-hide, good-name „Dobre imię”: drafts, doubts in its `_notes`), the Żmij's dying line
(`defeatLine`), the shop's item names, labels for anything new (the inscription panel, and world.json
`dialogue.standard` „W polszczyźnie ogólnej:”, added by Claude Code: confirm or replace), fill-ins from the playtest.
Return corrected entries only, with a note of what changed.

**After Area 5:** the brief for **Area 6 „Zamek”** (the castle, upper B2, the endings).

---

## Checklist before returning (every round)
- [ ] Valid JSON; schema exactly as the model file; ids unique and prefixed `a5-`.
- [ ] Every Polish line has its English; voices only from: old-man, old-woman, man, man-deep, man-gruff, guard, woman,
  child, creature, crier, sroka, mscislaw.
- [ ] Every dialect or archaic line has `standard`; dialect kept light and consistent; anything unsure flagged.
- [ ] Every glossary `form` appears exactly in the lines or text.
- [ ] Questions need inference; the right answer isn't the only one sharing a keyword; wrong options plausible and close.
- [ ] Polish questions and options by default, a level below the lines; English only where this brief allows it.
- [ ] Fast lines (`pace: "fast"`) are natural connected speech, correct in writing, with a `keyPhrase`; never dialect,
  echo or dictation at the same time.
- [ ] Masculine forms for the player are fine; his name appears nowhere, nor *synku*; Racibor's name only from a5-q4.
- [ ] Anything uncertain is in `_note` / `_notes`.
