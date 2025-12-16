const sql = require('mssql');
require('dotenv').config({ path: './DB/.env' }); 

const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE || 'BH',
    options: {
        encrypt: (process.env.DB_ENCRYPT === 'true'),
        trustServerCertificate: (process.env.DB_TRUST_CERT === 'true')
    }
};

let pool = null;

// Hàm kết nối CSDL (chỉ gọi 1 lần khi start server)
const connectDB = async () => {
    try {
        pool = await sql.connect(dbConfig);
        console.log('✅ Đã kết nối đến SQL Server thành công!');
        return pool;
    } catch (err) {
        console.error('❌ Lỗi kết nối SQL Server:', err.message);
        process.exit(1); // Dừng app nếu không kết nối được DB
    }
};

// Hàm lấy request để thực hiện truy vấn
const getRequest = () => {
    if (!pool) {
        throw new Error('CSDL chưa được kết nối. Hãy gọi connectDB() trước.');
    }
    return pool.request();
};

module.exports = {
    connectDB,
    getRequest,
    sql 
};