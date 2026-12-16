# Session state (read first, keep current)

Sessions sometimes die mid-task. This file says what is in progress so the next one can carry on.
Update it after every step (and commit it with the work). Keep it short: replace finished detail, don't append a diary.

## Current task
Area 2 listening bank, file A (`content/area2/listening/a.json`), from the content session's replies.

## Inputs waiting
- Part 1/2 (items 1–30): Rob's file `~/Downloads/a2-listening-a-part1.json` (received 2026-12-16).
- Part 2/2 (items 31–60): not received yet.

## Steps
- [x] Bank code: `dictation` format (diacritics count, case/punctuation don't; `accept`) and `lang` ("pl": no English help line under the prompt)
- [x] Trial panel: dictation text field + Polish letter buttons + „Sprawdź”; no "show text" for dictation; school drill „Dyktando”
- [x] School drills draw only from areas reached (`reachedArea`: flag a<N>-gate-passed), so Area 2 items don't leak into Area 1 practice
- [x] Part 1 copied to `content/area2/listening/a.json`; validates, `npm test` passes
- [ ] Polish check of part 1 (flag issues in `_note`, don't silently rewrite)
- [ ] Try the dictation panel in the browser (school drill after `a1-gate-passed`, or a dev route)
- [ ] Audio for the new lines (`npm run audio`), commit `public/audio/`
- [ ] Tick progress in ROADMAP (Area 2 groundwork note)
- [ ] When part 2 arrives: append items 31–60, revalidate, audio

## Notes
- Dictation is not implemented anywhere yet (the gate rejects it too; only comments mention it).
