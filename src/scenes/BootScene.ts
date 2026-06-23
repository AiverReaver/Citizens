import Phaser from "phaser";
import { GAME, COLORS } from "../config/constants";

const DISCLAIMER =
  "A work of political satire. All parties, characters, leaders and the nation\n" +
  "depicted are entirely fictional. Any resemblance to real parties, persons or\n" +
  "events is coincidental — this is commentary on political behaviour in general.";

export default class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  create(): void {
    const cx = GAME.width / 2;

    // Title
    this.add
      .text(cx, 150, "STUCK", {
        fontFamily: "Georgia, 'Times New Roman', serif",
        fontSize: "96px",
        color: "#f5f5f5",
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 222, "you can't win — you can only last one more term", {
        fontFamily: "Georgia, serif",
        fontSize: "20px",
        color: "#9a9aa8",
        fontStyle: "italic",
      })
      .setOrigin(0.5);

    // Two-sided motif: a red wedge from the right, an orange wedge from the left.
    const g = this.add.graphics();
    g.fillStyle(COLORS.cjp, 0.18);
    g.fillTriangle(0, 280, 0, 420, 150, 350);
    g.fillStyle(COLORS.emp, 0.18);
    g.fillTriangle(GAME.width, 280, GAME.width, 420, GAME.width - 150, 350);

    // Disclaimer
    this.add
      .text(cx, 360, DISCLAIMER, {
        fontFamily: "Arial, sans-serif",
        fontSize: "14px",
        color: "#6f6f7e",
        align: "center",
        lineSpacing: 6,
      })
      .setOrigin(0.5);

    // Prompt
    const prompt = this.add
      .text(cx, 470, "press any key to start", {
        fontFamily: "Arial, sans-serif",
        fontSize: "22px",
        color: "#ffd23f",
      })
      .setOrigin(0.5);

    this.tweens.add({
      targets: prompt,
      alpha: 0.25,
      duration: 700,
      yoyo: true,
      repeat: -1,
    });

    const start = () => {
      this.scene.start("ArenaScene");
    };
    this.input.keyboard?.once("keydown", start);
    this.input.once("pointerdown", start);
  }
}
