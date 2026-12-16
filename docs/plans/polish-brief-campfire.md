# Brief for a Polish-fluent writer: Jan's campfire talks

Give a Polish-fluent LLM this whole file plus these attachments:

| Attach | What it fills in |
|---|---|
| `content/campfire.json` | Jan's 6 campfire talks and the 3 notices |
| `content/area1/SIDE.md` | Only for context: how questions and glossaries are written in this game |
| `content/area1/quests.json` | Only for context: notice-03 about Jan's disappearance (search for "Jan the woodcutter") |

Ask it to return `campfire.json` filled in, valid JSON, with every `TODO_PL` / `TODO_EN` replaced. The file's `_spec`
says exactly what's needed; this brief adds the story. Rob reviews the result before anything is marked `"reviewed": true`.

---

## The game, in short
*Błądź i Zgiń* is a dark, turn-based RPG set in medieval Poland, made for an adult English speaker learning Polish
(B1 → lower C1). The tone is grim Slavic folk horror: mist, marshes, upiory, the leszy. Atmospheric, never gory.

A mist that steals words creeps out of a castle at the head of the valley. The player is an outsider (*obcy*,
*przybysz*) who barely speaks Polish. He is male. **Never use his name**; nothing here may hint at who he really is
beyond what is listed below.

## Jan
- **Before:** the village woodcutter from Area 1, married to **Kasia**. He went into the forest for wood and never came
  back (the sołtys's notice asks after him). He was taken by the mist, which took his words.
- **Area 2 (Bagna, the marshes):** the player finds him alive in the fog, **mute**. He joins the party: a big, quiet
  man with an axe who stands between the player and whatever comes out of the water.
- **He talks by writing on birch bark** (*kora brzozowa*) with a knife or charcoal: short, plain, sometimes broken
  off. Spelling may slip a little where it shows his state (say so in `_notes`), but the Polish must stay correct
  enough to learn from.
- **What he carries:** guilt and longing for Kasia (he can't tell her anything, and fears she won't know him); the
  memory of the forest and the mist taking his voice word by word; a growing, wordless loyalty to the player. He
  has noticed that the mist seems to be *looking* for the player. His main story note, „Szukają ciebie.”, belongs
  to a story quest, **not** to these talks: don't use it here, but talk 5 or 6 may circle near it (unease, not reveal).
- **Choice 2 (Area 2):** the player may free Jan's voice from the Wodnik's pot. Then Jan speaks again, haltingly.
  Talks 4–6 also have a `spoken` version for that case: the same moment, said aloud in his broken, simple speech
  (short sentences, pauses „…”, plain words; B1). Voice: `man-gruff`.

## What each talk needs
A campfire talk is a quiet moment at a wayside shrine (*kapliczka*) after the day's walking. Six talks, in order,
building trust. Rough arc (adapt freely):
1. A practical note: he thanks the player, or warns about the marsh (what to step on, what not to follow).
2. The forest: the day the mist came; the words going one by one.
3. Kasia: something small he remembers about her (a song, her hands, an argument he regrets).
4. A question he can't ask aloud: will she know him? Does the player have someone waiting?
5. The mist: it went past other people to follow the player. He doesn't understand why. Unease, not explanation.
6. Loyalty: he will not leave the player. Something he would write to Kasia, if he could send it.

For **every talk**:
- `note.title`: 1–4 words. `note.text`: 40–90 words, **B1+** (Area 2): prepositions of motion + case, perfective
  future, the conditional where natural. `note.en`: a faithful English translation.
- `note.glossary`: 3–6 words a B1 learner may not know, `{ form, base, english }`; **every `form` must appear
  exactly in `note.text`**.
- `question`: needs inference, not keyword matching. 4 answers, **the first is correct**, the wrong ones plausible
  and close in wording. `explanation`: 1–2 sentences in English saying why.
- **Answer language** (`question.lang`): Area 2 is the first step of the ramp from English to Polish answers
  (ROADMAP, "Answer language ramp"). For talks **1–3, write Polish answers** (`"lang": "pl"`, prompt and answers in
  simple B1 Polish, one level easier than the note). For talks **4–6, keep English** (`"lang": "en"`). The spoken
  versions keep English answers.
- `spoken` (talks 4–6): 2–3 lines, each `{ id, voice, text, en }` (keep the ids and voice), plus its own question
  (`lang: "en"`) about what was **heard**.

## The three notices (`labels`)
Short, B1, masculine forms for the player are fine (Area 2):
- `trustUp`: after an understood talk, that the companion trusts the player more. Must contain `{name}`, and must
  work for any companion name (avoid inflecting `{name}`: put it first, as the subject).
- `unlocked`: a new combo skill. Must contain `{skill}` (a skill name in quotes, uninflected).
- `missed`: after a missed talk, that the companion will share it again another time. Must contain `{name}`.
Fill each `…En` with the English.

## General rules
- Natural, contemporary Polish, slightly old-fashioned where it fits. Correct diacritics; typographic quotes „…”.
- Facts: if unsure, leave the fact out.
- If anything is uncertain, add a note to `_notes` (create it at the top level). Keep `"reviewed": false`.
- Don't change `_spec`, ids, voices, `when`, `level` or any field not marked TODO.

## Checklist before returning
- [ ] Valid JSON, `_spec` unchanged, no `TODO_PL` or `TODO_EN` left.
- [ ] 6 notes of 40–90 words, B1+, each with an English translation and a glossary whose forms appear in the text.
- [ ] Talks 1–3: Polish answers (`lang: "pl"`); talks 4–6 and every spoken version: English answers.
- [ ] Every question needs inference; the first answer is correct; wrong answers are close.
- [ ] Spoken versions: halting, simple, 2–3 lines each.
- [ ] `{name}` and `{skill}` kept in the notices.
- [ ] „Szukają ciebie.” is not used; the player's name appears nowhere.
- [ ] Anything uncertain is in `_notes`.
