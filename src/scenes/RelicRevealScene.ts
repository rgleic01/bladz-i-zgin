import { playSfx } from "../audio/sfx";
import { worldContent } from "../world/content";
import { DomPanelScene, actionButton, el, spriteCanvas, type PanelStartData } from "./DomPanelScene";
import { helpContent } from "./HelpScene";
import { SceneKey } from "./keys";

export type RelicRevealData = PanelStartData & {
  name: string;
  nameEn: string;
  sprite?: { sheet: string; frame: number };
  /** What the win paid, already as text (rewardList). */
  reward?: string;
};

/**
 * The moment a relic is won (Rob, 2026-12-18: "more special and apparent"): the relic glowing big
 * in the middle, its name, what it paid, and a jingle. Opened by SideDirector after the last stage.
 */
export class RelicRevealScene extends DomPanelScene<RelicRevealData> {
  constructor() {
    super(SceneKey.RelicReveal);
  }

  create(data: RelicRevealData): void {
    super.create(data);
    playSfx("relic");
  }

  protected closeLabel(): string {
    return helpContent.close;
  }

  protected render(): void {
    const labels = worldContent.side;
    const data = this.startData;
    const panel = el("section", "panel relic-reveal");
    panel.append(el("p", "relic-reveal-kicker", labels.relicReveal));
    const halo = el("div", "relic-reveal-halo");
    if (data.sprite) halo.append(spriteCanvas(data.sprite, "relic-reveal-sprite"));
    panel.append(halo);
    panel.append(el("h2", "relic-reveal-name", data.name));
    panel.append(el("p", "relic-reveal-en", data.nameEn));
    if (data.reward) panel.append(el("p", "relic-reveal-reward", data.reward));
    panel.append(actionButton(labels.relicRevealDone, () => this.close()));
    this.root.replaceChildren(panel);
  }
}
