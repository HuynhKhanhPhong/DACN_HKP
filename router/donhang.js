// File: router/donhang.js

const express = require('express');
const { sql, getRequest } = require('../util/db');
const { executeSP, asyncHandler } = require('../util/help');
const { authorize } = require('../middleware/auth');
const router = express.Router();

// 1.[GET] /donhang/payment-info (Giữ nguyên)
router.get('/payment-info', asyncHandler(async (req, res) => {
    const request = getRequest();

    const query = `
 SELECT Ten_Ngan_Hang, So_Tai_Khoan, Ten_Chu_Tai_Khoan 
 FROM Phuong_Thuc_Thanh_Toan 
 WHERE Ma_Phuong_Thuc = 2
 `;
    const result = await request.query(query);

    if (result.recordset.length > 0) {
        res.json({ success: true, bankInfo: result.recordset[0] });
    } else {
        res.status(404).json({ success: false, message: "Chưa cấu hình ngân hàng" });
    }
}));

// 2. [POST] /donhang/checkout - Đặt hàng (Đã sửa lỗi Too Many Arguments)
router.post('/checkout', asyncHandler(async (req, res) => {
    // Phi_Giao_Hang được nhận từ frontend NHƯNG KHÔNG ĐƯỢC TRUYỀN VÀO SP
    const { maThanhToan, tenNguoiNhan, sdtNguoiNhan, diaChiGiao, phiGiaoHang, ghiChu, items, voucherCode, lat, lng } = req.body;

    const maNguoiDat = req.user ? req.user.Ma_Nguoi_Dung : req.body.maNguoiDat;

    if (!items || items.length === 0) return res.status(400).json({ message: 'Giỏ hàng rỗng.' });

    try {
        const request = getRequest();

        // Tạo TVP (Table-Valued Parameter)
        const tvpItems = new sql.Table();
        tvpItems.columns.add('Ma_Chi_Tiet', sql.Int);
        tvpItems.columns.add('So_Luong', sql.Int);
        tvpItems.columns.add('Don_Gia', sql.Decimal(18, 2));

        items.forEach(item => tvpItems.rows.add(item.maChiTiet, item.soLuong, item.donGia));

        // CHỈ TRUYỀN 10 THAM SỐ ĐẦU VÀO ĐÚNG THỨ TỰ CỦA SP:
        request.input('Ma_Nguoi_Dat', sql.Int, maNguoiDat);
        request.input('Ma_Phuong_Thuc', sql.Int, maThanhToan);
        request.input('Ten_Nguoi_Nhan', sql.NVarChar(100), tenNguoiNhan);
        request.input('SDT_Nguoi_Nhan', sql.NVarChar(15), sdtNguoiNhan);
        request.input('Dia_Chi_Giao', sql.NVarChar(255), diaChiGiao);

        request.input('Lat_Giao', sql.Float, lat || null);
        request.input('Lng_Giao', sql.Float, lng || null);
        request.input('Ma_Code_Voucher', sql.NVarChar(50), voucherCode || null);
        request.input('Ghi_Chu', sql.NVarChar(500), ghiChu || '');
        request.input('Items', tvpItems);

        // Gọi SP đã viết (SP_ThemDonHang)
        const result = await request.execute('SP_ThemDonHang');

        // SP_ThemDonHang trả về Ma_Don_Hang, Phi_Ship, Voucher_Giam
        res.status(201).json({
            success: true,
            message: 'Đặt hàng thành công.',
            maDonHang: result.recordset[0].Ma_Don_Hang
        });

    } catch (error) {
        console.error("Lỗi Checkout:", error);
        // Kiểm tra nếu lỗi là từ RAISERROR của SQL
        const sqlMsgMatch = error.message ? error.message.match(/Error: (.+)/) : null;
        const msg = sqlMsgMatch ? sqlMsgMatch[1] : (error.message ? error.message.split('\n')[0] : 'Lỗi đặt hàng');
        res.status(400).json({ success: false, message: msg });
    }
}));

// --- 3. [GET] LẤY DANH SÁCH ĐƠN HÀNG  ---
router.get('/list', asyncHandler(async (req, res) => {
    // ... (Giữ nguyên)
    const { status, userId } = req.query;
    const maNguoiDung = req.user && req.user.Vai_Tro !== 'Admin'
        ? req.user.Ma_Nguoi_Dung
        : (userId || null);

    try {
        const request = getRequest();

        // Input cho SP_LocDonHangTheoTrangThai
        request.input('Trang_Thai', sql.NVarChar(50), status || null);
        request.input('Ma_Nguoi_Dung', sql.Int, maNguoiDung);

        // Gọi SP
        const result = await request.execute('SP_LocDonHangTheoTrangThai');

        res.status(200).json({ success: true, orders: result.recordset });

    } catch (error) {
        console.error("Lỗi lấy danh sách đơn hàng:", error);
        res.status(500).json({ success: false, message: "Lỗi server khi tải danh sách đơn hàng" });
    }
}));


// 4. [GET] Lịch sử & Chi tiết đơn (Giữ nguyên)
router.get('/history/:userId', asyncHandler(async (req, res) => {
    const request = getRequest();
    request.input('Ma_Nguoi_Dung', sql.Int, req.params.userId);
    const result = await request.execute('SP_LayLichSuDonHang');
    res.status(200).json({ success: true, orders: result.recordset });
}));

router.get('/details/:orderId', asyncHandler(async (req, res) => {
    const request = getRequest();
    request.input('Ma_Don_Hang', sql.Int, req.params.orderId);
    const result = await request.execute('SP_ChiTietDonHang_KiemHang');
    if (result) {
        res.status(200).json({
            orderInfo: result.recordsets[0][0],
            items: result.recordsets[1],
            shippingHistory: result.recordsets[2]
        });
    }
}));
// [POST] Hủy đơn hàng (Giữ nguyên)
router.post('/cancel', asyncHandler(async (req, res) => {
    const { maDonHang, lyDo } = req.body;
    const request = getRequest();

    request.input('Ma_Don_Hang', sql.Int, maDonHang);
    request.input('Ly_Do', sql.NVarChar(200), lyDo || 'Khách hàng hủy');

    try {
        await request.execute('SP_HuyDonHang');
        res.json({ success: true, message: "Đã hủy đơn hàng thành công." });
    } catch (err) {
        console.error("Lỗi hủy đơn:", err);
        // Lấy message từ SQL RAISERROR
        const msg = err.message ? err.message.split('\n')[0] : "Lỗi hệ thống";
        res.status(400).json({ success: false, message: msg });
    }
}));
// [POST] Xác nhận đã thanh toán (Giữ nguyên)
router.post('/confirm-payment', asyncHandler(async (req, res) => {
    const { maDonHang, soTien, maPhuongThuc } = req.body; // maPhuongThuc = 2 (ACB)
    const request = getRequest();

    request.input('MaDonHang', sql.Int, maDonHang);
    request.input('MaPhuongThuc', sql.Int, maPhuongThuc);
    request.input('SoTien', sql.Decimal(18, 2), soTien);

    // 1. Ghi lịch sử vào bảng Thanh_Toan
    await request.query(`
 INSERT INTO Thanh_Toan (Ma_Don_Hang, Ma_Phuong_Thuc, So_Tien, Noi_Dung_Giao_Dich)
 VALUES (@MaDonHang, @MaPhuongThuc, @SoTien, CONCAT('Thanh toan DH', @MaDonHang))
 `);

    // 2. Cập nhật trạng thái đơn hàng -> Đã thanh toán
    await request.query(`
 UPDATE Don_Hang 
 SET Tinh_Trang_Thanh_Toan = N'Đã thanh toán' 
 WHERE Ma_Don_Hang = @MaDonHang
 `);

    res.json({ success: true, message: "Đã xác nhận thanh toán" });
}));
module.exports = router;