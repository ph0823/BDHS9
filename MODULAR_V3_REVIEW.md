# Modular V3 – Kế hoạch tái cấu trúc Apps Script

Đây là **nhánh rà soát**, không thay thế `main` và không tự triển khai Web App.

## Trạng thái nguồn

- Nguồn gốc: `CodeChamBai.gs` trên nhánh `main`, Git blob SHA `be0bb7597636011d388b7b0387e7821a8d674d1d`.
- Đã tách bản mã gốc thành **23 tệp `.gs`** trong gói `BDHS9_Modular_V3.zip` cung cấp riêng.
- Giữ 6 `assignmentId`: `IF_W4_P1`, `IF_W4_P2`, `FOR_P1`, `WHILE_CODE_P1`, `DO_WHILE_CODE_P1`, `ARRAY_1D_P1`. Có tổng 98 bài (15 × 5 + 23).
- Giữ tên sheet, hàm API `doGet`, `doPost`, `resume`, `problem`, `judge`, Judge0, phản hồi giáo viên.
- Tách bảng test từng chuyên đề, không làm lộ các test ẩn thêm trên nhánh công khai.
- Đổi cách xác thực GV: sử dụng `Script Properties` khóa `TEACHER_PASSWORD` thay vì giá trị cố định trong mã.

## Cảnh báo bảo mật

**Repository hiện là PUBLIC.** Tệp cũ trên `main` đã chứa thông tin xác thực giáo viên và test ẩn. Hãy đổi mật khẩu GV, chuyển repository sang PRIVATE trước khi lưu bản code tách ngân hàng test. Chuyển sang private không thu hồi được các bản sao đã tải; nên thay test ẩn nếu dùng chấm bài chính thức.

Không đưa `.clasp.json`, mật khẩu, API keys, PIN học sinh, kết quả học tập lên GitHub.

## Quy trình tiếp theo

1. Sao lưu toàn bộ dự án Apps Script/Google Sheets hiện dùng.
2. Đặt repository thành **private** tại Settings > General > Danger Zone > Change repository visibility.
3. Tải gói `BDHS9_Modular_V3.zip` từ cuộc trò chuyện và thêm các tệp `.gs` vào thư mục `apps-script/` của nhánh này.
4. Cài `clasp`, đăng nhập với đúng tài khoản quản lý dự án.
5. Lấy **Script ID** (khác Web App deployment ID) tại Apps Script > Project Settings.
6. `clasp pull` bản đang chạy vào một thư mục sao lưu khác; phục hồi **toàn bộ file HTML cũ** vào `apps-script/`. Khi push, clasp đồng bộ cả danh sách file, nên thiếu HTML có thể gây xóa file.
7. Tạo `.clasp.json` (file này phải được gitignore) với `{"scriptId":"...","rootDir":"apps-script"}`.
8. Đặt `TEACHER_PASSWORD` mới trong Script Properties.
9. Kiểm thử với deployment thử nghiệm: ping, học sinh đăng nhập, F5/lưu nháp, chấm Judge0, feedback, quản lý và 6 danh mục.
10. Khi ổn định, cập nhật **deployment hiện có** bằng New version để URL /exec không đổi.

**Lưu ý:** GitHub chỉ quản lý mã nguồn. Apps Script vẫn chạy backend dùng `SpreadsheetApp`, `UrlFetchApp`, `HtmlService`. `clasp push` cập nhật source, không tự đảm bảo triển khai Web App /exec.
