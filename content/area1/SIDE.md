# Area 1 side content and replayability (B1)

Everything here is drawn fresh for each new game from a **run seed** (flag `run-seed`), so a replay
gets different creatures in different places, different chest loot, different notice-board readings,
different trial questions, and one of 3 variants of each story quest. Loaded and validated by
`src/side/content.ts` (`npm test` fails on a broken file). All Polish is `"reviewed": false` until Rob
checks it; flag anything uncertain in `_note` (per item) or `_notes` (per file).

General rules (same as `README.md`): natural contemporary Polish with correct diacritics and „…” quotes;
B1 level; the player is never addressed with a gendered form (no *usłyszałeś/usłyszałaś*, *byłeś*, *sam/sama*);
grim Slavic folk-horror tone, medieval village and forest, never gory; money is grosze ("gr");
facts must be accurate or left out. Voices are the keys of `voices` in `npcs.json`.

| File | Contents |
|------|----------|
| `listening/*.json` | The listening bank: every trial draws from it |
| `creatures.json` | Speaking creatures that duel with listening instead of fighting |
| `chests.json` | The whisper lock on chests, and the loot table |
| `relic.json` | The Area 1 relic gauntlet ("Kwiat paproci") |
| `readings.json` | Notice-board and found readings |
| `quests.json` | Story quests; steps may have `variants` (below) |

## How a listening trial plays
A trial has `hp` (right answers needed) and `hearts` (mistakes allowed). The game draws
`hp + hearts − 1` distinct items, so the trial always ends before an item could repeat. Each item:
the lines play (text hidden), the player can replay, then answers. After answering, the transcript
(key phrase highlighted) and the English explanation are shown.

## Listening bank: `listening/<anything>.json`
```json
{ "reviewed": false, "_notes": ["…"], "items": [ <item>, … ] }
```
Item:
```json
{
  "id": "a1-l-heard-001",
  "format": "heard",
  "lines": [ { "voice": "old-woman", "text": "…Polish…", "en": "…English…" } ],
  "question": "English question (gist/detail/who/tone only)",
  "options": ["…", "…", "…", "…"],
  "answer": "one of the options (not for sequence)",
  "gapText": "gap only: one line's text with the answer replaced by ___",
  "explanation": "English, shown after answering: why the answer is right, quoting the Polish",
  "keyPhrase": "exact words from a line the answer hinges on",
  "glossary": [ { "form": "form in the text", "base": "dictionary form (aspect pair 'ipf / pf')", "english": "…" } ],
  "tags": ["forest"],
  "difficulty": 2,
  "creature": "optional: only this creature or relic stage uses it",
  "reviewed": false,
  "_note": "optional: anything uncertain"
}
```
- `id`: unique across all files, prefix `a1-l-`.
- `lines`: 1–4 lines. Two or more voices make an overheard dialogue (good for `who`, `tone`, `sequence`).
  Keep each line 1–3 sentences; difficulty 3 may be longer or faster-paced.
- `difficulty` within B1: 1 short and plain, 2 typical, 3 long, idiomatic, or with a twist.
- `tags` (use these): `village`, `forest`, `field`, `water`, `night`, `creature`, `danger`, `trade`, `food`,
  `family`, `work`, `faith`, `weather`, `time`, `numbers`, `directions`, `health`, `animals`, `feelings`, `rumour`.
- `glossary`: 2–5 words a B1 learner might not know; every `form` must appear in the lines.

### Formats
| format | The player is asked | Options | Notes |
|---|---|---|---|
| `gist` | `question` (en): the main point, the reason, the intention | English | Needs inference, not one keyword |
| `detail` | `question` (en): a number, time, day, price, place, name | English | Numbers in grosze, days, hours, distances |
| `heard` | „Które z tych słów padło?” (fixed prompt) | Polish, exact form | The answer must occur in the lines; the 3 others must NOT, and must sound close (minimal pairs *kosa/koza/kasza/kosz*, another case of the same word, a similar verb) |
| `response` | „Co odpowiesz?” (fixed prompt) | Polish replies | The last line asks or says something; one reply fits; the others are grammatical and on topic but don't fit (answer a different question, wrong tense or politeness, contradict what was said) |
| `gap` | The transcript of one line with ___; „Jakie słowo padło?” | Polish forms | Usually forms of the same lemma (case, aspect, person) or near-homophones; only the answer gives the heard line. Tests exact listening and grammar |
| `notSaid` | „Czego NIE powiedziano?” (fixed prompt) | English statements | 3 were said (paraphrased), 1 is plausible but not said |
| `who` | `question` (en): who speaks, to whom, where, when | English | Inferred from content, not named outright |
| `tone` | `question` (en): attitude or intent | English | Warning, mockery, lying, pleading, irony; the words alone may mislead |
| `sequence` | „Ułóż w kolejności, w jakiej padły.” (fixed prompt) | 3–4 English events **in the right order** | No `answer`; the panel shuffles and the player taps them in order |
| `dictation` (Area 2+) | „Napisz, co słyszysz.” (fixed prompt) | none | One line; `answer` = the line's text; the player types it (diacritics count) |
| `crier` (Area 3+) | an English question per item | 4 English options | Like `detail`, but every line is voice `crier` (the town crier); plays over crowd noise |
| `number` (Area 3+) | an English question per item | none | `answer` is a whole number, typed as digits; optional `unit` (Polish) shown after the box |

## Areas
Each area has its own folder (`content/area<N>/`); the game reads the area from the folder, so items and creatures
need no `area` field. A map's area is set in `content/world.json` (`mapAreas`). Creatures, chests and the relic on
a map draw listening items **only from that area's bank**; the parish school and Weles's trial draw from every area.
A creature id is unique within its area. A **returning creature** (WORLD_PLAN §6) is the same `id` again in a later
area's `creatures.json`, with new lines, rules and items at the new level; its items use `"creature": "<id>"` in
that area's `listening/` files. Area 1 appearances keep their beaten flag `creature-beaten:<id>`; later ones use
`creature-beaten:<id>@a<N>`.

## Creatures: `creatures.json`
Speaking creatures stand in the world (a creature slot on a map gets one per run). Touching one opens a
listening duel instead of a battle. Beaten once per run.
```json
{ "creatures": [ {
  "id": "poludnica", "name": "Południca", "nameEn": "the Noon Witch",
  "sprite": { "sheet": "Characters/Undead0.png", "frame": 0 },
  "voice": "creature", "maps": ["village"],
  "hp": 3, "hearts": 3,
  "formats": ["gist", "detail", "who"], "difficulty": [1, 2], "tags": ["field", "work"],
  "intro": [ <line> ], "win": [ <line> ], "lose": [ <line> ],
  "reward": { "money": 15, "xp": 20, "items": [ { "item": "ziola", "count": 1 } ] },
  "lore": "English: the folklore in 1–2 sentences",
  "reviewed": false
} ] }
```
`<line>` = `{ "voice": "creature", "text": "…", "en": "…" }`. `intro` is spoken before the duel
(the creature's challenge, in character), `win` when the player wins, `lose` when the player loses.
Sprite sheets live in `public/assets/dawnlike/` (DawnLike: `Characters/Undead0.png`, `Demon0.png`, `Elemental0.png`,
`Humanoid0.png`, `Pest0.png`, `Plant0.png`, `Slime0.png`, `Avian0.png`, `Rodent0.png`, `Dog0.png`…, 16×16 frames,
8 columns; the frame index counts left to right, top to bottom).

## Chests: `chests.json`
```json
{ "lock": { "name": "Szept zamka", "voice": "creature", "hp": 2, "hearts": 2,
            "formats": ["heard", "gap", "response"], "difficulty": [1, 2],
            "intro": [ <line> ], "win": [ <line> ], "lose": [ <line> ] },
  "rolls": 1,
  "loot": [ { "weight": 5, "money": 20 }, { "weight": 3, "item": "ziola", "count": 2 },
            { "weight": 1, "reading": "a1-r-list-007" } ] }
```
A chest is locked by a whispered spell; win the lock's trial to open it. A failed lock can be tried again.
Loot is drawn per chest per run. Items must exist in `content/items.json`.

## Relic: `relic.json`
Each area hides a relic behind a gauntlet of listening trials; all six relics open the way to the final
place (Phase 5). Area 1: **Kwiat paproci**. Stages are played in order at their own places in the forest;
a lost stage can be retried; progress is kept.
```json
{ "id": "a1-relic", "item": "kwiat-paproci", "name": "Kwiat paproci", "nameEn": "The fern flower",
  "requires": { "flags": ["a1-gate-open"] },
  "stages": [ { "id": "a1-relic-1", "title": "…", "titleEn": "…", "name": "who guards it", "voice": "creature",
                "hp": 3, "hearts": 3, "formats": ["heard", "gap"], "difficulty": [2, 2],
                "intro": [ … ], "win": [ … ], "lose": [ … ] } ],
  "outro": [ … ], "reward": { "money": 60, "xp": 80 }, "lore": "English",
  "sprite": { "sheet": "Objects/Ground0.png", "frame": 37 },
  "found": { "narration": "Polish", "narrationEn": "English" } }
```
Optional: `found` is a short narration shown once, the first time the player reaches stage 1 (what draws
them in). `sprite` is the relic's DawnLike frame, shown glowing big on the "Zdobywasz skarb" screen after the
last stage.

## Readings: `readings.json`
The notice board by the well shows `board.perRun` readings drawn per run (after quest a1-q2). Readings with
`"where": "chest"` can be found in chests.
```json
{ "board": { "perRun": 4 },
  "readings": [ { "id": "a1-r-…", "kind": "notice | letter | legend | recipe | chronicle | bestiary | song",
                  "where": "board", "pass": 3, "reward": { "money": 15, "xp": 20 }, "reviewed": false,
                  "reading": { "title": "…", "level": "B1", "text": "…", "en": "optional",
                               "glossary": [ … ],
                               "questions": [ { "id": "…", "lang": "pl", "prompt": "…",
                                                "answers": ["correct", "wrong", "wrong", "wrong"],
                                                "explanation": "English", "keyPhrase": "…" } ] } } ] }
```
Exactly 4 questions; `answers[0]` is correct (the panel shuffles). Text 120–250 words, paragraphs split by a blank line.

## Story variants: `quests.json`
A step may carry `"variants": [ { … }, { … } ]`. The step as written is variant 0; each variant replaces
any of `lines`, `questions`, `reading`, `target`, `wrongTargets`, `glossary`, `foundText`, `foundTextEn`
for that run. One variant index is drawn per quest per run, so every step of a quest with variants
must have the same number of them (variant 2 of the karczmarz and variant 2 of the kowal belong together).
Variants change details, not the plot: the story facts in `README.md` hold in every variant.
