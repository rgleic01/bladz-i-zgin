# Brief: Pamięć I (Memory I), the interlude after Area 2

For the Polish content session. Write the files below straight into the repo, run `npm run check`, push a branch
`content/pamiec-1` and open a pull request listing anything you're unsure about. Claude Code reviews, merges,
voices the lines and builds the code side (map, trigger, look, music). Keep `"reviewed": false` everywhere.

Read first: `docs/WORLD_PLAN.md` §2 (the story), §3.3 (interludes), §4 (clue table, row 2 and Interlude); the
quest/NPC schema in `content/area1/README.md`; `content/area2/npcs.json` and `content/area2/quests.json` as examples.

## What happens (the code side, already decided)
- When Area 2 is finished (flag `a2-gate-passed`), the next rest at a kapliczka doesn't end in the campfire:
  the player falls asleep and sinks into Nawia. A title card („Pamięć I”), then he wakes up **as a small child**
  in the Area 1 village **twenty-five years ago**: the same map (`pamiec1`), warm gold light, no enemies,
  no chests, music „Pamięć I”.
- He walks around and **listens** to the adults. Everyone speaks, and for the first time the player understands
  them (the reverse of the prolog, where nobody could be understood). Transcripts are free here.
- It ends with a woman singing to him. Then he wakes at the kapliczka in the marsh, where he fell asleep.
- The child never speaks (as Jan never speaks). People talk to him, past him, about him.

## The story inside the memory (keep it consistent; nothing here may be said outright)
- The plague has just passed. The castle bells **have stopped** this year. The mist is new: a thin grey edge at
  the end of the village that people avoid mentioning.
- The elders made the bargain at the child's birth: his name was given away. Since then **people can't hold on to
  his name**. Neighbours start to say it and lose it; children forget who he is between two games. Nobody
  understands why. This is the heart of the memory: show it, never explain it.
- **The woman** (young Dobrawa, his mother; never name her, never say she is his mother) feels him slipping from
  her memory too. She sings to him every evening to keep hold. Tender, frightened, holding herself together.
- **The man** (her husband, his father) walked to the castle to undo the bargain and came back mute: „wrócił, ale
  już nie był tym samym człowiekiem”. In the memory he is silent and gentle: others speak about him or to him.
  He is carving a small wooden toy for the child and cuts letters into it (it returns in a later chapter, the
  letters scratched out). The child can't read; the letters are never shown or said.
- **Wojtek** (young Wojciech, the future sołtys, one of the elders): kind on the surface, can't look at the child,
  changes the subject. Only foreshadowing: no confession.
- Optional cameo: **an old midwife** (Babka Hanka, who will be accused of witchcraft in Area 3) who remembers
  delivering him „w tamtą noc, kiedy ucichły dzwony”.
- **Never** use the name *Mieszko*, *synku* (reserved for the letter's last word), *mamo*/*tato* from the child,
  or anything that tells the player he is the baby of the bargain. Hints, not reveals.

## Files to create (folder `content/area2-pamiec1/`; the existing loaders pick it up as Area 2 content)
**`npcs.json`**: same schema as `content/area2/npcs.json` (copy its `voices` block). 5–6 NPCs, ids prefixed
`pm1-`, `"map": "pamiec1"`. Display names are how a small child sees people, never their real names
(e.g. „Kobieta”, „Milczący mężczyzna”, „Młody pan”, „Stara akuszerka”, „Dzieci”). Sprites: pick any DawnLike frame,
I'll adjust. Voices: `woman` (the woman), `man` (Wojtek), `man-deep` or `man-gruff` (other men), `old-woman`
(midwife), `child` (children), `old-man`. The silent man needs no voice lines (give him `ambient` narration only).
Place them on these spots (same layout as the village map):

| Spot | Tile | Suggested |
|---|---|---|
| By the well, the child starts here | (19,15) | nobody |
| Sołtys's house (north-west) | (10,8) | elders talking, Wojtek |
| Inn (north-east) | (28,9) | men at the inn |
| Forge yard (south-west) | (7,17) | the silent man carving |
| Herbwoman's hut (south) | (14,21) | the woman (the last scene) |
| Stone church (south-east) | (27,21) | priest or midwife |
| Market square (centre north) | (18,8) | children playing |
| East gate | (34,14) | where the mist edge is seen |

**`quests.json`**: same schema as Area 2. One or two quests, ids `pm1-q1`, `pm1-q2`, 5–7 steps in all, using only
`talk` and `listen` steps (one `directions` step is welcome if it fits: the woman sends the child somewhere
simple). Each `listen` step: 2–4 voiced lines and **one** question (English answers, inference not keyword
matching, close wrong options), plus a glossary. `pm1-q1` gets
`"startsOn": { "map": "pamiec1", "x": 16, "y": 12, "w": 7, "h": 6 }` (starts at once around the well). The
**last step is with the woman**, and the last quest's `onComplete.setFlags` is `["pm1-done"]` (the code then
plays the lullaby and the outro). Rewards: XP only (about 30–60 per quest), **no money**.

**`memory.json`**: the frame around the quests.
```json
{
  "_notes": [], "reviewed": false,
  "title": "Pamięć I", "subtitle": "TODO_PL (one short line)", "subtitleEn": "TODO_EN",
  "intro":  [{ "text": "TODO_PL", "en": "TODO_EN" }],
  "lullaby": [{ "voice": "woman", "text": "TODO_PL", "en": "TODO_EN" }],
  "outro":  [{ "text": "TODO_PL", "en": "TODO_EN" }]
}
```
- `intro`: 2–3 sentences of narration: falling asleep at the kapliczka, sinking, warmth, smells of bread and smoke.
  He's an adult man here (masculine forms are fine from Area 2 on).
- `lullaby`: **4–6 short lines of the kołysanka's first stanza**, sung (we'll speak it softly over a hummed melody).
  Simple, traditional in feel, original words. Where his name would come, the line breaks off („…”). This stanza
  is canon: later chapters add more of it, and the true ending sings it whole.
- `outro`: 2–3 sentences: waking cold in the marsh, the song fading, the feeling „someone loved you here” without
  saying it.

## Language
- **B1+**, as Area 2: past tense, aspect, conditional, reported speech. Natural, contemporary Polish, slightly
  old-fashioned where it fits. Correct diacritics, „…” quotes.
- About **25–35 voiced lines** in all (quests + lullaby). Lines short enough to follow by ear (Rob's priority is
  listening).
- Flag anything uncertain in `_notes` or a `_note` on the line. Don't invent historical facts.

## Checks before the PR
`npm run check` passes (the quest validator runs in the tests). In the PR text: a short English synopsis of each
scene, the lullaby in Polish + English, and the doubts list.
