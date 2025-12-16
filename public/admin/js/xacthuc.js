// Xác thực người dùng
window.logoutAdmin = function () {
    if (confirm('Bạn có chắc chắn muốn đăng xuất?')) {
        localStorage.removeItem('user');
        window.location.href = '/login/dangnhap.html';
    }
}

function initializeAdmin() {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
        window.location.href = '/login/dangnhap.html';
        return;
    }
    user = JSON.parse(userStr);
    user.id = user.Ma_Nguoi_Dung || user.maNguoiDung || user.id;
    token = user.token || '';

    // Hiển thị thông tin người dùng
    const nameDisplay = getElement('adminNameDisplay');
    const roleDisplay = getElement('adminRoleDisplay');

    if (nameDisplay) nameDisplay.innerText = user.hoTen || 'Admin';
    if (roleDisplay) roleDisplay.innerText = user.vaiTro;
}

// Kiểm tra quyền admin
function isAdmin() {
    return user && user.vaiTro === 'Admin';
}

// Kiểm tra đăng nhập khi tải trang
window.addEventListener('DOMContentLoaded', initializeAdmin);