import { escapeHtml } from "./html";
import { worldContent } from "../world/content";

/**
 * Area 5: a dialect or archaic line carries `standard`, the same line in standard Polish. It is shown under the line
 * wherever its transcript is shown (never before the answer), so the player learns to map the one onto the other.
 */
export type WithStandard = { standard?: string };

/** The standard-Polish row for a line, or null when the line has none. */
export function standardRow(line: WithStandard): HTMLElement | null {
  if (!line.standard) return null;
  const row = document.createElement("p");
  row.className = "line-standard";
  const label = document.createElement("span");
  label.className = "line-standard-label";
  label.textContent = worldContent.dialogue.standard;
  row.append(label, ` ${line.standard}`);
  return row;
}

/** The same row as HTML, for panels built from strings. */
export function standardHtml(line: WithStandard): string {
  if (!line.standard) return "";
  return `<p class="line-standard"><span class="line-standard-label">${escapeHtml(worldContent.dialogue.standard)}</span> ${escapeHtml(line.standard)}</p>`;
}
