# Về Đích

Game web chơi với bạn bè: **5 ải liên tiếp, mỗi ải 1 trò bốc ngẫu nhiên trong 27 trò**, khó dần từ Dễ tới Siêu khó. Ai qua nhiều ải hơn và tốn ít thời gian hơn thì đứng cao hơn trên bảng vàng.

- Không cần đăng nhập: điền tên, chọn emoji đại diện là chơi.
- Bảng vàng Top 5 (mỗi tên 1 dòng, lấy thành tích tốt nhất), tự cập nhật mỗi 5 giây.
- Phòng riêng: mã 4 ký tự + link mời, tối đa 10 người, chủ phòng bấm bắt đầu, cả phòng chung 5 trò và chung bàn chơi, thấy nhau đang ở ải mấy.
- Chạy trên máy tính, tablet, điện thoại (chuột hoặc chạm).
- Gửi link qua Messenger, Zalo, iMessage sẽ hiện ảnh xem trước (`public/og.png`). Link mời phòng hiện tiêu đề riêng có mã phòng (`functions/_middleware.js` + `lib/meta.js`).

## 27 trò

| Nhóm | Trò (mã trò) |
|---|---|
| Phản xạ | Bấm số (`bang-so`), Giống hay khác (`giong-khac`), Xây tháp (`xep-chong`), Băng chuyền (`phan-loai`), Đèn xanh (`den-xanh-do`), Màu chữ lừa (`mau-chu`), Dừng kim (`dung-vung`) |
| Trí nhớ | Lật thẻ (`lat-the`), Nhớ ô sáng (`nho-o-sang`), Nhớ tên (`nho-ten`), Đã thấy chưa (`da-thay-chua`) |
| Logic | Xoay ống (`xoay-ong`), Nối màu (`noi-mau`), Sudoku (`sudoku`), Rót nước (`rot-nuoc`), Nối emoji (`noi-emoji`), Xếp hình (`xep-hinh`), Trượt số (`truot-o`), Tắt đèn (`tat-den`), Cân đồ (`can-bang`), Lấp khung (`ghep-manh`), Một nét (`mot-net`), Mê cung (`me-cung`) |
| Quan sát | Lạc loài (`emoji-lac-loai`), Tìm đồ (`tim-danh-sach`), Đoán bóng (`ghep-bong`), Tìm chỗ khác (`tim-khac-nhau`) |

Mỗi trò có 5 mức độ khó và giới hạn thời gian riêng cho từng mức (khai báo ở đầu file của trò trong `public/js/games/`).

## Chạy thử trên máy

Cần Node.js 22.5 trở lên (dùng SQLite có sẵn trong Node để giả lập cơ sở dữ liệu D1).

```bash
node dev-server.mjs
```

- Mở http://localhost:8787
- Điện thoại/tablet cùng Wi-Fi: mở địa chỉ "Mạng LAN" mà lệnh trên in ra.
- Dữ liệu thử lưu ở `.dev/ve-dich.sqlite` (xoá file này để làm trống bảng vàng).
- Mỗi tab trình duyệt là 1 người chơi riêng, nên có thể mở 2 tab để thử phòng riêng.

**Chế độ thử 1 trò** (chỉ chạy trên máy, không ghi bảng vàng):

- `http://localhost:8787/?thu` : trang danh sách cả 27 trò, bấm để vào từng trò hoặc từng mức.
- `http://localhost:8787/?thu=sudoku` : chơi trò đó qua đủ 5 mức.
- `http://localhost:8787/?thu=sudoku&muc=5` : chỉ chơi mức 5.

## Đưa lên Cloudflare Pages

### 1. Tạo cơ sở dữ liệu D1

1. Vào Cloudflare Dashboard → **Storage & Databases → D1** → **Create database**, đặt tên `ve-dich`.
2. Mở database vừa tạo → tab **Console**, dán toàn bộ nội dung file `schema.sql` rồi bấm **Execute**.

### 2. Tạo trang Pages

**Cách A, qua GitHub (khuyên dùng):**

1. Đẩy cả thư mục dự án lên 1 repo GitHub.
2. Dashboard → **Workers & Pages → Create → Pages → Connect to Git**, chọn repo.
3. Cấu hình build:
   - Framework preset: **None**
   - Build command: `exit 0`
   - Build output directory: `public`
4. Bấm **Save and Deploy**.

**Cách B, từ máy bằng Wrangler:** đứng ở thư mục dự án và chạy:

```bash
npx wrangler pages deploy public --project-name ve-dich
```

(Không dùng cách kéo thả thư mục lên Dashboard: cách đó không chạy được phần API trong `functions/`.)

### 3. Gắn D1 vào trang

1. Mở project Pages → **Settings → Bindings → Add → D1 database**.
2. Variable name: `DB`, database: `ve-dich`. Làm cho cả **Production** và **Preview** nếu dùng cả hai.
3. Vào **Deployments**, chạy lại (Retry deployment) để bản đang chạy nhận được D1.

Xong. Mở link `*.pages.dev` để chơi. Nếu bảng vàng ghi "Chỉ lưu trên máy này" nghĩa là API chưa chạy hoặc chưa gắn `DB`.

## Thêm hoặc đổi tranh cho trò Xếp hình

1. Bỏ ảnh vuông (nên từ 800×800 trở lên, JPG) vào `public/img/xep-hinh/`.
2. Thêm tên file vào danh sách trong `public/img/xep-hinh/danh-sach.json`, ví dụ `["1.jpg", "2.jpg", "meo.jpg"]`.

## Cấu trúc thư mục

```
public/                 trang web (không cần build)
  index.html
  css/style.css         giao diện chung
  css/games.css         giao diện từng trò
  js/app.js             các màn hình: trang chủ, giới thiệu ải, chơi, nghỉ, kết quả, phòng
  js/core/              đồ nghề dùng chung: âm thanh, emoji, số ngẫu nhiên theo seed, API, chống zoom trên điện thoại (no-zoom.js)…
  js/games/             27 trò, mỗi trò 1 file + registry.js (danh sách trò)
  img/xep-hinh/         tranh cho trò Xếp hình
functions/api/          API chạy trên Cloudflare (bảng vàng + phòng riêng)
lib/server.js           hàm dùng chung cho API, danh sách mã trò hợp lệ
schema.sql              cấu trúc bảng D1
dev-server.mjs          server chạy thử trên máy
```

**Thêm trò mới:** tạo file trong `public/js/games/`, thêm vào **cuối** danh sách trong `registry.js`, và thêm mã trò vào **cuối** `GAME_IDS` trong `lib/server.js`. Giữ nguyên thứ tự các trò cũ, vì phòng riêng dựa vào thứ tự này để mọi người ra cùng 5 trò.

## Chống gian lận cơ bản

Server kiểm tra: tên hợp lệ, số ải 1–5, mỗi ải từ 3 giây đến 6 phút, tổng thời gian khớp, 5 mã trò hợp lệ không trùng, và mỗi địa chỉ IP chỉ gửi 1 kết quả mỗi 5 giây. Đây là mức cơ bản cho chơi giữa bạn bè, không chặn được người cố tình sửa code.

## Giới hạn gói miễn phí của Cloudflare

- Workers/Pages Functions: 100.000 lượt gọi API mỗi ngày.
- D1: 5 triệu lượt đọc và 100.000 lượt ghi mỗi ngày.

Mỗi người chơi xem bảng vàng gọi API 5 giây/lần; trong phòng thì 2 giây/lần (chỉ ghi vào D1 mỗi 8 giây hoặc khi đổi ải). Nhóm bạn vài chục người chơi cùng lúc vẫn nằm thoải mái trong mức miễn phí.

## Bản quyền hình ảnh

- Hình emoji là bộ Apple Color Emoji (tải từ jsDelivr, gói `emoji-datasource-apple`). Bản quyền thuộc Apple.
- Tranh trong trò Xếp hình lấy từ Pinterest, bản quyền thuộc tác giả gốc (có cả nhân vật Cartoon Network và ảnh UFC).

Chỉ nên dùng cho mục đích chơi vui, phi thương mại giữa bạn bè. Nếu muốn công khai rộng hay kiếm tiền, hãy thay bằng emoji mã nguồn mở (ví dụ Twemoji, Noto) và ảnh bạn có quyền sử dụng. 
