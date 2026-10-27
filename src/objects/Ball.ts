import Phaser from 'phaser';
import type { ProblemData } from '../definations/type';

export interface BallConfig {
    x: number;
    y: number;
    problem?: ProblemData;   // Dữ liệu từ SetupScene
    radius?: number;         // Mặc định tính theo discomfort
    color?: number;          // Mặc định tính theo discomfort
    bounce?: number;
    drag?: number;
    maxSpeed?: number;
}

/**
 * Bi = một "vấn đề". Vật lý (nảy, ma sát, va chạm mép) giữ nguyên.
 * Mức khó chịu chỉ quyết định kích thước, màu và độ nặng.
 * Hình hiển thị: ảnh người chơi tải lên (problem.imageKey) hoặc emoji mặc định 😡.
 */
export class Ball extends Phaser.GameObjects.Arc {
    declare public body: Phaser.Physics.Arcade.Body;

    public readonly problem?: ProblemData;
    public lastHitTime = 0;

    private readonly maxSpeed: number;
    /** Vấn đề càng khó chịu càng nặng → khó đẩy đi xa */
    private readonly heaviness: number;

    /** Ảnh tải lên hoặc emoji — cùng được căn giữa và đi theo bi */
    private icon: Phaser.GameObjects.Text | Phaser.GameObjects.Image;
    private iconBaseScale: number;
    private labelText?: Phaser.GameObjects.Text;

    constructor(scene: Phaser.Scene, config: BallConfig) {
        const { x, y, problem, bounce = 0.95, drag = 40, maxSpeed = 900 } = config;
        const discomfort = Phaser.Math.Clamp(problem?.discomfort ?? 5, 1, 10);
        const radius = config.radius ?? 16 + discomfort * 2.5;
        const color = config.color ?? Ball.colorForDiscomfort(discomfort);

        super(scene, x, y, radius, 0, 360, false, color);

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.problem = problem;
        this.maxSpeed = maxSpeed;
        this.heaviness = 1.5 - discomfort * 0.07;     // 1.43 → 0.8

        this.body.setCircle(radius);
        this.body.setBounce(bounce, bounce);
        this.body.setDrag(drag, drag);
        this.body.setMaxVelocity(maxSpeed, maxSpeed);
        this.body.setCollideWorldBounds(true);
        this.body.onWorldBounds = true;
        this.body.setAllowGravity(false);

        this.setStrokeStyle(3, 0xffffff, 0.8);
        this.setDepth(10);

        // Ảnh tải lên (đã cắt 1:1, bo tròn) hoặc emoji mặc định
        const key = problem?.imageKey;
        if (key && scene.textures.exists(key)) {
            const size = radius * 2 - 4;
            this.icon = scene.add.image(x, y, key).setDisplaySize(size, size).setDepth(11);
        } else {
            this.icon = scene.add
                .text(x, y, problem?.icon ?? '😡', {
                    fontSize: `${Math.round(radius * 1.2)}px`,
                    fontFamily: 'Segoe UI Emoji, Apple Color Emoji, sans-serif',
                    padding: { x: 6, y: 6 }, // Đệm để chống khuyết viền emoji
                })
                .setOrigin(0.5)
                .setDepth(11);
        }
        this.iconBaseScale = this.icon.scaleX;

        if (problem?.label) {
            this.labelText = scene.add
                .text(x, y + radius + 10, problem.label, {
                    fontSize: '13px',
                    color: '#ffffff',
                    backgroundColor: '#00000066',
                    padding: { x: 4, y: 2 },
                })
                .setOrigin(0.5)
                .setDepth(11);
        }
    }

    private static colorForDiscomfort(d: number): number {
        // 1 = xanh lá → 10 = đỏ
        const t = (d - 1) / 9;
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(
            new Phaser.Display.Color(46, 204, 113),
            new Phaser.Display.Color(231, 76, 60),
            100,
            t * 100
        );
        return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
    }

    /** Phaser tự gọi mỗi frame vì object nằm trong updateList */
    preUpdate(): void {
        this.icon.setPosition(this.x, this.y);
        this.labelText?.setPosition(this.x, this.y + this.radius + 10);
    }

    // ---------------- Lực tác động ----------------

    public applySliceImpulse(sliceLine: Phaser.Geom.Line, power = 1): void {
        const dx = sliceLine.x2 - sliceLine.x1;
        const dy = sliceLine.y2 - sliceLine.y1;
        const length = Math.hypot(dx, dy);
        if (length === 0) return;

        const force = 400 * power * this.heaviness;
        this.body.setVelocity((dx / length) * force, (dy / length) * force);
    }

    public applySliceImpulseAtContact(sliceLine: Phaser.Geom.Line, power = 1): void {
        const closest = Phaser.Geom.Line.GetNearestPoint(sliceLine, {
            x: this.x,
            y: this.y,
        } as Phaser.Geom.Point);
        this.applyImpulseFromPoint(closest.x, closest.y, power, sliceLine);
    }

    /** Đẩy bi ra xa khỏi một điểm (dùng cho tap) */
    public applyImpulseFromPoint(
        px: number,
        py: number,
        power = 1,
        fallbackLine?: Phaser.Geom.Line
    ): void {
        const dx = this.x - px;
        const dy = this.y - py;
        const dist = Math.hypot(dx, dy);

        if (dist === 0) {
            if (fallbackLine) this.applySliceImpulse(fallbackLine, power);
            else {
                const a = Math.random() * Math.PI * 2;
                const f = 420 * power * this.heaviness;
                this.body.setVelocity(Math.cos(a) * f, Math.sin(a) * f);
            }
            return;
        }

        const force = 420 * power * this.heaviness;
        this.body.setVelocity((dx / dist) * force, (dy / dist) * force);
    }

    // ---------------- Phản hồi khi bị đánh ----------------

    /** Chỉ là hiệu ứng nảy nhẹ — bi không bao giờ "chết", đập đến khi chán thì thôi */
    public registerHit(): void {
        this.scene.tweens.add({
            targets: this,
            scale: { from: 1.25, to: 1 },
            duration: 120,
        });
        // Ảnh dùng setDisplaySize nên scale gốc khác 1 → tween quanh scale gốc
        this.scene.tweens.add({
            targets: this.icon,
            scale: { from: this.iconBaseScale * 1.25, to: this.iconBaseScale },
            duration: 120,
        });
    }

    public stop(): void {
        this.body.setVelocity(0, 0);
    }

    public isMoving(threshold = 8): boolean {
        return this.body.velocity.length() > threshold;
    }

    destroy(fromScene?: boolean): void {
        this.icon?.destroy();
        this.labelText?.destroy();
        super.destroy(fromScene);
    }
}