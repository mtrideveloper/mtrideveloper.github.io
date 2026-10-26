```
/
├── public/
│   └── assets/       # Chứa spritesheet, hình nền, âm thanh
├── src/
│   ├── scenes/
│   │   ├── BootScene.ts
│   │   └── GameScene.ts
│   ├── main.ts       # Cấu hình Phaser và khởi chạy
│   └── style.css
├── index.html
├── package.json
└── tsconfig.json
```

## Cấu hình triển khai trên Itch.io (Màn hình dọc)

Nếu deploy lên Itch.io:

1. Tại mục Embed options, chỉnh Dimensions thành: `450 px width x 800 px height`

2. Bật tùy chọn `Mobile friendly: Orientation Portrait` để trình duyệt di động tự động khóa hướng nhìn dọc khi người chơi bấm nút toàn màn hình (Fullscreen).

## 1 Số lưu ý

> Để tính năng **Shake (DeviceMotionEvent)** hoạt động trên trình duyệt điện thoại,
> trang web bắt buộc phải chạy trên giao thức an toàn `https://`
> (trừ trường hợp debug qua `localhost`).
>
> Khi deploy lên Vercel, Cloudflare Pages hoặc Itch.io,
> HTTPS được bật mặc định.
