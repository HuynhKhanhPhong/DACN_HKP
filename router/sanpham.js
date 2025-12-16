const express = require('express');
// Import công cụ từ thư mục util (đã được tách biệt)
const { sql, getRequest } = require('../util/db'); 
const { executeSP, asyncHandler } = require('../util/help');
const { authorize } = require('../middleware/auth'); 

const router = express.Router();

// --- LẤY DANH SÁCH SẢN PHẨM & DANH MỤC---
router.get('/', asyncHandler(async (req, res) => {
    
    const request = getRequest();
    
    // Query lấy tất cả danh mục
    const queryDanhMuc = `SELECT Ma_Danh_Muc, Ten_Danh_Muc, Hinh_Anh FROM Danh_Muc`;
    
    // Query lấy TOP 7 sản phẩm bán chạy nhất
    
    const querySanPham = `
        SELECT TOP 7
            sp.Ma_San_Pham, 
            sp.Ten_San_Pham, 
            sp.Hinh_Anh, 
            sp.Mo_ta,
            sp.Thuong_Hieu,
            sp.Gia_Goc,
            sp.Luot_Ban,
            MIN(ct.Gia_Ban) as Gia_Ban_Hien_Tai
        FROM San_Pham sp
        LEFT JOIN Chi_Tiet_San_Pham ct ON sp.Ma_San_Pham = ct.Ma_San_Pham
        WHERE sp.Trang_Thai = 1
        GROUP BY sp.Ma_San_Pham, sp.Ten_San_Pham, sp.Hinh_Anh, sp.Thuong_Hieu, sp.Mo_ta, sp.Gia_Goc, sp.Luot_Ban
        ORDER BY sp.Luot_Ban DESC
    `;

    // Thực hiện query song song 
    const resultDanhMuc = await request.query(queryDanhMuc);
    const resultSanPham = await request.query(querySanPham);

    res.status(200).json({
        categories: resultDanhMuc.recordset,
        products: resultSanPham.recordset
    });
}));

// --- 2. TÌM KIẾM SẢN PHẨM (SEARCH SUGGESTION) ---
router.get('/search', asyncHandler(async (req, res) => {
    const keyword = req.query.q;
    if (!keyword) return res.json([]);

    const request = getRequest();
    request.input('Keyword', sql.NVarChar, `%${keyword}%`);

    // Tìm kiếm theo tên, lấy tối đa 5 kết quả
    const query = `
        SELECT TOP 5 
            Ma_San_Pham, Ten_San_Pham, Hinh_Anh, Gia_Goc
        FROM San_Pham
        WHERE Ten_San_Pham LIKE @Keyword AND Trang_Thai = 1
    `;

    const result = await request.query(query);
    res.json(result.recordset);
}));

// --- 3. LẤY DANH SÁCH SẢN PHẨM ---
router.get('/all', asyncHandler(async (req, res) => {
    const request = getRequest();
    
    // 1. Lấy tham số category từ URL
    const categoryId = req.query.category; 

    // 2. Chuẩn bị câu Query cơ bản (lấy sản phẩm + giá thấp nhất)
    let sqlQuery = `
        SELECT 
            sp.Ma_San_Pham, 
            sp.Ten_San_Pham, 
            sp.Hinh_Anh, 
            sp.Thuong_Hieu,
            sp.Gia_Goc,
            sp.Ma_Danh_Muc,
            sp.Mo_Ta,
            dm.Ten_Danh_Muc,
            MIN(ct.Gia_Ban) as Gia_Ban_Hien_Tai
        FROM San_Pham sp
        LEFT JOIN Danh_Muc dm ON sp.Ma_Danh_Muc = dm.Ma_Danh_Muc
        LEFT JOIN Chi_Tiet_San_Pham ct ON sp.Ma_San_Pham = ct.Ma_San_Pham
        WHERE sp.Trang_Thai = 1
    `;

    // 3. Logic lọc: Nếu có categoryId và khác 'all' thì thêm điều kiện WHERE
    if (categoryId && categoryId !== 'all') {
        sqlQuery += ` AND sp.Ma_Danh_Muc = @MaDanhMucInput`;
        request.input('MaDanhMucInput', sql.Int, categoryId);
    }

    // 4. Group By và Order By
    sqlQuery += `
        GROUP BY sp.Ma_San_Pham, sp.Ten_San_Pham, sp.Hinh_Anh, sp.Thuong_Hieu, sp.Gia_Goc, sp.Ma_Danh_Muc, sp.Mo_Ta, dm.Ten_Danh_Muc
        ORDER BY sp.Ma_San_Pham DESC
    `;

    // 5. Query thêm danh sách danh mục 
    const sqlCategory = `SELECT Ma_Danh_Muc, Ten_Danh_Muc FROM Danh_Muc`;

    // 6. Chạy song song 2 query
    const [productsResult, categoriesResult] = await Promise.all([
        request.query(sqlQuery),
        getRequest().query(sqlCategory)
    ]);

    res.status(200).json({
        products: productsResult.recordset,
        categories: categoriesResult.recordset
    });
}));

// --- 4. CHI TIẾT SẢN PHẨM ---
router.get('/details/:id', asyncHandler(async (req, res) => {
    const maSanPham = req.params.id;
    
    const result = await executeSP('SP_LayDuLieuTrangSanPham', [
        { name: 'Ma_San_Pham', type: sql.Int, value: maSanPham }
    ], res);

    if (result) {
        const productInfo = result.recordsets[0];
        const variants = result.recordsets[1];
        const reviewSummary = result.recordsets[2][0];

        if (productInfo.length === 0) {
            return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });
        }

        res.status(200).json({
            product: productInfo[0],
            variants: variants,
            reviews: reviewSummary
        });
    }
}));

// --- 5. ĐÁNH GIÁ SẢN PHẨM (Cần đăng nhập & đã mua) ---
router.post('/review', authorize('Đặt hàng'), asyncHandler(async (req, res) => { 
    // Lấy User ID từ req.user (được middleware authorize gán vào)
    const maNguoiDung = req.user ? req.user.Ma_Nguoi_Dung : req.body.maNguoiDung;
    const { maChiTiet, soSao, binhLuan } = req.body; 

    const result = await executeSP('SP_ThemDanhGiaSanPham', [
        { name: 'Ma_Chi_Tiet', type: sql.Int, value: maChiTiet },
        { name: 'Ma_Nguoi_Dung', type: sql.Int, value: maNguoiDung },
        { name: 'So_Sao', type: sql.Int, value: soSao },
        { name: 'Binh_Luan', type: sql.NVarChar(500), value: binhLuan }
    ], res);
    
    if (result) {
        res.status(201).json({ success: true, message: result.recordset[0].Thong_Bao });
    }
}));
router.post('/details-by-cart', asyncHandler(async (req, res) => {
    const { maChiTietList } = req.body; 

    if (!maChiTietList || maChiTietList.length === 0) {
        return res.json([]);
    }

    try {
        const request = getRequest();
        const ids = maChiTietList.join(','); 

        const query = `
            SELECT 
                CTSP.Ma_Chi_Tiet,
                SP.Ten_San_Pham,
                -- Lấy Ten_Huong trực tiếp từ CTSP (đã xác nhận trong lược đồ SQL)
                CTSP.Ten_Huong,
                CTSP.Ten_Trong_Luong
            FROM Chi_Tiet_San_Pham CTSP
            JOIN San_Pham SP ON CTSP.Ma_San_Pham = SP.Ma_San_Pham
            -- ĐÃ XÓA: LEFT JOIN Huong_Vi HV ON CTSP.Ma_Huong = HV.Ma_Huong 
            -- Vì Ten_Huong đã nằm trong CTSP
            WHERE CTSP.Ma_Chi_Tiet IN (${ids})
        `;
        
        const result = await request.query(query);

        // Đảm bảo dữ liệu trả về giống như frontend mong đợi (Ten_Huong, Ten_San_Pham)
        res.json(result.recordset); 

    } catch (error) {
        console.error("Lỗi API details-by-cart:", error);
        res.status(500).json({ success: false, message: "Lỗi server khi tải chi tiết sản phẩm" });
    }
}));

module.exports = router;