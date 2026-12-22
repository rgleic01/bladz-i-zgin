# Brief: Area 3 „Gościniec i Miasteczko” (the high road and the market town), B2−

For the Polish content session. Area 3 is the biggest area so far, so it comes in **rounds**. For each round: write
the files it names straight into the repo, run `npm run check`, push a branch `content/area3-<round>` (e.g.
`content/area3-r1`) and open a pull request. In the PR, list anything you're unsure about and any check that fails.
Claude Code reviews, merges, voices the lines and builds the code side. Keep `"reviewed": false` everywhere. Rob says
"next" between rounds.

**Checks that may fail, and that's fine:** a round can land before its map or its new format exists in code. If a
check fails *only* because of a missing map, a missing creature slot or a format marked "new" below, say so in the PR
and leave it; Claude Code fixes it on merge. Anything else that fails is yours to fix.

Read first:
- `docs/WORLD_PLAN.md`: §2 (the story), §3 (areas, the witch trial, Loch), §4 (Sroka), §6 (monsters), §7 (language), §10.
- `content/area1/README.md` and `content/area1/SIDE.md` (schemas).
- The Area 2 files in `content/area2/` (the closest models; copy their shape) and `content/area2-pamiec1/`.
- `docs/plans/polish-brief-area2.md` for the rules that carry over (its checklist applies to every round here).

---

## Area 3 in short
- **Where:** east of the marshes the ground dries into **fields** of rye and stubble, cut by the **gościniec** (the high
  road). At the **rozstaje** (a crossroads with a roadside cross and a gallows tree) the road meets the trade route. Past
  it lies a walled **market town** (*miasteczko*: name it; plausible, fictional, not a real town). In town: the
  **rynek** (market square) with stalls and the **town crier**; the **ratusz** (town hall) with the court and, under it,
  the **loch** (jail); the parish church with a small bell tower whose **sygnaturka** (the little signal bell) has been
  silent since the plague year; the **guild house** (*cech*); an inn; the east gate onward to the coast (Area 4).
- **Look and sound:** straw, ochre, brick; dust and rain; torch-lit streets. Market scenes play over **crowd noise**.
- **The player:** an outsider (*obcy*, *przybysz*), **male**; masculine forms are fine. **Never use his name.**
- **Party:** Jan (mute, bark notes; if flag `a2-jan-voice` is set, he speaks in short, broken, simple sentences).
  **Sroka** joins in the jail. Kasia, Jan's wife, arrives in town.

### Story beats (WORLD_PLAN §2, §3.2, §10; clue table row 3). Hints, never explanations.
1. **The crier's lost announcements.** The mist eats words here too: the crier loses lines mid-announcement, posted
   notices fade. Townsfolk blame strangers.
2. **A cure for Jan:** a remedy for his voice (or, if it was freed, for his broken speech) is sold at the market.
   **Haggling** (new format, below). It helps a little, never fully: the mist keeps what it took.
3. **Kasia arrives.** She came after Jan. Bitter, devoted, unsure: the Jan who came back isn't the Jan who left.
   (Choice 1 isn't in the game yet: don't make her lines depend on the letter.)
4. **The ledger.** The guild pays monthly „słoje” (jars) to the castle's steward. **Red herring:** the steward looks
   like the villain. **Boruta** (a devil who trades) laughs about „umowa starsza niż ty”. The ledger's **first entry**:
   **„Pierwsza zapłata: imię dziecka wdowy. Przyjęte.”** The elders are listed as witnesses, names scratched out.
   Nobody connects it to the player. The player may.
5. **The arrest.** The mist follows the player, so the town decides *he* is bringing it. Seized at the market.
   Everything he carries is confiscated (banked grosze stay safe; words stay: *„Mogą ci zabrać miecz, ale nie słowa.”*).
6. **Loch** (the jail): eavesdrop through the wall to learn the guards' rotation; bargain with the jailer; decode the
   prisoners' slang; meet **Sroka** in the next cell (sharp-tongued thief, fast street speech; a former castle scribe:
   **she forged the player's letter**, which nobody may reveal yet, so plant only tiny hints). **Choice 3:** escape
   alone (flag `a3-escape-quiet`) or start a riot and free everyone (flag `a3-escape-riot`). Then a heist on the
   evidence room for the confiscated gear.
7. **The witch trial.** **Babka Hanka**, the midwife (she appears in Pamięć I), is accused of bringing the mist.
   - After a **riot** she is freed in the chaos and lives, but the town turns hostile (Claude Code raises prices).
   - After a **quiet** escape the trial goes ahead: the player listens to witnesses (**testimony**, below) and must catch
     what doesn't add up. Pass: she lives (flag `a3-hanka-saved`). Fail: she hangs at dawn, off-screen
     (flag `a3-hanka-hanged`). The town's line from Area 1 comes back: „Ludzie łatwo oskarżają, a niełatwo przebaczają.”
8. **Boruta's bargain:** anything sold before the arrest must be bought back from Boruta, by haggling. He hints that
   he knows more than he says about the castle's oldest contract.
9. **The Wilkołak z rozstajów** (boss) at the crossroads; the relic **Sygnaturka** (the verse of voice); the gate
   **„Próba targu”** (numbers) at the east gate. Act ending: the ledger's first entry and the arrest have done the work;
   the last scene may leave the player with the sense that *he* was the first payment, without anyone saying it.

### Monsters
- Battle enemies (no language; Claude Code does the numbers): **Zbój, Czarny pies, Kruki, Straż miejska** (only during
  the escape), the Wilkołak's pack; boss **Wilkołak z rozstajów** (weak to silver and fire: a reading should hint it).
- Speaking creatures: new **Boruta** (his duel is a haggle), **Skrzat**, **Wieszczy**; returning **Morowa Dziewica**
  (she remembers the plague year: one of her items carries a real clue), **Bies**, **Ubożę** (same ids as Area 1,
  harder, new lines: „Znowu ty?…”).

---

## Language: B2− (WORLD_PLAN §7)
- **Grammar in focus:** **numerals with nouns** (*dwa grosze, pięć groszy, dwudziestu dwóch kupców, obu stron*),
  **dates and times** (*piątego dnia miesiąca, w przyszły czwartek, za kwadrans szósta*), **prices and quantities**,
  **prefixed verbs of motion** (*wejść / wyjść / przejść / obejść / dojść / zajść / odejść / przyjechać / zjechać*).
- **Listening style:** natural pace, a little faster than Area 2; market scenes have crowd noise under them.
- **Answer language ramp:** listening items at **difficulty 1–2** get the question and options **in simple Polish**
  (`"lang": "pl"`); **difficulty 3** keeps English (`"lang": "en"`), and so do the new formats `crier` and `number`.
  Polish options stay a level easier than the lines.
- **Readings:** 150–300 words (notes and notices shorter). Questions in Polish for the 5–6 easiest readings.

### Words Area 3 must teach (the letter)
Each of these lemmas must appear in at least one Area 3 glossary with `base` **exactly** as written:
**wymawiać / wymówić, ufać / zaufać, opłacać / opłacić, przerywać / przerwać.**

### New listening format `crier` (new: code comes with Round 2)
The town crier's announcements, played over crowd noise. Schema exactly like `detail` (question, 4 options, answer,
explanation), plus: one voice, **`"voice": "crier"`** (a new loud male voice), **3–5 sentences**, and at least one
number, date, time or price the question depends on. The question needs inference (e.g. *two days after market day*,
*the fine doubles*), not a number repeated back. English question and options.

### New listening format `number` (new: code comes with Round 2)
Hear a price, count, date or time and **type the number** (digits). Trains numerals by ear.
```json
{ "id": "a3-l-num-001", "format": "number",
  "lines": [ { "voice": "man-gruff", "text": "Za dwa woreczki soli wezmę osiemnaście groszy, za trzy dwadzieścia pięć.", "en": "…" } ],
  "question": "How much do three bags of salt cost?",
  "answer": 25, "unit": "groszy",
  "explanation": "English: the trap (e.g. dwadzieścia pięć vs piętnaście).",
  "glossary": [ … ], "tags": ["market", "prices"], "difficulty": 2, "lang": "en", "reviewed": false }
```
- `answer` is a whole number. `unit` (optional) is shown after the input box in Polish, in the right form for the answer.
- Let some items need a small step of thought (a total, a change, a day count), never real arithmetic.
- Good traps: *-naście / -dziesiąt* (*piętnaście / pięćdziesiąt*), *dwa / dwie / dwóch*, ordinals in dates, *pół*.

### New activity: haggling (code built 2026-12-22: src/side/haggle.ts, HaggleScene)
A merchant names prices **out loud** (the number is never shown) and the player picks Polish replies. The listening
test: you must hear the current price to answer well. Offering more than he just asked costs you; a sensible
counter-offer brings the price down; an insulting offer makes him raise it or end the talk.
```json
{ "id": "a3-h-boruta-1", "merchant": "boruta", "use": "duel", "item": "<item id, optional for duel>", "target": 30,
  "intro": [ { "voice": "creature", "text": "…", "en": "…" } ],
  "rounds": [
    { "lines": [ { "voice": "creature", "text": "Za ten flakonik? Czterdzieści groszy, ani grosza mniej.", "en": "…" } ],
      "price": 40,
      "options": [
        { "text": "Dam trzydzieści.", "en": "I'll give thirty.", "result": 34, "feedback": "A fair counter-offer: he comes down." },
        { "text": "Dam pięćdziesiąt.", "en": "…", "result": 50, "end": true, "feedback": "He said forty; you offered more." },
        { "text": "Pięć groszy i ani grosza więcej.", "en": "…", "result": 45, "next": "angry", "feedback": "An insult: he raises it." },
        { "text": "…", "en": "…", "leave": true, "feedback": "Too rude: he ends the talk." }
      ] },
    { "lines": [ { "voice": "creature", "text": "No dobrze… trzydzieści cztery.", "en": "…" } ], "price": 34, "options": [ … ] },
    { "id": "angry", "lines": [ { "voice": "creature", "text": "Za taką obelgę? Teraz czterdzieści pięć!", "en": "…" } ], "price": 45, "options": [ … ] }
  ],
  "outro": { "won": [ { "voice": "creature", "text": "…", "en": "…" } ], "lost": [ { "voice": "creature", "text": "…", "en": "…" } ] },
  "reviewed": false }
```
- **`use`**: `"duel"` (Boruta's duel: won when the deal closes at or below `target`; no money changes hands),
  `"quest"` (a quest's `haggle` step buys `item`; the player pays the deal price), `"buyback"` (after the jail).
  `quest` and `buyback` need `item`. `merchant`: Boruta's creature id, or the selling NPC's id.
- **Rounds branch.** Each option's `result` is the price after that reply. The next round is the one named by
  `next` (a round `id`, always a *later* round), or else simply the following round in the list. **The next round's
  `price` must equal the reply's `result`** (the merchant says that price aloud, so the lines must match the reply
  that led there); the checker rejects a mismatch. Branches may rejoin a later round if the prices agree.
- `end: true` closes the deal at `result`. `leave: true` (no `result`) means he ends the talk: no deal (duel lost,
  quest: try again). A reply with no round after it closes the deal at its `result`.
- `intro`, `outro.won`, `outro.lost` are **lists** of lines. The duel plays Boruta's creature intro first, then
  the haggle's intro; `won` = a deal at or below `target`, `lost` = above it (or walked away).
- 3–4 rounds on any path. Options: 2–4, all natural Polish, close in wording; the numbers in them are the trap.
  Every haggle must have at least one path to a deal at or below `target`.
- Quest step: `{ "id": "…", "kind": "haggle", "npc": "<stallholder>", "lines": [optional voiced lines first],
  "haggles": ["a3-h-cure-1", "a3-h-cure-2", "a3-h-cure-3"] }`: one of the listed haggles is drawn per run; the
  step is done once a deal closes and the player pays.

### Testimony (quest steps at the trial)
The trial is a chain of `listen` steps (2–3 witnesses per step, `who`-style voices, overheard), each with 1–2
questions that need the player to **catch a contradiction** (a time, a day, a count, a place). These steps carry one
extra field: **`"failFlags": ["a3-hanka-hanged"]`**. With it, failing the step sets those flags and the quest goes on
(no retry). Claude Code adds the field to the engine before Round 7.

---

## Rounds

### Round 1: readings + speaking creatures (can start now)
- `content/area3/readings.json`, ids `a3-r-…`, **14–16** readings. Mix: the crier's posted notices (fading words),
  market rules and fixed prices, a toll table at the town gate, a guild notice about the monthly „słoje”, a wanted
  notice for whoever „brings the mist” (vague; it fits the player), the court's charge sheet against Babka Hanka,
  **two pages of the guild ledger** (not the first entry, which is a story beat), Kasia's short letter to Jan, a
  bestiary-style page about the wilkołak (silver, fire), a merchant's tally, a sermon fragment about false witness.
- `content/area3/creatures.json`: new `boruta`, `skrzat`, `wieszczy`; returning `morowa-dziewica`, `bies`, `uboze`
  (same ids as Area 1). Boruta's entry still needs its lines; his duel items are haggles (Round 5).
- `content/area3/listening/creatures.json`: **6 items per creature** except Boruta (30 items), ids `a3-l-cr-…`.
  The Morowa Dziewica remembers the plague year; give one item the clue that the bells stopped the night the plague
  turned back. Skrzat: a household spirit, quick, petty, loyal to whoever feeds him. Wieszczy: one born with a caul
  (a "seer" who will rise after death), speaks of what is already decided.

### Round 2: listening bank A (code adds `crier` and `number` first)
`content/area3/listening/a.json`, **60 items**, ids `a3-l-<format>-001` onward (unique across a/b/c). Per file,
roughly: 7 gist, 7 detail, 6 heard, 5 response, 5 gap, 4 notSaid, 5 who, 3 tone, 4 sequence, 4 dictation,
**5 crier**, **5 number**. At least **15 overheard items** (2–3 voices). Difficulty mix: 15 × 1, 30 × 2, 15 × 3.
Tags: the Area 2 list plus `road`, `fields`, `town`, `market`, `guild`, `court`, `jail`, `crier`, `prices`.
Topics: travellers on the gościniec, harvest and tithes, market prices and cheating weights, tolls, the guild, the
silent sygnaturka, the mist reaching the fields, rumours of a wolf at the crossroads, strangers blamed.

### Round 3: listening bank B. Round 4: listening bank C.
Same shape as A (`b.json`, `c.json`). Bank C may lean on the town's darker side: the court, the jail, the accusation.

### Round 5: gate, relic, chests, haggles (code adds haggling first)
- `content/area3/gate.json`: id `a3-gate`, „Próba targu”, a bank of **36 items**: **12 number**, 10 listening (incl.
  crier), 6 dictation, 4 vocab, 4 grammar (numerals with nouns, prefixed motion verbs). Intro/outro voiced like Area 2.
  **Gate `number` items** (code built 2026-12-22): `{ "id": "a3-gate-n01", "type": "number", "line": { "id": "a3-gate-n01",
  "voice": "…", "text": "…", "en": "…" }, "prompt": "<English question>", "answer": 65, "unit": "jaj",
  "keyPhrase": "<words in the line>", "explanation": "…" }`. `answer` is a whole number, `unit` optional (Polish, in the
  form that fits the answer), `line.id` = the item id. Set `draw.number` and add the label `"typeNumber"` (with `check`
  and `typed`, as for dictation). Gate listening or number lines in voice `crier` play over the crowd noise.
- `content/area3/relic.json` + `content/area3/listening/relic.json`: „Sygnaturka”, 3 stages × 6 items, harder each
  stage; the verse of voice (see how Area 2's relic carries its verse of the Song).
- `content/area3/chests.json`: as Area 2 (existing item ids; ask in `_notes` for new items).
- `content/area3/haggles.json`: **9 haggles** (schema above): 3 `use: "duel"` for Boruta (`merchant: "boruta"`;
  one is drawn per run; Boruta waits at his own spot in the town, behind the baker's, and appears once these exist),
  3 `use: "quest"` for the cure for Jan (`merchant`: the stallholder's NPC id you will use in Round 6; `item`: add one
  new quest item to `content/items.json`, e.g. `{ "id": "a3-lek-na-glos", "name": "…", "kind": "quest" }`),
  3 `use: "buyback"` for buying back gear from Boruta after the jail (`item`: an existing weapon or armour id).
  Pick natural prices; Claude Code checks the cure's prices against what the player can afford and may ask for changes.

### Round 6: story quests before the arrest + the town's people (waits for the maps; Claude Code adds the places table here)
`content/area3/quests.json` (part 1) and `content/area3/npcs.json`. Ids `a3-q1`…. Quests: the crier's lost
announcements (crier-style listen steps), a cure for Jan (a `haggle` step; schema then), Kasia arrives, the ledger
(ending on the first entry), and 2–3 town fetch/task quests (**3 variants each**). NPCs (5–7): the crier, a market
stallholder, the guild master, the steward's clerk (the red herring), the innkeeper, the parish priest, Kasia.
The arrest ends the last quest of this round: `onComplete.setFlags ["a3-arrested"]`.

### Round 7: Loch, Sroka, the trial, Boruta's bargain (waits for the jail map)
Quests continue (`a3-q…`): the jail (eavesdropping: `sequence`/`detail`-style listen steps; the jailer; prisoners'
slang with a glossary), meeting Sroka, **choice 3** (`a3-escape-quiet` / `a3-escape-riot`), the evidence room, the
trial (testimony with `failFlags`), buying back gear from Boruta. Sroka in `content/companions.json` (her Polish name
line, skill names: knives, steals, debuffs; Claude Code sets the numbers) and **6 campfire talks** for her in
`content/campfire.json` (fast, slangy, guarded; trust 4–6 crack the surface but never confess the forged letter).
Jan gets 2–3 new campfire talks about Kasia.

### Round 8 (small): review and fill-ins
Polish attack names for the Area 3 enemies and the boss, the **Wilkołak's dying line** (one voiced line, voice
`creature`, a hint), Area 3 shop items (names and English descriptions), labels for the new screens (the haggling
panel, the number input, the confiscation notice). Return corrected entries only, with a note of what changed.

---

## Checklist before every PR
- [ ] Everything in the Area 2 brief's checklist (valid JSON, schema exact, ids unique and prefixed `a3-`, voices only
  from `content/voices.json` plus the new `crier`, every glossary form in the text, inference questions).
- [ ] Difficulty 1–2: Polish question and options (`"lang": "pl"`); difficulty 3, `crier` and `number`: English.
- [ ] `number`: `answer` is the number actually said (or a one-step result of it); `unit` in the right Polish form.
- [ ] Haggles: every round's `price` is said aloud in its lines; every option has a `result` (or `leave`); a round
  reached by a reply names exactly that reply's `result`.
- [ ] No name for the player; Sroka's forgery and the player's identity are only hinted.
- [ ] Anything uncertain is in `_note` / `_notes` and listed in the PR.
