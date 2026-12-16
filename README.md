# ♟️ Chess League — Ứng Dụng Quản Lý Giải Đấu Cờ Vua Nội Bộ

Ứng dụng web full-stack quản lý giải đấu cờ vua nội bộ dành cho câu lạc bộ, hỗ trợ mở rộng số lượng kỳ thủ không giới hạn, đa thể thức thi đấu qua từng mùa giải (**Vòng tròn**, **Hệ Thụy Sĩ**, **Loại trực tiếp**), tự động đồng bộ dữ liệu từ **Chess.com Public API**, hệ số phụ chuẩn **FIDE**, trình xem lại ván đấu **PGN Viewer + Đồng hồ**, **Wall of Champions** và **Lịch sử giải đấu**.

---

## ✨ Tính năng nổi bật

- **Giao diện Dark Mode mặc định & Song ngữ VI | EN**:
  - Bảng màu tối đồng bộ (`#0B0E14`, `#151A23`, `#242C3D`, điểm nhấn vàng hổ phách & xanh ngọc), có nút chuyển đổi **Sáng / Tối** và **VI | EN** trên thanh điều hướng (lưu vào `localStorage`).
  - 4 thẻ thống kê tổng quan phía trên bảng xếp hạng / sơ đồ nhánh đấu: *Tiến độ giải đấu*, *Tổng ván con đã đấu*, *Dẫn đầu bảng / Vòng đấu hiện tại*, và *Thể thức & Quy mô giải*.
- **Kho Kỳ thủ mở rộng & Chess.com API**:
  - Thêm/sửa/xóa thành viên không giới hạn; tự động tra cứu & đồng bộ **Avatar**, danh hiệu (GM/IM/FM), link profile và **Elo (Rapid, Blitz, Bullet)** từ Chess.com Public API.
  - Tự động tính **Elo nội bộ** (khởi điểm `1200`, K=24) sau mỗi ván đấu chính thức của CLB.
- **Tạo Mùa giải đa thể thức & Match Series Builder**:
  - **Vòng tròn (Round Robin)**: 1 lượt hoặc 2 lượt (đổi màu quân đi - về), bốc thăm chuẩn FIDE **Circle Method** (hỗ trợ cả số người chẵn và lẻ có BYE).
  - **Hệ Thụy Sĩ (Swiss System)**: Vòng 1 theo hạt giống Elo; bấm *"Bốc thăm vòng tiếp theo"* ghép người cùng điểm, tránh lặp đối thủ cũ và cân bằng màu quân.
  - **Loại trực tiếp (Knockout)**: Chia nhánh theo hạt giống Elo, tự cấp BYE vòng 1, tự động đẩy người thắng vào vòng trong, có trận **Tranh hạng 3**, và nút **"+ Thêm ván Tie-break"** khi hòa tỷ số cặp đấu.
  - **Match Series Builder**: Tùy biến nhiều chặng thời gian trong 1 cặp đấu (VD: 2 ván Bullet `1+0` + 2 ván Blitz `3+0` + 2 ván Rapid `10+0`), tự động chia đều Trắng / Đen trong mỗi chặng.
- **Lịch thi đấu / Nhánh đấu & Import ván từ Chess.com**:
  - Chỉnh ngày giờ thi đấu dự kiến, nhập kết quả ván con, dán PGN, hoặc bấm **"Lấy ván từ Chess.com"** để lọc và import tự động tỷ số + PGN từ `api.chess.com`.
- **Bảng xếp hạng & Hệ số phụ chuẩn FIDE**:
  - *Vòng tròn*: (1) Đối đầu trực tiếp (DE) → (2) Sonneborn-Berger (SB) → (3) Tổng điểm ván → (4) Số ván thắng → (5) Số ván cầm Đen.
  - *Hệ Thụy Sĩ*: (1) Đối đầu trực tiếp (DE) → (2) Buchholz Cut-1 → (3) Buchholz tổng → (4) Tổng điểm ván → (5) Số ván thắng.
- **Trình xem lại PGN + Đồng hồ (`react-chessboard` + `chess.js`)**:
  - Đọc các thẻ `{[%clk H:MM:SS]}` trong PGN, hiển thị đồng hồ Trắng/Đen cập nhật theo từng nước đi, hỗ trợ `|<`, `<`, `>`, `>|`, Auto-play, Flip board và phím tắt.
- **Wall of Champions & Lịch sử Giải đấu**:
  - *Wall of Champions*: Phòng trưng bày khung ảnh chân dung viền vàng kèm bảng tên khắc tên Nhà Vô Địch & mùa giải; bấm vào mở ngay Modal Hồ sơ Kỳ thủ.
  - *Lịch sử Giải đấu*: Bục Podium Top 1-2-3, Dropdown Leaderboard (Accordion từ Hạng 4 trở đi) cho Vòng tròn/Swiss hoặc Sơ đồ nhánh đấu chung cuộc cho Knockout, cùng toàn bộ kho ván đấu PGN.
- **Tiện ích bổ sung & Bảo mật Admin PIN**:
  - Ma trận đối đầu **N × N** qua mọi mùa giải, **Bảng tin CLB** (thông báo, luật giải, bình luận), và **Đồng hồ cờ vua trực tiếp** trên web.
  - Bảo mật bằng `ADMIN_PIN` (mọi thao tác xem đều công khai; nhập PIN mở khóa toàn bộ quyền quản trị).

---

## 🛠️ Công nghệ sử dụng

| Phần | Công nghệ |
| :--- | :--- |
| **Frontend (`client/`)** | React 18, Vite, Tailwind CSS (`darkMode: 'class'`), `chess.js`, `react-chessboard`, `lucide-react` |
| **Backend (`server/`)** | Node.js, Express, Mongoose (MongoDB), `nodemon`, `dotenv`, `cors` |

---

## 📂 Cấu trúc thư mục

```text
chess-league/
├── .gitignore
├── README.md
├── client/                     # React + Vite + Tailwind CSS
│   ├── index.html
│   ├── tailwind.config.js      # darkMode: 'class'
│   ├── vite.config.js          # Proxy /api -> http://localhost:5000
│   └── src/
│       ├── components/         # tournament, pgn, players, champions, history, stats, bulletin, clock
│       ├── context/            # ThemeContext, AdminContext
│       ├── i18n/               # translations.js (VI | EN), LanguageContext
│       ├── services/           # api.js
│       └── utils/              # pgnParser.js, formatters.js
└── server/                     # Node.js + Express + Mongoose
    ├── .env.example            # PORT, MONGODB_URI, ADMIN_PIN
    └── src/
        ├── config/             # db.js
        ├── middleware/         # adminAuth.js
        ├── models/             # Player, Tournament, Match, ChampionFrame, BulletinPost
        ├── routes/             # admin, players, tournaments, matches, chesscom, champions, bulletin
        ├── services/           # chessComService, pairingService, standingsService, eloService
        └── seed/               # seed.js, samplePgns.js
```

---

## 🚀 Hướng dẫn cài đặt & chạy dự án

### Yêu cầu môi trường
- **Node.js** `>= 18.x` (khuyến nghị Node 20+ / 22+ / 24+)
- **MongoDB** chạy cục bộ (`mongodb://127.0.0.1:27017/chess-league`) hoặc **MongoDB Atlas**

### Bước 1: Clone repository
```bash
git clone <url-repository-cua-ban>
cd chess-league
```

### Bước 2: Cài đặt & cấu hình Backend (`server`)
```bash
cd server
npm install
```

Tạo file `.env` từ file mẫu `.env.example`:
```bash
# Windows (PowerShell)
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

Chỉnh sửa `server/.env` theo môi trường của bạn:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/chess-league
ADMIN_PIN=123456
```

### Bước 3: Khởi tạo dữ liệu mẫu (`npm run seed`)
Script seed sẽ tạo sẵn:
- 6 kỳ thủ với tài khoản Chess.com thật (`magnuscarlsen`, `hikaru`, `fabianocaruana`, `firouzja2003`, `danielnaroditsky`, `gothamchess`), tự động kéo Avatar & Elo thật từ Chess.com API.
- **Season 1 (Vòng tròn — Đã hoàn thành)**: Thể thức 6 ván/cặp (`2×1+0`, `2×3+0`, `2×10+0`) kèm PGN có thẻ đồng hồ `{[%clk H:MM:SS]}`, Podium Top 1-2-3, Dropdown Leaderboard và khung vàng trên Wall of Champions.
- **Season 2 (Loại trực tiếp — Đang diễn ra)**: Nhánh đấu 6 kỳ thủ (2 BYE vòng 1, 1 trận Tứ kết đã đẩy người thắng vào Bán kết, 1 trận Tứ kết đang hòa `3 - 3` sẵn sàng để test nút *"+ Thêm ván Tie-break"*).
- Các bài viết mẫu trên Bảng tin CLB.

```bash
cd server
npm run seed
```

### Bước 4: Khởi động Backend (chế độ phát triển với `nodemon`)
```bash
cd server
npm run dev
```
Server sẽ chạy tại `http://localhost:5000`.

### Bước 5: Cài đặt & khởi động Frontend (`client`)
Mở một terminal mới:
```bash
cd client
npm install
npm run dev
```
Ứng dụng web sẽ mở tại `http://localhost:5173` (đã cấu hình sẵn proxy `/api` trỏ sang `http://localhost:5000`).

---

## 🔐 Sử dụng quyền Quản trị (Admin PIN)

- Mặc định mọi người dùng đều có thể xem bảng xếp hạng, nhánh đấu, lịch thi đấu, xem lại PGN + Đồng hồ, Wall of Champions, Lịch sử giải đấu, Ma trận đối đầu, dùng Đồng hồ cờ vua và bình luận trên Bảng tin.
- Để mở khóa các thao tác quản trị (tạo/kết thúc/xóa mùa giải, bốc thăm vòng Swiss tiếp theo, thêm ván Tie-break, nhập/import kết quả, chỉnh lịch, thêm/sửa/xóa kỳ thủ, sửa/xóa khung Wall of Champions, đăng bài Bảng tin):
  1. Bấm nút **Khóa Admin / Admin Lock** ở góc phải thanh điều hướng.
  2. Nhập mã PIN trùng với `ADMIN_PIN` trong file `server/.env` (mặc định `123456`).

---

## 🏗️ Build Production cho Frontend

```bash
cd client
npm run build
```
Thư mục sản phẩm sẽ được xuất ra tại `client/dist/`.
