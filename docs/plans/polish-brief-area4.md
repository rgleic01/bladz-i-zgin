# Brief: Area 4 „Wybrzeże” (the coast), B2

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

## Language: B2 (WORLD_PLAN §7)
- **Grammar in focus:** **aspect in context** (which verb form the story needs: *przychodził / przyszedł*, *pisał /
  napisał*), the **Pan/Pani register** (formal address: *Czy pan zechce…*, *Proszę pani…*, *Państwo pozwolą…*),
  **participles** (*płynący statek, zapieczętowany list, zapomniane imię, pisząc…*), **reported speech** (*Powiedział,
  że…*, *Zapytała, czy…*, *Kazał, żeby…*).
- **Listening style:** fast, with elisions in the port and in Sroka's lines (new `pace`, below); the scribe and the
  officials are formal and slower.
- **Answer language ramp:** Polish questions and options **by default** (`"lang": "pl"`), worded a level below the
  lines. English (`"lang": "en"`) only for the first items of a new format (`pace: "fast"`: the first ~10 fast items)
  and for the hardest difficulty-3 items if Polish options would give the answer away. Mark which in `_note`.
- **Readings:** 250–400 words (notes and notices shorter): contracts, ship logs, letters, customs notices, the
  lighthouse keeper's log. Formal and legal register welcome; glossary generous.

### Words Area 4 must teach (the letter)
Each of these lemmas must appear in at least one Area 4 glossary with `base` **exactly** as written:
**pisać / napisać, podróż, umowa.**

### New: `"pace": "fast"` on a listening line (built 2026-12-23: scripts/audio/lines.mjs, 1.2×)
Any listening line can carry `"pace": "fast"`: Claude Code renders it about 20% faster (the slow-replay button still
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
- All existing formats (incl. `crier` for the port's crier and `number` for prices and tides) at B2; **about a third
  of the items fast** (`pace`).
- Topics: the port, the counting house, customs, ships and weather, fishing, amber, smuggling, the lighthouse, the
  mist arriving by sea, the jars. Seeds for later rounds are welcome (as in Area 3's bank C notes).
- **Register items:** some `who` / `tone` items hinge on Pan/Pani vs *ty* (who is speaking to whom, how formal, why).
- **Reported speech items:** someone retells what another said; the question checks what was actually said.

### Round 5: gate, relic, chests, haggles
- `content/area4/gate.json` „Próba fal”: 30–40 items, mostly **fast** listening and dictation of fast lines; a few
  register and reported-speech items. Shape of Area 3's gate.
- `content/area4/relic.json` „Bursztynowe serce” (the verse of memory): 3 stages like Area 3's Sygnaturka
  (whoever keeps the amber heart: e.g. an amber gatherer on the shore, a widow in the fishing village, the
  lighthouse keeper's ghost). The verse line belongs to „Pieśń o Świetle” (memory).
- `content/area4/chests.json`: 3 whisper-locked chests (dunes, wreck, warehouse).
- `content/area4/haggles.json`: 2–3 **port haggles** (amber, a passage, a forged pass?) with the Area 3 format; prices
  a little higher than Area 3.

### Round 6: story quests, part 1 + the coast's people (Claude Code builds the maps first; places table added here)
Arrival (a4-q1) → the scribe (Pan/Pani) → the ship log → the smugglers' plan (overheard, fast; Sroka translates) →
the sealed contract in the counting house archive. 2 side quests (3 variants each). NPCs (6–8): the scribe, a harbour
master, a customs officer, a tavern keeper, a fisherwoman, an amber gatherer, a smuggler, the lighthouse keeper's
widow. A **shop** NPC for the port (Claude Code adds stock) and a **skarbiec** NPC (bank lines, same skarbiec).

### Round 7: story quests, part 2
Smętek's lighthouse (the boss fight is Claude Code's; write the approach and the aftermath), **the letter turns**
(a quest whose step reads the letter; `onComplete.setFlags: ["a4-letter-turns"]`), **Sroka's confession** (a `choice`
step: options set `a4-sroka-forgiven` / `a4-sroka-sent-away`; her lines differ after each), and the act ending
(the road south; next: Powrót). Campfire talks: **3 new for Sroka** (after the confession only if forgiven: use
`when` flags as in campfire.json), **2 new for Jan** (the sea; Kasia).

### Round 8 (small): review and fill-ins
Attack names for the Area 4 enemies and Smętek, **Smętek's dying line** (`defeatLine`, voice `creature`, a hint), the
port shop's item names, labels for anything new. Return corrected entries only, with a note of what changed.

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
