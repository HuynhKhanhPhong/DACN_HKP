// Quản lý các hộp thoại

// ========== PO MODAL ==========
window.showCreatePOModal = function () {
    const form = getElement('createPOForm');
    const container = getElement('poItemsContainer');
    if (form) form.reset();
    if (container) container.innerHTML = '';

    addPOItemRow();

    const modalElement = getElement('createPOModal');
    if (modalElement) {
        new bootstrap.Modal(modalElement).show();
    }
};

window.addPOItemRow = function () {
    const container = getElement('poItemsContainer');
    if (!container) return;

    const newRow = document.createElement('div');
    newRow.className = 'row g-2 mb-2 po-item-row';
    newRow.innerHTML = `
        <div class="col-md-3">
            <input type="number" class="form-control form-control-sm bg-dark text-white border-secondary po-ma-chi-tiet" 
                placeholder="Mã CT" required>
        </div>
        <div class="col-md-3">
            <input type="number" class="form-control form-control-sm bg-dark text-white border-secondary po-so-luong" 
                placeholder="Số lượng" min="1" required>
        </div>
        <div class="col-md-4">
            <input type="number" class="form-control form-control-sm bg-dark text-white border-secondary po-don-gia" 
                placeholder="Giá dự kiến" min="0" required>
        </div>
        <div class="col-md-2 d-flex justify-content-center">
            <button type="button" class="btn btn-sm btn-outline-danger" onclick="removePOItemRow(this)">
                <i class="fa-solid fa-trash-can"></i>
            </button>
        </div>
    `;
    container.appendChild(newRow);
};

window.removePOItemRow = function (button) {
    const row = button.closest('.po-item-row');
    if (row) row.remove();
};

window.submitCreatePO = async function () {
    const nhaCungCapInput = getElement('poNhaCungCap');
    const nhaCungCap = nhaCungCapInput ? nhaCungCapInput.value : '';
    const maNguoiTao = user.id;

    if (!nhaCungCap || nhaCungCap.trim() === '') {
        showToast("Vui lòng nhập Nhà Cung Cấp.", 'danger');
        return;
    }

    // Thu thập chi tiết sản phẩm
    const items = [];
    const rows = document.querySelectorAll('.po-item-row');
    if (rows.length === 0) {
        showToast("Vui lòng thêm ít nhất một sản phẩm.", 'danger');
        return;
    }

    let isValid = true;
    rows.forEach(row => {
        const maCtInput = row.querySelector('.po-ma-chi-tiet');
        const soLuongInput = row.querySelector('.po-so-luong');
        const donGiaInput = row.querySelector('.po-don-gia');

        if (!maCtInput || !soLuongInput || !donGiaInput) {
            isValid = false;
            return;
        }

        const maCt = parseInt(maCtInput.value);
        const soLuong = parseInt(soLuongInput.value);
        const donGia = parseFloat(donGiaInput.value);

        if (isNaN(maCt) || isNaN(soLuong) || isNaN(donGia) || soLuong <= 0 || donGia < 0) {
            isValid = false;
        }

        items.push({
            Ma_Chi_Tiet: maCt,
            So_Luong: soLuong,
            Don_Gia: donGia
        });
    });

    if (!isValid) {
        showToast("Dữ liệu chi tiết sản phẩm không hợp lệ.", 'danger');
        return;
    }

    const createPOModal = bootstrap.Modal.getInstance(getElement('createPOModal'));

    try {
        const res = await fetch(`${API_BASE}/inventory/create-purchase-order`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
                nhaCungCap: nhaCungCap,
                items: items,
                maNguoiTao: maNguoiTao
            })
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (data.success) {
            showToast(`Tạo Phiếu Đặt Hàng PO #${data.maPO || data.Ma_PO} thành công.`, 'success');
            if (createPOModal) createPOModal.hide();
            loadSection('purchase-orders');
        } else {
            showToast(data.message || 'Lỗi tạo phiếu đặt hàng', 'danger');
        }
    } catch (e) {
        showToast('Lỗi kết nối server khi tạo phiếu đặt hàng: ' + e.message, 'danger');
    }
};

// ========== PN MODAL ==========
window.showCreatePNModal = async function () {
    const form = getElement('createPNForm');
    const container = getElement('pnItemsContainer');
    if (form) form.reset();
    if (container) container.innerHTML = '';

    // Reset readonly của pnMaPO nếu có
    const pnMaPO = getElement('pnMaPO');
    if (pnMaPO) {
        pnMaPO.readOnly = false;
        pnMaPO.value = currentPOId || '';
    }

    // 1. Load danh sách kho hàng
    try {
        const res = await fetch(`${API_BASE}/inventory/warehouses?maNguoiDung=${user.id}`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        const selectKho = getElement('pnMaKho');
        if (selectKho) {
            selectKho.innerHTML = '<option value=""> Chọn Kho </option>';
            if (data.success && data.warehouses && data.warehouses.length > 0) {
                selectKho.innerHTML += data.warehouses.map(w =>
                    `<option value="${w.Ma_Kho || w.maKho}">${w.Ten_Kho || w.tenKho}</option>`
                ).join('');
            }
        }
    } catch (e) {
        showToast('Lỗi tải danh sách kho: ' + e.message, 'danger');
    }

    // 2. Thêm hàng nhập liệu đầu tiên nếu không có PO
    if (!currentPOId) {
        addPNItemRow();
    }

    // 3. Hiển thị modal
    const modalElement = getElement('createPNModal');
    if (modalElement) {
        new bootstrap.Modal(modalElement).show();
    }
};

window.addPNItemRow = function () {
    const container = getElement('pnItemsContainer');
    if (!container) return;

    pnItemCount++;

    const newRow = document.createElement('div');
    newRow.className = 'row g-2 mb-2 pn-item-row';
    newRow.innerHTML = `
        <div class="col-md-3">
            <input type="number" class="form-control form-control-sm bg-dark text-white border-secondary pn-ma-chi-tiet" 
                placeholder="Mã CT" required>
        </div>
        <div class="col-md-3">
            <input type="number" class="form-control form-control-sm bg-dark text-white border-secondary pn-so-luong" 
                placeholder="Số lượng" min="1" required>
        </div>
        <div class="col-md-4">
            <input type="number" class="form-control form-control-sm bg-dark text-white border-secondary pn-don-gia" 
                placeholder="Giá nhập" min="0" required>
        </div>
        <div class="col-md-2 d-flex justify-content-center">
            <button type="button" class="btn btn-sm btn-outline-danger" onclick="removePNItemRow(this)">
                <i class="fa-solid fa-trash-can"></i>
            </button>
        </div>
    `;
    container.appendChild(newRow);
};

window.removePNItemRow = function (button) {
    const row = button.closest('.pn-item-row');
    if (row) row.remove();
};

window.submitCreatePN = async function () {
    const maKhoInput = getElement('pnMaKho');
    const maPOInput = getElement('pnMaPO');
    const ghiChuInput = getElement('pnGhiChu');

    const maKho = maKhoInput ? maKhoInput.value : '';
    const maPO = maPOInput ? (maPOInput.value || null) : null;
    const ghiChu = ghiChuInput ? ghiChuInput.value : '';
    const nguoiNhapId = user.id;

    if (!maKho) {
        showToast("Vui lòng chọn Kho nhập.", 'danger');
        return;
    }

    // Thu thập chi tiết sản phẩm
    const items = [];
    const rows = document.querySelectorAll('.pn-item-row');
    if (rows.length === 0) {
        showToast("Vui lòng thêm ít nhất một sản phẩm.", 'danger');
        return;
    }

    let isValid = true;
    rows.forEach(row => {
        const maCtInput = row.querySelector('.pn-ma-chi-tiet');
        const soLuongInput = row.querySelector('.pn-so-luong');
        const donGiaInput = row.querySelector('.pn-don-gia');

        if (!maCtInput || !soLuongInput || !donGiaInput) {
            isValid = false;
            return;
        }

        const maCt = parseInt(maCtInput.value);
        const soLuong = parseInt(soLuongInput.value);
        const donGia = parseFloat(donGiaInput.value);

        if (isNaN(maCt) || isNaN(soLuong) || isNaN(donGia) || soLuong <= 0 || donGia < 0) {
            isValid = false;
        }

        items.push({
            Ma_Chi_Tiet: maCt,
            So_Luong: soLuong,
            Don_Gia: donGia
        });
    });

    if (!isValid) {
        showToast("Dữ liệu chi tiết sản phẩm không hợp lệ.", 'danger');
        return;
    }

    const createPNModal = bootstrap.Modal.getInstance(getElement('createPNModal'));

    try {
        const res = await fetch(`${API_BASE}/inventory/create-import-receipt`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
                maKho: maKho,
                maPO: maPO,
                ghiChu: ghiChu,
                items: items,
                maNguoiNhap: nguoiNhapId
            })
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (data.success) {
            showToast(`Tạo phiếu nhập PN #${data.maPN || data.Ma_PN} thành công.`, 'success');
            if (createPNModal) createPNModal.hide();
            currentPOId = null; // Reset PO ID
            loadSection('products'); // Tải lại trang kho hàng
        } else {
            showToast(data.message || 'Lỗi tạo phiếu nhập kho', 'danger');
        }
    } catch (e) {
        showToast('Lỗi kết nối server khi tạo phiếu nhập kho: ' + e.message, 'danger');
    }
};