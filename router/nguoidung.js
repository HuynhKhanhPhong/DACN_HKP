const express = require('express');
const { sql, getRequest } = require('../util/db');
const { executeSP, asyncHandler } = require('../util/help');
const { authorize } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const { sendPasswordResetEmail } = require('../services/email_service');

const router = express.Router();


// A. HÀM TIỆN ÍCH & MÃ HÓA (HELPER FUNCTIONS)

// Hàm tạo chuỗi ngẫu nhiên (Salt)
function generateSalt() {
    return crypto.randomBytes(16).toString('hex').toUpperCase();
}

// Hàm mã hóa mật khẩu (HMAC-SHA256)
function hashPassword(password, salt) {
    const safeSalt = salt ? salt.toString() : "";
    const hash = crypto.createHmac('sha256', salt);
    hash.update(password);
    return hash.digest('hex').toUpperCase();
}

// --- CẤU HÌNH UPLOAD ẢNH (MULTER) ---
const uploadDir = path.join(__dirname, '../src/uploads/avatars');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) { cb(null, uploadDir); },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'user-' + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });



// B. API XÁC THỰC (AUTH)


// 1. ĐĂNG NHẬP (Lấy dữ liệu bằng SP, Check Hash trong Node.js)
router.post('/login', asyncHandler(async (req, res) => {
    const { tenDangNhap, matKhau } = req.body;

    if (!tenDangNhap || !matKhau)
        return res.status(400).json({ success: false, message: "Thiếu thông tin đăng nhập." });

    const request = getRequest();
    request.input('Ten_Dang_Nhap', sql.NVarChar(50), tenDangNhap);
    request.input('Mat_Khau_Tho', sql.NVarChar(255), matKhau);

    try {
        // Gọi SP
        const result = await request.execute('SP_DangNhap');

        // Kiểm tra có kết quả trả về không
        if (!result.recordset || result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Lỗi hệ thống: Không có phản hồi từ Database.' });
        }

        const user = result.recordset[0];

        // Kiểm tra đăng nhập thành công (Có ID người dùng)
        if (user && user.Ma_Nguoi_Dung) {
            res.status(200).json({
                success: true,
                message: user.Thong_Bao,
                user: {
                    maNguoiDung: user.Ma_Nguoi_Dung,
                    hoTen: user.Ho_Ten,
                    vaiTro: user.Vai_Tro
                }
            });
        } else {
            // Đăng nhập thất bại (ID null)
            res.status(401).json({ success: false, message: user ? user.Thong_Bao : 'Đăng nhập thất bại.' });
        }

    } catch (err) {
        console.error("Lỗi Login SQL:", err.message);
        res.status(500).json({ success: false, message: "Lỗi Server: " + err.message });
    }
}));

// 2. ĐĂNG KÝ (Dùng SP_DangKyTaiKhoan cũ)
router.post('/register', asyncHandler(async (req, res) => {
    const { tenDangNhap, matKhau, hoTen, email, sdt } = req.body;
    if (!tenDangNhap || !matKhau || !hoTen) return res.status(400).json({ success: false, message: "Thiếu thông tin." });

    const result = await executeSP('SP_DangKyTaiKhoan', [
        { name: 'Ten_Dang_Nhap', type: sql.NVarChar(50), value: tenDangNhap },
        { name: 'Mat_Khau_Tho', type: sql.NVarChar(255), value: matKhau },
        { name: 'Ho_Ten', type: sql.NVarChar(100), value: hoTen },
        { name: 'Email', type: sql.NVarChar(100), value: email },
        { name: 'So_Dien_Thoai', type: sql.NVarChar(15), value: sdt }
    ], res);

    if (result) {
        res.status(201).json({
            success: true, message: result.recordset[0].Thong_Bao,
            maNguoiDung: result.recordset[0].Ma_Nguoi_Dung_Moi
        });
    }
}));



// C. API PROFILE & CẬP NHẬT


// 1. LẤY THÔNG TIN PROFILE
router.get('/profile/:id', asyncHandler(async (req, res) => {
    const { id } = req.params;
    const request = getRequest();
    request.input('ID', sql.Int, id);

    const result = await request.query(`
        SELECT Ma_Nguoi_Dung, Ten_Dang_Nhap, Ho_Ten, Email, So_Dien_Thoai, Vai_Tro, Ngay_Tao, Avatar 
        FROM Nguoi_Dung WHERE Ma_Nguoi_Dung = @ID
    `);

    if (result.recordset.length > 0) {
        res.json({ success: true, user: result.recordset[0] });
    } else {
        res.status(404).json({ success: false, message: "User not found" });
    }
}));

// 2. CẬP NHẬT PROFILE (CÓ UPLOAD ẢNH)
router.put('/profile/:id', upload.single('avatar'), asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { hoTen, email, soDienThoai } = req.body;

    const request = getRequest();
    request.input('ID', sql.Int, id);
    request.input('HoTen', sql.NVarChar(100), hoTen);
    request.input('Email', sql.VarChar(100), email);
    request.input('SDT', sql.VarChar(15), soDienThoai);

    let query = `UPDATE Nguoi_Dung SET Ho_Ten = @HoTen, Email = @Email, So_Dien_Thoai = @SDT`;

    let avatarPath = null;
    if (req.file) {
        avatarPath = '/uploads/avatars/' + req.file.filename;
        request.input('Avatar', sql.NVarChar(255), avatarPath);
        query += `, Avatar = @Avatar `;
    }
    query += ` WHERE Ma_Nguoi_Dung = @ID`;

    await request.query(query);
    res.json({ success: true, message: "Cập nhật thành công!", avatarPath: avatarPath });
}));



// D. QUÊN MẬT KHẨU & ADMIN


// 1. GỬI EMAIL ĐẶT LẠI MẬT KHẨU
router.post('/forgot-password', asyncHandler(async (req, res) => {
    const { email } = req.body;

    if (!email) { return res.status(400).json({ success: false, message: 'Vui lòng cung cấp địa chỉ email.' }); }

    const request = getRequest();
    request.input('Email', sql.NVarChar(255), email);
    const result = await request.query("SELECT Ma_Nguoi_Dung, Email FROM Nguoi_Dung WHERE Email = @Email");

    if (result.recordset.length === 0) {
        return res.json({ success: true, message: 'Nếu tài khoản tồn tại, một liên kết sẽ được gửi đến email của bạn.' });
    }

    const user = result.recordset[0];

    // 2. Tạo Token và thời gian hết hạn (Token Logic)
    const token = crypto.randomBytes(20).toString('hex');
    const tokenExpires = new Date(Date.now() + 3600000); // 1 hour

    const updateRequest = getRequest();
    updateRequest.input('token', sql.VarChar(255), token);
    updateRequest.input('expires', sql.DateTime, tokenExpires);
    updateRequest.input('id', sql.Int, user.Ma_Nguoi_Dung);
    await updateRequest.query(`
        UPDATE Nguoi_Dung SET ResetPasswordToken = @token, ResetPasswordExpires = @expires WHERE Ma_Nguoi_Dung = @id
    `);

    // 3. Gửi email (Mock/Thật)
    try {
        await sendPasswordResetEmail(user.Email, token);
        res.json({ success: true, message: 'Liên kết đặt lại mật khẩu đã được gửi đến email đăng ký của bạn.' });
    } catch (error) {
        console.error("Lỗi gửi mail:", error);
        res.status(500).json({ success: false, message: 'Lỗi hệ thống khi gửi email.' });
    }
}));

// 2. RESET MẬT KHẨU (Sử dụng SP_ThayDoiMatKhau)
router.post('/reset-password', asyncHandler(async (req, res) => {
    const { token, matKhauMoi } = req.body;
    // ... (Phần kiểm tra token giữ nguyên) ...
    const request = getRequest();
    request.input('token', sql.VarChar(255), token);
    request.input('now', sql.DateTime, new Date());
    const result = await request.query(`SELECT Ma_Nguoi_Dung FROM Nguoi_Dung WHERE ResetPasswordToken = @token AND ResetPasswordExpires > @now`);

    if (result.recordset.length === 0) return res.status(400).json({ success: false, message: 'Token lỗi.' });

    const user = result.recordset[0];

    // Gọi SP đổi mật khẩu (Truyền mật khẩu THÔ, SQL tự hash)
    const updateRequest = getRequest();
    await executeSP('SP_ThayDoiMatKhau', [
        { name: 'Ma_Nguoi_Dung', type: sql.Int, value: user.Ma_Nguoi_Dung },
        { name: 'Mat_Khau_Moi_Tho', type: sql.NVarChar(255), value: matKhauMoi }
    ], res);

    res.json({ success: true, message: 'Đổi mật khẩu thành công. Hãy đăng nhập lại.' });
}));


// 4. TIỆN ÍCH ADMIN
router.put('/role', authorize('Quản lý người dùng'), asyncHandler(async (req, res) => {
    const { maNguoiDungCanSua, vaiTroMoi } = req.body;
    const maAdminThucHien = req.user ? req.user.Ma_Nguoi_Dung : req.body.maAdminThucHien;

    const result = await executeSP('SP_CapNhatVaiTroNguoiDung', [
        { name: 'Ma_Nguoi_Dung_Can_Sua', type: sql.Int, value: maNguoiDungCanSua },
        { name: 'Vai_Tro_Moi', type: sql.NVarChar(50), value: vaiTroMoi },
        { name: 'Ma_Admin_Thuc_Hien', type: sql.Int, value: maAdminThucHien }
    ], res);

    if (result) res.status(200).json({ success: true, message: result.recordset[0].Thong_Bao });
}));

module.exports = router;