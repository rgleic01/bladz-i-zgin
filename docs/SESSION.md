# Session state (read first, keep current)

Sessions sometimes die mid-task. This file says what is in progress so the next one can carry on.
Update it after every step (and commit it with the work). Keep it short: replace finished detail, don't append a diary.

## Standing workflow: Polish content
- All Polish content is written by a separate Opus 5.5 session that can read the GitHub repo (it cannot write to it).
- When content is needed, give Rob a ready-to-paste prompt for that session (point it at the brief and files in the repo,
  say exactly what to return). Rob brings back the result as .md files (JSON inside); validate, wire in, voice, commit.
- Push the relevant files first, so the content session sees the current state of the repo.

## Current task
Area 2 listening bank, file A (`content/area2/listening/a.json`), from the content session's replies.

## Inputs waiting
- Part 1/2 (items 1–30): Rob's file `~/Downloads/a2-listening-a-part1.json` (received 2026-12-16).
- Part 2/2 (items 31–60): prompt given to Rob 2026-12-16; waiting for the reply.

## Steps
- [x] Bank code: `dictation` format (diacritics count, case/punctuation don't; `accept`) and `lang` ("pl": no English help line under the prompt)
- [x] Trial panel: dictation text field + Polish letter buttons + „Sprawdź”; no "show text" for dictation; school drill „Dyktando”
- [x] School drills draw only from areas reached (`reachedArea`: flag a<N>-gate-passed); drills with no items there are hidden
- [x] Part 1 in `content/area2/listening/a.json` (30 items, unreviewed); Polish read through, nothing new to flag
- [x] Checked in headless Chrome via dev route `?drill=dictation&area=2` (driver: playwright-core + system Chrome, in the scratchpad)
- [x] Audio rendered (48 lines) and pushed in two batches (push limit), manifest last
- [ ] When part 2 arrives (items 31–60, only an `items` array): append to a.json, `npm test`, `npm run audio`, push audio in batches < 900 KB
- [ ] Then rounds 2–3 (b.json, c.json), round 4 creatures… (brief: `docs/plans/polish-brief-area2.md`)

## Notes
- The gate (`src/challenge/gate.ts`) still rejects `dictation` items; add it there when Area 2's gate (Próba trzcin) is built.
- A drill with fewer items than a trial needs tops up with other formats (existing draw fallback); fine once the bank is full.
