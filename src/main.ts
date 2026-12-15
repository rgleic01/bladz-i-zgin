import Phaser from "phaser";
import encountersData from "../content/encounters.json";
import questsData from "../content/quests.json";
import { BattleController } from "./battle/BattleController";
import type { Encounter } from "./battle/types";
import { BattleScene } from "./scenes/BattleScene";
import { BootScene } from "./scenes/BootScene";
import { ChallengeScene } from "./scenes/ChallengeScene";
import { DialogueScene } from "./scenes/DialogueScene";
import { SceneKey } from "./scenes/keys";
import { UIScene } from "./scenes/UIScene";
import { WorldScene } from "./scenes/WorldScene";
import "./style.css";

type GlossaryEntry = {
  form: string;
  base: string;
  english: string;
};

type Question = {
  prompt: string;
  answers: string[];
};

type Quest = {
  id: string;
  name: string;
  who: string;
  level: number;
  icon: string;
  title: string;
  text: string;
  glossary: GlossaryEntry[];
  questions: Question[];
};

type PlayerState = {
  version: 3;
  xp: number;
  done: Record<string, number>;
  gold: number;
  battlesWon: number;
};

const quests: Quest[] = questsData;
const encounters: Encounter[] = encountersData.map((encounter): Encounter => {
  const tier = encounter.tier;
  if (tier !== 1 && tier !== 2 && tier !== 3) {
    throw new Error(`Encounter ${encounter.id} has an invalid tier: ${tier}.`);
  }
  return { ...encounter, tier };
});
const questById = new Map(quests.map((quest) => [quest.id, quest]));
const stateKey = "szlak-slow-v3";
const legacyStateKeys = ["szlak-slow-v2", "szlak-slow-v1"];
const initialState = (): PlayerState => ({ version: 3, xp: 0, done: {}, gold: 0, battlesWon: 0 });

function validateEncounters(data: Encounter[]): void {
  if (data.length !== 6) throw new Error("Battle content must define exactly six encounters.");
  for (const encounter of data) {
    if (encounter.hp <= 0 || encounter.lines.length !== 3) {
      throw new Error(`Encounter ${encounter.id} must have positive HP and three lines.`);
    }
    for (const line of encounter.lines) {
      if (line.options.length !== 4 || !line.options.includes(line.answer) || !line.text.includes(line.keyPhrase)) {
        throw new Error(`Encounter line ${line.id} has invalid answer options or key phrase.`);
      }
    }
  }
}

validateEncounters(encounters);

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Required game interface element not found: ${selector}`);
  return element;
}

const mapScreen = requireElement<HTMLElement>("#map-screen");
const mapDetails = requireElement<HTMLElement>("#map-details");
const questScreen = requireElement<HTMLElement>("#quest-screen");
const battleScreen = requireElement<HTMLElement>("#battle-screen");
const battleUi = requireElement<HTMLElement>("#battle-ui");
const questList = requireElement<HTMLElement>("#quest-list");
const notice = requireElement<HTMLElement>("#notice");
const levelText = requireElement<HTMLElement>("#level");
const xpText = requireElement<HTMLElement>("#xp-text");
const xpBar = requireElement<HTMLElement>("#xp-bar");
const goldText = requireElement<HTMLElement>("#gold-text");

function showNotice(message: string): void {
  notice.textContent = message;
}

function validProgress(value: unknown): PlayerState | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.xp !== "number" || !Number.isFinite(record.xp) || record.xp < 0) return undefined;
  const done = typeof record.done === "object" && record.done !== null
    ? Object.fromEntries(
        Object.entries(record.done).filter(
          ([id, score]) => questById.has(id) && typeof score === "number" && Number.isFinite(score),
        ),
      ) as Record<string, number>
    : {};
  const gold = typeof record.gold === "number" && Number.isFinite(record.gold) && record.gold >= 0
    ? record.gold
    : 0;
  const battlesWon = typeof record.battlesWon === "number"
    && Number.isInteger(record.battlesWon)
    && record.battlesWon >= 0
    ? record.battlesWon
    : 0;
  return { version: 3, xp: record.xp, done, gold, battlesWon };
}

function loadProgress(): PlayerState {
  try {
    const saved = localStorage.getItem(stateKey);
    if (saved !== null) {
      const progress = validProgress(JSON.parse(saved));
      if (progress) return progress;
      throw new Error("Saved game data is invalid.");
    }

    for (const legacyStateKey of legacyStateKeys) {
      const legacy = localStorage.getItem(legacyStateKey);
      if (legacy !== null) {
        const progress = validProgress(JSON.parse(legacy));
        if (progress) {
          localStorage.setItem(stateKey, JSON.stringify(progress));
          showNotice("Poprzedni zapis został zaktualizowany.");
          return progress;
        }
        throw new Error("Previous saved game data is invalid.");
      }
    }
  } catch (error) {
    console.error("Could not load saved game progress.", error);
    showNotice("Nie udało się odczytać zapisu gry. Zaczynasz nową wędrówkę.");
  }
  return initialState();
}

let state = loadProgress();
let game: Phaser.Game | undefined;
let battleScene: BattleScene | undefined;

function saveProgress(): void {
  try {
    localStorage.setItem(stateKey, JSON.stringify(state));
  } catch (error) {
    console.error("Could not save game progress.", error);
    showNotice("Nie udało się zapisać postępu w tej przeglądarce.");
  }
}

function level(): number {
  return 1 + Math.floor(state.xp / 100);
}

function refreshHud(): void {
  const currentLevel = level();
  const currentXp = state.xp % 100;
  levelText.textContent = `Poziom ${currentLevel}`;
  xpText.textContent = `${currentXp} / 100 XP`;
  xpBar.style.width = `${currentXp}%`;
  goldText.textContent = `${state.gold} zł`;
}

function shuffle<T>(values: readonly T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function renderQuestList(): void {
  const battleUnlocked = state.done.kukuczka !== undefined;
  questList.innerHTML = quests
    .map((quest, index) => {
      const unlocked = level() >= quest.level;
      const score = state.done[quest.id];
      const status = !unlocked
        ? `Od poziomu ${quest.level}`
        : score !== undefined
          ? `Ukończono · ${score}/4`
          : `Poziom ${quest.level} · Nowe zadanie`;
      return `<button class="quest-card" data-quest="${escapeHtml(quest.id)}" ${unlocked ? "" : "disabled"}>
        <span class="quest-number" aria-hidden="true">${index + 1}</span>
        <span><strong>${escapeHtml(quest.name)}</strong><small>${escapeHtml(quest.who)} · ${escapeHtml(status)}</small></span>
      </button>`;
    })
    .join("") + `<button class="quest-card battle-entry" data-battle ${battleUnlocked ? "" : "disabled"}>
      <span class="quest-number" aria-hidden="true">!</span>
      <span><strong>Listening battle</strong><small>${battleUnlocked ? "Choose a creature and listen closely" : "Unlock after the first quest"}</small></span>
    </button>`;

  questList.querySelectorAll<HTMLButtonElement>("[data-quest]").forEach((button) => {
    button.addEventListener("click", () => openQuest(button.dataset.quest));
  });
  questList.querySelector<HTMLButtonElement>("[data-battle]")?.addEventListener("click", openBattle);
}

function refreshMap(): void {
  renderQuestList();
  if (worldMapScene) worldMapScene.updateProgress();
}

function showMap(): void {
  questScreen.hidden = true;
  battleScreen.hidden = true;
  mapDetails.classList.remove("battle-active");
  mapScreen.hidden = false;
  if (game?.scene.isActive(SceneKey.Battle)) game.scene.start(SceneKey.WorldMap);
  refreshMap();
  requestAnimationFrame(() => {
    game?.scale.refresh();
    refreshMap();
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openQuest(id: string | undefined): void {
  if (!id) return;
  const quest = questById.get(id);
  if (!quest) {
    throw new Error(`Unknown quest id: ${id}`);
  }
  if (level() < quest.level) {
    showNotice(`To zadanie wymaga poziomu ${quest.level}.`);
    return;
  }
  mapScreen.hidden = true;
  questScreen.hidden = false;
  renderReading(quest);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openBattle(): void {
  const encounter = encounters[state.battlesWon % encounters.length];
  if (!encounter) throw new Error("No battle encounter is available.");
  if (!game || !battleScene) throw new Error("The battle scene is not ready.");

  mapDetails.classList.add("battle-active");
  battleScreen.hidden = false;
  questScreen.hidden = true;
  game.scene.start(SceneKey.Battle, { creatureName: encounter.name, hp: encounter.hp });
  new BattleController({
    root: battleUi,
    encounter,
    onHealthChange: (hp) => battleScene?.setCreatureHp(hp),
    onWin: (xp, gold) => {
      state.xp += xp;
      state.gold += gold;
      state.battlesWon += 1;
      saveProgress();
      refreshHud();
      showNotice(`Pokonano ${encounter.name}: +${xp} XP, +${gold} zł.`);
      showMap();
    },
    onLoss: () => {
      showNotice("Mgła połyka ścieżkę. Coś za tobą wciąż zna twoje imię.");
      showMap();
    },
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderReading(quest: Quest, returnToQuestion?: () => void): void {
  questScreen.innerHTML = `<article class="panel">
    <div class="meta"><span>${escapeHtml(quest.name)} · ${escapeHtml(quest.who)}</span><span>Poziom B1–B2</span></div>
    <h1>${escapeHtml(quest.title)}</h1>
    <p class="sub">Przeczytaj tekst. Kliknij podkreślone słowa, aby zobaczyć ich znaczenie, a potem odpowiedz na cztery pytania.</p>
    <p class="reading-text" id="reading-text"></p>
    <div class="gloss-box" id="gloss-box" aria-live="polite">Kliknij podkreślone słowo, żeby zobaczyć tłumaczenie.</div>
    <div class="button-row">
      <button class="button" id="start-quiz">${returnToQuestion ? "Wróć do pytania" : "Do pytań"}</button>
      <button class="button secondary" id="back-to-map">Mapa</button>
    </div>
  </article>`;

  const readingText = questScreen.querySelector<HTMLElement>("#reading-text");
  const glossaryBox = questScreen.querySelector<HTMLElement>("#gloss-box");
  const startQuiz = questScreen.querySelector<HTMLButtonElement>("#start-quiz");
  const backToMap = questScreen.querySelector<HTMLButtonElement>("#back-to-map");
  if (!readingText || !glossaryBox || !startQuiz || !backToMap) {
    throw new Error("The reading screen could not be initialized.");
  }

  const entries = [...quest.glossary].sort((a, b) => b.form.length - a.form.length);
  const glossaryByForm = new Map(entries.map((entry) => [entry.form.toLocaleLowerCase("pl"), entry]));
  const pattern = new RegExp(
    `(?<![\\p{L}])(${entries.map((entry) => escapeRegExp(entry.form)).join("|")})(?![\\p{L}])`,
    "giu",
  );
  let cursor = 0;
  for (const match of quest.text.matchAll(pattern)) {
    const start = match.index;
    const matchedForm = match[1];
    if (start === undefined || !matchedForm) continue;

    readingText.append(document.createTextNode(quest.text.slice(cursor, start)));
    const button = document.createElement("button");
    button.type = "button";
    button.className = "glossary-word";
    button.textContent = matchedForm;
    button.addEventListener("click", () => {
      const entry = glossaryByForm.get(matchedForm.toLocaleLowerCase("pl"));
      if (!entry) throw new Error(`Missing glossary entry for: ${matchedForm}`);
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
  readingText.append(document.createTextNode(quest.text.slice(cursor)));

  startQuiz.addEventListener("click", () => {
    if (returnToQuestion) returnToQuestion();
    else renderQuestion(quest, 0, 0);
  });
  backToMap.addEventListener("click", showMap);
}

function renderQuestion(quest: Quest, questionIndex: number, score: number): void {
  const question = quest.questions[questionIndex];
  if (!question) {
    finishQuest(quest, score);
    return;
  }

  const shuffledAnswers = shuffle(question.answers);
  questScreen.innerHTML = `<article class="panel">
    <div class="meta"><span>${escapeHtml(quest.title)}</span><span>Pytanie ${questionIndex + 1} / ${quest.questions.length}</span></div>
    <p class="question">${escapeHtml(question.prompt)}</p>
    <div class="answers">${shuffledAnswers.map((answer) => `<button class="answer">${escapeHtml(answer)}</button>`).join("")}</div>
    <div class="button-row"><button class="button secondary" id="return-to-reading">Wróć do tekstu</button></div>
  </article>`;

  const returnButton = questScreen.querySelector<HTMLButtonElement>("#return-to-reading");
  if (!returnButton) throw new Error("The quiz navigation could not be initialized.");
  returnButton.addEventListener("click", () => {
    renderReading(quest, () => renderQuestion(quest, questionIndex, score));
  });

  questScreen.querySelectorAll<HTMLButtonElement>(".answer").forEach((button) => {
    button.addEventListener("click", () => {
      const correct = button.textContent === question.answers[0];
      const firstAttempt = state.done[quest.id] === undefined;
      questScreen.querySelectorAll<HTMLButtonElement>(".answer").forEach((answerButton) => {
        answerButton.disabled = true;
        if (answerButton.textContent === question.answers[0]) answerButton.classList.add("correct");
      });

      if (correct) {
        button.classList.add("correct");
        state.xp += firstAttempt ? 15 : 3;
        showNotice(firstAttempt ? "+15 XP" : "+3 XP");
      } else {
        button.classList.add("incorrect");
        showNotice("To nie ta odpowiedź. Spróbuj w kolejnym pytaniu.");
      }
      saveProgress();
      refreshHud();
      window.setTimeout(
        () => renderQuestion(quest, questionIndex + 1, score + (correct ? 1 : 0)),
        900,
      );
    });
  });
}

function finishQuest(quest: Quest, score: number): void {
  const firstCompletion = state.done[quest.id] === undefined;
  state.xp += firstCompletion ? 20 : 5;
  state.done[quest.id] = Math.max(state.done[quest.id] ?? 0, score);
  saveProgress();
  refreshHud();
  questScreen.innerHTML = `<article class="panel">
    <div class="meta"><span>${escapeHtml(quest.name)}</span><span>Zadanie ukończone</span></div>
    <h1>${score === quest.questions.length ? "Bezbłędnie!" : "Dobra wędrówka"}</h1>
    <p class="score">${score} / ${quest.questions.length}</p>
    <p>${escapeHtml(quest.who)} dziękuje ci za pomoc. Zdobywasz ${firstCompletion ? 20 : 5} XP.</p>
    <div class="button-row"><button class="button" id="return-to-map">Wróć na mapę</button></div>
  </article>`;
  const returnButton = questScreen.querySelector<HTMLButtonElement>("#return-to-map");
  if (!returnButton) throw new Error("The completion screen could not be initialized.");
  returnButton.addEventListener("click", showMap);
}

const mapPositions = [
  { x: 120, y: 345 },
  { x: 305, y: 205 },
  { x: 485, y: 350 },
  { x: 665, y: 200 },
  { x: 845, y: 340 },
];

class WorldMapScene extends Phaser.Scene {
  private readonly selectQuest: (id: string) => void;
  private readonly selectBattle: () => void;
  private nodeObjects: Phaser.GameObjects.GameObject[] = [];

  constructor(selectQuest: (id: string) => void, selectBattle: () => void) {
    super(SceneKey.WorldMap);
    this.selectQuest = selectQuest;
    this.selectBattle = selectBattle;
  }

  create(): void {
    this.drawTerrain();
    this.updateProgress();
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (state.done.kukuczka === undefined) return;
      if (Phaser.Math.Distance.Between(pointer.x, pointer.y, 485, 465) <= 32) this.selectBattle();
    });
  }

  updateProgress(): void {
    this.nodeObjects.forEach((object) => object.destroy());
    this.nodeObjects = [];
    quests.forEach((quest, index) => {
      const position = mapPositions[index] ?? { x: 480, y: 270 };
      const unlocked = level() >= quest.level;
      const completed = state.done[quest.id] !== undefined;
      const marker = this.add.circle(
        position.x,
        position.y,
        31,
        unlocked ? (completed ? 0x1f9a62 : 0xe4372c) : 0x53646a,
        1,
      );
      marker.setStrokeStyle(3, unlocked ? 0xf0d4ad : 0x829398, 1);
      const label = this.add.text(position.x, position.y - 58, quest.name, {
        color: "#eaf3f3",
        fontFamily: "Nunito, sans-serif",
        fontSize: "16px",
        fontStyle: "bold",
        align: "center",
        stroke: "#10252b",
        strokeThickness: 4,
        wordWrap: { width: 170 },
      }).setOrigin(0.5);
      const number = this.add.text(position.x, position.y, `${index + 1}`, {
        color: "#ffffff",
        fontFamily: "Nunito, sans-serif",
        fontSize: "21px",
        fontStyle: "bold",
      }).setOrigin(0.5);
      this.nodeObjects.push(marker, label, number);
      if (unlocked) {
        marker.setInteractive(new Phaser.Geom.Circle(0, 0, 33), Phaser.Geom.Circle.Contains);
        marker.on("pointerover", () => marker.setScale(1.12));
        marker.on("pointerout", () => marker.setScale(1));
        marker.on("pointerdown", () => this.selectQuest(quest.id));
      } else {
        const lock = this.add.text(position.x, position.y + 44, `Poziom ${quest.level}`, {
          color: "#bdcbd0",
          fontFamily: "Nunito, sans-serif",
          fontSize: "12px",
          fontStyle: "bold",
          stroke: "#10252b",
          strokeThickness: 3,
        }).setOrigin(0.5);
        this.nodeObjects.push(lock);
      }
    });

    const battleUnlocked = state.done.kukuczka !== undefined;
    const battlePosition = { x: 485, y: 465 };
    const battleMarker = this.add.circle(
      battlePosition.x,
      battlePosition.y,
      27,
      battleUnlocked ? 0x8c4a3e : 0x53646a,
      1,
    );
    battleMarker.setStrokeStyle(3, battleUnlocked ? 0xe8a417 : 0x829398, 1);
    const battleLabel = this.add.text(battlePosition.x, battlePosition.y - 48, "Nasłuch", {
      color: "#eaf3f3",
      fontFamily: "Nunito, sans-serif",
      fontSize: "16px",
      fontStyle: "bold",
      align: "center",
      stroke: "#10252b",
      strokeThickness: 4,
    }).setOrigin(0.5);
    const battleIcon = this.add.text(battlePosition.x, battlePosition.y, "!", {
      color: "#ffffff",
      fontFamily: "Nunito, sans-serif",
      fontSize: "24px",
      fontStyle: "bold",
    }).setOrigin(0.5);
    this.nodeObjects.push(battleMarker, battleLabel, battleIcon);
    if (battleUnlocked) {
      battleMarker.setInteractive(new Phaser.Geom.Circle(0, 0, 29), Phaser.Geom.Circle.Contains);
      battleMarker.on("pointerover", () => battleMarker.setScale(1.12));
      battleMarker.on("pointerout", () => battleMarker.setScale(1));
    } else {
      const lock = this.add.text(battlePosition.x, battlePosition.y + 38, "Po pierwszym zadaniu", {
        color: "#bdcbd0",
        fontFamily: "Nunito, sans-serif",
        fontSize: "12px",
        fontStyle: "bold",
        stroke: "#10252b",
        strokeThickness: 3,
      }).setOrigin(0.5);
      this.nodeObjects.push(lock);
    }
  }

  private drawTerrain(): void {
    const graphics = this.add.graphics();
    graphics.fillGradientStyle(0x10252b, 0x10252b, 0x1a3b43, 0x1a3b43);
    graphics.fillRect(0, 0, 960, 540);

    graphics.fillStyle(0x24464c, 0.9);
    graphics.fillPoints(
      [
        new Phaser.Geom.Point(0, 155),
        new Phaser.Geom.Point(190, 100),
        new Phaser.Geom.Point(325, 210),
        new Phaser.Geom.Point(520, 125),
        new Phaser.Geom.Point(705, 205),
        new Phaser.Geom.Point(880, 105),
        new Phaser.Geom.Point(960, 145),
        new Phaser.Geom.Point(960, 540),
        new Phaser.Geom.Point(0, 540),
      ],
      true,
    );
    graphics.fillStyle(0x1a343a, 0.9);
    graphics.fillPoints(
      [
        new Phaser.Geom.Point(0, 425),
        new Phaser.Geom.Point(200, 320),
        new Phaser.Geom.Point(385, 440),
        new Phaser.Geom.Point(585, 330),
        new Phaser.Geom.Point(790, 440),
        new Phaser.Geom.Point(960, 345),
        new Phaser.Geom.Point(960, 540),
        new Phaser.Geom.Point(0, 540),
      ],
      true,
    );

    graphics.lineStyle(18, 0x385454, 0.8);
    graphics.beginPath();
    graphics.moveTo(120, 345);
    graphics.lineTo(305, 205);
    graphics.lineTo(485, 350);
    graphics.lineTo(665, 200);
    graphics.lineTo(845, 340);
    graphics.strokePath();
    graphics.lineStyle(14, 0x385454, 0.8);
    graphics.beginPath();
    graphics.moveTo(485, 350);
    graphics.lineTo(485, 465);
    graphics.strokePath();
    graphics.lineStyle(3, 0xc3a97a, 0.85);
    graphics.beginPath();
    graphics.moveTo(485, 350);
    graphics.lineTo(485, 465);
    graphics.strokePath();
    graphics.lineStyle(3, 0xc3a97a, 0.85);
    graphics.beginPath();
    graphics.moveTo(120, 345);
    graphics.lineTo(305, 205);
    graphics.lineTo(485, 350);
    graphics.lineTo(665, 200);
    graphics.lineTo(845, 340);
    graphics.strokePath();

    for (let index = 0; index < 38; index += 1) {
      const x = (index * 197 + 43) % 950;
      const y = (index * 113 + 31) % 500;
      graphics.fillStyle(index % 3 === 0 ? 0xe8a417 : 0x9bb9c3, 0.2 + (index % 4) * 0.08);
      graphics.fillCircle(x, y, index % 5 === 0 ? 2 : 1);
    }
  }
}

refreshHud();
renderQuestList();
let worldMapScene: WorldMapScene | undefined;
const worldParam = new URLSearchParams(window.location.search).get("world");
const battleSceneInstance = new BattleScene();
battleScene = battleSceneInstance;
const gameInstance = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "world-map",
  width: 960,
  height: 540,
  backgroundColor: "#10252b",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: { default: "arcade", arcade: { debug: false } },
  // Order = draw order: overlays last. Boot picks the first real scene.
  // ?world (or ?world=<map-key>) boots straight into the Tiled map test scene.
  scene: [
    new BootScene(
      worldParam === null
        ? { scene: SceneKey.WorldMap }
        : { scene: SceneKey.World, mapKey: worldParam || undefined },
    ),
    new WorldMapScene(openQuest, openBattle),
    WorldScene,
    battleSceneInstance,
    UIScene,
    DialogueScene,
    ChallengeScene,
  ],
});
// Dev-only handle for debugging in the browser console and automated checks.
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = gameInstance;
game = gameInstance;

gameInstance.events.once("ready", () => {
  const scene = gameInstance.scene.getScene(SceneKey.WorldMap);
  if (scene instanceof WorldMapScene) worldMapScene = scene;
});
