// File: router/admin.js

const express = require('express');
const { sql, getRequest } = require('../util/db');
const { executeSP, asyncHandler } = require('../util/help');
const { authorize } = require('../middleware/auth');

const router = express.Router();


//HELPER FUNCTIONS


// Hàm lấy ID người thực hiện (Đã khôi phục)
function getUserIdFromRequest(req) {
    return req.body.maNguoiDung || req.query.maNguoiDung;
}

// Hàm lấy ID người dùng từ token (nếu có)
function getUserId(req) {
    return req.user?.id || getUserIdFromRequest(req);
}


//I. DASHBOARD & BÁO CÁO (Statistics)


// 1. [GET] THỐNG KÊ TỔNG QUAN DOANH THU (DASHBOARD)
router.get('/stats/revenue-overview', asyncHandler(async (req, res) => {
    const { from, to } = req.query;
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const request = getRequest();
    request.input('Tu_Ngay', sql.Date, from ? new Date(from) : firstDay);
    request.input('Den_Ngay', sql.Date, to ? new Date(to) : lastDay);

    const result = await request.execute('SP_BaoCaoTongQuanDoanhThu');

    res.json({
        success: true,
        overview: result.recordsets[0][0] || {},
        topProducts: result.recordsets[1] || []
    });
}));

// 2. [GET] BÁO CÁO DOANH THU THEO THÁNG
router.get('/stats/monthly-revenue', asyncHandler(async (req, res) => {
    const { year, month } = req.query;

    if (!year || !month) {
        const now = new Date();
        req.query.year = now.getFullYear();
        req.query.month = now.getMonth() + 1;
    }

    const request = getRequest();
    request.input('Nam', sql.Int, req.query.year);
    request.input('Thang', sql.Int, req.query.month);

    const result = await request.execute('SP_BaoCaoDoanhThuTheoThang');

    res.json({
        success: true,
        report: result.recordset[0] || {}
    });
}));

// 3. [GET] BÁO CÁO XUẤT NHẬP TỒN (Sử dụng View)
router.get('/inventory/import-export-report', asyncHandler(async (req, res) => {
    const { maChiTiet, tenSanPham } = req.query;
    const request = getRequest();

    let query = `SELECT * FROM VW_BaoCaoXuatNhapTon WHERE 1=1`;

    if (maChiTiet) {
        query += ` AND Ma_Chi_Tiet = @maChiTiet`;
        request.input('maChiTiet', sql.Int, parseInt(maChiTiet));
    }

    if (tenSanPham) {
        query += ` AND Ten_San_Pham LIKE @tenSanPham`;
        request.input('tenSanPham', sql.NVarChar, `%${tenSanPham}%`);
    }

    query += ` ORDER BY Ten_San_Pham, Ma_Chi_Tiet`;

    const result = await request.query(query);
    res.json({
        success: true,
        report: result.recordset
    });
}));


//II. QUẢN LÝ ĐƠN HÀNG & SHIPPER (Orders)


// 1. [GET] LẤY DANH SÁCH ĐƠN HÀNG
router.get('/orders', asyncHandler(async (req, res) => {
    const { status, startDate, endDate } = req.query;
    const request = getRequest();

    if (status) request.input('Trang_Thai_Loc', sql.NVarChar(50), status);
    if (startDate) request.input('Tu_Ngay', sql.Date, startDate);
    if (endDate) request.input('Den_Ngay', sql.Date, endDate);

    const result = await request.execute('SP_LayDanhSachDonHang');
    res.json({ success: true, orders: result.recordset });
}));

// 2. [POST] XÁC NHẬN/DUYỆT ĐƠN HÀNG VÀ GÁN SHIPPER
router.post('/order/approve', authorize('Duyệt đơn'), asyncHandler(async (req, res) => {
    const { maDonHang, maShipper, maNguoiXacNhan } = req.body;

    const result = await executeSP('SP_CapNhatTrangThaiVaGanShipper', [
        { name: 'Ma_Don_Hang', type: sql.Int, value: maDonHang },
        { name: 'Ma_Shipper', type: sql.Int, value: maShipper || null },
        { name: 'Ma_Nguoi_Xac_Nhan', type: sql.Int, value: maNguoiXacNhan }
    ], res);

    if (result) {
        res.json({ success: true, message: "Đã xác nhận đơn hàng thành công." });
    }
}));

// 3. [POST] CẬP NHẬT TRẠNG THÁI GIAO HÀNG (Shipper)
router.post('/order/update-shipping-status', asyncHandler(async (req, res) => {
    const { maDonHang, trangThaiMoi, ghiChu } = req.body;
    const maNguoiDung = getUserIdFromRequest(req);

    const shipperRes = await getRequest().input('Ma_Nguoi_Dung', sql.Int, maNguoiDung)
        .query('SELECT Ma_Shipper FROM Shipper WHERE Ma_Nguoi_Dung = @Ma_Nguoi_Dung');

    if (!shipperRes.recordset || shipperRes.recordset.length === 0) {
        return res.status(403).json({ success: false, message: "Người dùng không có vai trò Shipper." });
    }

    const maShipperId = shipperRes.recordset[0].Ma_Shipper;

    const result = await executeSP('SP_Shipper_CapNhatDonHang', [
        { name: 'Ma_Don_Hang', type: sql.Int, value: maDonHang },
        { name: 'Ma_Shipper_ID', type: sql.Int, value: maShipperId },
        { name: 'Trang_Thai_Moi', type: sql.NVarChar(100), value: trangThaiMoi },
        { name: 'Ghi_Chu', type: sql.NVarChar(255), value: ghiChu || null }
    ], res);

    if (result) {
        res.json({ success: true, message: `Đã cập nhật trạng thái đơn hàng #${maDonHang} sang '${trangThaiMoi}'.` });
    }
}));

// 4. [GET] LẤY DANH SÁCH ĐƠN HÀNG CỦA SHIPPER
router.get('/shipper/orders', asyncHandler(async (req, res) => {
    const maNguoiDung = getUserIdFromRequest(req);
    const { status } = req.query;

    const shipperRes = await getRequest().input('Ma_Nguoi_Dung', sql.Int, maNguoiDung)
        .query('SELECT Ma_Shipper FROM Shipper WHERE Ma_Nguoi_Dung = @Ma_Nguoi_Dung');

    if (!shipperRes.recordset || shipperRes.recordset.length === 0) {
        return res.status(403).json({ success: false, message: "Người dùng này không phải là Shipper hoặc chưa được gán ID Shipper." });
    }

    const maShipper = shipperRes.recordset[0].Ma_Shipper;
    const request = getRequest();
    request.input('Ma_Shipper', sql.Int, maShipper);
    if (status) request.input('Trang_Thai_Loc', sql.NVarChar(50), status);

    const result = await request.execute('SP_Shipper_LayDanhSachDonHang');
    res.json({ success: true, orders: result.recordset });
}));


//III. QUẢN LÝ SẢN PHẨM - DANH MỤC - ĐÁNH GIÁ (Catalog)


// --- A. Danh Mục (Categories) ---
router.get('/categories', asyncHandler(async (req, res) => {
    try {
        const request = getRequest();
        const query = `SELECT Ma_Danh_Muc, Ten_Danh_Muc, Mo_Ta, Hinh_Anh FROM Danh_Muc ORDER BY Ten_Danh_Muc ASC;`;
        const result = await request.query(query);
        res.json({ success: true, categories: result.recordset });
    } catch (error) {
        console.error('Error fetching categories:', error);
        res.status(500).json({ success: false, message: "Lỗi server khi lấy danh sách danh mục.", error: error.message });
    }
}));

router.post('/categories/add', asyncHandler(async (req, res) => {
    const { tenDanhMuc, moTa, hinhAnh } = req.body;
    if (!tenDanhMuc) return res.status(400).json({ success: false, message: "Thiếu tên danh mục." });

    try {
        const request = getRequest();
        const query = `
            INSERT INTO Danh_Muc (Ten_Danh_Muc, Mo_Ta, Hinh_Anh) VALUES (@Ten_Danh_Muc, @Mo_Ta, @Hinh_Anh);
            SELECT SCOPE_IDENTITY() AS Ma_Danh_Muc_Moi;
        `;
        const result = await request
            .input('Ten_Danh_Muc', sql.NVarChar(100), tenDanhMuc)
            .input('Mo_Ta', sql.NVarChar(255), moTa || null)
            .input('Hinh_Anh', sql.NVarChar(255), hinhAnh || 'img/category-default.jpg')
            .query(query);

        if (result.recordset && result.recordset.length > 0) {
            res.json({ success: true, message: "Thêm danh mục mới thành công!", maDanhMucMoi: result.recordset[0].Ma_Danh_Muc_Moi });
        }
    } catch (error) {
        console.error('Error adding category:', error);
        res.status(500).json({ success: false, message: "Lỗi server khi thêm danh mục.", error: error.message });
    }
}));

// --- B. Sản Phẩm Cơ Bản (Base Products) ---
router.get('/products/base', asyncHandler(async (req, res) => {
    const sqlQuery = `SELECT sp.Ma_San_Pham, sp.Ten_San_Pham, sp.Mo_Ta, sp.Ma_Danh_Muc, sp.Hinh_Anh FROM dbo.San_Pham sp ORDER BY sp.Ma_San_Pham ASC;`;
    const result = await getRequest().query(sqlQuery);
    if (result.recordset) res.json({ success: true, baseProducts: result.recordset });
    else res.status(500).json({ success: false, message: "Lỗi khi truy vấn danh sách sản phẩm cơ bản." });
}));

router.get('/products/base/:maSanPham', asyncHandler(async (req, res) => {
    const { maSanPham } = req.params;
    if (!maSanPham) return res.status(400).json({ success: false, message: "Thiếu mã sản phẩm." });

    try {
        const query = `
            SELECT sp.Ma_San_Pham, sp.Ten_San_Pham, sp.Mo_Ta, sp.Gia_Goc, sp.Thuong_Hieu, sp.Hinh_Anh, sp.Ma_Danh_Muc, sp.Trang_Thai, sp.Luot_Ban, sp.La_San_Pham_Hot, sp.Ngay_Tao, dm.Ten_Danh_Muc
            FROM San_Pham sp LEFT JOIN Danh_Muc dm ON sp.Ma_Danh_Muc = dm.Ma_Danh_Muc WHERE sp.Ma_San_Pham = @Ma_San_Pham;
        `;
        const result = await getRequest().input('Ma_San_Pham', sql.Int, parseInt(maSanPham)).query(query);
        if (result.recordset.length > 0) res.json({ success: true, product: result.recordset[0] });
        else res.status(404).json({ success: false, message: "Không tìm thấy sản phẩm." });
    } catch (error) {
        console.error('Error fetching product details:', error);
        res.status(500).json({ success: false, message: "Lỗi server khi lấy thông tin sản phẩm.", error: error.message });
    }
}));

router.post('/products/base/add', asyncHandler(async (req, res) => {
    const { tenSanPham, maDanhMuc, thuongHieu, giaGoc, moTa, hinhAnh, trangThai } = req.body;
    if (!tenSanPham || !maDanhMuc || !giaGoc) return res.status(400).json({ success: false, message: "Thiếu thông tin bắt buộc." });

    try {
        const query = `
            INSERT INTO San_Pham (Ten_San_Pham, Ma_Danh_Muc, Thuong_Hieu, Gia_Goc, Mo_Ta, Hinh_Anh, Trang_Thai, Ngay_Tao) 
            VALUES (@Ten_San_Pham, @Ma_Danh_Muc, @Thuong_Hieu, @Gia_Goc, @Mo_Ta, @Hinh_Anh, @Trang_Thai, GETDATE());
            SELECT SCOPE_IDENTITY() AS Ma_San_Pham_Moi;
        `;
        const result = await getRequest()
            .input('Ten_San_Pham', sql.NVarChar(150), tenSanPham)
            .input('Ma_Danh_Muc', sql.Int, parseInt(maDanhMuc))
            .input('Thuong_Hieu', sql.NVarChar(100), thuongHieu || null)
            .input('Gia_Goc', sql.Decimal(18, 2), parseFloat(giaGoc))
            .input('Mo_Ta', sql.NVarChar(sql.MAX), moTa || null)
            .input('Hinh_Anh', sql.NVarChar(255), hinhAnh || 'img/default.jpg')
            .input('Trang_Thai', sql.Bit, trangThai ? 1 : 1)
            .query(query);
        if (result.recordset && result.recordset.length > 0) res.json({ success: true, message: "Thêm sản phẩm mới thành công!", maSanPhamMoi: result.recordset[0].Ma_San_Pham_Moi });
        else res.status(500).json({ success: false, message: "Không thể thêm sản phẩm mới." });
    } catch (error) {
        console.error('Error adding product:', error);
        res.status(500).json({ success: false, message: "Lỗi server khi thêm sản phẩm.", error: error.message });
    }
}));

router.post('/products/base/update', asyncHandler(async (req, res) => {
    const { maSanPham, tenSanPham, maDanhMuc, thuongHieu, giaGoc, moTa, hinhAnh, trangThai, laSanPhamHot } = req.body;
    if (!maSanPham || !tenSanPham || !maDanhMuc || !giaGoc) return res.status(400).json({ success: false, message: "Thiếu thông tin bắt buộc." });

    try {
        const query = `
            UPDATE San_Pham SET Ten_San_Pham=@Ten_San_Pham, Ma_Danh_Muc=@Ma_Danh_Muc, Thuong_Hieu=@Thuong_Hieu, Gia_Goc=@Gia_Goc, Mo_Ta=@Mo_Ta, Hinh_Anh=@Hinh_Anh, Trang_Thai=@Trang_Thai, La_San_Pham_Hot=@La_San_Pham_Hot
            WHERE Ma_San_Pham = @Ma_San_Pham; SELECT @@ROWCOUNT AS RowsAffected;
        `;
        const result = await getRequest()
            .input('Ma_San_Pham', sql.Int, parseInt(maSanPham))
            .input('Ten_San_Pham', sql.NVarChar(150), tenSanPham)
            .input('Ma_Danh_Muc', sql.Int, parseInt(maDanhMuc))
            .input('Thuong_Hieu', sql.NVarChar(100), thuongHieu || null)
            .input('Gia_Goc', sql.Decimal(18, 2), parseFloat(giaGoc))
            .input('Mo_Ta', sql.NVarChar(sql.MAX), moTa || null)
            .input('Hinh_Anh', sql.NVarChar(255), hinhAnh || 'img/default.jpg')
            .input('Trang_Thai', sql.Bit, trangThai ? 1 : 0)
            .input('La_San_Pham_Hot', sql.Bit, laSanPhamHot ? 1 : 0)
            .query(query);
        if (result.recordset[0].RowsAffected > 0) res.json({ success: true, message: "Cập nhật sản phẩm thành công!" });
        else res.status(404).json({ success: false, message: "Không tìm thấy sản phẩm để cập nhật." });
    } catch (error) {
        console.error('Error updating product:', error);
        res.status(500).json({ success: false, message: "Lỗi server khi cập nhật sản phẩm.", error: error.message });
    }
}));

// --- C. Biến Thể Sản Phẩm (Variants) ---
router.get('/products/variants', asyncHandler(async (req, res) => {
    const { maSanPham } = req.query;
    let sqlQuery = `
        SELECT ctsp.Ma_Chi_Tiet, ctsp.Ma_San_Pham, sp.Ten_San_Pham, ctsp.Ten_Huong, ctsp.Ten_Trong_Luong, ctsp.Gia_Ban, ctsp.So_Luong_Ton_Tong, ctsp.Trang_Thai, ctsp.Ngay_Tao, sp.Hinh_Anh
        FROM Chi_Tiet_San_Pham ctsp JOIN San_Pham sp ON ctsp.Ma_San_Pham = sp.Ma_San_Pham WHERE 1=1
    `;
    const request = getRequest();
    if (maSanPham && maSanPham !== 'null' && maSanPham !== 'undefined') {
        sqlQuery += ` AND ctsp.Ma_San_Pham = @Ma_San_Pham`;
        request.input('Ma_San_Pham', sql.Int, parseInt(maSanPham));
    }
    sqlQuery += ` ORDER BY ctsp.Ma_Chi_Tiet DESC`;
    const result = await request.query(sqlQuery);
    res.json({ success: true, variants: result.recordset });
}));

router.post('/products/variants/add', asyncHandler(async (req, res) => {
    const { maSanPham, tenHuong, tenTrongLuong, giaBan, soLuongTon, trangThai } = req.body;
    if (!maSanPham || !tenHuong || !tenTrongLuong || !giaBan) return res.status(400).json({ success: false, message: "Thiếu thông tin bắt buộc." });

    try {
        const query = `
            INSERT INTO Chi_Tiet_San_Pham (Ma_San_Pham, Ten_Huong, Ten_Trong_Luong, So_Luong_Ton_Tong, Gia_Ban, Trang_Thai, Ngay_Tao) 
            VALUES (@Ma_San_Pham, @Ten_Huong, @Ten_Trong_Luong, @So_Luong_Ton_Tong, @Gia_Ban, @Trang_Thai, GETDATE());
            SELECT SCOPE_IDENTITY() AS Ma_Chi_Tiet_Moi;
        `;
        const result = await getRequest()
            .input('Ma_San_Pham', sql.Int, parseInt(maSanPham))
            .input('Ten_Huong', sql.NVarChar(50), tenHuong)
            .input('Ten_Trong_Luong', sql.NVarChar(50), tenTrongLuong)
            .input('So_Luong_Ton_Tong', sql.Int, parseInt(soLuongTon) || 0)
            .input('Gia_Ban', sql.Decimal(18, 2), parseFloat(giaBan))
            .input('Trang_Thai', sql.Bit, trangThai ? 1 : 1)
            .query(query);
        if (result.recordset && result.recordset.length > 0) res.json({ success: true, message: "Thêm biến thể mới thành công!", maChiTietMoi: result.recordset[0].Ma_Chi_Tiet_Moi });
        else res.status(500).json({ success: false, message: "Không thể thêm biến thể mới." });
    } catch (error) {
        console.error('Error adding variant:', error);
        res.status(500).json({ success: false, message: "Lỗi server khi thêm biến thể.", error: error.message });
    }
}));

router.get('/products/variant-details/:maCT', asyncHandler(async (req, res) => {
    const { maCT } = req.params;
    const sqlQuery = `
        SELECT ctsp.Ma_Chi_Tiet, sp.Ten_San_Pham, ctsp.Ten_Huong, ctsp.Ten_Trong_Luong, ctsp.Gia_Ban, ctsp.So_Luong_Ton_Tong, ctsp.Trang_Thai
        FROM Chi_Tiet_San_Pham ctsp JOIN San_Pham sp ON ctsp.Ma_San_Pham = sp.Ma_San_Pham WHERE ctsp.Ma_Chi_Tiet = @Ma_Chi_Tiet;
    `;
    const result = await getRequest().input('Ma_Chi_Tiet', sql.Int, maCT).query(sqlQuery);
    if (result.recordset.length > 0) res.json({ success: true, variant: result.recordset[0] });
    else res.status(404).json({ success: false, message: "Không tìm thấy biến thể sản phẩm này." });
}));

router.post('/product/update-variant', asyncHandler(async (req, res) => {
    const { maChiTiet, tenHuong, tenTrongLuong, giaBan, trangThai } = req.body;
    if (!maChiTiet || !tenHuong || !giaBan || trangThai === undefined) return res.status(400).json({ success: false, message: "Thiếu thông tin bắt buộc." });

    const result = await executeSP('SP_CapNhatChiTietSanPham', [
        { name: 'Ma_Chi_Tiet', type: sql.Int, value: maChiTiet },
        { name: 'Ten_Huong', type: sql.NVarChar(50), value: tenHuong },
        { name: 'Ten_Trong_Luong', type: sql.NVarChar(50), value: tenTrongLuong },
        { name: 'Gia_Ban', type: sql.Decimal(18, 2), value: giaBan },
        { name: 'Trang_Thai', type: sql.Bit, value: (trangThai ? 1 : 0) }
    ], res);

    if (result && result.recordset.length > 0) {
        res.json({ success: true, message: result.recordset[0].Thong_Bao });
    }
}));

// --- D. Đánh Giá (Reviews) ---
router.get('/reviews', asyncHandler(async (req, res) => {
    const result = await executeSP('SP_LayDanhSachDanhGia', [], res);
    if (result) res.json({ success: true, reviews: result.recordset });
}));

router.delete('/reviews/delete/:maDanhGia', asyncHandler(async (req, res) => {
    const { maDanhGia } = req.params;
    if (!maDanhGia) return res.status(400).json({ success: false, message: "Thiếu mã đánh giá cần xóa." });

    try {
        const result = await getRequest()
            .input('Ma_Danh_Gia', sql.Int, parseInt(maDanhGia))
            .query('DELETE FROM Danh_Gia WHERE Ma_Danh_Gia = @Ma_Danh_Gia');

        if (result.rowsAffected[0] > 0) res.json({ success: true, message: `Đã xóa đánh giá #${maDanhGia} thành công.` });
        else res.status(404).json({ success: false, message: "Không tìm thấy đánh giá để xóa." });
    } catch (error) {
        console.error('Error deleting review:', error);
        res.status(500).json({ success: false, message: "Lỗi server khi xóa đánh giá.", error: error.message });
    }
}));


//IV. KHO HÀNG & CHUỖI CUNG ỨNG (Inventory & Supply Chain)


// --- A. Tổng Quan & Kho (Warehouses) ---
router.get('/inventory/overview', asyncHandler(async (req, res) => {
    const query = `
        SELECT 
            (SELECT COUNT(*) FROM Kho_Hang) AS Tong_So_Kho,
            (SELECT SUM(ISNULL(So_Luong_Ton_Tong, 0)) FROM Chi_Tiet_San_Pham WHERE Trang_Thai = 1) AS Tong_Ton_Kho_He_Thong,
            (SELECT SUM(ISNULL(So_Luong_Ton_Tong * Gia_Ban, 0)) FROM Chi_Tiet_San_Pham WHERE Trang_Thai = 1) AS Tong_Gia_Tri_Ton_Kho,
            (SELECT COUNT(DISTINCT Ma_San_Pham) FROM Chi_Tiet_San_Pham WHERE Trang_Thai = 1) AS So_SanPham_Dang_Ban,
            (SELECT COUNT(*) FROM Chi_Tiet_San_Pham WHERE Trang_Thai = 1) AS So_Bien_The_Dang_Ban,
            (SELECT COUNT(*) FROM Phieu_Nhap_Kho WHERE NOT EXISTS (SELECT 1 FROM Chi_Tiet_Phieu_Nhap WHERE Ma_PN = Phieu_Nhap_Kho.Ma_PN)) AS So_Phieu_Nhap_Cho_Xu_Ly,
            (SELECT COUNT(*) FROM Phieu_Xuat_Kho WHERE NOT EXISTS (SELECT 1 FROM Chi_Tiet_Phieu_Xuat WHERE Ma_PX = Phieu_Xuat_Kho.Ma_PX)) AS So_Phieu_Xuat_Cho_Xu_Ly,
            (SELECT COUNT(*) FROM Don_Hang WHERE Trang_Thai_Don_Hang = N'Đã xác nhận' AND NOT EXISTS (SELECT 1 FROM Phieu_Xuat_Kho WHERE Ma_Don_Hang = Don_Hang.Ma_Don_Hang)) AS Don_Hang_Cho_Xuat_Kho,
            (SELECT COUNT(*) FROM Phieu_Dat_Hang WHERE Trang_Thai = N'Chờ nhập' OR Trang_Thai IS NULL) AS So_Phieu_Dat_Cho_Nhap
    `;
    const result = await getRequest().query(query);
    res.json({ success: true, overview: result.recordset[0] });
}));

router.get('/inventory/warehouses', asyncHandler(async (req, res) => {
    const result = await getRequest().query('SELECT * FROM Kho_Hang ORDER BY Ma_Kho');
    res.json({ success: true, warehouses: result.recordset });
}));

router.get('/inventory/stock', asyncHandler(async (req, res) => {
    const { maKho } = req.query;
    const request = getRequest();
    if (maKho) await request.input('Ma_Kho', sql.Int, parseInt(maKho));
    const result = await request.execute('SP_BaoCaoTonKhoTheoKho');
    res.json({ success: true, stock: result.recordset });
}));

router.get('/inventory/quick-check/:maChiTiet', asyncHandler(async (req, res) => {
    const { maChiTiet } = req.params;
    const query = `
        SELECT ct.Ma_Chi_Tiet, sp.Ten_San_Pham, ct.Ten_Huong, ct.Ten_Trong_Luong, ct.So_Luong_Ton_Tong AS Tong_Ton, ct.Gia_Ban,
            (SELECT kh.Ten_Kho + ': ' + CAST(ck.So_Luong_Ton AS VARCHAR(10)) + ' | ' FROM Chi_Tiet_Kho ck JOIN Kho_Hang kh ON ck.Ma_Kho = kh.Ma_Kho WHERE ck.Ma_Chi_Tiet = ct.Ma_Chi_Tiet AND ck.So_Luong_Ton > 0 FOR XML PATH(''), TYPE).value('.', 'NVARCHAR(MAX)') AS Chi_Tiet_Ton_Kho
        FROM Chi_Tiet_San_Pham ct JOIN San_Pham sp ON ct.Ma_San_Pham = sp.Ma_San_Pham WHERE ct.Ma_Chi_Tiet = @Ma_Chi_Tiet
    `;
    const result = await getRequest().input('Ma_Chi_Tiet', sql.Int, parseInt(maChiTiet)).query(query);
    if (result.recordset.length === 0) return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' });
    res.json({ success: true, stockInfo: result.recordset[0] });
}));

// --- B. Nhà Cung Cấp (Suppliers) ---
router.get('/inventory/suppliers', asyncHandler(async (req, res) => {
    const query = `
        SELECT ncc.*, (SELECT COUNT(*) FROM Phieu_Dat_Hang WHERE Ma_NCC = ncc.Ma_NCC) AS So_Phieu_Dat, (SELECT MAX(Ngay_Tao) FROM Phieu_Dat_Hang WHERE Ma_NCC = ncc.Ma_NCC) AS Ngay_Dat_Gan_Nhat
        FROM Nha_Cung_Cap ncc WHERE ncc.Trang_Thai = 1 ORDER BY ncc.Ten_NCC
    `;
    const result = await getRequest().query(query);
    res.json({ success: true, suppliers: result.recordset });
}));

router.post('/inventory/supplier/create', asyncHandler(async (req, res) => {
    const { tenNCC, sdt, email, diaChi, mst, nguoiLienHe } = req.body;
    if (!tenNCC) return res.status(400).json({ success: false, message: 'Vui lòng nhập tên nhà cung cấp' });

    if (email) {
        const checkEmail = await getRequest().input('Email', sql.NVarChar(100), email).query('SELECT COUNT(*) AS Count FROM Nha_Cung_Cap WHERE Email = @Email');
        if (checkEmail.recordset[0].Count > 0) return res.status(400).json({ success: false, message: 'Email đã tồn tại trong hệ thống' });
    }

    try {
        const query = `
            INSERT INTO Nha_Cung_Cap (Ten_NCC, SDT, Email, Dia_Chi, MST, Nguoi_Lien_He, Trang_Thai, Ngay_Tao) OUTPUT INSERTED.Ma_NCC
            VALUES (@Ten_NCC, @SDT, @Email, @Dia_Chi, @MST, @Nguoi_Lien_He, 1, GETDATE())
        `;
        const result = await getRequest()
            .input('Ten_NCC', sql.NVarChar(255), tenNCC)
            .input('SDT', sql.NVarChar(15), sdt || null)
            .input('Email', sql.NVarChar(100), email || null)
            .input('Dia_Chi', sql.NVarChar(500), diaChi || null)
            .input('MST', sql.NVarChar(20), mst || null)
            .input('Nguoi_Lien_He', sql.NVarChar(100), nguoiLienHe || null)
            .query(query);
        res.json({ success: true, message: 'Thêm nhà cung cấp thành công', maNCC: result.recordset[0].Ma_NCC });
    } catch (error) {
        console.error('Error creating supplier:', error);
        res.status(500).json({ success: false, message: 'Lỗi khi thêm nhà cung cấp' });
    }
}));

router.delete('/inventory/supplier/delete', asyncHandler(async (req, res) => {
    const { maNCC } = req.body;
    if (!maNCC) return res.status(400).json({ success: false, message: 'Thiếu mã nhà cung cấp' });

    const checkResult = await getRequest().input('MaNCC', sql.Int, maNCC).query('SELECT COUNT(*) AS So_Phieu_Dat FROM Phieu_Dat_Hang WHERE Ma_NCC = @MaNCC');
    if (checkResult.recordset[0].So_Phieu_Dat > 0) return res.status(400).json({ success: false, message: 'Không thể xóa nhà cung cấp vì đang có phiếu đặt hàng liên quan' });

    const result = await getRequest().input('MaNCC', sql.Int, maNCC).query('UPDATE Nha_Cung_Cap SET Trang_Thai = 0 WHERE Ma_NCC = @MaNCC');
    if (result.rowsAffected[0] > 0) res.json({ success: true, message: `Đã vô hiệu hóa nhà cung cấp #${maNCC} thành công` });
    else res.status(404).json({ success: false, message: 'Không tìm thấy nhà cung cấp' });
}));

// --- C. Phiếu Đặt Hàng (Purchase Orders - PO) ---
router.get('/inventory/purchase-orders', asyncHandler(async (req, res) => {
    const { trangThai } = req.query;
    const request = getRequest();
    if (trangThai) request.input('Trang_Thai_Loc', sql.NVarChar(50), trangThai);
    const result = await request.execute('SP_LayDanhSachPhieuDatHang');
    res.json({ success: true, purchaseOrders: result.recordset });
}));

router.get('/inventory/purchase-order/:id', asyncHandler(async (req, res) => {
    const { id } = req.params;
    const request = getRequest();
    if (!id || isNaN(id)) return res.status(400).json({ success: false, message: 'Mã phiếu đặt hàng không hợp lệ' });
    request.input('Ma_PO', sql.Int, parseInt(id));
    const result = await request.execute('SP_LayChiTietPhieuDatHang');

    if (result.recordset && result.recordset.length > 0) {
        const orderInfo = {
            Ma_PO: result.recordset[0].Ma_PO,
            Ma_NCC: result.recordset[0].Nha_Cung_Cap,
            Tong_Tien_Du_Kien: result.recordset[0].Tong_Tien_Du_Kien,
            Ma_Nguoi_Tao: result.recordset[0].Ma_Nguoi_Tao,
            Nguoi_Tao: result.recordset[0].Nguoi_Tao,
            Trang_Thai: result.recordset[0].Trang_Thai
        };
        const items = result.recordset.filter(row => row.Ma_Chi_Tiet).map(row => ({
            Ma_Chi_Tiet: row.Ma_Chi_Tiet,
            So_Luong_Dat: row.So_Luong_Dat,
            Gia_Nhap_Du_Kien: row.Gia_Nhap_Du_Kien,
            Ten_Chi_Tiet_SP: row.Ten_Chi_Tiet_SP,
            Ten_San_Pham: row.Ten_San_Pham
        }));
        res.json({ success: true, order: orderInfo, items: items });
    } else {
        res.status(404).json({ success: false, message: 'Không tìm thấy phiếu đặt hàng' });
    }
}));

router.post('/inventory/purchase-order/create', asyncHandler(async (req, res) => {
    const { maNCC, tenNCC, ghiChu, items } = req.body;
    const maNguoiTao = getUserIdFromRequest(req);
    if (!items || !Array.isArray(items) || items.length === 0) return res.status(400).json({ success: false, message: 'Vui lòng thêm ít nhất một sản phẩm' });
    if (!maNCC) return res.status(400).json({ success: false, message: 'Vui lòng chọn nhà cung cấp' });

    const request = getRequest();
    const transaction = new sql.Transaction(request);
    try {
        await transaction.begin();
        // 1. Tạo phiếu
        let tongSoLuong = 0, tongTienDuKien = 0;
        items.forEach(item => { tongSoLuong += item.So_Luong; tongTienDuKien += item.So_Luong * item.Gia_Nhap; });

        const poResult = await transaction.request()
            .input('Ma_Nguoi_Tao', sql.Int, maNguoiTao)
            .input('Tong_So_Luong', sql.Int, tongSoLuong)
            .input('Tong_Tien_Du_Kien', sql.Decimal(18, 2), tongTienDuKien)
            .input('Ma_NCC', sql.Int, maNCC)
            .input('Ten_NCC', sql.NVarChar(100), tenNCC || null)
            .input('Ghi_Chu', sql.NVarChar(500), ghiChu || '')
            .query(`INSERT INTO Phieu_Dat_Hang (Ma_Nguoi_Tao, Ngay_Tao, Tong_So_Luong, Tong_Tien_Du_Kien, Trang_Thai, Ma_NCC, Ten_NCC, Ghi_Chu) OUTPUT INSERTED.Ma_PO, INSERTED.Ngay_Tao VALUES (@Ma_Nguoi_Tao, GETDATE(), @Tong_So_Luong, @Tong_Tien_Du_Kien, N'Chờ nhập', @Ma_NCC, @Ten_NCC, @Ghi_Chu)`);
        const maPO = poResult.recordset[0].Ma_PO;

        // 2. Thêm chi tiết
        for (const item of items) {
            await transaction.request()
                .input('Ma_PO', sql.Int, maPO)
                .input('Ma_Chi_Tiet', sql.Int, item.Ma_Chi_Tiet)
                .input('So_Luong_Dat', sql.Int, item.So_Luong)
                .input('Gia_Nhap_Du_Kien', sql.Decimal(18, 2), item.Gia_Nhap)
                .query(`INSERT INTO Chi_Tiet_Phieu_Dat_Hang (Ma_PO, Ma_Chi_Tiet, So_Luong_Dat, Gia_Nhap_Du_Kien) VALUES (@Ma_PO, @Ma_Chi_Tiet, @So_Luong_Dat, @Gia_Nhap_Du_Kien)`);
        }
        await transaction.commit();
        res.json({ success: true, message: 'Tạo phiếu đặt hàng thành công', maPO: maPO, ngayTao: poResult.recordset[0].Ngay_Tao });
    } catch (error) {
        await transaction.rollback();
        console.error('Error creating purchase order:', error);
        res.status(500).json({ success: false, message: 'Lỗi khi tạo phiếu đặt hàng: ' + error.message });
    }
}));

router.post('/inventory/purchase-order/approve/:id', asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { ghiChu } = req.body;
    const result = await getRequest()
        .input('Ma_PO', sql.Int, parseInt(id))
        .input('GhiChu', sql.NVarChar(500), ghiChu || '')
        .query(`UPDATE Phieu_Dat_Hang SET Trang_Thai = N'Đã duyệt', Ghi_Chu = ISNULL(Ghi_Chu, '') + N' | Đã duyệt: ' + CONVERT(VARCHAR, GETDATE(), 103) + ISNULL(N' - ' + @GhiChu, '') WHERE Ma_PO = @Ma_PO`);
    if (result.rowsAffected[0] > 0) res.json({ success: true, message: `Đã duyệt phiếu đặt hàng #${id}` });
    else res.status(404).json({ success: false, message: 'Không tìm thấy phiếu đặt hàng' });
}));

router.post('/inventory/purchase-order/cancel/:id', asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { lyDo } = req.body;
    if (!lyDo) return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do hủy' });
    const result = await getRequest()
        .input('Ma_PO', sql.Int, parseInt(id))
        .input('LyDo', sql.NVarChar(500), lyDo)
        .query(`UPDATE Phieu_Dat_Hang SET Trang_Thai = N'Đã hủy', Ghi_Chu = ISNULL(Ghi_Chu, '') + N' | Đã hủy: ' + CONVERT(VARCHAR, GETDATE(), 103) + N' - Lý do: ' + @LyDo WHERE Ma_PO = @Ma_PO`);
    if (result.rowsAffected[0] > 0) res.json({ success: true, message: `Đã hủy phiếu đặt hàng #${id}` });
    else res.status(404).json({ success: false, message: 'Không tìm thấy phiếu đặt hàng' });
}));

router.get('/inventory/purchase-orders/statistics', asyncHandler(async (req, res) => {
    const { thang, nam } = req.query;
    const request = getRequest();
    let query = `
        SELECT (SELECT COUNT(*) FROM Phieu_Dat_Hang) AS Tong_So_PO, (SELECT COUNT(*) FROM Phieu_Dat_Hang WHERE Trang_Thai = N'Chờ nhập') AS PO_Cho_Nhap, (SELECT COUNT(*) FROM Phieu_Dat_Hang WHERE Trang_Thai = N'Đã duyệt') AS PO_Da_Duyet, (SELECT COUNT(*) FROM Phieu_Dat_Hang WHERE Trang_Thai = N'Đã nhập') AS PO_Da_Nhap, (SELECT COUNT(*) FROM Phieu_Dat_Hang WHERE Trang_Thai = N'Đã hủy') AS PO_Da_Huy, (SELECT ISNULL(SUM(Tong_Tien_Du_Kien), 0) FROM Phieu_Dat_Hang WHERE Trang_Thai != N'Đã hủy') AS Tong_Gia_Tri_Dat_Hang
    `;
    if (thang && nam) {
        query += ` , (SELECT COUNT(*) FROM Phieu_Dat_Hang WHERE MONTH(Ngay_Tao) = @Thang AND YEAR(Ngay_Tao) = @Nam) AS PO_Trong_Thang, (SELECT ISNULL(SUM(Tong_Tien_Du_Kien), 0) FROM Phieu_Dat_Hang WHERE MONTH(Ngay_Tao) = @Thang AND YEAR(Ngay_Tao) = @Nam AND Trang_Thai != N'Đã hủy') AS Gia_Tri_Dat_Hang_Thang`;
        request.input('Thang', sql.Int, parseInt(thang));
        request.input('Nam', sql.Int, parseInt(nam));
    }
    const result = await request.query(query);
    res.json({ success: true, statistics: result.recordset[0] });
}));

router.get('/inventory/products-for-po', asyncHandler(async (req, res) => {
    const { search, maDanhMuc } = req.query;
    const request = getRequest();
    let query = `
        SELECT ct.Ma_Chi_Tiet, sp.Ten_San_Pham, ct.Ten_Huong, ct.Ten_Trong_Luong, ct.Gia_Ban AS Gia_Ban_Hien_Tai, ct.So_Luong_Ton_Tong, sp.Gia_Goc, sp.Thuong_Hieu, dm.Ten_Danh_Muc
        FROM Chi_Tiet_San_Pham ct JOIN San_Pham sp ON ct.Ma_San_Pham = sp.Ma_San_Pham JOIN Danh_Muc dm ON sp.Ma_Danh_Muc = dm.Ma_Danh_Muc
        WHERE ct.Trang_Thai = 1 AND sp.Trang_Thai = 1
    `;
    if (search) {
        query += ` AND (sp.Ten_San_Pham LIKE @search OR sp.Thuong_Hieu LIKE @search OR ct.Ten_Huong LIKE @search)`;
        request.input('search', sql.NVarChar, `%${search}%`);
    }
    if (maDanhMuc) {
        query += ` AND sp.Ma_Danh_Muc = @maDanhMuc`;
        request.input('maDanhMuc', sql.Int, parseInt(maDanhMuc));
    }
    query += ` ORDER BY sp.Ten_San_Pham, ct.Ten_Huong`;
    const result = await request.query(query);
    res.json({ success: true, products: result.recordset });
}));

// --- D. Nhập Kho (Import) ---
router.get('/inventory/import-orders', asyncHandler(async (req, res) => {
    const { trangThai, tuNgay, denNgay } = req.query;
    const request = getRequest();
    let query = `
        SELECT pn.*, k.Ten_Kho, n.Ho_Ten AS Nguoi_Nhap, CASE WHEN EXISTS (SELECT 1 FROM Chi_Tiet_Phieu_Nhap WHERE Ma_PN = pn.Ma_PN) THEN 1 ELSE 0 END AS Da_Co_Chi_Tiet, ISNULL((SELECT SUM(So_Luong_Nhap) FROM Chi_Tiet_Phieu_Nhap WHERE Ma_PN = pn.Ma_PN), 0) AS Tong_So_Luong, pdh.Ma_PO, pdh.Ten_NCC
        FROM Phieu_Nhap_Kho pn JOIN Kho_Hang k ON pn.Ma_Kho = k.Ma_Kho JOIN Nguoi_Dung n ON pn.Ma_Nguoi_Nhap = n.Ma_Nguoi_Dung LEFT JOIN Phieu_Dat_Hang pdh ON pn.Ma_PO = pdh.Ma_PO WHERE 1=1
    `;
    if (trangThai) {
        if (trangThai === 'chua_co_chi_tiet') query += ` AND NOT EXISTS (SELECT 1 FROM Chi_Tiet_Phieu_Nhap WHERE Ma_PN = pn.Ma_PN)`;
        else if (trangThai === 'da_co_chi_tiet') query += ` AND EXISTS (SELECT 1 FROM Chi_Tiet_Phieu_Nhap WHERE Ma_PN = pn.Ma_PN)`;
    }
    if (tuNgay) { query += ` AND CAST(pn.Ngay_Nhap AS DATE) >= @tuNgay`; request.input('tuNgay', sql.Date, tuNgay); }
    if (denNgay) { query += ` AND CAST(pn.Ngay_Nhap AS DATE) <= @denNgay`; request.input('denNgay', sql.Date, denNgay); }
    query += ` ORDER BY pn.Ngay_Nhap DESC`;
    const result = await request.query(query);
    res.json({ success: true, importOrders: result.recordset });
}));

router.get('/inventory/import-order/:id', asyncHandler(async (req, res) => {
    const { id } = req.params;
    const request = getRequest();
    request.input('MaPN', sql.Int, parseInt(id));
    try {
        const [infoResult, itemsResult] = await Promise.all([
            request.query(`SELECT pn.*, k.Ten_Kho, n.Ho_Ten AS Nguoi_Nhap, pdh.Ma_PO, pdh.Ten_NCC FROM Phieu_Nhap_Kho pn JOIN Kho_Hang k ON pn.Ma_Kho = k.Ma_Kho JOIN Nguoi_Dung n ON pn.Ma_Nguoi_Nhap = n.Ma_Nguoi_Dung LEFT JOIN Phieu_Dat_Hang pdh ON pn.Ma_PO = pdh.Ma_PO WHERE pn.Ma_PN = @MaPN`),
            request.query(`SELECT ctpn.*, ct.Ten_Huong, ct.Ten_Trong_Luong, sp.Ten_San_Pham, ct.Gia_Ban AS Gia_Ban_Hien_Tai, (ctpn.So_Luong_Nhap * ctpn.Gia_Nhap) AS Thanh_Tien FROM Chi_Tiet_Phieu_Nhap ctpn JOIN Chi_Tiet_San_Pham ct ON ctpn.Ma_Chi_Tiet = ct.Ma_Chi_Tiet JOIN San_Pham sp ON ct.Ma_San_Pham = sp.Ma_San_Pham WHERE ctpn.Ma_PN = @MaPN`)
        ]);
        if (infoResult.recordset.length === 0) return res.status(404).json({ success: false, message: 'Không tìm thấy phiếu nhập' });
        res.json({ success: true, order: infoResult.recordset[0], items: itemsResult.recordset });
    } catch (error) {
        console.error('Error getting import order details:', error);
        res.status(500).json({ success: false, message: 'Lỗi khi lấy thông tin phiếu nhập' });
    }
}));

router.post('/inventory/import-order/create', asyncHandler(async (req, res) => {
    const { maKho, maPO, ghiChu, items } = req.body;
    const maNguoiNhap = getUserIdFromRequest(req);
    if (!items || !Array.isArray(items) || items.length === 0) return res.status(400).json({ success: false, message: 'Vui lòng thêm ít nhất một sản phẩm' });
    if (!maKho) return res.status(400).json({ success: false, message: 'Vui lòng chọn kho nhập' });

    const request = getRequest();
    const transaction = new sql.Transaction(request);
    try {
        await transaction.begin();
        const pnResult = await transaction.request()
            .input('Ma_PO', sql.Int, maPO || null).input('Ma_Kho', sql.Int, maKho).input('Ma_Nguoi_Nhap', sql.Int, maNguoiNhap).input('Ghi_Chu', sql.NVarChar(500), ghiChu || '')
            .query(`INSERT INTO Phieu_Nhap_Kho (Ma_PO, Ma_Kho, Ma_Nguoi_Nhap, Ngay_Nhap, Tong_Gia_Tri_Nhap, Ghi_Chu) OUTPUT INSERTED.Ma_PN VALUES (@Ma_PO, @Ma_Kho, @Ma_Nguoi_Nhap, GETDATE(), 0, @Ghi_Chu)`);
        const maPN = pnResult.recordset[0].Ma_PN;
        let tongGiaTri = 0;
        for (const item of items) {
            await transaction.request()
                .input('Ma_PN', sql.Int, maPN).input('Ma_Chi_Tiet', sql.Int, item.Ma_Chi_Tiet).input('So_Luong_Nhap', sql.Int, item.So_Luong).input('Gia_Nhap', sql.Decimal(18, 2), item.Don_Gia)
                .query(`INSERT INTO Chi_Tiet_Phieu_Nhap (Ma_PN, Ma_Chi_Tiet, So_Luong_Nhap, Gia_Nhap) VALUES (@Ma_PN, @Ma_Chi_Tiet, @So_Luong_Nhap, @Gia_Nhap)`);
            tongGiaTri += item.So_Luong * item.Don_Gia;
        }
        await transaction.request().input('Ma_PN', sql.Int, maPN).input('Tong_Gia_Tri_Nhap', sql.Decimal(18, 2), tongGiaTri).query(`UPDATE Phieu_Nhap_Kho SET Tong_Gia_Tri_Nhap = @Tong_Gia_Tri_Nhap WHERE Ma_PN = @Ma_PN`);
        if (maPO) await transaction.request().input('Ma_PO', sql.Int, maPO).query(`UPDATE Phieu_Dat_Hang SET Trang_Thai = N'Đã nhập' WHERE Ma_PO = @Ma_PO`);
        await transaction.commit();
        res.json({ success: true, message: 'Tạo phiếu nhập thành công', maPN: maPN });
    } catch (error) {
        await transaction.rollback();
        console.error('Error creating import order:', error);
        res.status(500).json({ success: false, message: 'Lỗi khi tạo phiếu nhập: ' + error.message });
    }
}));

router.post('/inventory/purchase-order/import/:id', asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { maKho, ghiChu } = req.body;
    const maNguoiNhap = getUserIdFromRequest(req);
    if (!id || isNaN(id)) return res.status(400).json({ success: false, message: 'Mã PO không hợp lệ' });
    if (!maKho) return res.status(400).json({ success: false, message: 'Vui lòng chọn kho nhập' });

    const request = getRequest();
    const transaction = new sql.Transaction(request);
    try {
        await transaction.begin();
        // 1. Lấy thông tin PO
        const poResult = await transaction.request().input('Ma_PO', sql.Int, parseInt(id)).query(`SELECT pdh.Ma_PO, ctpdh.Ma_Chi_Tiet, ctpdh.So_Luong_Dat, ctpdh.Gia_Nhap_Du_Kien FROM Phieu_Dat_Hang pdh JOIN Chi_Tiet_Phieu_Dat_Hang ctpdh ON pdh.Ma_PO = ctpdh.Ma_PO WHERE pdh.Ma_PO = @Ma_PO AND pdh.Trang_Thai = N'Đã duyệt'`);
        if (poResult.recordset.length === 0) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'PO không tồn tại hoặc chưa duyệt' }); }

        // 2. Tạo PN
        const pnResult = await transaction.request().input('Ma_PO', sql.Int, parseInt(id)).input('Ma_Kho', sql.Int, maKho).input('Ma_Nguoi_Nhap', sql.Int, maNguoiNhap).input('Ghi_Chu', sql.NVarChar(500), ghiChu || `Nhập từ PO #${id}`).query(`INSERT INTO Phieu_Nhap_Kho (Ma_PO, Ma_Kho, Ma_Nguoi_Nhap, Ngay_Nhap, Tong_Gia_Tri_Nhap, Ghi_Chu) OUTPUT INSERTED.Ma_PN VALUES (@Ma_PO, @Ma_Kho, @Ma_Nguoi_Nhap, GETDATE(), 0, @Ghi_Chu)`);
        const maPN = pnResult.recordset[0].Ma_PN;
        let tongGiaTri = 0;

        // 3. Thêm chi tiết
        for (const item of poResult.recordset) {
            await transaction.request().input('Ma_PN', sql.Int, maPN).input('Ma_Chi_Tiet', sql.Int, item.Ma_Chi_Tiet).input('So_Luong_Nhap', sql.Int, item.So_Luong_Dat).input('Gia_Nhap', sql.Decimal(18, 2), item.Gia_Nhap_Du_Kien).query(`INSERT INTO Chi_Tiet_Phieu_Nhap (Ma_PN, Ma_Chi_Tiet, So_Luong_Nhap, Gia_Nhap) VALUES (@Ma_PN, @Ma_Chi_Tiet, @So_Luong_Nhap, @Gia_Nhap)`);
            tongGiaTri += item.So_Luong_Dat * item.Gia_Nhap_Du_Kien;
        }
        await transaction.request().input('Ma_PN', sql.Int, maPN).input('Tong_Gia_Tri_Nhap', sql.Decimal(18, 2), tongGiaTri).query(`UPDATE Phieu_Nhap_Kho SET Tong_Gia_Tri_Nhap = @Tong_Gia_Tri_Nhap WHERE Ma_PN = @Ma_PN`);
        await transaction.request().input('Ma_PO', sql.Int, parseInt(id)).query(`UPDATE Phieu_Dat_Hang SET Trang_Thai = N'Đã nhập' WHERE Ma_PO = @Ma_PO`);
        await transaction.commit();
        res.json({ success: true, message: 'Tạo phiếu nhập từ PO thành công', maPN: maPN, maPO: parseInt(id) });
    } catch (error) {
        await transaction.rollback();
        console.error('Error importing from PO:', error);
        res.status(500).json({ success: false, message: 'Lỗi: ' + error.message });
    }
}));

router.post('/inventory/import-order/complete', asyncHandler(async (req, res) => {
    const { maPN } = req.body;
    if (!maPN) return res.status(400).json({ success: false, message: 'Thiếu mã phiếu nhập' });

    const request = getRequest();
    const transaction = new sql.Transaction(request);
    try {
        await transaction.begin();
        const result = await transaction.request().input('MaPN', sql.Int, maPN).query(`SELECT pn.Ma_Kho, ctpn.Ma_Chi_Tiet, ctpn.So_Luong_Nhap FROM Phieu_Nhap_Kho pn JOIN Chi_Tiet_Phieu_Nhap ctpn ON pn.Ma_PN = ctpn.Ma_PN WHERE pn.Ma_PN = @MaPN`);
        if (result.recordset.length === 0) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Không tìm thấy phiếu nhập' }); }
        const maKho = result.recordset[0].Ma_Kho;

        for (const item of result.recordset) {
            await transaction.request().input('Ma_Kho', sql.Int, maKho).input('Ma_Chi_Tiet', sql.Int, item.Ma_Chi_Tiet).input('So_Luong', sql.Int, item.So_Luong_Nhap).query(`IF EXISTS (SELECT 1 FROM Chi_Tiet_Kho WHERE Ma_Kho = @Ma_Kho AND Ma_Chi_Tiet = @Ma_Chi_Tiet) BEGIN UPDATE Chi_Tiet_Kho SET So_Luong_Ton = ISNULL(So_Luong_Ton, 0) + @So_Luong, Ngay_Cap_Nhat = GETDATE() WHERE Ma_Kho = @Ma_Kho AND Ma_Chi_Tiet = @Ma_Chi_Tiet END ELSE BEGIN INSERT INTO Chi_Tiet_Kho (Ma_Kho, Ma_Chi_Tiet, So_Luong_Ton, Ngay_Cap_Nhat) VALUES (@Ma_Kho, @Ma_Chi_Tiet, @So_Luong, GETDATE()) END`);
            await transaction.request().input('Ma_Chi_Tiet', sql.Int, item.Ma_Chi_Tiet).input('So_Luong', sql.Int, item.So_Luong_Nhap).query(`UPDATE Chi_Tiet_San_Pham SET So_Luong_Ton_Tong = ISNULL(So_Luong_Ton_Tong, 0) + @So_Luong WHERE Ma_Chi_Tiet = @Ma_Chi_Tiet`);
        }
        await transaction.request().input('MaPN', sql.Int, maPN).query(`UPDATE Phieu_Nhap_Kho SET Ghi_Chu = ISNULL(Ghi_Chu, '') + N' | Đã cập nhật tồn kho: ' + CONVERT(VARCHAR, GETDATE(), 103) WHERE Ma_PN = @MaPN`);
        await transaction.commit();
        res.json({ success: true, message: 'Hoàn thành phiếu nhập và cập nhật tồn kho thành công' });
    } catch (error) {
        await transaction.rollback();
        console.error('Error completing import order:', error);
        res.status(500).json({ success: false, message: 'Lỗi: ' + error.message });
    }
}));

router.post('/inventory/import-order/cancel', asyncHandler(async (req, res) => {
    const { maPN, lyDo } = req.body;
    if (!maPN || !lyDo) return res.status(400).json({ success: false, message: 'Thiếu thông tin' });
    const result = await getRequest().input('MaPN', sql.Int, maPN).input('LyDo', sql.NVarChar(255), lyDo).query(`UPDATE Phieu_Nhap_Kho SET Ghi_Chu = ISNULL(Ghi_Chu, '') + N' | HỦY - Lý do: ' + @LyDo + N' - Ngày: ' + CONVERT(VARCHAR, GETDATE(), 103) WHERE Ma_PN = @MaPN`);
    if (result.rowsAffected[0] > 0) res.json({ success: true, message: `Đã hủy phiếu nhập #${maPN}` });
    else res.status(404).json({ success: false, message: 'Không tìm thấy phiếu nhập' });
}));

// --- E. Xuất Kho (Export) ---
router.get('/inventory/export-orders', asyncHandler(async (req, res) => {
    const { loaiXuat, tuNgay, denNgay } = req.query;
    const request = getRequest();
    let query = `
        SELECT px.*, k.Ten_Kho, n.Ho_Ten AS Nguoi_Xuat, dh.Ten_Nguoi_Nhan, dh.SDT_Nguoi_Nhan, dh.Dia_Chi_Giao, dh.Trang_Thai_Don_Hang, ISNULL((SELECT SUM(So_Luong_Xuat) FROM Chi_Tiet_Phieu_Xuat WHERE Ma_PX = px.Ma_PX), 0) AS Tong_So_Luong
        FROM Phieu_Xuat_Kho px JOIN Kho_Hang k ON px.Ma_Kho = k.Ma_Kho JOIN Nguoi_Dung n ON px.Ma_Nguoi_Xuat = n.Ma_Nguoi_Dung LEFT JOIN Don_Hang dh ON px.Ma_Don_Hang = dh.Ma_Don_Hang WHERE 1=1
    `;
    if (loaiXuat) { query += ` AND px.Loai_Xuat = @loaiXuat`; request.input('loaiXuat', sql.NVarChar, loaiXuat); }
    if (tuNgay) { query += ` AND CAST(px.Ngay_Xuat AS DATE) >= @tuNgay`; request.input('tuNgay', sql.Date, tuNgay); }
    if (denNgay) { query += ` AND CAST(px.Ngay_Xuat AS DATE) <= @denNgay`; request.input('denNgay', sql.Date, denNgay); }
    query += ` ORDER BY px.Ngay_Xuat DESC`;
    const result = await request.query(query);
    res.json({ success: true, exportOrders: result.recordset });
}));

router.get('/inventory/export-order/:id', asyncHandler(async (req, res) => {
    const { id } = req.params;
    const request = getRequest();
    request.input('MaPX', sql.Int, parseInt(id));
    try {
        const [infoResult, itemsResult] = await Promise.all([
            request.query(`SELECT px.*, k.Ten_Kho, n.Ho_Ten AS Nguoi_Xuat, dh.Ten_Nguoi_Nhan, dh.SDT_Nguoi_Nhan, dh.Dia_Chi_Giao, dh.Trang_Thai_Don_Hang FROM Phieu_Xuat_Kho px JOIN Kho_Hang k ON px.Ma_Kho = k.Ma_Kho JOIN Nguoi_Dung n ON px.Ma_Nguoi_Xuat = n.Ma_Nguoi_Dung LEFT JOIN Don_Hang dh ON px.Ma_Don_Hang = dh.Ma_Don_Hang WHERE px.Ma_PX = @MaPX`),
            request.query(`SELECT cpx.*, ct.Ten_Huong, ct.Ten_Trong_Luong, sp.Ten_San_Pham, ct.Gia_Ban AS Gia_Ban_Hien_Tai, cpx.Gia_Xuat, (cpx.So_Luong_Xuat * cpx.Gia_Xuat) AS Thanh_Tien FROM Chi_Tiet_Phieu_Xuat cpx JOIN Chi_Tiet_San_Pham ct ON cpx.Ma_Chi_Tiet = ct.Ma_Chi_Tiet JOIN San_Pham sp ON ct.Ma_San_Pham = sp.Ma_San_Pham WHERE cpx.Ma_PX = @MaPX`)
        ]);
        if (infoResult.recordset.length === 0) return res.status(404).json({ success: false, message: 'Không tìm thấy phiếu xuất' });
        res.json({ success: true, order: infoResult.recordset[0], items: itemsResult.recordset });
    } catch (error) {
        console.error('Error getting export order details:', error);
        res.status(500).json({ success: false, message: 'Lỗi khi lấy thông tin phiếu xuất' });
    }
}));

router.post('/inventory/export-order/auto-create/:maDonHang', asyncHandler(async (req, res) => {
    const { maDonHang } = req.params;
    const maNguoiXuat = getUserIdFromRequest(req);
    if (!maDonHang) return res.status(400).json({ success: false, message: 'Thiếu mã đơn hàng' });

    const result = await executeSP('SP_TaoPhieuXuatKhoChoDonHang', [
        { name: 'Ma_Don_Hang', type: sql.Int, value: parseInt(maDonHang) },
        { name: 'Ma_Nguoi_Xuat', type: sql.Int, value: maNguoiXuat }
    ]);

    if (result && result.recordset && result.recordset[0]) {
        res.json({ success: true, message: result.recordset[0].Thong_Bao || 'Tạo phiếu xuất thành công', maPX: result.recordset[0].Ma_PX_Moi });
    } else {
        res.status(500).json({ success: false, message: 'Không thể tạo phiếu xuất' });
    }
}));


//                   V. QUẢN LÝ NGƯỜI DÙNG (User Management)


// 1. [GET] LẤY DANH SÁCH NGƯỜI DÙNG
router.get('/users', asyncHandler(async (req, res) => {
    const { role } = req.query;
    const request = getRequest();
    if (role) request.input('Vai_Tro_Can_Loc', sql.NVarChar(50), role);
    const result = await request.execute('SP_LayDanhSachNguoiDungTheoVaiTro');
    res.json({ success: true, users: result.recordset });
}));

// 2. [POST] THÊM NGƯỜI DÙNG MỚI (Admin)
router.post('/user/add', asyncHandler(async (req, res) => {
    const { tenDangNhap, matKhau, hoTen, email, vaiTro, sdt } = req.body;
    const adminId = getUserId(req);

    const result = await executeSP('SP_TaoNguoiDungMoi', [
        { name: 'Ten_Dang_Nhap', type: sql.NVarChar(50), value: tenDangNhap },
        { name: 'Mat_Khau_Tho', type: sql.NVarChar(255), value: matKhau },
        { name: 'Ho_Ten', type: sql.NVarChar(100), value: hoTen },
        { name: 'Email', type: sql.NVarChar(100), value: email },
        { name: 'So_Dien_Thoai', type: sql.NVarChar(15), value: sdt || null },
        { name: 'Vai_Tro_Moi', type: sql.NVarChar(50), value: vaiTro },
        { name: 'Ma_Nguoi_Dung_Thuc_Hien', type: sql.Int, value: adminId }
    ], res);

    if (result && result.recordset.length > 0) {
        res.json({ success: true, message: result.recordset[0].Thong_Bao, newUserId: result.recordset[0].Ma_Nguoi_Dung_Moi });
    }
}));

// 3. [POST] CẬP NHẬT VAI TRÒ NGƯỜI DÙNG (Admin Only)
router.post('/user/update-role', asyncHandler(async (req, res) => {
    const { maNguoiDung, vaiTroMoi } = req.body;
    const adminId = getUserId(req);

    const result = await executeSP('SP_CapNhatVaiTroNguoiDung', [
        { name: 'Ma_Nguoi_Dung_Can_Sua', type: sql.Int, value: maNguoiDung },
        { name: 'Vai_Tro_Moi', type: sql.NVarChar(50), value: vaiTroMoi },
        { name: 'Ma_Admin_Thuc_Hien', type: sql.Int, value: adminId }
    ], res);

    if (result && result.recordset.length > 0) {
        res.json({ success: true, message: result.recordset[0].Thong_Bao });
    }
}));

// 4. [DELETE] XÓA NGƯỜI DÙNG (Admin Only)
router.delete('/user/delete/:userId', asyncHandler(async (req, res) => {
    const { userId } = req.params;
    const adminId = getUserIdFromRequest(req);
    if (!adminId) return res.status(401).json({ success: false, message: "Thiếu ID Admin thực hiện." });

    try {
        const request = getRequest();
        const userIdToDeleteInt = parseInt(userId);
        request.input('UserIdToDelete', sql.Int, userIdToDeleteInt);
        request.input('AdminId', sql.Int, parseInt(adminId));

        await request.query(`DELETE FROM Shipper WHERE Ma_Nguoi_Dung = @UserIdToDelete`);
        const deleteResult = await request.query(`DELETE FROM Nguoi_Dung WHERE Ma_Nguoi_Dung = @UserIdToDelete AND Vai_Tro <> N'Admin'`);

        if (deleteResult.rowsAffected[0] === 0) {
            return res.status(400).json({ success: false, message: "Không thể xóa người dùng này (Có thể là Admin hoặc không tồn tại)." });
        }
        res.json({ success: true, message: `Đã xóa người dùng #${userId} thành công.` });
    } catch (error) {
        console.error("Lỗi xóa người dùng:", error);
        res.status(500).json({ success: false, message: 'Lỗi server: Không thể xóa do ràng buộc dữ liệu.' });
    }
}));

module.exports = router;