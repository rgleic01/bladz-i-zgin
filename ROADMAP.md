# Błądź i Zgiń: Roadmap

A dark, medieval-Poland, turn-based RPG. Battles are pure RPG. Polish is learned through
quests and open-world activities, and the language work is what makes you stronger.

---

## Design pillars (read before every feature)

1. **Language = power.** Most złoty, XP and all good gear come from language quests.
   Battles give little XP and some loot. You cannot grind past the language.
2. **Listening first.** At least half of all language tasks are listening tasks.
   NPCs are voiced. Text transcripts are a resource, not a default.
3. **Battles are pure RPG:** choose moves, find weaknesses, break shields, manage gear.
   No language inside battles.
4. **Enemies are visible** in the world and can be avoided. No random encounters.
5. **Gated areas:** to leave an area you must beat its boss AND pass a language challenge
   that reviews that area's vocabulary and grammar.
6. **Difficulty rises area by area,** from B1 in the first village to upper-B2 at the castle.
7. **Tone:** grim Slavic folk horror, medieval Poland. Atmospheric, not gory.
8. **Content is data:** areas, quests, enemies, items and language tasks live in JSON in
   `/content`. Code never hard-codes Polish text.

---

## Phase 0: Foundations
Goal: a codebase that can carry a real RPG.

- [x] Rewrite the "Core loop" section of `.github/copilot-instructions.md` to match these pillars
- [x] Choose ONE pixel-art asset family that covers many biomes (16×16 or 32×32, CC0 or credit-only); add CREDITS.md
      → **DawnLike** (16×16, CC-BY 4.0). See CREDITS.md for credit requirements.
- [x] Adopt the **Tiled** map editor; load `.tmj` maps in Phaser (collision layer, object layer for NPCs, enemies, exits)
      → Loader + test scene (`/?world`), conventions in `content/maps/README.md`. Verified with Tiled 1.12.2.
- [x] Scene architecture: `BootScene`, `WorldScene`, `BattleScene`, `DialogueScene` (overlay), `ChallengeScene`, `UIScene` (HUD, menus)
      → Scene keys in `src/scenes/keys.ts`, typed cross-scene events in `src/scenes/events.ts`.
- [x] Central game state + save system v2 (versioned, with migrations): player stats, inventory, equipment, quests, flags, word-mastery data
      → `src/state/`: `gameStore` (single store, atomic `update()`), save v4 with migrations from the old v1–v3 saves; tests via `npm test`.
- [x] Keep the existing reading/quiz/listening code, but move it into `ChallengeScene` task types
      → Task types in `src/challenge/` (`reading:<questId>`, `listening:<encounterId>`); Tiled NPCs can set a `challenge` property.
- [x] Deploy target: Cloudflare Workers static assets (Cloudflare's recommended replacement for Pages; works with a private repo and hosts the LLM proxy later)
      → Config in repo (`wrangler.toml`, `.node-version`, `npm run check`); setup steps in `docs/DEPLOY.md`. Live at https://bladz-i-zgin.gleich-rob.workers.dev/

## Phase 1: Vertical slice, Area 1 "Wieś i Puszcza" (village + forest, B1)
Goal: 20–30 minutes of play that proves the game is fun. **Do not start Phase 5 until this feels good.**

World
- [ ] Top-down village map + forest map with an exit to Area 2 (locked)
- [ ] Avatar with 4-direction walk animation, collisions, camera follow
- [ ] NPCs with voiced dialogue (TTS for now), interact key, quest markers
- [ ] Visible wandering enemies; touching one starts a battle; defeated enemies respawn on area re-entry
      → Done except re-entry: enemies come from Tiled `enemy` objects, wander, start battles; beaten ones vanish. They return when the map scene restarts, which needs map exits (not built yet).

Battle (inspired by classic JRPG "weakness / break" systems; use our own names and UI)
- [x] Side-view, turn-based. Turn order shown on screen
- [x] Player actions: Attack (weapon type), Skill (costs energy), Item, Defend, Flee
- [x] Damage types: weapons (miecz, topór, włócznia, łuk) + elements (ogień, srebro, żelazo, światło)
- [x] Enemies have hidden weaknesses, revealed when hit; a shield counter breaks after N weakness hits → enemy stunned one turn, takes extra damage
- [x] 3 enemy types + 1 boss (e.g. wilkołak or leszy)
- [x] Rewards: small XP, loot drops
      → Engine `src/battle/engine.ts`, content in `content/{battle,enemies,items}.json`, balance guard `src/battle/balance.test.ts`. Test any fight at `/?battle=<enemyId>`; starting fights from the world is the "visible enemies" item.

Progression
- [x] Levels and stats (HP, attack, defence, speed)
      → XP curve + base stats per level in `content/progression.json`; `src/progression/stats.ts` derives level and effective stats (level + equipped bonuses) from xp. Level-up raises current HP by the max HP gained and shows "Poziom X!" on the battle result.
- [x] Inventory + equipment (weapon, armour, charm), shop in the village (prices in złoty)
      → Bonuses in `content/items.json`, kupiec stock/prices in `content/shop.json`, actions in `src/progression/inventory.ts`, panels `ShopScene`/`InventoryScene` (I in the world; `?shop`, `?inventory`). Weapon rule: you attack with the EQUIPPED weapon; the bow is a sidearm, always usable if owned, never equipped. Buying armour/charm for an empty slot equips it. Equipped items can't be sold.
- [ ] Quest log

Language (all scaled to B1)
- [ ] 4–5 quests using 3 task types: **voiced dialogue + comprehension**, **follow spoken directions in the world**, **read a notice/letter**
- [ ] Word-mastery tracking (spaced repetition) for every glossary word the player meets
- [ ] Area gate challenge: a mixed review of Area 1 words and structures; pass threshold e.g. 80%
- [ ] Gate = boss defeated + challenge passed → exit unlocks

Death ("Zgiń")
- [ ] Kapliczki (wayside shrines) = save points and respawn points
- [ ] On death: player enters Nawia; Weles offers a listening trial built from recently missed words
- [ ] Pass → respawn at last kapliczka with everything
- [ ] Fail → respawn at last kapliczka; carried złoty stays with the corpse, which rises as an upiór
      at the death spot (stats scaled from the player's gear); defeat it to recover the złoty;
      die again first → złoty lost permanently
- [ ] Skarbiec in the village: bank złoty to protect it
- [ ] XP, items and quest progress are never lost

## Phase 2: Real audio
- [ ] Script: read all voiced lines from `/content` → generate MP3s with a neural Polish TTS (Azure or Google free tier) → `/public/audio/{id}.mp3`
- [ ] Several voices (old woman, child, guard, creature); voice chosen per NPC in content
- [ ] Playback controls: replay, 0.75× speed, transcript (costs a candle)
- [ ] Ambient sound + music per area (CC0 sources); battle music

## Phase 3: The look
- [ ] Phaser FX: vignette, bloom on light sources, tilt-shift/bokeh, fog layers
- [ ] 2D lighting: torches, candles, will-o'-wisps; day/night tint
- [ ] Weather per area: mist, rain, snow
- [ ] Battle backgrounds per biome; hit flashes, screen shake, break effect

## Phase 4: LLM layer
- [ ] Small serverless proxy (Cloudflare Worker) holding the API key as a secret; the game never sees the key
- [ ] Per-day request cap and caching; game falls back to the static content bank if the LLM is unavailable
- [ ] Feature 1: **grade free-text answers** (summaries, translations, dictation) with short feedback in English
- [ ] Feature 2: **tavern rumours / overheard talk**, generated fresh from area vocab + difficulty level, then voiced via TTS
- [ ] Feature 3: **NPC interrogation**: type questions in Polish to a suspect, who answers in character
- [ ] All LLM output is checked against a JSON schema; bad output is discarded

## Phase 5: The world (one area at a time, repeating the Phase 1 pattern)

| # | Area | Biome | Level | New language tasks introduced |
|---|------|-------|-------|-------------------------------|
| 1 | Wieś i Puszcza | village, forest | B1 | dialogue comprehension, spoken directions, notices |
| 2 | Bagna | swamp | B1+ | **dictation** (type what you hear), overheard conversations |
| 3 | Gościniec i Miasteczko | fields, market town | B2− | town crier (numbers, dates, prices), haggling, verbs of motion |
| 4 | Wybrzeże | Baltic coast, Hanseatic port | B2 | fast/connected speech, letters and contracts, aspect choices |
| 5 | Góry | Tatra mountains | B2 | dialect and colloquial speech, case-based "inscriptions" at the forge |
| 6 | Zamek | castle | B2+ | court intrigue: irony and implication, NPC interrogation, final review |

Each area: 1 tileset theme, 3–4 enemies + boss, 6–10 quests, a shop tier, a gate challenge.

## Phase 6: Depth and polish
- [ ] Adaptive difficulty (two correct answers in a row → harder variant; two wrong → easier)
- [ ] Bestiary (creature lore in Polish to read)
- [ ] Hide the DawnLike "Platino" sprite somewhere in the game as an easter egg (license request, see CREDITS.md)
- [ ] Stats screen: listening accuracy over time, words mastered
- [ ] Mobile/touch controls
- [ ] Settings: player gender for Polish verb forms, text speed, volume

---

## Content pipeline (who does what)
- **Code:** Copilot, one roadmap item at a time; build, test in preview, commit, tick the box.
- **Polish content:** written in Claude chat (quests, dialogue, questions), delivered as JSON matching the schema, reviewed by Rob (`"reviewed": true`).
- **Audio:** generated by script from content, never by hand.
- **Maps:** drawn by Rob in Tiled (or generated by Copilot, then fixed by hand).


