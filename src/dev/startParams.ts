import { itemById } from "../battle/content";
import { applyTrust, joinParty } from "../party/campfire";
import { levelRow, slotOf, syncPlayer, effectiveStats } from "../progression/stats";
import type { SaveData } from "../state/save";

/*
 * Playtest start routes (like ?join): they change the saved game, so use them on a fresh or throwaway save.
 *   ?start=area3   level 6, Area 1 shop gear + both relics, Jan in the party (trust 2), Area 1–2 story flags, 150 gr.
 *   ?start=area4   level 8, Area 3 shop gear + all three relics, Jan and Sroka in the party (trust 2), Area 1–3 story
 *                  flags, 130 gr. Use with ?world=wybrzeze (arriving from Kruczyn) or ?world=port.
 *   ?level=<n>     sets the level (XP at that level's threshold), full HP. Overrides the preset's level.
 *   ?gold=<n>      sets the purse.
 * Combine with ?world=<map>, e.g. ?world=gosciniec&start=area3&level=7.
 */

type Preset = { level: number; gold: number; items: Record<string, number>; equip: string[]; flags: string[]; party: Record<string, number> };

const PRESETS: Record<string, Preset> = {
  area3: {
    level: 6,
    gold: 150,
    items: { topor: 1, przeszywanica: 1, "wilczy-kiel": 1, ziola: 3, nalewka: 1, swieca: 3, "kwiat-paproci": 1, "gliniany-garnek": 1 },
    equip: ["topor", "przeszywanica", "wilczy-kiel"],
    flags: ["a1-leszy-defeated", "a1-gate-passed", "a2-jan-joined", "a2-wodnik-defeated", "a2-gate-passed"],
    party: { jan: 2 },
  },
  area4: {
    level: 8,
    gold: 130,
    items: { "dlugi-miecz": 1, kolczuga: 1, "srebrna-zawieszka": 1, ziola: 3, nalewka: 2, swieca: 3, "kwiat-paproci": 1, "gliniany-garnek": 1, sygnaturka: 1 },
    equip: ["dlugi-miecz", "kolczuga", "srebrna-zawieszka"],
    flags: [
      "a1-leszy-defeated", "a1-gate-passed", "a2-jan-joined", "a2-wodnik-defeated", "a2-gate-passed",
      "a3-sroka-joined", "a3-wilkolak-defeated", "a3-escaped", "a3-trial-done", "a3-gate-passed", "a3-act-done",
    ],
    party: { jan: 2, sroka: 2 },
  },
};

export function applyStartParams(draft: SaveData, params: URLSearchParams): boolean {
  const preset = PRESETS[params.get("start") ?? ""];
  const level = Number(params.get("level")) || preset?.level;
  const gold = params.has("gold") ? Number(params.get("gold")) : preset?.gold;
  if (!preset && !level && gold === undefined) return false;
  if (preset) {
    for (const [id, count] of Object.entries(preset.items)) if (itemById.has(id)) draft.inventory[id] = Math.max(draft.inventory[id] ?? 0, count);
    for (const id of preset.equip) {
      const slot = slotOf(itemById.get(id));
      if (slot) draft.equipment[slot] = id;
    }
    for (const flag of preset.flags) draft.flags[flag] = true;
    for (const [id, trust] of Object.entries(preset.party)) {
      joinParty(draft, id);
      if (draft.party.members.includes(id)) {
        draft.party.trust[id] = Math.max(draft.party.trust[id] ?? 0, trust);
        applyTrust(draft, id);
      }
    }
  }
  if (level) draft.player.xp = levelRow(level).xp;
  if (gold !== undefined && Number.isFinite(gold)) draft.player.gold = Math.max(0, Math.floor(gold));
  syncPlayer(draft);
  draft.player.hp = effectiveStats(draft).maxHp;
  return true;
}
