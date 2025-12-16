// File: /src/js/ad.js (Controller chính và Utilities)

// --- 1. KHỞI TẠO DỮ LIỆU TOÀN CỤC ---
window.API_BASE = '/api/admin';
window.currentChartInstance = null;
window.user = null;
window.token = null;

// Lấy dữ liệu người dùng và kiểm tra cơ bản
const userStr = localStorage.getItem('user');
if (userStr) {
    const data = JSON.parse(userStr);
    window.user = data;
    window.token = data.token || '';
}

// Hàm kiểm tra quyền cơ bản
function checkBasicAuth() {
    if (!window.user || !window.token) {
        window.location.href = '/login/dangnhap.html';
        return false;
    }
    const validRoles = ['Admin', 'Nhân viên bán hàng', 'Nhân viên kho hàng', 'Shipper'];
    // Logic kiểm tra vai trò đơn giản hơn (vì code gốc chỉ kiểm tra 'Admin' hay 'Nhân viên')
    if (!validRoles.includes(window.user.Vai_Tro)) {
        alert('Bạn không có quyền truy cập trang quản trị!');
        window.location.href = '/';
        return false;
    }
    return true;
}

// --- 2. UTILITIES (Hàm tiện ích toàn cục) ---
window.formatCurrency = function (val) {
    if (val === null || val === undefined) return '0đ';
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
};

window.showToast = function (msg, type = 'success') {
    const el = document.getElementById('liveToast');
    if (!el) return;
    el.className = `toast text-white bg-${type} border-0`;
    document.getElementById('toastMessage').innerText = msg;
    new bootstrap.Toast(el).show();
};

window.renderStatusBadge = function (s) {
    let cls = 'secondary';
    if (s === 'Chờ xác nhận') cls = 'warning text-dark';
    else if (s === 'Đã xác nhận') cls = 'primary';
    else if (s.includes('hủy')) cls = 'danger';
    else if (s.includes('giao') || s.includes('thành công')) cls = 'success';
    return `<span class="badge bg-${cls}">${s}</span>`;
};

// --- 3. LOGIC CHUYỂN TRANG (Controller chính) ---

window.loadSection = async function (section, event = null) {
    if (event) {
        event.preventDefault();
        document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
        event.target.closest('.nav-link').classList.add('active');
    }

    const container = document.getElementById('dynamicContent');
    const title = document.getElementById('pageTitle');

    if (window.currentChartInstance) { window.currentChartInstance.destroy(); window.currentChartInstance = null; }

    container.innerHTML = '<div class="text-center py-5"><div class="spinner-border text-neon"></div></div>';

    try {
        let module;
        let modulePath = `/src/js/admin/${section}.js`; // Tải file logic riêng: /src/js/admin/orders.js, etc.

        // Tải module logic
        module = await import(modulePath);

        // Cần đảm bảo HTML của các fragments đã được tải (ví dụ: orders.html)
        const fragmentRes = await fetch(`/admin/fragments/${section}.html`); // Giả định có thư mục fragments
        if (fragmentRes.ok) container.innerHTML = await fragmentRes.text();

        // Chạy hàm render chính trong module
        await module.fetchAndRender(container, title);

    } catch (e) {
        console.error(`Lỗi tải logic cho section ${section}:`, e);
        window.showToast("Lỗi tải dữ liệu. Vui lòng kiểm tra console.", 'danger');
        container.innerHTML = `<div class="alert alert-danger">Lỗi tải section: ${e.message}</div>`;
    }
};

window.logoutAdmin = function () {
    if (confirm('Đăng xuất?')) {
        localStorage.removeItem('user');
        window.location.href = '/login/dangnhap.html';
    }
};

// Khởi tạo Chính (Chạy khi DOMContentLoaded)
document.addEventListener('DOMContentLoaded', () => {
    if (checkBasicAuth()) {
        window.initializeUserInfo();
        window.loadSection('dashboard');
    }
});

// Hàm điền thông tin người dùng (Được gọi từ DOMContentLoaded)
window.initializeUserInfo = function () {
    if (window.user) {
        document.getElementById('adminNameDisplay').innerText = window.user.Ho_Ten || window.user.hoTen || 'Admin';
        document.getElementById('adminRoleDisplay').innerText = window.user.Vai_Tro || window.user.vaiTro || 'Quản trị viên';
    }
}