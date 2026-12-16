import type { GameStore } from "../state/GameStore";
import { escapeHtml } from "../ui/html";
import { wordCatalog } from "./catalog";
import { dueWords, masteryStats, recentlyMissed } from "./mastery";
import { playNow } from "../state/playClock";

/*
 * Dev-only word-mastery inspector (not player UI): the `?words` route shows a live
 * table over the game, and `window.words` gives console access. Wired in main.ts.
 */

function formatDue(due: number, now: number): string {
  const minutes = Math.round((due - now) / 60_000);
  if (minutes <= 0) return "now";
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h`;
  return `${Math.round(minutes / (24 * 60))} d`;
}

function render(panel: HTMLElement, store: GameStore): void {
  const now = Date.now();
  const words = store.state.words;
  const stats = masteryStats(words, now, playNow(store));
  const rows = Object.entries(words)
    .sort(([a, x], [b, y]) => x.box - y.box || x.due - y.due || a.localeCompare(b, "pl"))
    .map(([lemma, word]) => {
      const info = wordCatalog.get(lemma);
      return `<tr><td>${escapeHtml(lemma)}</td><td>${escapeHtml(info?.english.join("; ") ?? "?")}</td>
        <td>${word.box}</td><td>${formatDue(word.due, now)}</td><td>${word.seen}</td><td>${word.correct}</td><td>${word.wrong}</td></tr>`;
    })
    .join("");
  const accuracy = stats.accuracy === null ? "–" : `${Math.round(stats.accuracy * 100)}%`;
  panel.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
      <strong>Word mastery (dev)</strong><button type="button" data-close>×</button></div>
    <p style="margin:4px 0">${stats.total} words · mastered ${stats.mastered} · due ${stats.due} · accuracy ${accuracy}
      · levels ${stats.byLevel.join("/")}</p>
    <table style="border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums">
      <thead><tr><th align="left">lemma</th><th align="left">English</th><th>lvl</th><th>due</th><th>seen</th><th>✓</th><th>✗</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="7">No words met yet.</td></tr>`}</tbody>
    </table>`;
  panel.querySelector("[data-close]")?.addEventListener("click", () => panel.remove());
}

/** Shows a live word-mastery table over the page. Returns a function that removes it. */
export function mountWordsPanel(store: GameStore): () => void {
  const panel = document.createElement("aside");
  panel.id = "words-dev-panel";
  panel.setAttribute(
    "style",
    "position:fixed;top:8px;right:8px;z-index:1000;max-height:90vh;overflow:auto;width:min(560px,95vw);" +
      "padding:10px;background:rgba(16,22,26,.95);color:#e6e1d6;font:13px/1.4 system-ui,sans-serif;" +
      "border:1px solid #556;border-radius:6px",
  );
  document.body.append(panel);
  render(panel, store);
  const unsubscribe = store.subscribe(() => {
    if (panel.isConnected) render(panel, store);
  });
  return () => {
    unsubscribe();
    panel.remove();
  };
}

/** Console helpers, exposed as `window.words` in dev builds. */
export function wordsDebug(store: GameStore) {
  return {
    all: () => store.state.words,
    stats: () => masteryStats(store.state.words, Date.now(), playNow(store)),
    due: (n = 20) => dueWords(store.state.words, Date.now(), n, playNow(store)),
    playMinutes: () => Math.round(playNow(store) / 60_000),
    missed: (n = 20) => recentlyMissed(store.state.words, n),
    info: (lemma: string) => wordCatalog.get(lemma),
    panel: () => mountWordsPanel(store),
  };
}
