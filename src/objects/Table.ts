import Phaser from 'phaser';

export interface TableConfig {
    x?: number;          // Tùy chọn, mặc định 0 nếu lấy full màn hình
    y?: number;
    width?: number;
    height?: number;
    backgroundColor?: number;
}

/**
 * Bàn chơi không viền vật lý.
 * Thiết lập ranh giới va chạm (world bounds) 
 * khớp với kích thước màn hình/bàn.
 */
export class Table {
    public readonly bounds: Phaser.Geom.Rectangle;
    private graphics: Phaser.GameObjects.Graphics;

    constructor(scene: Phaser.Scene, config?: TableConfig) {
        const width = config?.width ?? scene.scale.width;
        const height = config?.height ?? scene.scale.height;
        const x = config?.x ?? 0;
        const y = config?.y ?? 0;
        const bgColor = config?.backgroundColor ?? 0x1a5276;

        this.bounds = new Phaser.Geom.Rectangle(x, y, width, height);

        // Thiết lập ranh giới physics của thế giới khớp với bàn/màn hình
        scene.physics.world.setBounds(x, y, width, height);

        // Vẽ nền bàn
        this.graphics = scene.add.graphics();
        this.graphics.fillStyle(bgColor, 1);
        this.graphics.fillRect(x, y, width, height);
        this.graphics.setDepth(-1);
    }

    /** Kiểm tra một điểm có nằm trong bàn không */
    public contains(x: number, y: number): boolean {
        return this.bounds.contains(x, y);
    }

    public destroy(): void {
        this.graphics.destroy();
    }
}