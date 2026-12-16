# Brief for a Polish-fluent writer, round 2: perks, Weles's bargain, Area 1 retrofits, the prolog

Give a Polish-fluent LLM this whole file plus these attachments:

| Attach | What it fills in |
|---|---|
| `content/perks.json` | Level-up perks: names, descriptions, panel labels |
| `content/death.json` | Only its `bargain` block: Weles's bargain |
| `content/area1/retrofits.json` | Area 1 retrofits: lines and texts that plant the mysteries |
| `content/prolog.json` | The prolog „Granica” |
| `content/area1/SIDE.md` | Schema for the listening items in retrofits.json |
| `content/area1/readings.json` | Only for context: the priest's notice `a1-r-notice-04` |

Ask it to return the four JSON files filled in, valid JSON, with every `TODO_PL` / `TODO_EN` replaced. Each file has a
`_spec` field that says exactly what's needed; this brief adds the story context. Rob reviews the result
before anything is marked `"reviewed": true`.

---

## The game, in short
*Błądź i Zgiń* is a dark, turn-based RPG set in medieval Poland, made for an adult English speaker learning Polish
(B1 → lower C1). The tone is grim Slavic folk horror: mist, marshes, upiory, the leszy. It's atmospheric, never gory.

**The story behind these texts.** A mist that steals words creeps out of a castle at the head of the valley. The dead
whose names nobody says can't rest. Twenty-five years ago the castle's lord made a pact with Czarnobóg to save his
daughter from the plague. The price was a child's name, given up by the village elders, among them the man who is now
the sołtys, Wojciech. The child, a widow's baby, was sent abroad to grow up where nobody speaks Polish. The player is
that child, now a grown man. He doesn't know any of this. He arrives as an outsider (*obcy*, *przybysz*) who barely
speaks Polish, carrying a letter he can't read. The widow is Dobrawa, now the village herbwoman. She can't recognise
him, because a nameless child is forgotten even by its mother, but she is drawn to him. Her husband's grave has a
cross with the name scratched off.

**The player is male, and his name is a secret.** Never use his name.

## General rules for all Polish
- Natural, contemporary Polish, slightly old-fashioned where it fits. Correct diacritics; typographic quotes „…”.
- **Area 1 and the retrofits:** B1, and never address the player with gendered forms (no *byłeś/byłaś*, *sam/sama*).
- **Weles speaks simple Polish** (A2–B1): short sentences, common words. He is old, cold and patient.
- Hints, not reveals: nothing in these texts explains the mystery.
- If anything is uncertain, add a note to the file's `_notes` array (create it if missing). Keep `"reviewed": false`.
  Don't change `_spec`, ids, voices, numbers or any field not marked TODO.

---

## 1. `content/perks.json`: level-up perks
Every two levels, the player chooses one of two perks. The effects and the English are already written; the game
needs the **Polish name and one-line description** of each perk, plus the panel's labels.
- Names: short, evocative noun phrases in the folk register, like the battle skills („Pochodnia”, „Żelazna podkowa”).
  A perk is a knack or a blessing, not a game term: think „Oko tropiciela”, not „Bonus do obrażeń”.
- Descriptions: one plain B1 sentence saying what it does, matching the English exactly. Numbers as digits, e.g. „+15%”.
- Follow the file's `_spec` for the labels.

## 2. `content/death.json` → `bargain`: Weles's bargain
When the player dies, Weles (the god of the dead) normally tests his listening. Now he first offers a shortcut: give
him one word the player has mastered, and he lets the player go back to life with everything. The word is gone. It
blurs again in the letter and must be learnt again. WORLD_PLAN's model line: „Oddaj mi jedno słowo, a oddam ci sakiewkę.”
("Give me one word, and I'll give you back your purse.")
- `offer`: 2 lines (the offer; a warning that a given word is gone until learnt again).
- `taken`: 1 line after he takes it: satisfied, a little sinister.
- `labels`: the UI strings listed in `_spec`. `inBook` must contain `{set}`, `breaksSpell` must contain `{spell}`.

## 3. `content/area1/retrofits.json`: planting the mysteries in Area 1
Small additions to the existing village and forest. Most lines already have a model in WORLD_PLAN, quoted in `_spec`.
Keep those if they're natural, or improve them. Each needs an English translation.
- **Dobrawa** (herbwoman, the player's mother without knowing it): 2 ambient lines and a short narration line for
  when she hums a lullaby.
- **The grave**: the text for her husband's cross with the name scratched off.
- **Sołtys Wojciech** (one of the elders who chose the child): one line urging the player to leave.
- **The priest's notice**: one added sentence about sins the whole village keeps silent about. Read
  `a1-r-notice-04` in `readings.json`. Say which sentence it follows. It must not change the answers to the
  notice's 4 questions.
- **Old people's talk**: 2–3 new listening items about the plague year, when the plague passed the valley by and the
  castle bells stopped ringing. Use the full listening-item schema from `SIDE.md` (format gist, detail, who or tone;
  4 options; explanation; keyPhrase; glossary of 2–5 words that appear in the lines). Put them in the `listening`
  array, ids `a1-l-plague-001` onwards.
- **The dying leszy**: one line when he is beaten: the mist isn't from his forest.

## 4. `content/prolog.json`: „Granica” (The Border)
The very first five minutes. The player walks a forest road toward the village in thick mist. Voices speak Polish, and
there is no transcript: the player should feel what it means to have no words. Something follows him. At the gate,
the guard Zbyszko challenges the stranger, sees the mist behind him and drags him through.
- `whispers`: 6–8 short lines from the mist, in order along the road. Lost people: half-sentences, names that
  break off, someone asking who they are.
- `follower`: 3 lines from the thing that follows, closer each time. Never say what it is.
- `gate`: 4–6 lines, mostly Zbyszko (voice `guard`), fast and rough, as to someone who doesn't understand. He may use
  masculine forms for the player (the prolog comes before Area 1's neutral rule matters).
- Voices allowed: `woman`, `child`, `old-man`, `old-woman`, `creature`, `guard`.

---

## Checklist before returning
- [ ] Four valid JSON files, `_spec` unchanged, no `TODO_PL` or `TODO_EN` left.
- [ ] Every Polish line has an English translation.
- [ ] Area 1 retrofits: no gendered forms for the player; B1.
- [ ] Weles: simple Polish; `{set}` and `{spell}` placeholders kept in the labels.
- [ ] Listening items follow `SIDE.md`: every glossary form appears in the lines; options plausible and close.
- [ ] The player's name appears nowhere.
- [ ] Anything uncertain is in `_notes`.
