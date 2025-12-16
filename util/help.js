const { getRequest, sql } = require('./db');

const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

const executeSP = async (spName, inputs, res) => {
    try {
        const request = getRequest(); 
        
        // Gán các tham số đầu vào
        if (inputs && inputs.length > 0) {
            inputs.forEach(input => {
                request.input(input.name, input.type, input.value);
            });
        }

        const result = await request.execute(spName);
        return result;
    } catch (error) {
        console.error(`Lỗi khi gọi SP ${spName}:`, error.message);
        // Nếu có truyền res, trả về lỗi ngay lập tức
        if (res) {
            // Lấy thông báo lỗi từ RAISERROR trong SQL
            const userMessage = error.message.split('\n')[0];
            res.status(400).json({ success: false, message: userMessage });
        }
        return null; 
    }
};

module.exports = {
    asyncHandler,
    executeSP
};