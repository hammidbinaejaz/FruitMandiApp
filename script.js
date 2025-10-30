/* ============================================
   Sopore Mandi Digital Khata
   Professional Fruit Trading System
   ============================================ */

// ========== DATA MODEL ==========
let growers = JSON.parse(localStorage.getItem('growers')) || [];
let customers = JSON.parse(localStorage.getItem('customers')) || [];
let varieties = JSON.parse(localStorage.getItem('varieties')) || [
  { name: "Delicious", defaultRate: 0 },
  { name: "American", defaultRate: 0 },
  { name: "Gala", defaultRate: 0 },
  { name: "Red Chief", defaultRate: 0 },
];
let prefs = JSON.parse(localStorage.getItem('prefs')) || { darkMode: false, profile: { name: '', mandi: '', phone: '', gst: '', address: '' } };
let expenses = JSON.parse(localStorage.getItem('expenses')) || [];
function updateProfileDashboardCard() {
  const pf = prefs.profile || {};
  var name = document.getElementById('dashboardProfileName');
  var mandi = document.getElementById('dashboardProfileMandi');
  var phone = document.getElementById('dashboardProfilePhone');
  if (name) name.textContent = pf.name || 'User/Firm Name';
  if (mandi) mandi.textContent = pf.mandi || 'Mandi';
  if (phone) phone.textContent = pf.phone || '';
}
window.addEventListener('DOMContentLoaded', updateProfileDashboardCard);

var profileForm = document.getElementById('profileForm');
if (profileForm) {
  profileForm.addEventListener('submit', function() {
    setTimeout(updateProfileDashboardCard, 100);
  });
}
window.addEventListener('DOMContentLoaded', function () {
  var btn = document.getElementById('generateFullReportGrower');
  if (!btn) return;
  btn.addEventListener('click', function () {
    if (!window.currentViewingGrower) return;
    const grower = window.currentViewingGrower;
    const allTxs = grower.transactions || [];
    if (allTxs.length === 0) {
      alert('No transactions for this grower.');
      return;
    }
    const rows = allTxs.map(tx =>
      `<tr>
        <td>${tx.date}</td>
        <td>${tx.variety}</td>
        <td>${tx.boxes}</td>
        <td>${tx.boxType || '-'}</td>
        <td>${tx.rate || ''}</td>
        <td>${tx.commission || 0}</td>
        <td>${tx.transport || 0}</td>
        <td>${tx.total}</td>
        <td>${tx.paymentStatus}</td>
      </tr>`
    ).join('');
    const html = `
      <html><head>
      <meta charset='utf-8'>
      <title>${grower.name} - Full Report</title>
      <style>
        body{font-family:sans-serif;padding:2em;}
        table{border-collapse:collapse;width:100%;}
        th,td{border:1px solid #ccc;padding:6px 8px;}
        th{background:#f0fdfa;}
      </style>
      </head>
      <body>
        <h2>Grower: ${grower.name}</h2>
        <div>Contact: ${grower.contact || ''}</div>
        <div>Date: ${(new Date()).toLocaleDateString()}</div>
        <table>
          <thead>
            <tr>
              <th>Date</th><th>Variety</th><th>Boxes</th><th>Box Type</th>
              <th>Rate</th><th>Commission</th><th>Transport</th><th>Total</th><th>Status</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </body></html>`;
    const win = window.open('', '_blank');
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 550);
  });
});// Current viewing state
let currentViewingGrower = null;
let currentViewingCustomer = null;
let editingGrowerTxId = null;
let editingCustomerTxId = null;

// ==================== DASHBOARD ENHANCED FILTERS ====================
// Filters for variety and date (custom controls above charts)
let analyticsVariety = 'all';
let analyticsStart = null;
let analyticsEnd = null;

function setupDashboardFilters() {
  const varietySelect = document.getElementById('analyticsVariety');
  // Populate varieties
  varietySelect.innerHTML = '<option value="all">All</option>' + varieties.map(v=>`<option value="${v.name}">${v.name}</option>`).join('');
  varietySelect.value = analyticsVariety;
  varietySelect.onchange = () => { analyticsVariety = varietySelect.value; };
  // Set up apply/reset
  document.getElementById('applyAnalyticsFilter').onclick = () => {
    analyticsVariety = varietySelect.value;
    analyticsStart = document.getElementById('analyticsCustomStart').value || null;
    analyticsEnd   = document.getElementById('analyticsCustomEnd').value || null;
    updateDashboard();
  };
  document.getElementById('resetAnalyticsFilter').onclick = () => {
    analyticsVariety = 'all';
    analyticsStart = analyticsEnd = null;
    varietySelect.value = 'all';
    document.getElementById('analyticsCustomStart').value = '';
    document.getElementById('analyticsCustomEnd').value = '';
    updateDashboard();
  };
  // Export dashboard hooks (stubs for now)
  document.getElementById('exportDashboardPDF').onclick = exportDashboardPDF;
  document.getElementById('exportDashboardXLSX').onclick = exportDashboardXLSX;
}

// ========== TAB SWITCHING ==========
const tabs = {
  dashboard: { btn: document.getElementById('dashboardTab'), section: document.getElementById('dashboardSection') },
  growers: { btn: document.getElementById('growersTab'), section: document.getElementById('growersSection') },
  customers: { btn: document.getElementById('customersTab'), section: document.getElementById('customersSection') },
  expenses: { btn: document.getElementById('expensesTab'), section: document.getElementById('expensesSection') },
  khata: { btn: document.getElementById('khataTab'), section: document.getElementById('khataSection') },
  settings: { btn: document.getElementById('settingsTab'), section: document.getElementById('settingsSection') },
};

Object.entries(tabs).forEach(([key, { btn }]) => {
  btn.addEventListener('click', () => switchTab(key));
});

window.switchTab = function switchTab(activeKey) {
  Object.entries(tabs).forEach(([key, { btn, section }]) => {
    const isActive = key === activeKey;
    section.classList.toggle('active', isActive);
    btn.classList.toggle('active', isActive);
  });
  
  if (activeKey === 'dashboard') {
    updateDashboard();
  } else if (activeKey === 'growers') {
    renderGrowersList();
    hideGrowerAccountView();
  } else if (activeKey === 'customers') {
    renderCustomersList();
    hideCustomerAccountView();
  } else   if (activeKey === 'expenses') {
    renderExpenses();
  } else if (activeKey === 'khata') {
    renderKhata();
  }
}

// ========== DASHBOARD ==========
function updateDashboard() {
  const dateRange = document.getElementById('dateRange').value;
  const now = new Date();
  const today = formatDate(now);
  
  let dateFilter = (tx) => true;
  if (analyticsStart || analyticsEnd) {
    dateFilter = (tx) => {
      const tDate = tx.date;
      let ok = true;
      if (analyticsStart) ok = ok && tDate >= analyticsStart;
      if (analyticsEnd) ok = ok && tDate <= analyticsEnd;
      return ok;
    };
  } else if (dateRange === 'today') {
    dateFilter = (tx) => tx.date === today;
  } else if (dateRange === 'week') {
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    dateFilter = (tx) => new Date(tx.date) >= weekAgo;
  } else if (dateRange === 'month') {
    const monthAgo = new Date(now);
    monthAgo.setMonth(now.getMonth() - 1);
    dateFilter = (tx) => new Date(tx.date) >= monthAgo;
  }
  function updateProfileDashboardCard() {
    const pf = prefs.profile || {};
    var name = document.getElementById('dashboardProfileName');
    var mandi = document.getElementById('dashboardProfileMandi');
    var phone = document.getElementById('dashboardProfilePhone');
    if (name) name.textContent = pf.name || 'User/Firm Name';
    if (mandi) mandi.textContent = pf.mandi || 'Mandi';
    if (phone) phone.textContent = pf.phone || '';
  }
  window.addEventListener('DOMContentLoaded', updateProfileDashboardCard);
  var profileForm = document.getElementById('profileForm');
  if (profileForm) {
    profileForm.addEventListener('submit', function() {
      setTimeout(updateProfileDashboardCard, 200);
    });
  }
  // Collect all transactions
  const allPurchases = growers.flatMap(g => g.transactions || []);
  const allSales = customers.flatMap(c => c.transactions || []);
  
  const filteredPurchases = allPurchases.filter(dateFilter);
  const filteredSales = allSales.filter(dateFilter);
  const todayPurchases = allPurchases.filter(tx => tx.date === today);
  const todaySales = allSales.filter(tx => tx.date === today);

  // Calculate KPIs
  const totalBoxesBought = filteredPurchases.reduce((sum, tx) => sum + (tx.boxes || 0), 0);
  const totalBoxesSold = filteredSales.reduce((sum, tx) => sum + (tx.boxes || 0), 0);
  const totalPurchases = filteredPurchases.reduce((sum, tx) => sum + (tx.total || 0), 0);
  const totalSales = filteredSales.reduce((sum, tx) => sum + (tx.total || 0), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const profit = (totalSales - totalPurchases) - totalExpenses;
  
  const todayBoxesBought = todayPurchases.reduce((sum, tx) => sum + (tx.boxes || 0), 0);
  const todayBoxesSold = todaySales.reduce((sum, tx) => sum + (tx.boxes || 0), 0);
  const todayProfit = todaySales.reduce((sum, tx) => sum + (tx.total || 0), 0) - 
                      todayPurchases.reduce((sum, tx) => sum + (tx.total || 0), 0);

  document.getElementById('kpiBoxesBought').textContent = totalBoxesBought;
  document.getElementById('kpiBoxesSold').textContent = totalBoxesSold;
  document.getElementById('kpiAmountBought').textContent = formatCurrency(totalPurchases);
  document.getElementById('kpiAmountSold').textContent = formatCurrency(totalSales);
  document.getElementById('kpiProfit').textContent = formatCurrency(profit);
  document.getElementById('kpiGross').textContent = `Gross: ${formatCurrency(totalSales - totalPurchases)} | Expenses: ${formatCurrency(totalExpenses)}`;

  document.getElementById('todayBought').textContent = todayBoxesBought;
  document.getElementById('todaySold').textContent = todayBoxesSold;
  document.getElementById('todayProfit').textContent = formatCurrency(todayProfit);

  // Stock by variety
  renderStockByVariety();
  
  // Render charts
  renderCharts();
}

function renderStockByVariety() {
  const stockMap = {};
  
  growers.forEach(g => {
    (g.transactions || []).forEach(tx => {
      if (!stockMap[tx.variety]) stockMap[tx.variety] = { purchased: 0, sold: 0 };
      stockMap[tx.variety].purchased += tx.boxes || 0;
    });
  });
  
  customers.forEach(c => {
    (c.transactions || []).forEach(tx => {
      if (!stockMap[tx.variety]) stockMap[tx.variety] = { purchased: 0, sold: 0 };
      stockMap[tx.variety].sold += tx.boxes || 0;
    });
  });

  const stockGrid = document.getElementById('stockGrid');
  stockGrid.innerHTML = '';

  Object.entries(stockMap).forEach(([variety, data]) => {
    const stock = data.purchased - data.sold;
    const card = document.createElement('div');
    card.className = 'stock-card';
    card.innerHTML = `
      <div class="variety-name">${variety}</div>
      <div class="stock-value">${stock}</div>
      <div class="stock-label">boxes in stock</div>
    `;
    stockGrid.appendChild(card);
  });
}

// ========== GROWERS MANAGEMENT ==========
function renderGrowersList() {
  const list = document.getElementById('growersList');
  list.innerHTML = '';
  const q = (document.getElementById('growerSearch')?.value || '').toLowerCase();
  const matching = growers.filter(g => g.name.toLowerCase().includes(q));
  if (matching.length===0) {
    list.innerHTML='<div class="empty-state"><span class="empty-state-emoji">🌾</span>No growers yet. Click <b>+</b> to add one!</div>';
    return;
  }
  matching.forEach(grower => {
    const stats = calculateGrowerStats(grower);
    const card = document.createElement('div');
    card.className = 'account-card';
    card.innerHTML = `
      <div class="account-card-header">
        <div>
          <div class="account-card-name">${grower.name}</div>
          <div class="account-card-contact">${grower.contact || 'No contact'}${grower.address ? ` · ${grower.address}` : ''}</div>
        </div>
        <div class="account-card-actions">
          <button class="icon-btn" title="Delete" onclick="deleteAccount('grower','${grower.id}')">🗑️</button>
        </div>
      </div>
      <div class="account-card-stats">
        <div class="stat-item">
          <div class="stat-label">Total Boxes</div>
          <div class="stat-value">${stats.totalBoxes}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Total Amount</div>
          <div class="stat-value">${formatCurrency(stats.totalAmount)}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Pending</div>
          <div class="stat-value">${formatCurrency(stats.pending)}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Transactions</div>
          <div class="stat-value">${(grower.transactions || []).length}</div>
        </div>
      </div>
    `;
    card.addEventListener('click', () => viewGrowerAccount(grower.id));
    list.appendChild(card);
  });

  if (growers.length === 0) {
    list.innerHTML = '<p style="text-align:center; color:#6b7d7d;">No growers added yet. Click "Add New Grower" to create one.</p>';
  }
}

function viewGrowerAccount(growerId) {
  const grower = growers.find(g => g.id === growerId);
  if (!grower) return;

  currentViewingGrower = grower;
  document.getElementById('growerAccountView').classList.remove('hidden');
  document.querySelector('#growersSection .section-header').classList.add('hidden');
  document.getElementById('growersList').classList.add('hidden');

  document.getElementById('growerAccountName').textContent = grower.name;
  
  const stats = calculateGrowerStats(grower);
  const summary = document.getElementById('growerAccountSummary');
  summary.innerHTML = `
    <div style="grid-column: 1 / -1; color: #64748b; font-weight:600; margin-bottom: .5rem;">
      Contact: ${grower.contact || 'N/A'}${grower.address ? ` · Address: ${grower.address}` : ''}
    </div>
    <div class="summary-card">
      <div class="summary-label">Total Transactions</div>
      <div class="summary-value">${(grower.transactions || []).length}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Total Boxes</div>
      <div class="summary-value">${stats.totalBoxes}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Total Amount</div>
      <div class="summary-value">${formatCurrency(stats.totalAmount)}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Pending Balance</div>
      <div class="summary-value">${formatCurrency(stats.pending)}</div>
    </div>
  `;
  
  renderGrowerTransactions(grower);
  populateVarietySelect(document.getElementById('growerTxVariety'));
}

function hideGrowerAccountView() {
  document.getElementById('growerAccountView').classList.add('hidden');
  document.querySelector('#growersSection .section-header').classList.remove('hidden');
  document.getElementById('growersList').classList.remove('hidden');
  currentViewingGrower = null;
  editingGrowerTxId = null;
}

function renderGrowerTransactions(grower) {
  const tbody = document.querySelector('#growerTransactionsTable tbody');
  tbody.innerHTML = '';

  (grower.transactions || []).sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(tx => {
    const row = document.createElement('tr');
    const linked = tx.linkedCustomerId ? '<span style="margin-left:6px; font-size:.75em; background:#e0f2fe; color:#0369a1; padding:.15em .4em; border-radius:6px;">🔗 Linked Sale</span>' : '';
    row.innerHTML = `
      <td>${tx.date}</td>
      <td>${tx.variety} ${linked}</td>
      <td class="num">${tx.boxes}</td>
      <td>${tx.boxType || '-'}</td>
      <td class="num">${formatCurrency(tx.rate)}</td>
      <td class="num">${formatCurrency(tx.commission || 0)}</td>
      <td class="num">${formatCurrency(tx.transport || 0)}</td>
      <td class="num">${formatCurrency(tx.total)}</td>
      <td><span class="status-badge ${tx.paymentStatus === 'paid' ? 'status-paid' : 'status-due'}">${tx.paymentStatus === 'paid' ? 'Paid' : 'Due'}</span></td>
      <td class="table-actions">
        <button class="btn-edit" onclick="editGrowerTransaction('${grower.id}', '${tx.id}')">Edit</button>
        <button class="btn-delete" onclick="deleteGrowerTransaction('${grower.id}', '${tx.id}')">Delete</button>
      </td>
    `;
    tbody.appendChild(row);
  });
}

function calculateGrowerStats(grower) {
  const txs = grower.transactions || [];
  return {
    totalBoxes: txs.reduce((sum, tx) => sum + (tx.boxes || 0), 0),
    totalAmount: txs.reduce((sum, tx) => sum + (tx.total || 0), 0),
    pending: txs.filter(tx => tx.paymentStatus === 'due').reduce((sum, tx) => sum + (tx.total || 0), 0),
  };
}

// Grower transaction form
document.getElementById('addTransactionGrower').addEventListener('click', () => {
  document.getElementById('growerTransactionForm').classList.remove('hidden');
  document.getElementById('growerTxDate').value = formatDate(new Date());
  editingGrowerTxId = null;
  // linked sale UI setup
  const chk = document.getElementById('growerTxAlsoSell');
  const box = document.getElementById('growerTxLinkedSaleFields');
  if (chk && box) {
    chk.checked = false;
    box.style.display = 'none';
    chk.onchange = () => { box.style.display = chk.checked ? 'grid' : 'none'; };
  }
  // populate customers dropdown
  const sel = document.getElementById('growerTxLinkedCustomer');
  if (sel) {
    sel.innerHTML = '<option value="">Select Customer</option>' + (customers||[]).map(c=>`<option value="${c.id}">${c.name}</option>`).join('');
  }
});

document.getElementById('cancelGrowerTx').addEventListener('click', () => {
  document.getElementById('growerTransactionForm').classList.add('hidden');
  document.getElementById('growerTransactionForm').reset();
  editingGrowerTxId = null;
});

document.getElementById('growerTransactionForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!currentViewingGrower) return;

  const tx = {
    id: editingGrowerTxId || `tx_${Date.now()}`,
    date: document.getElementById('growerTxDate').value,
    variety: document.getElementById('growerTxVariety').value,
    boxes: parseInt(document.getElementById('growerTxBoxes').value),
    boxType: document.getElementById('growerTxBoxType').value,
    rate: parseFloat(document.getElementById('growerTxRate').value),
    commission: parseFloat(document.getElementById('growerTxCommission').value || 0),
    transport: parseFloat(document.getElementById('growerTxTransport').value || 0),
    paymentStatus: document.getElementById('growerTxPaymentStatus').value,
    notes: document.getElementById('growerTxNotes').value,
    // new optional fields
    qualityGrade: document.getElementById('growerTxQuality')?.value || '',
    transportTruckNo: document.getElementById('growerTxTruckNo')?.value || '',
    transportDispatchDate: document.getElementById('growerTxDispatchDate')?.value || '',
    paymentCommissionAgent: document.getElementById('growerTxCommissionAgent')?.value || '',
    paymentAdvance: parseFloat(document.getElementById('growerTxAdvance')?.value || 0),
    paymentBalanceDue: parseFloat(document.getElementById('growerTxBalanceDue')?.value || 0),
    invoiceNo: undefined,
    total: 0,
  };
  if (!tx.invoiceNo) tx.invoiceNo = getNextInvoiceNumber();
  tx.total = (tx.boxes * tx.rate) + tx.commission + tx.transport;

  if (!currentViewingGrower.transactions) currentViewingGrower.transactions = [];
  
  if (editingGrowerTxId) {
    const idx = currentViewingGrower.transactions.findIndex(t => t.id === editingGrowerTxId);
    if (idx !== -1) currentViewingGrower.transactions[idx] = tx;
  } else {
    currentViewingGrower.transactions.push(tx);
  }

  saveGrowers();
  viewGrowerAccount(currentViewingGrower.id);
  document.getElementById('growerTransactionForm').classList.add('hidden');
  document.getElementById('growerTransactionForm').reset();
  editingGrowerTxId = null;
  updateDashboard();

  // Linked sale: create customer transaction if requested (after saving grower for backward safety)
  const alsoSell = document.getElementById('growerTxAlsoSell')?.checked;
  if (alsoSell) {
    const customerId = document.getElementById('growerTxLinkedCustomer')?.value;
    const sellRate = parseFloat(document.getElementById('growerTxLinkedSellRate')?.value || 0);
    const commPerBox = parseFloat(document.getElementById('growerTxLinkedSellCommissionPerBox')?.value || 0);
    const commissionTotal = (tx.boxes||0) * (commPerBox||0);
    if (customerId && sellRate>0) {
      const cust = customers.find(c=>c.id===customerId);
      if (cust) {
        const custTx = {
          id: `tx_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,
          date: tx.date,
          variety: tx.variety,
          boxes: tx.boxes,
          boxType: tx.boxType,
          rate: sellRate,
          commission: commissionTotal,
          transport: 0,
          paymentStatus: 'received',
          notes: (tx.notes? (tx.notes+' ') : '') + 'Linked sale',
          qualityGrade: tx.qualityGrade || '',
          transportTruckNo: '',
          transportDispatchDate: '',
          paymentCommissionAgent: '',
          paymentAdvance: 0,
          paymentBalanceDue: 0,
          invoiceNo: getNextInvoiceNumber(),
          total: 0,
          linkedGrowerId: currentViewingGrower.id + ':' + tx.id,
        };
        custTx.total = (custTx.boxes * custTx.rate) - custTx.commission - custTx.transport;
        // add linkage to grower tx
        tx.linkedCustomerId = customerId + ':' + custTx.id;
        tx.linkedProfit = custTx.total - tx.total; // store profit difference for quick view
        // persist
        if (!cust.transactions) cust.transactions = [];
        cust.transactions.push(custTx);
        saveCustomers();
        saveGrowers();
        // refresh current views if applicable
        if (currentViewingCustomer?.id === customerId) viewCustomerAccount(customerId);
        viewGrowerAccount(currentViewingGrower.id);
        updateDashboard();
      }
    }
  }
});

window.editGrowerTransaction = (growerId, txId) => {
  const grower = growers.find(g => g.id === growerId);
  const tx = (grower.transactions || []).find(t => t.id === txId);
  if (!tx) return;

  currentViewingGrower = grower;
  editingGrowerTxId = txId;
  document.getElementById('growerTxDate').value = tx.date;
  document.getElementById('growerTxVariety').value = tx.variety;
  document.getElementById('growerTxBoxes').value = tx.boxes;
  document.getElementById('growerTxRate').value = tx.rate;
  document.getElementById('growerTxCommission').value = tx.commission || 0;
  document.getElementById('growerTxTransport').value = tx.transport || 0;
  document.getElementById('growerTxPaymentStatus').value = tx.paymentStatus;
  document.getElementById('growerTxNotes').value = tx.notes || '';
  // new optional fields populate
  const gq = document.getElementById('growerTxQuality'); if (gq) gq.value = tx.qualityGrade || '';
  const gtn = document.getElementById('growerTxTruckNo'); if (gtn) gtn.value = tx.transportTruckNo || '';
  const gdd = document.getElementById('growerTxDispatchDate'); if (gdd) gdd.value = tx.transportDispatchDate || '';
  const gca = document.getElementById('growerTxCommissionAgent'); if (gca) gca.value = tx.paymentCommissionAgent || '';
  const gad = document.getElementById('growerTxAdvance'); if (gad) gad.value = tx.paymentAdvance || '';
  const gbd = document.getElementById('growerTxBalanceDue'); if (gbd) gbd.value = tx.paymentBalanceDue || '';
  document.getElementById('growerTransactionForm').classList.remove('hidden');
};

window.deleteGrowerTransaction = (growerId, txId) => {
  if (!confirm('Delete this transaction?')) return;
  const grower = growers.find(g => g.id === growerId);
  if (grower && grower.transactions) {
    grower.transactions = grower.transactions.filter(t => t.id !== txId);
    saveGrowers();
    if (currentViewingGrower?.id === growerId) {
      viewGrowerAccount(growerId);
    }
    updateDashboard();
  }
};

// ========== CUSTOMERS MANAGEMENT ==========
function renderCustomersList() {
  const list = document.getElementById('customersList');
  list.innerHTML = '';
  const q = (document.getElementById('customerSearch')?.value || '').toLowerCase();
  const matching = customers.filter(c => c.name.toLowerCase().includes(q));
  if (matching.length===0) {
    list.innerHTML='<div class="empty-state"><span class="empty-state-emoji">👥</span>No customers yet. Click <b>+</b> to add one!</div>';
    return;
  }
  matching.forEach(customer => {
    const stats = calculateCustomerStats(customer);
    const card = document.createElement('div');
    card.className = 'account-card';
    card.innerHTML = `
      <div class="account-card-header">
        <div>
          <div class="account-card-name">${customer.name}</div>
          <div class="account-card-contact">${customer.contact || 'No contact'}${customer.address ? ` · ${customer.address}` : ''}</div>
        </div>
        <div class="account-card-actions">
          <button class="icon-btn" title="Delete" onclick="deleteAccount('customer','${customer.id}')">🗑️</button>
        </div>
      </div>
      <div class="account-card-stats">
        <div class="stat-item">
          <div class="stat-label">Total Boxes</div>
          <div class="stat-value">${stats.totalBoxes}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Total Amount</div>
          <div class="stat-value">${formatCurrency(stats.totalAmount)}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Pending</div>
          <div class="stat-value">${formatCurrency(stats.pending)}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Transactions</div>
          <div class="stat-value">${(customer.transactions || []).length}</div>
        </div>
      </div>
    `;
    card.addEventListener('click', () => viewCustomerAccount(customer.id));
    list.appendChild(card);
  });

  if (customers.length === 0) {
    list.innerHTML = '<p style="text-align:center; color:#6b7d7d;">No customers added yet. Click "Add New Customer" to create one.</p>';
  }
}

function viewCustomerAccount(customerId) {
  const customer = customers.find(c => c.id === customerId);
  if (!customer) return;

  currentViewingCustomer = customer;
  document.getElementById('customerAccountView').classList.remove('hidden');
  document.querySelector('#customersSection .section-header').classList.add('hidden');
  document.getElementById('customersList').classList.add('hidden');

  document.getElementById('customerAccountName').textContent = customer.name;
  
  const stats = calculateCustomerStats(customer);
  const summary = document.getElementById('customerAccountSummary');
  summary.innerHTML = `
    <div style="grid-column: 1 / -1; color: #64748b; font-weight:600; margin-bottom: .5rem;">
      Contact: ${customer.contact || 'N/A'}${customer.address ? ` · Address: ${customer.address}` : ''}
    </div>
    <div class="summary-card">
      <div class="summary-label">Total Transactions</div>
      <div class="summary-value">${(customer.transactions || []).length}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Total Boxes</div>
      <div class="summary-value">${stats.totalBoxes}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Total Amount</div>
      <div class="summary-value">${formatCurrency(stats.totalAmount)}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Pending Balance</div>
      <div class="summary-value">${formatCurrency(stats.pending)}</div>
    </div>
  `;
  
  renderCustomerTransactions(customer);
  populateVarietySelect(document.getElementById('customerTxVariety'));
}

function hideCustomerAccountView() {
  document.getElementById('customerAccountView').classList.add('hidden');
  document.querySelector('#customersSection .section-header').classList.remove('hidden');
  document.getElementById('customersList').classList.remove('hidden');
  currentViewingCustomer = null;
  editingCustomerTxId = null;
}

function renderCustomerTransactions(customer) {
  const tbody = document.querySelector('#customerTransactionsTable tbody');
  tbody.innerHTML = '';

  (customer.transactions || []).sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(tx => {
    const row = document.createElement('tr');
    const linked = tx.linkedGrowerId ? '<span style="margin-left:6px; font-size:.75em; background:#dcfce7; color:#166534; padding:.15em .4em; border-radius:6px;">🔗 Linked</span>' : '';
    row.innerHTML = `
      <td>${tx.date}</td>
      <td>${tx.variety} ${linked}</td>
      <td class="num">${tx.boxes}</td>
      <td>${tx.boxType || '-'}</td>
      <td class="num">${formatCurrency(tx.rate)}</td>
      <td class="num">${formatCurrency(tx.commission || 0)}</td>
      <td class="num">${formatCurrency(tx.transport || 0)}</td>
      <td class="num">${formatCurrency(tx.total)}</td>
      <td><span class="status-badge ${tx.paymentStatus === 'received' ? 'status-paid' : 'status-pending'}">${tx.paymentStatus === 'received' ? 'Received' : 'Pending'}</span></td>
      <td class="table-actions">
        <button class="btn-edit" onclick="editCustomerTransaction('${customer.id}', '${tx.id}')">Edit</button>
        <button class="btn-delete" onclick="deleteCustomerTransaction('${customer.id}', '${tx.id}')">Delete</button>
      </td>
    `;
    tbody.appendChild(row);
  });
}

function calculateCustomerStats(customer) {
  const txs = customer.transactions || [];
  return {
    totalBoxes: txs.reduce((sum, tx) => sum + (tx.boxes || 0), 0),
    totalAmount: txs.reduce((sum, tx) => sum + (tx.total || 0), 0),
    pending: txs.filter(tx => tx.paymentStatus === 'pending').reduce((sum, tx) => sum + (tx.total || 0), 0),
  };
}

// Customer transaction form
document.getElementById('addTransactionCustomer').addEventListener('click', () => {
  document.getElementById('customerTransactionForm').classList.remove('hidden');
  document.getElementById('customerTxDate').value = formatDate(new Date());
  editingCustomerTxId = null;
});

document.getElementById('cancelCustomerTx').addEventListener('click', () => {
  document.getElementById('customerTransactionForm').classList.add('hidden');
  document.getElementById('customerTransactionForm').reset();
  editingCustomerTxId = null;
});

document.getElementById('customerTransactionForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!currentViewingCustomer) return;

  const tx = {
    id: editingCustomerTxId || `tx_${Date.now()}`,
    date: document.getElementById('customerTxDate').value,
    variety: document.getElementById('customerTxVariety').value,
    boxes: parseInt(document.getElementById('customerTxBoxes').value),
    boxType: document.getElementById('customerTxBoxType').value,
    rate: parseFloat(document.getElementById('customerTxRate').value),
    commission: parseFloat(document.getElementById('customerTxCommission').value || 0),
    transport: parseFloat(document.getElementById('customerTxTransport').value || 0),
    paymentStatus: document.getElementById('customerTxPaymentStatus').value,
    notes: document.getElementById('customerTxNotes').value,
    // new optional fields
    qualityGrade: document.getElementById('customerTxQuality')?.value || '',
    transportTruckNo: document.getElementById('customerTxTruckNo')?.value || '',
    transportDispatchDate: document.getElementById('customerTxDispatchDate')?.value || '',
    paymentCommissionAgent: document.getElementById('customerTxCommissionAgent')?.value || '',
    paymentAdvance: parseFloat(document.getElementById('customerTxAdvance')?.value || 0),
    paymentBalanceDue: parseFloat(document.getElementById('customerTxBalanceDue')?.value || 0),
    invoiceNo: undefined,
    total: 0,
  };
  if (!tx.invoiceNo) tx.invoiceNo = getNextInvoiceNumber();
  tx.total = (tx.boxes * tx.rate) - tx.commission - tx.transport;

  if (!currentViewingCustomer.transactions) currentViewingCustomer.transactions = [];
  
  if (editingCustomerTxId) {
    const idx = currentViewingCustomer.transactions.findIndex(t => t.id === editingCustomerTxId);
    if (idx !== -1) currentViewingCustomer.transactions[idx] = tx;
  } else {
    currentViewingCustomer.transactions.push(tx);
  }

  saveCustomers();
  viewCustomerAccount(currentViewingCustomer.id);
  document.getElementById('customerTransactionForm').classList.add('hidden');
  document.getElementById('customerTransactionForm').reset();
  editingCustomerTxId = null;
  updateDashboard();
});

window.editCustomerTransaction = (customerId, txId) => {
  const customer = customers.find(c => c.id === customerId);
  const tx = (customer.transactions || []).find(t => t.id === txId);
  if (!tx) return;

  currentViewingCustomer = customer;
  editingCustomerTxId = txId;
  document.getElementById('customerTxDate').value = tx.date;
  document.getElementById('customerTxVariety').value = tx.variety;
  document.getElementById('customerTxBoxes').value = tx.boxes;
  document.getElementById('customerTxBoxType').value = tx.boxType || '';
  document.getElementById('customerTxRate').value = tx.rate;
  document.getElementById('customerTxCommission').value = tx.commission || 0;
  document.getElementById('customerTxTransport').value = tx.transport || 0;
  document.getElementById('customerTxPaymentStatus').value = tx.paymentStatus;
  document.getElementById('customerTxNotes').value = tx.notes || '';
  // new optional fields populate
  const cq = document.getElementById('customerTxQuality'); if (cq) cq.value = tx.qualityGrade || '';
  const ctn = document.getElementById('customerTxTruckNo'); if (ctn) ctn.value = tx.transportTruckNo || '';
  const cdd = document.getElementById('customerTxDispatchDate'); if (cdd) cdd.value = tx.transportDispatchDate || '';
  const cca = document.getElementById('customerTxCommissionAgent'); if (cca) cca.value = tx.paymentCommissionAgent || '';
  const cad = document.getElementById('customerTxAdvance'); if (cad) cad.value = tx.paymentAdvance || '';
  const cbd = document.getElementById('customerTxBalanceDue'); if (cbd) cbd.value = tx.paymentBalanceDue || '';
  document.getElementById('customerTransactionForm').classList.remove('hidden');
};

window.deleteCustomerTransaction = (customerId, txId) => {
  if (!confirm('Delete this transaction?')) return;
  const customer = customers.find(c => c.id === customerId);
  if (customer && customer.transactions) {
    customer.transactions = customer.transactions.filter(t => t.id !== txId);
    saveCustomers();
    if (currentViewingCustomer?.id === customerId) {
      viewCustomerAccount(customerId);
    }
    updateDashboard();
  }
};

// ========== ADD ACCOUNTS ==========
document.getElementById('addGrowerBtn').addEventListener('click', () => showAddAccountModal('grower'));
document.getElementById('addCustomerBtn').addEventListener('click', () => showAddAccountModal('customer'));

function showAddAccountModal(type) {
  const modal = document.getElementById('addAccountModal');
  const title = document.getElementById('modalTitle');
  title.textContent = `Add New ${type === 'grower' ? 'Grower' : 'Customer'}`;
  
  // Ensure inputs are editable and reset before opening
  const nameEl = document.getElementById('accountNameInput');
  const contactEl = document.getElementById('accountContactInput');
  const addressEl = document.getElementById('accountAddressInput');
  [nameEl, contactEl, addressEl].forEach(el => { if (el) { el.readOnly = false; el.disabled = false; el.value = ''; }});

  modal.classList.remove('hidden');
  modal.classList.add('active');
  
  const form = document.getElementById('addAccountForm');
  form.onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById('accountNameInput').value.trim();
    const contact = document.getElementById('accountContactInput').value.trim();
    const address = document.getElementById('accountAddressInput').value.trim();
    
    if (!name) return;

    const account = {
      id: `${type}_${Date.now()}`,
      name,
      contact,
      address,
      transactions: [],
    };

    if (type === 'grower') {
      growers.push(account);
      saveGrowers();
      renderGrowersList();
    } else {
      customers.push(account);
      saveCustomers();
      renderCustomersList();
    }

    modal.classList.remove('active');
    form.reset();
  };
}

document.querySelectorAll('.modal-close, .modal-close-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const modal = document.getElementById('addAccountModal');
    modal.classList.remove('active');
  });
});

// Back buttons
document.getElementById('backFromGrower').addEventListener('click', () => {
  hideGrowerAccountView();
  switchTab('growers');
});

document.getElementById('backFromCustomer').addEventListener('click', () => {
  hideCustomerAccountView();
  switchTab('customers');
});

// ========== BILL GENERATION ==========
document.getElementById('generateBillGrower').addEventListener('click', () => {
  if (!currentViewingGrower) return;
  generateBill(currentViewingGrower, 'grower');
});

document.getElementById('generateBillCustomer').addEventListener('click', () => {
  if (!currentViewingCustomer) return;
  generateBill(currentViewingCustomer, 'customer');
});

function generateBill(account, type) {
  const txs = (account.transactions || []).filter(tx => 
    type === 'grower' ? tx.paymentStatus === 'due' : tx.paymentStatus === 'pending'
  );
  
  if (txs.length === 0) {
    alert(`No pending transactions for ${account.name}`);
    return;
  }

  const win = window.open('', '_blank');
  const totalPending = txs.reduce((sum, tx) => sum + tx.total, 0);
  
  let billHtml = `
    <style>
      body { font-family: 'Inter', sans-serif; }
      .bill-header { text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 3px solid #0d9488; }
      .bill-watermark { position: absolute; opacity: 0.05; font-size: 200px; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-45deg); z-index: 0; }
      .letterhead { text-align:left; margin-bottom: 16px; }
      .letterhead .lh-title { font-size: 16px; font-weight: 800; color: #0f172a; }
      .letterhead .lh-line { font-size: 12px; color: #475569; margin-top: 2px; }
      .meta { display:grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; margin-bottom: 16px; font-size: 12px; color:#334155; }
      .meta div { display:flex; justify-content: space-between; }
      .right { text-align:right; }
    </style>
    <div style="position: relative; background: white; padding: 40px;">
      <div class="bill-watermark">🍎</div>
      <div class="letterhead">
        <div class="lh-title">${(prefs.profile?.name||'').toString()}</div>
        <div class="lh-line">Owner: ${(prefs.profile?.owner||prefs.profile?.name||'').toString()}</div>
        <div class="lh-line">Phone: ${(prefs.profile?.phone||'').toString()}</div>
        <div class="lh-line">GST: ${(prefs.profile?.gst||'').toString()}</div>
        <div class="lh-line">Address: ${(prefs.profile?.address||'').toString()}</div>
      </div>
      <div class="bill-header">
        <h1 style="font-size: 28px; color: #0d9488; margin-bottom: 8px; font-weight: 800;">🍎 SOPORE MANDI DIGITAL KHATA</h1>
        <p style="font-size: 14px; color: #64748b; font-weight: 600;">Professional Fruit Trading System</p>
        <p style="font-size: 12px; color: #94a3b8; margin-top: 4px;">${type === 'grower' ? 'PURCHASE RECEIPT' : 'SALES INVOICE'}</p>
      </div>
      <div class="meta">
        <div><strong>${type === 'grower' ? 'Grower' : 'Customer'}:</strong><span>${account.name}</span></div>
        <div><strong>Contact:</strong><span>${account.contact || 'N/A'}</span></div>
        <div><strong>Buyer:</strong><span>${(prefs.profile?.name||'').toString()}${prefs.profile?.mandi ? ' — ' + prefs.profile.mandi : ''}</span></div>
        <div><strong>Phone / GST:</strong><span>${(prefs.profile?.phone||'').toString()} ${prefs.profile?.gst ? ' | ' + prefs.profile.gst : ''}</span></div>
        <div><strong>Address:</strong><span>${(prefs.profile?.address||'').toString()}</span></div>
        <div><strong>Date:</strong><span>${formatDate(new Date())}</span></div>
      </div>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <thead>
          <tr style="background: #f0fdfa; color: #0d9488;">
            <th style="padding: 12px; text-align: left; border-bottom: 2px solid #14b8a6;">Invoice</th>
            <th style="padding: 12px; text-align: left; border-bottom: 2px solid #14b8a6;">Date</th>
            <th style="padding: 12px; text-align: left; border-bottom: 2px solid #14b8a6;">Variety</th>
            <th style="padding: 12px; text-align: left; border-bottom: 2px solid #14b8a6;">Grade</th>
            <th style="padding: 12px; text-align: right; border-bottom: 2px solid #14b8a6;">Boxes</th>
            <th style="padding: 12px; text-align: right; border-bottom: 2px solid #14b8a6;">Rate</th>
            <th style="padding: 12px; text-align: right; border-bottom: 2px solid #14b8a6;">Commission</th>
            <th style="padding: 12px; text-align: right; border-bottom: 2px solid #14b8a6;">Transport</th>
            <th style="padding: 12px; text-align: right; border-bottom: 2px solid #14b8a6;">Total</th>
          </tr>
        </thead>
        <tbody>
  `;

  txs.forEach(tx => {
    const linkedBadge = (tx.linkedGrowerId || tx.linkedCustomerId)
      ? ' <span style="margin-left:6px; font-size:.8em; background:#e0f2fe; color:#0369a1; padding:.15em .45em; border-radius:6px; white-space:nowrap;">🔗 Linked Transaction</span>'
      : '';
    billHtml += `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${tx.invoiceNo || ''}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${tx.date}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${tx.variety}${linkedBadge}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${tx.qualityGrade || ''}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">${tx.boxes}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">₹${tx.rate}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">₹${tx.commission || 0}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">₹${tx.transport || 0}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">₹${tx.total}</td>
      </tr>
    `;
  });

  billHtml += `
        </tbody>
      </table>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 12px; color:#334155;">
        <div>
          <div><strong>Transport:</strong></div>
          <div>Truck No: ${txs[0]?.transportTruckNo || ''}</div>
          <div>Dispatch Date: ${txs[0]?.transportDispatchDate || ''}</div>
        </div>
        <div>
          <div><strong>Payment Terms:</strong></div>
          <div>Commission Agent: ${txs[0]?.paymentCommissionAgent || ''}</div>
          <div>Advance: ₹${(txs[0]?.paymentAdvance||0).toLocaleString('en-IN')}</div>
          <div>Balance Due: ₹${(txs[0]?.paymentBalanceDue||0).toLocaleString('en-IN')}</div>
        </div>
      </div>
      <div style="text-align: center; margin-top: 30px; font-size: 11px; color: #94a3b8;">
        <p>Generated on ${new Date().toLocaleString()}</p>
        <p>Sopore Mandi Digital Khata System</p>
      </div>
    </div>
  `;

  win.document.write(billHtml);
  win.document.close();
}

// ========== KHATA ==========
function renderKhata() {
  const growersKhata = [];
  const customersKhata = [];

  growers.forEach(g => {
    const pending = (g.transactions || []).filter(tx => tx.paymentStatus === 'due')
      .reduce((sum, tx) => sum + tx.total, 0);
    if (pending > 0) {
      growersKhata.push({ name: g.name, amount: pending, id: g.id });
    }
  });

  customers.forEach(c => {
    const pending = (c.transactions || []).filter(tx => tx.paymentStatus === 'pending')
      .reduce((sum, tx) => sum + tx.total, 0);
    if (pending > 0) {
      customersKhata.push({ name: c.name, amount: pending, id: c.id });
    }
  });

  const q = (document.getElementById('khataSearch')?.value || '').toLowerCase();
  const growersList = document.getElementById('growersKhataList');
  growersList.innerHTML = '';
  const matching = growersKhata.filter(x => x.name.toLowerCase().includes(q));
  if (matching.length===0) {
    growersList.innerHTML='<div class="empty-state"><span class="empty-state-emoji">🌾</span>No growers with pending payments.</div>';
    return;
  }
  matching.forEach(item => {
    const div = document.createElement('div');
    div.className = 'khata-item';
    div.innerHTML = `
      <div class="khata-item-info">
        <div class="khata-item-name">${item.name}</div>
        <div class="khata-item-amount">${formatCurrency(item.amount)}</div>
      </div>
      <div class="khata-item-actions">
        <button class="btn-secondary" onclick="markGrowerPaid('${item.id}')">Mark Paid</button>
      </div>
    `;
    growersList.appendChild(div);
  });

  const customersList = document.getElementById('customersKhataList');
  customersList.innerHTML = '';
  const matchingCustomers = customersKhata.filter(x => x.name.toLowerCase().includes(q));
  if (matchingCustomers.length===0) {
    customersList.innerHTML='<div class="empty-state"><span class="empty-state-emoji">👥</span>No customers with pending payments.</div>';
    return;
  }
  matchingCustomers.forEach(item => {
    const div = document.createElement('div');
    div.className = 'khata-item';
    div.innerHTML = `
      <div class="khata-item-info">
        <div class="khata-item-name">${item.name}</div>
        <div class="khata-item-amount">${formatCurrency(item.amount)}</div>
      </div>
      <div class="khata-item-actions">
        <button class="btn-secondary" onclick="markCustomerReceived('${item.id}')">Mark Received</button>
      </div>
    `;
    customersList.appendChild(div);
  });
  const dueGrowers = growersKhata.reduce((s,x)=>s+x.amount,0);
  const dueCustomers = customersKhata.reduce((s,x)=>s+x.amount,0);
  const summary = document.getElementById('khataSummary');
  summary.textContent = `Total Due to Growers: ${formatCurrency(dueGrowers)} | Pending from Customers: ${formatCurrency(dueCustomers)} | Net Balance: ${formatCurrency(dueCustomers - dueGrowers)}`;
}

window.markGrowerPaid = (growerId) => {
  const grower = growers.find(g => g.id === growerId);
  if (grower && grower.transactions) {
    grower.transactions.forEach(tx => {
      if (tx.paymentStatus === 'due') tx.paymentStatus = 'paid';
    });
    saveGrowers();
    renderKhata();
    if (currentViewingGrower?.id === growerId) viewGrowerAccount(growerId);
    updateDashboard();
  }
};

window.markCustomerReceived = (customerId) => {
  const customer = customers.find(c => c.id === customerId);
  if (customer && customer.transactions) {
    customer.transactions.forEach(tx => {
      if (tx.paymentStatus === 'pending') tx.paymentStatus = 'received';
    });
    saveCustomers();
    renderKhata();
    if (currentViewingCustomer?.id === customerId) viewCustomerAccount(customerId);
    updateDashboard();
  }
};

// ========== SETTINGS ==========
function populateVarietySelect(selectEl) {
  selectEl.innerHTML = '<option value="">Select Variety</option>';
  varieties.forEach(v => {
    const opt = document.createElement('option');
    opt.value = v.name;
    opt.textContent = v.name;
    selectEl.appendChild(opt);
  });
}

document.getElementById('dateRange').addEventListener('change', updateDashboard);

document.getElementById('varietyForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('newVariety').value.trim();
  const rate = parseFloat(document.getElementById('defaultRate').value || 0);
  
  if (!name) return;
  if (varieties.find(v => v.name.toLowerCase() === name.toLowerCase())) {
    alert('Variety already exists');
    return;
  }

  varieties.push({ name, defaultRate: rate });
  saveVarieties();
  renderVarietiesList();
  e.target.reset();
});

function renderVarietiesList() {
  const list = document.getElementById('varietiesList');
  list.innerHTML = '';
  varieties.forEach((v, idx) => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span>${v.name} — Default Rate: ₹${v.defaultRate || 0}</span>
      <button class="btn-delete" onclick="deleteVariety(${idx})">Delete</button>
    `;
    list.appendChild(li);
  });
}

window.deleteVariety = (idx) => {
  if (confirm('Delete this variety?')) {
    varieties.splice(idx, 1);
    saveVarieties();
    renderVarietiesList();
  }
};

// Dark mode with auto-detect
const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
if (prefs.darkMode === undefined && prefersDark) prefs.darkMode = true;

document.getElementById('exportDataBtn').addEventListener('click', () => {
  const data = { growers, customers, varieties, prefs };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mandi-khata-backup-${formatDate(new Date())}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('importDataBtn').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (data.growers) growers = data.growers;
      if (data.customers) customers = data.customers;
      if (data.varieties) varieties = data.varieties;
      if (data.prefs) prefs = data.prefs;
      localStorage.setItem('growers', JSON.stringify(growers));
      localStorage.setItem('customers', JSON.stringify(customers));
      localStorage.setItem('varieties', JSON.stringify(varieties));
      localStorage.setItem('prefs', JSON.stringify(prefs));
      alert('Data imported successfully!');
      location.reload();
    } catch (err) {
      alert('Import failed: ' + err.message);
    }
    e.target.value = '';
  };
  reader.readAsText(file);
});

// ========== STORAGE FUNCTIONS ==========
function saveGrowers() {
  localStorage.setItem('growers', JSON.stringify(growers));
}

function saveCustomers() {
  localStorage.setItem('customers', JSON.stringify(customers));
}

function saveVarieties() {
  localStorage.setItem('varieties', JSON.stringify(varieties));
}

function savePrefs() {
  localStorage.setItem('prefs', JSON.stringify(prefs));
}

function saveExpenses() { localStorage.setItem('expenses', JSON.stringify(expenses)); }

// ========== UTILITY FUNCTIONS ==========
function formatCurrency(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function formatDate(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// ========== INITIALIZATION ==========
const origDOMContentLoaded = window.addEventListener;
window.addEventListener('DOMContentLoaded', function allInitEnhancer(e) {
  renderGrowersList();
  renderCustomersList();
  renderVarietiesList();
  updateDashboard();
  
  // Populate variety selects
  populateVarietySelect(document.getElementById('growerTxVariety'));
  populateVarietySelect(document.getElementById('customerTxVariety'));
  
  // Variety auto-fill rates
  document.getElementById('growerTxVariety').addEventListener('change', (e) => {
    const v = varieties.find(x => x.name === e.target.value);
    if (v) document.getElementById('growerTxRate').value = v.defaultRate || '';
  });
  
  document.getElementById('customerTxVariety').addEventListener('change', (e) => {
    const v = varieties.find(x => x.name === e.target.value);
    if (v) document.getElementById('customerTxRate').value = v.defaultRate || '';
  });

  document.getElementById('growerSearch').addEventListener('input', renderGrowersList);
  document.getElementById('customerSearch').addEventListener('input', renderCustomersList);
  document.getElementById('khataSearch').addEventListener('input', renderKhata);

  // Expenses UI bindings
  document.getElementById('addExpenseBtn').addEventListener('click', () => {
    document.getElementById('expenseForm').classList.remove('hidden');
    document.getElementById('expenseDate').value = formatDate(new Date());
  });
  document.getElementById('cancelExpenseBtn').addEventListener('click', () => {
    document.getElementById('expenseForm').classList.add('hidden');
    document.getElementById('expenseForm').reset();
  });
  document.getElementById('expenseForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const exp = {
      id: `exp_${Date.now()}`,
      date: document.getElementById('expenseDate').value,
      desc: document.getElementById('expenseDesc').value.trim(),
      amount: parseFloat(document.getElementById('expenseAmount').value),
      category: document.getElementById('expenseCategory').value,
    };
    if (!exp.desc || !exp.amount) return;
    expenses.push(exp); saveExpenses();
    renderExpenses(); updateDashboard();
    document.getElementById('expenseForm').classList.add('hidden');
    document.getElementById('expenseForm').reset();
  });

  renderExpenses();

  // Profile form
  const pf = prefs.profile || {};
  document.getElementById('buyerName').value = pf.name || '';
  document.getElementById('buyerMandi').value = pf.mandi || '';
  document.getElementById('buyerPhone').value = pf.phone || '';
  document.getElementById('buyerGst').value = pf.gst || '';
  document.getElementById('buyerAddress').value = pf.address || '';
  document.getElementById('profileForm').addEventListener('submit', (e)=>{
    e.preventDefault();
    prefs.profile = {
      name: document.getElementById('buyerName').value.trim(),
      mandi: document.getElementById('buyerMandi').value.trim(),
      phone: document.getElementById('buyerPhone').value.trim(),
      gst: document.getElementById('buyerGst').value.trim(),
      address: document.getElementById('buyerAddress').value.trim(),
    };
    savePrefs();
    alert('Profile saved');
  });

  // Add export button to khata section
  const khataTools = document.getElementById('khataSection')?.querySelector('.section-tools');
  if (khataTools && !khataTools.querySelector('[onclick="exportKhataCSV()"]')) {
    khataTools.insertAdjacentHTML('beforeend', '<button class="btn-secondary" onclick="exportKhataCSV()">📥 Export to CSV</button>');
  }
  setupDashboardFilters(); // Call setupDashboardFilters here
  wireAIAnalytics();
});

// Expenses renderer
function renderExpenses() {
  const tbody = document.querySelector('#expensesTable tbody');
  tbody.innerHTML = '';
  if(expenses.length===0){
    tbody.innerHTML='<tr><td colspan="5"><div class="empty-state"><span class="empty-state-emoji">💸</span>No expenses yet. Add one via <b>+</b>.</div></td></tr>';
    return;
  }
  expenses.sort((a,b)=> new Date(b.date) - new Date(a.date)).forEach(e => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${e.date}</td><td>${e.desc}</td><td>${e.category}</td><td class="num">${formatCurrency(e.amount)}</td><td class="table-actions"><button class="btn-delete" onclick="deleteExpense('${e.id}')">Delete</button></td>`;
    tbody.appendChild(tr);
  });
}

window.deleteExpense = (id) => {
  if (!confirm('Delete this expense?')) return;
  expenses = expenses.filter(e => e.id !== id);
  saveExpenses(); renderExpenses(); updateDashboard();
};

// Delete account (grower/customer)
window.deleteAccount = (type, id) => {
  const list = type === 'grower' ? growers : customers;
  const acc = list.find(x => x.id === id);
  if (!acc) return;
  if (!confirm(`Are you sure you want to delete "${acc.name}"? All related transactions will be removed.`)) return;
  if (type === 'grower') {
    growers = growers.filter(x => x.id !== id); saveGrowers(); renderGrowersList();
  } else {
    customers = customers.filter(x => x.id !== id); saveCustomers(); renderCustomersList();
  }
  updateDashboard(); renderKhata();
};

// ========== CHARTS ==========
let profitChart, stockPieChart, rateTrendChart;

function renderCharts() {
  if (!window.Chart) return;
  
  // 7-Day Profit Trend
  const ctxProfit = document.getElementById('profitChart');
  if (ctxProfit) {
    const last7Days = [];
    const profits = [];
    const startIdx = 6;
    for (let i = startIdx; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayStr = formatDate(d);
      last7Days.push(d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }));
      // Apply variety/date filters for daily chart
      const dayFilter = tx => tx.date === dayStr && (analyticsVariety==='all'||tx.variety===analyticsVariety);
      const dayPurchases = growers.flatMap(g => g.transactions || []).filter(dayFilter);
      const daySales = customers.flatMap(c => c.transactions || []).filter(dayFilter);
      const dayExpenses = expenses.filter(e => e.date === dayStr);
      const profit = daySales.reduce((s, tx) => s + tx.total, 0) - 
        dayPurchases.reduce((s, tx) => s + tx.total, 0) - 
        dayExpenses.reduce((s, e) => s + e.amount, 0);
      profits.push(profit);
    }
    
    if (profitChart) profitChart.destroy();
    const textColor = prefs.darkMode ? '#f1f5f9' : '#1e293b';
    profitChart = new Chart(ctxProfit, {
      type: 'line',
      data: {
        labels: last7Days,
        datasets: [{
          label: 'Daily Profit (₹)',
          data: profits,
          borderColor: '#0d9488',
          backgroundColor: 'rgba(13, 148, 136, 0.1)',
          tension: 0.4,
          fill: true,
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { labels: { color: textColor, font: { weight: 600 } } }
        },
        scales: {
          x: { ticks: { color: textColor }, grid: { color: prefs.darkMode ? '#334155' : '#e2e8f0' } },
          y: { ticks: { color: textColor }, grid: { color: prefs.darkMode ? '#334155' : '#e2e8f0' } }
        }
      }
    });
  }
  
  // Stock Pie Chart
  const ctxPie = document.getElementById('stockPieChart');
  if (ctxPie) {
    const stockMap = {};
    growers.forEach(g => {
      (g.transactions || []).forEach(tx => {
        if ((analyticsVariety==='all'||tx.variety===analyticsVariety) && (!analyticsStart||tx.date>=analyticsStart) && (!analyticsEnd||tx.date<=analyticsEnd))
          stockMap[tx.variety] = (stockMap[tx.variety] || 0) + (tx.boxes || 0);
      });
    });
    customers.forEach(c => {
      (c.transactions || []).forEach(tx => {
        if ((analyticsVariety==='all'||tx.variety===analyticsVariety) && (!analyticsStart||tx.date>=analyticsStart) && (!analyticsEnd||tx.date<=analyticsEnd))
          stockMap[tx.variety] = (stockMap[tx.variety] || 0) - (tx.boxes || 0);
      });
    });
    
    const labels = Object.keys(stockMap).filter(v => stockMap[v] > 0);
    const data = labels.map(v => stockMap[v]);
    const colors = ['#0d9488', '#14b8a6', '#f59e0b', '#fbbf24', '#10b981', '#34d399', '#3b82f6'];
    
    if (stockPieChart) stockPieChart.destroy();
    const textColor = prefs.darkMode ? '#f1f5f9' : '#1e293b';
    stockPieChart = new Chart(ctxPie, {
      type: 'pie',
      data: {
        labels,
        datasets: [{ data, backgroundColor: colors }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'right', labels: { color: textColor, font: { weight: 600 } } }
        }
      }
    });
  }

  // Rate Trend Chart (average rate per day)
  const ctxRate = document.getElementById('rateTrendChart');
  if (ctxRate) {
    // collect transactions from both growers and customers within date filters
    const inFilter = (tx)=> (analyticsVariety==='all'||tx.variety===analyticsVariety) && (!analyticsStart||tx.date>=analyticsStart) && (!analyticsEnd||tx.date<=analyticsEnd);
    const allTx = [
      ...growers.flatMap(g=> g.transactions||[]),
      ...customers.flatMap(c=> c.transactions||[])
    ].filter(inFilter);

    // map date -> { sum (rate*boxes), sumBoxes }
    const byDate = new Map();
    allTx.forEach(tx=>{
      const key = tx.date;
      const boxes = tx.boxes || 0;
      const rate = tx.rate || 0;
      if (!byDate.has(key)) byDate.set(key, { rb:0, b:0 });
      const v = byDate.get(key);
      v.rb += rate*boxes; v.b += boxes;
    });
    const series = Array.from(byDate.entries()).sort((a,b)=> new Date(a[0]) - new Date(b[0]))
      .map(([d,{rb,b}])=> ({ d, avg: b? (rb/b): 0 }));

    if (rateTrendChart) rateTrendChart.destroy();
    const textColor = prefs.darkMode ? '#f1f5f9' : '#1e293b';
    rateTrendChart = new Chart(ctxRate, {
      type: 'line',
      data: {
        labels: series.map(x=> new Date(x.d).toLocaleDateString('en-IN', { month:'short', day:'numeric' })),
        datasets: [{
          label: 'Average Rate (₹/box)',
          data: series.map(x=> Math.round(x.avg)),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.12)',
          tension: 0.35,
          fill: true,
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { labels: { color: textColor, font:{ weight:600 } } } },
        scales: {
          x: { ticks: { color: textColor }, grid: { color: prefs.darkMode ? '#334155' : '#e2e8f0' } },
          y: { ticks: { color: textColor }, grid: { color: prefs.darkMode ? '#334155' : '#e2e8f0' } }
        }
      }
    });
  }
}

// ========== ENHANCED BILL GENERATION ==========
function generateBill(account, type) {
  const txs = (account.transactions || []).filter(tx => 
    type === 'grower' ? tx.paymentStatus === 'due' : tx.paymentStatus === 'pending'
  );
  
  if (txs.length === 0) {
    alert(`No pending transactions for ${account.name}`);
    return;
  }

  // Show preview modal first
  const modal = document.getElementById('billPreviewModal');
  const preview = document.getElementById('billPreviewContent');
  const totalPending = txs.reduce((sum, tx) => sum + tx.total, 0);
  
  let billHtml = `
    <style>
      body { font-family: 'Inter', sans-serif; }
      .bill-header { text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 3px solid #0d9488; }
      .bill-watermark { position: absolute; opacity: 0.05; font-size: 200px; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-45deg); z-index: 0; }
      .letterhead { text-align:left; margin-bottom: 16px; }
      .letterhead .lh-title { font-size: 16px; font-weight: 800; color: #0f172a; }
      .letterhead .lh-line { font-size: 12px; color: #475569; margin-top: 2px; }
      .meta { display:grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; margin-bottom: 16px; font-size: 12px; color:#334155; }
      .meta div { display:flex; justify-content: space-between; }
      .right { text-align:right; }
    </style>
    <div style="position: relative; background: white; padding: 40px;">
      <div class="bill-watermark">🍎</div>
      <div class="letterhead">
        <div class="lh-title">${(prefs.profile?.name||'').toString()}</div>
        <div class="lh-line">Owner: ${(prefs.profile?.owner||prefs.profile?.name||'').toString()}</div>
        <div class="lh-line">Phone: ${(prefs.profile?.phone||'').toString()}</div>
        <div class="lh-line">GST: ${(prefs.profile?.gst||'').toString()}</div>
        <div class="lh-line">Address: ${(prefs.profile?.address||'').toString()}</div>
      </div>
      <div class="bill-header">
        <h1 style="font-size: 28px; color: #0d9488; margin-bottom: 8px; font-weight: 800;">🍎 SOPORE MANDI DIGITAL KHATA</h1>
        <p style="font-size: 14px; color: #64748b; font-weight: 600;">Professional Fruit Trading System</p>
        <p style="font-size: 12px; color: #94a3b8; margin-top: 4px;">${type === 'grower' ? 'PURCHASE RECEIPT' : 'SALES INVOICE'}</p>
      </div>
      <div class="meta">
        <div><strong>${type === 'grower' ? 'Grower' : 'Customer'}:</strong><span>${account.name}</span></div>
        <div><strong>Contact:</strong><span>${account.contact || 'N/A'}</span></div>
        <div><strong>Buyer:</strong><span>${(prefs.profile?.name||'').toString()}${prefs.profile?.mandi ? ' — ' + prefs.profile.mandi : ''}</span></div>
        <div><strong>Phone / GST:</strong><span>${(prefs.profile?.phone||'').toString()} ${prefs.profile?.gst ? ' | ' + prefs.profile.gst : ''}</span></div>
        <div><strong>Address:</strong><span>${(prefs.profile?.address||'').toString()}</span></div>
        <div><strong>Date:</strong><span>${formatDate(new Date())}</span></div>
      </div>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <thead>
          <tr style="background: #f0fdfa; color: #0d9488;">
            <th style="padding: 12px; text-align: left; border-bottom: 2px solid #14b8a6;">Invoice</th>
            <th style="padding: 12px; text-align: left; border-bottom: 2px solid #14b8a6;">Date</th>
            <th style="padding: 12px; text-align: left; border-bottom: 2px solid #14b8a6;">Variety</th>
            <th style="padding: 12px; text-align: left; border-bottom: 2px solid #14b8a6;">Grade</th>
            <th style="padding: 12px; text-align: right; border-bottom: 2px solid #14b8a6;">Boxes</th>
            <th style="padding: 12px; text-align: right; border-bottom: 2px solid #14b8a6;">Rate</th>
            <th style="padding: 12px; text-align: right; border-bottom: 2px solid #14b8a6;">Commission</th>
            <th style="padding: 12px; text-align: right; border-bottom: 2px solid #14b8a6;">Transport</th>
            <th style="padding: 12px; text-align: right; border-bottom: 2px solid #14b8a6;">Total</th>
          </tr>
        </thead>
        <tbody>
  `;

  txs.forEach(tx => {
    const linkedBadge = (tx.linkedGrowerId || tx.linkedCustomerId)
      ? ' <span style="margin-left:6px; font-size:.8em; background:#e0f2fe; color:#0369a1; padding:.15em .45em; border-radius:6px; white-space:nowrap;">🔗 Linked Transaction</span>'
      : '';
    billHtml += `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${tx.invoiceNo || ''}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${tx.date}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${tx.variety}${linkedBadge}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${tx.qualityGrade || ''}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">${tx.boxes}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">₹${tx.rate}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">₹${tx.commission || 0}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">₹${tx.transport || 0}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">₹${tx.total}</td>
      </tr>
    `;
  });

  billHtml += `
        </tbody>
      </table>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 12px; color:#334155;">
        <div>
          <div><strong>Transport:</strong></div>
          <div>Truck No: ${txs[0]?.transportTruckNo || ''}</div>
          <div>Dispatch Date: ${txs[0]?.transportDispatchDate || ''}</div>
        </div>
        <div>
          <div><strong>Payment Terms:</strong></div>
          <div>Commission Agent: ${txs[0]?.paymentCommissionAgent || ''}</div>
          <div>Advance: ₹${(txs[0]?.paymentAdvance||0).toLocaleString('en-IN')}</div>
          <div>Balance Due: ₹${(txs[0]?.paymentBalanceDue||0).toLocaleString('en-IN')}</div>
        </div>
      </div>
      <div style="text-align: center; margin-top: 30px; font-size: 11px; color: #94a3b8;">
        <p>Generated on ${new Date().toLocaleString()}</p>
        <p>Sopore Mandi Digital Khata System</p>
      </div>
    </div>
  `;

  preview.innerHTML = billHtml;
  modal.classList.remove('hidden');
  modal.classList.add('active');

  // Set up print handler
  document.getElementById('printBillBtn').onclick = () => {
    const win = window.open('', '_blank');
    win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Sopore Mandi - Bill</title>${billHtml.replace('<div style="position: relative; background: white; padding: 40px;">', '<div style="position: relative; background: white; padding: 40px; max-width: 800px; margin: 0 auto;">')}</body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 250);
  };

  // WhatsApp share handler
  const shareBtn = document.getElementById('shareBillWhatsApp');
  if (shareBtn) shareBtn.onclick = () => {
    const tx = txs[0];
    if (!tx) { alert('No transactions to share.'); return; }
    const buyer = (prefs.profile?.name||'');
    const partyLabel = type==='customer' ? 'Customer' : 'Grower';
    const lines = [
      'Bill from Sopore Mandi Digital Khata',
      '',
      `Buyer: ${buyer}`,
      `${partyLabel}: ${account.name}`,
      `Variety: ${tx.variety}`,
      `Boxes: ${tx.boxes}`,
      `Rate: ₹${tx.rate}`,
      `Total: ₹${tx.total}`,
      `Date: ${tx.date}`,
      `Invoice: ${tx.invoiceNo||''}`,
    ];
    const msg = encodeURIComponent(lines.join('\n'));
    const rawPhone = (prefs.profile?.phone||'').replace(/\D/g,'');
    const phone = rawPhone && rawPhone.length>=10 ? rawPhone : '';
    const url = phone ? `https://wa.me/${phone}?text=${msg}` : `https://wa.me/?text=${msg}`;
    window.open(url, '_blank');
  };

  // Mark as printed
  document.getElementById('markPrintedBtn').onclick = () => {
    txs.forEach(tx => {
      tx.paymentStatus = type === 'grower' ? 'paid' : 'received';
    });
    if (type === 'grower') saveGrowers(); else saveCustomers();
    alert('All transactions marked as ' + (type === 'grower' ? 'paid' : 'received'));
    modal.classList.remove('active');
    if (type === 'grower' && currentViewingGrower) viewGrowerAccount(currentViewingGrower.id);
    if (type === 'customer' && currentViewingCustomer) viewCustomerAccount(currentViewingCustomer.id);
    updateDashboard();
    renderKhata();
  };

  document.getElementById('closeBillPreview').onclick = () => {
    modal.classList.remove('active');
    modal.classList.add('hidden');
  };
}

// ========== BILL PDF AND XLSX EXPORT ========== 
document.addEventListener('DOMContentLoaded', function() {
  // PDF export for bill preview
  const pdfBtn = document.getElementById('exportBillPDF');
  if (pdfBtn) pdfBtn.onclick = function() {
    const previewDiv = document.getElementById('billPreviewContent');
    if (!window.jspdf && !window.jsPDF) {
      alert('PDF export requires jsPDF (add via CDN).');
      return;
    }
    // Use html2canvas + jsPDF or jsPDF with html plugin
    const doc = new (window.jspdf||window.jsPDF)();
    doc.html(previewDiv, {
      callback: function (pdf) { pdf.save('bill.pdf'); },
      x: 10, y: 10, width: 180, windowWidth: previewDiv.scrollWidth
    });
  };
  // Excel export for bill preview
  const xlsxBtn = document.getElementById('exportBillXLSX');
  if (xlsxBtn) xlsxBtn.onclick = function() {
    if (!window.XLSX) {
      alert('Excel export requires SheetJS (add via CDN).');
      return;
    }
    // Find only the first table in preview
    let billTable = previewDiv.querySelector('table');
    if (!billTable) { alert('No bill table to export.'); return; }
    let wb = window.XLSX.utils.table_to_book(billTable, { sheet:'Bill' });
    window.XLSX.writeFile(wb, 'bill.xlsx');
  };
});

// ========== KHATA ENHANCEMENTS ==========
document.getElementById('markAllPaidGrowers')?.addEventListener('click', () => {
  if (!confirm('Mark ALL growers as paid? This will mark all pending purchase transactions as paid.')) return;
  growers.forEach(g => {
    (g.transactions || []).forEach(tx => {
      if (tx.paymentStatus === 'due') tx.paymentStatus = 'paid';
    });
  });
  saveGrowers();
  renderKhata();
  updateDashboard();
});

document.getElementById('markAllReceivedCustomers')?.addEventListener('click', () => {
  if (!confirm('Mark ALL customers as received? This will mark all pending sale transactions as received.')) return;
  customers.forEach(c => {
    (c.transactions || []).forEach(tx => {
      if (tx.paymentStatus === 'pending') tx.paymentStatus = 'received';
    });
  });
  saveCustomers();
  renderKhata();
  updateDashboard();
});

// Export Khata to CSV
function exportKhataCSV() {
  const growersKhata = [];
  const customersKhata = [];
  growers.forEach(g => {
    const pending = (g.transactions || []).filter(tx => tx.paymentStatus === 'due').reduce((sum, tx) => sum + tx.total, 0);
    if (pending > 0) growersKhata.push({ type: 'Grower', name: g.name, amount: pending });
  });
  customers.forEach(c => {
    const pending = (c.transactions || []).filter(tx => tx.paymentStatus === 'pending').reduce((sum, tx) => sum + tx.total, 0);
    if (pending > 0) customersKhata.push({ type: 'Customer', name: c.name, amount: pending });
  });
  
  const csv = [
    'Type,Name,Pending Amount',
    ...growersKhata.map(x => `Grower,${x.name},${x.amount}`),
    ...customersKhata.map(x => `Customer,${x.name},${x.amount}`)
  ].join('\n');
  
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `khata-${formatDate(new Date())}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// Add export button to khata section (in DOMContentLoaded)
window.exportKhataCSV = exportKhataCSV;

// ========== AUTO-BACKUP ==========
function createBackup() {
  const backup = {
    timestamp: new Date().toISOString(),
    growers,
    customers,
    expenses,
    varieties,
    prefs
  };
  localStorage.setItem('auto_backup', JSON.stringify(backup));
}

function restoreBackup() {
  const backup = localStorage.getItem('auto_backup');
  if (!backup) {
    alert('No backup found');
    return;
  }
  if (confirm('Restore from last auto-backup? Current data will be replaced.')) {
    try {
      const data = JSON.parse(backup);
      growers = data.growers || [];
      customers = data.customers || [];
      expenses = data.expenses || [];
      varieties = data.varieties || [];
      prefs = data.prefs || prefs;
      saveGrowers();
      saveCustomers();
      saveExpenses();
      saveVarieties();
      savePrefs();
      alert('Backup restored!');
      location.reload();
    } catch (e) {
      alert('Backup restore failed');
    }
  }
}

// Auto-backup every 24 hours
setInterval(() => {
  createBackup();
  console.log('Auto-backup created');
}, 24 * 60 * 60 * 1000);

// Initial backup on load
createBackup();

// ========== FLOATING ACTION BUTTON ==========
document.getElementById('fabButton').addEventListener('click', () => {
  const menu = document.createElement('div');
  menu.style.cssText = 'position: fixed; bottom: 90px; right: 32px; background: white; border-radius: 16px; padding: 1rem; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.2); z-index: 1500; min-width: 200px;';
  menu.innerHTML = `
    <button class="btn-primary" style="width: 100%; margin-bottom: 0.5rem;" onclick="switchTab('growers'); document.body.removeChild(this.parentElement);">+ Add Grower</button>
    <button class="btn-primary" style="width: 100%; margin-bottom: 0.5rem;" onclick="switchTab('customers'); document.body.removeChild(this.parentElement);">+ Add Customer</button>
    <button class="btn-secondary" style="width: 100%;" onclick="switchTab('expenses'); document.getElementById('addExpenseBtn').click(); document.body.removeChild(this.parentElement);">+ Add Expense</button>
  `;
  document.body.appendChild(menu);
  setTimeout(() => {
    document.addEventListener('click', function closeMenu(e) {
      if (!menu.contains(e.target) && e.target.id !== 'fabButton') {
        if (menu.parentElement) menu.parentElement.removeChild(menu);
        document.removeEventListener('click', closeMenu);
      }
    });
  }, 100);
});

// ========== QUICK ADD BUTTON SHOW/HIDE ==========
function updateFABs() {
  document.getElementById('quickAddGrowerBtn').style.display = tabs.growers.section.classList.contains('active') ? '' : 'none';
  document.getElementById('quickAddCustomerBtn').style.display = tabs.customers.section.classList.contains('active') ? '' : 'none';
  document.getElementById('quickAddExpenseBtn').style.display = tabs.expenses.section.classList.contains('active') ? '' : 'none';
}
Object.values(tabs).forEach(({btn})=>btn.addEventListener('click', updateFABs));
window.addEventListener('DOMContentLoaded', updateFABs);

document.getElementById('quickAddGrowerBtn').onclick = ()=>document.getElementById('addGrowerBtn').click();
document.getElementById('quickAddCustomerBtn').onclick = ()=>document.getElementById('addCustomerBtn').click();
document.getElementById('quickAddExpenseBtn').onclick = ()=>document.getElementById('addExpenseBtn').click();

// ========== SNACKBAR/TOAST FUNCTION ============
function showSnackbar(msg, {action, actionLabel, actionCallback, duration=4200, type}={}) {
  const bar = document.getElementById('snackbar');
  bar.innerHTML = msg;
  bar.classList.add('show');
  if (action && actionCallback) {
    const btn = document.createElement('span'); btn.textContent=actionLabel||'Undo'; btn.className='snackbar-action';
    btn.onclick=()=>{ bar.classList.remove('show'); actionCallback(); };
    bar.appendChild(btn);
  }
  setTimeout(()=>bar.classList.remove('show'), duration);
}
// Example use after delete:
// showSnackbar('Transaction deleted',{action:true,actionLabel:'Undo',actionCallback:yourUndoFn});

// ========== EMPTY STATE INSERTION (GrowersList, CustomersList, ExpensesTable, KhataTables) ===========
function renderGrowersList() {
  const list = document.getElementById('growersList');
  list.innerHTML = '';
  const q = (document.getElementById('growerSearch')?.value || '').toLowerCase();
  const matching = growers.filter(g => g.name.toLowerCase().includes(q));
  if (matching.length===0) {
    list.innerHTML='<div class="empty-state"><span class="empty-state-emoji">🌾</span>No growers yet. Click <b>+</b> to add one!</div>';
    return;
  }
  matching.forEach(grower => {
    const stats = calculateGrowerStats(grower);
    const card = document.createElement('div');
    card.className = 'account-card';
    card.innerHTML = `
      <div class="account-card-header">
        <div>
          <div class="account-card-name">${grower.name}</div>
          <div class="account-card-contact">${grower.contact || 'No contact'}${grower.address ? ` · ${grower.address}` : ''}</div>
        </div>
        <div class="account-card-actions">
          <button class="icon-btn" title="Delete" onclick="deleteAccount('grower','${grower.id}')">🗑️</button>
        </div>
      </div>
      <div class="account-card-stats">
        <div class="stat-item">
          <div class="stat-label">Total Boxes</div>
          <div class="stat-value">${stats.totalBoxes}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Total Amount</div>
          <div class="stat-value">${formatCurrency(stats.totalAmount)}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Pending</div>
          <div class="stat-value">${formatCurrency(stats.pending)}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Transactions</div>
          <div class="stat-value">${(grower.transactions || []).length}</div>
        </div>
      </div>
    `;
    card.addEventListener('click', () => viewGrowerAccount(grower.id));
    list.appendChild(card);
  });

  if (growers.length === 0) {
    list.innerHTML = '<p style="text-align:center; color:#6b7d7d;">No growers added yet. Click "Add New Grower" to create one.</p>';
  }
}

function renderCustomersList() {
  const list = document.getElementById('customersList');
  list.innerHTML = '';
  const q = (document.getElementById('customerSearch')?.value || '').toLowerCase();
  const matching = customers.filter(c => c.name.toLowerCase().includes(q));
  if (matching.length===0) {
    list.innerHTML='<div class="empty-state"><span class="empty-state-emoji">👥</span>No customers yet. Click <b>+</b> to add one!</div>';
    return;
  }
  matching.forEach(customer => {
    const stats = calculateCustomerStats(customer);
    const card = document.createElement('div');
    card.className = 'account-card';
    card.innerHTML = `
      <div class="account-card-header">
        <div>
          <div class="account-card-name">${customer.name}</div>
          <div class="account-card-contact">${customer.contact || 'No contact'}${customer.address ? ` · ${customer.address}` : ''}</div>
        </div>
        <div class="account-card-actions">
          <button class="icon-btn" title="Delete" onclick="deleteAccount('customer','${customer.id}')">🗑️</button>
        </div>
      </div>
      <div class="account-card-stats">
        <div class="stat-item">
          <div class="stat-label">Total Boxes</div>
          <div class="stat-value">${stats.totalBoxes}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Total Amount</div>
          <div class="stat-value">${formatCurrency(stats.totalAmount)}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Pending</div>
          <div class="stat-value">${formatCurrency(stats.pending)}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">Transactions</div>
          <div class="stat-value">${(customer.transactions || []).length}</div>
        </div>
      </div>
    `;
    card.addEventListener('click', () => viewCustomerAccount(customer.id));
    list.appendChild(card);
  });

  if (customers.length === 0) {
    list.innerHTML = '<p style="text-align:center; color:#6b7d7d;">No customers added yet. Click "Add New Customer" to create one.</p>';
  }
}

function renderExpenses() {
  const tbody=document.querySelector('#expensesTable tbody');
  tbody.innerHTML='';
  if(expenses.length===0){
    tbody.innerHTML='<tr><td colspan="5"><div class="empty-state"><span class="empty-state-emoji">💸</span>No expenses yet. Add one via <b>+</b>.</div></td></tr>';
    return;
  }
  expenses.sort((a,b)=> new Date(b.date) - new Date(a.date)).forEach(e => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${e.date}</td><td>${e.desc}</td><td>${e.category}</td><td class="num">${formatCurrency(e.amount)}</td><td class="table-actions"><button class="btn-delete" onclick="deleteExpense('${e.id}')">Delete</button></td>`;
    tbody.appendChild(tr);
  });
}

function renderKhata() {
  const growersKhata = [];
  const customersKhata = [];

  growers.forEach(g => {
    const pending = (g.transactions || []).filter(tx => tx.paymentStatus === 'due')
      .reduce((sum, tx) => sum + tx.total, 0);
    if (pending > 0) {
      growersKhata.push({ name: g.name, amount: pending, id: g.id });
    }
  });

  customers.forEach(c => {
    const pending = (c.transactions || []).filter(tx => tx.paymentStatus === 'pending')
      .reduce((sum, tx) => sum + tx.total, 0);
    if (pending > 0) {
      customersKhata.push({ name: c.name, amount: pending, id: c.id });
    }
  });

  const q = (document.getElementById('khataSearch')?.value || '').toLowerCase();
  const growersList = document.getElementById('growersKhataList');
  growersList.innerHTML = '';
  const matchingGrowers = growersKhata.filter(x => x.name.toLowerCase().includes(q));
  if (matchingGrowers.length===0) {
    growersList.innerHTML='<div class="empty-state"><span class="empty-state-emoji">🌾</span>No growers with pending payments.</div>';
    return;
  }
  matchingGrowers.forEach(item => {
    const div = document.createElement('div');
    div.className = 'khata-item';
    div.innerHTML = `
      <div class="khata-item-info">
        <div class="khata-item-name">${item.name}</div>
        <div class="khata-item-amount">${formatCurrency(item.amount)}</div>
      </div>
      <div class="khata-item-actions">
        <button class="btn-secondary" onclick="markGrowerPaid('${item.id}')">Mark Paid</button>
      </div>
    `;
    growersList.appendChild(div);
  });

  const customersList = document.getElementById('customersKhataList');
  customersList.innerHTML = '';
  const matchingCustomers = customersKhata.filter(x => x.name.toLowerCase().includes(q));
  if (matchingCustomers.length===0) {
    customersList.innerHTML='<div class="empty-state"><span class="empty-state-emoji">👥</span>No customers with pending payments.</div>';
    return;
  }
  matchingCustomers.forEach(item => {
    const div = document.createElement('div');
    div.className = 'khata-item';
    div.innerHTML = `
      <div class="khata-item-info">
        <div class="khata-item-name">${item.name}</div>
        <div class="khata-item-amount">${formatCurrency(item.amount)}</div>
      </div>
      <div class="khata-item-actions">
        <button class="btn-secondary" onclick="markCustomerReceived('${item.id}')">Mark Received</button>
      </div>
    `;
    customersList.appendChild(div);
  });
  const dueGrowers = growersKhata.reduce((s,x)=>s+x.amount,0);
  const dueCustomers = customersKhata.reduce((s,x)=>s+x.amount,0);
  const summary = document.getElementById('khataSummary');
  summary.textContent = `Total Due to Growers: ${formatCurrency(dueGrowers)} | Pending from Customers: ${formatCurrency(dueCustomers)} | Net Balance: ${formatCurrency(dueCustomers - dueGrowers)}`;
}

// ========== MINI-TOOLTIP HOVER LOGIC ==========
document.querySelectorAll('[data-tooltip]').forEach(el=>{
  el.addEventListener('mouseenter',e=>{
    const tipId=el.getAttribute('data-tooltip'); const tt=document.getElementById(tipId);
    if(tt){const rect=el.getBoundingClientRect();tt.style.top=(rect.bottom+8)+'px';tt.style.left=(rect.left+8)+'px';tt.classList.add('show');}
  });
  el.addEventListener('mouseleave',e=>{
    const tipId=el.getAttribute('data-tooltip');const tt=document.getElementById(tipId);if(tt){tt.classList.remove('show');}
  });
});

// ========== AUTO-FOCUS FIRST INPUT ON MODAL OPEN ========== 
function autoFocusModal(modalSel) {
  const m=document.querySelector(modalSel);if(!m)return;
  let didFocus = false;
  m.addEventListener('transitionend', (e) => {
    if (e.target !== m) return; // ignore bubbling from children
    if (didFocus) return;
    const inp = m.querySelector('input,textarea,select');
    if(inp) { inp.focus(); didFocus = true; }
  });
  // reset flag when hidden
  const resetFocusFlag = () => { didFocus = false; };
  m.addEventListener('transitionstart', resetFocusFlag);
}
autoFocusModal('#addAccountModal');
autoFocusModal('#billPreviewModal');
autoFocusModal('#expenseForm');

// ========== INLINE EDITING (for rates in transaction tables) ==========
// Add double-click to edit functionality in transaction tables
// This would be called when rendering transactions

// ========== AI-ASSISTED ANALYTICS (OFFLINE) ==========
function populateAIVarietySelect() {
  const sel = document.getElementById('aiVarietySelect');
  if (!sel) return;
  sel.innerHTML = '<option value="all">All</option>' + (varieties||[]).map(v=>`<option value="${v.name}">${v.name}</option>`).join('');
}

function getRecentSales(days=30, filterVariety) {
  const cutoff = new Date(); cutoff.setDate(cutoff.getDate()-days);
  const txs = customers.flatMap(c=>c.transactions||[])
    .filter(tx => new Date(tx.date) >= cutoff && (filterVariety==='all' || !filterVariety ? true : tx.variety===filterVariety));
  return txs;
}

function suggestIdealPrice(variety) {
  const sales = getRecentSales(45, variety);
  if (sales.length===0) return { message: 'No recent sales data', price: null };
  // Weighted average by boxes
  const totalBoxes = sales.reduce((s,tx)=> s + (tx.boxes||0), 0) || 1;
  const wAvg = sales.reduce((s,tx)=> s + (tx.rate||0)*(tx.boxes||0), 0) / totalBoxes;
  // Mild adjustment by recent 7-day vs 30-day avg
  const last7 = getRecentSales(7, variety);
  const last30 = getRecentSales(30, variety);
  const avg7 = last7.length ? last7.reduce((s,tx)=>s+(tx.rate||0),0)/last7.length : wAvg;
  const avg30 = last30.length ? last30.reduce((s,tx)=>s+(tx.rate||0),0)/last30.length : wAvg;
  const trend = avg30 ? Math.max(Math.min((avg7-avg30)/avg30, 0.1), -0.1) : 0; // clamp ±10%
  const suggested = Math.round((wAvg * (1 + trend)));
  return { message: `Suggested price for ${variety==='all'?'all varieties':variety}`, price: suggested, details: { wAvg: Math.round(wAvg), trendPct: Math.round(trend*100) } };
}

function computeDailyProfitMap(days=30) {
  const map = new Map();
  const add = (date, val) => { const k = date; map.set(k, (map.get(k)||0)+val); };
  const cutoff = new Date(); cutoff.setDate(cutoff.getDate()-days);
  growers.forEach(g=> (g.transactions||[]).forEach(tx=>{ if(new Date(tx.date)>=cutoff) add(tx.date, -(tx.total||0)); }));
  customers.forEach(c=> (c.transactions||[]).forEach(tx=>{ if(new Date(tx.date)>=cutoff) add(tx.date, +(tx.total||0)); }));
  expenses.forEach(e=>{ if(new Date(e.date)>=cutoff) add(e.date, -(e.amount||0)); });
  return Array.from(map.entries()).sort((a,b)=> new Date(a[0]) - new Date(b[0]));
}

function predictNextWeekProfit() {
  const daily = computeDailyProfitMap(28);
  if (daily.length===0) return { message: 'Not enough data', profit: null };
  const values = daily.map(([_,v])=>v);
  const avg = values.reduce((s,x)=>s+x,0) / values.length;
  // simple trend using last 7 vs prior 21
  const last7 = values.slice(-7);
  const prior = values.slice(0, -7);
  const avg7 = last7.length ? last7.reduce((s,x)=>s+x,0)/last7.length : avg;
  const avgPrior = prior.length ? prior.reduce((s,x)=>s+x,0)/prior.length : avg;
  const trendAdj = avgPrior ? Math.max(Math.min((avg7-avgPrior)/Math.abs(avgPrior), 0.25), -0.25) : 0; // clamp ±25%
  const nextWeek = Math.round((avg * 7) * (1 + trendAdj));
  return { message: 'Projected profit (7 days)', profit: nextWeek, details: { dailyAvg: Math.round(avg), trendPct: Math.round(trendAdj*100) } };
}

function renderAIResult(html) {
  const box = document.getElementById('aiResults');
  if (box) box.innerHTML = html;
}

function formatINR(n){ return `₹${Number(n||0).toLocaleString('en-IN')}`; }

function handleAISuggestPrice() {
  const variety = (document.getElementById('aiVarietySelect')?.value)||'all';
  const res = suggestIdealPrice(variety);
  if (!res.price) return renderAIResult('<div>No result</div>');
  renderAIResult(`<div><strong>${res.message}:</strong> <span style="color:#0d9488; font-weight:800">${formatINR(res.price)}</span><div style="opacity:.7; font-size:.9em;">Weighted avg: ${formatINR(res.details.wAvg)} · Trend: ${res.details.trendPct}%</div></div>`);
}

function handleAIPredictProfit() {
  const res = predictNextWeekProfit();
  if (!res.profit) return renderAIResult('<div>No result</div>');
  renderAIResult(`<div><strong>${res.message}:</strong> <span style="color:#16a34a; font-weight:800">${formatINR(res.profit)}</span><div style="opacity:.7; font-size:.9em;">Daily avg: ${formatINR(res.details.dailyAvg)} · Trend: ${res.details.trendPct}%</div></div>`);
}

function runAIQuery(qRaw) {
  const q=(qRaw||'').toLowerCase().trim();
  if(!q) { renderAIResult('<div>Try: top 3 customers this month</div>'); return; }

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastWeek = new Date(); lastWeek.setDate(now.getDate()-7);

  const collect = (arr, filterFn) => arr.flatMap(x=> (x.transactions||[]).map(tx=> ({ owner:x, tx })) ).filter(({tx})=> filterFn(tx));

  // top 3 customers this month
  if (q.includes('top') && q.includes('customer') && q.includes('month')) {
    const txs = collect(customers, tx=> new Date(tx.date)>=startOfMonth);
    const totals = new Map();
    txs.forEach(({owner,tx})=> totals.set(owner.name,(totals.get(owner.name)||0)+(tx.total||0)) );
    const top = Array.from(totals.entries()).sort((a,b)=>b[1]-a[1]).slice(0,3);
    return renderAIResult(`<div><strong>Top customers (this month):</strong><ol style="margin:.5rem 0 0 .9rem;">${top.map(([n,v])=>`<li>${n} — ${formatINR(v)}</li>`).join('')}</ol></div>`);
  }

  // top 3 varieties last week
  if (q.includes('top') && q.includes('variet')) {
    const purchase = collect(growers, tx=> new Date(tx.date)>=lastWeek);
    const sale = collect(customers, tx=> new Date(tx.date)>=lastWeek);
    const byVar = new Map();
    [...purchase, ...sale].forEach(({tx})=> byVar.set(tx.variety,(byVar.get(tx.variety)||0)+(tx.boxes||0)) );
    const top = Array.from(byVar.entries()).sort((a,b)=>b[1]-a[1]).slice(0,3);
    return renderAIResult(`<div><strong>Top varieties (last 7 days):</strong><ol style="margin:.5rem 0 0 .9rem;">${top.map(([n,v])=>`<li>${n} — ${v} boxes</li>`).join('')}</ol></div>`);
  }

  // profit last month
  if (q.includes('profit') && q.includes('last month')) {
    const start = new Date(now.getFullYear(), now.getMonth()-1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    const inRange = (d)=>{ const dd=new Date(d); return dd>=start && dd<=end; };
    const sales = customers.flatMap(c=>c.transactions||[]).filter(tx=>inRange(tx.date)).reduce((s,tx)=>s+(tx.total||0),0);
    const buys = growers.flatMap(g=>g.transactions||[]).filter(tx=>inRange(tx.date)).reduce((s,tx)=>s+(tx.total||0),0);
    const exps = expenses.filter(e=>inRange(e.date)).reduce((s,e)=>s+(e.amount||0),0);
    const profit = sales - buys - exps;
    return renderAIResult(`<div><strong>Profit last month:</strong> <span style="color:#0d9488; font-weight:800">${formatINR(profit)}</span></div>`);
  }

  // pending > X
  if (q.includes('pending')) {
    const m = q.match(/(\d+[\d,]*)/);
    const thresh = m ? Number(m[1].replace(/,/g,'')) : 0;
    const pendGrow = growers.map(g=>({ name:g.name, amount:(g.transactions||[]).filter(tx=>tx.paymentStatus==='due').reduce((s,tx)=>s+(tx.total||0),0)})).filter(x=>x.amount>thresh);
    const pendCust = customers.map(c=>({ name:c.name, amount:(c.transactions||[]).filter(tx=>tx.paymentStatus==='pending').reduce((s,tx)=>s+(tx.total||0),0)})).filter(x=>x.amount>thresh);
    return renderAIResult(`<div><strong>Pending > ${formatINR(thresh)}:</strong><div style="margin-top:.4rem"><em>Growers</em><ul style="margin:.2rem 0 0 1rem;">${pendGrow.map(x=>`<li>${x.name} — ${formatINR(x.amount)}</li>`).join('')||'<li>None</li>'}</ul><em style="display:block; margin-top:.4rem">Customers</em><ul style="margin:.2rem 0 0 1rem;">${pendCust.map(x=>`<li>${x.name} — ${formatINR(x.amount)}</li>`).join('')||'<li>None</li>'}</ul></div></div>`);
  }

  renderAIResult('<div>No handler for this query yet.</div>');
}

function wireAIAnalytics() {
  populateAIVarietySelect();
  document.getElementById('aiSuggestPriceBtn')?.addEventListener('click', handleAISuggestPrice);
  document.getElementById('aiPredictProfitBtn')?.addEventListener('click', handleAIPredictProfit);
  document.getElementById('aiRunQueryBtn')?.addEventListener('click', ()=> runAIQuery(document.getElementById('aiQueryInput').value));
}
// call after DOM ready and varieties loaded

// Invoice helpers (non-breaking)
function ensureInvoiceSequence() {
  const year = new Date().getFullYear();
  const key = `invoice_seq_${year}`;
  if (!localStorage.getItem(key)) localStorage.setItem(key, '0');
  return { year, key };
}
function getNextInvoiceNumber() {
  const { year, key } = ensureInvoiceSequence();
  const seq = parseInt(localStorage.getItem(key) || '0', 10) + 1;
  localStorage.setItem(key, String(seq));
  return `INV-${year}-${String(seq).padStart(4, '0')}`;
}