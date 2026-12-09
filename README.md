# ESIMALLS Short Video Renderer

Tự động dựng video **YouTube Shorts / Reels (1080×1920)** bằng **Remotion + Edge-TTS (0đ) + Wikimedia Commons (0 API key)** chạy miễn phí trên **GitHub Actions**.

## Cách chạy thử ngay (chưa cần YouTube API)
1. Push thư mục này lên repo `https://github.com/cobexinhdep215/short-video-renderer`.
2. Trên GitHub, vào tab **Actions** → chọn **Render eSIM YouTube Short** → bấm **Run workflow**.
3. Điền thông tin quốc gia (hoặc để mặc định *Nhật Bản*) → bấm **Run workflow** (~2 phút xong).
4. Tải file **`esim-short-video` (`short.mp4`)** ngay trong mục **Artifacts** của lần chạy để xem chất lượng!

## Secrets tùy chọn (Settings → Secrets and variables → Actions)
- `GEMINI_KEY` & `OPENAI_API_KEY`: nếu muốn AI tự viết mới kịch bản 2 bước (nếu chưa điền, hệ thống vẫn dùng kịch bản mẫu chuẩn chuyển đổi).
- `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`: khi điền đủ 3 biến này, workflow sẽ tự động upload video lên kênh YouTube.
