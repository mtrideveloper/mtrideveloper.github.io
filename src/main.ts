import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import { SetupScene } from './scenes/SetupScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  render: {
    antialias: true,              // Khử răng cưa cho vector/shapes/text
    antialiasGL: true,
    pixelArt: false,              // Giữ false nếu không dùng pixel art
    roundPixels: true,            // Làm tròn tọa độ vẽ để tránh rendering nửa pixel gây mờ
  },
  parent: 'game-container',
  // including desktop, tablet and mobile
  // scale: {
  //   mode: Phaser.Scale.RESIZE,
  //   autoCenter: Phaser.Scale.CENTER_BOTH,
  //   max: {
  //     width: 450 * 1.5,
  //     height: 800 * 1.5
  //   }
  // },
  // only mobile
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 360,   // hoặc 390 / 400
    height: 800,  // hoặc 844 / 890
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