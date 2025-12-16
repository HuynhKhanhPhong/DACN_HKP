const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const dotenv = require('dotenv');

// 1. Load Biến môi trường
dotenv.config({ path: path.join(__dirname, 'DB', '.env') });

// 2. Import hàm kết nối DB và middleware
const { connectDB } = require('./util/db');
const authMiddleware = require('./middleware/auth');

// 3. Import Routers
const nguoidungRouter = require('./router/nguoidung');
const sanphamRouter = require('./router/sanpham');
const donhangRouter = require('./router/donhang');
const giohangRouter = require('./router/giohang');
const adminRouter = require('./router/admin');

const app = express();
const port = process.env.PORT || 3000;

// HÀM KHỞI ĐỘNG SERVER
async function startServer() {
    let dbPool;
    try {
        // BƯỚC 1: Kết nối Database và lưu pool
        dbPool = await connectDB();

        // BƯỚC 1.1: KHỞI TẠO MIDDLEWARE AUTH VỚI DB POOL 
        authMiddleware.initialize(dbPool);



        // BƯỚC 2: Middleware cơ bản
        app.use(bodyParser.json());
        app.use(bodyParser.urlencoded({ extended: true }));

        // Cấu hình phục vụ file tĩnh
        app.use(express.static(path.join(__dirname, 'public')));
        app.use('/layout', express.static(path.join(__dirname, 'layout')));
        app.use('/src', express.static(path.join(__dirname, 'src')));
        app.use('/admin', express.static(path.join(__dirname, 'admin')));

        // BƯỚC 3: Đăng ký các Router API
        app.use('/api/nguoidung', nguoidungRouter);
        app.use('/api/sanpham', sanphamRouter);
        app.use('/api/donhang', donhangRouter);
        app.use('/api/giohang', giohangRouter);
        app.use('/api/admin', adminRouter);

        // BƯỚC 4: Route Frontend (Điều hướng trang HTML)
        app.get('/', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'main', 'trangchu.html'));
        });
        app.get('/dangnhap', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'login', 'dangnhap.html'));
        });
        // ... (Các routes frontend khác giữ nguyên) ...
        app.get('/dangky', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'login', 'dangky.html'));
        });
        app.get('/sanpham', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'product', 'sanpham.html'))
        })
        app.get('/chitietsp', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'product', 'chitietsp.html'))
        })
        app.get('/giohang', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'cart', 'giohang.html'))
        })
        app.get('/donhang', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'cart', 'donhang.html'))
        })
        app.get('/chitietdh', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'product', 'chitietdh.html'))
        })
        app.get('/thanhtoan', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'payment', 'thanhtoan.html'))
        })
        app.get('/profile', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'profile', 'chitietnd.html'));
        });
        app.get('/quenmk', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'login', 'quenmk.html'));
        });
        app.get('/datlaimk', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'login', 'datlaimk.html'));
        });
        // Sửa lại các route Admin để khớp với tên file đã tách
        app.get('/admin', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html'));
        });
        app.get('/admin/js/:filename', (req, res) => {
            const filePath = path.join(__dirname, 'admin', 'js', req.params.filename);
            res.sendFile(filePath, {
                headers: {
                    'Content-Type': 'application/javascript'
                }
            });
        });



        // BƯỚC 5: Lắng nghe cổng
        app.listen(port, () => {
            console.log(`🚀 Server đang chạy tại http://localhost:${port}`);
        });

    } catch (err) {
        console.error('❌ Khởi động Server thất bại:', err.message);
        process.exit(1);
    }
}

// Chạy hàm khởi động
startServer();