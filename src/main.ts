import { SchoolScene } from "./scenes/SchoolScene";
import { TrialScene, type TrialData } from "./scenes/TrialScene";
import { HaggleScene } from "./scenes/HaggleScene";
import { RelicRevealScene } from "./scenes/RelicRevealScene";
import { WordQuizScene } from "./scenes/WordQuizScene";
import { schoolContent } from "./side/school";
import type { ListeningFormat } from "./side/listening";
import { HelpScene } from "./scenes/HelpScene";
import { QuestLogScene } from "./scenes/QuestLogScene";
import { QuestPanelScene } from "./scenes/QuestPanelScene";
import { formatMoney } from "./ui/money";
import Phaser from "phaser";
import { encounters, questById, quests } from "./challenge/content";
import { BattleScene } from "./scenes/BattleScene";
import { BootScene, type BootTarget } from "./scenes/BootScene";
import { ChallengeScene } from "./scenes/ChallengeScene";
import { DialogueScene } from "./scenes/DialogueScene";
import { InventoryScene } from "./scenes/InventoryScene";
import { LetterScene } from "./scenes/LetterScene";
import { InscriptionScene } from "./scenes/InscriptionScene";
import { inscriptionById } from "./codex/inscription";
import { BookScene } from "./scenes/BookScene";
import { WelesBargainScene } from "./scenes/WelesBargainScene";
import { deathContent } from "./death/content";
import { welesPrice, welesTakes } from "./death/bargain";
import { PerkScene } from "./scenes/PerkScene";
import { StatsScene } from "./scenes/StatsScene";
import { SceneKey } from "./scenes/keys";
import { ShopScene } from "./scenes/ShopScene";
import { BankScene } from "./scenes/BankScene";
import { UIScene } from "./scenes/UIScene";
import { WorldScene } from "./scenes/WorldScene";
import { TitleScene } from "./scenes/TitleScene";
import { isQuestDone, level as levelOf, questBestScore, xpIntoLevel, xpLevelSpan } from "./state/selectors";
import { gameStore } from "./state/store";
import { applyTrust, joinParty, partyMembers } from "./party/campfire";
import { applyStartParams } from "./dev/startParams";
import { battleContent } from "./battle/content";
import { companionSetup } from "./battle/session";
import { effectiveStats } from "./progression/stats";
import { ensureRunSeed } from "./side/run";
import { installSoundControls } from "./audio/soundControls";
import { installFullscreen } from "./ui/fullscreen";
import { playSfx } from "./audio/sfx";
import { installWordPopup } from "./ui/wordPopup";
import { installPlaytestNotes } from "./playtest/notesPanel";
import { startPlayClock } from "./state/playClock";
import { escapeHtml } from "./ui/html";
import "./style.css";

/*
 * Page shell: DOM header/HUD, the legacy quest list and quest-node map (WorldMapScene),
 * and the Phaser game. Language tasks run in ChallengeScene (src/challenge/).
 */

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Required game interface element not found: ${selector}`);
  return element;
}

const questList = requireElement<HTMLElement>("#quest-list");
const notice = requireElement<HTMLElement>("#notice");
const levelText = requireElement<HTMLElement>("#level");
const xpText = requireElement<HTMLElement>("#xp-text");
const xpBar = requireElement<HTMLElement>("#xp-bar");
const goldText = requireElement<HTMLElement>("#gold-text");
const partyHp = requireElement<HTMLElement>("#party-hp");

function showNotice(message: string): void {
  notice.textContent = message;
}

function showLoadNotice(): void {
  const outcome = gameStore.loadOutcome;
  if (outcome.kind === "migrated") showNotice("Poprzedni zapis został zaktualizowany.");
  if (outcome.kind === "reset") showNotice("Nie udało się odczytać zapisu gry. Zaczynasz nową wędrówkę.");
}

let game: Phaser.Game | undefined;

function level(): number {
  return levelOf(gameStore.state);
}

function refreshHud(): void {
  const state = gameStore.state;
  const currentXp = xpIntoLevel(state);
  const span = xpLevelSpan(state);
  levelText.textContent = `Poziom ${level()}`;
  xpText.textContent = span === undefined ? `${state.player.xp} XP` : `${currentXp} / ${span} XP`;
  xpBar.style.width = span === undefined ? "100%" : `${(currentXp / span) * 100}%`;
  goldText.textContent = formatMoney(state.player.gold);
  renderPartyHp();
}

/** HP of the hero and the companions with him (Rob, 2026-12-18). Companions are always full between battles. */
function renderPartyHp(): void {
  const state = gameStore.state;
  const members = [
    { name: battleContent.player.name, hp: state.player.hp, maxHp: effectiveStats(state).maxHp },
    ...partyMembers(state).map((id) => companionSetup(id, state)),
  ];
  partyHp.innerHTML = members
    .map(({ name, hp, maxHp }) => {
      const share = Math.max(0, Math.min(1, hp / maxHp));
      const tone = share <= 0.3 ? " low" : "";
      return `<span class="hp-member${tone}" title="${escapeHtml(name)}: ${hp} / ${maxHp}"><b>${escapeHtml(name)}</b><span class="hp-track"><span style="width:${share * 100}%"></span></span><span class="hp-num">${hp}/${maxHp}</span></span>`;
    })
    .join("");
}

function renderQuestList(): void {
  const battleUnlocked = isQuestDone(gameStore.state, "kukuczka");
  questList.innerHTML = quests
    .map((quest, index) => {
      const unlocked = level() >= quest.level;
      const score = questBestScore(gameStore.state, quest.id);
      const status = !unlocked
        ? `Od poziomu ${quest.level}`
        : score !== undefined
          ? `Ukończono · ${score}/${quest.questions.length}`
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

function openChallenge(challengeId: string): void {
  if (!game) throw new Error("The game is not ready.");
  if (game.scene.isActive(SceneKey.Challenge)) return;
  game.scene.start(SceneKey.Challenge, { challengeId, returnTo: SceneKey.WorldMap });
}

function openQuest(id: string | undefined): void {
  if (!id) return;
  const quest = questById.get(id);
  if (!quest) throw new Error(`Unknown quest id: ${id}`);
  if (level() < quest.level) {
    showNotice(`To zadanie wymaga poziomu ${quest.level}.`);
    return;
  }
  openChallenge(`reading:${quest.id}`);
}

function openBattle(): void {
  const encounter = encounters[gameStore.state.counters.battlesWon % encounters.length];
  if (!encounter) throw new Error("No listening encounter is available.");
  openChallenge(`listening:${encounter.id}`);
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
      if (!isQuestDone(gameStore.state, "kukuczka")) return;
      if (Phaser.Math.Distance.Between(pointer.x, pointer.y, 485, 465) <= 32) this.selectBattle();
    });
  }

  updateProgress(): void {
    this.nodeObjects.forEach((object) => object.destroy());
    this.nodeObjects = [];
    quests.forEach((quest, index) => {
      const position = mapPositions[index] ?? { x: 480, y: 270 };
      const unlocked = level() >= quest.level;
      const completed = isQuestDone(gameStore.state, quest.id);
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

    const battleUnlocked = isQuestDone(gameStore.state, "kukuczka");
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

gameStore.subscribe(refreshHud);
// A short jingle whenever the level goes up, wherever the XP came from (quests, battles, trials).
let shownLevel = level();
gameStore.subscribe(() => {
  if (level() > shownLevel) playSfx("levelUp");
  shownLevel = level();
});
showLoadNotice();
refreshHud();
renderQuestList();
let worldMapScene: WorldMapScene | undefined;
// Each new game (and an old save from before seeds) gets the seed that draws this run's side content.
ensureRunSeed(gameStore);
installSoundControls(gameStore);
installWordPopup(gameStore);
installPlaytestNotes(() => game, gameStore);
// Active play time: spaced repetition runs on it as well as on the calendar (src/state/playClock.ts).
startPlayClock(gameStore);
const params = new URLSearchParams(window.location.search);
const worldParam = params.get("world");
const battleParam = params.get("battle");
// The game starts in the world. The prototype's quest map is a dev route: ?map.
const legacyMap = params.has("map");
const bootTarget: BootTarget = battleParam
  ? { scene: SceneKey.Battle, enemyId: battleParam, party: params.get("party")?.split(",").filter(Boolean) }
  : legacyMap
    ? { scene: SceneKey.WorldMap }
    : window.location.search === ""
      ? { scene: SceneKey.Title }
      : { scene: SceneKey.World, mapKey: worldParam || undefined };
// In the world the page is just the game: no prototype intro or quest cards.
if (!legacyMap) document.body.classList.add("world-mode");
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
  // Dev routes: ?world=<map-key> (start on that map), ?map (the prototype quest map), ?battle=<enemyId>[&party=jan] (battle test, optionally with companions),
  // ?shop[=<shopId>], ?inventory, ?bank, ?letter, ?book, ?weles and ?perks (open those panels over the start scene),
  // ?inscription=<id> (an inscription panel; the result only logs).
  scene: [
    new BootScene(bootTarget),
    TitleScene,
    new WorldMapScene(openQuest, openBattle),
    WorldScene,
    UIScene,
    // Above the world HUD: a battle covers the whole screen.
    BattleScene,
    DialogueScene,
    ChallengeScene,
    ShopScene,
    InventoryScene,
    QuestPanelScene,
    QuestLogScene,
    HelpScene,
    TrialScene,
    HaggleScene,
    RelicRevealScene,
    WordQuizScene,
    SchoolScene,
    BankScene,
    LetterScene,
    InscriptionScene,
    BookScene,
    WelesBargainScene,
    PerkScene,
    StatsScene,
  ],
});
installFullscreen(() => gameInstance.scale.refresh());
// Dev-only handle for debugging in the browser console and automated checks.
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = gameInstance;
// Dev-only word mastery: `window.words` in the console; `?words` shows a live table.
if (import.meta.env.DEV) {
  void import("./words/devPanel").then(({ mountWordsPanel, wordsDebug }) => {
    (window as unknown as { words: ReturnType<typeof wordsDebug> }).words = wordsDebug(gameStore);
    if (params.has("words")) mountWordsPanel(gameStore);
  });
}
game = gameInstance;

// Playtest start routes: ?start=area3, ?level=<n>, ?gold=<n> (src/dev/startParams.ts). They change the save.
if (["start", "level", "gold"].some((key) => params.has(key))) {
  gameStore.update((state) => {
    applyStartParams(state, params);
  });
}

// Test route until Jan joins in Area 2: ?join=jan puts a companion in the saved party; &trust=<n> sets
// their trust (and its unlocks, e.g. trust=2 → the combo). Kept in the save, like a real join.
const joinParam = params.get("join");
if (joinParam) {
  gameStore.update((state) => {
    for (const id of joinParam.split(",").filter(Boolean)) {
      joinParty(state, id);
      const trust = Number(params.get("trust"));
      if (params.has("trust") && Number.isInteger(trust) && trust >= 0 && state.party.members.includes(id)) {
        state.party.trust[id] = trust;
        applyTrust(state, id);
      }
    }
  });
}

gameInstance.events.on("ui:notice", showNotice);
gameInstance.events.on("challenge:closed", refreshMap);

// Dev route: ?challenge=<type>:<contentId> opens one challenge over the start scene, e.g. ?challenge=gate:a1-gate.
const challengeParam = params.get("challenge");
if (import.meta.env.DEV && challengeParam) {
  gameInstance.events.once("ready", () =>
    gameInstance.scene.getScene(SceneKey.WorldMap).events.once(Phaser.Scenes.Events.CREATE, () => openChallenge(challengeParam)));
}

gameInstance.events.once("ready", () => {
  const scene = gameInstance.scene.getScene(SceneKey.WorldMap);
  if (scene instanceof WorldMapScene) worldMapScene = scene;
  if (params.has("shop")) gameInstance.scene.start(SceneKey.Shop, { shopId: params.get("shop") || undefined });
  else if (params.has("inventory")) gameInstance.scene.start(SceneKey.Inventory, {});
  else if (params.has("bank")) gameInstance.scene.start(SceneKey.Bank, {});
  else if (params.has("letter")) gameInstance.scene.start(SceneKey.Letter, {});
  else if (params.get("inscription") && inscriptionById.has(params.get("inscription")!)) {
    gameInstance.scene.start(SceneKey.Inscription, { inscription: inscriptionById.get(params.get("inscription")!)!, onDone: (result: unknown) => console.info("inscription:", result) });
  }
  else if (params.has("book")) gameInstance.scene.start(SceneKey.Book, {});
  else if (params.has("weles") && deathContent.bargain) {
    // Dev: Weles's ransom for the save's inscribed words, at this area's price; choices only log.
    const bargain = deathContent.bargain;
    gameInstance.scene.start(SceneKey.WelesBargain, {
      content: bargain,
      words: welesTakes(gameStore.state, welesPrice(gameStore.state, 1, bargain.maxPrice), Math.random),
      onPay: () => console.info("weles: paid"),
      onRefuse: () => console.info("weles: refused"),
    });
  }
  else if (params.has("perks")) gameInstance.scene.start(SceneKey.Perk, {});
  else if (params.has("stats")) gameInstance.scene.start(SceneKey.Stats, {});
  else if (import.meta.env.DEV && params.has("drill")) {
    // Dev: a practice trial of one listening format from one area, e.g. ?drill=dictation&area=2.
    const rule = schoolContent.trial;
    const area = Number(params.get("area")) || undefined;
    gameInstance.scene.start(SceneKey.Trial, {
      name: params.get("drill") ?? "",
      intro: rule.intro,
      win: rule.win,
      lose: rule.lose,
      hp: rule.hp,
      hearts: rule.hearts,
      draw: { formats: [params.get("drill") as ListeningFormat], area },
      freeText: true,
      onDone: (outcome) => console.info("drill:", outcome),
    } satisfies TrialData);
  }
});
