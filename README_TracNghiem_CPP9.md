# Trắc nghiệm C++ 9 — V1.0

## Trang học sinh
- GitHub Pages: https://ph0823.github.io/BDHS9/tnIfForDsChuoi.html
- File HTML đọc `tnIfForDsChuoi.json` cùng thư mục; có bộ nhớ đệm ngân hàng khi mất mạng.
- 2 chế độ: Ôn tập (chọn chuyên đề hoặc tổng hợp 20 câu), Kiểm tra (25 câu/30 phút). Các lượt Vận dụng cũ vẫn có thể xem và khôi phục; không mở lượt Vận dụng mới.
- Không đăng nhập: ôn và lưu kết quả trên máy. Đăng nhập: dùng hồ sơ và key 4 số hiện có.
- Bản nháp và đồng hồ lưu theo hồ sơ và trình duyệt, không tự đồng bộ bản nháp giữa máy.
- Kiểm tra trực tuyến hiện phù hợp với kiểm tra luyện tập: ngân hàng đáp án công khai và chấm ở phía trình duyệt, không phải hệ thống thi bảo mật.

## Trang giáo viên độc lập
- Nguồn duy nhất: `quanLyTN.html` (thay cho `tnIfForDsChuoi_GV.html`).
- GitHub Pages: https://ph0823.github.io/BDHS9/quanLyTN.html — mở bảng điểm qua Web App để xác thực an toàn.
- Web App: `?page=theory_teacher` (alias `?page=quanlytn` sau khi cập nhật). Không nhúng trong `QuanLyBaiTap.html`.

## Triển khai Apps Script (chưa được tự động triển khai)
1. Sao lưu project Apps Script hiện tại và Sheet.
2. Trong project Apps Script đang chạy Web App của BDHS9, thêm file script `tnIfForDsChuoi.gs` từ GitHub.
3. Nếu `CodeChamBai.gs` trên GitHub giống bản đang dùng, cập nhật bằng bản mới. Nếu khác, chỉ chèn 3 điểm tích hợp sau, giữ nguyên những route cũ:
   - Trong `doGet(e)`, ngay sau khai báo `page`: thêm route `theory_teacher` / `quanlytn` phục vụ HTML `quanLyTN` (có fallback tên cũ trong giai đoạn chuyển tiếp), như bản GitHub.
   - Trong `studentApiPost_(payload)`, ngay sau khai báo action: nếu action === 'theory_submit', return cppTheorySubmit_(payload).
   - Trong `apiGetResponse_(p)`, thêm 2 nhánh: api === 'theory_login' gọi cppTheoryLogin_(p); api === 'theory_ack' gọi cppTheoryAck_(p). Dùng biến data như các nhánh cũ.
4. Thêm file HTML Apps Script mới tên `quanLyTN` (không có phần .html trong tên) từ nguồn `quanLyTN.html`. Sau khi xác minh bản triển khai mới, có thể bỏ file HTML cũ `tnIfForDsChuoi_GV` trong Apps Script nếu không còn sử dụng.
5. `QuanLyBaiTap.html` đã được phục hồi nguyên bản trước tích hợp trắc nghiệm. Nếu đã cập nhật bản có nút Điểm trắc nghiệm trên Apps Script, chỉ gỡ nút đó hoặc phục hồi bản phù hợp; không thay đổi phần chấm code cũ.
6. Chạy hàm `cppTheorySetup` để tạo sheet `Theory_CPP9_Results` riêng rồi cập nhật bản triển khai Web App hiện có (Deploy > Manage deployments > Edit > New version). Cấp quyền Google Sheets/UrlFetch nếu được hỏi.
7. Mở trang học sinh, dùng hồ sơ hợp lệ làm một lượt thử có chủ đích. Xác nhận bảng điểm có một dòng; gửi lại cùng requestId không tạo dòng mới.
8. Mở trang giáo viên qua nút Giáo viên. Dùng cùng mật khẩu hệ thống. Lọc lớp/chế độ/lượt, xuất CSV.

## Kiểm thử và giới hạn
- Đã kiểm tra cú pháp JS, thử logic chọn câu, ma trận, chấm điểm, tất cả loại minh họa, kiểm tra hash và đối chiếu điểm phía server bằng môi trường Node.
- Chưa chạy Apps Script thật, chưa kiểm tra trình duyệt Chrome 75 thực hoặc Google Sites thực. Việc đăng nhập và gửi điểm cần bản Web App mới.
- Không gửi thông tin học sinh lên repo GitHub; kết quả dùng Sheet riêng trong project Apps Script. Dữ liệu cũ không được thay đổi.
