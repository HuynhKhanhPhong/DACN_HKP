
// 1. HÀM TIỆN ÍCH
const formatCurrency = num => {
    if (num === undefined || num === null || isNaN(num)) return "Liên hệ";
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(num);
};

const renderStars = () => '<i class="fa-solid fa-star text-warning"></i>'.repeat(5);

// 2. HÀM KHỞI TẠO HEADER
function initializeHeaderLogic() {
    checkLoginStatus();
    updateCartBadge();
    setupSearch();
}

// 3. XỬ LÝ ĐĂNG NHẬP / ĐĂNG XUẤT
function checkLoginStatus() {
    const userStr = localStorage.getItem('user');
    const userNameDisplay = document.getElementById('userNameDisplay');
    const userDropdownMenu = document.getElementById('userDropdownMenu');
    const userIcon = document.getElementById('userIcon'); 

    if (userStr && userNameDisplay) {
        try {
            const data = JSON.parse(userStr);
            // Xử lý trường hợp data bọc trong object .user
            const user = data.user || data; 
            
            // --- SỬA: Ưu tiên lấy tên đúng chuẩn Database (Viết hoa chữ cái đầu) ---
            const displayName = user.Ho_Ten || user.Ten_Dang_Nhap || user.hoTen || user.tenDangNhap || "Khách Hàng";

            userNameDisplay.textContent = displayName;
            userNameDisplay.classList.add('text-primary-custom', 'fw-bold');
            if(userIcon) userIcon.classList.add('text-primary-custom');

            userDropdownMenu.innerHTML = `
                <li><span class="dropdown-item-text text-white small">Xin chào, <strong class="text-primary-custom">${displayName}</strong></span></li>
                <li><hr class="dropdown-divider bg-secondary"></li>
                <li><a class="dropdown-item text-white" href="/profile/chitietnd.html">Hồ sơ cá nhân</a></li>
                <li><a class="dropdown-item text-white" href="/cart/donhang.html">Đơn hàng của tôi</a></li>
                <li><hr class="dropdown-divider bg-secondary"></li>
                <li><button class="dropdown-item text-danger fw-bold" onclick="logout()">
                    <i class="fa-solid fa-right-from-bracket me-2"></i>Đăng xuất
                </button></li>
            `;
        } catch (e) {
            console.error("Lỗi dữ liệu user:", e);
            // localStorage.removeItem('user'); // Tạm thời không xóa để debug
        }
    }
}

window.logout = function() {
    if(confirm("Bạn có chắc chắn muốn đăng xuất?")) {
        localStorage.removeItem('user');
        localStorage.removeItem('cart');
        window.location.reload(); // Load lại trang để reset header
    }
};

// 4. XỬ LÝ TÌM KIẾM
function setupSearch() {
    const searchInput = document.getElementById('searchInput');
    const suggestionsBox = document.getElementById('searchSuggestions');

    if (!searchInput || !suggestionsBox) return;

    let timeout = null;
    searchInput.addEventListener('input', function() {
        const query = this.value.trim();
        clearTimeout(timeout);
        
        if (query.length < 2) {
            suggestionsBox.style.display = 'none';
            return;
        }

        timeout = setTimeout(async () => {
            try {
                const res = await fetch(`/api/sanpham/search?q=${encodeURIComponent(query)}`);
                const products = await res.json();
                
                if (products.length === 0) {
                    suggestionsBox.innerHTML = '<div class="p-3 text-center text-muted small">Không tìm thấy sản phẩm.</div>';
                } else {
                    suggestionsBox.innerHTML = products.map(p => {
                        const img = p.Hinh_Anh ? `/src/${p.Hinh_Anh}` : "https://placehold.co/50";
                        return `
                            <a href="/product/chitietsp.html?id=${p.Ma_San_Pham}" class="search-item d-flex align-items-center p-2 text-decoration-none border-bottom">
                                <img src="${img}" style="width: 40px; height: 40px; object-fit: cover; margin-right: 10px;" alt="${p.Ten_San_Pham}">
                                <div>
                                    <h6 class="mb-0 text-white small fw-bold">${p.Ten_San_Pham}</h6>
                                    <span class="text-danger x-small">${formatCurrency(p.Gia_Goc)}</span>
                                </div>
                            </a>
                        `;
                    }).join('');
                }
                suggestionsBox.style.display = 'block';
            } catch (e) { console.error(e); }
        }, 300);
    });

    document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !suggestionsBox.contains(e.target)) {
            suggestionsBox.style.display = 'none';
        }
    });
}

// 5. XỬ LÝ GIỎ HÀNG (BADGE & ADD)
async function updateCartBadge() {
    const cartBadge = document.getElementById('cartCountBadge'); 
    if (!cartBadge) return;

    const userStr = localStorage.getItem('user');
    if (!userStr) {
        cartBadge.style.display = 'none';
        return; 
    }

    try {
        const data = JSON.parse(userStr);
        const user = data.user || data;
        const userId = user.Ma_Nguoi_Dung || user.maNguoiDung || user.id;

        if (!userId) return;

        
        
        const res = await fetch(`/api/giohang/count/${userId}`);
        
        const contentType = res.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) return;

        const result = await res.json();
        
        // Nếu API trả về { success: true, count: 5 }
        let totalQty = result.count || 0;

        // Nếu API trả về danh sách items (fallback)
        if (result.items && Array.isArray(result.items)) {
            totalQty = result.items.reduce((sum, item) => sum + item.So_Luong, 0);
        }

        if (totalQty > 0) {
            cartBadge.textContent = totalQty;
            cartBadge.style.display = 'inline-block'; 
        } else {
            cartBadge.style.display = 'none';
        }

    } catch (err) { 
        console.error("Lỗi updateCartBadge:", err); 
        cartBadge.style.display = 'none';
    }
}

async function addToCart(productId, qty = 1) {
    // 1. Kiểm tra đăng nhập
    const userStr = localStorage.getItem('user');
    if (!userStr) {
        alert("Vui lòng đăng nhập để mua hàng!");
        window.location.href = "/login/dangnhap.html";
        return;
    }

    try {
        const data = JSON.parse(userStr);
        const user = data.user || data;
        
        // Lấy ID người dùng
        const userId = user.Ma_Nguoi_Dung || user.maNguoiDung || user.id;

        if (!userId) {
            alert("Lỗi dữ liệu người dùng. Vui lòng đăng nhập lại!");
            return;
        }

        
        const res = await fetch('/api/giohang', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                maNguoiDung: userId, 
                maChiTiet: productId,
                soLuongMoi: qty,
                type: 'ADD' 
            })
        });

        const result = await res.json();
        
        if (result.success) {
            showToast(`Đã thêm sản phẩm vào giỏ hàng!`, "success");
            // Gọi hàm update badge ngay lập tức
            updateCartBadge(); 
        } else {
            showToast(result.message || "Thất bại", "danger");
        }

    } catch (err) {
        console.error("Lỗi addToCart:", err);
        showToast("Lỗi kết nối server!", "danger");
    }
}

// 6. TOAST THÔNG BÁO
function showToast(message, type = "success") {
    let toastContainer = document.querySelector(".toast-container");
    if (!toastContainer) {
        toastContainer = document.createElement("div");
        toastContainer.className = "toast-container position-fixed top-0 end-0 p-3";
        toastContainer.style.zIndex = "9999";
        document.body.appendChild(toastContainer);
    }

    const toastEl = document.createElement("div");
    toastEl.className = `toast text-bg-${type} border-0`;
    toastEl.setAttribute("role", "alert");
    toastEl.innerHTML = `
        <div class="d-flex">
            <div class="toast-body fw-bold">${message}</div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;

    toastContainer.appendChild(toastEl);
    const toast = new bootstrap.Toast(toastEl, { delay: 2000 });
    toast.show();
    toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
}