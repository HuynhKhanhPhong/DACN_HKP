// Báo cáo và thống kê
async function fetchAndRenderDashboard(container) {
    try {
        const res = await fetch(
            `${API_BASE}/stats/revenue-overview?maNguoiDung=${user.id}`,
            { headers: getAuthHeaders() }
        );

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        if (data.success) {
            renderDashboardHTML(container, data);
        } else {
            showToast(data.message || 'Lỗi tải dữ liệu', 'danger');
        }
    } catch (e) {
        container.innerHTML = `<div class="alert alert-danger">Lỗi tải dữ liệu: ${e.message}</div>`;
    }
}

function renderDashboardHTML(container, data) {
    const ov = data.overview || {};
    const tops = data.topProducts || [];

    container.innerHTML = `
        <div class="row g-4 mb-4">
            <div class="col-md-3">
                <div class="card-stat p-3 rounded">
                    <div class="small text-secondary text-uppercase">Doanh Thu Thực</div>
                    <h3 class="fw-bold mt-2 text-neon">${formatCurrency(ov.Tong_Doanh_Thu_Thuc_Te || 0)}</h3>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card-stat p-3 rounded" style="border-left-color: #0dcaf0;">
                    <div class="small text-secondary text-uppercase">Tổng Đơn</div>
                    <h3 class="fw-bold mt-2 text-info">${ov.Tong_So_Don || 0} Đơn</h3>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card-stat p-3 rounded" style="border-left-color: #ffc107;">
                    <div class="small text-secondary text-uppercase">Voucher Đã Dùng</div>
                    <h3 class="fw-bold mt-2 text-warning">${formatCurrency(ov.Tong_Giam_Gia_KM || 0)}</h3>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card-stat p-3 rounded" style="border-left-color: #dc3545;">
                    <div class="small text-secondary text-uppercase">Phí Ship Thu Hộ</div>
                    <h3 class="fw-bold mt-2 text-danger">${formatCurrency(ov.Tong_Phi_Giao_Hang || 0)}</h3>
                </div>
            </div>
        </div>
        <div class="row">
            <div class="col-md-8">
                <div class="card bg-dark-custom border border-secondary p-3 h-100">
                    <h5 class="text-neon mb-3"><i class="fa-solid fa-chart-simple me-2"></i>Top Bán Chạy</h5>
                    <canvas id="topProductsChart"></canvas>
                </div>
            </div>
            <div class="col-md-4">
                <div class="card bg-dark-custom border border-secondary p-3 h-100">
                    <h5 class="text-white mb-3">Chi Tiết Top 5</h5>
                    <ul class="list-group list-group-flush">
                        ${tops.slice(0, 5).map((p, i) => `
                            <li class="list-group-item bg-transparent text-secondary d-flex justify-content-between align-items-center px-0">
                                <span><span class="badge bg-dark border border-secondary me-2">#${i + 1}</span> ${p.Ten_Chi_Tiet_San_Pham || 'N/A'}</span>
                                <span class="text-neon fw-bold">${p.Tong_So_Luong_Ban || 0}</span>
                            </li>
                        `).join('')}
                    </ul>
                </div>
            </div>
        </div>
    `;

    if (tops.length > 0) {
        renderTopProductsChart(tops);
    }
}

function renderTopProductsChart(tops) {
    const canvas = getElement('topProductsChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: tops.map(p => (p.Ten_Chi_Tiet_San_Pham || '').substring(0, 15) + '...'),
            datasets: [{
                label: 'Số lượng bán',
                data: tops.map(p => p.Tong_So_Luong_Ban || 0),
                backgroundColor: 'rgba(57, 255, 20, 0.2)',
                borderColor: '#39FF14',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: '#333' }
                },
                x: { grid: { display: false } }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            return `Số lượng: ${context.raw}`;
                        }
                    }
                }
            }
        }
    });
}