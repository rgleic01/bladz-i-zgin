import statsJson from "../../content/stats.json";
import { accuracy, dailySeries, totalTally, type Skill } from "../progression/answerLog";
import { masteryStats } from "../state/selectors";
import { gameStore } from "../state/store";
import type { Tally } from "../state/save";
import { DomPanelScene, el, type PanelStartData } from "./DomPanelScene";
import { helpContent } from "./HelpScene";
import { SceneKey } from "./keys";
import { wordBankLabels as bankLabels } from "../words/content";
import { isDue, MAX_LEVEL } from "../words/mastery";

type Labels = typeof statsJson.labels;
const labels: Labels = statsJson.labels;
const en: Labels = statsJson.en;

const CHART_DAYS = 14;

/**
 * Progress screen (T; ROADMAP Phase 6): listening and reading accuracy over the last 14 days,
 * last week and all time (src/progression/answerLog.ts), word mastery, play time. Dev route ?stats.
 */
export class StatsScene extends DomPanelScene {
  protected closeKey = "t";

  constructor() {
    super(SceneKey.Stats);
  }

  create(data: PanelStartData): void {
    super.create(data ?? {});
  }

  protected closeLabel(): string {
    return helpContent.close;
  }

  protected render(): void {
    const state = gameStore.state;
    const now = Date.now();
    const panel = el("section", "panel stats-panel");
    const header = el("header", "panel-header");
    header.append(titled("h2", "title"));
    panel.append(header);

    for (const skill of ["listen", "read"] as const) panel.append(this.skillBlock(skill, now));

    const words = masteryStats(state, now, state.counters.playMs);
    const inscribed = Object.keys(state.codex.inscribed).length;
    const wordBlock = el("div", "stats-block");
    wordBlock.append(titled("h3", "words"));
    const facts = el("dl", "stats-facts");
    fact(facts, "wordsMet", String(words.total));
    fact(facts, "wordsMastered", String(words.mastered));
    fact(facts, "inscribed", String(inscribed));
    fact(facts, "wordsDue", String(words.due));
    wordBlock.append(facts);
    panel.append(wordBlock);
    panel.append(this.bankBlock(now));

    const other = el("dl", "stats-facts");
    fact(other, "playTime", formatDuration(state.counters.playMs));
    fact(other, "battlesWon", String(state.counters.battlesWon));
    panel.append(other);

    this.root.replaceChildren(panel);
  }

  /** The word bank (words starred in the word popup): base form, meaning, level, due; ✕ removes. */
  private bankBlock(now: number): HTMLElement {
    const state = gameStore.state;
    const block = el("div", "stats-block");
    block.append(el("h3", undefined, bankLabels.bankTitle));
    const banked = Object.entries(state.wordBank).sort(([, a], [, b]) => b.at - a.at);
    if (banked.length === 0) {
      block.append(el("p", "quest-hint", bankLabels.bankEmpty));
      return block;
    }
    const list = el("ul", "word-bank-list");
    for (const [key, word] of banked) {
      const mastery = state.words[key];
      const li = el("li");
      li.append(el("strong", undefined, word.base), el("span", "word-bank-en", word.english));
      const level = mastery ? `${mastery.box}/${MAX_LEVEL}` : `0/${MAX_LEVEL}`;
      const due = !mastery || isDue(mastery, now, state.counters.playMs);
      li.append(el("span", "word-bank-level", due ? `${level} · ${bankLabels.bankDue}` : level));
      const remove = el("button", "word-bank-remove", "✕");
      remove.type = "button";
      remove.title = bankLabels.remove;
      remove.addEventListener("click", () => gameStore.update((draft) => void delete draft.wordBank[key]));
      li.append(remove);
      list.append(li);
    }
    block.append(list);
    return block;
  }

  private skillBlock(skill: Skill, now: number): HTMLElement {
    const state = gameStore.state;
    const block = el("div", "stats-block");
    block.append(titled("h3", skill === "listen" ? "listening" : "reading"));
    const summary = el("dl", "stats-facts");
    fact(summary, "last7", percent(totalTally(state, skill, 7, now)));
    fact(summary, "allTime", percent(totalTally(state, skill)));
    block.append(summary);

    const series = dailySeries(state, skill, CHART_DAYS, now);
    const chart = el("div", "stats-chart");
    chart.setAttribute("aria-label", `${labels.chart} (${en.chart})`);
    for (const { day, tally } of series) {
      const share = accuracy(tally);
      const bar = el("div", `stats-bar${share === null ? " empty" : ""}`);
      bar.style.height = share === null ? "2px" : `${Math.max(4, Math.round(share * 100))}%`;
      bar.title = share === null ? `${day}: ${labels.noAnswers}` : `${day}: ${Math.round(share * 100)}% (${tally.right}/${tally.total} ${labels.answers})`;
      chart.append(bar);
    }
    block.append(el("p", "stats-chart-label", `${labels.chart} · ${en.chart}`), chart);
    return block;
  }
}

/** A heading in Polish with its English beside it, small. */
function titled(tag: "h2" | "h3", key: keyof Labels): HTMLElement {
  const heading = el(tag, undefined, labels[key]);
  heading.append(el("small", "stats-en", ` ${en[key]}`));
  return heading;
}

function fact(list: HTMLElement, key: keyof Labels, value: string): void {
  const term = el("dt", undefined, labels[key]);
  term.append(el("small", "stats-en", ` ${en[key]}`));
  list.append(term, el("dd", undefined, value));
}

function percent(tally: Tally): string {
  const share = accuracy(tally);
  return share === null ? `— (${labels.noAnswers})` : `${Math.round(share * 100)}% · ${tally.right}/${tally.total}`;
}

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}
