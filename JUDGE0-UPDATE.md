# Cập nhật chấm C++ qua Judge0

Áp dụng cho BDHS9 từ commit 1a3dfc9. Giữ nguyên tên sheet và các cột cũ; các sheet JudgeResults có thêm cột cuối JUDGE_SERVER. Gói cập nhật chỉ chứa các tệp thay đổi và hướng dẫn.

## Triển khai

1. Sao lưu phiên bản Apps Script và trang học sinh. Dùng bản sao để thử. Giữ lại cấu hình máy chủ, thông tin xác thực riêng và các giới hạn hiện hành.
2. Cập nhật CPP_JudgeService.gs và bổ sung hai thuộc tính trong CPP_Config.gs. JUDGE0_SAMPLE_CACHE_SECONDS mặc định 300 giây, đặt 0 để tắt. JUDGE0_BACKUP_URL mặc định là chuỗi rỗng. Chỉ nhập địa chỉ HTTPS của máy chủ được phép xử lý mã học sinh và test ẩn. Máy chủ dự phòng cần hỗ trợ Judge0 CE và không yêu cầu khóa của máy chủ chính. Máy chủ chính phải dùng địa chỉ đích trực tiếp vì không theo chuyển hướng HTTP.
3. Cập nhật DaySo_ThucHanh.html tại nơi đang phục vụ học sinh. Không dán các tệp trong tools vào Apps Script.
4. Trên môi trường thử, chạy testJudge0Connection() và kiểm tra verdict là ACCEPTED. Hàm thử riêng từng dịch vụ: okServices liệt kê nơi dùng được, services nêu lý do của nơi không dùng được, server là máy được dùng trước. Thử test mẫu, tự nhập, nộp bài và giáo viên chạy test ẩn. Kiểm tra cả bài sai cú pháp và quá thời gian. Kiểm tra một yêu cầu gửi lại cùng operationId chỉ tạo một lượt nộp.
5. Triển khai cùng đợt khi không có lượt đang chấm. Nếu cần quay lui, khôi phục các tệp máy chủ và giao diện đã sao lưu.

## OnlineCompiler.io làm máy chính, Judge0 dự phòng

Khi có khóa, mã được chấm bằng OnlineCompiler.io trước. Không có khóa thì chỉ dùng Judge0 như cũ.

1. Tạo khóa miễn phí tại https://onlinecompiler.io/pricing.
2. Trong Apps Script, mở Project Settings, thêm Script Property tên ONLINECOMPILER_API_KEY. Không ghi khóa vào tệp mã nguồn hoặc GitHub.
3. Cập nhật CPP_JudgeService.gs, chạy testOnlineCompilerConnection(). Kết quả phải có ok:true. Nếu không, xóa thuộc tính trên và xem phần got của mục bị lỗi.
4. Để tắt, xóa ONLINECOMPILER_API_KEY. Không cần triển khai lại.

- Gói miễn phí: 100.000 lượt/tháng, 60 lượt/phút, 4 lượt cùng lúc (theo trang giới hạn của họ). Mỗi test là một lượt.
- Biên dịch bằng GCC 15, GNU C++17, -O2 -Wall. Giới hạn 2 giây tính theo thời gian thực; bộ nhớ là 512 MB, không theo JUDGE_MEMORY_LIMIT.
- Đầu ra bị cắt ở 64 KB. Với bài Chuỗi, phần đầu đã khác đáp án thì tính sai. Các trường hợp còn lại được chạy lại để nhận đủ đầu ra qua tệp, không được thì chuyển sang Judge0. Không chấm trên đầu ra bị cắt.
- Lỗi mạng, quá tải hoặc sai khóa thì chuyển sang Judge0 và không tính là bài sai. Sai khóa thì bỏ qua OnlineCompiler.io trong 5 phút.
- Lượt phân tích của giáo viên cần tùy chọn cảnh báo riêng vẫn dùng Judge0.
- Mã học sinh và dữ liệu vào của test, kể cả test ẩn, được gửi tới OnlineCompiler.io và lưu tới 365 ngày. Đầu ra dài được lưu dạng tệp 60 ngày. Không gửi đáp án, tên, lớp hoặc mã học sinh.

## OneCompiler (tắt mặc định)

Khi bật, OneCompiler đứng giữa OnlineCompiler.io và Judge0.

1. Đặt Script Property ONECOMPILER_API_KEY rồi chạy testOneCompilerConnection() (10 yêu cầu). Chỉ khi ra ok:true máy này mới được dùng để chấm. Đổi khóa hoặc cập nhật phần kiểm tra trong mã thì phải chạy lại.
2. Để tắt, xóa ONECOMPILER_API_KEY.

Tài liệu của OneCompiler không nêu rõ cách báo lỗi, nên mã chỉ kết luận khi có đủ căn cứ:

- Một đoạn kiểm tra được ghép vào cuối bài khi gửi đi, không đổi số dòng của học sinh. Đoạn này báo chương trình đã bắt đầu, đã kết thúc, mã thoát và thời gian CPU.
- Kết quả thiếu dấu kết thúc, bị cắt, lệch dữ liệu vào, báo lỗi khó hiểu, không phải C++17, hoặc chạy từ 2 đến 5 giây CPU đều được chuyển sang Judge0, không tính là sai.
- Nếu Judge0 cũng hỏng, học sinh nhận thông báo lỗi dịch vụ và lượt nộp không bị ghi điểm sai.

## Tên máy chấm

- Mỗi lượt lưu tên máy ở cột cuối JUDGE_SERVER của sheet JudgeResults, ví dụ OnlineCompiler.io hoặc Judge0 (ce.judge0.com). Nếu hai máy cùng tham gia một lượt thì ghi cả hai, nối bằng dấu +.
- Cột được tự thêm ở lần chạy đầu sau khi cập nhật CPP_Config.gs. Lượt cũ để trống. Cột thứ 20 của các sheet này phải đang trống.
- Tên máy hiện trong Chuoi_ThucHanh.html và QuanLyBaiTap.html.

## Phiên thử của giáo viên (Chuoi_ThucHanh.html V1.5)

- Mở bằng mã 9090 hoặc ?preview=1. Chạy mẫu, tự thử và nộp đi qua cùng máy chấm, test và giới hạn với học sinh.
- Lần chạy đầu hỏi mật khẩu giáo viên (TEACHER_PASSWORD), vì mã 9090 nằm công khai trong trang. Phiên có hiệu lực tối đa 6 giờ trong cùng thẻ trình duyệt. Sai 8 lần thì khóa đăng nhập phiên thử 10 phút.
- Không đọc, ghi Sheets và bảng xếp hạng. Kết quả giữ trong CacheService tối đa một giờ.
- Cần cập nhật cả CPP_JudgeService.gs và Chuoi_ThucHanh.html, rồi triển khai phiên bản mới của Web App.

## Hành vi

- Ghép kết quả theo token trên mọi luồng. Token thiếu được chờ có giới hạn. Token trùng, lạ và lỗi hệ thống dừng chấm. Không chuyển lỗi dịch vụ thành điểm sai.
- Với HTTP 429 hoặc 503, chờ tăng dần và thử lại tối đa hai lần cho mỗi yêu cầu. Không tự gửi lại POST bị mất phản hồi hoặc đã thấy token. Nếu máy chủ trả lỗi dù đã nhận bài mà không kèm token, dịch vụ có thể xử lý trùng. Không chuyển máy chủ sau khi đã nhận token hoặc đã chạy một nhóm test.
- Với lỗi cổng HTTP 502, 504 và 520–527, không gửi lại POST tới cùng máy chủ. Chuyển sang JUDGE0_BACKUP_URL nếu có và chưa nhận token; nếu không, báo máy chủ biên dịch đang hỏng. Yêu cầu đọc kết quả được thử lại tối đa hai lần.
- Gửi và nhận mã, dữ liệu vào, kết quả qua base64. Máy chủ dự phòng cũng phải hỗ trợ base64_encoded=true.
- JUDGE_MAX_POLLS mặc định 45 cho mọi chuyên đề. Chuoi_ThucHanh.html (STRING-P1-V1.5) lưu mã trước khi chạy và gửi baseServerSavedAt.
- Chia tối đa 8 test mỗi nhóm học sinh, 5 mỗi nhóm giáo viên. Nếu toàn bộ nhóm lỗi biên dịch thì bỏ qua các nhóm sau. Mỗi test thực thi vẫn là một submission riêng. Việc chia nhóm có thể tăng thời gian chờ với bộ lớn.
- Chỉ dùng lại test mẫu đạt của cùng học sinh, bài, mã, bộ test và cấu hình. Mỗi lượt nộp mới và chạy tự nhập được thực thi lại. Nếu ghi điểm bị gián đoạn, giữ mã thao tác cũ và thử lại cùng lượt. Kết quả phục hồi nhỏ được giữ tối đa 15 phút.
- Trạng thái lỗi lưu trong CacheService tối đa một giờ. Nếu bộ nhớ đệm bị thu hồi hoặc Apps Script bị ngắt đột ngột, giao diện có thể phải chờ đến giới hạn và kiểm tra lại. Kết quả đã ghi vào Sheets luôn được ưu tiên.

## Kiểm thử

Chạy từ thư mục gốc của kho mã với Node.js. Các bài kiểm thử mô phỏng dịch vụ, không gọi Judge0 hoặc ghi lên Sheets thật. verify-onecompiler.mjs cần g++ trên Linux x86-64.

~~~sh
node tools/verify-v3.mjs
node tools/verify-v31.mjs
node tools/verify-conflicts.mjs
node tools/verify-judge0.mjs
node tools/verify-onecompiler.mjs
node tools/verify-onlinecompiler.mjs
node tools/verify-preview.mjs
~~~
