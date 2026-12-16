# Plan: the letter (§5.2) and Księga Słów (§5.3)

**Status: proposal, waiting for Rob's OK. Nothing is built yet.** Sources: `docs/WORLD_PLAN.md` v2 §2.3, §5.2, §5.3, "Still open".
Content skeletons: `content/letter.json` and `content/book.json`. Each has a `_spec` saying what Rob needs to write.
Claude writes no Polish. Every Polish string is `TODO_PL` until Rob supplies it.

---

## 0. One shared idea: inscribed words

Both systems ask the same question: "has the player mastered this lemma?" Today mastery is `box ≥ MASTERED_LEVEL` (4) in
`save.words` (`src/words/mastery.ts`). A word drops back to box 0 on any miss, though, so reading the box directly would
make letter words blur again and spells disappear after a single wrong answer. That would feel like a punishment, and
it would leave nothing special for Weles's bargain (§5.8), which exists to take a word back.

So: **a word is *inscribed* the first time it reaches the reveal level, and it stays inscribed.** The letter and the
Księga read only the inscribed set. A later miss still resets the word's review box, but the letter keeps it.
Only Weles's bargain removes a word from the set (§5.8 builds on this).

- Pure functions in a new `src/codex/inscribe.ts`:
  - `inscribe(state, lemmas, now)` adds any lemma at or above the reveal level that isn't inscribed yet.
  - `uninscribe(state, lemma)` is for the bargain later; it gets a test now.
  - `inscribedSince(state, t)` lists lemmas inscribed after `t`, for the "new" highlights.
- Hook: `recordResult()` (`src/words/record.ts`) calls `inscribe` in the same `store.update()`, right after `applyResult`.
  This is the only place boxes go up, so no task needs changing.
- **Reveal level: `INSCRIBE_LEVEL` = 3 (Rob, 2026-12-16).** A new constant next to `MASTERED_LEVEL` (4), which keeps its
  meaning in the word stats. Reviews are spaced on **two clocks** (Rob, 2026-12-16, save v7): a word is due again after
  the calendar interval (10 min, 1 day, …) **or** the play-time interval (5 min, 30 min, 2 h, … of active play,
  `PLAY_INTERVALS` in `src/words/mastery.ts`), whichever comes first. So one long session can inscribe a word after
  about 35 minutes of play, and a player who plays a little every day still gets daily spacing. The play clock
  (`src/state/playClock.ts`, `counters.playMs`) runs only while the tab is visible and the player is active.

## 1. Save data: v4 → v5

```ts
SaveData.codex: {
  /** lemma → when it was inscribed (ms). Sticky; only Weles's bargain removes one. */
  inscribed: Record<string, number>;
  /** When the letter / the Księga was last opened: words inscribed later show as new. */
  letterSeenAt: number;
  bookSeenAt: number;
  /** Setting: tap a fully revealed line for its English. Default true. */
  letterEnglish: boolean;
}
```
- `SAVE_VERSION = 5`; `newSave()` gives `{ inscribed: {}, letterSeenAt: 0, bookSeenAt: 0, letterEnglish: true }`.
- `MIGRATIONS[4]`: copy the v4 save and backfill `inscribed` from every word with `box ≥ INSCRIBE_LEVEL`, using its `lastSeen` as the
  time. Both seen times start at 0, so an old player's first look shows those words as "new".
- `sanitize()`: keep only string keys with finite, non-negative times; default bad seen times to 0.
- The letter item (`list-matki`) goes into the inventory: in `newSave()` for new games, and in the v4→v5 migration
  for existing ones, so old players get it too. This is in the save, not a flag, because it's a real inventory item.

## 2. The letter

### 2.1 Data: `content/letter.json`
```jsonc
{
  "reviewed": false,
  "item": "list-matki",              // item id in items.json (kind "key")
  "labels": { … },                   // panel title, "%" line, toast, hints (TODO_PL)
  "lines": [
    { "id": "l01", "text": "Wróć do domu, zanim…", "en": "Come home, before…", "given": true },
    { "id": "l14", "text": "…", "en": "…", "lockedUntil": "a4-letter-turns" },
    …
  ],
  "words":    { "Wróć": "wracać / wrócić", "tęsknię": "tęsknić", … },  // KEY words: form in text → lemma (save key)
  "frameShare": 0.5,                                                   // see "frame words" below
  "finale":   "synku"                                                // the very last form to clear
  "areas":    { "wracać / wrócić": 1, "dom": 1, … }                   // lemma → area (1–6) whose content teaches it
}
```
- The text is plain Polish, split into lines (roughly one sentence each). The code splits each line into words (runs
  of letters) itself, so Rob never writes tokens.
- **Key words** (`words`) map a form to a lemma **spelled exactly like the glossary `base`** that will teach it,
  including aspect pairs (`"zapominać / zapomnieć"`). That's what ties the letter to the word-mastery keys.
- **Frame words** are every other word in the text (prepositions, *się*, but also plain words like *dom*, *syn*,
  *czekać*). Mastery only exists for glossary words, and B1 basics are never glossed (`docs/plans/area1-lemmas.txt`:
  of 868 Area 1 lemmas, *dom*, *syn*, *czekać* and *wrócić* are not among them). A frame word shows once at least
  `frameShare` (50%, rounded up) of its line's key words are shown, so lines come into focus as wholes.
  Agreed with Rob: **1–3 key words per sentence, erring towards more**, so the letter is genuinely hard to finish.
  The `frameShare` default stays 50%.
- Every line except the given one needs at least one key word.
- `given: true` lines are readable from the start (the translator's first line, §2.2).
- `lockedUntil: <flag>` keeps a line blurred, whatever the mastery, until the story sets the flag. This is needed for
  the Area 4 twist: „Zamek czeka na ciebie” uses words the player will master long before Area 4.
- `finale`: this form („synku”, "Still open" in WORLD_PLAN) clears only once every other word is revealed.

### 2.2 How it reads mastery
`letterView(letter, inscribed, flags)` is a pure function in `src/codex/letter.ts`. It returns each line's tokens as
`{ text, state: "shown" | "blurred" | "new", lemma? }` plus `percent`. A key word is shown when its lemma is
inscribed, its line isn't locked, and it isn't the finale (or the finale's turn has come). A frame word is shown
when at least `frameShare` of its line's key words are shown. Given lines are always shown. Percent = shown word tokens / all word tokens,
rounded down, and it reaches 100 only with the finale.

### 2.3 UI
- **Item:** `list-matki`, a new item kind `key`: never sold, never dropped, never equipped. It's listed in the inventory
  with its percent ("List: 43%") and a button that opens the panel.
- **`LetterScene`** (a `DomPanelScene`): opened from the inventory, or with **L** in the world. Parchment panel in the
  reliable font.
  - Blurred words are drawn as same-length runs of scrambled letters under a CSS blur, so the real word is never in the DOM.
  - Shown words: tap or focus one to see its base form and English (from the word catalog).
  - Newly shown words (inscribed after `letterSeenAt`) fade in with a warm glow; closing the panel sets `letterSeenAt`.
  - Locked lines look the same as blurred ones; nothing hints that a flag is involved.
  - **English for a fully revealed line**, shown on a tap, is a **setting** (Rob, 2026-12-16). There is no settings
    screen until Phase 6, so for now it's an on/off switch inside the letter panel, saved as `codex.letterEnglish`
    (default on). It moves to the settings screen later. `en` is needed per line.
- **Toast:** when a recordResult inscribes a letter lemma, `UIScene` shows a short line („…”, TODO_PL) after the
  current panel closes. UIScene compares `inscribed` before and after each store change, so no task code changes.

### 2.4 The word catalog
`src/words/catalog.ts` only knows the prototype quests and encounters today. It gets extended to every glossary in
`content/area1/` (listening bank, creatures, readings, story-quest variants, relic). The letter's glosses and the
content tests both need it. Later areas are added as their folders appear (one glob).

### 2.5 Tests
- `letter.test.ts` (content):
  - Every `words` form occurs in its text; every non-given line has at least one key word.
  - Every `words` lemma uses the save-key spelling.
  - 100–140 word tokens in total.
  - Exactly one `given` line, and the `finale` form occurs exactly once (in the last line).
  - `lockedUntil` values are non-empty strings.
  - The item exists in `items.json` with kind `key`.
  - Lemmas tagged for Area 1 (in `areas`) appear in the catalog.
  - Lemmas for later areas may be missing until those areas exist; the test lists them so they aren't forgotten.
- `letter.test.ts` (logic, on a small fixture letter, so it doesn't wait for Rob's text):
  - Blurred at start except the given line.
  - Inscribing a lemma shows every form of it.
  - Frame words follow their line's share of shown key words.
  - A locked line stays blurred until its flag is set.
  - The finale stays blurred until everything else is shown.
  - Percent math, including 100 only with the finale.
  - "New" uses `letterSeenAt`.
- `inscribe.test.ts`:
  - Reaching level 3 inscribes the word; dropping to 0 later keeps it.
  - Answering below level 3 doesn't inscribe; `uninscribe` removes the word.
  - `recordResult` inscribes within the same store update.
- `save.test.ts`:
  - A real-looking v4 save (words at boxes 0, 2, 3, 5; items; flags) migrates to v5. The box 3 and box 5 words are
    inscribed, the others aren't, and the letter item is added.
  - A corrupt `codex` field is repaired.
  - A new save has an empty codex.

## 3. Księga Słów

### 3.1 Data: `content/book.json`
```jsonc
{
  "reviewed": false,
  "labels": { … },                               // TODO_PL
  "sets": [
    {
      "id": "ogien", "area": 1,
      "name": "TODO_PL", "nameEn": "Fire",
      "words": ["ogień", "płomień", "żar", "iskra", "pochodnia", "popiół"],   // lemmas, save-key spelling
      "spell": {
        "id": "slowo-ognia", "name": "TODO_PL", "nameEn": "Word of Fire",
        "kind": "skill",                          // "skill" (battle action) or "passive" (stat bonus)
        "skill": { "type": "ogien", "power": 7, "cost": 3, "shieldHits": 2 },
        "lore": "TODO_PL"                         // 1–2 sentences shown on the spell card
      }
    },
    { …, "spell": { "kind": "passive", "bonus": { "defence": 1 }, … } }
  ]
}
```
- **Mechanics are mine and numbers are a first draft** (balance-tested). Names, lore and the choice of words are Rob's.
- `shieldHits` (new, optional, default 1) is how many shield points one hit removes. "Ignores half the shield" becomes
  `shieldHits: 2`. It's a one-line change in `playerStrike` (`src/battle/engine.ts`).
- Passives reuse the equipment `bonus` shape, so `effectiveStats()` just adds the bonuses of completed passive sets.
  Perks (§5.1) can use the same path later.

### 3.2 How it reads mastery
`bookView(book, inscribed, words)` is a pure function in `src/codex/book.ts`. For each set it returns its words, each
as inscribed, met (with its current box 0–2), or unmet; how many are inscribed out of the total; and whether the set is
complete. `unlockedSpells(state)` gives the completed sets' spells. A set is complete when all its words are inscribed.
So it's sticky, and only Weles's bargain can break it (the bargain screen will warn about that).

### 3.3 UI
- **`BookScene`** (a `DomPanelScene`): **K** in the world, and a button in the inventory.
  - One page per area (only areas reached), with a card per set: name, `n/total`, and a row of word slots.
  - Slot states:
    - Inscribed: base form + English.
    - Met but not inscribed: base form + level pips (0–3), so the player sees what to practise.
    - Unmet: an empty slot, so discovering words stays a small surprise.
  - Spell card: locked shows the English effect line; unlocked lights up, with the lore text.
  - New since `bookSeenAt`: a glow, like the letter.
- **"Ćwicz" on a set** (optional, cheap): opens the parish school's vocabulary review limited to that set's due words.
  It reuses `review` in `src/side/school.ts`.
- **Battle:** `battleSetup()` (`src/battle/session.ts`) appends the unlocked skill spells to the player's skills, so
  they show under „Umiejętności”, marked as spells. Passives are already inside `effectiveStats`.
- **Toasts:** "a word was written into the Księga" and "spell unlocked" (TODO_PL), from the same UIScene diff as the letter.

### 3.4 Tests
- `book.test.ts` (content):
  - Unique set ids and spell ids, with no clash with `battle.json` skills.
  - Each set has 5–8 words, and no lemma sits in two sets.
  - Each Area 1 lemma is in the catalog, and Area 1 sets use only Area 1 lemmas.
  - `skill.type` is a damage type; `bonus` keys are stat names.
- `book.test.ts` (logic, fixture):
  - Slot states; completion only when all words are inscribed; completion sticks after a miss.
  - Unlocked skills appear in `battleSetup`; passive bonus appears in `effectiveStats`.
- `engine.test.ts`: `shieldHits: 2` takes 2 shield points and can break a 2-point shield in one hit.
- `balance.test.ts`: the leszy band is rerun with all Area 1 spells unlocked. The win rate must stay below a cap,
  so spells help without making the boss trivial.

## 4. Order of work after the OK
1. Inscribed words + save v5 + migration test (no UI).
2. Catalog extended to Area 1.
3. Letter logic and content tests (fixture), LetterScene, item, toast.
4. Book logic, `shieldHits`, spells in battle and stats, BookScene.
5. Rob's Polish dropped into `content/letter.json` / `content/book.json`; the content tests then enforce it.

Each step is its own commit, with `npm run check` passing.

## 5. What Claude needs from Rob (Polish)
The exact list is in each file's `_spec`. In short:

**Letter (`content/letter.json`)**
1. The letter text, ~120 words (100–140), signed „Twoja matka”, split into ~12–16 lines.
   - The first line is „Wróć do domu, zanim…”.
   - It reads like a mother's longing until the Area 4 line(s), which turn it into bait („Zamek czeka na ciebie.”).
   - The last word is „synku”.
2. An English translation for every line.
3. A lemma for every key word, spelled like the glossary `base` that will teach it, and an area tag for each
   (1–6). Rough spread: Area 1 ~25%, then fewer per area; later-area words must then appear in those areas' glossaries.
4. Which words are key words: 1–3 per sentence, erring towards more (the rest are frame words).
5. Which line(s) are locked until Area 4.
6. Item name and description, and the UI labels listed in `_spec.labels`.

**Księga Słów (`content/book.json`)**
1. Area 1 sets: 5–6 themes, 5–8 lemmas each, taken from Area 1 glossaries (`docs/plans/area1-lemmas.txt` lists all 868).
   - Only lemmas in that list can be mastered. WORLD_PLAN's *Ogień* example mostly can't: only *ogień* and *pochodnia*
     are glossed in Area 1. Pick from the list, or add glossary entries for the missing words to existing items
     (a content change Rob would review).
   - The third column shows how often each word is glossed. Words glossed 2+ times come up more and fill sets faster;
     only 68 lemmas are glossed 3+ times.
2. Per set: a Polish name and an English name.
3. Per spell: a Polish name, an English name and 1–2 sentences of lore.
   - Say whether each spell should be a skill or a passive. Claude proposes the numbers.
4. The UI labels listed in `_spec.labels`.
