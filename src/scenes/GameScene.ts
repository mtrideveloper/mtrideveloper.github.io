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
import { RoundedButton } from '../components/RoundedButton';

const BAR_HEIGHT = 38; // Chiều cao đồng bộ cho cả HUD và nút Thoát
const CORNER_RADIUS = 8; // Bán kính bo góc đồng bộ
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

    // Trạng thái đếm ngược
    private isCountingDown = true;
    private countdownTimer?: Phaser.Time.TimerEvent;

    constructor() {
        super('GameScene');
    }

    init(data: GameSetupData): void {
        this.problems = data?.problems?.length
            ? data.problems
            : [{ id: 'demo', label: 'Demo', icon: '😡', discomfort: 5 }];
        this.weaponType = data?.weapon ?? 'egg';
        this.balls = [];
        this.isCountingDown = true;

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

        // Khởi tạo thanh phần thưởng và nút Thoát (bo góc đồng bộ)
        this.createEmojiHud(width, height, isMobile);
        this.createExitButton(width);

        // Bắt đầu modal đếm ngược 3 giây
        this.startCountdownModal(width, height);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.gesture.destroy();
            this.countdownTimer?.destroy();
        });
    }

    update(): void {
        if (this.isCountingDown) {
            this.gesture.consumeSliceSegment();
            return;
        }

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

    //#region Modal đếm ngược

    private startCountdownModal(width: number, height: number): void {
        const blocker = this.add
            .rectangle(0, 0, width, height, 0x000000, 0.45)
            .setOrigin(0, 0)
            .setDepth(2000)
            .setInteractive();

        const countText = this.add
            .text(width / 2, height / 2, '3', {
                fontSize: '84px',
                color: '#f1c40f',
                fontFamily: 'Segoe UI, sans-serif',
                fontStyle: 'bold',
                stroke: '#000000',
                strokeThickness: 8,
            })
            .setOrigin(0.5)
            .setDepth(2001);

        let remaining = 3;

        const animateStep = () => {
            countText.setScale(0.4);
            countText.setAlpha(0);

            this.tweens.add({
                targets: countText,
                scale: 1.2,
                alpha: 1,
                duration: 250,
                ease: 'Back.easeOut',
                onComplete: () => {
                    this.tweens.add({
                        targets: countText,
                        scale: 1,
                        alpha: 0.8,
                        duration: 600,
                    });
                },
            });
        };

        animateStep();

        this.countdownTimer = this.time.addEvent({
            delay: 1000,
            repeat: 3,
            callback: () => {
                remaining--;
                if (remaining > 0) {
                    countText.setText(String(remaining));
                    animateStep();
                } else if (remaining === 0) {
                    countText.setText('DZÔ!!');
                    countText.setColor('#2ecc71');
                    animateStep();
                } else {
                    blocker.destroy();
                    countText.destroy();
                    this.isCountingDown = false;
                    this.launchBallsRandomly();
                }
            },
        });
    }

    private launchBallsRandomly(): void {
        this.balls.forEach((ball) => {
            const angle = Math.random() * Math.PI * 2;
            const speed = Phaser.Math.Between(450, 700);
            ball.body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
        });
    }

    //#region Tương tác

    private handleTap(x: number, y: number): void {
        if (this.isCountingDown) return;

        this.weapon.swing();
        for (const ball of this.balls) {
            const dist = Phaser.Math.Distance.Between(x, y, ball.x, ball.y);
            if (dist <= ball.radius + this.weapon.stats.hitRadius) {
                this.hitBall(ball, () => ball.applyImpulseFromPoint(x, y, this.weapon.stats.power));
            }
        }
    }

    private handleShake(): void {
        if (this.isCountingDown) return;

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

    //#region UI HUD & Nút Thoát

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
            totalW = 390;
            startX = 12;
            startY = TOP_MARGIN;
        }

        // Nền bo góc đồng bộ CORNER_RADIUS
        const bg = this.add.graphics();
        bg.fillStyle(0x000000, 0.5);
        bg.fillRoundedRect(0, 0, totalW, BAR_HEIGHT, CORNER_RADIUS);
        bg.lineStyle(1.5, 0xffffff, 0.2);
        bg.strokeRoundedRect(0, 0, totalW, BAR_HEIGHT, CORNER_RADIUS);

        this.hudContainer = this.add.container(startX, startY).setDepth(1001);
        this.hudContainer.add(bg);

        const colWidth = totalW / REWARD_EMOJIS.length;

        REWARD_EMOJIS.forEach((emoji, index) => {
            const centerX = colWidth * index + colWidth / 2;
            const textObj = this.add
                .text(centerX, BAR_HEIGHT / 2, `${emoji} 0`, {
                    fontSize: isMobile ? '12px' : '13px',
                    color: '#ffffff',
                    fontFamily: 'Segoe UI Emoji, Apple Color Emoji, sans-serif',
                    padding: { x: 4, y: 4 }, // Tránh khuyết emoji và số
                })
                .setOrigin(0.5, 0.5);

            this.hudTexts.set(emoji, textObj);
            this.hudContainer.add(textObj);
        });
    }

    private createExitButton(width: number): void {
        const btnWidth = 84;
        // RoundedButton định vị theo tâm container: x = left + width / 2
        const centerX = width - 12 - btnWidth / 2;
        const centerY = TOP_MARGIN + BAR_HEIGHT / 2;

        // Tạo nút thoát
        const exitBtn = new RoundedButton(this, {
            x: centerX,
            y: centerY,
            width: btnWidth,
            height: BAR_HEIGHT,
            radius: CORNER_RADIUS,
            text: '↩ Thoát',
            fontSize: 13,
            textColor: '#ffffff',
            bgColor: 0x000000,
            bgAlpha: 0.5,
            borderColor: 0xffffff,
            borderWidth: 1.5,
            borderAlpha: 0.2,
            onClick: () => this.scene.start('SetupScene'),
        });

        exitBtn.setDepth(2002); // Luôn nằm trên blocker modal (depth 2000)
    }

    private giveReward(x: number, y: number): void {
        const emoji = Phaser.Utils.Array.GetRandom(REWARD_EMOJIS);
        const currentCount = (this.rewardCounts.get(emoji) ?? 0) + 1;
        this.rewardCounts.set(emoji, currentCount);

        const pop = this.add
            .text(x, y - 10, emoji, {
                fontSize: '28px',
                fontFamily: 'Segoe UI Emoji, Apple Color Emoji, sans-serif',
                padding: { x: 6, y: 6 },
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