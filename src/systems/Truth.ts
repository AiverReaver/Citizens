import Phaser from "phaser";
import { ROAD, COLORS, TRUTH } from "../config/constants";

// Truth pickups (yellow diamonds) scattered ahead in the road. Collecting them
// charges your Vote — a cosmetic bonus; reaching the booth casts a vote regardless.
export default class Truth {
  readonly group: Phaser.Physics.Arcade.Group;

  private scene: Phaser.Scene;
  private getSpawnY: () => number;
  private timer?: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene, getSpawnY: () => number) {
    this.scene = scene;
    this.getSpawnY = getSpawnY;
    this.group = scene.physics.add.group();
  }

  start(): void {
    this.timer = this.scene.time.addEvent({
      delay: TRUTH.spawnIntervalMs,
      loop: true,
      callback: () => this.spawn(),
    });
  }

  stop(): void {
    this.timer?.remove();
    this.timer = undefined;
  }

  cull(belowY: number): void {
    for (const obj of this.group.getChildren()) {
      const go = obj as Phaser.GameObjects.Shape;
      if (go.y > belowY) go.destroy();
    }
  }

  private spawn(): void {
    const s = TRUTH.size;
    const x = Phaser.Math.Between(ROAD.left + s * 2, ROAD.right - s * 2);
    const y = this.getSpawnY();

    const diamond = this.scene.add.rectangle(x, y, s, s, COLORS.truth);
    diamond.setAngle(45);
    this.group.add(diamond);
    const body = diamond.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(s * 0.7);

    this.scene.tweens.add({
      targets: diamond,
      scale: 1.25,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
  }
}
