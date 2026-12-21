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

Tệp `public/vietnam/wards.json` chứa 3.308 xã, phường. Danh sách 13 đặc khu nằm trong `src/lib/islands.json` để có thể hiển thị ngay cả khi chưa mở tìm kiếm. Dùng Node.js 22.18 trở lên và chạy `node --test tests/vietnam.test.mjs` để kiểm tra địa giới, ghim, bộ lọc, lộ trình, huy hiệu và địa điểm đã lưu.

### Hộ chiếu Việt Nam

Mỗi album được tính theo tọa độ ghim. Tỉnh, thành có ít nhất một album hiện màu xanh ngọc và chỉ được tính một lần trong tiến độ. Chạm tên tỉnh để xem album, ngày đi và ảnh. Lọc theo năm của chuyến đi hoặc thẻ trên album và ảnh để xem lại từng giai đoạn. Huy hiệu luôn tính trên toàn bộ nhật ký. Lộ trình nối các ghim theo thứ tự ngày đi để minh họa hành trình. Chọn **Thế giới** để xem cả chuyến đi ngoài Việt Nam.

Chạm trái tim để lưu hoặc bỏ một nơi muốn đến. Ứng dụng lưu các vị trí trong danh mục công khai vào trường `vn_wishes_v1` của hồ sơ Supabase và đọc lại khi mở bản đồ. Số thứ tự tương ứng với mã tỉnh, sau đó là các danh sách đặc khu (từ 100), địa danh khác (từ 150) và xã, phường (từ 200). Khi cập nhật danh mục, giữ nguyên các vị trí cũ và chỉ thêm vào cuối mỗi danh sách trong giới hạn của nhóm. Nếu cần sắp xếp lại, hãy chuyển đổi dữ liệu đã lưu sang phiên bản mới.

## Giao diện

Bảng màu và các hiệu ứng dùng chung nằm trong [globals.css](src/app/globals.css). Phông Be Vietnam Pro và Lora được phục vụ cùng ứng dụng. [Tranh Vịnh Hạ Long](public/ha-long.webp) dùng cho màn khóa và nhật ký trống. Tranh được tạo bằng Imagegen tích hợp rồi nén sang WebP.

<details>
<summary>Prompt tạo tranh</summary>

Wide cinematic 16:9 full-bleed landscape illustration of Ha Long Bay, Vietnam, in the nostalgic style of a beautifully printed vintage Indochina travel poster, with contemporary fine gouache and subtle silkscreen paper grain. Lush towering jade and deep petrol-teal limestone karsts framing both sides in receding layers of soft mist. A single handsome wooden junk boat with two rich burnt-orange ribbed sails in the LEFT quarter at x=20%, hull at y=68%, its warm broken reflection shimmering on turquoise water. Pale golden sun above it, glowing peach and apricot clouds floating across a warm ivory dawn sky, a few tiny soaring dark birds. On the right a tall crag with beautiful vegetation and a tiny distant fishing boat far below. Very bottom corners framed with a few delicate shadowy branches. Keep the middle third airy, just distant misty islands and quiet water, as a centered interface will cover it. Luminous, calm, romantic, wonderfully detailed painterly artwork, bold balanced silhouettes. One uninterrupted landscape only, no text, lettering, logo, frames, margins or UI.

</details>
