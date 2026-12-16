# Brief for a Polish-fluent writer: the letter and Księga Słów

Give a Polish-fluent LLM this whole file plus three attachments:
- `content/letter.json`
- `content/book.json`
- `docs/plans/area1-lemmas.txt`

Ask it to return the two JSON files filled in. Rob reviews the result before it's marked `"reviewed": true`.

---

## The game, in short
*Błądź i Zgiń* is a dark, turn-based RPG set in medieval Poland, made for an adult English speaker learning Polish
(B1 → lower C1). The tone is grim Slavic folk horror: mist, marshes, upiory, the leszy. It's atmospheric, never gory.

**The story behind these texts.** A mist that steals words creeps out of a castle at the head of the valley.
Twenty-five years ago the castle's lord, Racibor, made a pact with Czarnobóg to save his daughter from the plague. The
price was a child's name, given up by the village elders. That child, a widow's baby, was sent abroad to grow up where
nobody speaks Polish. The player is that child, now a grown man. He doesn't know any of this. He arrives in the valley
as an outsider (*obcy*, *przybysz*) who barely speaks Polish, carrying a letter he can't read.

**The player is male, and his name is a secret.** Never use his name anywhere. It is revealed only at the very end.

## General rules for all Polish
- Natural, contemporary Polish, slightly old-fashioned in tone where it fits (a mother's letter, a book of spells),
  but nothing archaic or hard to look up.
- Correct diacritics; typographic quotes „…”.
- Level: B1 for Area 1 material, rising to lower C1 by Area 6 (details below).
- If anything is uncertain (a word choice, a collocation, a register), add a note to the file's `_notes` array
  (create it if missing). Rob checks every note.
- Keep `"reviewed": false`. Don't change `_spec`, ids, `frameShare`, `finale` or any number.

---

## File 1: `content/letter.json`, the letter

### What it is
A letter of ~120 words, signed „Twoja matka”. It reached the player abroad and drew him home. It's a forgery: the
castle wrote it as bait to lure him back. In the game every word starts blurred and clears as the player learns it, so
the text fills in over 30+ hours.
- **It must read like a mother's longing** for most of the game: love, guilt, urgency, homesickness, hints of danger.
- **One or two lines near the end are the twist.** They stay locked until Area 4 and reveal that it's bait. The model
  line is „Zamek czeka na ciebie.” ("The castle is waiting for you."). Without being obviously false, those lines
  should feel colder, or wrong, once revealed.
- A sharp reader may notice small oddities on a re-read (e.g. no personal memories only a real mother would know). That's good.

### Fixed points
- Line 1 is already there: „Wróć do domu, zanim…” (given: readable from the start). Keep it exactly.
- The last word of the letter is „synku” ("my son"). It's the last word to clear in the game.
- The signature „Twoja matka” is already in the file (`signature`), shown below the text. Don't repeat it in the lines;
  „synku” is the last word of the last line.
- Never write the player's name. Don't name the mother, the village, or the castle's lord.
- Masculine forms for the reader are fine (he is a son).

### What to fill in
1. **`lines`**: 12–16 lines, about one sentence each, 100–140 words in total including line 1. Each line has:
   - `id`: keep the pattern `l01`, `l02`, and so on, in order.
   - `text`: the Polish.
   - `en`: a faithful English translation.
   - `lockedUntil`: only on the twist line(s); use the value `"a4-letter-turns"`.
   - Replace the placeholder lines. Keep line 1, and make the last line end with „synku”.
2. **`words`**: the **key words**. Choose **1–3 per sentence, erring towards more**: the letter should be genuinely
   hard to finish.
   - Each key word maps from the exact form as written in the text to its **lemma (base form)**.
   - Every other word is a frame word: it needs nothing, and it clears automatically once half its line's key words
     have cleared.
   - Lemma spelling rules: lowercase. Verbs as an aspect pair `"imperfective / perfective"`, e.g.
     `"wracać / wrócić"`, exactly as in `area1-lemmas.txt`. Nouns in the nominative singular; adjectives in the
     masculine nominative singular.
   - The same form may occur in two lines only if it has the same lemma both times.
   - Line 1 needs no key words. Every other line needs at least one; the last line needs one besides „synku”.
3. **`areas`**: every key lemma → the area (1–6) where the player will learn it. This spreads the letter over the whole game:
   - **Area 1** (B1: village and forest): about 25% of key words. They **must** be lemmas from `area1-lemmas.txt`,
     spelled exactly as there. Words glossed more often (third column) clear sooner.
   - **Areas 2–6**: the rest, fewer per later area but some in every area, matching each level and theme. These
     lemmas don't exist in the game yet; the areas' content will be written to teach them, so choose words worth
     learning.
     - Area 2, B1+: marsh, drowning, water spirits, a mute man.
     - Area 3, B2−: market town, trade, numbers, prices, prison, a trial.
     - Area 4, B2: Baltic port, letters and contracts, ships.
     - Area 5, B2+: mountains, a mine, an old knight, oaths.
     - Area 6, lower C1: castle, court, guilt, pacts, inheritance.
   - The twist line(s) should lean on Area 4–6 lemmas. „synku” is the lemma `"syn"`, area 6.
4. **`itemName`**: the letter's name as an inventory item (e.g. "List", or something short and evocative).
5. **`itemDescription`**: one sentence, shown in the inventory: a letter in a language he can't read.
6. **`labels`**: UI strings. What each one is for is described in `_spec.labels`.
   - `percent` must contain `{n}` (the number), e.g. „List: {n}%”.
   - `toast` is a very short line shown when a word clears, e.g. something like "a word in the letter grows clear".
   - `hint` says: tap a clear word to see what it means.
   - `lineEn` is the label of an on/off switch: show a fully clear line in English.

---

## File 2: `content/book.json`, Księga Słów (the Book of Words)

### What it is
A book that fills as the player masters words. Words are grouped into **themed sets of 5–8**. Completing a set unlocks
a **Zaklęcie** (spell). It's either a battle skill (an attack with an element) or a passive (a small permanent stat
bonus). The idea: words are power, and knowing all the words of fire gives you a word of fire.

### What to fill in: Area 1 only, 5–6 sets
For each set (copy the two example sets for more; keep the ids in the pattern `a1-set-3` / `a1-spell-3`):
1. **`words`**: 5–8 lemmas, **only from `area1-lemmas.txt`**, spelled exactly as there (first column).
   - No lemma may appear in two sets.
   - Prefer lemmas glossed 2+ times (third column), but a good theme matters more.
   - Themes should feel like the setting: fire and light, the forest, the dead and the grave, water and the bog,
     the hearth and home, fear and protection, the weather…
   - The words must actually belong to the theme.
2. **`name`** (Polish) and **`nameEn`**: the set's title, e.g. „Ogień” / "Fire".
3. **`spell.name`** and **`spell.nameEn`**: a short noun phrase in the style of the existing battle skills
   („Pochodnia”, „Żelazna podkowa”, „Srebrny nóż”, „Gromnica”), e.g. „Słowo ognia” / "Word of Fire".
4. **`spell.lore`**: 1–2 sentences in Polish (B1), shown on the spell card: what the spell is, in folk-tale terms.
5. **`spell.kind`**: `"skill"` (an attack) or `"passive"` (a permanent bonus). Aim for about two-thirds skills.
   - For a skill, suggest an element in `skill.type`: `ogien`, `srebro`, `zelazo` or `swiatlo`.
   - For a passive, suggest one stat in `bonus`: `maxHp`, `attack`, `defence` or `speed`.
   - Claude sets the actual numbers.
6. **`labels`**: UI strings, described in `_spec.labels`. `title` is „Księga Słów”. `progress` must contain `{n}`
   and `{total}`.

---

## Checklist before returning
- [ ] Both files are valid JSON, with `_spec` unchanged.
- [ ] Letter: 100–140 words; line 1 unchanged; last word „synku”; twist line(s) have `lockedUntil`; no names.
- [ ] Letter: every non-first line has 1–3+ key words; each key form appears in the text; every key lemma has an area.
- [ ] Letter and book: all Area 1 lemmas copied exactly from `area1-lemmas.txt`.
- [ ] Book: 5–6 sets of 5–8 words; no lemma in two sets; every name, lore and label filled.
- [ ] No `TODO_PL` or `TODO_EN` left; anything uncertain is noted in `_notes`.
