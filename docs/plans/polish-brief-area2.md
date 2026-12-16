# Brief for a Polish-fluent writer: Area 2 „Bagna” (the marshes), B1+

Big batch of content for Area 2, written by a Claude session with **read-only** access to this repo. Work in
**rounds**: each round produces one or two JSON files for `content/area2/`. The models to copy are the Area 1 files named
in each round; the schemas are in `content/area1/SIDE.md` and `content/area1/README.md`; the story is in `docs/WORLD_PLAN.md`.

## Rules for the content session (read-only)
- **Return each file in your reply**: a heading with its repo path (e.g. `content/area2/listening/a.json`), then the
  complete file in one ```json code block. Rob passes it to the code session, which validates it, runs the tests, wires it
  in (Area 2 loaders, the dictation format, quest spots, audio) and commits.
- **Long files go in parts:** the listening files in two replies of 30 items each (`part 1/2`: the file's top-level
  fields and items 1–30; `part 2/2`: only the `items` array with items 31–60). Any other file that would be very long
  may be split the same way; say so at the top of the reply.
- You can't run the tests, so check your own output against the checklist at the end: valid JSON (no trailing commas,
  no comments, straight `"` around keys and strings, typographic „…” only inside Polish text), ids unique, schema exact.
- Only produce the files a round names. Read anything in the repo you need (other content, `src/side/content.ts` for
  what the loader validates), but don't propose code changes; put anything the code must do in the file's `_notes`.

---

## Area 2 in short
- **Where:** the marshes east of the Area 1 forest: willow thickets, peat pools, reeds, a **stilt hamlet** (two huts on
  piles, a few desperate families), **the mere** (a big dark lake), and **the drowned chapel** on an island, reached by a
  boardwalk. A kapliczka (stone figure with candles) stands by the western path. Mist everywhere.
- **Story beats (WORLD_PLAN §2.5, §10):** follow Jan's tracks in the fog; **find Jan, alive and mute** (the mist took his
  words); the hamlet's nameless dead (names nobody says any more); the drowned girl's message (a dictation task); the
  **Wodnik** (water spirit, the boss) keeps words in clay pots: drowned voices mutter „pan, który nie umiera” („the lord
  who doesn't die”); a drowned elder's voice: „Daliśmy mu dziecko, żeby zaraza nas ominęła.” **Choice 2:** the Wodnik's
  last pot holds either Jan's voice or the hamlet's drowned children's names; only one can be freed.
  Act ending: Jan scratches on bark „Szukają ciebie.” (They're looking for *you*.) Hints, never explanations.
- **The player:** an outsider (*obcy*, *przybysz*), **male**. From Area 2 on, lines may use masculine forms for him
  (*byłeś, sam, gotów*). **Never use his name.**
- **Jan** joins the party early in Area 2 (he can't speak; he writes on birch bark). Kasia, his wife, is back in the
  village (Area 1); she arrives in Area 3.
- **Monsters:** battle enemies (no language) Topielica, Żmija bagienna, Błotnik, Stary utopiec, ogniki, boss Wodnik.
  Speaking creatures (listening duels): **Rusałka, Dziwożona, Wiedźma z trzcin** (new) + **Kikimora, Boginka, Licho**
  (returning from Area 1, harder: „Znowu ty? Tutaj pytania są trudniejsze…”).

## Language level: B1+ (WORLD_PLAN §7)
- Grammar in focus: **prepositions of motion + case** (*do/na/w/przez/nad/pod/za* + the right case, *iść do lasu / nad
  wodę / przez bagno*), **perfective future** (*pójdę, zobaczysz, wrócę*), **the conditional** (*gdybyś…, poszedłbym*).
- Natural pace; a little longer than Area 1; idioms allowed at difficulty 3.
- **New formats:** **dictation** (type what you hear, below) and **overheard talk** (2–3 voices in one item).
- **Answer language ramp** (ROADMAP): Area 2 is the first step from English to Polish answers. For listening items at
  **difficulty 1**, write the `question` and `options` **in simple Polish** and add `"lang": "pl"`. Difficulty 2–3 keep
  English questions and options (`"lang": "en"`). Polish options are worded a level easier than the lines: the
  answers must never be the hard part. Formats with fixed Polish prompts (heard, response, gap, dictation) are unchanged.

### Words Area 2 must teach (the letter)
The player's letter (`content/letter.json`) un-blurs word by word as words are mastered. These lemmas are tagged for
Area 2, so **each must appear in at least one Area 2 glossary** (with `base` exactly as written here), or the letter can
never be completed: **sen, imię, usta, pamiętać, dym, odnajdywać / odnaleźć, dolina**. Spread them over several items.

### New format: `dictation`
```json
{ "id": "a2-l-dict-001", "format": "dictation",
  "lines": [ { "voice": "woman", "text": "Nie idź nad wodę po zmroku.", "en": "Don't go to the water after dark." } ],
  "answer": "Nie idź nad wodę po zmroku.",
  "accept": [],
  "explanation": "English: what's tricky here (e.g. nad + accusative: nad wodę, motion towards).",
  "glossary": [ … ], "tags": ["water", "danger"], "difficulty": 2, "reviewed": false }
```
- One line, **4–10 words**, one clear sentence. The player types it; capitals and punctuation don't count, but
  **diacritics do**. `answer` = the line's text exactly. `accept`: other spellings that are also correct (rare; usually empty).
- Pick sentences that train hearing: *-ę/-e* endings, *ś/sz, ć/cz, ź/ż/rz*, *ą/om*, consonant clusters, aspect pairs.

---

## Rounds

### Round 1–3: the listening bank (≈180 items in 3 files)
Model: `content/area1/listening/a.json` (model). Write `content/area2/listening/a.json`, then `b.json`, then `c.json`
(one per round), **60 items each**, ids `a2-l-<format>-001` onward (unique across the three files).
Per file, roughly: 8 gist, 8 detail, 7 heard, 6 response, 6 gap, 5 notSaid, 5 who, 4 tone, 4 sequence, **7 dictation**.
At least **15 overheard items** per file (2–3 voices). Difficulty mix per file: 15 × 1, 30 × 2, 15 × 3 (difficulty 1 in
Polish, see the ramp). Tags: the Area 1 list plus `marsh`, `hamlet`, `chapel`, `mist`. Topics: life on the stilts, eels
and peat, the drowned, reeds and boats, mist rules, prices at the hamlet, the chapel's lost bell, people who stopped
being remembered, Jan's tracks (rumours only: nobody in these items has *seen* him).

### Round 4: speaking creatures
Model: `content/area1/creatures.json` and `content/area1/listening/creatures.json` (models).
Write `content/area2/creatures.json` (3 new: `rusalka`, `dziwozona`, `wiedzma-z-trzcin`; 3 returning with the
**same ids** as in Area 1: `kikimora`, `boginka`, `licho`, with new lines at B1+) and
`content/area2/listening/creatures.json`: **6 items per creature** (36), `"creature": "<id>"`, ids `a2-l-cr-…`.
Each creature's lines and items carry its personality (the rusałka lures and sings, the dziwożona swaps children and
mocks mothers, the wiedźma z trzcin trades in secrets and speaks in riddles).

### Round 5: readings (12–15)
Model: `content/area1/readings.json` (model). Write `content/area2/readings.json`, ids `a2-r-…`.
Mix: hamlet notices (scratched on boards: eel prices, rules for the mist, a missing child), **3–4 birch-bark notes from
Jan** (short, plain, written by a man who lost his voice; not „Szukają ciebie.”, which is a story beat), an inscription
in the drowned chapel, a page of the chapel's parish book (deaths of the plague year, names scratched out), a fisherman's
tally, a mother's prayer. Each reading: title, level „B1+”, text (90–180 words; notes 30–70), English, glossary
(every form appears in the text), 4 questions (inference, plausible close wrong answers; the first answer is correct).
Questions in **Polish** for the 4–5 easiest readings (`"lang": "pl"`), English for the rest.

### Round 6: the gate „Próba trzcin” (Reed Trial)
Model: `content/area1/gate.json` (model). Write `content/area2/gate.json`, id `a2-gate`, a bank of **36 items**:
14 dictation, 10 listening, 6 vocab, 6 grammar (the grammar items test this area's focus: motion prepositions + case,
perfective future, conditional). Intro/outro lines as in Area 1 (the reeds whisper; voice `creature`).
The gate reviews Area 2's own material, so reuse its words and situations.

### Round 7: the relic gauntlet „Gliniany garnek” (Clay Pot, the verse of water) + chests
Model: `content/area1/relic.json`, `content/area1/listening/relic.json`, `content/area1/chests.json` (models).
Write `content/area2/relic.json`, `content/area2/listening/relic.json` (3 stages × 6 items, harder each stage),
`content/area2/chests.json` (whisper-lock lines and a loot table using existing item ids only; ask in `_notes` for any
new item you'd want, with its Polish name and an English description).

### Round 8: story quests and the hamlet's people
Model: `content/area1/quests.json` and `content/area1/npcs.json` (models).
Write `content/area2/quests.json` (6–8 quests, ids `a2-q1`…, **3 variants each** for fetch/task quests; main story
quests fixed) and `content/area2/npcs.json` (4–6 hamlet NPCs: e.g. the hamlet's elder, an eel-fisher widow, a boy who
ferries people, the keeper of the chapel boardwalk; ambient lines; who gives which quest).
At least half the quests are listening. Must include: following Jan's tracks in fog (spoken directions), **finding Jan**
(early: the swamp's fights need him), the hamlet's nameless dead, the drowned girl's message (**dictation**), and the
Wodnik's pots (**choice 2**: set flag `a2-jan-voice` if Jan's voice is freed, `a2-children-names` otherwise).
Places on the map (tile x, y) you can use for quest spots: west entrance (1, 6); kapliczka (8, 11); bridge over the
channel (21, 14); stilt hamlet huts, doors at (26, 5) and (33, 5), yard along y 6, x 24–36; a small pool (34–37, 8–11);
the mere's north shore (18–28, 17); the boardwalk to the chapel (39–40, 15–20); the drowned chapel's door (40, 21),
graves inside at (38, 23) (42, 23) (38, 25); east exit to Area 3 (47, 14). Code wiring (map objects, flags) is done
afterwards; describe anything the code must do in `_notes`.

### Round 9 (small): review and fill-ins
Model: `content/enemies.json`, `content/stats.json`, `content/battle.json`, `content/help.json`.
1. Check the Polish attack names of the Area 2 enemies (Topielica, Żmija bagienna, Błotnik, Stary utopiec, Błędny ognik,
   Wodnik) and the combo „Żelazo i ogień”: natural? Suggest better ones. Write the **Wodnik's dying line**
   (`defeatLine` like the leszy's: one voiced line, voice `creature`, a hint, not an explanation).
2. Check the labels in `content/stats.json` and the help row for **T** in `help.json`.
Return the corrected entries only, each with its file path and a note of what changed.

---

## Checklist before returning (every round)
- [ ] Valid JSON; schema exactly as the model file; ids unique and prefixed `a2-`.
- [ ] Every Polish line has its English; voices only from: old-man, old-woman, man, man-deep, man-gruff, guard, woman, child, creature.
- [ ] Every glossary `form` appears exactly in the lines or text.
- [ ] Questions need inference; the right answer isn't the only one sharing a keyword; wrong options plausible and close.
- [ ] `heard`: the answer occurs in the lines and the 3 others don't. `gap`: only the answer fits the heard line.
  `sequence`: options in the right order, no `answer`. `dictation`: `answer` = the line's text.
- [ ] Difficulty 1 items: Polish question and options (`"lang": "pl"`); 2–3: English.
- [ ] Masculine forms for the player are fine; his name appears nowhere; „Szukają ciebie.” only where the brief says.
- [ ] Anything uncertain is in `_note` / `_notes`.
