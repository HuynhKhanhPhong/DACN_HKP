// Quản lý phiếu đặt hàng (Purchase Orders)

/**
 * Hàm chính: Tải và hiển thị danh sách PO
 */
async function fetchAndRenderPurchaseOrders(container) {
    // 1. Render cấu trúc khung (nếu chưa có hoặc cần reset)
    // Lưu trạng thái checkbox trước khi render lại
    const showPendingEl = document.getElementById('showPendingPO');
    const isChecked = showPendingEl ? showPendingEl.checked : true; // Mặc định là true (chờ nhập)

    renderPurchaseOrdersStructure(container, isChecked);

    // 2. Xác định tham số lọc
    const statusParam = isChecked ? 'Chờ nhập' : '';
    const tableBody = document.getElementById('poTableBody');

    try {
        // 3. Gọi API lấy dữ liệu
        const poData = await fetchPurchaseOrdersData(statusParam);

        // 4. Render dữ liệu ra bảng
        renderPOTable(tableBody, poData);
    } catch (e) {
        if (tableBody) {
            tableBody.innerHTML = `<tr><td colspan="7" class="text-center text-danger py-4">Lỗi API: ${e.message}</td></tr>`;
        }
        showToast(`Lỗi tải Phiếu Đặt Hàng: ${e.message}`, 'danger');
    }
}

/**
 * Render cấu trúc HTML (Nút bấm, Filter, Bảng)
 */
function renderPurchaseOrdersStructure(container, isChecked) {
    const checkedAttr = isChecked ? 'checked' : '';
    container.innerHTML = `
        <div class="d-flex justify-content-between mb-4">
            <button class="btn btn-info fw-bold text-black" onclick="showCreatePOModal()">
                <i class="fa-solid fa-plus me-2"></i>Tạo Phiếu Đặt Hàng (PO)
            </button>
            <div class="form-check form-switch pt-2">
                <input class="form-check-input" type="checkbox" id="showPendingPO" 
                    onchange="fetchAndRenderPurchaseOrders(document.getElementById('dynamicContent'))" ${checkedAttr}>
                <label class="form-check-label text-secondary" for="showPendingPO">Chỉ hiện PO chưa nhập</label>
            </div>
        </div>

        <div class="card bg-dark-custom border border-secondary overflow-hidden">
            <div class="table-responsive">
                <table class="table table-dark-custom table-hover align-middle mb-0">
                    <thead>
                        <tr>
                            <th>Mã PO</th>
                            <th>Nhà Cung Cấp</th>
                            <th>Ngày Tạo</th>
                            <th>Người Tạo</th>
                            <th>Tổng Tiền DK</th>
                            <th>Trạng Thái</th>
                            <th class="text-end">Hành Động</th>
                        </tr>
                    </thead>
                    <tbody id="poTableBody">
                        <tr><td colspan="7" class="text-center py-4"><div class="spinner-border text-neon"></div></td></tr>
                    </tbody>
                </table>
            </div>
        </div>`;
}

/**
 * Gọi API lấy danh sách PO
 * Endpoint Backend: GET /inventory/purchase-orders?trangThai=...
 */
async function fetchPurchaseOrdersData(statusParam) {
    // Backend mới sử dụng query param là 'trangThai' thay vì 'status'
    let url = `${API_BASE}/inventory/purchase-orders`;
    const params = [];

    if (statusParam) params.push(`trangThai=${encodeURIComponent(statusParam)}`);

    if (params.length > 0) url += '?' + params.join('&');

    const res = await fetch(url, { headers: getAuthHeaders() });

    if (!res.ok) {
        const errorText = await res.text().catch(() => 'Không đọc được phản hồi lỗi.');
        throw new Error(`Lỗi Server (${res.status}): ${errorText.substring(0, 100)}...`);
    }

    const data = await res.json();
    if (!data.success) {
        throw new Error(data.message || 'Lỗi xử lý dữ liệu API.');
    }

    // Backend trả về mảng trong key 'purchaseOrders'
    return data.purchaseOrders || [];
}

/**
 * Render từng dòng dữ liệu vào bảng
 */
function renderPOTable(tableBody, poData) {
    if (!tableBody) return;

    if (poData.length > 0) {
        tableBody.innerHTML = poData.map(po => {
            // Chuẩn hóa tên trường theo kết quả SQL (PascalCase)
            const maPO = po.Ma_PO;
            const trangThai = po.Trang_Thai;
            // Nút "Nhập kho" chỉ hiện khi trạng thái là "Chờ nhập" hoặc "Đã duyệt"
            const canImport = trangThai === 'Chờ nhập' || trangThai === 'Đã duyệt';

            return `
                <tr>
                    <td class="text-neon fw-bold">#${maPO}</td>
                    <td>
                        <span class="fw-bold">${po.Ten_NCC || po.Nha_Cung_Cap || 'N/A'}</span>
                    </td>
                    <td>${formatDate(po.Ngay_Tao)}</td>
                    <td>${po.Nguoi_Tao || 'N/A'}</td>
                    <td class="fw-bold text-warning">${formatCurrency(po.Tong_Tien_Du_Kien || 0)}</td>
                    <td>${renderStatusBadge(trangThai)}</td>
                    <td class="text-end">
                        ${canImport ?
                    `<button class="btn btn-sm btn-outline-success me-1" onclick="showProcessPOModal(${maPO})" title="Nhập hàng từ PO này">
                            <i class="fa-solid fa-right-to-bracket"></i> Nhập Kho
                        </button>` : ''}
                        
                        <button class="btn btn-sm btn-outline-secondary" onclick="showPODetail(${maPO})" title="Xem chi tiết">
                            <i class="fa-solid fa-eye"></i>
                        </button>
                    </td>
                </tr>`;
        }).join('');
    } else {
        tableBody.innerHTML = `<tr><td colspan="7" class="text-center text-secondary py-4">Không tìm thấy Phiếu Đặt Hàng nào.</td></tr>`;
    }
}

/**
 * Xem chi tiết PO
 * Endpoint Backend: GET /inventory/purchase-order/:id
 */
window.showPODetail = async function (maPO) {
    try {
        const res = await fetch(`${API_BASE}/inventory/purchase-order/${maPO}`, {
            headers: getAuthHeaders()
        });
        const data = await res.json();

        if (data.success) {
            // Logic hiển thị modal chi tiết (bạn tự implement hoặc dùng alert tạm)
            console.log("Chi tiết PO:", data.order, data.items);
            showToast(`Đã lấy dữ liệu PO #${maPO}`, 'success');
            // TODO: Gọi hàm render modal chi tiết ở đây
        } else {
            showToast(data.message, 'danger');
        }
    } catch (e) {
        showToast('Lỗi khi tải chi tiết PO', 'danger');
    }
};

/**
 * Xử lý PO: Chuyển dữ liệu PO sang Form Nhập Kho (Create Import Note)
 * Endpoint Backend: GET /inventory/purchase-order/:id
 */
window.showProcessPOModal = async function (maPO) {
    // Biến toàn cục (nếu có) để lưu PO đang xử lý
    if (typeof currentPOId !== 'undefined') currentPOId = maPO;

    try {
        // Gọi API chi tiết PO mới
        const res = await fetch(`${API_BASE}/inventory/purchase-order/${maPO}`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (!data.success) {
            return showToast(data.message || 'Lỗi tải chi tiết PO', 'danger');
        }

        const poInfo = data.order || {};
        const poItems = data.items || [];

        // 1. Mở Modal Tạo Phiếu Nhập (Hàm này cần tồn tại trong code import.js hoặc main.js của bạn)
        if (typeof window.showCreatePNModal === 'function') {
            window.showCreatePNModal();
        } else {
            console.error("Hàm showCreatePNModal không tồn tại");
            return;
        }

        // 2. Điền thông tin Header (Phiếu nhập từ PO nào, Ghi chú)
        const pnMaPO = document.getElementById('pnMaPO'); // Input hidden hoặc text chứa ID PO
        const pnGhiChu = document.getElementById('pnGhiChu');
        const pnKho = document.getElementById('pnKho'); // Select box chọn kho

        if (pnMaPO) {
            pnMaPO.value = maPO;
            // Nếu là input text thì disable để không sửa
            if (pnMaPO.type === 'text') pnMaPO.readOnly = true;
        }

        if (pnGhiChu) {
            const tenNCC = poInfo.Ten_NCC || poInfo.Nha_Cung_Cap || 'N/A';
            pnGhiChu.value = `Nhập hàng theo PO #${maPO} - NCC: ${tenNCC}`;
        }

        // 3. Điền danh sách sản phẩm (Items) vào form nhập
        const container = document.getElementById('pnItemsContainer');
        if (container) {
            container.innerHTML = ''; // Reset container

            poItems.forEach(item => {
                const newRow = document.createElement('div');
                newRow.className = 'row g-2 mb-2 pn-item-row align-items-center bg-dark-subtle p-2 rounded';

                // Lưu ý: Mapping đúng tên trường từ API mới
                // API trả về: Ma_Chi_Tiet, So_Luong_Dat, Gia_Nhap_Du_Kien, Ten_San_Pham, Ten_Chi_Tiet_SP

                newRow.innerHTML = `
                    <div class="col-md-4">
                        <div class="small text-white fw-bold">${item.Ten_San_Pham}</div>
                        <div class="small text-secondary">${item.Ten_Chi_Tiet_SP || item.Ten_Huong + ' - ' + item.Ten_Trong_Luong}</div>
                        <input type="hidden" class="pn-ma-chi-tiet" value="${item.Ma_Chi_Tiet}">
                    </div>
                    
                    <div class="col-md-3">
                         <label class="small text-secondary d-block">Số lượng</label>
                        <input type="number" class="form-control form-control-sm bg-dark text-white border-secondary pn-so-luong" 
                            value="${item.So_Luong_Dat}" min="1" required>
                    </div>
                    
                    <div class="col-md-3">
                        <label class="small text-secondary d-block">Đơn giá nhập</label>
                        <input type="number" class="form-control form-control-sm bg-dark text-white border-secondary pn-don-gia" 
                            value="${item.Gia_Nhap_Du_Kien}" min="0" required>
                    </div>

                    <div class="col-md-2 text-end">
                         <button type="button" class="btn btn-sm btn-outline-danger" onclick="this.closest('.pn-item-row').remove()">
                            <i class="fa-solid fa-trash"></i>
                         </button>
                    </div>
                `;
                container.appendChild(newRow);
            });
        }

        showToast(`Đã tải ${poItems.length} sản phẩm từ PO #${maPO}. Vui lòng chọn Kho và kiểm tra lại số lượng thực nhập.`, 'success');

    } catch (e) {
        console.error(e);
        showToast(`Lỗi tải chi tiết PO để nhập kho: ${e.message}`, 'danger');
    }
};

// Hàm tiện ích render badge trạng thái (giả định)
function renderStatusBadge(status) {
    let color = 'secondary';
    if (status === 'Đã duyệt' || status === 'Đã xác nhận') color = 'primary';
    if (status === 'Đã nhập' || status === 'Hoàn thành') color = 'success';
    if (status === 'Đã hủy') color = 'danger';
    if (status === 'Chờ nhập') color = 'warning text-dark';

    return `<span class="badge bg-${color}">${status}</span>`;
}