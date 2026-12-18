import { speak } from "../audio/speech";
import type { GameStore } from "../state/GameStore";
import { loadDictionary, lookup, spokenBase, wordAt, type DictionaryEntry } from "../words/dictionary";
import { wordBankLabels as labels } from "../words/content";
import { bankWord, isBanked, unbankWord } from "../words/wordBank";

/*
 * Click any Polish word in a game panel → a small card: the word, its base form, English, what the form is,
 * a play button and ★ to bank it (Rob, 2026-12-18). Works on every DOM panel without changes to them:
 * the word under the pointer is found from the click position. English text (lang="en") is skipped.
 */

const SKIP = "button, input, textarea, select, a, [lang='en'], .word-popup";

let popup: HTMLElement | undefined;

function close(): void {
  popup?.remove();
  popup = undefined;
}

/** The text node and offset under a point (Chrome: caretRangeFromPoint; Firefox: caretPositionFromPoint). */
function caretAt(x: number, y: number): { node: Text; offset: number } | undefined {
  const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
  const position = doc.caretPositionFromPoint?.(x, y);
  if (position) return position.offsetNode instanceof Text ? { node: position.offsetNode, offset: position.offset } : undefined;
  const range = document.caretRangeFromPoint?.(x, y);
  return range && range.startContainer instanceof Text ? { node: range.startContainer, offset: range.startOffset } : undefined;
}

function render(store: GameStore, word: string, entry: DictionaryEntry, rect: DOMRect): void {
  close();
  const card = document.createElement("div");
  card.className = "word-popup";
  card.setAttribute("role", "dialog");
  const head = document.createElement("div");
  head.className = "word-popup-head";
  const shown = document.createElement("strong");
  shown.textContent = word;
  const play = document.createElement("button");
  play.type = "button";
  play.className = "word-popup-play";
  play.textContent = "🔊";
  play.title = labels.listen;
  play.addEventListener("click", () => void speak(word, { rate: 0.85 }).catch(() => undefined));
  head.append(shown, play);
  card.append(head);
  if (entry.b.toLocaleLowerCase("pl") !== word.toLocaleLowerCase("pl")) {
    const base = document.createElement("div");
    base.className = "word-popup-base";
    base.textContent = `→ ${entry.b}`;
    card.append(base);
  }
  const english = document.createElement("div");
  english.className = "word-popup-en";
  english.lang = "en";
  english.textContent = entry.e;
  card.append(english);
  if (entry.f) {
    const form = document.createElement("div");
    form.className = "word-popup-form";
    form.lang = "en";
    form.textContent = entry.f;
    card.append(form);
  }
  if (!entry.c) {
    const note = document.createElement("div");
    note.className = "word-popup-note";
    note.lang = "en";
    note.textContent = labels.uncheckedEn;
    card.append(note);
  }
  const star = document.createElement("button");
  star.type = "button";
  const refresh = () => {
    const banked = isBanked(store.state, entry);
    star.className = `word-popup-star${banked ? " banked" : ""}`;
    star.textContent = banked ? labels.added : labels.add;
    star.title = banked ? labels.remove : "";
  };
  star.addEventListener("click", () => {
    store.update((state) => {
      if (isBanked(state, entry)) unbankWord(state, entry);
      else bankWord(state, word, entry, Date.now());
    });
    refresh();
  });
  refresh();
  card.append(star);
  document.body.append(card);
  // Below the word, kept on screen.
  const width = card.offsetWidth;
  const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left + rect.width / 2 - width / 2));
  const below = rect.bottom + 8 + card.offsetHeight < window.innerHeight;
  card.style.left = `${left + window.scrollX}px`;
  card.style.top = `${(below ? rect.bottom + 8 : rect.top - card.offsetHeight - 8) + window.scrollY}px`;
  popup = card;
}

async function onClick(store: GameStore, event: MouseEvent): Promise<void> {
  const target = event.target as Element | null;
  if (popup && target && popup.contains(target)) return;
  close();
  if (!target || !target.closest(".challenge-layer") || target.closest(SKIP)) return;
  if (String(window.getSelection() ?? "").length > 0) return; // selecting text, not clicking a word
  const caret = caretAt(event.clientX, event.clientY);
  if (!caret || caret.node.parentElement?.closest(SKIP)) return;
  const found = wordAt(caret.node.data, caret.offset);
  if (!found) return;
  const range = document.createRange();
  range.setStart(caret.node, found.start);
  range.setEnd(caret.node, found.start + found.word.length);
  const rect = range.getBoundingClientRect();
  // The click must land on the word itself, not in the blank space next to a line.
  if (event.clientX < rect.left - 2 || event.clientX > rect.right + 2 || event.clientY < rect.top - 2 || event.clientY > rect.bottom + 2) return;
  const entry = lookup(await loadDictionary(), found.word);
  if (entry) render(store, found.word, entry, rect);
}

export function installWordPopup(store: GameStore): void {
  document.addEventListener("click", (event) => void onClick(store, event));
  // Esc closes the card first, not the panel under it.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && popup) {
        event.stopPropagation();
        event.preventDefault();
        close();
      }
    },
    true,
  );
  // A panel closing takes its card with it.
  new MutationObserver(() => {
    if (popup && !document.querySelector(".challenge-layer")) close();
  }).observe(document.body, { childList: true });
}

/** Speaks a banked word's base form (the kapliczka quiz). */
export function speakBase(base: string): Promise<void> {
  return speak(spokenBase(base), { rate: 0.85 });
}
