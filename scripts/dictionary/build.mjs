// Builds content/dictionary.json: every Polish word form the player can see → base form, English, and what
// this form is (Rob, 2026-12-18: click any word → its meaning, ★ to bank it). Run: npm run dictionary
//
// Forms the content already glosses take that gloss (no API). The rest go to Claude in a Message Batch
// (half price), 80 forms per request, each with the sentence it appears in. Already-built forms are kept,
// so after new content only the new words are sent.
//
//   npm run dictionary -- --trial    one direct request with 60 forms, prints the result and token use, writes nothing
//   npm run dictionary -- --dry      counts what would be sent, sends nothing
//   npm run dictionary -- --offline  writes the content glosses only (no API)
//   npm run dictionary               the real build (waits for the batch; safe to re-run, it resumes a pending batch)
//
// Credentials: `ant auth login` (or ANTHROPIC_API_KEY in the environment).
import Anthropic from "@anthropic-ai/sdk";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { extractForms } from "./extract.mjs";

const OUT = "content/dictionary.json";
const PENDING = "scripts/dictionary/.pending-batch.json";
const MODEL = "claude-opus-5-5";
const PER_REQUEST = 80;

const SYSTEM = `You write entries for a learner's dictionary inside a Polish-learning game (learner: adult native English speaker, B1 to lower C1).
For each word form you get the sentence it appears in. Return, for that sense in that sentence:
- base: the dictionary headword in Polish. Verbs: the infinitive of the aspect used; if the other aspect is common, add it after " / " with the imperfective first (e.g. "otwierać / otworzyć"). Reflexive verbs keep "się" ("bać się"). Nouns: nominative singular (plurale tantum: nominative plural). Adjectives and participles used as adjectives: masculine nominative singular. Pronouns: the nominative ("mnie" → "ja"). Uninflected words: the word itself.
- english: a short English gloss of the base form in this sense (at most 6 words; verbs start with "to").
- form: what this exact form is, in plain English for a learner, at most 10 words, e.g. "he/she/it opens (present)", "genitive plural", "you (sing.), imperative", "past, masculine: he went". Empty string when the form is the base itself and nothing is worth saying.
- polish: false if the word is not Polish (English or other text that slipped in), else true. For non-Polish words leave base, english, form as empty strings.
Proper names: base is the name, english is who or what it is in a few words (e.g. "a man's name", "a river"). Use correct Polish diacritics. Be accurate: the learner cannot check you.`;

const SCHEMA = {
  type: "object",
  properties: {
    entries: {
      type: "array",
      items: {
        type: "object",
        properties: {
          word: { type: "string" },
          base: { type: "string" },
          english: { type: "string" },
          form: { type: "string" },
          polish: { type: "boolean" },
        },
        required: ["word", "base", "english", "form", "polish"],
        additionalProperties: false,
      },
    },
  },
  required: ["entries"],
  additionalProperties: false,
};

function params(chunk) {
  const list = chunk.map(([word, info], i) => `${i + 1}. ${word} — „${info.context}”`).join("\n");
  return {
    model: MODEL,
    max_tokens: 32000,
    output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
    system: SYSTEM,
    messages: [{ role: "user", content: `Entries for these ${chunk.length} word forms, in this order, one per form (word exactly as given):\n${list}` }],
  };
}

function load() {
  if (!existsSync(OUT)) return { entries: {}, notPolish: [] };
  const file = JSON.parse(readFileSync(OUT, "utf8"));
  return { entries: file.entries ?? {}, notPolish: file.notPolish ?? [] };
}

function save(dictionary) {
  const sorted = Object.fromEntries(Object.entries(dictionary.entries).sort(([a], [b]) => a.localeCompare(b, "pl")));
  const file = {
    _notes: [
      "Built by scripts/dictionary/build.mjs (npm run dictionary). Lowercase word form → b: base form, e: English, f: what this form is.",
      "Forms the content glosses come from those glosses (c: 1); the rest were written by Claude (claude-opus-5-5) from one sentence each: UNREVIEWED, may give one sense of an ambiguous form.",
      "notPolish: forms the build found are not Polish (English that slipped through); never sent again.",
    ],
    reviewed: false,
    entries: sorted,
    notPolish: [...new Set(dictionary.notPolish)].sort(),
  };
  writeFileSync(OUT, JSON.stringify(file, null, 0).replace(/("[^"]+":\{[^}]*\}),/g, "$1,\n") + "\n");
}

/** Pulls the entries out of one reply; words the model renamed or skipped are left for the next run. */
function absorb(dictionary, chunkWords, message) {
  const text = message.content.find((block) => block.type === "text")?.text;
  if (!text) return 0;
  const wanted = new Set(chunkWords);
  let added = 0;
  for (const entry of JSON.parse(text).entries) {
    const word = entry.word.toLocaleLowerCase("pl");
    if (!wanted.has(word)) continue;
    if (!entry.polish) dictionary.notPolish.push(word);
    else if (entry.base && entry.english) dictionary.entries[word] = { b: entry.base, e: entry.english, ...(entry.form ? { f: entry.form } : {}) };
    else continue;
    added += 1;
  }
  return added;
}

async function main() {
  const flag = (name) => process.argv.includes(name);
  const mode = flag("--trial") ? "trial" : flag("--dry") ? "dry" : flag("--offline") ? "offline" : "build";
  const forms = extractForms("content");
  const dictionary = load();
  // The content's own glosses win, every run (they're written for their text, and Rob reviews them). c: from content.
  for (const [word, info] of forms) {
    if (info.glossary) dictionary.entries[word] = { b: info.glossary.base || word, e: info.glossary.english, c: 1 };
  }
  const skip = new Set(dictionary.notPolish);
  const todo = [...forms].filter(([word]) => !dictionary.entries[word] && !skip.has(word));
  console.log(`${forms.size} forms; ${forms.size - todo.length} done or glossed; ${todo.length} to send.`);
  if (mode === "dry") return;
  if (mode === "offline") {
    save(dictionary);
    console.log(`Saved ${Object.keys(dictionary.entries).length} entries without the API.`);
    return;
  }

  const client = new Anthropic();
  if (mode === "trial") {
    const chunk = todo.slice(0, 60);
    const message = await client.messages.stream(params(chunk)).finalMessage();
    const trial = { entries: {}, notPolish: [] };
    absorb(trial, chunk.map(([w]) => w), message);
    for (const [word, entry] of Object.entries(trial.entries)) console.log(word.padEnd(16), "→", entry.b.padEnd(24), "|", entry.e.padEnd(28), "|", entry.f ?? "");
    console.log("not Polish:", trial.notPolish.join(", ") || "none");
    console.log("usage:", message.usage, "stop:", message.stop_reason);
    return;
  }

  let pending = existsSync(PENDING) ? JSON.parse(readFileSync(PENDING, "utf8")) : undefined;
  if (!pending) {
    if (todo.length === 0) {
      save(dictionary);
      console.log("Nothing to send; dictionary saved.");
      return;
    }
    const chunks = [];
    for (let i = 0; i < todo.length; i += PER_REQUEST) chunks.push(todo.slice(i, i + PER_REQUEST));
    const batch = await client.messages.batches.create({ requests: chunks.map((chunk, i) => ({ custom_id: `chunk-${i}`, params: params(chunk) })) });
    pending = { id: batch.id, chunks: Object.fromEntries(chunks.map((chunk, i) => [`chunk-${i}`, chunk.map(([w]) => w)])) };
    writeFileSync(PENDING, JSON.stringify(pending));
    console.log(`Batch ${batch.id}: ${chunks.length} requests sent.`);
  } else console.log(`Resuming batch ${pending.id}.`);

  let batch;
  for (;;) {
    batch = await client.messages.batches.retrieve(pending.id);
    if (batch.processing_status === "ended") break;
    console.log(`  ${new Date().toLocaleTimeString()} processing ${batch.request_counts.processing}, done ${batch.request_counts.succeeded}`);
    await new Promise((resolve) => setTimeout(resolve, 60_000));
  }
  let added = 0;
  const usage = { input_tokens: 0, output_tokens: 0 };
  for await (const result of await client.messages.batches.results(pending.id)) {
    if (result.result.type !== "succeeded") {
      console.log(`  ${result.custom_id}: ${result.result.type} (its words go in the next run)`);
      continue;
    }
    usage.input_tokens += result.result.message.usage.input_tokens;
    usage.output_tokens += result.result.message.usage.output_tokens;
    try {
      added += absorb(dictionary, pending.chunks[result.custom_id], result.result.message);
    } catch (error) {
      console.log(`  ${result.custom_id}: unreadable reply (${error.message}); its words go in the next run`);
    }
  }
  save(dictionary);
  writeFileSync(PENDING, "");
  (await import("node:fs")).unlinkSync(PENDING);
  console.log(`Added ${added} forms. Tokens: ${usage.input_tokens} in, ${usage.output_tokens} out. Re-run to send any left over.`);
}

main().catch((error) => {
  if (error instanceof Anthropic.AuthenticationError) console.error("Not signed in: run `ant auth login` (or set ANTHROPIC_API_KEY).");
  else if (error instanceof Anthropic.APIError) console.error(`API error ${error.status}: ${error.message}`);
  else console.error(error);
  process.exit(1);
});
