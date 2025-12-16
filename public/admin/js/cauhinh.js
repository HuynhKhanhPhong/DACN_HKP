// Cấu hình toàn cục
const API_BASE = '/api/admin';
let chartInstance = null;
let user = null;
let token = null;

// Trạng thái hiện tại
let currentApproveOrderId = null;
let pnItemCount = 0;
let currentPOId = null;