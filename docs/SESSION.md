# Session state (read first, keep current)

Sessions sometimes die mid-task. This file says what is in progress so the next one can carry on.
Update it after every step (and commit it with the work). Keep it short: replace finished detail, don't append a diary.

## Standing workflow: Polish content
- All Polish content is written by a separate Opus 5.5 session that can read the GitHub repo (it cannot write to it).
- When content is needed, give Rob a ready-to-paste prompt for that session (point it at the brief and files in the repo,
  say exactly what to return). Rob brings back the result as .md files (JSON inside); validate, wire in, voice, commit.
- Push the relevant files first, so the content session sees the current state of the repo.

## Current task
Area 2 content, round by round (brief: `docs/plans/polish-brief-area2.md`).

## Done
- Round 1: bank A `content/area2/listening/a.json`, 60 items (unreviewed), voiced, pushed. Glosses all 7 Area 2 letter lemmas.
- Code for it: `dictation` format + Polish letter buttons, `lang` (answer ramp), school drill „Dyktando”, school drills limited
  to areas reached, dev route `?drill=<format>&area=<n>` (checked in headless Chrome: playwright-core + system Chrome).

## Next
- [x] Round 2: bank B `b.json`, 60 items (unreviewed), voiced, pushed. Ids continue A's numbering (C continues from B: gist-017, detail-017, heard-015, response-013, gap-013, notSaid-011, who-011, tone-009, sequence-009, dict-015).
- [x] Round 3 part 1: `c.json` items 1–30 in, voiced, pushed (theme: half-said fears; Wodnik pots, „pan, który nie umiera” and the elder's line kept out for the story quests).
- [ ] Round 3 part 2: prompt given to Rob 2026-12-16; waiting. Needs: gist 4 (021–024), detail 4 (021–024), heard 3 (019–021),
      response 3 (016–018), gap 3 (016–018), notSaid 2 (014–015), who 3 (013–015), tone 2 (011–012), sequence 2 (011–012),
      dictation 4 (018–021); difficulty 7/15/8; ≥4 overheard.
- [ ] Per part received: merge, `npm test`, read the Polish, `npm run audio`, `npm run check`, push content, then audio
      in batches < 900 KB with the manifest last.
- [ ] Later: round 4 creatures, ... ; the gate must accept `dictation` when Próba trzcin is built.

## Notes
- A drill with fewer items than a trial needs tops up with other formats (existing draw fallback); fine once the bank is full.
