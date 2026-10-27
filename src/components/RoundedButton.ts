import Phaser from 'phaser';

export interface RoundedButtonConfig {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    radius?: number;
    text: string;
    fontSize?: number;
    textColor?: string;
    bgColor?: number;
    bgAlpha?: number;
    borderColor?: number;
    borderWidth?: number;
    borderAlpha?: number;
    paddingX?: number;
    onClick?: () => void;
}

export class RoundedButton extends Phaser.GameObjects.Container {
    private bg: Phaser.GameObjects.Graphics;
    private label: Phaser.GameObjects.Text;
    private hitZone: Phaser.GameObjects.Zone;

    private btnWidth: number;
    private btnHeight: number;
    private radius: number;
    private bgColor: number;
    private bgAlpha: number;
    private borderColor?: number;
    private borderWidth: number;
    private borderAlpha: number;

    constructor(scene: Phaser.Scene, config: RoundedButtonConfig) {
        super(scene, config.x, config.y);

        this.radius = config.radius ?? 8;
        this.bgColor = config.bgColor ?? 0x2980b9;
        this.bgAlpha = config.bgAlpha ?? 1;
        this.borderColor = config.borderColor;
        this.borderWidth = config.borderWidth ?? 1.5;
        this.borderAlpha = config.borderAlpha ?? 0.8;

        // 1. Text hiển thị
        this.label = scene.add
            .text(0, 0, config.text, {
                fontSize: `${config.fontSize ?? 14}px`,
                color: config.textColor ?? '#ffffff',
                fontFamily: 'Segoe UI, sans-serif',
                fontStyle: 'bold',
            })
            .setOrigin(0.5);

        // 2. Tính toán Width/Height nếu không truyền cố định (tự động co dãn theo chữ)
        const padX = config.paddingX ?? 16;
        this.btnWidth = config.width ?? this.label.width + padX * 2;
        this.btnHeight = config.height ?? 38;

        // 3. Nền bo góc bằng Graphics
        this.bg = scene.add.graphics();
        this.drawBackground(this.bgColor, this.bgAlpha);

        // 4. HitZone nhận sự kiện click
        this.hitZone = scene.add
            .zone(0, 0, this.btnWidth, this.btnHeight)
            .setInteractive({ useHandCursor: true });

        this.add([this.bg, this.label, this.hitZone]);
        scene.add.existing(this);

        if (config.onClick) {
            this.hitZone.on('pointerdown', config.onClick);
        }

        // Hiệu ứng hover cơ bản
        this.hitZone.on('pointerover', () => {
            this.setAlpha(0.85);
        });
        this.hitZone.on('pointerout', () => {
            this.setAlpha(1);
        });
    }

    private drawBackground(fillColor: number, fillAlpha: number): void {
        this.bg.clear();
        this.bg.fillStyle(fillColor, fillAlpha);
        this.bg.fillRoundedRect(
            -this.btnWidth / 2,
            -this.btnHeight / 2,
            this.btnWidth,
            this.btnHeight,
            this.radius
        );

        if (this.borderColor !== undefined) {
            this.bg.lineStyle(this.borderWidth, this.borderColor, this.borderAlpha);
            this.bg.strokeRoundedRect(
                -this.btnWidth / 2,
                -this.btnHeight / 2,
                this.btnWidth,
                this.btnHeight,
                this.radius
            );
        }
    }

    /** Cập nhật nội dung chữ và tự vẽ lại kích thước nếu cần */
    public setText(text: string): this {
        this.label.setText(text);
        return this;
    }

    /** Cập nhật màu nền linh hoạt */
    public setBackgroundColor(color: number, alpha = 1): this {
        this.bgColor = color;
        this.bgAlpha = alpha;
        this.drawBackground(color, alpha);
        return this;
    }

    /** Bật/Tắt tương tác */
    public setDisabled(disabled: boolean): this {
        if (disabled) {
            this.hitZone.disableInteractive();
            this.setAlpha(0.5);
        } else {
            this.hitZone.setInteractive({ useHandCursor: true });
            this.setAlpha(1);
        }
        return this;
    }
}