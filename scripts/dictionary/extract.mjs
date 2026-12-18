// Collects every Polish word form the player can see in /content, each with one sentence it appears in.
// Used by build.mjs (the dictionary) and by the game's tests (every visible word must be in the dictionary).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/** Keys that never hold player-visible Polish (ids, English, notes for us, audio/map wiring). */
const SKIP_KEYS = new Set([
  "id", "en", "english", "explanation", "voice", "format", "formats", "tags", "kind", "lang", "map", "maps", "sheet",
  "item", "type", "flag", "flags", "setFlags", "npc", "giver", "status", "step", "quest", "quests", "role", "summary",
  "source", "music", "ambience", "color", "darknessColor", "lily", "tune", "label", "icon", "trigger", "object",
  "readingId", "goneAfter", "afterQuest", "startMap", "walkSheet", "provider", "languageCode", "find", "say", "level",
  "creature", "continueQuest", "startQuest", "startQuests", "givesItem", "takesItem", "joinParty", "companion", "companions",
  "weapon", "skills", "perks", "needsFlag", "with", "defeatFlag", "starterWeapons", "unlockExit", "exit", "area", "blocksExit",
  "flagNot", "lockedUntil", "upiorEnemy", "default", "where", "from", "weaknesses", "words", "letters", "lore",
]);
const isSkipped = (key) => key.startsWith("_") || /En$/.test(key) || SKIP_KEYS.has(key);

// Words only Polish has (no "to", "do", "i", "a", "no": English has them too). Diacritics count per word.
const POLISH_WORDS = new Set("się nie jest że na w z co ale jak już po od mnie ty ja tak czy jestem są był była było tu tam ten ta to tego jego jej ich bo by gdzie kiedy który która które przez przy dla ze we mi mu ci cię".split(" ").filter((w) => !["to"].includes(w)));
const ENGLISH_WORDS = new Set("the and of is are you your with this that was were for it he she they from at be not what did does have has his her an who which will would should can could into over".split(" "));

/** Polish unless English words show up and Polish ones don't clearly outweigh them (English options often quote a
 * Polish name). Short strings with neither go in; the dictionary build marks any non-Polish word to skip. */
export function looksPolish(text) {
  let pl = 0;
  let en = 0;
  for (const word of text.toLocaleLowerCase("pl").match(/[a-ząćęłńóśźż]+/g) ?? []) {
    if (/[ąćęłńóśźż]/.test(word) || POLISH_WORDS.has(word)) pl += 1;
    if (ENGLISH_WORDS.has(word)) en += 1;
  }
  return en === 0 || (pl > 0 && pl >= 2 * en);
}

/** Words as the game will split them: letters (with Polish diacritics), hyphenated parts kept together. */
export function wordsOf(text) {
  return text.replace(/\{[^}]*\}/g, " ").match(/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+(?:-[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+)*/g) ?? [];
}

/** The sentence around a word, for context (kept short). */
function sentenceOf(text, word) {
  const sentences = text.split(/(?<=[.!?…])\s+/);
  const hit = sentences.find((s) => wordsOf(s).includes(word)) ?? text;
  return hit.length > 220 ? hit.slice(0, 220) + "…" : hit;
}

function jsonFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "maps" ? [] : jsonFiles(path);
    return name.endsWith(".json") && name !== "dictionary.json" ? [path] : [];
  });
}

/**
 * Every lowercase word form → { context, glossary } where glossary is the content's own
 * gloss for that form if any ({ base, english }).
 */
export function extractForms(contentDir) {
  const forms = new Map();
  const glossed = new Map();
  for (const file of jsonFiles(contentDir)) {
    const visit = (node, key) => {
      if (Array.isArray(node)) return node.forEach((child) => visit(child, key));
      if (node && typeof node === "object") {
        if (key === "glossary" || (typeof node.form === "string" && typeof node.base === "string" && typeof node.english === "string")) {
          if (typeof node.form === "string" && typeof node.english === "string") {
            for (const part of wordsOf(node.form)) {
              const lower = part.toLocaleLowerCase("pl");
              // Single-word glosses only: a phrase's gloss doesn't belong to each of its words.
              if (wordsOf(node.form).length === 1 && !glossed.has(lower)) glossed.set(lower, { base: node.base ?? node.form, english: node.english });
            }
          }
          if (key === "glossary") return;
        }
        for (const [k, v] of Object.entries(node)) if (!isSkipped(k) && k !== "glossary") visit(v, k);
        if (Array.isArray(node.glossary)) visit(node.glossary, "glossary");
        return;
      }
      if (typeof node !== "string" || !key || !looksPolish(node)) return;
      for (const word of wordsOf(node)) {
        const lower = word.toLocaleLowerCase("pl");
        if (!forms.has(lower)) forms.set(lower, { context: sentenceOf(node, word) });
      }
    };
    visit(JSON.parse(readFileSync(file, "utf8")), undefined);
  }
  for (const [form, entry] of forms) if (glossed.has(form)) entry.glossary = glossed.get(form);
  return forms;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const forms = extractForms("content");
  const withGloss = [...forms.values()].filter((f) => f.glossary).length;
  const chars = [...forms.values()].reduce((n, f) => n + f.context.length, 0);
  console.log({ forms: forms.size, withGloss, needApi: forms.size - withGloss, contextChars: chars });
  const sample = [...forms.entries()].filter(([, f]) => !f.glossary).slice(0, 15);
  for (const [w, f] of sample) console.log(w, "|", f.context.slice(0, 80));
}
