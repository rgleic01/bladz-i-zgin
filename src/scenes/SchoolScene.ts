import { pickNawiaItems } from "../death/trial";
import { playNow } from "../state/playClock";
import { bank } from "../side/content";
import { DRILLS, drillAvailable, knownReadings, reachedArea, knownStories, SCHOOL_CATEGORIES, schoolContent, type Drill, type SchoolCategory } from "../side/school";
import { itemsNeeded } from "../side/trial";
import { gameStore } from "../state/store";
import { actionButton, DomPanelScene, el, type PanelStartData } from "./DomPanelScene";
import { SceneKey } from "./keys";
import type { QuestPanelData } from "./QuestPanelScene";
import type { TrialData } from "./TrialScene";

export type SchoolData = PanelStartData & { tab?: SchoolCategory };

/**
 * The parish school (bakałarz): replay any activity by category. Practice drills
 * draw from the listening bank; stories and readings list what the player has met.
 * The school closes while an activity runs and reopens on the same tab afterwards.
 */
export class SchoolScene extends DomPanelScene<SchoolData> {
  private tab: SchoolCategory = "listening";

  constructor() {
    super(SceneKey.School);
  }

  create(data: SchoolData): void {
    this.tab = data.tab ?? "listening";
    super.create(data);
  }

  protected closeLabel(): string {
    return schoolContent.close;
  }

  protected render(): void {
    const text = schoolContent;
    const panel = el("article", "panel school-panel");
    panel.append(el("h2", undefined, text.title));
    const intro = el("p", "quest-hint", text.intro);
    intro.append(el("span", "help-en", text.introEn));
    panel.append(intro);

    const tabs = el("div", "panel-tabs");
    tabs.setAttribute("role", "tablist");
    for (const category of SCHOOL_CATEGORIES) {
      const button = actionButton(text.categories[category], () => {
        this.tab = category;
        this.rerender();
      }, { secondary: this.tab !== category });
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(this.tab === category));
      button.title = text.categoriesEn[category];
      tabs.append(button);
    }
    panel.append(tabs);

    const drills = DRILLS[this.tab].filter((drill) => drillAvailable(bank, drill, reachedArea(gameStore.state)));
    if (drills.length) {
      panel.append(el("h3", "panel-subhead", text.sections.drills));
      for (const drill of drills) panel.append(this.row(text.drills[drill].name, text.drills[drill].en, text.practice, () => this.practice(drill)));
    }

    if (this.tab === "listening") {
      const stories = knownStories(gameStore.state);
      panel.append(el("h3", "panel-subhead", text.sections.stories));
      if (!stories.length) panel.append(el("p", "quest-hint", text.none));
      for (const { quest, step } of stories) {
        panel.append(this.row(quest.title, quest.titleEn, text.replay, () => this.open(SceneKey.QuestPanel, {
          lines: step.lines,
          hideText: true,
          freeText: true,
          questions: step.questions,
          pass: step.pass,
          glossary: step.glossary,
          onDone: () => this.reopen(),
        } satisfies Omit<QuestPanelData, "returnTo">)));
      }
    }

    if (this.tab === "reading") {
      const readings = knownReadings(gameStore.state);
      panel.append(el("h3", "panel-subhead", text.sections.readings));
      if (!readings.length) panel.append(el("p", "quest-hint", text.none));
      for (const known of readings) {
        panel.append(this.row(known.title, "", text.read, () => this.open(SceneKey.QuestPanel, {
          reading: known.reading,
          questions: known.reading.questions,
          pass: known.pass,
          glossary: known.reading.glossary,
          onDone: () => this.reopen(),
        } satisfies Omit<QuestPanelData, "returnTo">)));
      }
    }
    this.root.replaceChildren(panel);
  }

  private row(title: string, hint: string, label: string, onClick: () => void): HTMLElement {
    const row = el("div", "quest-log-row");
    const info = el("div");
    info.append(el("strong", undefined, title));
    if (hint) info.append(el("span", "quest-log-en", hint));
    row.append(info, actionButton(label, onClick, { secondary: true }));
    return row;
  }

  private practice(drill: Drill): void {
    const rule = schoolContent.trial;
    const items = drill === "review" ? pickNawiaItems(gameStore.state.words, Date.now(), bank, itemsNeeded(rule), Math.random, playNow(gameStore)) : undefined;
    this.open(SceneKey.Trial, {
      name: schoolContent.drills[drill].name,
      title: schoolContent.title,
      intro: rule.intro,
      win: rule.win,
      lose: rule.lose,
      hp: rule.hp,
      hearts: rule.hearts,
      draw: drill === "review" ? {} : { formats: [drill], maxArea: reachedArea(gameStore.state) },
      items,
      freeText: true,
      onDone: () => this.reopen(),
    } satisfies Omit<TrialData, "returnTo">);
  }

  /** Closes the school and opens an activity over the world. */
  private open(scene: SceneKey, data: object): void {
    const returnTo = this.startData.returnTo;
    this.close();
    this.scene.launch(scene, { ...data, returnTo });
  }

  private reopen(): void {
    const tab = this.tab;
    const returnTo = this.startData.returnTo;
    // The activity's scene is still shutting down; reopen on the next tick.
    // This scene is stopped, so go through the game's scene manager rather than its own plugin.
    const scenes = this.game.scene;
    setTimeout(() => scenes.start(SceneKey.School, { tab, returnTo }), 0);
  }
}
