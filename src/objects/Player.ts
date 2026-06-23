import Phaser from "phaser";
import { ROAD, GAME, COLORS, PLAYER, POTHOLE } from "../config/constants";

type Keys = {
  up: Phaser.Input.Keyboard.Key;
  down: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
  w: Phaser.Input.Keyboard.Key;
  a: Phaser.Input.Keyboard.Key;
  s: Phaser.Input.Keyboard.Key;
  d: Phaser.Input.Keyboard.Key;
  dodge: Phaser.Input.Keyboard.Key;
};

// The Citizen: a small white circle the player moves freely in 2D (forward/back +
// left/right) while the world scrolls past. No name, no party.
export default class Player extends Phaser.GameObjects.Arc {
  declare body: Phaser.Physics.Arcade.Body;

  private keys: Keys;
  private dodging = false;
  private invulnUntil = 0;
  private dodgeReadyAt = 0;
  private lastDir = new Phaser.Math.Vector2(0, -1); // default: forward
  private running = true;
  private slowUntil = 0;
  private timeComp = 1; // counteracts physics world.timeScale so we stay responsive in slow-mo

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, PLAYER.radius, 0, 360, false, COLORS.citizen, 1);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.body.setCircle(PLAYER.radius);
    this.body.setAllowGravity(false);

    const kb = scene.input.keyboard!;
    this.keys = {
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      dodge: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
    };
  }

  get isInvulnerable(): boolean {
    return this.scene.time.now < this.invulnUntil;
  }

  get dodgeCooldownRatio(): number {
    const now = this.scene.time.now;
    if (now >= this.dodgeReadyAt) return 1;
    return Phaser.Math.Clamp(1 - (this.dodgeReadyAt - now) / PLAYER.dodgeCooldownMs, 0, 1);
  }

  get isSlowed(): boolean {
    return this.scene.time.now < this.slowUntil;
  }

  // Hitting a pothole bogs the Citizen down for a moment (only the player slows).
  bogDown(): void {
    this.slowUntil = Math.max(this.slowUntil, this.scene.time.now + POTHOLE.slowMs);
  }

  // Stop input/motion (used during the election card).
  setRunning(on: boolean): void {
    this.running = on;
    if (!on) this.body.setVelocity(0, 0);
  }

  // During slow-mo the physics world is slowed; boosting our velocity by the same
  // factor keeps the Citizen moving at normal speed relative to the slowed bullets.
  setTimeComp(factor: number): void {
    this.timeComp = factor;
  }

  update(): void {
    if (!this.running) return;
    const now = this.scene.time.now;

    // 2D movement input: W/↑ forward, S/↓ back, A/← left, D/→ right.
    const dir = new Phaser.Math.Vector2(0, 0);
    if (this.keys.left.isDown || this.keys.a.isDown) dir.x -= 1;
    if (this.keys.right.isDown || this.keys.d.isDown) dir.x += 1;
    if (this.keys.up.isDown || this.keys.w.isDown) dir.y -= 1;
    if (this.keys.down.isDown || this.keys.s.isDown) dir.y += 1;
    if (dir.lengthSq() > 0) {
      dir.normalize();
      this.lastDir.copy(dir);
    }

    // Dodge: a quick dash in the current (or last) direction with i-frames.
    const wantDodge = Phaser.Input.Keyboard.JustDown(this.keys.dodge);
    if (wantDodge && !this.dodging && now >= this.dodgeReadyAt) {
      this.startDodge(now, dir.lengthSq() > 0 ? dir : this.lastDir);
    }

    // Potholes bog the Citizen down; dodging powers through them.
    const slow = this.isSlowed && !this.dodging ? POTHOLE.slowFactor : 1;
    if (!this.dodging) {
      const sp = PLAYER.moveSpeed * slow * this.timeComp;
      this.body.setVelocity(dir.x * sp, dir.y * sp);
    }

    // Clamp to the road horizontally and to the visible viewport vertically.
    const cam = this.scene.cameras.main;
    const r = PLAYER.radius;
    this.x = Phaser.Math.Clamp(this.x, ROAD.left + r, ROAD.right - r);
    this.y = Phaser.Math.Clamp(
      this.y,
      cam.scrollY + PLAYER.edgePadY,
      cam.scrollY + GAME.height - PLAYER.edgePadY
    );

    // Visual feedback: dodge > bogged-down > normal.
    if (this.isInvulnerable) {
      this.setFillStyle(COLORS.citizenDodge, 1);
      this.setScale(1.15);
    } else if (this.isSlowed) {
      this.setFillStyle(COLORS.citizenSlow, 1);
      this.setScale(0.85);
    } else {
      this.setFillStyle(COLORS.citizen, 1);
      this.setScale(1);
    }
  }

  private startDodge(now: number, dir: Phaser.Math.Vector2): void {
    this.dodging = true;
    this.invulnUntil = now + PLAYER.dodgeIFramesMs;
    this.dodgeReadyAt = now + PLAYER.dodgeCooldownMs;
    const sp = PLAYER.dodgeSpeed * this.timeComp;
    this.body.setVelocity(dir.x * sp, dir.y * sp);
    this.emit("dodge"); // the scene charges Livelihood for the immunity
    this.scene.time.delayedCall(PLAYER.dodgeDurationMs, () => {
      this.dodging = false;
    });
  }
}
