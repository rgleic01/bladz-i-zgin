# Błądź i Zgiń: project guide for Copilot

## What this is
A dark-fantasy RPG for learning Polish at B1–B2 level. The player is an adult learner (native English speaker) whose top priority is LISTENING comprehension. Tone: Slavic folk horror, Witcher-like but a bit darker (upiory, strzygi, leszy, bagna, mgła, opuszczone wsie). Grim, atmospheric, never gory for its own sake.

## Core loop (in priority order)
1. Listening is the main mechanic. Enemies and NPCs SPEAK Polish (audio). Understanding what you hear is how you fight, bargain and progress. Text transcripts appear only after answering, or by spending a limited resource.
2. Reading quests: short B1–B2 texts on the player's interests (mountaineering and the Himalaya, Polish and Eastern European history, AI risk, philosophy, linguistics). Comprehension questions give XP and items.
3. Words the player misses become enemies (spaced repetition): each word has a strength, comes back in battles, and is "banished" once mastered.
4. RPG layer: 2D tile map, avatar, NPC quest givers, inventory, turn-based battles against bosses, levels.

## Listening drill types
- Listen and answer: a short spoken passage, then a multiple-choice comprehension question.
- Dictation: type what you hear. Show a diff with the mistakes highlighted. Accept answers without Polish diacritics, but flag them.
- Whisper: a faster, quieter or noisier version of the line, for harder content.
- Every clip has replay and 0.75× speed, and each replay costs a small resource in battles.

## Difficulty
The player found B1 reading too easy. Default to upper-B2 texts. Questions should need inference, not keyword matching. Wrong answer options must be plausible and close in wording.

## Tech
- Vite + TypeScript + Phaser 3 for the map and battles. Plain DOM overlays for reading and quiz panels are fine.
- Content (readings, questions, glossary, audio scripts) lives in /content as JSON, separate from the code. Adding content must never require code changes.
- Audio: pre-generate MP3s from /content with a script (neural TTS, several Polish voices, male and female) into /public/audio. Fall back to the browser's speechSynthesis (pl-PL) when a file is missing.
- Save the game in localStorage, with a version number and a migration step.
- Must work on phone and desktop.

## Polish content rules
- Natural, contemporary Polish, correct diacritics and typographic quotes („…”).
- Every reading has: title, level, text, glossary (form in text, base form, English), 4 questions.
- Facts in readings must be accurate. If unsure about a fact, leave it out.
- The player is not a native speaker and cannot easily verify Polish. Flag anything you are unsure of in a comment in the content file.

## Working style
- Small steps. After each feature, run the game and check it works before moving on.
- Commit after every working change with a clear message.
- Keep this file updated when decisions change.

## Known issues from the prototype (index.html)
- The level display in the HUD sometimes showed the wrong number (1 → 8 → 3 → 4, with a garbled 8), probably a rendering glitch with the pixel font. Use a reliable font for numbers.

## Visual style
Inspired by the "HD-2D" look (Octopath Traveler): pixel-art sprites and tiles
rendered with modern post-processing so scenes look like lit miniature dioramas.
- Low-res pixel art (16x16 or 32x32 tiles), scaled up with pixelArt: true
- Phaser FX: tilt-shift / bokeh depth-of-field, bloom on light sources,
  vignette, flickering point lights (candles, torches, will-o'-wisps)
- Palette: muted, cold, foggy (moss green, slate, bone, rust), with warm
  firelight as the only saturated colour
- Battles: side-view, turn-based, party on the right, enemies on the left
- Use only free/CC0 asset packs or our own art. Never copy assets, names,
  or UI from Octopath Traveler itself. Credit asset packs in CREDITS.md
- Build in stages: placeholder art first, effects layered on later