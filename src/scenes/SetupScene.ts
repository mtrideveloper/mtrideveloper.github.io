import Phaser from 'phaser';
import { WEAPONS, preloadWeaponImages } from '../objects/WeaponCursor';
import { LEVELS, type GameSetupData, type ProblemData, type WeaponType } from '../definations/type';
import { RoundedButton } from '../components/RoundedButton';

const DEFAULT_ICON = '😡';
const IMAGE_SIZE = 256;
const MAX_FILE_MB = 8;
const IMG_PREFIX = 'problem-img-';
const PREVIEW_KEY = 'problem-preview';
const MAX_PROBLEMS = 10;
const DEFAULT_LEVEL_INDEX = 1;

interface ButtonOptions {
    bg?: string;
    event?: 'pointerdown' | 'pointerup';
    fontSize?: number;
    fixedWidth?: number;
}

function createSquareCanvas(bitmap: ImageBitmap): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = IMAGE_SIZE;
    const ctx = canvas.getContext('2d')!;

    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;

    ctx.beginPath();
    ctx.arc(IMAGE_SIZE / 2, IMAGE_SIZE / 2, IMAGE_SIZE / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, IMAGE_SIZE, IMAGE_SIZE);
    return canvas;
}

function cloneCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d')!.drawImage(src, 0, 0);
    return c;
}

export class SetupScene extends Phaser.Scene {
    private problems: ProblemData[] = [];
    private weapon: WeaponType = 'egg';

    private pendingCanvas: HTMLCanvasElement | null = null;
    private previewImage!: Phaser.GameObjects.Image;
    private previewEmoji!: Phaser.GameObjects.Text;
    private previewSize = 72;
    private fileInput!: HTMLInputElement;

    private previewContainer!: Phaser.GameObjects.Container;
    private hoverOverlay!: Phaser.GameObjects.Arc;
    private hoverText!: Phaser.GameObjects.Text;
    private resetDefaultBtn!: RoundedButton;

    private weaponCards = new Map<WeaponType, Phaser.GameObjects.Rectangle>();
    private input_!: HTMLInputElement;
    private levelSelect!: HTMLSelectElement;

    // Viewport & Scroll
    private listContainer!: Phaser.GameObjects.Container;
    private listMaskGraphics!: Phaser.GameObjects.Graphics;
    private listViewportY = 0;
    private listViewportH = 0;
    private emptyListNotice!: Phaser.GameObjects.Text;
    private addBtn!: RoundedButton;

    // Chiều rộng khung giao diện chuẩn
    private contentWidth = 0;

    private message!: Phaser.GameObjects.Text;
    private starting = false;

    constructor() {
        super('SetupScene');
    }

    preload(): void {
        preloadWeaponImages(this);
    }

    init(): void {
        this.textures
            .getTextureKeys()
            .filter((k) => k.startsWith(IMG_PREFIX) || k === PREVIEW_KEY)
            .forEach((k) => this.textures.remove(k));

        this.problems = [];
        this.weapon = 'egg';
        this.pendingCanvas = null;
        this.weaponCards.clear();
        this.starting = false;
    }

    create(): void {
        const { width: W, height: H } = this.scale;
        this.cameras.main.setBackgroundColor(0x1a5276);

        // Chiều rộng chuẩn (92% màn hình, tối đa 560px để không bị bè trên màn hình PC lớn)
        this.contentWidth = Math.min(Math.round(W * 0.92), 560);

        // Header Title
        this.add
            .text(W / 2, H * 0.04, 'Destroy Your Problems', {
                fontSize: '22px',
                color: '#ffffff',
                fontFamily: 'Segoe UI, sans-serif',
                fontStyle: 'bold',
            })
            .setOrigin(0.5);

        // ---------- 1. Ảnh đại diện cho vấn đề ----------
        const px = W / 2;
        const py = H * 0.125;
        this.previewSize = Math.round(H * 0.095);

        this.fileInput = document.createElement('input');
        this.fileInput.type = 'file';
        this.fileInput.accept = 'image/*';
        this.fileInput.style.display = 'none';
        document.body.appendChild(this.fileInput);
        this.fileInput.addEventListener('change', () => void this.onFileChosen());
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.fileInput.remove());

        const bgCircle = this.add
            .circle(0, 0, this.previewSize / 2, 0x112f45, 0.9)
            .setStrokeStyle(3, 0xffffff, 0.95);

        this.previewEmoji = this.add
            .text(0, 0, DEFAULT_ICON, {
                fontSize: `${Math.round(this.previewSize * 0.55)}px`,
                padding: { x: 8, y: 8 },
            })
            .setOrigin(0.5);

        this.previewImage = this.add.image(0, 0, '__DEFAULT').setVisible(false);

        this.hoverOverlay = this.add
            .circle(0, 0, this.previewSize / 2, 0x000000, 0.6)
            .setVisible(false);

        this.hoverText = this.add
            .text(0, 0, 'Đổi ảnh', {
                fontSize: '13px',
                color: '#ffffff',
                fontFamily: 'Segoe UI, sans-serif',
                fontStyle: 'bold',
            })
            .setOrigin(0.5)
            .setVisible(false);

        const hitArea = this.add
            .circle(0, 0, this.previewSize / 2)
            .setInteractive({ useHandCursor: true });

        this.previewContainer = this.add.container(px, py, [
            bgCircle,
            this.previewImage,
            this.previewEmoji,
            hitArea,
            this.hoverOverlay,
            this.hoverText,
        ]);

        hitArea.on('pointerup', () => this.fileInput.click());
        hitArea.on('pointerover', () => {
            this.hoverOverlay.setVisible(true);
            this.hoverText.setVisible(true);
        });
        hitArea.on('pointerout', () => {
            this.hoverOverlay.setVisible(false);
            this.hoverText.setVisible(false);
        });

        // Nút reset mặc định
        this.resetDefaultBtn = new RoundedButton(this, {
            x: px,
            y: py + this.previewSize / 2 + 18,
            width: 160,
            height: 26,
            radius: 13, // Bo tròn dạng viên thuốc (pill)
            text: '↩ Dùng lại icon mặc định',
            fontSize: 12,
            bgColor: 0x000000,
            bgAlpha: 0.35,
            onClick: () => {
                if (this.pendingCanvas) {
                    this.setPendingImage(null);
                }
            },
        });
        // .setOrigin(0.5)
        // .setAlpha(0.4)
        // .setInteractive({ useHandCursor: true });

        this.resetDefaultBtn.on('pointerdown', () => {
            if (this.pendingCanvas) {
                this.setPendingImage(null);
            }
        });

        // ---------- 2, 3 & 4. Form Nhập vấn đề (Layout chuẩn khoảng cách) ----------
        const fieldHeight = 40;
        const fieldStyle =
            `width:${this.contentWidth}px;height:${fieldHeight}px;font-size:15px;` +
            'padding:0 14px;border-radius:8px;border:1px solid #cfd8dc;box-sizing:border-box;' +
            'background:#ffffff;color:#212121;outline:none;font-family:Segoe UI, sans-serif;';

        // Điểm neo bắt đầu form
        const formStartY = Math.round(H * 0.25);
        const gapField = 12; // Khoảng cách giữa Input và Select (12px)
        const gapButton = 16; // Khoảng cách từ Select đến Nút Thêm (16px)

        // 1. Ô Nhập vấn đề
        const inputY = formStartY;
        const dom = this.add.dom(W / 2, inputY, 'input', fieldStyle);
        this.input_ = dom.node as HTMLInputElement;
        this.input_.placeholder = 'Nhập vấn đề (stress, deadline, sếp...)';
        this.input_.maxLength = 30;

        // 2. Select Mức khó chịu
        const selectY = inputY + fieldHeight + gapField;
        const selectDom = this.add.dom(W / 2, selectY, 'select', fieldStyle + 'cursor:pointer;');
        this.levelSelect = selectDom.node as HTMLSelectElement;
        LEVELS.forEach((l) => this.levelSelect.add(new Option(l.label, String(l.value))));
        this.levelSelect.selectedIndex = DEFAULT_LEVEL_INDEX;

        // 3. Nút Thêm vấn đề
        const addBtnY = selectY + fieldHeight + gapButton;
        this.addBtn = new RoundedButton(this, {
            x: W / 2,
            y: addBtnY,
            width: Math.min(this.contentWidth, 260),
            height: 40,
            radius: 8,
            text: '+ Thêm vấn đề',
            bgColor: 0x2980b9,
            onClick: () => this.addProblem(),
        });

        // ---------- Vùng cuộn danh sách (Scroll Viewport) ----------
        // Bắt đầu ngay dưới nút Thêm 20px
        this.listViewportY = addBtnY + 20 + 20; // addBtn.height / 2 + margin (20px)

        // Giới hạn chiều cao danh sách tới phần tiêu đề "Chọn vũ khí" (ở H * 0.69)
        const weaponTitleY = H * 0.69;
        this.listViewportH = Math.max(80, weaponTitleY - this.listViewportY - 15);

        this.listMaskGraphics = this.make.graphics();
        this.listMaskGraphics.fillRect(0, this.listViewportY, W, this.listViewportH);
        const mask = new Phaser.Display.Masks.GeometryMask(this, this.listMaskGraphics);

        this.listContainer = this.add.container(0, this.listViewportY);
        this.listContainer.setMask(mask);

        this.emptyListNotice = this.add
            .text(W / 2, this.listViewportY + this.listViewportH / 2, 'Chưa có vấn đề nào được thêm', {
                fontSize: '13px',
                color: '#ffffff80',
                fontFamily: 'Segoe UI, sans-serif',
            })
            .setOrigin(0.5);

        this.setupListScroll(W);

        // ---------- 5. Chọn vũ khí ----------
        this.add
            .text(W / 2, H * 0.69, 'Chọn vũ khí', {
                fontSize: '17px',
                color: '#ffffff',
                fontFamily: 'Segoe UI, sans-serif',
                fontStyle: 'bold',
            })
            .setOrigin(0.5);

        // Chia đều 3 cột vũ khí khớp hoàn toàn với contentWidth
        const weaponKeys = Object.keys(WEAPONS) as WeaponType[];
        const gap = 12;
        const totalGap = gap * (weaponKeys.length - 1);
        const cardWidth = (this.contentWidth - totalGap) / weaponKeys.length;
        const cardHeight = H * 0.115;
        const startX = W / 2 - this.contentWidth / 2 + cardWidth / 2;
        const cardY = H * 0.775;

        weaponKeys.forEach((type, i) => {
            const stats = WEAPONS[type];
            const x = startX + i * (cardWidth + gap);

            const card = this.add
                .rectangle(x, cardY, cardWidth, cardHeight, 0x0f344d, 0.85)
                .setStrokeStyle(1, 0x2c5270)
                .setInteractive({ useHandCursor: true });

            const img = this.add.image(x, cardY - 8, stats.imageKey);
            img.setScale((H * 0.07) / Math.max(img.width, img.height));

            this.add
                .text(x, cardY + cardHeight * 0.32, stats.name, {
                    fontSize: '12px',
                    color: '#ffffff',
                    fontFamily: 'Segoe UI, sans-serif',
                })
                .setOrigin(0.5);

            card.on('pointerdown', () => {
                this.weapon = type;
                this.refreshWeaponSelection();
            });
            this.weaponCards.set(type, card);
        });
        this.refreshWeaponSelection();

        // ---------- 6. Bắt đầu ----------
        this.makeButton(W / 2, H * 0.93, 'Dzô!!', () => void this.startGame(), {
            bg: '#27ae60',
            fontSize: 18,
            fixedWidth: Math.min(this.contentWidth, 240),
        });

        this.message = this.add
            .text(W / 2, H * 0.875, '', {
                fontSize: '14px',
                color: '#ffeaa7',
                fontFamily: 'Segoe UI, sans-serif',
                stroke: '#000000',
                strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setAlpha(0);

        this.refreshList();
    }

    private setupListScroll(W: number): void {
        this.input.on(
            'wheel',
            (
                pointer: Phaser.Input.Pointer,
                _gameObjects: unknown[],
                _deltaX: number,
                deltaY: number
            ) => {
                if (
                    pointer.y >= this.listViewportY &&
                    pointer.y <= this.listViewportY + this.listViewportH
                ) {
                    this.scrollList(deltaY * 0.4);
                }
            }
        );

        let isDragging = false;
        let startY = 0;

        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (
                pointer.y >= this.listViewportY &&
                pointer.y <= this.listViewportY + this.listViewportH
            ) {
                isDragging = true;
                startY = pointer.y;
            }
        });

        this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            if (!isDragging) return;
            const deltaY = pointer.y - startY;
            startY = pointer.y;
            this.scrollList(-deltaY);
        });

        const stopDrag = () => {
            isDragging = false;
        };
        this.input.on('pointerup', stopDrag);
        this.input.on('pointerupoutside', stopDrag);
    }

    private scrollList(delta: number): void {
        const rowH = 42;
        const totalContentH = this.problems.length * rowH;

        if (totalContentH <= this.listViewportH) {
            this.listContainer.y = this.listViewportY;
            return;
        }

        const minY = this.listViewportY - (totalContentH - this.listViewportH);
        const maxY = this.listViewportY;

        this.listContainer.y = Phaser.Math.Clamp(this.listContainer.y - delta, minY, maxY);
    }

    private async onFileChosen(): Promise<void> {
        const file = this.fileInput.files?.[0];
        this.fileInput.value = '';
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            this.showMessage('Hãy chọn một file ảnh!');
            return;
        }
        if (file.size > MAX_FILE_MB * 1024 * 1024) {
            this.showMessage(`Ảnh quá lớn (tối đa ${MAX_FILE_MB}MB)`);
            return;
        }

        try {
            const bitmap = await createImageBitmap(file);
            const canvas = createSquareCanvas(bitmap);
            bitmap.close();
            this.setPendingImage(canvas);
        } catch {
            this.showMessage('Không đọc được file ảnh này!');
        }
    }

    private setPendingImage(canvas: HTMLCanvasElement | null): void {
        this.pendingCanvas = canvas;

        if (canvas) {
            if (this.textures.exists(PREVIEW_KEY)) this.textures.remove(PREVIEW_KEY);
            this.textures.addCanvas(PREVIEW_KEY, cloneCanvas(canvas));
            this.previewImage
                .setTexture(PREVIEW_KEY)
                .setDisplaySize(this.previewSize, this.previewSize)
                .setVisible(true);
            this.previewEmoji.setVisible(false);
            this.resetDefaultBtn.setAlpha(1);
        } else {
            this.previewImage.setVisible(false);
            this.previewEmoji.setVisible(true);
            this.resetDefaultBtn.setAlpha(0.4);
        }
    }

    private addProblem(): void {
        if (this.problems.length >= MAX_PROBLEMS) return;

        const label = this.input_.value.trim();
        if (!label) {
            this.showMessage('Hãy nhập nội dung vấn đề!');
            return;
        }

        const id = `${Date.now()}-${this.problems.length}`;
        let imageKey: string | undefined;

        if (this.pendingCanvas) {
            imageKey = IMG_PREFIX + id;
            this.textures.addCanvas(imageKey, cloneCanvas(this.pendingCanvas));
        }

        const discomfortValue = Number(this.levelSelect.value);
        // Lấy icon emoji theo mức độ khó chịu đã chọn trong dropdown
        const selectedLevel = LEVELS.find((l) => l.value === discomfortValue);
        const icon = selectedLevel ?
            (selectedLevel.icon ??
                selectedLevel.label.split(' ').pop()) :
            '😠';

        this.problems.push({
            id,
            label,
            icon, // 😒, 😠, 🤬, 😭
            imageKey,
            discomfort: discomfortValue,
        });

        this.input_.value = '';
        this.setPendingImage(null);
        this.refreshList();
    }

    private updateAddButtonState(): void {
        if (this.problems.length >= MAX_PROBLEMS) {
            this.addBtn
                .setText('Đập 10 vấn đề này trước!')
                .setBackgroundColor(0x7f8c8d)
                .setAlpha(0.7)
                .setDisabled(true)
                .disableInteractive();
        } else {
            this.addBtn
                .setText('+ Thêm vấn đề')
                .setBackgroundColor(0x2980b9)
                .setAlpha(1)
                .setDisabled(false)
            // không dùng setInteractive() trực tiếp 
            // vì RoundedButton kế thừa Container
            // .setInteractive({ useHandCursor: true });
        }
    }

    private refreshList(): void {
        this.listContainer.removeAll(true);
        this.updateAddButtonState();

        const { width: W } = this.scale;
        const rowH = 42; // Tăng chiều cao mỗi thẻ để tạo khoảng thở (padding)
        const rowW = this.contentWidth;
        const leftX = W / 2 - rowW / 2;

        if (this.problems.length === 0) {
            this.emptyListNotice.setVisible(true);
            this.listContainer.y = this.listViewportY;
            return;
        }

        this.emptyListNotice.setVisible(false);

        this.problems.forEach((p, index) => {
            const y = index * rowH + rowH / 2;

            // Nền thẻ của mỗi vấn đề bo tròn, padding cách đều
            const rowBg = this.add
                .rectangle(W / 2, y, rowW, rowH - 6, 0x0f344d, 0.6)
                .setStrokeStyle(1, 0x2980b9, 0.4);

            const iconX = leftX + 22;

            let iconObj: Phaser.GameObjects.GameObject;
            if (p.imageKey && this.textures.exists(p.imageKey)) {
                iconObj = this.add.image(iconX, y, p.imageKey).setDisplaySize(24, 24);
            } else {
                iconObj = this.add
                    .text(iconX, y, p.icon, {
                        fontSize: '18px',
                        fontFamily: 'Segoe UI Emoji, Apple Color Emoji, sans-serif',
                        padding: { x: 4, y: 4 }, // Thêm padding để canvas đệm viền, 
                        // tránh bị cắt khuyết emoji
                    })
                    .setOrigin(0.5);
            }

            const levelLabel = LEVELS.find((l) => l.value === p.discomfort)?.label ?? '';
            const rowText = this.add
                .text(leftX + 44, y, `${p.label}  ·  ${levelLabel}`, {
                    fontSize: '14px',
                    color: '#ffffff',
                    fontFamily: 'Segoe UI, sans-serif',
                })
                .setOrigin(0, 0.5);

            // Nút '✖' nằm sát viền phải của row card
            const deleteBtn = this.add
                .text(leftX + rowW - 20, y, '✖', {
                    fontSize: '15px',
                    color: '#ff7675',
                    fontFamily: 'Segoe UI, sans-serif',
                    padding: { x: 8, y: 6 },
                })
                .setOrigin(0.5)
                .setInteractive({ useHandCursor: true });

            deleteBtn.on('pointerup', (
                _pointer: Phaser.Input.Pointer,
                _localX: number,
                _localY: number,
                event: Phaser.Types.Input.EventData
            ) => {
                event.stopPropagation();
                const removed = this.problems.splice(index, 1)[0];
                if (removed?.imageKey && this.textures.exists(removed.imageKey)) {
                    this.textures.remove(removed.imageKey);
                }
                this.refreshList();
            });

            this.listContainer.add([rowBg, iconObj, rowText, deleteBtn]);
        });

        this.scrollList(0);
    }

    private async startGame(): Promise<void> {
        if (this.starting) return;

        if (this.problems.length === 0 && this.input_.value.trim()) this.addProblem();
        if (this.problems.length === 0) {
            this.showMessage('Thêm ít nhất 1 vấn đề để bắt đầu!');
            return;
        }

        this.starting = true;
        await this.requestMotionPermission();

        const data: GameSetupData = { problems: this.problems, weapon: this.weapon };
        this.scene.start('GameScene', data);
    }

    private async requestMotionPermission(): Promise<void> {
        const DME = (window as unknown as {
            DeviceMotionEvent?: { requestPermission?: () => Promise<string> };
        }).DeviceMotionEvent;
        if (DME && typeof DME.requestPermission === 'function') {
            try {
                await DME.requestPermission();
            } catch {
                /* Bỏ qua nếu người dùng từ chối */
            }
        }
    }

    private refreshWeaponSelection(): void {
        this.weaponCards.forEach((card, type) => {
            if (type === this.weapon) card.setStrokeStyle(3, 0xf1c40f);
            else card.setStrokeStyle(1, 0x2c5270);
        });
    }

    private showMessage(text: string): void {
        this.message.setText(text).setAlpha(1);
        this.tweens.killTweensOf(this.message);
        this.tweens.add({ targets: this.message, alpha: 0, delay: 1500, duration: 400 });
    }

    private makeButton(
        x: number,
        y: number,
        label: string,
        onClick: () => void,
        opts: ButtonOptions = {}
    ): Phaser.GameObjects.Text {
        const { bg = '#2980b9', event = 'pointerdown', fontSize = 16, fixedWidth } = opts;
        const btn = this.add
            .text(x, y, label, {
                fontSize: `${fontSize}px`,
                color: '#ffffff',
                backgroundColor: bg,
                padding: { x: 18, y: 8 },
                fontFamily: 'Segoe UI, sans-serif',
                fontStyle: 'bold',
                align: 'center',
                fixedWidth: fixedWidth ?? 0,
            })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });

        btn.on(event, onClick);
        return btn;
    }
}