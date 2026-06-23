import Phaser from "phaser";
import { ROAD, COLORS, POTHOLE } from "../config/constants";

// Potholes scattered along the road. Running over one bogs the Citizen down —
// the road itself is working against you.
export default class Potholes {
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
      delay: POTHOLE.spawnIntervalMs,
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
      const go = obj as Phaser.GameObjects.Ellipse;
      if (go.y > belowY) go.destroy();
    }
  }

  private spawn(): void {
    const size = Phaser.Math.Between(POTHOLE.minSize, POTHOLE.maxSize);
    const x = Phaser.Math.Between(ROAD.left + size / 2, ROAD.right - size / 2);
    const y = this.getSpawnY();

    // A dark crater with a faint rim so it reads as a hole in the road.
    const hole = this.scene.add.ellipse(x, y, size, size * 0.7, COLORS.pothole, 1);
    hole.setStrokeStyle(2, COLORS.roadEdge, 0.8);
    hole.setDepth(-6);
    this.group.add(hole);
    const body = hole.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(size * 0.7, size * 0.5);
  }
}
