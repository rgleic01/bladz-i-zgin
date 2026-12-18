# Session state (read first, keep current)

Sessions sometimes die mid-task. This file says what is in progress so the next one can carry on.
Update it after every step (and commit it with the work). Keep it short: replace finished detail, don't append a diary.

## Standing workflow: Polish content
- All Polish content is written by a separate Opus 5.5 session that can read the GitHub repo (it cannot write to it).
- When content is needed, give Rob a ready-to-paste prompt for that session (point it at the brief and files in the repo,
  say exactly what to return). Rob brings back the result as .md files (JSON inside); validate, wire in, voice, commit.
- Push the relevant files first, so the content session sees the current state of the repo.

## Current task
Rob's playtest notes round 1 (2026-12-18). Plan, in order (tick as done):
- [x] battle music starts at full volume (no fade-in)
- [x] bosses stay dead (no respawn on re-entry); bosses drawn bigger + glow
- [x] party HP (hero + Jan) in the header, not energy
- [x] less money: every money reward in Areas 1–2 halved (quests, readings, creatures, chests, gates, relics)
- [x] audio: voices.json `spoken` rules (recording only): „Hm”→„Hmm”, pause in „zanim… zanim…”, clean take of Ignacy amb-01 (it clipped at the start; his other lines were fine)
- [x] title screen (name, fog, Kontynuuj / Nowa gra / Notatki) + new title song (../suno/1. Title:main menu - Fugue in d minor.wav)
- [x] bakałarz inside the stone church, scholar-robe sprite
- [x] Jan: „!” and a short narration line when he joins, then into the party (kit stays fixed)
- [x] listening duels: big scaled-up pixel portrait of the creature
- [x] synthesized SFX (src/audio/sfx.ts, Web Audio on the fly, no files): hit enemy, get hit, level-up jingle, heal
- [x] prolog road longer: 271 tiles to the gate (~90 s, was ~30), triggers spaced by line length + 4 s (layouts.py _stretch_prolog), 2.5 s quiet after each voice
- [x] relic: `found` narration once before stage 1 + RelicRevealScene (glowing sprite, name, reward, jingle) after the last stage. Polish narrations drafted by Claude, unreviewed
- [x] word bank, in game (save v10 `wordBank`): click any word in a DOM panel → card (src/ui/wordPopup.ts) with base form,
      English, form note, 🔊, ★; banked words join spaced repetition; due ones → WordQuizScene when resting at a kapliczka
      (pass ⅔ = full heal, else half of missing HP); list + ✕ on the stats screen (T). Labels: content/wordbank.json (unreviewed).
- [x] dictionary built (2026-12-18): 5,804 forms (1,524 from content glosses, the rest claude-opus-5-5 via one Message Batch,
      ~$3.75); 365 stray English forms in notPolish. Unreviewed. After new content: `npm run dictionary` sends only new forms.
- [x] Anvil (6,18) fixed: an active quest spot at least as near as an NPC now wins the E press (the smith beside it always answered first).
- Later: bestiary (Phase 6).
- Unreviewed Polish from this round (Claude's): content/title.json labels, Jan's `found` narration (area2/quests.json a2-q2 reeds),
  both relic `found` narrations, world.json side.relicReveal „Zdobywasz skarb”.

## Earlier task
Playtest milestone (Rob, 2026-12-17; he is low on tokens and wants long play sessions next): a new game plays
from the prolog to the end of Area 2 without blockers, and he can note problems while playing.
- [x] 1. Jan's real stats: Rob chose „steady” = the tank numbers Area 2 was already tuned for (companions.json).
- [x] 2. Story path: `src/world/storyPath.test.ts` plays the flag/quest/boss/gate chain prolog → a2-q7 and checks every
      story spot is walkable. Found and fixed: marsh enemies (all unwinnable alone) stood between the arrival and the
      hamlet before Jan joins; now enemy objects take `afterFlag` (bagna: `a2-jan-joined`) and wake on the map once
      it is set, never within 4 tiles of the player. Checked in headless Chrome (6 asleep → 6 awake, no errors).
- [x] 3. Playtest notes: N anywhere (not while typing) → note box; saved with map, tile, open scenes, active quest
      steps, last 3 lines heard, open panel text (`src/playtest/`, own localStorage key, no save bump). „All notes”
      or `/?notes` (works on the live site) lists them as Markdown with Copy all / Delete all. Checked in headless Chrome.
- [x] 4. Save backup: „Download save” / „Load save…” in the notes list (N → All notes, or /?notes). Import goes
      through migrate() (bad files refused, nothing changes), keeps the old save as a backup key, reloads.
      `GameStore.exportSave/importSave`, tests in save.test.ts. Checked in headless Chrome.
- Milestone done (2026-12-17). Next: Rob plays prolog → end of Area 2 and brings his notes (Markdown from „Copy all”).
  Test-harness gotcha: `import("/src/state/store.ts")` from page.evaluate may not be the game's store instance; seed
  saves with page.addInitScript writing localStorage before the page loads.

## Earlier task
Area 2 content, round by round (brief: `docs/plans/polish-brief-area2.md`).

## Done
- Round 1: bank A `content/area2/listening/a.json`, 60 items (unreviewed), voiced, pushed. Glosses all 7 Area 2 letter lemmas.
- Code for it: `dictation` format + Polish letter buttons, `lang` (answer ramp), school drill „Dyktando”, school drills limited
  to areas reached, dev route `?drill=<format>&area=<n>` (checked in headless Chrome: playwright-core + system Chrome).

## Next
- [x] Round 2: bank B `b.json`, 60 items (unreviewed), voiced, pushed. Ids continue A's numbering (C continues from B: gist-017, detail-017, heard-015, response-013, gap-013, notSaid-011, who-011, tone-009, sequence-009, dict-015).
- [x] Round 3: bank C `c.json`, 60 items (unreviewed), voiced, pushed. Area 2 listening bank complete: 180 items, 21 dictations.
- [x] Round 4: creatures in (`content/area2/creatures.json`, `listening/creatures.json`), sprites picked, 4 slots on bagna,
      voiced, pushed. Checked in headless Chrome: 4 of 6 placed on bagna. Kikimora has a review `_note` (szyki idiom, yarn).
- [x] Licho's reward nerfed: podkowa (charm) → srebrny-denar (Rob, 2026-12-16).
- [x] Round 5: 14 readings in `content/area2/readings.json` (unreviewed). Code: readings load per area (`readingsByArea`),
      one notice board per area (`world.json` side.noticeBoards; Area 2's at bagna 31,7 in the hamlet, no quest gate yet:
      add afterQuest when the story quests exist), single line breaks kept in readings. Checked in headless Chrome.
      Not placed yet: the chest readings (inscription, chronicle, prayer: round 7 chest loot) and Jan's 3 notes (fixed
      places along his trail, round 8). notice-02 has a review `_note` (the „Wdowy nie poczekają” line).
- [x] Round 6: gate „Próba trzcin” (`content/area2/gate.json`, unreviewed), on bagna's east exit after `a2-wodnik-defeated`.
      Code: gates load per area (`area*/gate.json`), gate dictation items (`isGateAnswerCorrect`). Checked in headless Chrome
      (open it with `game.scene.getScene("World").scene.launch("Challenge", {challengeId: "gate:a2-gate", returnTo: "World"})`;
      the `?challenge=` dev route is broken: it waits for the old WorldMap scene). Pass line has a review `_note` („a nim”).
- [x] Round 7: relic „Gliniany garnek” (3 stages on bagna; stage 3 inside the chapel, past the Wodnik) with the water verse
      (`verse` field, spoken after the outro), item `gliniany-garnek`, 3 chests (Szept bagna, loot incl. the chapel readings).
      Code: relics and chests load per area (`relicByArea`, `chestsByArea`). Checked in headless Chrome.
      Relic `requires.flags` is empty (open from the start): set it when the story quests exist.
      Writer suggested a loot item `szklany-paciorek` (Szklany paciorek z dna, sells 8): not added; ask Rob.
- [x] Round 8: 7 story quests + 5 NPCs (`content/area2/quests.json`, `npcs.json`, unreviewed). New step kinds
      `dictation` and `choice` (QuestPanelScene modes; engine `choose()`, `joinParty()`, `onComplete.joinParty`).
      Quests/NPCs merge from all areas (`mergeQuestFiles`). Relic requires `a2-jan-joined`; board afterQuest a2-q1.
      Checked in headless Chrome (open World, `import("/src/state/store.ts")` to set quest state).
      Not done (in quests.json _notes): Jan's sprite at the reeds target, pots cracking, Ignacy moving by the pots,
      a2-q1 starting on entering the yard, notched piles. Jan's companion stats are still placeholders.
- [x] Round 9: review fixes (attack names, Wodnik defeatLine, combo „Ogień i żelazo”, stats labels) and Jan's six
      campfire talks (content/campfire.json, note + spoken version each). Checked in headless Chrome (`?join=jan`, then
      `scene.getScene("World").campfire()`). All Polish content rounds for Area 2 are done; all of it is `reviewed: false`.
- [x] Code after round 9: yard trigger (quest `startsOn`), Jan's figure in the reeds (step `figure`, `near` 3), the pots
      vanishing (quest `scenery`), Ignacy moving (NPC `positions`), combo description as a battle-menu hint. Pushed.
- [x] Music: Rob's Suno songs (WAVs in ../suno/, list of 31 places he is working through) replace the synthesized
      tracks; `source` tracks in sound.json, split parts, crossfade loops, moments (campfire, nawia). Marsh ambience
      `bagna-amb` much quieter (Rob). Checked in headless Chrome. Pushed one part per push, manifest last.
      Not placed yet: 1 title (no title screen), 10 drowned chapel (needs per-spot map music), 12 Pamięć I.
      More songs (Area 3+) come as Rob makes them: add to sound.json with `source`, `npm run music`, push parts.
- [ ] Rob's review of all Area 2 Polish (reviewed: false everywhere).
- [ ] Per part received: merge, `npm test`, read the Polish, `npm run audio`, `npm run check`, push content, then audio
      in batches < 900 KB with the manifest last.
- [ ] Later: rounds 7–9 (relic and chests, quests and NPCs, review).

## Notes
- Creature audio is big (slow pitched voice): split pushes by size (< 850 KB per push), manifest last.
- A drill with fewer items than a trial needs tops up with other formats (existing draw fallback); fine once the bank is full.
