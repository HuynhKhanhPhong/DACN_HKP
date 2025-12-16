// /services/email_service.js
const nodemailer = require('nodemailer');

// CẤU HÌNH GMAIL/SMTP CỦA BẠN
const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com', 
    port: 587,
    secure: false, 
    auth: {
        user: 'huynhkhanhphong6@gmail.com', 
        pass: 'ekrk xtjl pjky bgvq' 
    }
});

async function sendPasswordResetEmail(email, token) {
    // URL đặt lại mật khẩu (Đảm bảo khớp với route của bạn)
    const resetURL = `http://localhost:3000/login/datlaimk.html?token=${token}`; 

    const mailOptions = {
        from: '"GYM STORE" <huynhkhanhphong6@gmail.com>',
        to: email,
        subject: 'YÊU CẦU ĐẶT LẠI MẬT KHẨU',
        html: `
            <p>Chào bạn,</p>
            <p>Bạn đã yêu cầu đặt lại mật khẩu cho tài khoản của mình. Vui lòng nhấn vào liên kết dưới đây để hoàn tất quá trình:</p>
            <p><a href="${resetURL}" style="color: blue; text-decoration: none;">ĐẶT LẠI MẬT KHẨU CỦA TÔI</a></p>
            <p>Liên kết này sẽ hết hạn sau 1 giờ. Nếu bạn không yêu cầu điều này, vui lòng bỏ qua email này.</p>
            <p>Trân trọng,</p>
            <p>GYM STORE</p>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`[EMAIL] Đã gửi link reset đến: ${email}`);
        return true;
    } catch (error) {
        console.error(`[EMAIL ERROR] Không thể gửi email đến ${email}:`, error);
        throw new Error("Không thể gửi email, vui lòng kiểm tra cấu hình SMTP.");
    }
}

module.exports = {
    sendPasswordResetEmail
};