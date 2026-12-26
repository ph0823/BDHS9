# Cập nhật chấm C++ qua Judge0

Áp dụng cho BDHS9 từ commit 1a3dfc9. Giữ nguyên tên sheet và cột. Gói cập nhật chỉ chứa các tệp thay đổi và hướng dẫn.

## Triển khai

1. Sao lưu phiên bản Apps Script và trang học sinh. Dùng bản sao để thử. Giữ lại cấu hình máy chủ, thông tin xác thực riêng và các giới hạn hiện hành.
2. Cập nhật CPP_JudgeService.gs và bổ sung hai thuộc tính trong CPP_Config.gs. JUDGE0_SAMPLE_CACHE_SECONDS mặc định 300 giây, đặt 0 để tắt. JUDGE0_BACKUP_URL mặc định là chuỗi rỗng. Chỉ nhập địa chỉ HTTPS của máy chủ được phép xử lý mã học sinh và test ẩn. Máy chủ dự phòng cần hỗ trợ Judge0 CE và không yêu cầu khóa của máy chủ chính. Máy chủ chính phải dùng địa chỉ đích trực tiếp vì không theo chuyển hướng HTTP.
3. Cập nhật DaySo_ThucHanh.html tại nơi đang phục vụ học sinh. Không dán các tệp trong tools vào Apps Script.
4. Trên môi trường thử, chạy testJudge0Connection() và kiểm tra ACCEPTED cho đầu vào 21, đầu ra 42. Thử test mẫu, tự nhập, nộp bài và giáo viên chạy test ẩn. Kiểm tra cả bài sai cú pháp và quá thời gian. Kiểm tra một yêu cầu gửi lại cùng operationId chỉ tạo một lượt nộp.
5. Triển khai cùng đợt khi không có lượt đang chấm. Nếu cần quay lui, khôi phục các tệp máy chủ và giao diện đã sao lưu.

## OneCompiler làm máy chính (tùy chọn)

Khi có khóa, mã được chấm bằng OneCompiler trước, Judge0 là dự phòng. Không có khóa thì chỉ dùng Judge0 như cũ.

1. Tạo tài khoản và khóa trong API Console của OneCompiler (https://onecompiler.com/apis/code-execution). Dùng khóa API trực tiếp. Khóa mua qua RapidAPI không dùng được ở đây và chỉ nhận 10.000 ký tự dữ liệu vào.
2. Trong Apps Script, mở Project Settings, thêm Script Property tên ONECOMPILER_API_KEY. Không ghi khóa vào tệp mã nguồn hoặc GitHub.
3. Cập nhật CPP_JudgeService.gs, chạy testOneCompilerConnection(). Kết quả phải có ok:true. Nếu không, xóa thuộc tính trên và xem phần got của mục bị lỗi.
4. Để tắt OneCompiler, xóa ONECOMPILER_API_KEY. Không cần triển khai lại.

- Chuyển sang Judge0 khi OneCompiler lỗi mạng, trả thiếu hoặc không rõ kết quả, vượt 1.000.000 ký tự dữ liệu vào. Hết hạn mức hoặc sai khóa thì bỏ qua OneCompiler trong 5 phút. Không tính các lỗi này là bài sai.
- OneCompiler không cho chọn chuẩn C++, tùy chọn biên dịch, giới hạn thời gian và bộ nhớ. Bài chạy quá 5 giây thực được tính là quá thời gian. Lượt phân tích của giáo viên cần tùy chọn cảnh báo riêng vẫn dùng Judge0.
- Mã học sinh và dữ liệu vào của test, kể cả test ẩn, được gửi tới OneCompiler. Không gửi đáp án, tên, lớp hoặc mã học sinh.

## Hành vi

- Ghép kết quả theo token trên mọi luồng. Token thiếu được chờ có giới hạn. Token trùng, lạ và lỗi hệ thống dừng chấm. Không chuyển lỗi dịch vụ thành điểm sai.
- Với HTTP 429 hoặc 503, chờ tăng dần và thử lại tối đa hai lần cho mỗi yêu cầu. Không tự gửi lại POST bị mất phản hồi hoặc đã thấy token. Nếu máy chủ trả lỗi dù đã nhận bài mà không kèm token, dịch vụ có thể xử lý trùng. Không chuyển máy chủ sau khi đã nhận token hoặc đã chạy một nhóm test.
- Với lỗi cổng HTTP 502, 504 và 520–527, không gửi lại POST tới cùng máy chủ. Chuyển sang JUDGE0_BACKUP_URL nếu có và chưa nhận token; nếu không, báo máy chủ biên dịch đang hỏng. Yêu cầu đọc kết quả được thử lại tối đa hai lần.
- Gửi và nhận mã, dữ liệu vào, kết quả qua base64. Máy chủ dự phòng cũng phải hỗ trợ base64_encoded=true.
- JUDGE_MAX_POLLS mặc định 45 cho mọi chuyên đề. Chuoi_ThucHanh.html (STRING-P1-V1.4) lưu mã trước khi chạy và gửi baseServerSavedAt.
- Chia tối đa 8 test mỗi nhóm học sinh, 5 mỗi nhóm giáo viên. Nếu toàn bộ nhóm lỗi biên dịch thì bỏ qua các nhóm sau. Mỗi test thực thi vẫn là một submission riêng. Việc chia nhóm có thể tăng thời gian chờ với bộ lớn.
- Chỉ dùng lại test mẫu đạt của cùng học sinh, bài, mã, bộ test và cấu hình. Mỗi lượt nộp mới và chạy tự nhập được thực thi lại. Nếu ghi điểm bị gián đoạn, giữ mã thao tác cũ và thử lại cùng lượt. Kết quả phục hồi nhỏ được giữ tối đa 15 phút.
- Trạng thái lỗi lưu trong CacheService tối đa một giờ. Nếu bộ nhớ đệm bị thu hồi hoặc Apps Script bị ngắt đột ngột, giao diện có thể phải chờ đến giới hạn và kiểm tra lại. Kết quả đã ghi vào Sheets luôn được ưu tiên.

## Kiểm thử

Chạy từ thư mục gốc của kho mã với Node.js. Các bài kiểm thử mô phỏng dịch vụ, không gọi Judge0 hoặc ghi lên Sheets thật.

~~~sh
node tools/verify-v3.mjs
node tools/verify-v31.mjs
node tools/verify-conflicts.mjs
node tools/verify-judge0.mjs
node tools/verify-onecompiler.mjs
~~~
