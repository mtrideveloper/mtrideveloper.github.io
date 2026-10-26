import Phaser from 'phaser';
import { Ball } from '../objects/Ball';
import { Table } from '../objects/Table';
import { WeaponCursor } from '../objects/WeaponCursor';
import { GestureController } from '../actions/GestureController';
import {
    REWARD_EMOJIS,
    type GameSetupData,
    type ProblemData,
    type WeaponType,
} from '../definations/type';

const BAR_HEIGHT = 38; // Chiều cao đồng bộ cho cả 2 component
const TOP_MARGIN = 12;

export class GameScene extends Phaser.Scene {
    private problems: ProblemData[] = [];
    private weaponType: WeaponType = 'egg';
    private balls: Ball[] = [];
    private weapon!: WeaponCursor;
    private gesture!: GestureController;

    private rewardCounts = new Map<string, number>();
    private hudContainer!: Phaser.GameObjects.Container;
    private hudTexts = new Map<string, Phaser.GameObjects.Text>();

    constructor() {
        super('GameScene');
    }

    init(data: GameSetupData): void {
        this.problems = data?.problems?.length
            ? data.problems
            : [{ id: 'demo', label: 'Demo', icon: '😡', discomfort: 5 }];
        this.weaponType = data?.weapon ?? 'egg';
        this.balls = [];

        this.rewardCounts.clear();
        REWARD_EMOJIS.forEach((emoji) => {
            this.rewardCounts.set(emoji, 0);
        });
    }

    create(): void {
        new Table(this);

        const { width, height } = this.scale;
        const isMobile = width < 600;

        const minY = 80;
        const maxY = isMobile ? height - 90 : height - 80;

        this.problems.forEach((problem) => {
            this.balls.push(
                new Ball(this, {
                    x: Phaser.Math.Between(80, width - 80),
                    y: Phaser.Math.Between(minY, maxY),
                    problem,
                })
            );
        });

        this.weapon = new WeaponCursor(this, this.weaponType);

        this.gesture = new GestureController(
            this,
            { bladeColor: 0xffffff, bladeWidth: 5 },
            {
                onTap: (x, y) => this.handleTap(x, y),
                onShake: () => this.handleShake(),
            }
        );

        // Khởi tạo thanh phần thưởng và nút Thoát đồng bộ style & height
        this.createEmojiHud(width, height, isMobile);
        this.createExitButton(width);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.gesture.destroy());
    }

    update(): void {
        this.gesture.update();
        this.weapon.update();

        const segment = this.gesture.consumeSliceSegment();
        if (!segment) return;

        for (const ball of this.balls) {
            const zone = new Phaser.Geom.Circle(
                ball.x,
                ball.y,
                ball.radius + this.weapon.stats.hitRadius * 0.5
            );
            if (Phaser.Geom.Intersects.LineToCircle(segment, zone)) {
                this.hitBall(ball, () =>
                    ball.applySliceImpulseAtContact(segment, this.weapon.stats.power)
                );
            }
        }
    }

    // ---------------- Tương tác ----------------

    private handleTap(x: number, y: number): void {
        this.weapon.swing();
        for (const ball of this.balls) {
            const dist = Phaser.Math.Distance.Between(x, y, ball.x, ball.y);
            if (dist <= ball.radius + this.weapon.stats.hitRadius) {
                this.hitBall(ball, () => ball.applyImpulseFromPoint(x, y, this.weapon.stats.power));
            }
        }
    }

    private handleShake(): void {
        this.cameras.main.shake(250, 0.01);
        for (const ball of this.balls) {
            this.hitBall(ball, () => {
                const a = Math.random() * Math.PI * 2;
                ball.body.setVelocity(Math.cos(a) * 700, Math.sin(a) * 700);
            });
        }
    }

    private hitBall(ball: Ball, applyForce: () => void): void {
        const now = this.time.now;
        if (now - ball.lastHitTime < 180) return;
        ball.lastHitTime = now;

        applyForce();
        ball.registerHit();
        this.weapon.swing();
        this.giveReward(ball.x, ball.y);
    }

    // ---------------- UI HUD & Nút Thoát ----------------

    private createEmojiHud(width: number, height: number, isMobile: boolean): void {
        this.hudTexts.clear();

        let startX = 0;
        let startY = 0;
        let totalW = 0;

        if (isMobile) {
            totalW = width - 24;
            startX = 12;
            startY = height - BAR_HEIGHT - 12;
        } else {
            totalW = 390; // Độ rộng chuẩn cho 7 emoji trên Desktop
            startX = 12;
            startY = TOP_MARGIN;
        }

        const bg = this.add
            .rectangle(0, 0, totalW, BAR_HEIGHT, 0x000000, 0.5)
            .setOrigin(0, 0)
            .setStrokeStyle(1, 0xffffff, 0.2);

        this.hudContainer = this.add.container(startX, startY).setDepth(1001);
        this.hudContainer.add(bg);

        // Chia đều các cột và căn giữa tâm mỗi cột
        const colWidth = totalW / REWARD_EMOJIS.length;

        REWARD_EMOJIS.forEach((emoji, index) => {
            const centerX = colWidth * index + colWidth / 2;
            const textObj = this.add
                .text(centerX, BAR_HEIGHT / 2, `${emoji} 0`, {
                    fontSize: isMobile ? '12px' : '13px',
                    color: '#ffffff',
                    fontFamily: 'Segoe UI Emoji, Apple Color Emoji, sans-serif',
                })
                .setOrigin(0.5, 0.5); // Căn giữa tuyệt đối trong từng cột

            this.hudTexts.set(emoji, textObj);
            this.hudContainer.add(textObj);
        });
    }

    private createExitButton(width: number): void {
        const btnWidth = 84;
        const btnX = width - btnWidth - 12;
        const btnY = TOP_MARGIN;

        const btnBg = this.add
            .rectangle(0, 0, btnWidth, BAR_HEIGHT, 0x000000, 0.5)
            .setOrigin(0, 0)
            .setStrokeStyle(1, 0xffffff, 0.2)
            .setInteractive({ useHandCursor: true });

        const btnText = this.add
            .text(btnWidth / 2, BAR_HEIGHT / 2, '↩️ Thoát', {
                fontSize: '13px',
                color: '#ffffff',
                fontFamily: 'Segoe UI, sans-serif',
            })
            .setOrigin(0.5, 0.5);

        btnBg.on('pointerdown', () => this.scene.start('SetupScene'));

        btnBg.on('pointerover', () => {
            btnBg.setFillStyle(0x2c3e50, 0.8);
        });
        btnBg.on('pointerout', () => {
            btnBg.setFillStyle(0x000000, 0.5);
        });

        this.add.container(btnX, btnY, [btnBg, btnText]).setDepth(1001);
    }

    private giveReward(x: number, y: number): void {
        const emoji = Phaser.Utils.Array.GetRandom(REWARD_EMOJIS);
        const currentCount = (this.rewardCounts.get(emoji) ?? 0) + 1;
        this.rewardCounts.set(emoji, currentCount);

        const pop = this.add
            .text(x, y - 10, emoji, {
                fontSize: '28px',
                fontFamily: 'Segoe UI Emoji, Apple Color Emoji, sans-serif',
            })
            .setOrigin(0.5)
            .setDepth(1002);

        const targetText = this.hudTexts.get(emoji);
        const targetWorldX = targetText
            ? this.hudContainer.x + targetText.x
            : this.hudContainer.x;
        const targetWorldY = targetText
            ? this.hudContainer.y + targetText.y
            : this.hudContainer.y;

        this.tweens.add({
            targets: pop,
            y: y - 35,
            duration: 180,
            ease: 'Back.easeOut',
            onComplete: () => {
                this.tweens.add({
                    targets: pop,
                    x: targetWorldX,
                    y: targetWorldY,
                    scale: 0.5,
                    alpha: 0.8,
                    duration: 450,
                    ease: 'Cubic.easeIn',
                    onComplete: () => {
                        pop.destroy();
                        this.refreshEmojiHudItem(emoji);
                    },
                });
            },
        });
    }

    private refreshEmojiHudItem(emoji: string): void {
        const textObj = this.hudTexts.get(emoji);
        if (!textObj) return;

        const count = this.rewardCounts.get(emoji) ?? 0;
        textObj.setText(`${emoji} ${count}`);

        this.tweens.killTweensOf(textObj);
        textObj.setScale(1);
        this.tweens.add({
            targets: textObj,
            scale: 1.25,
            duration: 90,
            yoyo: true,
            ease: 'Quad.easeInOut',
        });
    }
}