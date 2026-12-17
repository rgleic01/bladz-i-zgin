# Area 1 "Wieś i Puszcza": language content (B1)

Draft content for the Phase 1 language quests, village NPC dialogue and the Area 1 gate challenge.
These files are played by the quest engine (`src/quests/`), the world (`src/world/QuestDirector.ts`) and the gate task (`src/challenge/tasks/gateTask.ts`). Quest spots are tile coordinates checked by the engine (no Tiled objects needed).
Every item is `"reviewed": false` until Rob has checked the Polish.

| File | Contents |
|------|----------|
| `npcs.json` | The 6 village NPCs: name, voice, ambient lines, shop lines, state-dependent lines |
| `quests.json` | Quests `a1-q1` to `a1-q5`, with steps, tasks, rewards, and items that still need adding |
| `gate.json` | The gate challenge "Próba mgły": intro/outro lines, draw rules, and a bank of 34 items |

## Story in one paragraph
Jan, the village woodcutter, got drunk at the inn on Monday evening and boasted that he would fell the
old oak where the leszy lives. On Tuesday at dawn he had his axe sharpened, left behind the horseshoe the
blacksmith gave him, and went into the forest. The player arrives three days later. Through the quests
the player learns the village rules, learns the forest paths, works out what Jan did, and finds his letter.
The letter reveals that the leszy fears **fire and iron**, which are its battle weaknesses. After the
leszy falls, a mist blocks the way to the marshes. Jan's tracks lead there (a hook for Area 2).

## Quest flow

```
a1-q1 Złe czasy (sołtys, listening)
  └─► a1-q2 Ogłoszenie przy studni (notice board, reading) ──► flag a1-gate-open (strażnik lets you out)
        └─► a1-q4 Ostatni wieczór Jana (karczmarz → kowal, listening) ──► item podkowa
              └─► a1-q5 List na korze brzozy (forest dead tree, reading; then sołtys) ──► item topor
a1-q1 └─► a1-q3 Ziele spod kamiennej figury (zielarka, spoken directions; forest part needs a1-gate-open)

boss-leszy defeated ──► flag a1-leszy-defeated ──► gate challenge at forest exit (43,6)
gate passed ──► flag a1-gate-passed ──► exit to-bagna unlocks
```

| Quest | Giver | Task type | Skill | Where |
|-------|-------|-----------|-------|-------|
| `a1-q1` Złe czasy | sołtys | voiced dialogue + 4 questions | listening | sołtys's house |
| `a1-q2` Ogłoszenie przy studni | sołtys | read a notice + 4 questions | reading | notice board (17,13) |
| `a1-q3` Ziele spod kamiennej figury | zielarka | follow spoken directions (2 legs) | listening | graves (3,24); forest figure (12,5) |
| `a1-q4` Ostatni wieczór Jana | karczmarz | 2 voiced dialogues + 2+2 questions | listening | karczma, forge, anvil (6,18) |
| `a1-q5` List na korze brzozy | (found) → sołtys | read a letter + 4 questions | reading | forest dead tree (25,13) |
| `a1-gate` Próba mgły | mist | mixed review, 10 items | 6 of 10 listening | forest exit (43,6) |

3 of the 5 quests are listening, and the gate is 60% listening, so the "at least half" rule from pillar 2 holds.
Rewards: quests give 145 grosze and 195 XP in total (plus 10/10 bonus), the gate gives 60 grosze and 80 XP.
All Area 1 battles give roughly 80 XP and 50 grosze. The good gear (podkowa, topór) comes from quests (pillar 1).

## Schema

### Voiced line (used everywhere)
```json
{ "id": "a1-q1-01", "voice": "old-man", "text": "…Polish…", "en": "…English…", "_note": "optional", "reviewed": false }
```
- `id`: globally unique, prefix `a1-`. The audio script makes `public/audio/{id}.mp3`. Never renumber an id that has audio; add a new one.
- `voice`: a key of `voices` in `npcs.json` (old-man, old-woman, man, man-deep, man-gruff, guard, woman, child, creature).
  Every line repeats its voice so the audio script needs no lookups.
- `en`: translation, for review and as an optional transcript aid. Not shown by default (pillar 2).
- Lines never use a gendered form for the player (no *byłeś/byłaś*, *sam/sama*), so no gender setting is needed yet.

### Glossary entry (as in `content/quests.json`)
```json
{ "form": "form as it appears", "base": "dictionary form (aspect pair as 'ipf / pf')", "english": "…" }
```
Glossaries sit on NPCs, on `listen`/`directions` steps, on readings and on `pickup` steps. Word-mastery tracking should record every one the player meets.

### Question
```json
{ "id": "a1-q1-qa", "lang": "en", "prompt": "…", "answers": ["correct", "wrong", "wrong", "wrong"],
  "explanation": "English, shown after answering", "keyPhrase": "Polish phrase the answer hinges on" }
```
- `answers[0]` is correct; the panel shuffles. This is how `src/challenge/tasks/readingTask.ts` already works.
  (`content/encounters.json` uses `options` + `answer` instead; the area1 files use `answers[0]` throughout.)
- `lang: "en"` for listening (question and options in English so the task tests listening, not reading),
  `lang: "pl"` for readings (as in `content/quests.json`).

### `npcs.json`
```json
{ "voices": { "<voice>": "description for choosing a TTS voice" },
  "npcs": [ {
    "id": "soltys",              // = Tiled object property `npc`
    "name": "Sołtys Wojciech", "voice": "old-man", "map": "village", "role": "design note",
    "glossary": [ … ],
    "ambient": [ line, … ],      // random line when no state matches
    "shop": { "open", "buy", "sell", "cantAfford", "leave": line },   // kupiec only
    "states": [ {                // checked top to bottom, first match wins
      "when": { "quest": "a1-q4", "status": "available|active|done", "step": "kowal" }
            | { "flag": "a1-gate-open" } | { "flagNot": "a1-gate-open" },
      "lines": [ line, … ],      // say these, or
      "startQuest": "a1-q1",     // start this quest (plays its first step), or
      "continueQuest": "a1-q4",  // play the quest's current step
      "blocksExit": "to-forest"  // strażnik: this exit stays shut while the state matches
    } ],
    "positions": [ { "when": { "flag": "…" }, "map": "bagna", "x": 39, "y": 16 } ]  // optional: stands here instead
  } ] }                                                                             // while `when` holds (first match)
```
A quest is `available` when its `requires` are met and it has not started.

### `quests.json`
```json
{ "proposedItems": { "items": [ … ] },   // items to add to content/items.json
  "quests": [ {
    "id": "a1-q1", "title": "Złe czasy", "titleEn": "Bad times",
    "giver": "soltys", "taskType": "dialogue|directions|reading", "skill": "listening|reading", "level": "B1",
    "summary": "English design summary",
    "requires": { "quests": ["…"], "flags": ["…"] },
    "steps": [ step, … ],                 // played in order
    "rewards": { "money": 15, "xp": 25, "items": [ { "item": "ziola", "count": 3 } ] },
    "perfectBonus": { "money": 10, "xp": 10 },     // optional
    "onComplete": { "setFlags": ["…"], "startQuests": ["…"], "joinParty": ["jan"] },
    "startsOn": { "map": "bagna", "x": 24, "y": 6, "w": 13, "h": 1 },   // optional: walking in starts it (if available)
    "scenery": [ { "map": "bagna", "x": 37, "y": 16, "goneAfter": "pots" } ],  // optional: the prop tile there is
                                                                              // gone once that step is finished
    "reviewed": false } ] }
```

Step kinds (every step has `id` and `kind`):

| kind | Fields | Behaviour |
|------|--------|-----------|
| `talk` | `npc`, `lines`, optional `takesItem` | Play the lines. No test. Removes `takesItem` from the inventory. |
| `listen` | `npc`, `lines`, `glossary`, `questions`, `pass` | Play the lines (replayable), then ask the questions. Needs `pass` correct; otherwise retry. |
| `directions` | `npc`, `lines`, `target`, `wrongTargets`, `glossary` | Play the lines (replayable from the quest log). The player must go to `target` and interact (`interact: true`) and gets `target.givesItem`. Interacting with or entering (`trigger: "enter"`) a `wrongTargets` tile shows its English `feedback` with a "replay directions" button. **Do not mark the target in the world**; that would remove the listening. |
| `read` | `at` (`{map,x,y,object}` or `{item}`), `reading`, `pass` | Open the reading panel at that object (or from the inventory item). `reading` = `title, level, text, en, glossary, questions` (same as `content/quests.json`, plus `en`). `text` uses `\n\n` between paragraphs. |
| `pickup` | `at`, `givesItem`, optional `lines`, `foundText`/`foundTextEn`, `glossary` | Interacting at the tile gives the item; plays `lines` or shows `foundText`. |
| `dictation` | `npc` or `at`, `lines`, `accept` (`{lineId: [spellings]}`), `pass`, `glossary` | Each line is played and typed in turn (capitals and punctuation don't count, diacritics do). Needs `pass` lines right; otherwise retry. |
| `choice` | `npc` or `at`, `lines`, `options` (`{id, text, en, flag, after}`), `glossary` | Play the lines, then the player picks one option, once and for good: its `flag` is set and its `after` lines play. |

Any step may have `figure`: `{ "companion": "jan" \| "sheet": "…", "frame": n, "map", "x", "y" }`, a character standing
there while the step is current (e.g. Jan in the reeds). With `"near": n` it shows only when the player is within n tiles,
so a figure on a directions target doesn't give the target away.

Map coordinates are tiles, from `content/maps/README.md`. Targets with `w`/`h` are areas; without them, 1×1.

### `gate.json`
```json
{ "id": "a1-gate", "location": { "map": "forest", "x": 43, "y": 6, "w": 1, "h": 2, "exit": "to-bagna" },
  "requires": { "flags": ["a1-leszy-defeated"], "quests": [] },
  "draw": { "listening": 6, "vocab": 2, "grammar": 2 }, "passCorrect": 8,
  "onPass": { "setFlags": ["a1-gate-passed"], "unlockExit": "to-bagna" }, "onFail": { "retry": "immediate" },
  "rewards": { … }, "intro": [ line, … ], "outro": { "pass": line, "fail": line },
  "items": [ item, … ] }
```
Item types (all have `id`, `type`, `prompt`, `answers` with `answers[0]` correct, `explanation`, `reviewed`):
- `listening`: plus `line` (a voiced line; its `id` = the item `id`) and `keyPhrase`. Play the line, show the English question.
- `vocab`: Polish word/phrase in the prompt, English answers.
- `grammar`: Polish sentence with `___` in `prompt`, `promptEn` gives the meaning, answers are Polish forms.

Draw rule: pick `draw[type]` random items of each type, shuffle, ask all, pass if correct ≥ `passCorrect`.
On fail: retry straight away with a new draw; missed items feed word mastery (and later Weles's trial).

## Flags used
| Flag | Set by | Read by |
|------|--------|---------|
| `a1-gate-open` | `a1-q2` complete | strażnik (blocks `to-forest` until set), `a1-q5` requires |
| `a1-letter-read` | `a1-q5` complete | (nothing yet; for later dialogue) |
| `a1-leszy-defeated` | beating `boss-leszy` (developer sets it) | gate, sołtys, strażnik |
| `a1-gate-passed` | gate challenge passed | exit `to-bagna` |

## What the developer needs to build
1. **Content loader** for `content/area1/*.json` (or a general `content/<area>/` loader), with a test that every line id is unique, every `voice` exists in `voices`, every `npc`/`item`/quest id referenced exists, and every question has 4 answers.
2. **NPC dialogue**: look up the Tiled `npc` property in `npcs.json`, evaluate `states`, play lines with audio (fallback: `speechSynthesis` pl-PL), and keep an ambient line rotation.
3. **Quest engine** in `gameStore`: quest status (available/active/done), current step, flags, `requires`, `onComplete`. This is a save-shape change: bump `SAVE_VERSION`, add a migration and a test.
4. **Step runners** in `ChallengeScene`: `listen` (lines then questions), `read` (reuse `readingTask`; render `\n\n` as paragraphs), `directions` (world triggers on `target`/`wrongTargets`, a replay-directions button, a perfect-run tracker for `perfectBonus`), `pickup`, `talk`.
5. **Interactable world tiles**: the quests need interaction at the notice board (17,13), grave (3,24) and the other graves, anvil (6,18), forest figure sides (10,5)/(12,5), dead tree (25,13). Either Tiled objects (e.g. a new `interact` class with an `id` property) or coordinate checks from the content. The map README says unknown classes are rejected, so a new class needs adding to the loader.
6. **Exit gating**: the strażnik's `blocksExit` on `to-forest`; the `to-bagna` exit opens only with `a1-gate-passed`.
7. **Gate challenge task**: draw by type, score, intro/outro lines, rewards, retry.
8. **Items**: add `podkowa` (new kind `charm`), and quest items `koszyk`, `dziurawiec`, `list-jana` (new kind `quest`, not sellable) to `content/items.json`. `list-jana` should be re-readable from the inventory.
9. **Quest log**: list titles (`title`, with `titleEn` as a hint), current step, and replay of the step's voiced lines (essential for `directions`).
10. **Rewards**: grant grosze/XP/items on quest completion; one-off (no farming by replaying).
11. **Map tweaks (optional, for Rob)**: same neutral herb prop on both sides of the forest figure (10,5) and (12,5), so the right one can't be picked by sight; an old oak in the leszy's clearing; no visible basket at the grave. `ognik` exists in `enemies.json` but is not placed on the forest map; the texts mention ogniki over the marsh, so one by the bog would fit.

## Conventions for adding content
- Line ids: `a1-<npc>-amb-NN` (ambient), `a1-<npc>-st-NN` (state), `a1-<npc>-shop-<event>`, `a1-qN-NN` (quest), `a1-gate-…`.
- Keep the timeline (Monday evening at the inn, Tuesday dawn at the forge, player arrives on day 3).
- Flag anything uncertain in `_note` (or `_notes` at file level). Set `"reviewed": true` only after Rob has checked it.
