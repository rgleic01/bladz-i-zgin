import { recordAnswer } from "../../progression/answerLog";
import { isQuestDone } from "../../state/selectors";
import { escapeHtml, escapeRegExp, shuffle } from "../../ui/html";
import { glossaryLemma, glossaryLemmas, questionLemmas, untestedOutcome } from "../../words/mapping";
import { recordResult, recordSeen } from "../../words/record";
import { questById, type Quest } from "../content";
import type { TaskContext, TaskFactory } from "../types";

const XP_FIRST_TRY_ANSWER = 15;
const XP_REPEAT_ANSWER = 3;
const XP_FIRST_COMPLETION = 20;
const XP_REPEAT_COMPLETION = 5;

/**
 * Reading quest: a text with a clickable glossary, then multiple-choice questions.
 * Content id = quest id in content/quests.json.
 *
 * Word mastery (src/words/): every glossary word is "seen" when the text is shown;
 * each answer updates the glossary words that question tests (questionLemmas);
 * at the end, the score decides for the words no question tested (untestedOutcome).
 */
export const readingTask: TaskFactory = (questId, context) => {
  const quest = questById.get(questId);
  if (!quest) throw new Error(`Unknown reading quest: ${questId}`);
  const firstAttempt = !isQuestDone(context.store.state, quest.id);
  /** Glossary words the player clicked: not counted as known on a good score. */
  const lookedUp = new Set<string>();
  recordSeen(context.store, glossaryLemmas(quest.glossary));
  renderReading(quest, context);
  return {};

  function renderReading(current: Quest, ctx: TaskContext, returnToQuestion?: () => void): void {
    const { root } = ctx;
    root.innerHTML = `<article class="panel">
      <div class="meta"><span>${escapeHtml(current.name)} · ${escapeHtml(current.who)}</span><span>Poziom B1–B2</span></div>
      <h1>${escapeHtml(current.title)}</h1>
      <p class="sub">Przeczytaj tekst. Kliknij podkreślone słowa, aby zobaczyć ich znaczenie, a potem odpowiedz na cztery pytania.</p>
      <p class="reading-text" id="reading-text"></p>
      <div class="gloss-box" id="gloss-box" aria-live="polite">Kliknij podkreślone słowo, żeby zobaczyć tłumaczenie.</div>
      <div class="button-row">
        <button class="button" id="start-quiz">${returnToQuestion ? "Wróć do pytania" : "Do pytań"}</button>
        <button class="button secondary" id="leave">Mapa</button>
      </div>
    </article>`;

    const readingText = root.querySelector<HTMLElement>("#reading-text");
    const glossaryBox = root.querySelector<HTMLElement>("#gloss-box");
    const startQuiz = root.querySelector<HTMLButtonElement>("#start-quiz");
    const leave = root.querySelector<HTMLButtonElement>("#leave");
    if (!readingText || !glossaryBox || !startQuiz || !leave) {
      throw new Error("The reading screen could not be initialized.");
    }

    const entries = [...current.glossary].sort((a, b) => b.form.length - a.form.length);
    const glossaryByForm = new Map(entries.map((entry) => [entry.form.toLocaleLowerCase("pl"), entry]));
    const pattern = new RegExp(
      `(?<![\\p{L}])(${entries.map((entry) => escapeRegExp(entry.form)).join("|")})(?![\\p{L}])`,
      "giu",
    );
    let cursor = 0;
    for (const match of current.text.matchAll(pattern)) {
      const start = match.index;
      const matchedForm = match[1];
      if (start === undefined || !matchedForm) continue;

      readingText.append(document.createTextNode(current.text.slice(cursor, start)));
      const button = document.createElement("button");
      button.type = "button";
      button.className = "glossary-word";
      button.textContent = matchedForm;
      button.addEventListener("click", () => {
        const entry = glossaryByForm.get(matchedForm.toLocaleLowerCase("pl"));
        if (!entry) throw new Error(`Missing glossary entry for: ${matchedForm}`);
        lookedUp.add(glossaryLemma(entry));
        button.classList.add("seen");
        glossaryBox.replaceChildren();
        const term = document.createElement("strong");
        term.textContent = entry.form;
        glossaryBox.append(term);
        if (entry.base) glossaryBox.append(document.createTextNode(` (${entry.base})`));
        glossaryBox.append(document.createTextNode(`: ${entry.english}`));
      });
      readingText.append(button);
      cursor = start + matchedForm.length;
    }
    readingText.append(document.createTextNode(current.text.slice(cursor)));

    startQuiz.addEventListener("click", () => {
      if (returnToQuestion) returnToQuestion();
      else renderQuestion(current, ctx, 0, 0);
    });
    leave.addEventListener("click", () => ctx.finish({ passed: false }));
  }

  function renderQuestion(current: Quest, ctx: TaskContext, questionIndex: number, score: number): void {
    const { root } = ctx;
    const question = current.questions[questionIndex];
    if (!question) {
      finishQuest(current, ctx, score);
      return;
    }

    const correctAnswer = question.answers[0];
    const shuffledAnswers = shuffle(question.answers);
    root.innerHTML = `<article class="panel">
      <div class="meta"><span>${escapeHtml(current.title)}</span><span>Pytanie ${questionIndex + 1} / ${current.questions.length}</span></div>
      <p class="question">${escapeHtml(question.prompt)}</p>
      <div class="answers">${shuffledAnswers.map((answer) => `<button class="answer">${escapeHtml(answer)}</button>`).join("")}</div>
      <div class="button-row"><button class="button secondary" id="return-to-reading">Wróć do tekstu</button></div>
    </article>`;

    root.querySelector<HTMLButtonElement>("#return-to-reading")?.addEventListener("click", () => {
      renderReading(current, ctx, () => renderQuestion(current, ctx, questionIndex, score));
    });

    root.querySelectorAll<HTMLButtonElement>(".answer").forEach((button) => {
      button.addEventListener("click", () => {
        const correct = button.textContent === correctAnswer;
        root.querySelectorAll<HTMLButtonElement>(".answer").forEach((answerButton) => {
          answerButton.disabled = true;
          if (answerButton.textContent === correctAnswer) answerButton.classList.add("correct");
        });

        recordResult(ctx.store, questionLemmas(current.glossary, question), correct);
        recordAnswer(ctx.store, "read", correct);
        if (correct) {
          button.classList.add("correct");
          ctx.grant({ xp: firstAttempt ? XP_FIRST_TRY_ANSWER : XP_REPEAT_ANSWER });
        } else {
          button.classList.add("incorrect");
          ctx.notify("To nie ta odpowiedź. Spróbuj w kolejnym pytaniu.");
        }
        window.setTimeout(() => renderQuestion(current, ctx, questionIndex + 1, score + (correct ? 1 : 0)), 900);
      });
    });
  }

  function finishQuest(current: Quest, ctx: TaskContext, score: number): void {
    const xp = firstAttempt ? XP_FIRST_COMPLETION : XP_REPEAT_COMPLETION;
    const words = untestedOutcome({ glossary: current.glossary, questions: current.questions, score, lookedUp });
    recordResult(ctx.store, words.correct, true);
    recordResult(ctx.store, words.missed, false);
    ctx.store.update((state) => {
      state.quests[current.id] = {
        status: "done",
        bestScore: Math.max(state.quests[current.id]?.bestScore ?? 0, score),
      };
    });
    ctx.grant({ xp });
    ctx.root.innerHTML = `<article class="panel">
      <div class="meta"><span>${escapeHtml(current.name)}</span><span>Zadanie ukończone</span></div>
      <h1>${score === current.questions.length ? "Bezbłędnie!" : "Dobra wędrówka"}</h1>
      <p class="score">${score} / ${current.questions.length}</p>
      <p>${escapeHtml(current.who)} dziękuje ci za pomoc. Zdobywasz ${xp} XP.</p>
      <div class="button-row"><button class="button" id="return">Wróć na mapę</button></div>
    </article>`;
    ctx.root.querySelector<HTMLButtonElement>("#return")?.addEventListener("click", () => ctx.finish({ passed: true }));
  }
};
