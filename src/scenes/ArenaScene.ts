import Phaser from "phaser";
import { ROAD, GAME, CAMERA, COLORS, DAMAGE, TERM, TRUTH, SPAWN, METERS, SLOWMO, PLAYER } from "../config/constants";
import Player from "../objects/Player";
import Meters, { MeterKey } from "../systems/Meters";
import Spawner, { Side } from "../systems/Spawner";
import Truth from "../systems/Truth";
import Potholes from "../systems/Potholes";
import { HUD_KEY, HudState } from "../systems/GameState";

type Phase = "playing" | "card" | "gameover";

const STRIPE_GAP = 120;

export default class ArenaScene extends Phaser.Scene {
  private player!: Player;
  private meters!: Meters;
  private spawner!: Spawner;
  private truth!: Truth;
  private potholes!: Potholes;

  private phase: Phase = "playing";
  private term = 1;
  private dominant: Side = "emp";

  private termStartScrollY = 0;
  private boothY = 0;
  private boothGroup!: Phaser.Physics.Arcade.Group;
  private boothLabel?: Phaser.GameObjects.Text;
  private stripes: Phaser.GameObjects.Rectangle[] = [];

  private truthCount = 0;
  private overlay?: Phaser.GameObjects.Container;

  private slowKey!: Phaser.Input.Keyboard.Key;
  private slowActive = false;
  private slowTint?: Phaser.GameObjects.Rectangle;

  constructor() {
    super("ArenaScene");
  }

  create(): void {
    this.scene.launch("UIScene");

    this.phase = "playing";
    this.term = 1;
    this.dominant = "emp";
    this.truthCount = 0;

    this.drawRoad();

    this.meters = new Meters();
    this.player = new Player(this, ROAD.centerX, 0);

    // The camera starts with the Citizen in the lower part of the screen, then
    // advances on its own (see update) — independent of the player.
    this.cameras.main.setScroll(0, this.player.y - GAME.height * CAMERA.playerScreenY);

    const aheadY = () => this.cameras.main.scrollY - SPAWN.spawnAhead;
    this.spawner = new Spawner(this, () => ({ x: this.player.x, y: this.player.y }));
    this.truth = new Truth(this, aheadY);
    this.potholes = new Potholes(this, aheadY);
    this.boothGroup = this.physics.add.group();

    this.physics.add.overlap(this.player, this.spawner.group, (_p, o) =>
      this.onHit(o as Phaser.GameObjects.GameObject)
    );
    this.physics.add.overlap(this.player, this.truth.group, (_p, t) =>
      this.onTruth(t as Phaser.GameObjects.GameObject)
    );
    this.physics.add.overlap(this.player, this.potholes.group, () => this.player.bogDown());
    this.physics.add.overlap(this.player, this.boothGroup, () => this.reachBooth());

    // Dodging grants immunity (via i-frames in onHit) but spends Livelihood.
    this.player.on("dodge", () => {
      if (this.phase === "playing") this.meters.hit("livelihood", PLAYER.dodgeCost);
    });

    // Hold Shift to slow the world (bullet-time), burning the fuel meter.
    this.slowKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
    this.slowTint = this.add
      .rectangle(GAME.width / 2, GAME.height / 2, GAME.width, GAME.height, 0x2b6cff, 0.0)
      .setScrollFactor(0)
      .setDepth(500);

    this.startTerm(1);
    this.publish();
  }

  // ---- world / road ----------------------------------------------------------

  private drawRoad(): void {
    // Road fill + side rails are screen-fixed (the road x never changes).
    const fill = this.add.rectangle(ROAD.centerX, GAME.height / 2, ROAD.width, GAME.height, COLORS.road);
    fill.setScrollFactor(0).setDepth(-10);

    // Side tints so the squeeze reads directionally (CJP left, EMP right).
    this.add.rectangle(ROAD.left + 6, GAME.height / 2, 12, GAME.height, COLORS.cjp, 0.12).setScrollFactor(0).setDepth(-9);
    this.add.rectangle(ROAD.right - 6, GAME.height / 2, 12, GAME.height, COLORS.emp, 0.12).setScrollFactor(0).setDepth(-9);

    // Rails
    this.add.rectangle(ROAD.left, GAME.height / 2, 3, GAME.height, COLORS.roadEdge).setScrollFactor(0).setDepth(-9);
    this.add.rectangle(ROAD.right, GAME.height / 2, 3, GAME.height, COLORS.roadEdge).setScrollFactor(0).setDepth(-9);

    // Center dashes that scroll with the world to convey speed.
    const count = Math.ceil(GAME.height / STRIPE_GAP) + 2;
    const top = this.cameras.main.scrollY;
    for (let i = 0; i < count; i++) {
      const dash = this.add.rectangle(ROAD.centerX, top + i * STRIPE_GAP, 8, 48, COLORS.laneMark);
      dash.setDepth(-8);
      this.stripes.push(dash);
    }
  }

  private updateStripes(): void {
    const scrollY = this.cameras.main.scrollY;
    const span = this.stripes.length * STRIPE_GAP;
    for (const dash of this.stripes) {
      // Recycle dashes that fell below the view back up to the top.
      if (dash.y > scrollY + GAME.height) dash.y -= span;
      else if (dash.y < scrollY - STRIPE_GAP) dash.y += span;
    }
  }

  // ---- term flow -------------------------------------------------------------

  private startTerm(n: number): void {
    this.term = n;
    this.truthCount = 0;
    // The booth sits TERM.distance of camera travel ahead of where we are now.
    this.termStartScrollY = this.cameras.main.scrollY;
    this.boothY = this.termStartScrollY - TERM.distance;
    this.dominant = n % 2 === 1 ? "emp" : "cjp"; // only thing that changes
    this.phase = "playing";

    this.spawner.setDominant(this.dominant);
    this.spawner.start();
    this.truth.start();
    this.potholes.start();
    this.player.setRunning(true);

    this.spawnBooth();
  }

  private spawnBooth(): void {
    this.clearBooth();
    const y = this.boothY;
    // The booth spans the whole road, so the Citizen always overlaps it as it
    // scrolls past — wherever they are on the road.
    const bar = this.add.rectangle(ROAD.centerX, y, ROAD.width, TERM.boothHeight, COLORS.booth, 0.9).setDepth(-5);
    this.physics.add.existing(bar);
    const body = bar.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    this.boothGroup.add(bar);
    this.boothLabel = this.add
      .text(ROAD.centerX, y, "VOTING BOOTH", {
        fontFamily: "Arial, sans-serif",
        fontSize: "22px",
        color: "#06222e",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(-4);
  }

  private clearBooth(): void {
    this.boothGroup.clear(true, true);
    this.boothLabel?.destroy();
    this.boothLabel = undefined;
  }

  private reachBooth(): void {
    if (this.phase !== "playing") return; // overlap can fire repeatedly
    this.phase = "card";
    this.resetTime();
    this.spawner.stop();
    this.truth.stop();
    this.potholes.stop();
    this.spawner.group.clear(true, true);
    this.truth.group.clear(true, true);
    this.potholes.group.clear(true, true);
    this.player.setRunning(false);
    this.clearBooth();

    const nextTerm = this.term + 1;
    const winner = this.dominant === "emp" ? "Eternal Mandate Party" : "Cockroach Janta Party";
    this.overlay = this.buildCard(winner, nextTerm);

    this.time.delayedCall(TERM.cardHoldMs, () => {
      this.overlay?.destroy();
      this.overlay = undefined;
      this.startTerm(nextTerm);
    });
  }

  // ---- collisions ------------------------------------------------------------

  private onHit(o: Phaser.GameObjects.GameObject): void {
    if (this.phase !== "playing") return;
    const shape = o as Phaser.GameObjects.Shape;
    const side = shape.getData("side") as Side;
    shape.destroy();
    if (this.player.isInvulnerable) return; // dodge i-frames

    const dmg = side === "emp" ? DAMAGE.emp : DAMAGE.cjp;
    this.meters.hit(dmg.meter as MeterKey, dmg.amount);
    this.cameras.main.shake(120, 0.006);
    this.flashPlayer(side === "emp" ? COLORS.emp : COLORS.cjp);
  }

  private onTruth(t: Phaser.GameObjects.GameObject): void {
    (t as Phaser.GameObjects.Shape).destroy();
    this.truthCount = Math.min(TRUTH.neededForVote, this.truthCount + TRUTH.perPickup);
  }

  private flashPlayer(color: number): void {
    const ring = this.add.circle(this.player.x, this.player.y, 24, color, 0.5);
    this.tweens.add({ targets: ring, scale: 2, alpha: 0, duration: 250, onComplete: () => ring.destroy() });
  }

  // ---- slow-mo ---------------------------------------------------------------

  private updateSlowmo(dtSec: number): void {
    const fuel = this.meters[SLOWMO.fuelMeter];
    // Need a minimum to *start*, but once active it runs until fuel is gone.
    const threshold = this.slowActive ? 0 : SLOWMO.minToActivate;
    const active = this.slowKey.isDown && fuel > threshold;
    this.slowActive = active;

    if (active) this.meters.hit(SLOWMO.fuelMeter, SLOWMO.drainPerSec * dtSec);

    const ts = active ? SLOWMO.scale : 1;
    this.physics.world.timeScale = 1 / ts; // Arcade is inverse: bodies move at `ts` speed
    this.time.timeScale = ts; // clock + spawn timers slow with the world
    this.player.setTimeComp(active ? 1 / ts : 1);
    this.slowTint?.setAlpha(active ? 0.12 : 0);
  }

  private resetTime(): void {
    this.slowActive = false;
    this.physics.world.timeScale = 1;
    this.time.timeScale = 1;
    this.player.setTimeComp(1);
    this.slowTint?.setAlpha(0);
  }

  // ---- loop ------------------------------------------------------------------

  update(_time: number, delta: number): void {
    if (this.phase !== "playing") {
      this.publish();
      return;
    }

    const dtSec = delta / 1000;

    // Slow-mo: hold Shift, drains the fuel meter; the world crawls but the
    // Citizen stays responsive (see Player.setTimeComp).
    this.updateSlowmo(dtSec);
    const ts = this.slowActive ? SLOWMO.scale : 1;

    // The world advances on its own; the player moves freely within the view.
    this.cameras.main.scrollY -= CAMERA.scrollSpeed * dtSec * ts;
    this.player.update();
    this.meters.drain(dtSec);
    this.updateStripes();

    // Shots curve toward the Citizen — harder as Sanity drains. (scaled by slow-mo)
    const sanityFactor = 1 - this.meters.sanity / METERS.max;
    this.spawner.homingUpdate(this.player.x, this.player.y, sanityFactor, dtSec * ts);

    const scrollY = this.cameras.main.scrollY;
    const belowY = scrollY + GAME.height + 80;
    this.spawner.cull(scrollY - 300, belowY);
    this.truth.cull(belowY);
    this.potholes.cull(belowY);

    if (this.meters.isDead) {
      this.gameOver();
      this.publish();
      return;
    }

    // Reaching the voting booth (overlap) casts the vote → election card.
    this.publish();
  }

  // ---- overlays --------------------------------------------------------------

  private buildCard(winner: string, nextTerm: number): Phaser.GameObjects.Container {
    const cx = GAME.width / 2;
    const cy = GAME.height / 2;
    const voted =
      this.truthCount >= TRUTH.neededForVote
        ? "(You cast a fully-informed vote. It made no difference.)"
        : "(You voted. It made no difference.)";

    const mk = (
      y: number,
      text: string,
      size: number,
      color: string,
      style: "bold" | "italic" | "" = ""
    ) =>
      this.add
        .text(cx, cy + y, text, {
          fontFamily: style === "italic" ? "Arial, sans-serif" : "Georgia, serif",
          fontSize: `${size}px`,
          color,
          fontStyle: style || undefined,
        })
        .setOrigin(0.5);

    const dim = this.add.rectangle(cx, cy, GAME.width, GAME.height, 0x000000, 0.8);
    const items = [
      dim,
      mk(-70, "Congratulations.", 44, "#f5f5f5"),
      mk(-14, "Nothing changes.", 56, "#ffd23f", "bold"),
      mk(44, `${winner} forms the government.`, 18, "#9a9aa8", "italic"),
      mk(76, voted, 14, "#6f6f7e", "italic"),
      mk(122, `Term ${nextTerm} begins.`, 28, "#ff4d4d"),
    ];
    const c = this.add.container(0, 0, items).setScrollFactor(0).setDepth(1000);
    return c;
  }

  private gameOver(): void {
    this.phase = "gameover";
    this.resetTime();
    this.spawner.stop();
    this.truth.stop();
    this.potholes.stop();
    this.spawner.group.clear(true, true);
    this.truth.group.clear(true, true);
    this.potholes.group.clear(true, true);
    this.clearBooth();
    this.player.setRunning(false);

    const cx = GAME.width / 2;
    const cy = GAME.height / 2;
    const dim = this.add.rectangle(cx, cy, GAME.width, GAME.height, 0x000000, 0.82).setScrollFactor(0).setDepth(1000);
    const head = this.add
      .text(cx, cy - 50, "You gave out.", { fontFamily: "Georgia, serif", fontSize: "48px", color: "#f5f5f5" })
      .setOrigin(0.5).setScrollFactor(0).setDepth(1001);
    const score = this.add
      .text(cx, cy + 14, `You lasted ${this.term} ${this.term === 1 ? "term" : "terms"}.`, {
        fontFamily: "Arial, sans-serif",
        fontSize: "24px",
        color: "#ffd23f",
      })
      .setOrigin(0.5).setScrollFactor(0).setDepth(1001);
    const prompt = this.add
      .text(cx, cy + 70, "press any key to try again", { fontFamily: "Arial, sans-serif", fontSize: "18px", color: "#9a9aa8" })
      .setOrigin(0.5).setScrollFactor(0).setDepth(1001);

    this.tweens.add({ targets: prompt, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

    const restart = () => {
      this.scene.stop("UIScene");
      this.scene.restart();
    };
    this.input.keyboard?.once("keydown", restart);
    this.input.once("pointerdown", restart);
    // Avoid the dim/text lingering by parenting nothing else; restart rebuilds the scene.
    void dim; void head; void score;
  }

  private publish(): void {
    const progress = Phaser.Math.Clamp(
      (this.termStartScrollY - this.cameras.main.scrollY) / TERM.distance,
      0,
      1
    );
    const state: HudState = {
      term: this.term,
      progress,
      livelihood: this.meters.livelihood,
      sanity: this.meters.sanity,
      hope: this.meters.hope,
      voteCharge: this.truthCount / TRUTH.neededForVote,
      dominant: this.dominant,
      slowActive: this.slowActive,
      phase: this.phase,
    };
    this.registry.set(HUD_KEY, state);
  }
}
