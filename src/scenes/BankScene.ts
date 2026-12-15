import { bankAmounts, bankLabels, deposit, withdraw, type BankAmount, type BankResult } from "../progression/bank";
import { gameStore } from "../state/store";
import { formatMoney } from "../ui/money";
import { DomPanelScene, actionButton, el } from "./DomPanelScene";
import { SceneKey } from "./keys";

/**
 * Skarbiec (the skarbnik in the village): move grosze between the purse and the
 * strongbox, where death can't take them. Labels in content/bank.json.
 * Open with scene.launch(SceneKey.Bank, { returnTo: SceneKey.World }).
 */
export class BankScene extends DomPanelScene {
  private message = "";

  constructor() {
    super(SceneKey.Bank);
  }

  create(data: { returnTo?: SceneKey }): void {
    this.message = "";
    super.create(data);
  }

  protected closeLabel(): string {
    return bankLabels.close;
  }

  protected render(): void {
    const { gold, banked } = gameStore.state.player;
    const panel = el("section", "panel shop-panel bank-panel");

    const header = el("header", "panel-header");
    header.append(el("h2", undefined, bankLabels.title));
    panel.append(header);

    const explain = el("p", "bank-explain", bankLabels.explain);
    explain.append(el("small", undefined, bankLabels.explainEn));
    panel.append(explain);

    const list = el("ul", "item-list");
    list.append(
      this.row(bankLabels.carried, gold, bankLabels.deposit, (amount) => this.report(deposit(gameStore, amount), bankLabels.deposited)),
      this.row(bankLabels.banked, banked, bankLabels.withdraw, (amount) => this.report(withdraw(gameStore, amount), bankLabels.withdrawn)),
    );
    panel.append(list);

    const message = el("p", "panel-message", this.message);
    message.setAttribute("aria-live", "polite");
    panel.append(message);

    this.root.replaceChildren(panel);
  }

  /** One balance with its buttons: each fixed amount, then "all". Buttons are dimmed when there is nothing to move. */
  private row(label: string, amount: number, verb: string, act: (amount: BankAmount) => void): HTMLLIElement {
    const li = el("li", "item-row bank-row");
    const info = el("div", "item-info");
    info.append(el("strong", undefined, label));
    const actions = el("div", "bank-actions");
    for (const step of [...bankAmounts, "all" as const]) {
      const text = step === "all" ? `${verb}: ${bankLabels.all.toLowerCase()}` : `${verb} ${formatMoney(step)}`;
      actions.append(actionButton(text, () => act(step), { secondary: amount <= 0 }));
    }
    info.append(actions);
    li.append(info, el("span", "item-price", formatMoney(amount)));
    return li;
  }

  private report(result: BankResult, success: string): void {
    this.message = result.ok ? success.replace("{gold}", formatMoney(result.moved)) : bankLabels[result.reason];
    // The store already re-rendered on success, but before the message was set.
    this.rerender();
  }
}
