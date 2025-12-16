// Điều hướng chính
window.loadSection = async function (section, event = null) {
    if (event) {
        event.preventDefault();
        document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
        event.target.closest('.nav-link').classList.add('active');
    }

    const container = getElement('dynamicContent');
    const title = getElement('pageTitle');

    if (!container || !title) return;

    // Xóa biểu đồ cũ
    if (chartInstance) {
        chartInstance.destroy();
        chartInstance = null;
    }

    // Hiển thị loading
    container.innerHTML = '<div class="text-center py-5"><div class="spinner-border text-neon"></div></div>';

    // Chuyển đến phần tương ứng
    const sectionMap = {
        'dashboard': {
            title: 'BÁO CÁO DOANH THU',
            func: fetchAndRenderDashboard
        },
        'orders': {
            title: 'QUẢN LÝ ĐƠN HÀNG',
            func: fetchAndRenderOrders
        },
        'users': {
            title: 'QUẢN LÝ NHÂN SỰ',
            func: fetchAndRenderUsers
        },
        'purchase-orders': {
            title: 'PHIẾU ĐẶT HÀNG (PO)',
            func: fetchAndRenderPurchaseOrders
        },
        'inventory': {
            title: 'QUẢN LÝ KHO HÀNG',
            func: fetchAndRenderStockReport
        },
        'products-management': {
            title: 'QUẢN LÝ SẢN PHẨM',
            func: fetchAndRenderProductManagement
        },
    };

    if (sectionMap[section]) {
        title.innerText = sectionMap[section].title;
        await sectionMap[section].func(container);
    } else {
        showToast('Chức năng chưa được triển khai', 'info');
    }
};

// Khởi tạo khi tải trang
document.addEventListener('DOMContentLoaded', function () {
    if (user) {
        loadSection('dashboard');
    }
});