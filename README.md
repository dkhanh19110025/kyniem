# Kỷ Niệm — Nhật Ký Ảnh Hành Trình

Ứng dụng web cá nhân lưu giữ các chuyến đi, bản đồ hành trình và kho ảnh kỷ niệm (tối ưu cho iPhone PWA).

## Tính năng chính
- **Mở khóa độc quyền bằng Face ID (WebAuthn / Apple Passkey):** Khóa cứng 1 chủ sở hữu duy nhất, không cho đăng ký tài khoản ngoài.
- **Vòng xoay chuyến đi 3D tự quay 60fps:** Tối ưu cảm ứng vuốt/chạm trên iPhone.
- **Bản đồ hành trình (Leaflet):** Ghim ảnh từng địa điểm đã đi qua tại Việt Nam & thế giới.
- **Tự đọc EXIF & GPS từ ảnh iPhone:** Tự động trích xuất ngày chụp, dòng máy, thông số ống kính và tọa độ GPS trước khi nén nhẹ ảnh tải lên.
- **Ngày này năm xưa & Bộ lọc thẻ (`#tags`):** Gợi ý kỷ niệm cũ ngẫu nhiên và tìm kiếm nhanh.
- **Lưu trữ riêng tư trên Supabase:** Postgres RLS + Private Storage Bucket với Signed URLs, triển khai trên Vercel.
