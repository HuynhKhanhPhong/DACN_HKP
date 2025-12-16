// =================== QUẢN LÝ KHO HÀNG - HOÀN CHỈNH ===================

// Hàm chính để tải và hiển thị báo cáo tồn kho
async function fetchAndRenderStockReport(container) {
    container.innerHTML = `
        <div class="text-center py-5">
            <div class="spinner-border text-neon"></div>
            <p class="mt-3 text-light">Đang tải dữ liệu kho hàng...</p>
        </div>
    `;

    try {
        // Tải song song danh sách kho và tồn kho
        const [warehousesData, overviewData] = await Promise.all([
            fetchWarehouses(),
            fetchInventoryOverview()
        ]);

        // Load stock data after warehouses are loaded
        const stockData = await fetchStockReport();

        renderStockReportHTML(container, warehousesData, stockData, overviewData);
        initializeStockReportEvents();
    } catch (e) {
        console.error('Error loading stock report:', e);
        container.innerHTML = `
            <div class="alert alert-danger">
                <h5><i class="fas fa-exclamation-triangle me-2"></i>Lỗi tải dữ liệu kho</h5>
                <p class="mb-0">${e.message}</p>
                <button class="btn btn-sm btn-outline-light mt-2" onclick="fetchAndRenderStockReport(this.closest('.tab-pane'))">
                    <i class="fas fa-redo me-1"></i>Thử lại
                </button>
            </div>
        `;
    }
}

// Lấy tổng quan kho hàng
async function fetchInventoryOverview() {
    try {
        const res = await fetch(`${API_BASE}/inventory/overview`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);

        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Lỗi không xác định');

        return data;
    } catch (e) {
        console.error('Error fetching inventory overview:', e);
        showToast('Lỗi tải tổng quan kho hàng', 'danger');
        return { success: false, overview: {} };
    }
}

// Lấy danh sách kho hàng
async function fetchWarehouses() {
    try {
        const res = await fetch(`${API_BASE}/inventory/warehouses`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);

        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Lỗi không xác định');

        return data;
    } catch (e) {
        console.error('Error fetching warehouses:', e);
        showToast('Lỗi tải danh sách kho hàng', 'danger');
        return { success: false, warehouses: [] };
    }
}

// Lấy báo cáo tồn kho
async function fetchStockReport(warehouseId = null) {
    try {
        let url = `${API_BASE}/inventory/stock`;
        if (warehouseId && warehouseId !== 'all') {
            url += `?maKho=${warehouseId}`;
        }

        const res = await fetch(url, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);

        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Lỗi không xác định');

        return data;
    } catch (e) {
        console.error('Error fetching stock report:', e);
        showToast('Lỗi tải báo cáo tồn kho', 'danger');
        return { success: false, stock: [] };
    }
}

// Render HTML cho báo cáo tồn kho
function renderStockReportHTML(container, warehousesData, stockData, overviewData) {
    const warehouses = warehousesData.warehouses || [];
    const stock = stockData.stock || [];
    const overview = overviewData.overview || {};

    container.innerHTML = `
        <!-- Thống kê tổng quan -->
        <div class="row mb-4">
            <div class="col-md-3">
                <div class="card bg-dark-custom border border-secondary">
                    <div class="card-body">
                        <div class="d-flex align-items-center">
                            <div class="bg-primary bg-opacity-25 p-3 rounded me-3">
                                <i class="fas fa-warehouse fa-2x text-primary"></i>
                            </div>
                            <div>
                                <h6 class="text-secondary mb-1">Tổng số kho</h6>
                                <h3 class="mb-0 text-light">${overview.Tong_So_Kho || warehouses.length}</h3>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="col-md-3">
                <div class="card bg-dark-custom border border-secondary">
                    <div class="card-body">
                        <div class="d-flex align-items-center">
                            <div class="bg-success bg-opacity-25 p-3 rounded me-3">
                                <i class="fas fa-boxes fa-2x text-success"></i>
                            </div>
                            <div>
                                <h6 class="text-secondary mb-1">Tổng tồn kho</h6>
                                <h3 class="mb-0 text-light">${formatNumber(overview.Tong_Ton_Kho_He_Thong || 0)}</h3>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="col-md-3">
                <div class="card bg-dark-custom border border-secondary">
                    <div class="card-body">
                        <div class="d-flex align-items-center">
                            <div class="bg-warning bg-opacity-25 p-3 rounded me-3">
                                <i class="fas fa-dollar-sign fa-2x text-warning"></i>
                            </div>
                            <div>
                                <h6 class="text-secondary mb-1">Giá trị tồn kho</h6>
                                <h3 class="mb-0 text-light">${formatCurrency(overview.Tong_Gia_Tri_Ton_Kho || 0)}</h3>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="col-md-3">
                <div class="card bg-dark-custom border border-secondary">
                    <div class="card-body">
                        <div class="d-flex align-items-center">
                            <div class="bg-danger bg-opacity-25 p-3 rounded me-3">
                                <i class="fas fa-exclamation-triangle fa-2x text-danger"></i>
                            </div>
                            <div>
                                <h6 class="text-secondary mb-1">Biến thể đang bán</h6>
                                <h3 class="mb-0 text-light">${overview.So_Bien_The_Dang_Ban || 0}</h3>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Thanh công cụ và bộ lọc -->
        <div class="card bg-dark-custom border border-secondary mb-4">
            <div class="card-body">
                <div class="row g-3 align-items-center">
                    <div class="col-md-4">
                        <div class="input-group">
                            <span class="input-group-text bg-dark border-secondary">
                                <i class="fas fa-filter text-light"></i>
                            </span>
                            <select class="form-select bg-dark text-white border-secondary" id="warehouseFilter">
                                <option value="all">Tất cả kho hàng</option>
                                ${warehouses.map(w => `
                                    <option value="${w.Ma_Kho}">${w.Ten_Kho}</option>
                                `).join('')}
                            </select>
                        </div>
                    </div>
                    
                    <div class="col-md-4">
                        <div class="input-group">
                            <span class="input-group-text bg-dark border-secondary">
                                <i class="fas fa-search text-light"></i>
                            </span>
                            <input type="text" class="form-control bg-dark text-white border-secondary" 
                                   id="stockSearch" placeholder="Tìm theo tên sản phẩm, hương vị...">
                        </div>
                    </div>
                    
                    <div class="col-md-4">
                        <div class="d-flex gap-2 justify-content-end">
                            <button class="btn btn-outline-light" onclick="exportStockToExcel()">
                                <i class="fas fa-file-excel me-2"></i>Xuất Excel
                            </button>
                            <button class="btn btn-success" onclick="showCreateImportOrderModal()">
                                <i class="fas fa-plus me-2"></i>Tạo phiếu nhập
                            </button>
                            <button class="btn btn-info" onclick="loadQuickStockCheck()">
                                <i class="fas fa-search me-2"></i>Kiểm tra tồn kho
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Bảng tồn kho -->
        <div class="card bg-dark-custom border border-secondary overflow-hidden">
            <div class="card-header bg-transparent border-secondary">
                <div class="d-flex justify-content-between align-items-center">
                    <h5 class="mb-0 text-light">
                        <i class="fas fa-boxes-stacked me-2"></i>Chi tiết tồn kho theo kho
                    </h5>
                    <div class="text-muted">
                        <span class="badge bg-info me-2">Tổng: ${stock.length} bản ghi</span>
                        <span class="badge bg-warning">Cập nhật: ${stock.length > 0 ? formatDate(stock[0].Ngay_Cap_Nhat) : 'N/A'}</span>
                    </div>
                </div>
            </div>
            
            <div class="table-responsive">
                <table class="table table-dark-custom table-hover align-middle mb-0">
                    <thead>
                        <tr>
                            <th width="50">#</th>
                            <th width="100">Mã CT</th>
                            <th>Sản phẩm / Biến thể</th>
                            <th width="150">Kho hàng</th>
                            <th width="120" class="text-center">Số lượng tồn</th>
                            <th width="150" class="text-center">Cập nhật</th>
                            <th width="100" class="text-center">Hành động</th>
                        </tr>
                    </thead>
                    <tbody id="stockTableBody">
                        ${renderStockRows(stock)}
                    </tbody>
                </table>
            </div>
            
            <div class="card-footer bg-transparent border-secondary">
                <div class="row align-items-center">
                    <div class="col-md-6">
                        <div class="text-muted">
                            Hiển thị <span class="text-light">${stock.length}</span> bản ghi
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="d-flex justify-content-end">
                            <button class="btn btn-sm btn-outline-light me-2" id="prevPageBtn" disabled>
                                <i class="fas fa-chevron-left"></i>
                            </button>
                            <span class="align-self-center mx-2 text-light">Trang 1/1</span>
                            <button class="btn btn-sm btn-outline-light" id="nextPageBtn" disabled>
                                <i class="fas fa-chevron-right"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Modal kiểm tra tồn kho nhanh -->
        <div class="modal fade" id="quickStockCheckModal" tabindex="-1">
            <div class="modal-dialog modal-lg">
                <div class="modal-content bg-dark-custom border border-secondary">
                    <div class="modal-header border-secondary">
                        <h5 class="modal-title text-light">
                            <i class="fas fa-search me-2"></i>Kiểm tra tồn kho nhanh
                        </h5>
                        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div id="quickStockCheckContent">
                            <div class="text-center py-4">
                                <div class="spinner-border text-neon"></div>
                                <p class="mt-3 text-light">Đang tải...</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Render rows cho bảng tồn kho
function renderStockRows(stock) {
    if (stock.length === 0) {
        return `
            <tr>
                <td colspan="7" class="text-center py-5">
                    <div class="text-muted">
                        <i class="fas fa-inbox fa-3x mb-3"></i>
                        <h5>Không có dữ liệu tồn kho</h5>
                        <p class="mb-0">Hãy tạo phiếu nhập kho đầu tiên</p>
                    </div>
                </td>
            </tr>
        `;
    }

    return stock.map((item, index) => {
        const isLowStock = (item.So_Luong_Ton || 0) < 10;
        const isOutOfStock = (item.So_Luong_Ton || 0) === 0;

        return `
            <tr class="${isLowStock ? 'table-warning' : ''} ${isOutOfStock ? 'table-danger' : ''}">
                <td class="text-center">${index + 1}</td>
                <td>
                    <span class="badge bg-dark border border-secondary">${item.Ma_Chi_Tiet || 'N/A'}</span>
                </td>
                <td>
                    <div class="d-flex align-items-center">
                        <div class="me-3">
                            <i class="fas fa-box text-primary fa-lg"></i>
                        </div>
                        <div>
                            <h6 class="mb-1 text-light">${item.Ten_San_Pham || 'N/A'}</h6>
                            <small class="text-muted">
                                ${item.Ten_Huong || ''} - ${item.Ten_Trong_Luong || ''}
                            </small>
                        </div>
                    </div>
                </td>
                <td class="text-light">
                    <i class="fas fa-warehouse me-2 text-info"></i>
                    ${item.Ten_Kho || 'N/A'}
                </td>
                <td class="text-center">
                    <span class="badge ${isLowStock ? 'bg-warning' : 'bg-info'} ${isOutOfStock ? 'bg-danger' : ''} fs-6">
                        ${formatNumber(item.So_Luong_Ton || 0)}
                    </span>
                </td>
                <td class="text-center text-muted">
                    ${formatDateTime(item.Ngay_Cap_Nhat) || 'N/A'}
                </td>
                <td class="text-center">
                    <div class="btn-group btn-group-sm">
                        <button class="btn btn-outline-info" onclick="quickStockCheck(${item.Ma_Chi_Tiet})" 
                                title="Kiểm tra nhanh">
                            <i class="fas fa-search"></i>
                        </button>
                        <button class="btn btn-outline-warning" onclick="adjustStock(${item.Ma_Chi_Tiet}, ${item.Ma_Kho})" 
                                title="Điều chỉnh tồn kho">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-outline-light" onclick="viewStockHistory(${item.Ma_Chi_Tiet})" 
                                title="Báo cáo XNT">
                            <i class="fas fa-chart-line"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// Khởi tạo sự kiện cho báo cáo tồn kho
function initializeStockReportEvents() {
    const warehouseFilter = document.getElementById('warehouseFilter');
    const stockSearch = document.getElementById('stockSearch');

    if (warehouseFilter) {
        warehouseFilter.addEventListener('change', async function () {
            await filterStockByWarehouse(this.value);
        });
    }

    if (stockSearch) {
        let searchTimeout;
        stockSearch.addEventListener('input', function () {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                filterStockByKeyword(this.value);
            }, 500);
        });
    }
}

// Lọc tồn kho theo kho hàng
async function filterStockByWarehouse(warehouseId) {
    const tableBody = document.getElementById('stockTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = `
        <tr>
            <td colspan="7" class="text-center py-4">
                <div class="spinner-border text-neon"></div>
                <p class="mt-2 text-light">Đang tải dữ liệu...</p>
            </td>
        </tr>
    `;

    try {
        const stockData = await fetchStockReport(warehouseId === 'all' ? null : warehouseId);
        const stock = stockData.stock || [];

        tableBody.innerHTML = renderStockRows(stock);
    } catch (e) {
        console.error('Error filtering stock:', e);
        showToast('Lỗi lọc dữ liệu kho', 'danger');
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center py-4 text-danger">
                    <i class="fas fa-exclamation-circle fa-2x mb-3"></i>
                    <p>Lỗi khi lọc dữ liệu</p>
                </td>
            </tr>
        `;
    }
}

// Lọc tồn kho theo từ khóa
function filterStockByKeyword(keyword) {
    const tableBody = document.getElementById('stockTableBody');
    if (!tableBody) return;

    const rows = tableBody.querySelectorAll('tr');
    const searchTerm = keyword.toLowerCase().trim();

    rows.forEach(row => {
        if (searchTerm === '') {
            row.style.display = '';
            return;
        }

        const rowText = row.textContent.toLowerCase();
        row.style.display = rowText.includes(searchTerm) ? '' : 'none';
    });
}

// Xuất Excel báo cáo tồn kho
async function exportStockToExcel() {
    try {
        showToast('Đang chuẩn bị file Excel...', 'info');

        const warehouseFilter = document.getElementById('warehouseFilter');
        const warehouseId = warehouseFilter ? warehouseFilter.value : null;

        const stockData = await fetchStockReport(warehouseId === 'all' ? null : warehouseId);
        const stock = stockData.stock || [];

        if (stock.length === 0) {
            showToast('Không có dữ liệu để xuất', 'warning');
            return;
        }

        // Tạo dữ liệu cho Excel
        const excelData = stock.map((item, index) => ({
            'STT': index + 1,
            'Mã CT': item.Ma_Chi_Tiet,
            'Sản phẩm': item.Ten_San_Pham,
            'Hương vị': item.Ten_Huong,
            'Trọng lượng': item.Ten_Trong_Luong,
            'Kho hàng': item.Ten_Kho,
            'Số lượng tồn': item.So_Luong_Ton,
            'Cập nhật': formatDateTime(item.Ngay_Cap_Nhat)
        }));

        // Tạo worksheet
        const worksheet = XLSX.utils.json_to_sheet(excelData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'TonKho');

        // Xuất file
        const warehouseName = warehouseFilter ?
            (warehouseFilter.options[warehouseFilter.selectedIndex].text) : 'All';
        const fileName = `BaoCaoTonKho_${warehouseName}_${new Date().toISOString().slice(0, 10)}.xlsx`;
        XLSX.writeFile(workbook, fileName);

        showToast('Xuất Excel thành công!', 'success');
    } catch (e) {
        console.error('Error exporting to Excel:', e);
        showToast('Lỗi xuất file Excel', 'danger');
    }
}

// Kiểm tra tồn kho nhanh
async function quickStockCheck(maChiTiet) {
    const modal = new bootstrap.Modal(document.getElementById('quickStockCheckModal'));

    try {
        const res = await fetch(`${API_BASE}/inventory/quick-check/${maChiTiet}`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (data.success && data.stockInfo) {
            const info = data.stockInfo;

            // Xử lý chi tiết tồn kho theo kho
            let warehouseDetails = 'Không có dữ liệu chi tiết';
            if (info.Chi_Tiet_Ton_Kho) {
                // Sửa lỗi với FOR XML PATH - dùng regex để xử lý
                const warehouseArray = info.Chi_Tiet_Ton_Kho.split(' | ').filter(item => item.trim() !== '');
                warehouseDetails = warehouseArray.map(w => {
                    const [warehouse, stock] = w.split(': ');
                    return `
                        <div class="d-flex justify-content-between align-items-center mb-2 p-2 bg-dark rounded">
                            <span class="text-light">
                                <i class="fas fa-warehouse me-2 text-info"></i>${warehouse}
                            </span>
                            <span class="badge bg-info">${stock}</span>
                        </div>
                    `;
                }).join('');
            }

            document.getElementById('quickStockCheckContent').innerHTML = `
                <div class="row">
                    <div class="col-md-8">
                        <h5 class="text-light mb-3">${info.Ten_San_Pham || 'N/A'}</h5>
                        <div class="row mb-3">
                            <div class="col-6">
                                <small class="text-secondary">Hương vị:</small>
                                <p class="text-light mb-0">${info.Ten_Huong || 'N/A'}</p>
                            </div>
                            <div class="col-6">
                                <small class="text-secondary">Trọng lượng:</small>
                                <p class="text-light mb-0">${info.Ten_Trong_Luong || 'N/A'}</p>
                            </div>
                        </div>
                        
                        <div class="card bg-dark border border-secondary mb-3">
                            <div class="card-body">
                                <h6 class="text-center mb-3">
                                    <i class="fas fa-warehouse me-2"></i>Chi tiết tồn kho theo kho
                                </h6>
                                <div id="warehouseStockDetails">
                                    ${warehouseDetails}
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <div class="col-md-4">
                        <div class="card bg-dark border border-secondary">
                            <div class="card-body text-center">
                                <h6 class="text-secondary mb-3">Tổng tồn kho</h6>
                                <h1 class="display-4 ${(info.Tong_Ton || 0) < 10 ? 'text-danger' : 'text-success'}">
                                    ${info.Tong_Ton || 0}
                                </h1>
                                <p class="text-light mb-2">Giá bán: ${formatCurrency(info.Gia_Ban || 0)}</p>
                                <p class="text-success fw-bold">
                                    Giá trị: ${formatCurrency((info.Tong_Ton || 0) * (info.Gia_Ban || 0))}
                                </p>
                                
                                <div class="d-grid gap-2 mt-4">
                                    <button class="btn btn-outline-warning" onclick="adjustStock(${info.Ma_Chi_Tiet})">
                                        <i class="fas fa-edit me-2"></i>Điều chỉnh
                                    </button>
                                    <button class="btn btn-outline-info" onclick="viewStockHistory(${info.Ma_Chi_Tiet})">
                                        <i class="fas fa-chart-line me-2"></i>Báo cáo XNT
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        } else {
            document.getElementById('quickStockCheckContent').innerHTML = `
                <div class="alert alert-danger">
                    <i class="fas fa-exclamation-circle me-2"></i>
                    ${data.message || 'Không tìm thấy thông tin sản phẩm'}
                </div>
            `;
        }
    } catch (e) {
        console.error('Error in quick stock check:', e);
        document.getElementById('quickStockCheckContent').innerHTML = `
            <div class="alert alert-danger">
                <i class="fas fa-exclamation-circle me-2"></i>
                Lỗi khi kiểm tra tồn kho: ${e.message}
            </div>
        `;
    }

    modal.show();
}

// Tải modal kiểm tra tồn kho nhanh
async function loadQuickStockCheck() {
    const modal = new bootstrap.Modal(document.getElementById('quickStockCheckModal'));

    document.getElementById('quickStockCheckContent').innerHTML = `
        <div class="mb-4">
            <div class="input-group">
                <span class="input-group-text bg-dark border-secondary">
                    <i class="fas fa-search text-light"></i>
                </span>
                <input type="text" class="form-control bg-dark text-white border-secondary" 
                       id="productSearchInput" placeholder="Nhập mã sản phẩm để kiểm tra tồn kho...">
                <button class="btn btn-outline-light" onclick="searchProductForStockCheck()">
                    <i class="fas fa-search"></i>
                </button>
            </div>
        </div>
        
        <div id="productSearchResults">
            <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i>
                Nhập mã sản phẩm (Mã CT) để kiểm tra tồn kho nhanh
            </div>
        </div>
    `;

    const searchInput = document.getElementById('productSearchInput');
    if (searchInput) {
        searchInput.addEventListener('keypress', function (e) {
            if (e.key === 'Enter') {
                searchProductForStockCheck();
            }
        });
    }

    modal.show();
}

// Tìm kiếm sản phẩm để kiểm tra tồn kho
async function searchProductForStockCheck() {
    const searchInput = document.getElementById('productSearchInput');
    const resultsDiv = document.getElementById('productSearchResults');

    if (!searchInput || !resultsDiv) return;

    const searchTerm = searchInput.value.trim();
    if (!searchTerm) {
        showToast('Vui lòng nhập mã sản phẩm', 'warning');
        return;
    }

    // Kiểm tra nếu là số (mã sản phẩm)
    const maChiTiet = parseInt(searchTerm);
    if (isNaN(maChiTiet)) {
        resultsDiv.innerHTML = `
            <div class="alert alert-warning">
                <i class="fas fa-exclamation-triangle me-2"></i>
                Vui lòng nhập mã sản phẩm hợp lệ (số nguyên)
            </div>
        `;
        return;
    }

    resultsDiv.innerHTML = `
        <div class="text-center py-4">
            <div class="spinner-border text-neon"></div>
            <p class="mt-3 text-light">Đang kiểm tra tồn kho...</p>
        </div>
    `;

    try {
        // Gọi API kiểm tra tồn kho nhanh
        const res = await fetch(`${API_BASE}/inventory/quick-check/${maChiTiet}`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (data.success && data.stockInfo) {
            const info = data.stockInfo;

            resultsDiv.innerHTML = `
                <div class="card bg-dark border border-secondary">
                    <div class="card-body">
                        <h5 class="text-light mb-3">
                            <i class="fas fa-check-circle text-success me-2"></i>
                            Kết quả kiểm tra
                        </h5>
                        
                        <div class="row mb-3">
                            <div class="col-md-6">
                                <h6 class="text-light">${info.Ten_San_Pham || 'N/A'}</h6>
                                <p class="text-muted mb-1">Mã: ${info.Ma_Chi_Tiet}</p>
                                <p class="text-muted mb-0">${info.Ten_Huong || ''} - ${info.Ten_Trong_Luong || ''}</p>
                            </div>
                            <div class="col-md-6 text-end">
                                <h1 class="display-6 ${(info.Tong_Ton || 0) < 10 ? 'text-danger' : 'text-success'}">
                                    ${info.Tong_Ton || 0} tồn
                                </h1>
                                <p class="text-light mb-0">Giá: ${formatCurrency(info.Gia_Ban || 0)}</p>
                            </div>
                        </div>
                        
                        <div class="d-grid gap-2">
                            <button class="btn btn-outline-info" onclick="quickStockCheck(${info.Ma_Chi_Tiet})">
                                <i class="fas fa-search me-2"></i>Xem chi tiết
                            </button>
                        </div>
                    </div>
                </div>
            `;
        } else {
            resultsDiv.innerHTML = `
                <div class="alert alert-warning text-center">
                    <i class="fas fa-search me-2"></i>
                    Không tìm thấy sản phẩm với mã ${searchTerm}
                </div>
            `;
        }
    } catch (e) {
        console.error('Error searching product:', e);
        resultsDiv.innerHTML = `
            <div class="alert alert-danger">
                <i class="fas fa-exclamation-circle me-2"></i>
                Lỗi khi kiểm tra tồn kho: ${e.message}
            </div>
        `;
    }
}

// Điều chỉnh tồn kho
function adjustStock(maChiTiet, maKho = null) {
    showAdjustStockModal(maChiTiet, maKho);
}

// Hiển thị modal điều chỉnh tồn kho
async function showAdjustStockModal(maChiTiet, maKho) {
    try {
        // Lấy thông tin sản phẩm
        const res = await fetch(`${API_BASE}/inventory/quick-check/${maChiTiet}`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (!data.success) {
            showToast('Không tìm thấy thông tin sản phẩm', 'danger');
            return;
        }

        const info = data.stockInfo;

        let khoOptions = '';
        if (info.Chi_Tiet_Ton_Kho) {
            const warehouseArray = info.Chi_Tiet_Ton_Kho.split(' | ').filter(item => item.trim() !== '');
            warehouseArray.forEach(w => {
                const [warehouse, stock] = w.split(': ');
                khoOptions += `<option value="${warehouse}">${warehouse} (Hiện có: ${stock})</option>`;
            });
        }

        const modalContent = `
            <div class="modal-header border-secondary">
                <h5 class="modal-title text-light">
                    <i class="fas fa-edit me-2"></i>Điều chỉnh tồn kho
                </h5>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body">
                <div class="mb-4">
                    <h6 class="text-light">${info.Ten_San_Pham}</h6>
                    <p class="text-muted mb-2">${info.Ten_Huong} - ${info.Ten_Trong_Luong}</p>
                    <p class="text-info mb-0">Tổng tồn hiện tại: <strong>${info.Tong_Ton || 0}</strong></p>
                </div>
                
                <form id="adjustStockForm">
                    <div class="mb-3">
                        <label class="form-label text-light">Chọn kho điều chỉnh</label>
                        <select class="form-select bg-dark text-white border-secondary" id="adjustWarehouse" required>
                            <option value="">-- Chọn kho --</option>
                            ${khoOptions}
                        </select>
                    </div>
                    
                    <div class="mb-3">
                        <label class="form-label text-light">Loại điều chỉnh</label>
                        <select class="form-select bg-dark text-white border-secondary" id="adjustType" required>
                            <option value="increase">Tăng tồn kho</option>
                            <option value="decrease">Giảm tồn kho</option>
                            <option value="set">Thiết lập tồn kho</option>
                        </select>
                    </div>
                    
                    <div class="mb-3">
                        <label class="form-label text-light">Số lượng</label>
                        <input type="number" class="form-control bg-dark text-white border-secondary" 
                               id="adjustQuantity" min="1" required>
                    </div>
                    
                    <div class="mb-3">
                        <label class="form-label text-light">Lý do điều chỉnh</label>
                        <textarea class="form-control bg-dark text-white border-secondary" 
                                  id="adjustReason" rows="3" placeholder="Nhập lý do điều chỉnh tồn kho..."></textarea>
                    </div>
                    
                    <input type="hidden" id="adjustMaChiTiet" value="${maChiTiet}">
                </form>
            </div>
            <div class="modal-footer border-secondary">
                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Hủy</button>
                <button type="button" class="btn btn-warning" onclick="submitStockAdjustment()">
                    <i class="fas fa-save me-2"></i>Lưu điều chỉnh
                </button>
            </div>
        `;

        showCustomModal('Điều chỉnh tồn kho', modalContent, 'md');
    } catch (e) {
        console.error('Error loading adjust stock modal:', e);
        showToast('Lỗi khi tải thông tin điều chỉnh', 'danger');
    }
}

// Submit điều chỉnh tồn kho
async function submitStockAdjustment() {
    const maChiTiet = document.getElementById('adjustMaChiTiet')?.value;
    const warehouse = document.getElementById('adjustWarehouse')?.value;
    const adjustType = document.getElementById('adjustType')?.value;
    const quantity = document.getElementById('adjustQuantity')?.value;
    const reason = document.getElementById('adjustReason')?.value;

    if (!maChiTiet || !warehouse || !adjustType || !quantity) {
        showToast('Vui lòng điền đầy đủ thông tin', 'warning');
        return;
    }

    try {
        // TODO: Implement API endpoint for stock adjustment
        showToast('Chức năng đang phát triển...', 'info');

        // Đóng modal
        const modal = bootstrap.Modal.getInstance(document.querySelector('.modal.show'));
        if (modal) modal.hide();

        // Refresh stock report
        const container = document.querySelector('#stockReportContainer');
        if (container) {
            await fetchAndRenderStockReport(container);
        }
    } catch (e) {
        console.error('Error adjusting stock:', e);
        showToast('Lỗi khi điều chỉnh tồn kho', 'danger');
    }
}

// Xem báo cáo xuất nhập tồn
async function viewStockHistory(maChiTiet) {
    try {
        const res = await fetch(`${API_BASE}/inventory/import-export-report?maChiTiet=${maChiTiet}`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (data.success && data.report && data.report.length > 0) {
            showStockHistoryModal(data.report[0], maChiTiet);
        } else {
            showToast('Không có dữ liệu báo cáo cho sản phẩm này', 'warning');
        }
    } catch (e) {
        console.error('Error viewing stock history:', e);
        showToast('Lỗi khi lấy báo cáo tồn kho', 'danger');
    }
}

// Hiển thị modal báo cáo xuất nhập tồn
function showStockHistoryModal(reportData, maChiTiet) {
    const modalContent = `
        <div class="modal-header border-secondary">
            <h5 class="modal-title text-light">
                <i class="fas fa-chart-line me-2"></i>Báo cáo Xuất - Nhập - Tồn
            </h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
            <div class="card bg-dark border border-secondary mb-4">
                <div class="card-body">
                    <h6 class="text-light mb-3">${reportData.Ten_San_Pham}</h6>
                    <p class="text-muted mb-2">${reportData.Ten_Huong} - ${reportData.Ten_Trong_Luong}</p>
                </div>
            </div>
            
            <div class="row text-center mb-4">
                <div class="col-md-4">
                    <div class="card bg-dark border border-success">
                        <div class="card-body">
                            <h6 class="text-success">Tổng nhập</h6>
                            <h3 class="text-light">${formatNumber(reportData.Tong_Nhap || 0)}</h3>
                        </div>
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="card bg-dark border border-danger">
                        <div class="card-body">
                            <h6 class="text-danger">Tổng xuất</h6>
                            <h3 class="text-light">${formatNumber(reportData.Tong_Xuat || 0)}</h3>
                        </div>
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="card bg-dark border border-info">
                        <div class="card-body">
                            <h6 class="text-info">Tồn hiện tại</h6>
                            <h3 class="text-light">${formatNumber(reportData.Ton_Hien_Tai || 0)}</h3>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="card bg-dark border border-secondary">
                <div class="card-body text-center">
                    <h6 class="text-warning">Giá trị tồn kho</h6>
                    <h2 class="text-light">${formatCurrency(reportData.Gia_Tri_Ton_Kho || 0)}</h2>
                    <small class="text-muted">${formatCurrency(reportData.Gia_Ban || 0)} x ${formatNumber(reportData.Ton_Hien_Tai || 0)}</small>
                </div>
            </div>
        </div>
        <div class="modal-footer border-secondary">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Đóng</button>
            <button type="button" class="btn btn-outline-info" onclick="viewImportExportDetails(${maChiTiet})">
                <i class="fas fa-list me-2"></i>Xem chi tiết phiếu
            </button>
        </div>
    `;

    showCustomModal('Báo cáo XNT', modalContent, 'lg');
}

// Xem chi tiết phiếu nhập/xuất
async function viewImportExportDetails(maChiTiet) {
    try {
        // Lấy danh sách phiếu nhập có chứa sản phẩm này
        const res = await fetch(`${API_BASE}/inventory/import-orders?maChiTiet=${maChiTiet}`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (data.success) {
            showImportExportDetailsModal(data.importOrders, maChiTiet);
        }
    } catch (e) {
        console.error('Error loading import/export details:', e);
        showToast('Lỗi khi tải chi tiết phiếu', 'danger');
    }
}

// Hiển thị modal chi tiết phiếu
function showImportExportDetailsModal(orders, maChiTiet) {
    const modalContent = `
        <div class="modal-header border-secondary">
            <h5 class="modal-title text-light">
                <i class="fas fa-list me-2"></i>Chi tiết phiếu nhập/xuất
            </h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
            <div class="table-responsive">
                <table class="table table-dark-custom table-sm">
                    <thead>
                        <tr>
                            <th>Loại</th>
                            <th>Mã phiếu</th>
                            <th>Ngày</th>
                            <th>Kho</th>
                            <th>Số lượng</th>
                            <th>Hành động</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${orders && orders.length > 0 ? orders.map(order => `
                            <tr>
                                <td>
                                    <span class="badge bg-success">NHẬP</span>
                                </td>
                                <td>#${order.Ma_PN}</td>
                                <td>${formatDate(order.Ngay_Nhap)}</td>
                                <td>${order.Ten_Kho}</td>
                                <td>
                                    <span class="badge bg-info">${order.Tong_So_Luong || 0}</span>
                                </td>
                                <td>
                                    <button class="btn btn-sm btn-outline-info" onclick="showImportOrderDetail(${order.Ma_PN})">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                </td>
                            </tr>
                        `).join('') : `
                            <tr>
                                <td colspan="6" class="text-center text-muted py-3">
                                    Không có dữ liệu phiếu
                                </td>
                            </tr>
                        `}
                    </tbody>
                </table>
            </div>
        </div>
        <div class="modal-footer border-secondary">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Đóng</button>
        </div>
    `;

    showCustomModal('Chi tiết phiếu', modalContent, 'lg');
}

// Hiển thị chi tiết phiếu nhập
async function showImportOrderDetail(maPN) {
    try {
        const res = await fetch(`${API_BASE}/inventory/import-order/${maPN}`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (data.success) {
            const order = data.order;
            const items = data.items;

            const modalContent = `
                <div class="modal-header border-secondary">
                    <h5 class="modal-title text-light">
                        <i class="fas fa-file-import me-2"></i>Phiếu nhập #${order.Ma_PN}
                    </h5>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                </div>
                <div class="modal-body">
                    <div class="row mb-4">
                        <div class="col-md-6">
                            <div class="card bg-dark border border-secondary">
                                <div class="card-body">
                                    <h6 class="text-secondary mb-3">Thông tin phiếu nhập</h6>
                                    <div class="row">
                                        <div class="col-6 mb-2">
                                            <small class="text-secondary">Kho nhập:</small>
                                            <p class="text-light mb-0">${order.Ten_Kho}</p>
                                        </div>
                                        <div class="col-6 mb-2">
                                            <small class="text-secondary">Ngày nhập:</small>
                                            <p class="text-light mb-0">${formatDateTime(order.Ngay_Nhap)}</p>
                                        </div>
                                        <div class="col-6 mb-2">
                                            <small class="text-secondary">Người nhập:</small>
                                            <p class="text-light mb-0">${order.Nguoi_Nhap}</p>
                                        </div>
                                        <div class="col-6 mb-2">
                                            <small class="text-secondary">Tổng giá trị:</small>
                                            <p class="text-success fw-bold mb-0">${formatCurrency(order.Tong_Gia_Tri_Nhap)}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="card bg-dark border border-secondary">
                                <div class="card-body">
                                    <h6 class="text-secondary mb-3">Thông tin đơn hàng</h6>
                                    ${order.Ma_PO ? `
                                        <p class="text-light mb-2">Mã PO: #${order.Ma_PO}</p>
                                        <p class="text-light mb-0">Nhà cung cấp: ${order.Ten_NCC || 'N/A'}</p>
                                    ` : '<p class="text-muted mb-0">Không có thông tin đơn hàng</p>'}
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <h6 class="text-secondary mb-3">Danh sách sản phẩm</h6>
                    <div class="table-responsive">
                        <table class="table table-dark-custom table-sm">
                            <thead>
                                <tr>
                                    <th>Sản phẩm</th>
                                    <th class="text-center">Số lượng</th>
                                    <th class="text-center">Giá nhập</th>
                                    <th class="text-center">Thành tiền</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${items.map(item => `
                                    <tr>
                                        <td>
                                            <small class="text-light">${item.Ten_San_Pham}</small><br>
                                            <small class="text-muted">${item.Ten_Huong} - ${item.Ten_Trong_Luong}</small>
                                        </td>
                                        <td class="text-center">${item.So_Luong_Nhap}</td>
                                        <td class="text-center">${formatCurrency(item.Gia_Nhap)}</td>
                                        <td class="text-center text-success">${formatCurrency(item.Thanh_Tien)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
                <div class="modal-footer border-secondary">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Đóng</button>
                    <button type="button" class="btn btn-outline-info" onclick="completeImportOrder(${order.Ma_PN})">
                        <i class="fas fa-check me-2"></i>Hoàn thành phiếu nhập
                    </button>
                </div>
            `;

            showCustomModal('Chi tiết phiếu nhập', modalContent, 'lg');
        }
    } catch (e) {
        console.error('Error loading import order detail:', e);
        showToast('Lỗi khi tải chi tiết phiếu nhập', 'danger');
    }
}

// Hoàn thành phiếu nhập (cập nhật tồn kho)
async function completeImportOrder(maPN) {
    if (!confirm('Bạn có chắc chắn muốn hoàn thành phiếu nhập này và cập nhật tồn kho?')) {
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/inventory/import-order/complete`, {
            method: 'POST',
            headers: {
                ...getAuthHeaders(),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ maPN })
        });

        const data = await res.json();

        if (data.success) {
            showToast('Đã hoàn thành phiếu nhập và cập nhật tồn kho', 'success');

            // Đóng modal
            const modal = bootstrap.Modal.getInstance(document.querySelector('.modal.show'));
            if (modal) modal.hide();

            // Refresh stock report
            const container = document.querySelector('#stockReportContainer');
            if (container) {
                await fetchAndRenderStockReport(container);
            }
        } else {
            showToast(data.message || 'Lỗi khi hoàn thành phiếu nhập', 'danger');
        }
    } catch (e) {
        console.error('Error completing import order:', e);
        showToast('Lỗi khi hoàn thành phiếu nhập', 'danger');
    }
}

// =================== MODAL TẠO PHIẾU NHẬP ===================

async function showCreateImportOrderModal() {
    const modalContent = `
        <div class="modal-header border-secondary">
            <h5 class="modal-title text-light">
                <i class="fas fa-plus me-2"></i>Tạo phiếu nhập mới
            </h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
            <form id="createImportOrderForm">
                <div class="row mb-3">
                    <div class="col-md-6">
                        <label class="form-label text-light">Chọn kho nhập *</label>
                        <select class="form-select bg-dark text-white border-secondary" id="importKho" required>
                            <option value="">-- Chọn kho --</option>
                        </select>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label text-light">Mã PO (nếu có)</label>
                        <input type="number" class="form-control bg-dark text-white border-secondary" 
                               id="importPO" placeholder="Nhập mã PO...">
                    </div>
                </div>
                
                <div class="mb-3">
                    <label class="form-label text-light">Ghi chú</label>
                    <textarea class="form-control bg-dark text-white border-secondary" 
                              id="importNote" rows="2" placeholder="Ghi chú về phiếu nhập..."></textarea>
                </div>
                
                <hr class="border-secondary my-4">
                
                <div class="d-flex justify-content-between align-items-center mb-3">
                    <h6 class="text-light mb-0">Danh sách sản phẩm nhập</h6>
                    <button type="button" class="btn btn-sm btn-outline-info" onclick="addImportProductRow()">
                        <i class="fas fa-plus me-1"></i>Thêm sản phẩm
                    </button>
                </div>
                
                <div class="table-responsive">
                    <table class="table table-dark-custom table-sm" id="importProductsTable">
                        <thead>
                            <tr>
                                <th width="40%">Sản phẩm</th>
                                <th width="20%">Số lượng</th>
                                <th width="20%">Giá nhập</th>
                                <th width="15%">Thành tiền</th>
                                <th width="5%"></th>
                            </tr>
                        </thead>
                        <tbody id="importProductsBody">
                            <!-- Rows will be added here -->
                        </tbody>
                        <tfoot>
                            <tr>
                                <td colspan="3" class="text-end text-light">Tổng cộng:</td>
                                <td class="text-success fw-bold" id="importTotalAmount">0 đ</td>
                                <td></td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </form>
        </div>
        <div class="modal-footer border-secondary">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Hủy</button>
            <button type="button" class="btn btn-success" onclick="submitImportOrder()">
                <i class="fas fa-save me-2"></i>Tạo phiếu nhập
            </button>
        </div>
    `;

    showCustomModal('Tạo phiếu nhập', modalContent, 'xl');

    // Load warehouses and products
    await loadWarehousesForImport();
    await loadProductsForImport();
    addImportProductRow();
}

async function loadWarehousesForImport() {
    try {
        const res = await fetch(`${API_BASE}/inventory/warehouses`, {
            headers: getAuthHeaders()
        });

        if (res.ok) {
            const data = await res.json();
            if (data.success) {
                const select = document.getElementById('importKho');
                select.innerHTML = '<option value="">-- Chọn kho --</option>' +
                    data.warehouses.map(w => `<option value="${w.Ma_Kho}">${w.Ten_Kho}</option>`).join('');
            }
        }
    } catch (e) {
        console.error('Error loading warehouses:', e);
    }
}

async function loadProductsForImport() {
    // This function would load products for selection
    // For now, we'll use a simplified approach
    window.importProducts = [];

    try {
        const res = await fetch(`${API_BASE}/inventory/products-for-po`, {
            headers: getAuthHeaders()
        });

        if (res.ok) {
            const data = await res.json();
            if (data.success) {
                window.importProducts = data.products || [];
            }
        }
    } catch (e) {
        console.error('Error loading products:', e);
    }
}

function addImportProductRow() {
    const tbody = document.getElementById('importProductsBody');
    if (!tbody) return;

    const rowId = Date.now();
    const row = document.createElement('tr');
    row.id = `importRow_${rowId}`;

    // Create product options HTML
    const productOptions = window.importProducts.map(p =>
        `<option value="${p.Ma_Chi_Tiet}" data-price="${p.Gia_Ban_Hien_Tai || 0}">
            ${p.Ten_San_Pham} - ${p.Ten_Huong} - ${p.Ten_Trong_Luong}
        </option>`
    ).join('');

    row.innerHTML = `
        <td>
            <select class="form-select form-select-sm bg-dark text-white border-secondary import-product" 
                    onchange="calculateImportRowTotal(${rowId})" required>
                <option value="">-- Chọn sản phẩm --</option>
                ${productOptions}
            </select>
        </td>
        <td>
            <input type="number" class="form-control form-control-sm bg-dark text-white border-secondary import-quantity" 
                   min="1" value="1" onchange="calculateImportRowTotal(${rowId})" required>
        </td>
        <td>
            <input type="number" class="form-control form-control-sm bg-dark text-white border-secondary import-price" 
                   min="0" step="1000" value="0" onchange="calculateImportRowTotal(${rowId})" required>
        </td>
        <td class="text-success import-total">0 đ</td>
        <td>
            <button type="button" class="btn btn-sm btn-outline-danger" onclick="removeImportProductRow(${rowId})">
                <i class="fas fa-times"></i>
            </button>
        </td>
    `;

    tbody.appendChild(row);
    calculateImportRowTotal(rowId);
}

function calculateImportRowTotal(rowId) {
    const row = document.getElementById(`importRow_${rowId}`);
    if (!row) return;

    const quantity = parseInt(row.querySelector('.import-quantity').value) || 0;
    const price = parseFloat(row.querySelector('.import-price').value) || 0;
    const total = quantity * price;

    row.querySelector('.import-total').textContent = formatCurrency(total);
    calculateImportTotal();
}

function removeImportProductRow(rowId) {
    const row = document.getElementById(`importRow_${rowId}`);
    if (row) {
        row.remove();
        calculateImportTotal();
    }
}

function calculateImportTotal() {
    let total = 0;
    document.querySelectorAll('.import-total').forEach(cell => {
        const text = cell.textContent.replace(/[^0-9.-]+/g, "");
        total += parseFloat(text) || 0;
    });

    document.getElementById('importTotalAmount').textContent = formatCurrency(total);
}

async function submitImportOrder() {
    const maKho = document.getElementById('importKho').value;
    const maPO = document.getElementById('importPO').value;
    const ghiChu = document.getElementById('importNote').value;

    if (!maKho) {
        showToast('Vui lòng chọn kho nhập', 'warning');
        return;
    }

    // Collect products
    const items = [];
    const rows = document.querySelectorAll('tr[id^="importRow_"]');

    if (rows.length === 0) {
        showToast('Vui lòng thêm ít nhất một sản phẩm', 'warning');
        return;
    }

    let hasError = false;
    rows.forEach(row => {
        const maChiTiet = row.querySelector('.import-product').value;
        const soLuong = row.querySelector('.import-quantity').value;
        const donGia = row.querySelector('.import-price').value;

        if (!maChiTiet || !soLuong || !donGia) {
            hasError = true;
            return;
        }

        items.push({
            Ma_Chi_Tiet: parseInt(maChiTiet),
            So_Luong: parseInt(soLuong),
            Don_Gia: parseFloat(donGia)
        });
    });

    if (hasError) {
        showToast('Vui lòng điền đầy đủ thông tin cho tất cả sản phẩm', 'warning');
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/inventory/import-order/create`, {
            method: 'POST',
            headers: {
                ...getAuthHeaders(),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                maKho: parseInt(maKho),
                maPO: maPO ? parseInt(maPO) : null,
                ghiChu,
                items
            })
        });

        const data = await res.json();

        if (data.success) {
            showToast(`Tạo phiếu nhập #${data.maPN} thành công`, 'success');

            // Đóng modal
            const modal = bootstrap.Modal.getInstance(document.querySelector('.modal.show'));
            if (modal) modal.hide();

            // Refresh stock report
            const container = document.querySelector('#stockReportContainer');
            if (container) {
                await fetchAndRenderStockReport(container);
            }
        } else {
            showToast(data.message || 'Lỗi khi tạo phiếu nhập', 'danger');
        }
    } catch (e) {
        console.error('Error creating import order:', e);
        showToast('Lỗi khi tạo phiếu nhập', 'danger');
    }
}

// =================== UTILITY FUNCTIONS ===================

// Định dạng số
function formatNumber(num) {
    return new Intl.NumberFormat('vi-VN').format(num);
}

// Định dạng tiền tệ
function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0
    }).format(amount);
}

// Định dạng ngày
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('vi-VN');
}

// Định dạng ngày giờ
function formatDateTime(dateString) {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('vi-VN');
}

// Hiển thị modal tùy chỉnh
function showCustomModal(title, content, size = '') {
    const modalId = 'customModal_' + Date.now();
    const modalHTML = `
        <div class="modal fade" id="${modalId}" tabindex="-1">
            <div class="modal-dialog ${size ? 'modal-' + size : ''}">
                <div class="modal-content bg-dark-custom border border-secondary">
                    ${content}
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
    const modalElement = document.getElementById(modalId);
    const modal = new bootstrap.Modal(modalElement);

    modalElement.addEventListener('hidden.bs.modal', function () {
        modalElement.remove();
    });

    modal.show();
}