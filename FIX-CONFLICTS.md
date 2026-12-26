# Cập nhật lưu bài và nộp trắc nghiệm

Bản sửa dựa trên 4cba24e. Không cần tạo cột, chạy setup hay sửa dữ liệu lịch sử.

## Triển khai

1. Sao lưu phiên bản Apps Script và HTML đang phục vụ. Chọn thời điểm không có lượt thi hoặc bài đang chấm. Tránh cho hai phiên bản máy chủ cùng ghi một bảng.
2. Trên bản sao thử nghiệm, cập nhật đồng thời CPP_StudentProgress.gs, CPP_JudgeService.gs và tnIfForDsChuoi.gs. Giữ nguyên cấu hình, URL và dữ liệu. Cập nhật DaySo_ThucHanh.html và tnIfForDsChuoi.html ở nơi đang lưu trang học sinh, kể cả bản nhúng. Các tệp tools chỉ dùng để kiểm thử trên Node.js.
3. Kiểm tra các trang thực hành bên ngoài kho trước khi phát hành. Khi sửa mã đã lưu, save, submit và judge_* cần gửi baseServerSavedAt của chính bản đang mở. Lấy từ savedAt khi tải mã hoặc sau lần lưu đã xác nhận. Dùng chuỗi rỗng cho bản đầu tiên. Trang cũ thiếu trường này sẽ bị từ chối khi thay mã đã lưu. Không cập nhật mốc của bản nháp chưa đồng bộ chỉ vì vừa đọc được trạng thái từ xa.
4. Trang thi gửi baseRevision từ lần tải hoặc lưu được xác nhận và revision bằng baseRevision cộng một. Khi hai bản khác nhau và phiên bản không khớp, giữ câu trả lời tại máy, đối chiếu và chọn lại. Khi hết giờ, chỉ chấm bản đã lưu trên máy chủ.
5. Kiểm tra bằng hai thiết bị với tài khoản thử. Sau khi B lưu mã mới, A lưu bản cũ và chọn Hủy. Xác nhận B còn mã mới và A còn mã cũ. Thử lại với xác nhận thay thế. Trong bài thi, đổi đáp án ở B, nộp từ A và kiểm tra thông báo trước khi chốt. Thử gửi lại khi mất phản hồi và kiểm tra chỉ có một kết quả.
6. Sau khi đạt, cập nhật deployment hiện tại và các trang học sinh trong cùng đợt, yêu cầu tải lại trang. Nếu cần quay lui, khôi phục cả Apps Script và HTML cùng phiên bản đã sao lưu.

## Kiểm tra cục bộ từ thư mục gốc kho mã

~~~sh
node tools/verify-v3.mjs
node tools/verify-v31.mjs
node tools/verify-conflicts.mjs
~~~

Các kiểm thử dùng dữ liệu mô phỏng. Thông báo xung đột khi chấm dùng bộ nhớ đệm trong 10 phút. Nếu bộ nhớ đệm bị thu hồi sớm, giao diện có thể báo chờ dù máy chủ đã từ chối thay mã. Việc bảo vệ bản nháp diễn ra trong khóa ghi và độc lập với bộ nhớ đệm.
