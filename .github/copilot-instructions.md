# Błądź i Zgiń: project guide

## What this is
A dark, medieval-Poland, turn-based RPG for learning Polish (B1 → upper B2). The player is an
adult learner, a native English speaker, whose top priority is LISTENING comprehension.
Tone: grim Slavic folk horror (upiory, strzygi, leszy, bagna, mgła). Atmospheric, never gory for its own sake.

**ROADMAP.md is the source of truth for design, phases and feature order.** Read it before
planning any feature. Work on one roadmap item at a time and tick it off when done.

## Design pillars (summary; details in ROADMAP.md)
1. Language = power: most money (grosze), XP and good gear come from language quests.
2. Listening first: at least half of all language tasks are listening. Transcripts are a resource.
3. Battles are pure RPG with no language inside them.
4. Enemies are visible in the world. No random encounters.
5. Areas are gated by a boss AND a language challenge on that area's material.
6. Difficulty rises gently area by area, from B1 to upper B2 (fast speech tops out at 1.2×). Story, monsters and areas: docs/WORLD_PLAN.md.
7. Content is data: Polish text lives only in `/content` JSON, never in code.

## Tech
- Vite + TypeScript + Phaser 3. Plain DOM overlays for reading and quiz panels are fine.
- Content (areas, quests, dialogue, enemies, items, language tasks) lives in `/content` as JSON.
  Adding content must never require code changes.
- Audio: MP3s pre-generated from `/content` by script (neural Polish TTS, several voices) into
  `/public/audio`. Fall back to the browser's speechSynthesis (pl-PL) when a file is missing.
- All persistent state goes through `gameStore` (`src/state/`), saved to localStorage. Changing the save
  shape means bumping `SAVE_VERSION`, adding a migration and a test with an old save (`npm test`).
- Target: a laptop browser (keyboard + mouse). No phone or touch support needed (Rob, 2026-12-16).
- Hosted on Cloudflare Workers (static assets); pushing to `main` deploys. `npm run check` (tests + build)
  must pass before pushing. See docs/DEPLOY.md.
- Use a reliable (non-pixel) font for numbers. The prototype's pixel font garbled the level display.

## Art and assets
- **docs/ART_DIRECTION.md is the source of truth for the look.** Read it before making any art. Builders: `scripts/art/`.
- Low-res pixel art scaled up with `pixelArt: true`; modern lighting/post-processing layered on later.
- Palette: muted, cold, foggy (moss, slate, bone, rust); warm firelight is the only saturated colour.
- Only CC0/credit-only asset packs or our own art. Credit every pack in CREDITS.md.
- Never copy assets, names or UI from existing games.

## Polish content rules
- Natural, contemporary Polish, correct diacritics, typographic quotes („…”).
- Questions need inference, not keyword matching. Wrong options must be plausible and close in wording.
- Every reading has: title, level, text, glossary (form in text, base form, English), 4 questions.
- The player is male. His name, Mieszko, is the Area 6 reveal: no line before then may use it (he's *obcy*, *przybysz*).
  Area 1 lines stay gender-neutral; later lines may use masculine forms.
- Facts must be accurate; if unsure, leave the fact out.
- The player cannot easily verify Polish: flag anything uncertain in a comment in the content file.
  Content is marked `"reviewed": true` once Rob has checked it.

## Working style
- Read `docs/SESSION.md` at the start of a session and keep it current after every step (sessions can die mid-task).
- Small steps. After each feature, run the game and check it works before moving on.
- Commit after every working change with a clear message.
- Push to `main` after each working change once `npm run check` passes; no need to ask first (Rob, 2026-12-16).
- Polish content arrives as PRs from `content/*` branches (the content session). Review and merge them; put briefs in `docs/plans/`.
- Keep this file short. Update it only when a durable rule changes; design changes go in ROADMAP.md.
