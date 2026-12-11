# STRING_P1 V1.2 – nhánh thử nghiệm

- 44 bài; 132 test mẫu + 133 test ẩn gốc + 44 test giới hạn sinh khi chấm.
- Test giới hạn bao phủ kích thước lớn, dấu cách, dòng rỗng, 18 chữ số, chuỗi con và nén/giải nén. C17 dùng lại ca 18 chữ số ở ngân hàng gốc để kiểm tra giới hạn.
- Chạy cục bộ tại root: `python3 tests/test_string_p1.py` (cần Node.js, Python 3, g++).
- Reference code và test ẩn chỉ lưu repository riêng cho giáo viên. Không xuất bản tests hoặc CodeChamBai.gs trên web học sinh.
- Apps Script: sao lưu; thay CodeChamBai.gs và HTML QuanLyBaiTap_CPP; chạy setupStringP1(); triển khai thử; kiểm tra Judge0, đăng nhập, F5, đổi máy, phản hồi và hồi quy live trước khi đưa học sinh sử dụng.
- CI không thay thế kiểm thử Apps Script/Google Sheets/Judge0 thật. Nhánh main chưa thay đổi.
