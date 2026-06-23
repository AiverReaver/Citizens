import Phaser from "phaser";
import { GAME } from "./config/constants";
import BootScene from "./scenes/BootScene";
import ArenaScene from "./scenes/ArenaScene";
import UIScene from "./scenes/UIScene";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: GAME.bgColor,
  width: GAME.width,
  height: GAME.height,
  pixelArt: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: "arcade",
    arcade: {
      debug: false,
    },
  },
  scene: [BootScene, ArenaScene, UIScene],
};

const game = new Phaser.Game(config);

// Expose for debugging/inspection in dev.
if (import.meta.env.DEV) {
  (window as unknown as { game: Phaser.Game }).game = game;
}
