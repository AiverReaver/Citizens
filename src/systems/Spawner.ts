import Phaser from "phaser";
import { ROAD, COLORS, PROJECTILE } from "../config/constants";

export type Side = "emp" | "cjp";

export interface Vec {
  x: number;
  y: number;
}

// The two parties fire across the road at each other — but you're stuck in the
// middle. Shots launch in your general direction, then curve toward you when
// close (the "attraction"), and curve harder the lower your Sanity. EMP fires
// from the right, CJP from the left.
export default class Spawner {
  readonly group: Phaser.Physics.Arcade.Group;

  private scene: Phaser.Scene;
  private getPlayer: () => Vec;
  private empTimer?: Phaser.Time.TimerEvent;
  private cjpTimer?: Phaser.Time.TimerEvent;
  private dominant: Side = "emp";

  constructor(scene: Phaser.Scene, getPlayer: () => Vec) {
    this.scene = scene;
    this.getPlayer = getPlayer;
    this.group = scene.physics.add.group();
  }

  start(): void {
    this.scheduleEmp();
    this.scheduleCjp();
  }

  stop(): void {
    this.empTimer?.remove();
    this.cjpTimer?.remove();
    this.empTimer = undefined;
    this.cjpTimer = undefined;
  }

  setDominant(side: Side): void {
    this.dominant = side;
  }

  cull(topY: number, bottomY: number): void {
    for (const obj of this.group.getChildren()) {
      const go = obj as Phaser.GameObjects.Shape;
      if (
        go.y > bottomY ||
        go.y < topY ||
        go.x < ROAD.left - 320 ||
        go.x > ROAD.right + 320
      ) {
        go.destroy();
      }
    }
  }

  // Steer in-flight shots toward the Citizen. closer = stronger pull, and lower
  // Sanity (sanityFactor: 0 = full, 1 = empty) cranks the pull up.
  homingUpdate(px: number, py: number, sanityFactor: number, dtSec: number): void {
    const r = PROJECTILE.attractRadius;
    for (const obj of this.group.getChildren()) {
      const go = obj as Phaser.GameObjects.Shape;
      const body = go.body as Phaser.Physics.Arcade.Body;
      if (!body) continue;

      const dx = px - go.x;
      const dy = py - go.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > r) continue;

      const closeness = 1 - dist / r; // 0 at edge → 1 at contact
      const turn = (PROJECTILE.baseTurn + PROJECTILE.sanityBoost * sanityFactor) * closeness;
      const t = Phaser.Math.Clamp(turn * dtSec, 0, 1);

      const speed = Math.min(body.velocity.length() || PROJECTILE.speed, PROJECTILE.maxSpeed);
      const desiredX = (dx / dist) * speed;
      const desiredY = (dy / dist) * speed;
      body.velocity.x = Phaser.Math.Linear(body.velocity.x, desiredX, t);
      body.velocity.y = Phaser.Math.Linear(body.velocity.y, desiredY, t);

      // Cap speed so deep-low-Sanity homing stays survivable.
      if (body.velocity.length() > PROJECTILE.maxSpeed) {
        body.velocity.setLength(PROJECTILE.maxSpeed);
      }
    }
  }

  private scheduleEmp(): void {
    this.empTimer = this.scene.time.addEvent({
      delay: this.interval("emp"),
      callback: () => {
        this.fire("emp");
        this.scheduleEmp();
      },
    });
  }

  private scheduleCjp(): void {
    this.cjpTimer = this.scene.time.addEvent({
      delay: this.interval("cjp"),
      callback: () => {
        this.fire("cjp");
        this.scheduleCjp();
      },
    });
  }

  private interval(side: Side): number {
    const base = PROJECTILE.fireIntervalMs;
    return side === this.dominant ? base * PROJECTILE.dominantMult : base;
  }

  // Chaos: each volley spawns a small burst of shots from random spots around
  // the Citizen (top, both flanks, near + far), all aimed in their general
  // direction. No single firing line — it comes from everywhere.
  private fire(side: Side): void {
    const burst = Phaser.Math.Between(PROJECTILE.burstMin, PROJECTILE.burstMax);
    for (let i = 0; i < burst; i++) this.spawnOne(side);
  }

  private spawnOne(side: Side): void {
    const p = this.getPlayer();
    const s = PROJECTILE.size;
    const cam = this.scene.cameras.main;
    const viewTop = cam.scrollY;
    const viewBot = cam.scrollY + cam.height;

    let origin: Vec;
    let target: Vec;

    if (Math.random() < PROJECTILE.fromTopChance) {
      // A few shots rain from ahead, straight at the Citizen ("coming to us").
      origin = { x: Phaser.Math.Between(ROAD.left, ROAD.right), y: viewTop - 40 };
      target = { x: p.x, y: p.y };
    } else {
      // The party fires from its own flank ACROSS the road at the other side —
      // but the Citizen is in the way, so the aim leans toward them a bit too.
      const fromRight = side === "emp";
      origin = {
        x: fromRight ? ROAD.right + 24 : ROAD.left - 24,
        y: Phaser.Math.Between(viewTop, viewBot),
      };
      const cross: Vec = {
        x: fromRight ? ROAD.left - 30 : ROAD.right + 30,
        y: origin.y + Phaser.Math.Between(-40, 90), // mostly horizontal, drifting forward
      };
      // Blend the cross-road shot toward the player ("somewhat coming to us").
      const w = PROJECTILE.towardUs;
      target = {
        x: Phaser.Math.Linear(cross.x, p.x, w),
        y: Phaser.Math.Linear(cross.y, p.y, w),
      };
    }

    let shape: Phaser.GameObjects.Shape;
    if (side === "emp") {
      shape = this.scene.add.rectangle(origin.x, origin.y, s, s, COLORS.emp);
    } else {
      shape = this.scene.add.triangle(origin.x, origin.y, 0, s, s / 2, 0, s, s, COLORS.cjp);
    }
    this.group.add(shape);
    const body = shape.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(s, s);

    const base = Phaser.Math.Angle.Between(origin.x, origin.y, target.x, target.y);
    const spread = Phaser.Math.DegToRad(PROJECTILE.spreadDeg);
    const angle = base + Phaser.Math.FloatBetween(-spread, spread);
    const speed = PROJECTILE.speed * Phaser.Math.FloatBetween(0.85, 1.2);
    this.scene.physics.velocityFromRotation(angle, speed, body.velocity);
    shape.setData("side", side as Side);
  }
}
