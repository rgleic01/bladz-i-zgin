import helpJson from "../../content/help.json";
import { actionButton, DomPanelScene, el } from "./DomPanelScene";
import { SceneKey } from "./keys";

type HelpItem = { keys?: string; text: string; en: string };
type HelpContent = {
  title: string;
  close: string;
  hudHint: string;
  showOnFirstVisit: boolean;
  sections: Array<{ title: string; en: string; items: HelpItem[] }>;
};

function parseHelp(data: unknown): HelpContent {
  const help = data as Partial<HelpContent>;
  if (!help.title || !help.close || !help.hudHint || !Array.isArray(help.sections)) throw new Error("content/help.json: title, close and sections are required.");
  help.sections.forEach((section, i) => {
    if (!section.title || !Array.isArray(section.items)) throw new Error(`content/help.json: section ${i} needs a title and items.`);
    section.items.forEach((item, j) => {
      if (!item.text || !item.en) throw new Error(`content/help.json: section ${i} item ${j} needs text and en.`);
    });
  });
  return { ...help, showOnFirstVisit: help.showOnFirstVisit ?? false } as HelpContent;
}

export const helpContent = parseHelp(helpJson);
/** Set once the help has opened by itself on the first visit. */
export const HELP_SEEN_FLAG = "help-seen";

/** How to play (H): controls, quests and listening, battle, death, the way on. Polish with English under it. */
export class HelpScene extends DomPanelScene {
  protected closeKey = "h";

  constructor() {
    super(SceneKey.Help);
  }

  create(data: Parameters<DomPanelScene["create"]>[0]): void {
    super.create(data);
    // Focus lands on the close button at the end; start reading from the top.
    for (let node: HTMLElement | null = this.root; node; node = node.parentElement) node.scrollTop = 0;
  }

  protected closeLabel(): string {
    return helpContent.close;
  }

  protected render(): void {
    const panel = el("article", "panel help-panel");
    panel.append(el("h2", undefined, helpContent.title));
    for (const section of helpContent.sections) {
      const heading = el("h3", undefined, section.title);
      heading.append(el("span", "help-en", section.en));
      panel.append(heading);
      for (const item of section.items) {
        const row = el("div", item.keys ? "help-row" : "help-row no-keys");
        if (item.keys) row.append(el("span", "help-keys", item.keys));
        const text = el("div", undefined, item.text);
        text.append(el("span", "help-en", item.en));
        row.append(text);
        panel.append(row);
      }
    }
    panel.append(actionButton(helpContent.close, () => this.close()));
    this.root.replaceChildren(panel);
  }
}
