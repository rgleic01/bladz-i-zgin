import raw from "../../content/wordbank.json";

/** The word bank's labels (content/wordbank.json). */
export type WordBankLabels = Omit<typeof raw, "_notes" | "reviewed">;
export const wordBankLabels: WordBankLabels = raw;
