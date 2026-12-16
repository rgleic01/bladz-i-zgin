# Party battles (ROADMAP Phase 2b, WORLD_PLAN §4.1)

Goal: the player fights alongside up to 2 companions (Jan from Area 2, Sroka from Area 3, Mścisław from
Area 5). Each companion has their own HP, weapon, 2–3 skills and a place in the turn order. Battles
stay pure RPG, with no language inside them.

## Rules (decided 2026-12-16; easy to change)
- **Party** = the hero („Ty”) + 0–2 companions. Every member acts in speed order with the enemies
  (ties: hero, then companions in party order, then enemies).
- **Own resources:** each member has their own HP, energy (+1 at the start of each of their turns),
  a defend state and their skills. Only the hero has the bow sidearm and the Księga spells.
- **One shared bag:** any member can use a consumable on any member who is still standing.
- **Enemy targeting:** each enemy attack picks a standing member, weighted by `threat`
  (default 1; a tank like Jan has more). Data, so Mścisław's "guards allies" is a number, not code.
- **Knocked out, never killed:** a member at 0 HP is out (*nieprzytomny*): no turns, not targeted.
  The battle is **lost only when the whole party is down**. If the hero is out at the end of a won
  fight, he gets up with 1 HP. Companions are back on their feet after every battle (full HP for now;
  later: HP carried over and healed at kapliczki, if that turns out to matter).
- **Flee:** any member can try; success takes the whole party out.
- **Rewards** are unchanged: XP, grosze and loot go to the hero. Companions don't level: their stats are
  the hero's level row plus their own offsets (`stats` in `content/companions.json`), so they keep pace.

## Data
`content/companions.json`: per companion `id`, `name`, `sprite`, `stats` (offsets from the hero's level
row), `weapon` (an item id from items.json), `skills` (ids from `content/battle.json` skills), `threat`.
Polish names live there, never in code. Which companions are in the party will be save state
(`party: string[]`, save bump) once Jan joins in Area 2. Until then: dev route `?battle=<enemy>&party=jan`.

## Engine
- `ActorRef` = a party member id (`"player"` for the hero, `"jan"`, …) or an enemy index (number).
- `act(action)` is the action of whoever's turn it is (`battle.active`). `isPlayerTurn` → true on
  any party member's turn. Item actions take an optional `target` member.
- Events gain `actor`/`target` member ids where they were implied (heal, energy, defend, KO).
- Existing one-person battles behave exactly as before (the engine tests and the balance bands must not move).

## Status (2026-12-16)
Built: engine (`src/battle/engine.ts`, tests in `engine.test.ts` → "party"), companion content and setup
(`content/companions.json`, `companionSetup` in `session.ts`), battle screen (sprites in formation, one status
row per member, companion turns, item target menu, knocked-out members greyed and lying down), dev route
`?battle=<enemy>&party=jan`. Solo fights are unchanged (same rng draws; the balance bands didn't move).

**Balance finding:** the placeholder Jan (hero stats +10 HP, +1 defence, −1 speed, the axe, threat 2) roughly
doubles the party's damage and soaks half the hits: the leszy goes from 0% to 100% at level 1
(`balance.test.ts`, "party battles"). Fine for Area 1 (Jan never fights there), but Area 2 enemies must be
tuned for a party (more HP, extra actions, area attacks), or companions made weaker than the hero. Decide
when Area 2's enemies are designed.

## Trust, campfire talks and combos (built 2026-12-16)
- **Save v8 `party`:** `members` (party order, at most 2), `trust` per companion, `talks` understood, and
  `lastTalkPlayMs`. `buildBattleSetup` takes the saved party by default.
- **Campfire talks** (`src/party/campfire.ts`, `content/campfire.json`): resting at a kapliczka may start the next
  talk of a party member (in party order), at most one per `gapMinutes` of play. It opens in the quest panel
  (`oneTry`: no retry). Understood: trust +1, the talk is done, trust flags from `companions.json` `trust` are set.
  Missed or closed: nothing changes, it comes back. Jan's talks are notes (readings); with flag `a2-jan-voice`
  (choice 2) a talk's `spoken` version is played as listening instead. Talks and notices holding TODO are skipped.
  Polish brief: `docs/plans/polish-brief-campfire.md`.
- **Combo skills** (`battle.json` `combos`): used on the hero's turn, listed in his Skills menu as
  „<name> · <partner>”. The partner must be standing; **both pay the energy cost** (simpler than spending both turns,
  and easy to read on screen). Damage adds both attacks; `breaks` shatters the shield outright. Unlocked by a trust flag.
- **Test route:** `?join=jan&trust=2` puts Jan in the saved party with trust 2 (the combo unlocked).

## Later (not in this step)
- **Swap at kapliczki** (once there is a third companion), companion HP carry-over.
- Story hooks for the other trust flags (`trust:jan:quest`, `trust:jan:ending`) in Area 2+ content.
- Balance bands for Area 2 fights with Jan (Area 1 stays tuned for the hero alone).
