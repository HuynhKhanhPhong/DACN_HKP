// middleware/auth.js
const sql = require('mssql');

let dbPool;

// Khởi tạo pool
function initialize(pool) {
    dbPool = pool;
}

// Middleware kiểm tra người dùng hợp lệ
function verifyUser(req, res, next) {
    const maNguoiDung = req.body.maNguoiDung || req.query.maNguoiDung;

    if (!maNguoiDung) {
        return res.status(401).json({
            success: false,
            message: "Thiếu thông tin người dùng (maNguoiDung)."
        });
    }

    req.user = { id: maNguoiDung };
    next();
}

// Middleware phân quyền dựa trên Store Procedure
function authorize(chucNang) {
    // Đây là function trả về function async hợp lệ cho Express
    return async function (req, res, next) {
        const maNguoiDung = req.body.maNguoiDung || req.query.maNguoiDung;

        if (!maNguoiDung) {
            return res.status(401).json({ success: false, message: "Không xác định được người dùng." });
        }

        if (!dbPool) {
            return res.status(500).json({ success: false, message: "Database chưa khởi tạo." });
        }

        try {
            const request = dbPool.request();
            request.input('Ma_Nguoi_Dung', sql.Int, maNguoiDung);
            request.input('Chuc_Nang_Can_Kiem_Tra', sql.NVarChar(50), chucNang);

            const result = await request.execute('SP_PhanQuyen_TheoVaiTro');

            if (!result.recordset || !result.recordset[0]) {
                return res.status(500).json({ success: false, message: "SP không trả dữ liệu." });
            }

            const { Co_Quyen, Thong_Bao } = result.recordset[0];

            if (Co_Quyen === 1) {
                return next(); // có quyền
            } else {
                return res.status(403).json({ success: false, message: Thong_Bao });
            }

        } catch (error) {
            console.error("Lỗi authorize:", error.message || error);
            return res.status(500).json({ success: false, message: "Lỗi phân quyền hệ thống." });
        }
    };
}

module.exports = {
    initialize,
    verifyUser,
    authorize
};
