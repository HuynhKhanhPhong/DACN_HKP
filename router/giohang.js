const express = require('express');
const { sql, getRequest } = require('../util/db');
const { asyncHandler } = require('../util/help');
const router = express.Router();

// 1. LẤY SỐ LƯỢNG (Badge Header)
router.get('/count/:userId', asyncHandler(async (req, res) => {
    try {
        const { userId } = req.params;
        const request = getRequest();
        request.input('MaNguoiDung', sql.Int, userId);

        const result = await request.query(`
            SELECT Sum(So_Luong) as TongSL 
            FROM Gio_Hang 
            WHERE Ma_Nguoi_Dung = @MaNguoiDung
        `);

        res.json({ success: true, count: result.recordset[0].TongSL || 0 });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, count: 0 });
    }
}));

// 2. LẤY CHI TIẾT GIỎ HÀNG
router.get('/detail/:userId', asyncHandler(async (req, res) => {
    const { userId } = req.params;
    const request = getRequest();
    request.input('MaNguoiDung', sql.Int, userId);

    const query = `
        SELECT 
            gh.Ma_Chi_Tiet, 
            gh.So_Luong,
            gh.Gia_Thanh, 
            sp.Ma_San_Pham,
            sp.Ten_San_Pham, 
            sp.Hinh_Anh, 
            ISNULL(ct.Ten_Huong, N'') AS Ten_Huong,
            ISNULL(ct.Ten_Trong_Luong, N'') AS Ten_Trong_Luong,
            ct.Gia_Ban,
            ct.So_Luong_Ton_Tong AS Ton_Kho
        FROM Gio_Hang gh
        JOIN Chi_Tiet_San_Pham ct ON gh.Ma_Chi_Tiet = ct.Ma_Chi_Tiet
        JOIN San_Pham sp ON ct.Ma_San_Pham = sp.Ma_San_Pham
        WHERE gh.Ma_Nguoi_Dung = @MaNguoiDung
    `;

    const result = await request.query(query);
    res.json({ success: true, items: result.recordset });
}));

// 3. THÊM / SỬA GIỎ HÀNG 
router.post('/', asyncHandler(async (req, res) => {
    const { maNguoiDung, maChiTiet, soLuongMoi, type } = req.body;

    const request = getRequest();
    request.input('MaNguoiDung', sql.Int, maNguoiDung);
    request.input('MaChiTiet', sql.Int, maChiTiet);

    // 1: LẤY GIÁ BÁN HIỆN TẠI CỦA SẢN PHẨM
    const priceQuery = `SELECT Gia_Ban FROM Chi_Tiet_San_Pham WHERE Ma_Chi_Tiet = @MaChiTiet`;
    const priceResult = await request.query(priceQuery);

    if (priceResult.recordset.length === 0) {
        return res.status(404).json({ success: false, message: "Sản phẩm không tồn tại" });
    }

    const donGia = priceResult.recordset[0].Gia_Ban;

    // BƯỚC 2: KIỂM TRA SẢN PHẨM ĐÃ CÓ TRONG GIỎ CHƯA
    const checkQuery = `SELECT So_Luong FROM Gio_Hang WHERE Ma_Nguoi_Dung = @MaNguoiDung AND Ma_Chi_Tiet = @MaChiTiet`;
    const checkResult = await request.query(checkQuery);

    if (checkResult.recordset.length > 0) {
        // --- UPDATE ---
        let currentQty = checkResult.recordset[0].So_Luong;
        let finalQty = 0;

        if (type === 'UPDATE') {
            finalQty = parseInt(soLuongMoi);
        } else {
            finalQty = currentQty + parseInt(soLuongMoi);
        }

        let giaThanh = finalQty * donGia;

        request.input('FinalQty', sql.Int, finalQty);
        request.input('GiaThanh', sql.Decimal(18, 2), giaThanh);

        const updateSql = `
            UPDATE Gio_Hang 
            SET So_Luong = @FinalQty, Gia_Thanh = @GiaThanh
            WHERE Ma_Nguoi_Dung = @MaNguoiDung AND Ma_Chi_Tiet = @MaChiTiet
        `;
        await request.query(updateSql);

    } else {
        // --- INSERT ---
        let finalQty = parseInt(soLuongMoi);
        let giaThanh = finalQty * donGia;

        request.input('FinalQty', sql.Int, finalQty);
        request.input('GiaThanh', sql.Decimal(18, 2), giaThanh);

        const insertSql = `
            INSERT INTO Gio_Hang (Ma_Nguoi_Dung, Ma_Chi_Tiet, So_Luong, Gia_Thanh)
            VALUES (@MaNguoiDung, @MaChiTiet, @FinalQty, @GiaThanh)
        `;
        await request.query(insertSql);
    }

    res.json({ success: true, message: "Cập nhật giỏ hàng thành công" });
}));

// 4. XÓA SẢN PHẨM
router.delete('/', asyncHandler(async (req, res) => {
    const { maNguoiDung, maChiTiet } = req.body;
    const request = getRequest();
    request.input('MaNguoiDung', sql.Int, maNguoiDung);
    request.input('MaChiTiet', sql.Int, maChiTiet);

    await request.query(`DELETE FROM Gio_Hang WHERE Ma_Nguoi_Dung = @MaNguoiDung AND Ma_Chi_Tiet = @MaChiTiet`);

    res.json({ success: true, message: "Đã xóa sản phẩm" });
}));

// 5. MUA LẠI (REORDER)
router.post('/reorder', asyncHandler(async (req, res) => {
    const { maNguoiDung, maDonHang } = req.body;
    const request = getRequest();

    // 1. Lấy danh sách sản phẩm cũ
    request.input('MaDonHang', sql.Int, maDonHang);
    const itemsResult = await request.query(`
        SELECT Ma_Chi_Tiet, So_Luong 
        FROM Chi_Tiet_Don_Hang 
        WHERE Ma_Don_Hang = @MaDonHang
    `);

    const items = itemsResult.recordset;
    if (items.length === 0) {
        return res.status(400).json({ success: false, message: "Đơn hàng không có sản phẩm." });
    }

    // 2. Thêm vào giỏ (Lặp qua từng món)
    let addedCount = 0;

    for (const item of items) {
        try {
            const loopReq = getRequest();
            loopReq.input('MaNguoiDung', sql.Int, maNguoiDung);
            loopReq.input('MaChiTiet', sql.Int, item.Ma_Chi_Tiet);

            // A. Lấy giá bán HIỆN TẠI
            const priceRes = await loopReq.query(`SELECT Gia_Ban FROM Chi_Tiet_San_Pham WHERE Ma_Chi_Tiet = @MaChiTiet AND Trang_Thai = 1`);

            if (priceRes.recordset.length > 0) {
                const donGia = priceRes.recordset[0].Gia_Ban;
                const soLuongThem = item.So_Luong;

                // B. Kiểm tra giỏ hàng
                const checkRes = await loopReq.query(`SELECT So_Luong FROM Gio_Hang WHERE Ma_Nguoi_Dung = @MaNguoiDung AND Ma_Chi_Tiet = @MaChiTiet`);

                if (checkRes.recordset.length > 0) {
                    // UPDATE cộng dồn
                    const newQty = checkRes.recordset[0].So_Luong + soLuongThem;
                    const newTotal = newQty * donGia;

                    loopReq.input('NewQty', sql.Int, newQty);
                    loopReq.input('NewTotal', sql.Decimal(18, 2), newTotal);

                    await loopReq.query(`UPDATE Gio_Hang SET So_Luong = @NewQty, Gia_Thanh = @NewTotal WHERE Ma_Nguoi_Dung = @MaNguoiDung AND Ma_Chi_Tiet = @MaChiTiet`);
                } else {
                    // INSERT mới
                    const newTotal = soLuongThem * donGia;
                    loopReq.input('NewQty', sql.Int, soLuongThem);
                    loopReq.input('NewTotal', sql.Decimal(18, 2), newTotal);

                    await loopReq.query(`INSERT INTO Gio_Hang (Ma_Nguoi_Dung, Ma_Chi_Tiet, So_Luong, Gia_Thanh) VALUES (@MaNguoiDung, @MaChiTiet, @NewQty, @NewTotal)`);
                }
                addedCount++;
            }
        } catch (e) {
            console.error(`Lỗi add item ${item.Ma_Chi_Tiet}:`, e.message);
        }
    }

    res.json({ success: true, message: `Đã thêm ${addedCount} sản phẩm vào giỏ hàng.` });
}));

// 6. [POST] KIỂM TRA VOUCHER (Sử dụng SP_KiemTraVoucher)
router.post('/check-voucher', asyncHandler(async (req, res) => {
    const { code, totalAmount } = req.body;
    const request = getRequest();

    // Tham số đầu vào cho SP
    request.input('Ma_Giam_Gia', sql.NVarChar(50), code);
    request.input('Tong_Tien_Hang', sql.Decimal(18, 2), totalAmount);

    // Gọi Stored Procedure để kiểm tra và tính toán giảm giá
    const result = await request.execute('SP_KiemTraVoucher');

    const voucherResult = result.recordset[0];

    if (voucherResult.Success === 1) {
        res.json({
            success: true,
            discount: voucherResult.Discount,
            message: voucherResult.Message,
            minOrder: voucherResult.MinOrder
        });
    } else {
        // Xử lý thông báo đặc biệt nếu thiếu giá trị tối thiểu
        let message = voucherResult.Message;
        if (voucherResult.MinOrder > 0 && totalAmount < voucherResult.MinOrder) {
            // Dùng Intl.NumberFormat cho việc format tiền (trong Node.js)
            message = `Đơn hàng chưa đủ ${new Intl.NumberFormat('vi-VN').format(voucherResult.MinOrder)} đ để dùng mã này.`;
        }

        res.json({
            success: false,
            message: message
        });
    }
}));
// 7. [GET] GỢI Ý MÃ GIẢM GIÁ
router.get('/suggest-vouchers', asyncHandler(async (req, res) => {
    const { query, totalAmount } = req.query;
    if (!query || !totalAmount) {
        return res.json([]);
    }

    const request = getRequest();

    // Đảm bảo truyền đúng 2 tham số mới của SP
    request.input('Tong_Tien_Gio_Hang', sql.Decimal(18, 2), totalAmount);
    request.input('Query', sql.NVarChar(50), query);

    const result = await request.execute('SP_GoiYKhuyenMai');

    // Chỉ trả về 5 mã đầu tiên để gợi ý nhanh
    res.json(result.recordset.slice(0, 5));
}));
module.exports = router;