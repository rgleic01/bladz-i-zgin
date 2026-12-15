import currency from "../../content/currency.json";

/** "12 gr": amounts always use the abbreviation from content/currency.json (no Polish number agreement needed). */
export function formatMoney(amount: number): string {
  return `${amount} ${currency.short}`;
}
