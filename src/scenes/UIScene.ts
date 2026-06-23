import Phaser from "phaser";
import { COLORS, GAME, METERS, ROAD } from "../config/constants";
import { HUD_KEY, HudState } from "../systems/GameState";

interface Bar {
  fill: Phaser.GameObjects.Rectangle;
  fullWidth: number;
}

// Overlay HUD: three meters, vote charge, term + progress-to-booth. Reads the
// ArenaScene's published state from the registry each frame.
export default class UIScene extends Phaser.Scene {
  private livelihood!: Bar;
  private sanity!: Bar;
  private hope!: Bar;
  private voteFill!: Phaser.GameObjects.Rectangle;
  private voteWidth = 160;
  private termText!: Phaser.GameObjects.Text;
  private progressFill!: Phaser.GameObjects.Rectangle;
  private progressWidth = 150;
  private progressLabel!: Phaser.GameObjects.Text;
  private dominantText!: Phaser.GameObjects.Text;
  private slowText!: Phaser.GameObjects.Text;
  private slowHint!: Phaser.GameObjects.Text;

  constructor() {
    super("UIScene");
  }

  create(): void {
    const x = 26;
    this.livelihood = this.makeBar(x, 24, "LIVELIHOOD", COLORS.livelihood);
    this.sanity = this.makeBar(x + 250, 24, "SANITY", COLORS.sanity);
    this.hope = this.makeBar(x + 500, 24, "HOPE", COLORS.hope);

    // Vote charge (bottom-left)
    const vy = GAME.height - 28;
    this.add.text(x, vy - 18, "VOTE", { fontFamily: "Arial, sans-serif", fontSize: "12px", color: "#9a9aa8" });
    this.add.rectangle(x, vy, this.voteWidth, 10, 0x000000, 0.4).setOrigin(0, 0.5).setStrokeStyle(1, 0x3a3a46);
    this.voteFill = this.add.rectangle(x, vy, 0, 10, COLORS.vote).setOrigin(0, 0.5);

    // Term + progress to booth (top-right)
    const rx = GAME.width - 26;
    this.termText = this.add
      .text(rx, 16, "TERM 1", { fontFamily: "Georgia, serif", fontSize: "26px", color: "#f5f5f5" })
      .setOrigin(1, 0);
    this.progressLabel = this.add
      .text(rx, 52, "to the booth", { fontFamily: "Arial, sans-serif", fontSize: "12px", color: "#9a9aa8" })
      .setOrigin(1, 0);
    this.add
      .rectangle(rx, 78, this.progressWidth, 10, 0x000000, 0.4)
      .setOrigin(1, 0.5)
      .setStrokeStyle(1, 0x3a3a46);
    this.progressFill = this.add.rectangle(rx - this.progressWidth, 78, 0, 10, COLORS.booth).setOrigin(0, 0.5);

    this.dominantText = this.add
      .text(GAME.width / 2, GAME.height - 22, "", { fontFamily: "Arial, sans-serif", fontSize: "13px", color: "#6f6f7e" })
      .setOrigin(0.5);

    // Slow-mo: active banner + a persistent control hint.
    this.slowText = this.add
      .text(GAME.width / 2, 130, "◇ SLOW-MO ◇", {
        fontFamily: "Georgia, serif",
        fontSize: "30px",
        color: "#9ec1ff",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setAlpha(0);
    // Sanity doubles as slow-mo fuel — flag it next to the SANITY label.
    this.slowHint = this.add.text(330, 8, "— slow-mo fuel (hold SHIFT)", {
      fontFamily: "Arial, sans-serif",
      fontSize: "11px",
      color: "#6f6f7e",
    });
    void ROAD;
  }

  private makeBar(x: number, y: number, label: string, color: number): Bar {
    const fullWidth = 190;
    this.add.text(x, y - 16, label, { fontFamily: "Arial, sans-serif", fontSize: "12px", color: "#9a9aa8" });
    this.add.rectangle(x, y, fullWidth, 14, 0x000000, 0.4).setOrigin(0, 0.5).setStrokeStyle(1, 0x3a3a46);
    const fill = this.add.rectangle(x, y, fullWidth, 14, color).setOrigin(0, 0.5);
    return { fill, fullWidth };
  }

  private setBar(bar: Bar, value: number): void {
    const ratio = Phaser.Math.Clamp(value / METERS.max, 0, 1);
    bar.fill.width = bar.fullWidth * ratio;
    bar.fill.setAlpha(ratio < 0.25 ? 0.5 + Math.sin(this.time.now / 120) * 0.3 : 1);
  }

  update(): void {
    const s = this.registry.get(HUD_KEY) as HudState | undefined;
    if (!s) return;

    this.setBar(this.livelihood, s.livelihood);
    this.setBar(this.sanity, s.sanity);
    this.setBar(this.hope, s.hope);

    this.voteFill.width = this.voteWidth * Phaser.Math.Clamp(s.voteCharge, 0, 1);

    this.termText.setText(`TERM ${s.term}`);
    this.progressFill.width = this.progressWidth * Phaser.Math.Clamp(s.progress, 0, 1);
    this.progressLabel.setText(s.progress >= 0.999 ? "AT THE BOOTH" : "to the booth");

    const dom =
      s.dominant === "emp"
        ? "this term leans: Eternal Mandate Party (red, right)"
        : "this term leans: Cockroach Janta Party (orange, left)";
    this.dominantText.setText(dom);

    // Pulse the slow-mo banner while it's active.
    this.slowText.setAlpha(s.slowActive ? 0.6 + Math.sin(this.time.now / 90) * 0.4 : 0);
    void this.slowHint;
  }
}
