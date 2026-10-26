import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import { SetupScene } from './scenes/SetupScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    // Kích thước 9:16 (design resolution)
    // width: 450, 
    // height: 800,
    max: {
      width: 450 * 1.5,
      height: 800 * 1.5
    }
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 900 },
      debug: false
    }
  },
  dom: { createContainer: true },
  scene: [SetupScene, GameScene] // Setup trước
};

new Phaser.Game(config);