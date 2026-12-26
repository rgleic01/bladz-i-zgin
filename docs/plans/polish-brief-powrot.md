# Brief: Powrót (the return) and Pamięć II (playing Dobrawa), early B2 → B2

For the Polish content session. Like Area 4, this act comes in **rounds**. For each round: write the files it names
straight into the repo, run `npm run check`, push a branch `content/powrot-<round>` (e.g. `content/powrot-r1`) and
open a pull request. In the PR, list anything you're unsure about and any check that fails. Claude Code reviews,
merges, voices the lines and builds the code side. Keep `"reviewed": false` everywhere. Rob says "next" between rounds.

**Checks that may fail, and that's fine:** a round can land before its map or code exists. If a check fails *only*
because of that, say so in the PR and leave it; Claude Code fixes it on merge. Anything else that fails is yours to fix.

Read first:
- `docs/WORLD_PLAN.md`: §2.1–2.5 (the truth, the cast, the clue table: row "Interlude"), §2.7 (the endings: what
  must stay possible), §3.3 (Powrót, Pamięć I and II), §7 (language), §8 ("Silence as a mechanic").
- `docs/plans/polish-brief-pamiec1.md` and `content/area2-pamiec1/` (the first memory: its rules carry over).
- `content/area1/npcs.json`, `content/area1/places.json` (the village as the player left it) and the Area 4 files in
  `content/area4/` (the closest models for every file below; copy their shape).
- `content/area1/README.md` and `content/area1/SIDE.md` (schemas).

---

## The act in short
- **Where:** after the port's gate („Próba fal”, `a4-gate-passed`) the road leads south, back inland, to **the first
  village**, the one from Area 1. It has been **swallowed by the mist** since the player left. Same layout as the
  Area 1 village (map **`powrot`**, a copy of `village` in thick mist), but nothing is as it was.
- **Silence:** no music at all, only wind. Villagers stand where they always stood, **mute**: the mist has taken
  their words. What the player hears are **echoes**: the last words people said, hanging in the mist, with a word
  missing where the mist took it (the new format `echo`, below). Voices come through the mist **muffled**.
- **The party:** Jan (this is *his* village: his and Kasia's house is here; Kasia stayed at the inn in the market
  town, Area 3) and **Sroka, only if she was forgiven** (`a4-sroka-forgiven`; if `a4-sroka-sent-away` she is gone).
  Jan is mute with bark notes, or speaks in short broken sentences if `a2-jan-voice`. Write such lines with `when`.
- **The player:** an outsider, **male**, masculine forms. **Never his name** (Mieszko is the Area 6 reveal), never
  *synku*, never anything that says outright he is the child of the bargain.

### Story beats (clue table, row "Interlude"). Hints, never explanations.
**Powrót, part 1** (Round 2): arriving at the east gate (Zbyszko the guard stands there, mute; the gate is open and
nobody keeps it). The square, the inn (empty; the innkeeper sits at a table with nobody to serve), the forge (cold),
the church (locked; a note on the door in the priest's hand: he has gone; see Round 1's readings). The echoes tell
what happened in the weeks since the player left: the mist came over the palisade, people stopped being able to say
names, then anything. **Dobrawa's hut is empty**: the door open, the herbs dry, the hearth cold. In it, **a small
wooden toy** with letters carved into it, scratched out (the toy the silent man was carving in Pamięć I). The
player picks it up, and the memory takes him.

**Pamięć II** (Round 3): he plays **as Dobrawa**, the night she gives her child away. See "Pamięć II" below.

**Powrót, part 2** (Round 4): he wakes in the hut, the toy in his hand. **Dobrawa is at her husband's grave**
(the cross with the scraped-off name, Area 1's basket quest): mute, humming. The mist can't take a tune, so she still
hums the lullaby (no words; the code plays the melody). She doesn't know him. Then **Wojciech**, the sołtys, mute in
front of his house: when the player comes to him he **points at himself** (an unvoiced narration: what he does, his
face; the player has just seen young Wojtek in the memory). If Sroka is there, she says what she saw in the archive
was true. Then the road out of the village towards the mountains (Area 5), which stays closed for now.

### Decisions made in this brief (tell Rob in the PR if you change any)
- Dobrawa is not in her hut but at the grave, humming. (The world plan says the hut is abandoned; this keeps that
  and gives Part 2 its scene.)
- The priest has left the village before the player arrives, of his own will (his note on the church door). Area 6
  finds him at the crypt door, so his note may hint where he went, never say it.
- In Pamięć II the people of the old village call her **Dobrawo** (vocative): this is how the player learns that the
  woman of both memories is the herbwoman from Area 1. Nobody says the child is the player.
- The midwife (young Babka Hanka, Area 3's accused) arranges the salt merchant. Wojtek knows and keeps away.
- Powrót has **no boss and no gate**: it's an interlude, like Pamięć I. Enemies in the mist are Claude Code's
  (upiory, numbers only). No chests and no relic in `content/area4-powrot/` (they would clash with Area 4's).

### The village in the mist (who stands where, Round 2 writes their states)
| Area 1 NPC (id) | In Powrót |
|---|---|
| Sołtys Wojciech (`soltys`) | Mute, in front of his house. Avoids the player until Part 2, then points at himself. |
| Karczmarz Maciej (`karczmarz`) | At a table in the empty inn, wiping the same tankard. |
| Kowal Bogdan (`kowal`) | At the cold forge, hammer in hand, not striking. |
| Kupiec Dobiesław (`kupiec`) | Behind his stall, goods untouched; no shop. |
| Strażnik Zbyszko (`straznik`) | At the open east gate, spear on the ground. |
| Bakałarz Wit (`bakalarz`) | By the church, a slate with children's names he can't read any more. |
| Skarbnik Bogumił (`skarbnik`) | By his strongbox: the bank still works (Claude Code keeps it), he just can't talk. |
| Zielarka Dobrawa (`zielarka`) | Not in her hut. At the grave in Part 2 (above). |

Mute NPCs get only **unvoiced narration** (`ambient` text with `en`, no voice): what they do, a gesture, what the
player sees in their face. Two or three short lines each. New NPC ids for this map: `pw-<name>` (Claude Code moves
the Area 1 people's sprites over; you write their Powrót lines on the `pw-` ids).

---

## Language: early B2 → B2 (WORLD_PLAN §7)
- **Powrót** stays at **Area 4's level** (early B2): same grammar, shorter sentences, generous glossaries. **No
  `pace: "fast"` anywhere in Powrót** (muffled and fast together is too much).
- **Grammar in focus, Powrót:** **cases in context** (the echo format lives on them: which form fits the frame:
  *bez* + genitive, *z* + instrumental, the object of a negated verb, numerals), and **aspect** (*przychodził* /
  *przyszedł*), as review.
- **Pamięć II** is **B2** (WORLD_PLAN: "all dialogue is B2"), at a calm pace: the **conditional** (*gdybym mogła…*,
  *żeby nikt nie…*), **reported speech**, **feminine past forms** for the player, who is a woman here (see below),
  softened imperatives and requests (*Niech pani…*, *Proszę go…*).
- **Answer language:** Polish questions and options by default (`"lang": "pl"`), worded a level below the lines.
  English only for the first ~10 items of the new format (below) and for the hardest difficulty-3 items if Polish
  options would give the answer away. Mark which in `_note`.

### New: listening format `echo` (built 2026-12-25)
The word the mist took. One line of the item holds **`___`** (three underscores) where a word is missing. The
recording has a **pause** there and the whole line sounds muffled (Claude Code renders it so). The player hears the
sentence around the silence and picks the missing word from four Polish options. The panel asks „Jakie słowo zabrała
mgła?” (fixed prompt; no `question` needed).
```json
{
  "id": "pw-l-echo-001",
  "format": "echo",
  "lines": [{ "voice": "woman", "text": "Zostawiłam ___ przy studni, a rano już go nie było.",
              "en": "I left the bucket by the well, and in the morning it was gone." }],
  "options": ["wiadro", "wiadra", "wiadrem", "wiadrze"],
  "answer": "wiadro",
  "explanation": "„Zostawiłam” takes the accusative: wiadro or (plural) wiadra. „Go nie było” is singular, so: wiadro.",
  "keyPhrase": "Zostawiłam wiadro",
  "glossary": [{ "form": "wiadro", "base": "wiadro", "english": "bucket" }],
  "tags": ["village", "echo"], "difficulty": 2, "lang": "pl", "reviewed": false
}
```
Rules:
- **Exactly one `___`** in the item's lines (other lines of a dialogue are complete). `answer` is the missing word or
  a short phrase (no spaces around it). The validator checks the glossary and `keyPhrase` against the line *with the
  answer filled in*, so both may contain the missing word.
- **Only one option may fit.** The others fail on grammar (wrong case, gender, number, aspect, person: usually forms
  of the same lemma, as above, where *go* rules out the plural) or on meaning (a word of the right form that the rest
  of the item rules out). Check every wrong option against every clue in the sentence: in the example, *kosz* would
  be a bad fourth option, because „Zostawiłam kosz…, a rano już go nie było” is fine Polish. Difficulty 1: the frame
  decides at once; 2: it needs the case or aspect; 3: it needs the other line or the story.
- **Never a name** as the answer: the player can't infer names. (Names *are* what the mist took first: a line may
  say so, with the gap on another word.)
- `en` gives the **full** meaning, missing word included (it shows only after the answer).
- Who speaks: villagers (their real voices: `old-man`, `man`, `man-gruff`, `woman`, `old-woman`, `child`, `guard`),
  the last things they said before the words went. Small, everyday, and sometimes, between the lines, about the mist
  and about a child nobody remembers.

### New: `"muffled": true` on any voiced line (built)
Any line can carry `"muffled": true`: it is rendered through the mist like the echoes. Use it in Powrót for voices
that come through the mist (an echo inside a quest, a voice at the palisade); **not** for Jan or Sroka, who stand
next to the player. Never on a fast line.

---

## Pamięć II: playing as Dobrawa (Round 3; the code side is built before it)
- **How it starts:** picking up the toy in Dobrawa's hut (Powrót part 1) sinks the player into the memory at once:
  a title card („Pamięć II”, a subtitle), then the **old village at night**, 25 years ago, warm and dim (map
  `pamiec2`, Pamięć I's village after dark). No enemies, no chests. Transcripts are free here, as in Pamięć I.
- **Who he plays:** **Dobrawa**, young, his mother. The player walks as her. **Grammar: the player is a woman in
  this chapter**: narration and anything said to her use feminine forms (*Wstałaś. Jesteś zmęczona. Czy pani by
  mogła…*). This is new and deliberate (a natural B2 point: feminine past and conditional).
- **The night** (5–7 steps over 2–3 quests): the child asleep; she catches herself almost forgetting his name and
  hums to hold it; a neighbour who can't remember that there is a child at all; the midwife (young Hanka) with news
  that a **salt merchant**'s wagon stops at the inn before dawn, going west; Wojtek, who knows and won't look at her;
  her **husband**, mute since he came back from the castle, who finishes the toy and puts it in her hand (it stays with
  her; this is why it is in her hut 25 years later); the **merchant** at the inn (a plain, practical man; maybe not
  from here: simple Polish with a foreign edge is fine), the bargain (what she pays him, what she asks: that the child
  never comes back); and at the wagon, the **second stanza of the lullaby**, which breaks off where the name would
  come, like the first.
- **Never:** the child's name; *Mieszko*; *synku* (reserved for the letter); a line telling the player he is that
  child. The toy's letters are never read out (she looks at them and can't read them any more: the forgetting).
- Rewards: XP only, no money.

---

## Rounds

### Round 1: readings + the echo bank + speaking creatures (Claude Code has built: format `echo`, `muffled`, board scoping)
All files go in a new folder **`content/area4-powrot/`** (it counts as Area 4 for the loaders; ids prefixed `pw-`).

**1. `readings.json`** (shape of `content/area4/readings.json`), with `"board": { "perRun": 3, "map": "powrot" }`
(the `map` makes these the only readings on Powrót's notice board, and keeps them off the port's). **6 readings**,
all `"where": "board"`, 200–300 words, B2− (the shortest notes shorter), each with title, level, text, glossary
(form in text, base form, English) and 4 questions (`lang` "pl", inference, close wrong options). **Some readings
are already partly taken by the mist**: a few words in the text are gone, written as „…”, and at least one question
in those readings needs the reader to infer a missing word from context (never a question that needs a word nobody
can know). Ideas, in the voices of the people who wrote them:
- the **sołtys's last notice** on the board (doors shut at dusk, nobody goes out when the mist comes over the
  palisade, a counted list of houses) (his hand gets shakier near the end);
- the **priest's note on the church door**: he has gone, of his own will; the keys are with…; one sentence about a
  debt he should have paid long ago (never where he went, never what he knew);
- the **guard's watch log** (Zbyszko): who left by the east gate in the last weeks, the night the mist came over the
  palisade, the last entry unfinished;
- the **teacher's slate** (Bakałarz Wit): the children's names in his class, more of them gone every day;
- the **innkeeper's debt slate** or a **letter that never left** (someone writing to family in the market town);
- one more of your choice (a wedding announcement that never happened, the herbwoman's price list, a child's note).

**2. `listening/echoes.json`**: **40 `echo` items** (ids `pw-l-echo-001` …), 1–3 lines each, difficulty spread
1:2:3 about 1:2:1, the first ~10 with `"lang": "en"` (the English help line explains the new format), the rest
`"pl"`. Plus **10 items of older formats** (`gist`, `detail`, `who`, `tone`, `notSaid`; ids `pw-l-<format>-NNN`)
whose lines are all `"muffled": true`: whole echoes, nothing missing, about what people said in the last days.
Topics: the village's last weeks, the mist coming in, names slipping away, the herbwoman's hut, the inn emptying, a
child nobody can place, Jan and Kasia's house. Seeds for Round 2 are welcome (note them in `_notes`).

**3. `creatures.json`** + **`listening/creatures.json`**: **3 new speaking creatures** with ids **not used in
Area 4** (this folder counts as Area 4, so `zmora`, `boginka`, `klobuk`, `purtk` and `syrena` are taken), `"maps":
["powrot"]`, `"hp": 4, "hearts": 3`, `formats` including `"echo"`, difficulty [2, 3], 6 own items each (`"creature":
"<id>"`, ids `pw-l-cr-…`). Suggested: **Bezimienny** (a dead villager who doesn't know who he was and asks the
player to tell him; his items are echoes), **Licho** (the one-eyed spirit of bad luck; „Nie wywołuj wilka z lasu”,
„Licho nie śpi”: idioms welcome), and one more of your choice that fits mist and lost words. Intro / win / lose lines
in the creature's voice (`creature`, or a villager voice for Bezimienny), short lore (2–3 sentences). Sprites:
any DawnLike frame; Claude Code paints them.

### Round 2: Powrót part 1 (Claude Code builds the map `powrot` first and adds the places table here)
`content/area4-powrot/npcs.json` (the `pw-` villagers in their mist states, the table above) and `quests.json`:
**pw-q1** (starts on walking in at the east gate) to the toy in Dobrawa's hut, 3–4 quests, steps `talk`, `listen`
(echo lines welcome inside steps: `"muffled": true`, and an `echo`-style gap is *not* possible in quest questions:
use normal questions there), `read`, places (`places.json`: examinable spots with unvoiced narration: the cold
forge, the empty cradle, the scraped grave cross again). Jan's and Sroka's lines with `when`. The last quest ends
on the toy and sets **`pw-toy-found`** (the code starts Pamięć II).

### Round 3: Pamięć II (Claude Code builds the memory first: map `pamiec2`, playing as Dobrawa, the frame)
Folder **`content/area4-pamiec2/`** (ids `pm2-`): `memory.json` (title, subtitle, intro, the lullaby's **second
stanza**, outro: same shape as Pamięć I's), `npcs.json` (5–7 people of the old village, display names as Dobrawa
knows them: *Hanka*, *Wojtek*, *sąsiadka*, *kupiec solny*, her husband), `quests.json` (2–3 quests, 5–7 steps,
`talk` and `listen`, one `directions` welcome), the last setting **`pm2-done`**.

**Built for Round 3 (Claude Code, 2026-12-26):**
- **How it runs:** the memory starts as soon as `pw-toy-found` is set on `powrot` (the toy in the hand): the intro
  panel, then `pamiec2` with the title card. When `pm2-done` is set and nothing else is open, the lullaby plays, then
  the outro, and the player wakes **in the hut on `powrot` (15, 21)**, which is where Round 4 begins. Nothing happens
  until `memory.json` exists. Transcripts are free here; no enemies, chests or shrine.
- **`memory.json`:** Pamięć I's shape, plus an optional **`"singer"`**: the npc id whose name shows over the lullaby.
  Dobrawa sings it herself, so give her a label NPC without a map object (like `pw-jan`), e.g. `pm2-dobrawa`,
  voice `woman` (the voice of the woman at the herb hut in Pamięć I).
- **The first quest:** give `pm2-q1` a `startsOn` on her spawn tile (the box 14,21 to 16,22 is fine) or a giver. As in
  Pamięć I, a quest that starts on walking in starts quietly: its marker shows the way, the step doesn't pop up.
- **The player walks as Dobrawa** (her own walk sheet: young, the herbwoman's green kerchief). Lines said to her use
  feminine forms; she is never named in a line as his mother.
- **Map `pamiec2`:** the same village as `powrot` (same tiles as the table below), at night, 25 years ago: the forge
  fire burning late, a few lit windows, the graves of the last years not dug yet (the nameless cross isn't there).

| Place | Tile | Notes |
|---|---|---|
| Dobrawa's hut (spawn) | (15, 21) | inside; the cradle with the sleeping child at (16, 22) and the bed (14, 22), both solid: use them as spots from (15, 21) or (15, 22) |
| Forge yard | (7, 17) | her husband, carving the toy by the forge fire (anvil 6, 18) |
| Well | (20, 14) | stand at (21, 15); a neighbour drawing water at night fits |
| Sołtys's house | (10, 8) | inside, door (9, 10); Wojtek (young) |
| Inn | (28, 9) | inside, door (27, 11); a table under the window (25, 10) |
| The salt merchant's wagon | (33–34, 13) | solid; talk from (32, 13), (33, 12) or (33, 14). Hanka's news: it leaves before dawn |
| Church | (27, 21) | inside, door (26, 19) (open in this memory); the midwife may be here or at the well |
| Kapliczka | (3, 13) | the wayside cross (no rest in a memory) |

Suggested people: the husband (7, 17), Wojtek (10, 8), Hanka (27, 21), a neighbour (21, 15), the merchant by his
wagon (32, 13) or in the inn (28, 9). Give each NPC a `map: "pamiec2"`; Claude Code places them at your `_note` tiles.

### Round 4: Powrót part 2 + campfire talks + review
Waking in the hut; Dobrawa at the grave (humming); Wojciech points at himself; the road out (sets **`pw-act-done`**).
One or two campfire talks (Jan; Sroka if forgiven) about the village and what they saw. Then a self-review of the
whole act, as Area 4's Round 8.

**Built for Round 4 (Claude Code, 2026-12-26):**
- **Waking.** When `pm2-done` is set the player wakes on `powrot` at **(15, 21)**, inside Dobrawa's hut, still holding
  `drewniany-konik`; `pw-toy-found` and `pm2-done` are both set. A quest can start right there: give it
  `"requires": { "flags": ["pm2-done"] }` and `"startsOn": { "map": "powrot", "x": 14, "y": 21, "w": 3, "h": 2 }`.
  Outside a memory the first step runs at once on waking, so a narration-only `talk` step works as the opening.
- **Dobrawa at the grave.** A map object `pw-dobrawa` already stands at **(4, 24)**, beside the scraped cross
  (3, 24), and wears Area 1's herbwoman look. Add the NPC to `content/area4-powrot/npcs.json` with
  `"visibleWhen": { "flag": "pm2-done" }`, so she isn't there in part 1, and with `"hum": { "track": "hum-lullaby" }`.
  While she is shown, the lullaby's melody (no words) is heard from where she stands: full beside her, fading out
  at 8 tiles (`"radius"` changes that). She is mute: give her `narration` (what she does, unvoiced) and no voiced
  lines, or a `talk` step with narration only. A `voice` is still required (use `old-woman`, as in Area 1).
- **Wojciech.** `pw-soltys` stands in front of his house at **(10, 11)** (door 9, 10). A `talk` step with
  `"npc": "pw-soltys"` and only `narration` works (he points at himself). Sroka's lines take
  `"when": { "flag": "a4-sroka-forgiven" }`, as in Round 2. If he should stand elsewhere for the scene, use `positions`.
- **The road out.** The main road ends in the west at **(2, 15–16)**: an exit to the mountains (`gory`, Area 5)
  is there, **locked until `pw-act-done`** ("Tędy jeszcze nie przejdziesz."), then open but unbuilt ("Za mgłą droga
  się urywa…", from world.json). For the last scene use a `talk` step with `"at": { "map": "powrot", "x": 5, "y": 15,
  "w": 1, "h": 2 }` (on the road, clear of the kapliczka at (3, 14)), and set `pw-act-done` in that quest's
  `onComplete.setFlags`.
- **Campfire talks.** These are content only (`content/campfire.json`). Give them `"when": { "flag": "pm2-done" }`
  (or `pw-act-done`). They are offered at any kapliczka, including Powrót's (3, 14), and no memory plays there now.
  Each companion's unplayed talks come in file order, one per rest, with `gapMinutes` between them. Jan's talks keep
  the note / `spoken` pair for `a2-jan-voice`. Sroka's are offered only while she is in the party.
- **Not built yet:** enemies in the mist (upiory). Don't place any; Claude Code adds them after this round.

### Places (the `powrot` map copies the Area 1 village; x, y in tiles, top-left is 0, 0)
| Place | Tile | Notes |
|---|---|---|
| East gate (arrival) | (34, 14) | Zbyszko stands here; the road from the port comes in |
| Well, village centre | (19, 15) | |
| Sołtys's house | (10, 8) | Wojciech |
| Market stall | (18, 8) | Dobiesław |
| Inn | (28, 9) | Maciej |
| Forge yard | (7, 17) | Bogdan |
| Dobrawa's hut | (14, 21) | the toy (Round 2) |
| Church | (27, 21) | the priest's note; Wit nearby |
| Strongbox | (23, 17) | Bogumił |
| Notice board | (17, 13) | Round 1's readings |
| The grave | (3, 24) | Dobrawa in Part 2 |
| Kapliczka | (3, 14) | rest (no campfire memory here) |

---

## Checklist before returning (every round)
- `npm run check` passes (or fails only on a map or code marked "built before" this round: say so).
- No name of the player, no *Mieszko*, no *synku*; Dobrawa is never called his mother.
- Every echo: exactly one `___`, only one option that fits, `en` complete, explanation quotes the frame.
- No `pace: "fast"` in Powrót; `"muffled": true` never on Jan or Sroka.
- Uncertain Polish flagged in `_note` / `_notes`. `"reviewed": false` everywhere.
- In the PR: a short English synopsis of what you wrote, and the doubts list.
