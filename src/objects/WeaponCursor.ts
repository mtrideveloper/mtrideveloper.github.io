import Phaser from 'phaser';
import type { WeaponStats, WeaponType } from '../definations/type';

// Vite phục vụ thư mục public/ ở gốc: public/assets/x.png → /assets/x.png
const asset = (file: string) => `${import.meta.env.BASE_URL}assets/${file}`;

// WeaponType cần đúng 3 giá trị: 'broom' | 'egg' | 'flipflop'
export const WEAPONS: Record<WeaponType, WeaponStats> = {
    broom: {
        name: 'Broom',
        imageKey: 'weapon-broom',
        imagePath: asset('broom.png'),
        size: 150,
        origin: { x: 0.5, y: 0.9 },
        power: 1.0,
        damage: 2,
        hitRadius: 42,
    },
    egg: {
        name: 'Egg',
        imageKey: 'weapon-egg',
        imagePath: asset('egg.png'),
        size: 64,
        origin: { x: 0.5, y: 0.5 },
        power: 1.2,
        damage: 2.5,
        hitRadius: 26,
    },
    flipflop: {
        name: 'Flip-flop',
        imageKey: 'weapon-flipflop',
        imagePath: asset('slipper.png'),
        size: 100,
        origin: { x: 0.5, y: 0.75 },
        power: 0.9,
        damage: 2.5,
        hitRadius: 24,
    },
};

/** Gọi trong preload() của scene đầu tiên. Texture dùng chung cho mọi scene. */
export function preloadWeaponImages(scene: Phaser.Scene): void {
    Object.values(WEAPONS).forEach((w) => {
        if (!scene.textures.exists(w.imageKey)) scene.load.image(w.imageKey, w.imagePath);
    });
}

/**
 * Thay con trỏ chuột bằng ảnh vũ khí đã chọn.
 * Vũ khí bám theo pointer và có animation vung khi đánh.
 */
export class WeaponCursor {
    public readonly stats: WeaponStats;
    private sprite: Phaser.GameObjects.Image;
    private scene: Phaser.Scene;
    private swinging = false;

    constructor(scene: Phaser.Scene, type: WeaponType) {
        this.scene = scene;
        this.stats = WEAPONS[type];

        scene.input.setDefaultCursor('none');   // Ẩn con trỏ hệ thống

        this.sprite = scene.add
            .image(0, 0, this.stats.imageKey)
            .setOrigin(this.stats.origin.x, this.stats.origin.y)
            .setDepth(1000)
            .setAngle(-25);

        // Giữ đúng tỉ lệ ảnh, cạnh dài nhất = size
        this.sprite.setScale(this.stats.size / Math.max(this.sprite.width, this.sprite.height));

        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    }

    public update(): void {
        const p = this.scene.input.activePointer;
        // Trên cảm ứng chỉ hiện khi đang chạm
        this.sprite.setVisible(!p.wasTouch || p.isDown);
        this.sprite.setPosition(p.x, p.y);
    }

    public swing(): void {
        if (this.swinging) return;
        this.swinging = true;
        this.scene.tweens.add({
            targets: this.sprite,
            angle: { from: -25, to: 45 },
            duration: 90,
            yoyo: true,
            onComplete: () => {
                this.sprite.setAngle(-25);
                this.swinging = false;
            },
        });
    }

    public destroy(): void {
        this.scene.input.setDefaultCursor('default');
        this.sprite.destroy();
    }
}