GÓC PHỐ CHƯA LÊN ĐÈN - bản chạy trên máy

1. Cài Flask (một lần):  pip install flask
2. Chạy:  bấm đúp start.bat (Windows) hoặc start.command (Mac), hoặc gõ:  python server.py
   Trình duyệt tự mở http://localhost:5050. Đừng đóng cửa sổ đen khi đang chơi.

Dữ liệu nằm ngay trong thư mục này:
  data/save.json       tiến trình chơi (xóa file này để chơi lại từ đầu)
  data/workshop.json   món, nguyên liệu, mô tả bạn thêm hoặc sửa trong tab Xưởng
  images/              ảnh, chia theo loại:
      mon_an/ nguyen_lieu/ khach/ dia_diem/ canh_nen/ su_kien/ ky_niem/ nang_cap/
    Mỗi thư mục có HUONG_DAN.txt nói rõ tên file cần đặt.
Sao lưu: chép cả hai thư mục data và images.
Nâng cấp game: chép đè thư mục web và file server.py, giữ nguyên data và images.

CẬP NHẬT: bấm "Kiểm tra cập nhật" ở cột bên phải trong game. Game tự tải bản mới từ GitHub,
thay code và nội dung, giữ nguyên data/ và images/ của bạn (code cũ được sao lưu trong data/backup/).

DÀNH CHO TÁC GIẢ: soạn xong trong Xưởng, vào tab Sao lưu bấm "Xuất nội dung", rồi bấm đúp push_content.bat.
