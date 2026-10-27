export type WeaponType = 'egg' | 'broom' | 'flipflop';

export interface ProblemData {
    id: string;
    label: string;
    icon: string;        // emoji mặc định '😡', dùng khi không có ảnh
    imageKey?: string;   // key texture của ảnh tải lên (nếu có)
    discomfort: number;
}

/** Dữ liệu SetupScene truyền sang GameScene:
 *  this.scene.start('GameScene', { problems, weapon } as GameSetupData);
 */
export interface GameSetupData {
    problems: ProblemData[];
    weapon: WeaponType;
}

export interface WeaponStats {
    name: string;
    imageKey: string;   // Key texture trong Phaser
    imagePath: string;  // Đường dẫn ảnh (file nằm trong public/assets)
    size: number;       // Cạnh dài nhất khi hiển thị làm con trỏ (px)
    origin: { x: number; y: number }; // Điểm của ảnh bám vào đầu con trỏ (0–1)
    power: number;      // Nhân lực đẩy bi
    damage: number;     // Sát thương mỗi cú đánh
    hitRadius: number;  // Vùng đánh mở rộng quanh con trỏ (px)
}

export const REWARD_EMOJIS = ['🎉', '🤪', '🍕', '💵', '💐', '💎', '💖'];
export const POWER_PER_HIT = 1;
export const MONEY_PER_HIT = 5;

export interface LevelOption {
    value: number;
    label: string;
    icon: string;
}

export const LEVELS: LevelOption[] = [
    { value: 3, label: 'Hơi phiền 😒', icon: '😒' },
    { value: 5, label: 'Khó chịu 😠', icon: '😠' },
    { value: 7, label: 'Rất bực 🤬', icon: '🤬' },
    { value: 10, label: 'Cay đcđ 😭', icon: '😭' },
];

export const getIconByDiscomfort = (discomfort: number): string => {
    return LEVELS.find((l) => l.value === discomfort)?.icon ?? '😠';
};

export const PROBLEMS_DEFAULT = [{ id: 'demo', label: 'Demo', icon: '😠', discomfort: 5 }];