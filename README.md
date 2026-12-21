# Kỷ Niệm — Nhật Ký Ảnh Hành Trình

Ứng dụng web cá nhân lưu giữ các chuyến đi, bản đồ hành trình và kho ảnh kỷ niệm (tối ưu cho iPhone PWA).

## Tính năng chính

- Mở khóa nhật ký bằng Passkey. Chủ nhân dùng mã thiết lập khi thêm thiết bị.
- Duyệt chuyến đi bằng vòng xoay 3D hoặc lưới ảnh. Vòng xoay tạm dừng khi ra khỏi màn hình và tắt tự quay khi thiết bị bật chế độ giảm chuyển động.
- Xem toàn cảnh 34 tỉnh, thành phố và 13 đặc khu. Chạm vào tên tỉnh hoặc vùng trên bản đồ để xem chi tiết trên nền OpenStreetMap.
- Tìm địa điểm có dấu hoặc không dấu khi xem bản đồ, tạo hoặc sửa album. Có thể tìm theo tên tỉnh trước sáp nhập.
- Đọc EXIF và GPS trước khi nén ảnh. Ngày chuyến đi mặc định theo giờ địa phương của thiết bị.
- Tìm chuyến đi bằng tiếng Việt có dấu hoặc không dấu, lọc theo thẻ và xem gợi ý kỷ niệm cùng ngày.
- Lưu album và ảnh trên Supabase. Ứng dụng dùng các bảng `albums`, `photos`, `owner_passkeys` và bucket riêng tư `memories`.

## Chạy và kiểm tra

Cài gói bằng `npm ci` rồi chạy `npm run dev`. Dùng `localhost` khi thử Passkey trên máy phát triển.

Cấu hình `.env.local` bằng thông tin của môi trường Supabase tương ứng. Trình duyệt cần `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Bốn biến `OWNER_AUTH_EMAIL`, `OWNER_AUTH_PASSWORD`, `OWNER_SETUP_PIN`, `PASSKEY_HMAC_SECRET` chỉ dùng trên máy chủ.

Chạy `npm run lint`, `npm run typecheck` và `npm run build` trước khi triển khai. Dùng `npm start` để thử bản production.

## Bản đồ Việt Nam

Dữ liệu địa giới từ [Vietnamese Provinces Database v5.2.0](https://github.com/thanglequoc/vietnamese-provinces-database/tree/v5.2.0/json/geojson) của Thang Le Quoc, theo [giấy phép MIT](public/vietnam/LICENSE.txt). Nguồn ban đầu là [bản đồ sắp xếp đơn vị hành chính](https://sapnhap.bando.com.vn/).

Tệp `public/vietnam/provinces.geojson` dùng tọa độ WGS 84. Các đường bao được giản lược đồng thời theo cạnh chung, bổ sung các phần đảo tách rời từ dữ liệu cấp xã, kể cả Nhơn Châu. Hoàng Sa thuộc lớp Đà Nẵng và Trường Sa thuộc lớp Khánh Hòa. Đây là bản đồ tham khảo cho nhật ký hành trình. Điểm tra cứu đại diện cho địa danh, có thể chỉnh lại ghim tại nơi chụp ảnh.

Tệp `public/vietnam/wards.json` chứa 3.308 xã, phường. Danh sách 13 đặc khu nằm trong `src/lib/islands.json` để có thể hiển thị ngay cả khi chưa mở tìm kiếm. Chạy `node --test tests/vietnam.test.mjs` để đối chiếu mã tỉnh, tên đặc khu và vị trí của tất cả điểm với đường bao tương ứng.

## Giao diện

Bảng màu và các hiệu ứng dùng chung nằm trong [globals.css](src/app/globals.css). Phông Be Vietnam Pro và Lora được phục vụ cùng ứng dụng. [Tranh Vịnh Hạ Long](public/ha-long.webp) dùng cho màn khóa và nhật ký trống. Tranh được tạo bằng Imagegen tích hợp rồi nén sang WebP.

<details>
<summary>Prompt tạo tranh</summary>

Wide cinematic 16:9 full-bleed landscape illustration of Ha Long Bay, Vietnam, in the nostalgic style of a beautifully printed vintage Indochina travel poster, with contemporary fine gouache and subtle silkscreen paper grain. Lush towering jade and deep petrol-teal limestone karsts framing both sides in receding layers of soft mist. A single handsome wooden junk boat with two rich burnt-orange ribbed sails in the LEFT quarter at x=20%, hull at y=68%, its warm broken reflection shimmering on turquoise water. Pale golden sun above it, glowing peach and apricot clouds floating across a warm ivory dawn sky, a few tiny soaring dark birds. On the right a tall crag with beautiful vegetation and a tiny distant fishing boat far below. Very bottom corners framed with a few delicate shadowy branches. Keep the middle third airy, just distant misty islands and quiet water, as a centered interface will cover it. Luminous, calm, romantic, wonderfully detailed painterly artwork, bold balanced silhouettes. One uninterrupted landscape only, no text, lettering, logo, frames, margins or UI.

</details>
