// ==================== UTILITY FUNCTIONS ====================
function escapeHtml(text) {
    if (text === null || text === undefined) return '';

    return text.toString()
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function formatCurrency(amount) {
    if (amount === null || amount === undefined) return '0 ₫';
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0
    }).format(amount);
}

function renderStatusBadge(text, type) {
    const colors = {
        'success': 'bg-success',
        'danger': 'bg-danger',
        'warning': 'bg-warning',
        'info': 'bg-info'
    };
    return `<span class="badge ${colors[type] || 'bg-secondary'}">${text}</span>`;
}

// ==================== MAIN PRODUCT MANAGEMENT ====================
async function fetchAndRenderProductManagement(container) {
    container.innerHTML = `
        <ul class="nav nav-tabs mb-4" id="productTabs" role="tablist">
            <li class="nav-item" role="presentation">
                <button class="nav-link active" id="base-tab" data-bs-toggle="tab" data-bs-target="#base-pane" type="button" role="tab" aria-controls="base-pane" aria-selected="true">1. Sản Phẩm Cơ Bản</button>
            </li>
            <li class="nav-item" role="presentation">
                <button class="nav-link" id="variants-tab" data-bs-toggle="tab" data-bs-target="#variants-pane" type="button" role="tab" aria-controls="variants-pane" aria-selected="false" onclick="fetchAndRenderProductVariants(document.getElementById('variants-pane'))">2. Biến Thể & Giá</button>
            </li>
            <li class="nav-item" role="presentation">
                <button class="nav-link" id="reviews-tab" data-bs-toggle="tab" data-bs-target="#reviews-pane" type="button" role="tab" aria-controls="reviews-pane" aria-selected="false" onclick="fetchAndRenderReviews(document.getElementById('reviews-pane'))">3. Đánh Giá</button>
            </li>
        </ul>
        <div class="tab-content" id="productTabsContent">
            <div class="tab-pane fade show active" id="base-pane" role="tabpanel" aria-labelledby="base-tab">
                <div class="text-center py-5"><div class="spinner-border text-neon"></div><p class="text-secondary mt-2">Đang tải danh sách Sản phẩm...</p></div>
            </div>
            <div class="tab-pane fade" id="variants-pane" role="tabpanel" aria-labelledby="variants-tab"></div>
            <div class="tab-pane fade" id="reviews-pane" role="tabpanel" aria-labelledby="reviews-tab"></div>
        </div>
    `;

    // Tải nội dung Tab 1 mặc định
    try {
        await fetchAndRenderBaseProducts(document.getElementById('base-pane'));
    } catch (e) {
        document.getElementById('base-pane').innerHTML = `<div class="alert alert-danger">Lỗi tải Sản phẩm Cơ bản: ${e.message}</div>`;
    }
}

// ==================== TAB 1: BASE PRODUCTS ====================
async function fetchAndRenderBaseProducts(container) {
    container.innerHTML = `<div class="text-center py-5"><div class="spinner-border text-neon"></div><p class="text-secondary mt-2">Đang tải danh sách Sản phẩm...</p></div>`;

    try {
        const res = await fetch(`${API_BASE}/products/base?maNguoiDung=${user.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) throw new Error(`API lỗi: ${res.status}`);

        const data = await res.json();
        const products = data.baseProducts || [];

        let html = `
            <div class="d-flex justify-content-end mb-3">
                <button class="btn btn-success fw-bold text-black" onclick="showAddProductModal()">
                    <i class="fa-solid fa-plus me-2"></i>Thêm Sản Phẩm Mới
                </button>
            </div>
            <div class="card bg-dark-custom border border-secondary overflow-hidden">
                <table class="table table-dark-custom table-hover align-middle mb-0">
                    <thead><tr>
                        <th>Mã SP</th>
                        <th>Hình Ảnh</th>
                        <th>Tên Sản Phẩm</th>
                        <th>Mô Tả</th>
                        <th class="text-end">Hành Động</th>
                    </tr></thead>
                    <tbody>`;

        if (products.length > 0) {
            html += products.map(p => `
                <tr>
                    <td class="text-neon fw-bold">#${p.Ma_San_Pham}</td>
                    <td>
                        <img src="${p.Hinh_Anh ? `/src/${escapeHtml(p.Hinh_Anh)}` : 'https://placehold.co/50'}" 
                             style="width: 50px; height: 50px; object-fit: contain;"
                             onerror="this.src='https://placehold.co/50'">
                    </td>
                    <td>${escapeHtml(p.Ten_San_Pham)}</td>
                    <td class="text-secondary" style="max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                        ${escapeHtml(p.Mo_Ta || '')}
                    </td>
                    <td class="text-end">
                        <button class="btn btn-sm btn-outline-info me-1" onclick="manageProductVariants(${p.Ma_San_Pham})">
                            <i class="fa-solid fa-tags"></i> Biến Thể
                        </button>
                        <button class="btn btn-sm btn-outline-warning me-1" onclick="editBaseProduct(${p.Ma_San_Pham})">
                            <i class="fa-solid fa-pencil"></i> Sửa
                        </button>
                        <button class="btn btn-sm btn-outline-danger" onclick="confirmDeleteBaseProduct(${p.Ma_San_Pham}, '${escapeHtml(p.Ten_San_Pham)}')">
                            <i class="fa-solid fa-trash"></i> Xóa
                        </button>
                    </td>
                </tr>`).join('');
        } else {
            html += `<tr><td colspan="5" class="text-center text-secondary py-4">Chưa có sản phẩm cơ bản nào.</td></tr>`;
        }

        html += `</tbody></table></div>`;
        container.innerHTML = html;

    } catch (e) {
        container.innerHTML = `<div class="alert alert-danger">Lỗi tải dữ liệu sản phẩm: ${e.message}</div>`;
        showToast(`Lỗi tải sản phẩm cơ bản: ${e.message}`, 'danger');
    }
}

async function editBaseProduct(maSanPham) {
    try {
        const [productRes, categoriesRes] = await Promise.all([
            fetch(`${API_BASE}/products/base/${maSanPham}?maNguoiDung=${user.id}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            }),
            fetch(`${API_BASE}/categories?maNguoiDung=${user.id}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            })
        ]);

        if (!productRes.ok) throw new Error(`Không thể tải thông tin sản phẩm: ${productRes.status}`);
        if (!categoriesRes.ok) throw new Error(`Không thể tải danh mục: ${categoriesRes.status}`);

        const productData = await productRes.json();
        const categoriesData = await categoriesRes.json();

        const product = productData.product || productData;
        const categories = categoriesData.categories || categoriesData || [];

        if (!product) throw new Error('Không tìm thấy sản phẩm');

        const modalHTML = `
            <div class="modal fade" id="editProductModal" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content bg-dark-custom border border-secondary">
                        <div class="modal-header">
                            <h5 class="modal-title text-neon">Sửa Sản Phẩm #${product.Ma_San_Pham}</h5>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <form id="editProductForm">
                                <div class="row">
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Tên sản phẩm <span class="text-danger">*</span></label>
                                        <input type="text" class="form-control bg-dark text-light border-secondary" 
                                               id="editProductName" value="${escapeHtml(product.Ten_San_Pham || '')}" required>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Danh mục <span class="text-danger">*</span></label>
                                        <select class="form-select bg-dark text-light border-secondary" id="editProductCategory" required>
                                            <option value="">-- Chọn danh mục --</option>
                                            ${categories.map(cat => `
                                                <option value="${cat.Ma_Danh_Muc}" ${cat.Ma_Danh_Muc == product.Ma_Danh_Muc ? 'selected' : ''}>
                                                    ${escapeHtml(cat.Ten_Danh_Muc || '')}
                                                </option>
                                            `).join('')}
                                        </select>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Thương hiệu</label>
                                        <input type="text" class="form-control bg-dark text-light border-secondary" 
                                               id="editProductBrand" value="${escapeHtml(product.Thuong_Hieu || '')}">
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Giá gốc (VND) <span class="text-danger">*</span></label>
                                        <input type="number" class="form-control bg-dark text-light border-secondary" 
                                               id="editProductPrice" value="${product.Gia_Goc || 0}" min="0" step="1000" required>
                                    </div>
                                    <div class="col-12 mb-3">
                                        <label class="form-label">Mô tả</label>
                                        <textarea class="form-control bg-dark text-light border-secondary" 
                                                  id="editProductDescription" rows="3">${escapeHtml(product.Mo_Ta || '')}</textarea>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">URL hình ảnh</label>
                                        <div class="input-group">
                                            <input type="text" class="form-control bg-dark text-light border-secondary" 
                                                   id="editProductImage" value="${escapeHtml(product.Hinh_Anh || '')}" 
                                                   placeholder="VD: img/product.jpg">
                                            <button type="button" class="btn btn-outline-secondary" onclick="previewEditImage()">
                                                <i class="fa-solid fa-eye"></i>
                                            </button>
                                        </div>
                                        <div id="editImagePreview" class="mt-2 ${product.Hinh_Anh ? '' : 'd-none'}">
                                            <img src="${product.Hinh_Anh ? `/src/${escapeHtml(product.Hinh_Anh)}` : ''}" 
                                                 class="img-thumbnail" style="max-height: 100px;"
                                                 onerror="this.src='https://placehold.co/100x100?text=No+Image'">
                                        </div>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Trạng thái</label>
                                        <div class="form-check mt-2">
                                            <input class="form-check-input" type="checkbox" id="editProductStatus" ${product.Trang_Thai ? 'checked' : ''}>
                                            <label class="form-check-label">Đang hiển thị</label>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Hủy</button>
                            <button type="button" class="btn btn-danger" onclick="deleteBaseProduct(${product.Ma_San_Pham})">
                                <i class="fa-solid fa-trash"></i> Xóa
                            </button>
                            <button type="button" class="btn btn-warning" onclick="saveProductEdit(${product.Ma_San_Pham})">
                                <i class="fa-solid fa-save"></i> Lưu Thay Đổi
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const modal = new bootstrap.Modal(document.getElementById('editProductModal'));
        modal.show();

        document.getElementById('editProductImage').addEventListener('input', function () {
            const preview = document.getElementById('editImagePreview');
            const img = preview.querySelector('img');
            if (this.value.trim()) {
                const imgUrl = this.value.trim();
                img.src = imgUrl.startsWith('http') ? imgUrl : `/src/${imgUrl}`;
                preview.classList.remove('d-none');
            } else {
                preview.classList.add('d-none');
            }
        });

        document.getElementById('editProductModal').addEventListener('hidden.bs.modal', function () {
            this.remove();
        });

    } catch (e) {
        console.error('Error loading product details:', e);
        showToast(`Lỗi tải thông tin sản phẩm: ${e.message}`, 'danger');
    }
}

function previewEditImage() {
    const input = document.getElementById('editProductImage');
    const preview = document.getElementById('editImagePreview');
    const img = preview.querySelector('img');

    if (input.value.trim()) {
        const imgUrl = input.value.trim();
        img.src = imgUrl.startsWith('http') ? imgUrl : `/src/${imgUrl}`;
        preview.classList.remove('d-none');
    } else {
        showToast('Vui lòng nhập URL hình ảnh', 'warning');
    }
}

async function saveProductEdit(maSanPham) {
    const productName = document.getElementById('editProductName').value.trim();
    const maDanhMuc = document.getElementById('editProductCategory').value;
    const thuongHieu = document.getElementById('editProductBrand').value.trim();
    const giaGoc = document.getElementById('editProductPrice').value;
    const moTa = document.getElementById('editProductDescription').value.trim();
    const hinhAnh = document.getElementById('editProductImage').value.trim();
    const trangThai = document.getElementById('editProductStatus').checked ? 1 : 0;

    if (!productName || !maDanhMuc || !giaGoc) {
        showToast('Vui lòng điền đầy đủ thông tin bắt buộc (tên, danh mục, giá)', 'warning');
        return;
    }

    if (giaGoc < 0) {
        showToast('Giá sản phẩm không được âm', 'warning');
        return;
    }

    const productData = {
        maNguoiDung: user.id,
        maSanPham: maSanPham,
        tenSanPham: productName,
        maDanhMuc: parseInt(maDanhMuc),
        thuongHieu: thuongHieu || null,
        giaGoc: parseFloat(giaGoc),
        moTa: moTa || null,
        hinhAnh: hinhAnh || null,
        trangThai: trangThai
    };

    try {
        const saveBtn = document.querySelector('#editProductModal .btn-warning');
        const originalText = saveBtn.innerHTML;
        saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...';
        saveBtn.disabled = true;

        const res = await fetch(`${API_BASE}/products/base/update`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(productData)
        });

        const data = await res.json();

        if (data.success) {
            showToast(data.message || 'Cập nhật sản phẩm thành công!', 'success');

            const modal = bootstrap.Modal.getInstance(document.getElementById('editProductModal'));
            modal.hide();

            setTimeout(() => {
                fetchAndRenderBaseProducts(document.getElementById('base-pane'));
            }, 500);

        } else {
            showToast(data.message || 'Cập nhật thất bại', 'danger');
            saveBtn.innerHTML = originalText;
            saveBtn.disabled = false;
        }

    } catch (e) {
        console.error('Error updating product:', e);
        showToast(`Lỗi cập nhật sản phẩm: ${e.message}`, 'danger');

        const saveBtn = document.querySelector('#editProductModal .btn-warning');
        saveBtn.innerHTML = '<i class="fa-solid fa-save"></i> Lưu Thay Đổi';
        saveBtn.disabled = false;
    }
}

async function confirmDeleteBaseProduct(maSanPham, tenSanPham) {
    if (!confirm(`Xóa sản phẩm: "${tenSanPham}" (#${maSanPham})?\n\nHành động này sẽ xóa cả biến thể và đánh giá liên quan!\nKHÔNG THỂ hoàn tác!`)) {
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/products/base/delete`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                maNguoiDung: user.id,
                maSanPham: maSanPham
            })
        });

        const data = await res.json();

        if (data.success) {
            showToast(data.message || 'Đã xóa sản phẩm thành công!', 'success');
            fetchAndRenderBaseProducts(document.getElementById('base-pane'));
        } else {
            showToast(data.message || 'Xóa thất bại', 'danger');
        }

    } catch (e) {
        console.error('Error deleting product:', e);
        showToast(`Lỗi xóa sản phẩm: ${e.message}`, 'danger');
    }
}

async function deleteBaseProduct(maSanPham) {
    if (!confirm(`Bạn có CHẮC CHẮN muốn xóa sản phẩm #${maSanPham}?\n\nHành động này sẽ:\n• Xóa sản phẩm cơ bản\n• Xóa TẤT CẢ biến thể liên quan\n• Xóa đánh giá liên quan\n\nHành động này KHÔNG THỂ hoàn tác!`)) {
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/products/base/delete`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                maNguoiDung: user.id,
                maSanPham: maSanPham
            })
        });

        const data = await res.json();

        if (data.success) {
            showToast(data.message || 'Đã xóa sản phẩm thành công!', 'success');

            const modal = bootstrap.Modal.getInstance(document.getElementById('editProductModal'));
            modal.hide();

            setTimeout(() => {
                fetchAndRenderBaseProducts(document.getElementById('base-pane'));
            }, 500);

        } else {
            showToast(data.message || 'Xóa thất bại', 'danger');
        }

    } catch (e) {
        console.error('Error deleting product:', e);
        showToast(`Lỗi xóa sản phẩm: ${e.message}`, 'danger');
    }
}

async function showAddProductModal() {
    try {
        const res = await fetch(`${API_BASE}/categories`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await res.json();
        const categories = data.categories || [];

        const modalHTML = `
            <div class="modal fade" id="addProductModal" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content bg-dark-custom border border-secondary">
                        <div class="modal-header">
                            <h5 class="modal-title text-neon">Thêm Sản Phẩm Mới</h5>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <form id="addProductForm">
                                <div class="row">
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Tên sản phẩm</label>
                                        <input type="text" class="form-control bg-dark text-light border-secondary" 
                                               id="productName" required>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Danh mục</label>
                                        <select class="form-select bg-dark text-light border-secondary" id="productCategory" required>
                                            <option value="">-- Chọn danh mục --</option>
                                            ${categories.map(cat => `
                                                <option value="${cat.Ma_Danh_Muc}">${escapeHtml(cat.Ten_Danh_Muc)}</option>
                                            `).join('')}
                                        </select>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Thương hiệu</label>
                                        <input type="text" class="form-control bg-dark text-light border-secondary" 
                                               id="productBrand">
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Giá gốc (VND)</label>
                                        <input type="number" class="form-control bg-dark text-light border-secondary" 
                                               id="productPrice" min="0" step="1000" required>
                                    </div>
                                    <div class="col-12 mb-3">
                                        <label class="form-label">Mô tả</label>
                                        <textarea class="form-control bg-dark text-light border-secondary" 
                                                  id="productDescription" rows="3"></textarea>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">URL hình ảnh</label>
                                        <input type="text" class="form-control bg-dark text-light border-secondary" 
                                               id="productImage" placeholder="VD: img/product.jpg">
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Trạng thái</label>
                                        <div class="form-check mt-2">
                                            <input class="form-check-input" type="checkbox" id="productStatus" checked>
                                            <label class="form-check-label">Hiển thị</label>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Hủy</button>
                            <button type="button" class="btn btn-success" onclick="saveNewProduct()">Thêm Sản Phẩm</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const modal = new bootstrap.Modal(document.getElementById('addProductModal'));
        modal.show();

        document.getElementById('addProductModal').addEventListener('hidden.bs.modal', function () {
            this.remove();
        });

    } catch (e) {
        console.error('Error loading categories:', e);
        showToast('Không thể tải danh mục', 'danger');
    }
}

async function saveNewProduct() {
    const productData = {
        maNguoiDung: user.id,
        tenSanPham: document.getElementById('productName').value,
        maDanhMuc: document.getElementById('productCategory').value,
        thuongHieu: document.getElementById('productBrand').value,
        giaGoc: parseFloat(document.getElementById('productPrice').value) || 0,
        moTa: document.getElementById('productDescription').value,
        hinhAnh: document.getElementById('productImage').value || 'img/default.jpg',
        trangThai: document.getElementById('productStatus').checked ? 1 : 0
    };

    if (!productData.tenSanPham || !productData.maDanhMuc || !productData.giaGoc) {
        showToast('Vui lòng điền đầy đủ thông tin bắt buộc', 'warning');
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/products/base/add`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(productData)
        });

        const data = await res.json();

        if (data.success) {
            showToast(data.message, 'success');
            bootstrap.Modal.getInstance(document.getElementById('addProductModal')).hide();
            fetchAndRenderBaseProducts(document.getElementById('base-pane'));
        } else {
            showToast(data.message || 'Thêm thất bại', 'danger');
        }
    } catch (e) {
        console.error('Error adding product:', e);
        showToast('Lỗi kết nối server', 'danger');
    }
}

// ==================== TAB 2: PRODUCT VARIANTS ====================
async function fetchAndRenderProductVariants(container, maSanPham = null) {
    container.innerHTML = `<div class="text-center py-5"><div class="spinner-border text-neon"></div><p class="text-secondary mt-2">Đang tải danh sách biến thể...</p></div>`;

    const url = `${API_BASE}/products/variants?maNguoiDung=${user.id}` +
        (maSanPham ? `&maSanPham=${maSanPham}` : '');

    try {
        const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });

        if (!res.ok) throw new Error(`API lỗi: ${res.status}`);

        const data = await res.json();
        const variants = data.variants || [];

        let html = `
            <div class="d-flex justify-content-end mb-3">
                <button class="btn btn-warning fw-bold text-black" onclick="showAddVariantModal()">
                    <i class="fa-solid fa-plus me-2"></i>Thêm Biến Thể Mới
                </button>
            </div>
            <div class="card bg-dark-custom border border-secondary overflow-hidden">
                <table class="table table-dark-custom table-hover align-middle mb-0">
                    <thead><tr>
                        <th>Mã CT</th>
                        <th>Sản Phẩm</th>
                        <th>Biến Thể (Hương/TL)</th>
                        <th>Giá Bán</th>
                        <th>Tồn Kho Tổng</th>
                        <th>Trạng Thái</th>
                        <th class="text-end">Hành Động</th>
                    </tr></thead>
                    <tbody>`;

        if (variants.length > 0) {
            html += variants.map(v => `
                <tr>
                    <td class="text-neon fw-bold">#${v.Ma_Chi_Tiet}</td>
                    <td>${escapeHtml(v.Ten_San_Pham)}</td>
                    <td>${escapeHtml(v.Ten_Huong)} / ${escapeHtml(v.Ten_Trong_Luong)}</td>
                    <td class="fw-bold text-success">${formatCurrency(v.Gia_Ban)}</td>
                    <td><span class="badge bg-info text-dark">${v.So_Luong_Ton_Tong}</span></td>
                    <td>${v.Trang_Thai ? renderStatusBadge('Đang bán', 'success') : renderStatusBadge('Ngừng bán', 'danger')}</td>
                    <td class="text-end">
                        <button class="btn btn-sm btn-outline-warning" onclick="editVariant(${v.Ma_Chi_Tiet})">
                            <i class="fa-solid fa-pencil"></i> Sửa
                        </button>
                    </td>
                </tr>`).join('');
        } else {
            html += `<tr><td colspan="7" class="text-center text-secondary py-4">Không tìm thấy biến thể nào.</td></tr>`;
        }

        html += `</tbody></table></div>`;
        container.innerHTML = html;

    } catch (e) {
        container.innerHTML = `<div class="alert alert-danger">Lỗi tải dữ liệu biến thể: ${e.message}</div>`;
        showToast(`Lỗi tải biến thể: ${e.message}`, 'danger');
    }
}

function manageProductVariants(maSanPham) {
    const variantsTabButton = document.getElementById('variants-tab');
    if (variantsTabButton) {
        variantsTabButton.click();
        fetchAndRenderProductVariants(document.getElementById('variants-pane'), maSanPham);
        showToast(`Đang tải biến thể của SP #${maSanPham}...`, 'info');
    }
}

async function showAddVariantModal() {
    try {
        const res = await fetch(`${API_BASE}/products/base`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await res.json();
        const products = data.baseProducts || [];

        const modalHTML = `
            <div class="modal fade" id="addVariantModal" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content bg-dark-custom border border-secondary">
                        <div class="modal-header">
                            <h5 class="modal-title text-neon">Thêm Biến Thể Mới</h5>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <form id="addVariantForm">
                                <div class="row">
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Chọn Sản Phẩm</label>
                                        <select class="form-select bg-dark text-light border-secondary" id="selectSanPham" required>
                                            <option value="">-- Chọn sản phẩm --</option>
                                            ${products.map(p => `
                                                <option value="${p.Ma_San_Pham}">${escapeHtml(p.Ten_San_Pham)}</option>
                                            `).join('')}
                                        </select>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Hương vị</label>
                                        <input type="text" class="form-control bg-dark text-light border-secondary" 
                                               id="inputTenHuong" placeholder="VD: Chocolate, Vanilla..." required>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Trọng lượng/Kích thước</label>
                                        <input type="text" class="form-control bg-dark text-light border-secondary" 
                                               id="inputTrongLuong" placeholder="VD: 5lbs, 2.27kg, Size L..." required>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Giá bán (VND)</label>
                                        <input type="number" class="form-control bg-dark text-light border-secondary" 
                                               id="inputGiaBan" min="0" step="1000" required>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Số lượng tồn</label>
                                        <input type="number" class="form-control bg-dark text-light border-secondary" 
                                               id="inputSoLuongTon" min="0" value="0">
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Trạng thái</label>
                                        <div class="form-check mt-2">
                                            <input class="form-check-input" type="checkbox" id="checkTrangThai" checked>
                                            <label class="form-check-label">Đang bán</label>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Hủy</button>
                            <button type="button" class="btn btn-success" onclick="saveNewVariant()">Lưu Biến Thể</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const modal = new bootstrap.Modal(document.getElementById('addVariantModal'));
        modal.show();

        document.getElementById('addVariantModal').addEventListener('hidden.bs.modal', function () {
            this.remove();
        });

    } catch (e) {
        console.error('Error loading products:', e);
        showToast('Không thể tải danh sách sản phẩm', 'danger');
    }
}

async function saveNewVariant() {
    const maSanPham = document.getElementById('selectSanPham').value;
    const tenHuong = document.getElementById('inputTenHuong').value;
    const trongLuong = document.getElementById('inputTrongLuong').value;
    const giaBan = document.getElementById('inputGiaBan').value;
    const soLuongTon = document.getElementById('inputSoLuongTon').value;
    const trangThai = document.getElementById('checkTrangThai').checked;

    if (!maSanPham || !tenHuong || !trongLuong || !giaBan) {
        showToast('Vui lòng điền đầy đủ thông tin', 'warning');
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/products/variants/add`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                maNguoiDung: user.id,
                maSanPham: parseInt(maSanPham),
                tenHuong: tenHuong,
                tenTrongLuong: trongLuong,
                giaBan: parseFloat(giaBan),
                soLuongTon: parseInt(soLuongTon) || 0,
                trangThai: trangThai
            })
        });

        const data = await res.json();

        if (data.success) {
            showToast(data.message, 'success');
            bootstrap.Modal.getInstance(document.getElementById('addVariantModal')).hide();
            fetchAndRenderProductVariants(document.getElementById('variants-pane'));
        } else {
            showToast(data.message || 'Thêm thất bại', 'danger');
        }
    } catch (e) {
        console.error('Error saving variant:', e);
        showToast('Lỗi kết nối server', 'danger');
    }
}

async function editVariant(maChiTiet) {
    try {
        const res = await fetch(`${API_BASE}/products/variant-details/${maChiTiet}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await res.json();

        if (!data.success) {
            showToast(data.message || 'Không tìm thấy biến thể', 'danger');
            return;
        }

        const variant = data.variant;

        const modalHTML = `
            <div class="modal fade" id="editVariantModal" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content bg-dark-custom border border-secondary">
                        <div class="modal-header">
                            <h5 class="modal-title text-neon">Sửa Biến Thể #${variant.Ma_Chi_Tiet}</h5>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <form id="editVariantForm">
                                <div class="mb-3">
                                    <label class="form-label">Sản phẩm</label>
                                    <input type="text" class="form-control bg-dark text-light border-secondary" 
                                           value="${escapeHtml(variant.Ten_San_Pham)}" readonly>
                                </div>
                                <div class="row">
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Hương vị</label>
                                        <input type="text" class="form-control bg-dark text-light border-secondary" 
                                               id="editTenHuong" value="${escapeHtml(variant.Ten_Huong)}" required>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Trọng lượng/Kích thước</label>
                                        <input type="text" class="form-control bg-dark text-light border-secondary" 
                                               id="editTrongLuong" value="${escapeHtml(variant.Ten_Trong_Luong)}" required>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Giá bán (VND)</label>
                                        <input type="number" class="form-control bg-dark text-light border-secondary" 
                                               id="editGiaBan" value="${variant.Gia_Ban}" min="0" step="1000" required>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label">Tồn kho hiện tại</label>
                                        <input type="number" class="form-control bg-dark text-light border-secondary" 
                                               value="${variant.So_Luong_Ton_Tong}" readonly>
                                    </div>
                                    <div class="col-md-12 mb-3">
                                        <div class="form-check">
                                            <input class="form-check-input" type="checkbox" id="editTrangThai" ${variant.Trang_Thai ? 'checked' : ''}>
                                            <label class="form-check-label">Đang bán</label>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Hủy</button>
                            <button type="button" class="btn btn-warning" onclick="saveVariantEdit(${maChiTiet})">Lưu Thay Đổi</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const modal = new bootstrap.Modal(document.getElementById('editVariantModal'));
        modal.show();

        document.getElementById('editVariantModal').addEventListener('hidden.bs.modal', function () {
            this.remove();
        });

    } catch (e) {
        console.error('Error loading variant details:', e);
        showToast('Không thể tải thông tin biến thể', 'danger');
    }
}

async function saveVariantEdit(maChiTiet) {
    const tenHuong = document.getElementById('editTenHuong').value;
    const trongLuong = document.getElementById('editTrongLuong').value;
    const giaBan = document.getElementById('editGiaBan').value;
    const trangThai = document.getElementById('editTrangThai').checked;

    if (!tenHuong || !trongLuong || !giaBan) {
        showToast('Vui lòng điền đầy đủ thông tin', 'warning');
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/product/update-variant`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                maChiTiet: maChiTiet,
                tenHuong: tenHuong,
                tenTrongLuong: trongLuong,
                giaBan: parseFloat(giaBan),
                trangThai: trangThai,
                maNguoiDung: user.id
            })
        });

        const data = await res.json();

        if (data.success) {
            showToast(data.message, 'success');
            bootstrap.Modal.getInstance(document.getElementById('editVariantModal')).hide();
            fetchAndRenderProductVariants(document.getElementById('variants-pane'));
        } else {
            showToast(data.message || 'Cập nhật thất bại', 'danger');
        }
    } catch (e) {
        console.error('Error updating variant:', e);
        showToast('Lỗi kết nối server', 'danger');
    }
}

// ==================== TAB 3: REVIEWS ====================
async function fetchAndRenderReviews(container) {
    container.innerHTML = `
        <div class="card bg-dark-custom border border-secondary overflow-hidden">
            <table class="table table-dark-custom table-hover align-middle mb-0">
                <thead><tr>
                    <th>Mã ĐG</th>
                    <th>Sản phẩm</th>
                    <th>Người Đánh Giá</th>
                    <th>Sao</th>
                    <th>Bình Luận</th>
                    <th>Ngày</th>
                    <th class="text-end">Hành Động</th>
                </tr></thead>
                <tbody id="reviewsTableBody">
                    <tr><td colspan="7" class="text-center py-4"><div class="spinner-border text-neon"></div></td></tr>
                </tbody>
            </table>
        </div>`;

    const tableBody = document.getElementById('reviewsTableBody');
    try {
        const res = await fetch(`${API_BASE}/reviews?maNguoiDung=${user.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) {
            throw new Error(`API lỗi: ${res.status}`);
        }

        const data = await res.json();
        const reviews = data.reviews || [];

        if (reviews.length > 0) {
            tableBody.innerHTML = reviews.map(r => `
                <tr>
                    <td class="text-neon fw-bold">#${r.Ma_Danh_Gia}</td>
                    <td>
                        ${escapeHtml(r.Ten_San_Pham)} <br>
                        <small class="text-secondary">${escapeHtml(r.Ten_Bien_The)}</small>
                    </td>
                    <td>${escapeHtml(r.Nguoi_Danh_Gia)}</td>
                    <td>${'★'.repeat(r.So_Sao)}</td>
                    <td style="max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                        ${escapeHtml(r.Binh_Luan)}
                    </td>
                    <td>${new Date(r.Ngay_Danh_Gia).toLocaleDateString('vi-VN')}</td>
                    <td class="text-end">
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteReview(${r.Ma_Danh_Gia})">
                            <i class="fa-solid fa-trash"></i> Xóa
                        </button>
                    </td>
                </tr>`).join('');
        } else {
            tableBody.innerHTML = `<tr><td colspan="7" class="text-center text-secondary py-4">Chưa có đánh giá nào.</td></tr>`;
        }

    } catch (e) {
        tableBody.innerHTML = `<tr><td colspan="7" class="text-center text-danger py-4">Lỗi tải đánh giá: ${e.message}</td></tr>`;
        showToast(`Lỗi tải đánh giá: ${e.message}`, 'danger');
    }
}

async function deleteReview(maDanhGia) {
    if (!confirm(`Bạn có chắc muốn xóa đánh giá #${maDanhGia}? Hành động này không thể hoàn tác.`)) {
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/reviews/delete/${maDanhGia}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ maNguoiDung: user.id })
        });

        const data = await res.json();

        if (data.success) {
            showToast(data.message, 'success');
            fetchAndRenderReviews(document.getElementById('reviews-pane'));
        } else {
            showToast(data.message || 'Xóa thất bại', 'danger');
        }
    } catch (e) {
        console.error('Error deleting review:', e);
        showToast('Lỗi kết nối server', 'danger');
    }
}