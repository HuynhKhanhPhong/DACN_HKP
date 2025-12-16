// Quản lý nhân viên
async function fetchAndRenderUsers(container) {
    container.innerHTML = '<div class="text-center py-5"><div class="spinner-border text-neon"></div></div>';

    try {
        const res = await fetch(`${API_BASE}/users?maNguoiDung=${user.id}`, {
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (data.success) {
            renderUsersHTML(container, data.users || []);
        } else {
            showToast(data.message || 'Lỗi tải danh sách người dùng', 'danger');
        }
    } catch (e) {
        container.innerHTML = `<div class="alert alert-danger">Lỗi tải Users: ${e.message}</div>`;
    }
}

function renderUsersHTML(container, users) {
    container.innerHTML = `
        <div class="d-flex justify-content-end mb-3">
            <button class="btn btn-success fw-bold text-black" onclick="showAddUserModal()">
                <i class="fa-solid fa-plus me-2"></i>Thêm Nhân Viên
            </button>
        </div>
        <div class="card bg-dark-custom border border-secondary overflow-hidden">
            <table class="table table-dark-custom table-hover align-middle mb-0">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Username</th>
                        <th>Họ Tên</th>
                        <th>Vai Trò</th>
                        <th>Email</th>
                        <th>Ngày Tạo</th>
                        <th class="text-end">Hành Động</th>
                    </tr>
                </thead>
                <tbody>
                    ${users.map(user => renderUserRow(user)).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderUserRow(user) {
    const safeHoTen = (user.Ho_Ten || user.hoTen || '').replace(/'/g, "\\'");
    const vaiTro = user.Vai_Tro || user.vaiTro || 'Nhân viên';

    return `
        <tr>
            <td>${user.Ma_Nguoi_Dung || user.maNguoiDung || 'N/A'}</td>
            <td class="text-info fw-bold">${user.Ten_Dang_Nhap || user.tenDangNhap || 'N/A'}</td>
            <td>${safeHoTen}</td>
            <td><span class="badge bg-secondary border border-light">${vaiTro}</span></td>
            <td>${user.Email || user.email || 'N/A'}</td>
            <td class="text-secondary">${formatDate(user.Ngay_Tao || user.ngayTao)}</td>
            <td class="text-end">
                <button class="btn btn-sm btn-outline-warning me-1" 
                    onclick="editUserRole(${user.Ma_Nguoi_Dung || user.maNguoiDung}, '${vaiTro}', '${safeHoTen}')">
                    <i class="fa-solid fa-pencil"></i> Sửa Quyền
                </button>
                ${vaiTro !== 'Admin' ?
            `<button class="btn btn-sm btn-outline-danger" onclick="deleteUser(${user.Ma_Nguoi_Dung || user.maNguoiDung})">
                        <i class="fa-solid fa-trash"></i> Xóa
                    </button>` : ''}
            </td>
        </tr>
    `;
}

// Hiển thị modal thêm/sửa người dùng
window.showAddUserModal = function () {
    const modalTitle = getElement('addUserModalTitle');
    const form = getElement('addUserForm');
    if (modalTitle) modalTitle.innerText = 'Thêm Nhân Viên Mới';
    if (form) form.reset();

    const editUserId = getElement('editUserId');
    if (editUserId) editUserId.value = '';

    const newUsername = getElement('newUsername');
    const newPassword = getElement('newPassword');
    if (newUsername) {
        newUsername.disabled = false;
        newUsername.value = '';
    }
    if (newPassword) {
        newPassword.disabled = false;
        newPassword.value = '';
    }

    const modalElement = getElement('addUserModal');
    if (modalElement) {
        new bootstrap.Modal(modalElement).show();
    }
};

// Sửa quyền người dùng
window.editUserRole = function (userId, currentRole, hoTen) {
    const modalTitle = getElement('addUserModalTitle');
    const editUserId = getElement('editUserId');
    const newRole = getElement('newRole');
    const newUsername = getElement('newUsername');
    const newPassword = getElement('newPassword');

    if (modalTitle) modalTitle.innerText = `Sửa Quyền (${hoTen})`;
    if (editUserId) editUserId.value = userId;
    if (newRole) newRole.value = currentRole;
    if (newUsername) {
        newUsername.disabled = true;
        newUsername.value = 'Đã có username';
    }
    if (newPassword) {
        newPassword.disabled = true;
        newPassword.value = '********';
        newPassword.required = false;
    }

    const modalElement = getElement('addUserModal');
    if (modalElement) {
        new bootstrap.Modal(modalElement).show();
    }
};

// Xóa người dùng
window.deleteUser = async function (userId) {
    if (!confirm(`CẢNH BÁO: Bạn có chắc chắn muốn xóa người dùng #${userId}? Hành động này không thể hoàn tác.`)) return;

    try {
        const res = await fetch(`${API_BASE}/user/delete/${userId}?maNguoiDung=${user.id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (data.success) {
            showToast('Đã xóa người dùng thành công!', 'success');
            loadSection('users');
        } else {
            showToast(data.message || 'Lỗi xóa người dùng', 'danger');
        }
    } catch (e) {
        showToast('Lỗi kết nối xóa người dùng: ' + e.message, 'danger');
    }
};

// Thêm/Sửa người dùng
window.submitAddUser = async function () {
    const userId = getElement('editUserId') ? getElement('editUserId').value : '';
    const isEdit = userId !== "";

    const payload = {
        tenDangNhap: getElement('newUsername') ? getElement('newUsername').value : '',
        hoTen: getElement('newFullname') ? getElement('newFullname').value : '',
        email: getElement('newEmail') ? getElement('newEmail').value : '',
        sdt: getElement('newPhone') ? getElement('newPhone').value : '',
        matKhau: getElement('newPassword') ? getElement('newPassword').value : '',
        vaiTro: getElement('newRole') ? getElement('newRole').value : 'Nhân viên bán hàng',
        maNguoiDung: user.id
    };

    if (!payload.tenDangNhap || (!isEdit && !payload.matKhau)) {
        showToast('Thiếu thông tin bắt buộc!', 'danger');
        return;
    }

    // Xử lý API SỬA (Update Role)
    if (isEdit) {
        try {
            const res = await fetch(`${API_BASE}/user/update-role`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify({
                    maNguoiDung: userId,
                    vaiTroMoi: payload.vaiTro,
                    maNguoiDungThucHien: user.id
                })
            });

            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            const data = await res.json();
            if (data.success) {
                showToast('Cập nhật quyền thành công!');
                const modal = bootstrap.Modal.getInstance(getElement('addUserModal'));
                if (modal) modal.hide();
                loadSection('users');
            } else {
                showToast(data.message || 'Lỗi cập nhật quyền', 'danger');
            }
        } catch (e) {
            showToast('Lỗi kết nối sửa quyền: ' + e.message, 'danger');
        }
        return;
    }

    // Xử lý API THÊM MỚI
    try {
        const res = await fetch(`${API_BASE}/user/add`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(payload)
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        if (data.success) {
            showToast('Thêm nhân viên thành công!');
            const modal = bootstrap.Modal.getInstance(getElement('addUserModal'));
            if (modal) modal.hide();
            loadSection('users');
        } else {
            showToast(data.message || 'Lỗi thêm người dùng', 'danger');
        }
    } catch (e) {
        showToast('Lỗi thêm người dùng: ' + e.message, 'danger');
    }
};