// Hàm tiện ích
function formatCurrency(val) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
}

function renderStatusBadge(s) {
    let cls = 'secondary';
    if (s === 'Chờ xác nhận') cls = 'warning text-dark';
    else if (s === 'Đã xác nhận') cls = 'primary';
    else if (s.includes('hủy')) cls = 'danger';
    else if (s.includes('giao') || s.includes('thành công')) cls = 'success';
    else if (s === 'Chờ nhập') cls = 'info';
    return `<span class="badge bg-${cls}">${s}</span>`;
}

function showToast(msg, type = 'success') {
    const el = document.getElementById('liveToast');
    el.className = `toast text-white bg-${type} border-0`;
    document.getElementById('toastMessage').innerText = msg;
    new bootstrap.Toast(el).show();
}

// Định dạng ngày
function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('vi-VN');
}

// Xác thực dữ liệu
function validateRequired(input, fieldName) {
    if (!input || input.trim() === '') {
        showToast(`Vui lòng nhập ${fieldName}.`, 'danger');
        return false;
    }
    return true;
}

// Lấy phần tử DOM an toàn
function getElement(id) {
    const element = document.getElementById(id);
    if (!element) {
        console.warn(`Không tìm thấy phần tử với ID: ${id}`);
    }
    return element;
}

// Lấy headers xác thực
function getAuthHeaders(contentType = 'application/json') {
    const headers = {
        'Authorization': `Bearer ${token}`
    };
    if (contentType) {
        headers['Content-Type'] = contentType;
    }
    return headers;
}

// Xử lý lỗi API
function handleApiError(e, defaultMessage = 'Lỗi kết nối server') {
    console.error('API Error:', e);
    showToast(`${defaultMessage}: ${e.message}`, 'danger');
    throw e;
}

// Tạo số ngẫu nhiên
function generateRandomId() {
    return Math.floor(100000 + Math.random() * 900000);
}