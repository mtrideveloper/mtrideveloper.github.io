import Phaser from 'phaser';

export interface GestureCallbacks {
    onTap?: (x: number, y: number) => void;
    onShake?: () => void;
}

export interface BladeConfig {
    bladeColor?: number;      // Màu vệt chém
    bladeWidth?: number;      // Độ dày nét chém
    fadeDuration?: number;    // Thời gian tồn tại của vệt (ms)
    minSliceSpeed?: number;   // Tốc độ tối thiểu để tính là nhát chém (px/s)
}

interface BladePoint {
    x: number;
    y: number;
    time: number;
}

export class GestureController {
    private scene: Phaser.Scene;
    private graphics: Phaser.GameObjects.Graphics;
    private points: BladePoint[] = [];
    private isSwiping = false;
    private lastSliceSegment: Phaser.Geom.Line | null = null;
    private callbacks: GestureCallbacks;

    // Cấu hình blade
    private readonly bladeColor: number;
    private readonly bladeWidth: number;
    private readonly fadeDuration: number;
    private readonly minSliceSpeed: number;

    // Tap
    private readonly maxTapDuration = 250;
    private startX = 0;
    private startY = 0;
    private startTime = 0;

    // Shake (đơn giản)
    private lastShakeTime = 0;
    private readonly shakeThreshold = 15;        // Ngưỡng gia tốc (có thể điều chỉnh)
    private readonly shakeCooldown = 800;        // Chống spam (ms)
    private readonly onDeviceMotion: (event: DeviceMotionEvent) => void;

    constructor(
        scene: Phaser.Scene,
        config: BladeConfig = {},
        callbacks: GestureCallbacks = {}
    ) {
        this.scene = scene;
        this.bladeColor = config.bladeColor ?? 0xffffff;
        this.bladeWidth = config.bladeWidth ?? 6;
        this.fadeDuration = config.fadeDuration ?? 150;
        this.minSliceSpeed = config.minSliceSpeed ?? 400;
        this.callbacks = callbacks;

        this.graphics = this.scene.add.graphics();
        this.graphics.setDepth(999);

        // Bind để có thể removeEventListener đúng
        this.onDeviceMotion = this.handleDeviceMotion.bind(this);

        this.initPointerEvents();
        this.initShakeDetection();
    }

    // ====================== POINTER (TAP + SLICE) ======================

    private initPointerEvents(): void {
        this.scene.input.on('pointerdown', this.onPointerDown, this);
        this.scene.input.on('pointermove', this.onPointerMove, this);
        this.scene.input.on('pointerup', this.onPointerUp, this);
    }

    private onPointerDown(pointer: Phaser.Input.Pointer): void {
        this.startX = pointer.x;
        this.startY = pointer.y;
        this.startTime = Date.now();

        this.isSwiping = true;
        this.points = [{ x: pointer.x, y: pointer.y, time: Date.now() }];
    }

    private onPointerMove(pointer: Phaser.Input.Pointer): void {
        if (!this.isSwiping) return;

        const now = Date.now();
        const prev = this.points[this.points.length - 1];

        if (prev) {
            const dx = pointer.x - prev.x;
            const dy = pointer.y - prev.y;
            const dt = (now - prev.time) / 1000;
            const distance = Math.hypot(dx, dy);

            if (dt > 0 && distance / dt >= this.minSliceSpeed) {
                this.lastSliceSegment = new Phaser.Geom.Line(
                    prev.x, prev.y,
                    pointer.x, pointer.y
                );
            } else {
                this.lastSliceSegment = null;
            }
        }

        this.points.push({ x: pointer.x, y: pointer.y, time: now });
    }

    private onPointerUp(pointer: Phaser.Input.Pointer): void {
        this.isSwiping = false;
        this.lastSliceSegment = null;

        const deltaX = pointer.x - this.startX;
        const deltaY = pointer.y - this.startY;
        const deltaTime = Date.now() - this.startTime;
        const distance = Math.hypot(deltaX, deltaY);

        // Tap
        if (deltaTime <= this.maxTapDuration && distance < 10) {
            this.callbacks.onTap?.(pointer.x, pointer.y);
        }
    }

    // ====================== SHAKE (đơn giản) ======================

    private initShakeDetection(): void {
        // Chỉ chạy trên thiết bị hỗ trợ
        if (typeof window !== 'undefined' && 'DeviceMotionEvent' in window) {
            // iOS 13+ cần xin quyền
            // @ts-ignore
            if (typeof DeviceMotionEvent.requestPermission === 'function') {
                // @ts-ignore
                DeviceMotionEvent.requestPermission()
                    .then((permission: string) => {
                        if (permission === 'granted') {
                            window.addEventListener('devicemotion', this.onDeviceMotion);
                        }
                    })
                    .catch(() => {
                        // Người dùng từ chối → bỏ qua
                    });
            } else {
                // Android / browser khác
                window.addEventListener('devicemotion', this.onDeviceMotion);
            }
        }
    }

    private handleDeviceMotion(event: DeviceMotionEvent): void {
        const acc = event.accelerationIncludingGravity;
        if (!acc || acc.x == null || acc.y == null || acc.z == null) return;

        // Tổng gia tốc (độ lớn vector)
        const magnitude = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);

        const now = Date.now();

        // Nếu vượt ngưỡng và đã hết cooldown → coi là lắc
        if (magnitude > this.shakeThreshold && now - this.lastShakeTime > this.shakeCooldown) {
            this.lastShakeTime = now;
            this.callbacks.onShake?.();
        }
    }

    // ====================== PUBLIC API ======================

    /**
     * Gọi mỗi frame trong Scene.update()
     */
    public update(): void {
        this.graphics.clear();
        const now = Date.now();

        // Xóa điểm đã hết hạn
        this.points = this.points.filter((p) => now - p.time < this.fadeDuration);

        if (this.points.length < 2) {
            this.lastSliceSegment = null;
            return;
        }

        // Vẽ vệt chém mờ dần
        for (let i = 0; i < this.points.length - 1; i++) {
            const p1 = this.points[i];
            const p2 = this.points[i + 1];

            const age = now - p1.time;
            const alpha = Phaser.Math.Clamp(1 - age / this.fadeDuration, 0, 1);
            const width = this.bladeWidth * alpha;

            this.graphics.lineStyle(width, this.bladeColor, alpha);
            this.graphics.lineBetween(p1.x, p1.y, p2.x, p2.y);
        }
    }

    public getCurrentSliceSegment(): Phaser.Geom.Line | null {
        return this.lastSliceSegment;
    }

    /**
     * Kiểm tra nhát chém hiện tại có cắt qua object hay không
     */
    public checkSliceHit(target: Phaser.GameObjects.Components.GetBounds): boolean {
        if (!this.lastSliceSegment) return false;
        const bounds = target.getBounds();
        return Phaser.Geom.Intersects.LineToRectangle(this.lastSliceSegment, bounds);
    }

    public destroy(): void {
        // Hủy pointer events
        this.scene.input.off('pointerdown', this.onPointerDown, this);
        this.scene.input.off('pointermove', this.onPointerMove, this);
        this.scene.input.off('pointerup', this.onPointerUp, this);

        // Hủy shake listener
        window.removeEventListener('devicemotion', this.onDeviceMotion);

        this.graphics.destroy();
        this.points = [];
        this.lastSliceSegment = null;
    }

    public consumeSliceSegment(): Phaser.Geom.Line | null {
        const seg = this.lastSliceSegment;
        this.lastSliceSegment = null;
        return seg;
    }
}