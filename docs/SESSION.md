# Session state (read first, keep current)

Sessions sometimes die mid-task. This file says what is in progress so the next one can carry on.
Update it after every step (and commit it with the work). Keep it short: replace finished detail, don't append a diary.

## Current task
Area 2 listening bank, file A (`content/area2/listening/a.json`), from the content session's replies.

## Inputs waiting
- Part 1/2 (items 1–30): Rob's file `~/Downloads/a2-listening-a-part1.json` (received 2026-12-16).
- Part 2/2 (items 31–60): not received yet.

## Steps
- [ ] Bank code: `dictation` format (type what you hear; diacritics count, case/punctuation don't; `accept`) and `lang` ("pl"/"en") on items
- [ ] Trial panel: text input for dictation; Polish question/options when `lang: "pl"`
- [ ] Validate part 1, save as `content/area2/listening/a.json`, fix/flag problems (Polish issues go in `_notes`/`_note`, not silent edits)
- [ ] Audio for the new lines (`npm run audio`), commit `public/audio/`
- [ ] Tick progress in ROADMAP (Area 2 groundwork note)
- [ ] When part 2 arrives: append items 31–60, revalidate, audio

## Notes
- Dictation is not implemented anywhere yet (the gate rejects it too; only comments mention it).
