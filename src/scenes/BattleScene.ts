import { SceneKey } from "./keys";

type BattleStartData = {
  creatureName: string;
  hp: number;
};

export class BattleScene extends Phaser.Scene {
  private hpBar?: Phaser.GameObjects.Rectangle;
  private hpText?: Phaser.GameObjects.Text;
  private maxHp = 1;
  private currentHp = 1;

  constructor() {
    super(SceneKey.Battle);
  }

  create(data: BattleStartData): void {
    this.maxHp = data.hp;
    this.currentHp = data.hp;
    this.drawBackdrop();
    this.drawCharacters();
    this.add.text(480, 48, data.creatureName, {
      color: "#f0d7c2",
      fontFamily: "Nunito, sans-serif",
      fontSize: "30px",
      fontStyle: "bold",
      stroke: "#10191c",
      strokeThickness: 6,
    }).setOrigin(0.5);
    this.add.rectangle(480, 91, 250, 12, 0x18272a).setStrokeStyle(1, 0x849391);
    this.hpBar = this.add.rectangle(357, 91, 244, 8, 0xa43d37).setOrigin(0, 0.5);
    this.hpText = this.add.text(480, 112, `${this.currentHp} / ${this.maxHp}`, {
      color: "#d8e2de",
      fontFamily: "Nunito, sans-serif",
      fontSize: "14px",
      fontStyle: "bold",
    }).setOrigin(0.5);
    this.add.text(250, 460, "CREATURE", {
      color: "#9bb9c3",
      fontFamily: "Nunito, sans-serif",
      fontSize: "13px",
      fontStyle: "bold",
      letterSpacing: 2,
    }).setOrigin(0.5);
    this.add.text(710, 460, "YOU", {
      color: "#9bb9c3",
      fontFamily: "Nunito, sans-serif",
      fontSize: "13px",
      fontStyle: "bold",
      letterSpacing: 2,
    }).setOrigin(0.5);
  }

  setCreatureHp(hp: number): void {
    this.currentHp = Math.max(0, hp);
    if (!this.hpBar || !this.hpText) return;
    this.hpBar.width = 244 * (this.currentHp / this.maxHp);
    this.hpText.setText(`${this.currentHp} / ${this.maxHp}`);
  }

  private drawBackdrop(): void {
    const graphics = this.add.graphics();
    graphics.fillGradientStyle(0x10252b, 0x10252b, 0x263e40, 0x263e40);
    graphics.fillRect(0, 0, 960, 540);
    graphics.fillStyle(0x111d20, 0.9);
    graphics.fillPoints([
      new Phaser.Geom.Point(0, 310),
      new Phaser.Geom.Point(150, 240),
      new Phaser.Geom.Point(290, 315),
      new Phaser.Geom.Point(450, 225),
      new Phaser.Geom.Point(660, 300),
      new Phaser.Geom.Point(820, 220),
      new Phaser.Geom.Point(960, 300),
      new Phaser.Geom.Point(960, 540),
      new Phaser.Geom.Point(0, 540),
    ], true);
    graphics.fillStyle(0x0b1417, 0.72);
    graphics.fillRect(0, 480, 960, 60);
    graphics.fillStyle(0x020708, 0.16);
    graphics.fillRect(0, 0, 76, 540);
    graphics.fillRect(884, 0, 76, 540);
    graphics.fillRect(0, 0, 960, 36);

    const fog = this.add.ellipse(400, 390, 520, 90, 0xb9c9c4, 0.09);
    this.tweens.add({
      targets: fog,
      x: 550,
      alpha: 0.16,
      duration: 5200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    const light = this.add.circle(512, 445, 15, 0xe8a417, 0.8);
    this.tweens.add({
      targets: light,
      alpha: { from: 0.45, to: 0.95 },
      scale: { from: 0.9, to: 1.12 },
      duration: 180,
      yoyo: true,
      repeat: -1,
      repeatDelay: 100,
    });
    this.add.circle(512, 445, 32, 0xe8a417, 0.12);
  }

  private drawCharacters(): void {
    const creature = this.add.container(250, 335);
    creature.add([
      this.add.ellipse(0, 42, 138, 30, 0x091214, 0.8),
      this.add.ellipse(0, 0, 94, 135, 0x182326, 1),
      this.add.circle(0, -72, 39, 0x293638, 1),
      this.add.triangle(-26, -100, -16, -15, 5, 0, 0x293638, 1),
      this.add.triangle(27, -100, -5, 0, 17, -15, 0x293638, 1),
      this.add.circle(-13, -74, 4, 0xe8a417, 0.9),
      this.add.circle(13, -74, 4, 0xe8a417, 0.9),
    ]);

    const player = this.add.container(710, 345);
    player.add([
      this.add.ellipse(0, 42, 105, 25, 0x091214, 0.75),
      this.add.ellipse(0, 0, 64, 106, 0x536d6b, 1),
      this.add.circle(0, -65, 26, 0xd4b89d, 1),
      this.add.rectangle(0, -93, 52, 9, 0x242e31, 1),
      this.add.rectangle(0, -102, 39, 13, 0x384849, 1),
      this.add.rectangle(39, 4, 10, 78, 0x9b7850, 1).setAngle(-20),
    ]);
  }
}
