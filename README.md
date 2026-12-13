# HD BizFlow – Landing Page

Trang giới thiệu hệ sinh thái **HD BizFlow**: HD Retail, HD Coffee, HD Fleet, HD Employees.

- Trang tĩnh: `index.html` + thư mục `assets/` (logo SVG, font HD Flow, ảnh màn hình app). Không cần build.
- Trang chạy: https://www.hd-bizflow.vn (HD Pilot: https://www.hd-bizflow.vn/pilot)
- HD Employees: https://www.hd-bizflow.vn/employees/ (Vercel chuyển tiếp `/employees/*` sang https://hd-employees-staging.pages.dev, xem `rewrites` trong `vercel.json`; mã nguồn app ở repo `hd-employees`)
- HD SportHub: https://www.hd-bizflow.vn/sporthub/ (Vercel chuyển tiếp `/sporthub/*` sang https://hd-sporthub-staging.pages.dev/sporthub/*, giữ nguyên tiền tố `/sporthub/` vì app dùng base href; mã nguồn ở repo `HD-SportHub`)
- HD Fleet: https://www.hd-bizflow.vn/fleet/ (Vercel chuyển tiếp `/fleet/*` sang https://hd-fleet.huynhhaidanggh.workers.dev, xem `rewrites` trong `vercel.json`; mã nguồn app ở repo `hd-fleet`)
- HD Coffee: https://www.hd-bizflow.vn/coffee/ (Vercel chuyển tiếp `/coffee/*` sang https://hd-coffee.pages.dev, xem `rewrites` trong `vercel.json`; mã nguồn app ở repo `hd-coffee`)
- Core (Control Center tổng, chỉ Platform Admin + xác thực 2 lớp): https://www.hd-bizflow.vn/core/ (thư mục `core/`, gọi hàm `hd_core_admin` của dự án Supabase chung; migration ở repo `hd-bizflow-core`)
- Triển khai: Vercel, tự động khi đẩy code lên nhánh `main`.
- Liên hệ: Hotline 0907.704.429

© 2026 HD BizFlow · Powered by Hải Đăng
