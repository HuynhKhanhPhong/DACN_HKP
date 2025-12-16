// Quản lý đơn hàng
async function fetchAndRenderOrders(container) {
    container.innerHTML = `
        <div class="card bg-dark-custom border border-secondary overflow-hidden">
            <table class="table table-dark-custom table-hover align-middle mb-0">
                <thead>
                    <tr>
                        <th>Mã</th>
                        <th>Khách Hàng</th>
                        <th>Ngày Đặt</th>
                        <th>Tổng Tiền</th>
                        <th>Shipper</th>
                        <th>Trạng Thái</th>
                        <th class="text-end">Hành Động</th>
                    </tr>
                </thead>
                <tbody id="ordersTableBody">
                    <tr><td colspan="7" class="text-center py-4"><div class="spinner-border text-neon"></div></td></tr>
                </tbody>
            </table>
        </div>`;

    try {
        const res = await fetch(`${API_BASE}/orders?maNguoiDung=${user.id}`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        renderOrdersTable(data);
    } catch (e) {
        showToast(`Lỗi tải đơn hàng: ${e.message}`, 'danger');
    }
}

function renderOrdersTable(data) {
    const tableBody = getElement('ordersTableBody');
    if (!tableBody) return;

    if (data.success && data.orders && data.orders.length > 0) {
        tableBody.innerHTML = data.orders.map(order => `
            <tr>
                <td class="text-neon fw-bold">#${order.Ma_Don_Hang || order.maDonHang || 'N/A'}</td>
                <td>
                    <div>${order.Khach_Hang || order.khachHang || 'Khách hàng'}</div>
                    <small class="text-secondary">${order.Dia_Chi_Giao || order.diaChiGiao || ''}</small>
                </td>
                <td>${formatDate(order.Ngay_Dat || order.ngayDat)}</td>
                <td class="fw-bold">${formatCurrency(order.Tong_Tien || order.tongTien || 0)}</td>
                <td>${order.Ten_Shipper || order.tenShipper || 'Không gán'}</td>
                <td>${renderStatusBadge(order.Trang_Thai_Don_Hang || order.trangThai || 'Chờ xác nhận')}</td>
                <td class="text-end">
                    ${(order.Trang_Thai_Don_Hang || order.trangThai) === 'Chờ xác nhận' ?
                `<button class="btn btn-sm btn-outline-success me-1" onclick="showApproveOrderModal(${order.Ma_Don_Hang || order.maDonHang})">
                            <i class="fa-solid fa-check"></i> Duyệt
                        </button>` : ''}
                    <button class="btn btn-sm btn-outline-secondary" onclick="viewOrderDetail(${order.Ma_Don_Hang || order.maDonHang})">
                        <i class="fa-solid fa-eye"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    } else {
        tableBody.innerHTML = `<tr><td colspan="7" class="text-center text-secondary py-4">Chưa có đơn hàng nào.</td></tr>`;
    }
}

// Xem chi tiết đơn hàng
window.viewOrderDetail = function (orderId) {
    showToast(`Xem chi tiết đơn hàng #${orderId} (chức năng đang phát triển)`, 'info');
};

// Hiển thị modal duyệt đơn hàng
window.showApproveOrderModal = async function (orderId) {
    currentApproveOrderId = orderId;
    const shippers = await fetchShippers();
    const shipperSelect = getElement('shipperSelect');

    if (shipperSelect) {
        shipperSelect.innerHTML = '<option value="">(Không gán Shipper)</option>';
        shipperSelect.innerHTML += shippers.map(s =>
            `<option value="${s.Ma_Shipper || s.maShipper || s.Ma_Nguoi_Dung}">${s.Ho_Ten || s.hoTen} (${s.Khu_Vuc_Phu_Trach || s.khuVuc || 'Chưa định rõ'})</option>`
        ).join('');
    }

    const modalTitle = getElement('approveOrderModalTitle');
    if (modalTitle) modalTitle.innerText = `Duyệt Đơn Hàng #${orderId}`;

    const modalElement = getElement('approveOrderModal');
    if (modalElement) {
        new bootstrap.Modal(modalElement).show();
    }
};

// Lấy danh sách shipper
async function fetchShippers() {
    try {
        const res = await fetch(`${API_BASE}/users?role=Shipper&maNguoiDung=${user.id}`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        return data.users.filter(u => u.Vai_Tro === 'Shipper' || u.vaiTro === 'Shipper').map(u => ({
            Ma_Shipper: u.Ma_Nguoi_Dung || u.maNguoiDung,
            Ho_Ten: u.Ho_Ten || u.hoTen,
            Khu_Vuc_Phu_Trach: u.Khu_Vuc_Phu_Trach || u.khuVuc || 'Chưa định rõ'
        }));

    } catch (e) {
        showToast('Lỗi tải danh sách Shipper.', 'danger');
        return [];
    }
}

// Duyệt đơn hàng
window.approveOrder = async function () {
    const id = currentApproveOrderId;
    const shipperSelect = getElement('shipperSelect');
    const maShipper = shipperSelect ? shipperSelect.value : null;
    const maNguoiXacNhan = user.id;

    if (!id) return;

    try {
        const shipperIdValue = maShipper === "" ? null : parseInt(maShipper);

        const res = await fetch(`${API_BASE}/order/approve`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
                maDonHang: id,
                maShipper: shipperIdValue,
                maNguoiXacNhan: maNguoiXacNhan
            })
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        const approveModal = bootstrap.Modal.getInstance(getElement('approveOrderModal'));
        if (approveModal) approveModal.hide();

        if (data.success) {
            showToast('Duyệt đơn thành công!');
            loadSection('orders');
        } else {
            showToast(data.message || 'Lỗi duyệt đơn hàng', 'danger');
        }
    } catch (e) {
        showToast('Lỗi kết nối duyệt đơn: ' + e.message, 'danger');
    }
};
function renderStatusBadge(status) {
    if (!status) return '<span class="status-badge">N/A</span>';

    // Chuẩn hóa chuỗi về chữ thường để so sánh chính xác hơn
    const s = status.toLowerCase().trim();
    let cssClass = '';

    // Logic mapping trạng thái
    if (s === 'chờ xác nhận') {
        cssClass = 'status-cho-xac-nhan'; // Màu Vàng
    }
    else if (s === 'duyệt đơn' || s === 'đã xác nhận') {
        cssClass = 'status-duyet-don';    // Màu Cyan
    }
    else if (s === 'chờ vận chuyển') {
        cssClass = 'status-cho-van-chuyen'; // Màu Cam
    }
    else if (s === 'đã vận chuyển' || s === 'đang giao hàng') {
        cssClass = 'status-da-van-chuyen';  // Màu Tím/Hồng
    }
    else if (s === 'nhận hàng' || s === 'đã nhận hàng') {
        cssClass = 'status-nhan-hang';      // Màu Xanh dương
    }
    else if (s === 'đã thanh toán' || s === 'hoàn tất' || s === 'thành công') {
        cssClass = 'status-thanh-cong';     // Màu Xanh lá (Neon)
    }
    else if (s.includes('hủy')) {
        cssClass = 'status-huy';            // Màu Đỏ
    }
    else {
        cssClass = ''; // Mặc định màu xám
    }

    return `<span class="status-badge ${cssClass}">${status}</span>`;
}