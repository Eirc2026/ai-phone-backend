/**
 * AI数字员工订购系统 - 轻量后端
 * Express + JSON文件存储，无需外部数据库
 * 启动: node server.js
 * 默认端口: 3100
 */

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3100;
const DATA_DIR = path.join(__dirname, 'data');

// 确保数据目录存在
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// 中间件
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ===== JSON文件存储 =====
function loadData(name) {
  const file = path.join(DATA_DIR, name + '.json');
  try {
    if (!fs.existsSync(file)) return [];
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    console.error(`[Storage] 读取 ${name} 失败:`, e.message);
    return [];
  }
}

function saveData(name, data) {
  const file = path.join(DATA_DIR, name + '.json');
  try {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error(`[Storage] 保存 ${name} 失败:`, e.message);
  }
}

// ===== 初始化默认数据 =====
function initDefaults() {
  // 管理员
  let users = loadData('users');
  if (!users.find(u => u.role === 'admin')) {
    users.push({
      id: 'ADMIN001', phone: 'admin', password: 'admin123',
      name: '系统管理员', role: 'admin', referralCode: 'ASADMIN',
      totalCommission: 0, createdAt: new Date().toISOString()
    });
    saveData('users', users);
    console.log('[Init] 管理员已创建');
  }

  // 收款账户
  let banks = loadData('bank_accounts');
  if (banks.length === 0) {
    banks.push(
      { id: 'BA1', name: '龙粮(贵州)云科技有限公司', bank: '贵州银行遵义马家湾支行', account: '0204 8000 1500 2966 38', type: '公司账户', enabled: true, createdAt: new Date().toISOString() },
      { id: 'BA2', name: '张铫', bank: '招商银行上海张扬路支行', account: '6214 8330 4082 0766', type: '个人账户', enabled: true, createdAt: new Date().toISOString() }
    );
    saveData('bank_accounts', banks);
    console.log('[Init] 收款账户已创建');
  }
}

// ===== API路由 =====

// --- 健康检查 ---
app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString(), uptime: process.uptime() });
});

// --- 用户 ---
app.get('/api/users', (req, res) => {
  res.json(loadData('users'));
});

app.get('/api/users/:id', (req, res) => {
  const users = loadData('users');
  const user = users.find(u => u.id === req.params.id);
  res.json(user || null);
});

app.get('/api/users/phone/:phone', (req, res) => {
  const users = loadData('users');
  const user = users.find(u => u.phone === req.params.phone);
  res.json(user || null);
});

app.post('/api/users', (req, res) => {
  const users = loadData('users');
  const id = 'U' + Date.now() + Math.floor(Math.random() * 1000);
  const user = {
    id, phone: req.body.phone, password: req.body.password || '',
    name: req.body.name || ('用户' + (req.body.phone || '').slice(-4)),
    role: req.body.role || 'user',
    referrerId: req.body.referrerId || null,
    referralCode: 'AS' + Math.random().toString(36).substring(2, 8).toUpperCase(),
    agentStatus: 'none', agentType: null,
    totalReferrals: 0, totalCommission: 0,
    createdAt: new Date().toISOString(),
    ...req.body
  };
  user.id = id;
  users.push(user);
  saveData('users', users);
  res.json(user);
});

app.post('/api/users/direct', (req, res) => {
  const users = loadData('users');
  users.push(req.body);
  saveData('users', users);
  res.json(req.body);
});

app.put('/api/users/:id', (req, res) => {
  const users = loadData('users');
  const idx = users.findIndex(u => u.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'not found' });
  users[idx] = { ...users[idx], ...req.body };
  saveData('users', users);
  res.json(users[idx]);
});

// --- 订单 ---
app.get('/api/orders', (req, res) => {
  res.json(loadData('orders'));
});

app.get('/api/orders/:id', (req, res) => {
  const orders = loadData('orders');
  const order = orders.find(o => o.id === req.params.id);
  res.json(order || null);
});

app.post('/api/orders', (req, res) => {
  const orders = loadData('orders');
  const id = 'ORD' + Date.now() + Math.floor(Math.random() * 1000);
  const order = {
    id, userId: req.body.userId, type: req.body.type,
    plan: req.body.plan || 'monthly', quantity: req.body.quantity || 1,
    referrerId: req.body.referrerId || null,
    totalAmount: req.body.totalAmount, paidAmount: req.body.paidAmount || 0,
    status: 'pending',
    receiverName: req.body.receiverName || '',
    receiverPhone: req.body.receiverPhone || '',
    receiverAddress: req.body.receiverAddress || '',
    createdAt: new Date().toISOString(),
    approvedAt: null, activatedAt: null, remark: req.body.remark || ''
  };
  orders.push(order);
  saveData('orders', orders);
  res.json(order);
});

app.put('/api/orders/:id', (req, res) => {
  const orders = loadData('orders');
  const idx = orders.findIndex(o => o.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'not found' });
  orders[idx] = { ...orders[idx], ...req.body };
  saveData('orders', orders);
  res.json(orders[idx]);
});

// --- 佣金 ---
app.get('/api/commissions', (req, res) => {
  res.json(loadData('commissions'));
});

app.post('/api/commissions', (req, res) => {
  const commissions = loadData('commissions');
  const id = 'COM' + Date.now() + Math.floor(Math.random() * 1000);
  const commission = {
    id, orderId: req.body.orderId, userId: req.body.userId,
    fromUserId: req.body.fromUserId || '', type: req.body.type,
    amount: req.body.amount, status: 'pending',
    desc: req.body.desc || '',
    createdAt: new Date().toISOString(), paidAt: null
  };
  commissions.push(commission);
  saveData('commissions', commissions);

  // 更新用户累计佣金
  const users = loadData('users');
  const uidx = users.findIndex(u => u.id === req.body.userId);
  if (uidx >= 0) {
    users[uidx].totalCommission = (users[uidx].totalCommission || 0) + req.body.amount;
    saveData('users', users);
  }
  res.json(commission);
});

app.put('/api/commissions/:id', (req, res) => {
  const commissions = loadData('commissions');
  const idx = commissions.findIndex(c => c.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'not found' });
  commissions[idx] = { ...commissions[idx], ...req.body };
  saveData('commissions', commissions);
  res.json(commissions[idx]);
});

// --- 收款账户 ---
app.get('/api/bank-accounts', (req, res) => {
  res.json(loadData('bank_accounts'));
});

app.post('/api/bank-accounts', (req, res) => {
  const accounts = loadData('bank_accounts');
  const id = 'BA' + Date.now();
  const account = {
    id, name: req.body.name || '', bank: req.body.bank || '',
    account: req.body.account || '', type: req.body.type || '个人账户',
    enabled: req.body.enabled !== false, createdAt: new Date().toISOString()
  };
  accounts.push(account);
  saveData('bank_accounts', accounts);
  res.json(account);
});

app.put('/api/bank-accounts/:id', (req, res) => {
  const accounts = loadData('bank_accounts');
  const idx = accounts.findIndex(a => a.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'not found' });
  accounts[idx] = { ...accounts[idx], ...req.body };
  saveData('bank_accounts', accounts);
  res.json(accounts[idx]);
});

app.delete('/api/bank-accounts/:id', (req, res) => {
  let accounts = loadData('bank_accounts');
  accounts = accounts.filter(a => a.id !== req.params.id);
  saveData('bank_accounts', accounts);
  res.json({ ok: true });
});

// --- 合同 ---
app.get('/api/contracts', (req, res) => {
  res.json(loadData('contracts'));
});

app.get('/api/contracts/:id', (req, res) => {
  const contracts = loadData('contracts');
  const contract = contracts.find(c => c.id === req.params.id || c.contractNo === req.params.id);
  res.json(contract || null);
});

app.post('/api/contracts', (req, res) => {
  const contracts = loadData('contracts');
  const id = req.body.contractNo || ('CT' + Date.now());
  const contract = {
    id,
    contractNo: req.body.contractNo || id,
    signDate: req.body.signDate || '',
    signPlace: req.body.signPlace || '',
    partyA: req.body.partyA || {},
    partyB: req.body.partyB || {},
    deliveryInfo: req.body.deliveryInfo || null,
    submittedAt: req.body.submittedAt || new Date().toISOString(),
    version: req.body.version || 'v1'
  };
  contracts.push(contract);
  saveData('contracts', contracts);
  console.log(`[Contract] 新合同提交: ${id}`);
  res.json(contract);
});

app.delete('/api/contracts/:id', (req, res) => {
  let contracts = loadData('contracts');
  contracts = contracts.filter(c => c.id !== req.params.id);
  saveData('contracts', contracts);
  res.json({ ok: true });
});

// --- 订单状态变更 ---
app.patch('/api/orders/:id/status', (req, res) => {
  const orders = loadData('orders');
  const idx = orders.findIndex(o => o.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'not found' });
  const validStatus = ['pending', 'active', 'cancelled', 'completed'];
  const newStatus = req.body.status;
  if (!validStatus.includes(newStatus)) return res.status(400).json({ error: 'invalid status' });
  orders[idx].status = newStatus;
  if (newStatus === 'active' && !orders[idx].activatedAt) orders[idx].activatedAt = new Date().toISOString();
  if (newStatus === 'active' && !orders[idx].approvedAt) orders[idx].approvedAt = new Date().toISOString();
  saveData('orders', orders);
  res.json(orders[idx]);
});

// --- 佣金状态变更 ---
app.patch('/api/commissions/:id/status', (req, res) => {
  const commissions = loadData('commissions');
  const idx = commissions.findIndex(c => c.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'not found' });
  commissions[idx].status = req.body.status;
  if (req.body.status === 'paid') commissions[idx].paidAt = new Date().toISOString();
  else commissions[idx].paidAt = null;
  saveData('commissions', commissions);
  // 重新计算用户累计佣金
  if (req.body.status === 'paid') {
    const users = loadData('users');
    const uidx = users.findIndex(u => u.id === commissions[idx].userId);
    if (uidx >= 0) {
      users[uidx].totalCommission = commissions
        .filter(c => c.userId === users[uidx].id && c.status === 'paid')
        .reduce((s, c) => s + c.amount, 0);
      saveData('users', users);
    }
  }
  res.json(commissions[idx]);
});

// --- 用户代理审批 ---
app.patch('/api/users/:id/agent', (req, res) => {
  const users = loadData('users');
  const idx = users.findIndex(u => u.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'not found' });
  users[idx].role = req.body.approved ? 'agent' : 'user';
  users[idx].agentStatus = req.body.approved ? 'approved' : 'none';
  users[idx].agentType = req.body.approved ? (req.body.agentType || 'rent') : null;
  if (req.body.approved && !users[idx].approvedAt) users[idx].approvedAt = new Date().toISOString();
  saveData('users', users);
  res.json(users[idx]);
});

// --- 统计 ---
app.get('/api/stats', (req, res) => {
  const users = loadData('users');
  const orders = loadData('orders');
  const commissions = loadData('commissions');
  const contracts = loadData('contracts');
  const normalUsers = users.filter(u => u.role !== 'admin');
  const rentOrders = orders.filter(o => o.type === 'rent');
  const buyOrders = orders.filter(o => o.type === 'buy');
  const activeOrders = orders.filter(o => o.status === 'active');
  const pendingOrders = orders.filter(o => o.status === 'pending');
  const agents = normalUsers.filter(u => u.role === 'agent' || u.agentStatus === 'approved');
  const totalPaid = commissions.filter(c => c.status === 'paid').reduce((s, c) => s + c.amount, 0);
  const totalPending = commissions.filter(c => c.status === 'pending').reduce((s, c) => s + c.amount, 0);

  res.json({
    totalUsers: normalUsers.length,
    totalOrders: orders.length,
    rentOrders: rentOrders.length,
    buyOrders: buyOrders.length,
    activeOrders: activeOrders.length,
    pendingOrders: pendingOrders.length,
    totalAgents: agents.length,
    totalRevenue: orders.reduce((s, o) => s + (o.paidAmount || 0), 0),
    totalCommission: totalPaid + totalPending,
    paidCommission: totalPaid,
    pendingCommission: totalPending,
    totalContracts: contracts.length
  });
});

// --- 初始化 ---
app.post('/api/init', (req, res) => {
  initDefaults();
  res.json({ ok: true, message: '默认数据已初始化' });
});

// --- 重置 ---
app.post('/api/reset', (req, res) => {
  saveData('users', []);
  saveData('orders', []);
  saveData('commissions', []);
  saveData('bank_accounts', []);
  saveData('contracts', []);
  initDefaults();
  res.json({ ok: true, message: '数据已重置' });
});

// ===== 管理面板 =====
app.get('/', (req, res) => {
  res.send(getAdminHTML());
});

app.get('/admin', (req, res) => {
  res.send(getAdminHTML());
});

function getAdminHTML() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AI数字员工 - 管理后台</title>
<style>
*{margin:0;padding:0;box-sizing:border-box;}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#0d1117;color:#e0e0e0;min-height:100vh;}
:root{--blue:#58a6ff;--green:#3fb950;--yellow:#d29922;--red:#f85149;--bg:#0d1117;--card:#161b22;--border:#30363d;--hover:#1f2630;}
.header{background:linear-gradient(135deg,#1a1f2e,#0d1117);padding:14px 20px;border-bottom:1px solid #30363d;position:sticky;top:0;z-index:100;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;}
.header h1{font-size:16px;color:#58a6ff;display:flex;align-items:center;gap:8px;}
.header .dot{width:8px;height:8px;border-radius:50%;background:#3fb950;animation:pulse 2s infinite;display:inline-block;}
.header .info{font-size:12px;color:#8b949e;}
@keyframes pulse{0%,100%{opacity:1;}50%{opacity:.4;}}
.tabs{display:flex;gap:0;background:#161b22;border-bottom:1px solid #30363d;padding:0 12px;overflow-x:auto;}
.tab{padding:12px 16px;cursor:pointer;color:#8b949e;font-size:13px;white-space:nowrap;border-bottom:2px solid transparent;transition:all .2s;}
.tab.active{color:#58a6ff;border-bottom-color:#58a6ff;}
.tab:hover{color:#e0e0e0;}
.content{padding:14px;max-width:1000px;margin:0 auto;}
/* Stats */
.stats-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;margin-bottom:16px;}
.stat-box{background:var(--card);border:1px solid var(--border);border-radius:8px;padding:14px;text-align:center;position:relative;overflow:hidden;}
.stat-box::before{content:'';position:absolute;top:0;left:0;width:3px;height:100%;background:var(--blue);}
.stat-box.green::before{background:var(--green);}
.stat-box.yellow::before{background:var(--yellow);}
.stat-box.red::before{background:var(--red);}
.stat-box .num{font-size:22px;font-weight:700;color:#58a6ff;}
.stat-box.green .num{color:var(--green);}
.stat-box.yellow .num{color:var(--yellow);}
.stat-box.red .num{color:var(--red);}
.stat-box .label{font-size:11px;color:#8b949e;margin-top:4px;}
/* Toolbar */
.toolbar{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;align-items:center;}
.search-box{flex:1;min-width:160px;padding:8px 12px;background:var(--card);border:1px solid var(--border);border-radius:6px;color:#e0e0e0;font-size:13px;outline:none;}
.search-box:focus{border-color:var(--blue);}
.filter-pill{padding:5px 12px;border-radius:14px;font-size:12px;cursor:pointer;border:1px solid var(--border);background:var(--card);color:#8b949e;transition:all .2s;}
.filter-pill.active{background:rgba(88,166,255,.15);border-color:var(--blue);color:var(--blue);}
.filter-pill:hover{color:#e0e0e0;}
/* List */
.list-item{background:var(--card);border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:8px;transition:all .15s;}
.list-item:hover{border-color:rgba(88,166,255,.4);background:var(--hover);}
.list-item .top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;}
.list-item .id{color:var(--blue);font-size:13px;font-weight:600;}
.list-item .time{color:#8b949e;font-size:11px;white-space:nowrap;}
.list-item .info{color:#8b949e;font-size:12px;margin-top:6px;line-height:1.5;}
.list-item .actions{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;}
/* Badges */
.badge{padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;white-space:nowrap;}
.badge-pending{background:#3d2b00;color:#d29922;}
.badge-active,.badge-paid{background:#0d2818;color:#3fb950;}
.badge-cancelled,.badge-unpaid{background:#2d0a0a;color:#f85149;}
.badge-agent{background:#0d2818;color:#3fb950;}
.badge-user{background:#1c2530;color:#58a6ff;}
/* Buttons */
.btn{padding:5px 12px;border:none;border-radius:5px;cursor:pointer;font-size:12px;font-weight:600;transition:all .15s;}
.btn-green{background:#238636;color:#fff;}
.btn-green:hover{background:#2ea043;}
.btn-yellow{background:#9e6a03;color:#fff;}
.btn-yellow:hover{background:#bb8009;}
.btn-red{background:#da3633;color:#fff;}
.btn-red:hover{background:#f85149;}
.btn-blue{background:#1f6feb;color:#fff;}
.btn-blue:hover{background:#388bfd;}
.btn-sm{padding:4px 10px;font-size:11px;}
.btn:disabled{opacity:.4;cursor:not-allowed;}
/* Modal */
.overlay{position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:200;display:none;align-items:center;justify-content:center;padding:16px;}
.overlay.show{display:flex;}
.modal{background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:20px;max-width:480px;width:100%;max-height:85vh;overflow-y:auto;}
.modal h3{color:var(--blue);margin-bottom:14px;font-size:15px;display:flex;justify-content:space-between;align-items:center;}
.modal .kv{display:flex;padding:7px 0;border-bottom:1px solid #21262d;gap:8px;}
.modal .k{color:#8b949e;width:90px;flex-shrink:0;font-size:12px;}
.modal .v{color:#e0e0e0;font-size:13px;word-break:break-all;flex:1;}
.modal .v.highlight{color:var(--green);font-weight:600;}
.modal .close-btn{margin-top:16px;width:100%;padding:10px;background:#21262d;border:1px solid var(--border);color:#e0e0e0;border-radius:6px;cursor:pointer;font-size:13px;}
.modal .close-btn:hover{background:#30363d;}
/* Form */
.form-group{margin-bottom:12px;}
.form-group label{display:block;font-size:12px;color:#8b949e;margin-bottom:4px;}
.form-group input,.form-group select{width:100%;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-radius:6px;color:#e0e0e0;font-size:13px;outline:none;}
.form-group input:focus,.form-group select:focus{border-color:var(--blue);}
.form-row{display:flex;gap:10px;}
.form-row .form-group{flex:1;}
/* Section title */
.sec-title{font-size:13px;color:#8b949e;margin:16px 0 8px;font-weight:600;}
/* Recent activity */
.activity{display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid #21262d;font-size:12px;}
.activity .a-icon{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;}
.activity .a-icon.order{background:rgba(88,166,255,.15);}
.activity .a-icon.contract{background:rgba(63,185,80,.15);}
.activity .a-icon.user{background:rgba(210,153,34,.15);}
.activity .a-text{flex:1;color:#8b949e;}
.activity .a-text b{color:#e0e0e0;font-weight:600;}
.activity .a-time{color:#484f58;font-size:11px;white-space:nowrap;}
/* Empty */
.empty{text-align:center;padding:40px;color:#484f58;font-size:14px;}
/* Toast */
.toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#238636;color:#fff;padding:10px 20px;border-radius:8px;font-size:13px;z-index:300;opacity:0;transition:opacity .3s;}
.toast.show{opacity:1;}
/* Responsive */
@media(max-width:600px){
  .header h1{font-size:14px;}
  .stat-box .num{font-size:18px;}
  .content{padding:10px;}
}
</style>
</head>
<body>
<div class="header">
  <h1><span class="dot"></span> AI数字员工 管理后台</h1>
  <span class="info" id="syncTime"></span>
</div>
<div class="tabs">
  <div class="tab active" data-tab="dashboard">📊 概览</div>
  <div class="tab" data-tab="orders">📦 订单</div>
  <div class="tab" data-tab="contracts">📄 合同</div>
  <div class="tab" data-tab="users">👤 用户</div>
  <div class="tab" data-tab="commissions">💰 佣金</div>
  <div class="tab" data-tab="banks">🏦 收款</div>
</div>
<div class="content" id="content"></div>
<div class="overlay" id="overlay"><div class="modal" id="modal"></div></div>
<div class="toast" id="toast"></div>

<script>
const API = location.origin + '/api';
let currentTab = 'dashboard';
let dataCache = {};
let filterStatus = 'all';
let searchTerm = '';

async function api(path, method, body) {
  const opts = { method: method||'GET', headers: {'Content-Type':'application/json'} };
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(API + path, opts);
  return r.json();
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2000);
}

function fmtTime(t) {
  if (!t) return '';
  const d = new Date(t);
  const now = new Date();
  const diff = (now - d) / 1000;
  if (diff < 60) return '刚刚';
  if (diff < 3600) return Math.floor(diff/60) + '分钟前';
  if (diff < 86400) return Math.floor(diff/3600) + '小时前';
  return d.toLocaleDateString('zh-CN', {month:'2-digit',day:'2-digit'}) + ' ' + d.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
}

function fmtMoney(n) { return '\\u00a5' + (Number(n)||0).toLocaleString(); }

// ===== Dashboard =====
async function loadDashboard() {
  const c = document.getElementById('content');
  c.innerHTML = '<div class="empty">加载中...</div>';
  const [stats, orders, contracts, users, commissions] = await Promise.all([
    api('/stats'), api('/orders'), api('/contracts'), api('/users'), api('/commissions')
  ]);
  dataCache = { orders, contracts, users: users.filter(u=>u.role!=='admin'), commissions };
  document.getElementById('syncTime').textContent = '更新: ' + new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});

  const recentOrders = [...orders].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).slice(0,4);
  const recentContracts = [...contracts].sort((a,b)=>new Date(b.submittedAt)-new Date(a.submittedAt)).slice(0,4);
  const activities = [
    ...recentOrders.map(o => ({icon:'order', text:'<b>'+({rent:'租用',buy:'买断'}[o.type]||o.type)+'</b>订单 '+(o.receiverName||''), time:o.createdAt, type:'order'})),
    ...recentContracts.map(c2 => ({icon:'contract', text:'合同 <b>'+(c2.partyB?.name||c2.contractNo||'')+'</b> 提交', time:c2.submittedAt, type:'contract'})),
  ].sort((a,b)=>new Date(b.time)-new Date(a.time)).slice(0,8);

  c.innerHTML = \`
    <div class="stats-grid">
      <div class="stat-box green"><div class="num">\${stats.totalUsers}</div><div class="label">注册用户</div></div>
      <div class="stat-box"><div class="num">\${stats.totalOrders}</div><div class="label">总订单</div></div>
      <div class="stat-box yellow"><div class="num">\${stats.pendingOrders}</div><div class="label">待审核</div></div>
      <div class="stat-box green"><div class="num">\${stats.activeOrders}</div><div class="label">已激活</div></div>
      <div class="stat-box"><div class="num">\${stats.totalContracts}</div><div class="label">合同数</div></div>
      <div class="stat-box green"><div class="num">\${stats.totalAgents}</div><div class="label">代理商</div></div>
    </div>
    <div class="stats-grid">
      <div class="stat-box green"><div class="num">\${fmtMoney(stats.totalRevenue)}</div><div class="label">总收入</div></div>
      <div class="stat-box yellow"><div class="num">\${fmtMoney(stats.pendingCommission)}</div><div class="label">待付佣金</div></div>
      <div class="stat-box green"><div class="num">\${fmtMoney(stats.paidCommission)}</div><div class="label">已付佣金</div></div>
    </div>
    <div class="sec-title">最近活动</div>
    \${activities.length ? activities.map(a => \`
      <div class="activity">
        <div class="a-icon \${a.icon}">\${a.type==='order'?'\\u{1F4E6}':'\\u{1F4C4}'}</div>
        <div class="a-text">\${a.text}</div>
        <div class="a-time">\${fmtTime(a.time)}</div>
      </div>\`).join('') : '<div class="empty">暂无活动</div>'}
    <div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-blue btn-sm" onclick="switchTab('orders')">查看全部订单</button>
      <button class="btn btn-blue btn-sm" onclick="switchTab('contracts')">查看全部合同</button>
      <button class="btn btn-blue btn-sm" onclick="switchTab('commissions')">佣金管理</button>
    </div>
  \`;
}

// ===== Orders =====
async function loadOrders() {
  const c = document.getElementById('content');
  const orders = dataCache.orders || await api('/orders');
  dataCache.orders = orders;

  const filtered = orders.filter(o => {
    if (filterStatus !== 'all' && o.status !== filterStatus) return false;
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      return (o.id||'').toLowerCase().includes(s) ||
             (o.receiverName||'').toLowerCase().includes(s) ||
             (o.receiverPhone||'').toLowerCase().includes(s) ||
             (o.userId||'').toLowerCase().includes(s);
    }
    return true;
  }).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));

  const statusCounts = {all:orders.length, pending:0, active:0, cancelled:0};
  orders.forEach(o => { if(statusCounts[o.status]!==undefined) statusCounts[o.status]++; });

  c.innerHTML = \`
    <div class="toolbar">
      <input class="search-box" placeholder="搜索订单号/姓名/手机..." oninput="searchTerm=this.value;loadOrders()" value="\${searchTerm}">
    </div>
    <div class="toolbar">
      <span class="filter-pill \${filterStatus==='all'?'active':''}" onclick="filterStatus='all';loadOrders()">全部 \${statusCounts.all}</span>
      <span class="filter-pill \${filterStatus==='pending'?'active':''}" onclick="filterStatus='pending';loadOrders()">待审核 \${statusCounts.pending}</span>
      <span class="filter-pill \${filterStatus==='active'?'active':''}" onclick="filterStatus='active';loadOrders()">已激活 \${statusCounts.active}</span>
      <span class="filter-pill \${filterStatus==='cancelled'?'active':''}" onclick="filterStatus='cancelled';loadOrders()">已取消 \${statusCounts.cancelled}</span>
    </div>
    <div id="orderList"></div>
  \`;

  const list = document.getElementById('orderList');
  if (!filtered.length) { list.innerHTML = '<div class="empty">暂无订单</div>'; return; }

  list.innerHTML = filtered.map(o => {
    const stMap = {pending:'待审核',active:'已激活',cancelled:'已取消',completed:'已完成'};
    const typeMap = {rent:'租用',buy:'买断'};
    return \`
    <div class="list-item">
      <div class="top">
        <div>
          <span class="id">\${o.id}</span>
          <span class="badge badge-\${o.status}" style="margin-left:6px;">\${stMap[o.status]||o.status}</span>
        </div>
        <span class="time">\${fmtTime(o.createdAt)}</span>
      </div>
      <div class="info">
        \${typeMap[o.type]||o.type} \\u00d7\${o.quantity||1}台 | 金额:\${fmtMoney(o.totalAmount)} | 已付:\${fmtMoney(o.paidAmount||0)}<br>
        收货人:\${o.receiverName||'未填'} \${o.receiverPhone||''} \${o.receiverAddress?(' | '+o.receiverAddress):''}
      </div>
      <div class="actions">
        <button class="btn btn-blue btn-sm" onclick="showOrder('\${o.id}')">详情</button>
        \${o.status==='pending' ? \`<button class="btn btn-green btn-sm" onclick="orderAction('\${o.id}','active')">\\u2705 审核通过</button>\` : ''}
        \${o.status==='pending' ? \`<button class="btn btn-red btn-sm" onclick="orderAction('\${o.id}','cancelled')">\\u274C 取消订单</button>\` : ''}
        \${o.status==='active' ? \`<button class="btn btn-yellow btn-sm" onclick="orderAction('\${o.id}','completed')">标记完成</button>\` : ''}
      </div>
    </div>\`;
  }).join('');
}

async function orderAction(id, status) {
  const labels = {active:'审核通过并激活', cancelled:'取消', completed:'标记完成'};
  if (!confirm('确认' + (labels[status]||status) + '？')) return;
  await api('/orders/' + id + '/status', 'PATCH', {status});
  toast('操作成功');
  dataCache.orders = null;
  loadOrders();
}

function showOrder(id) {
  const o = (dataCache.orders||[]).find(x=>x.id===id);
  if (!o) return;
  const stMap = {pending:'待审核',active:'已激活',cancelled:'已取消',completed:'已完成'};
  const typeMap = {rent:'租用',buy:'买断'};
  showModal('订单详情 ' + o.id, \`
    <div class="kv"><div class="k">订单类型</div><div class="v">\${typeMap[o.type]||o.type} \\u00d7\${o.quantity||1}台</div></div>
    <div class="kv"><div class="k">套餐</div><div class="v">\${o.plan==='monthly'?'月租':'买断'}</div></div>
    <div class="kv"><div class="k">状态</div><div class="v"><span class="badge badge-\${o.status}">\${stMap[o.status]||o.status}</span></div></div>
    <div class="kv"><div class="k">总金额</div><div class="v highlight">\${fmtMoney(o.totalAmount)}</div></div>
    <div class="kv"><div class="k">已付金额</div><div class="v">\${fmtMoney(o.paidAmount||0)}</div></div>
    <div class="kv"><div class="k">推荐人ID</div><div class="v">\${o.referrerId||'无'}</div></div>
    <div class="kv"><div class="k">收货人</div><div class="v">\${o.receiverName||'未填'}</div></div>
    <div class="kv"><div class="k">手机</div><div class="v">\${o.receiverPhone||'未填'}</div></div>
    <div class="kv"><div class="k">地址</div><div class="v">\${o.receiverAddress||'未填'}</div></div>
    <div class="kv"><div class="k">创建时间</div><div class="v">\${fmtTime(o.createdAt)}</div></div>
    <div class="kv"><div class="k">审核时间</div><div class="v">\${o.approvedAt?fmtTime(o.approvedAt):'未审核'}</div></div>
    <div class="kv"><div class="k">激活时间</div><div class="v">\${o.activatedAt?fmtTime(o.activatedAt):'未激活'}</div></div>
    <div class="kv"><div class="k">备注</div><div class="v">\${o.remark||'无'}</div></div>
  \`);
}

// ===== Contracts =====
async function loadContracts() {
  const c = document.getElementById('content');
  const contracts = dataCache.contracts || await api('/contracts');
  dataCache.contracts = contracts;

  const filtered = contracts.filter(ct => {
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      return (ct.contractNo||ct.id||'').toLowerCase().includes(s) ||
             (ct.partyB?.name||'').toLowerCase().includes(s) ||
             (ct.partyB?.phone||'').toLowerCase().includes(s) ||
             (ct.partyA?.name||'').toLowerCase().includes(s);
    }
    return true;
  }).sort((a,b)=>new Date(b.submittedAt)-new Date(a.submittedAt));

  c.innerHTML = \`
    <div class="toolbar">
      <input class="search-box" placeholder="搜索合同号/姓名/手机..." oninput="searchTerm=this.value;loadContracts()" value="\${searchTerm}">
    </div>
    <div id="contractList"></div>
  \`;

  const list = document.getElementById('contractList');
  if (!filtered.length) { list.innerHTML = '<div class="empty">暂无合同</div>'; return; }

  list.innerHTML = filtered.map(ct => \`
    <div class="list-item">
      <div class="top">
        <div><span class="id">\${ct.contractNo||ct.id}</span></div>
        <span class="time">\${fmtTime(ct.submittedAt)}</span>
      </div>
      <div class="info">
        甲方:\${ct.partyA?.name||'—'} | 乙方:\${ct.partyB?.name||'未填'} \${ct.partyB?.phone||''}<br>
        签署日期:\${ct.signDate||'未填'} | 版本:\${ct.version||'v1'}
      </div>
      <div class="actions">
        <button class="btn btn-blue btn-sm" onclick="showContract('\${ct.id}')">查看详情</button>
        <button class="btn btn-red btn-sm" onclick="delContract('\${ct.id}')">删除</button>
      </div>
    </div>
  \`).join('');
}

function showContract(id) {
  const ct = (dataCache.contracts||[]).find(x=>x.id===id);
  if (!ct) return;
  const pa = ct.partyA||{}, pb = ct.partyB||{}, di = ct.deliveryInfo||{};
  showModal('合同详情 ' + (ct.contractNo||ct.id), \`
    <div class="sec-title">合同信息</div>
    <div class="kv"><div class="k">合同编号</div><div class="v highlight">\${ct.contractNo||ct.id}</div></div>
    <div class="kv"><div class="k">签署日期</div><div class="v">\${ct.signDate||'未填'}</div></div>
    <div class="kv"><div class="k">签署地点</div><div class="v">\${ct.signPlace||'未填'}</div></div>
    <div class="kv"><div class="k">提交时间</div><div class="v">\${fmtTime(ct.submittedAt)}</div></div>
    <div class="sec-title">甲方</div>
    <div class="kv"><div class="k">公司</div><div class="v">\${pa.name||'—'}</div></div>
    <div class="kv"><div class="k">电话</div><div class="v">\${pa.phone||'—'}</div></div>
    <div class="kv"><div class="k">对接人</div><div class="v">\${pa.contact||'—'}</div></div>
    <div class="sec-title">乙方</div>
    <div class="kv"><div class="k">姓名</div><div class="v">\${pb.name||'未填'}</div></div>
    <div class="kv"><div class="k">身份证</div><div class="v">\${pb.idCard||'未填'}</div></div>
    <div class="kv"><div class="k">电话</div><div class="v">\${pb.phone||'未填'}</div></div>
    <div class="kv"><div class="k">通讯地址</div><div class="v">\${pb.address||'未填'}</div></div>
    <div class="kv"><div class="k">经营地址</div><div class="v">\${pb.businessAddress||'未填'}</div></div>
    \${di && di.brand ? \`
    <div class="sec-title">设备信息</div>
    <div class="kv"><div class="k">品牌型号</div><div class="v">\${di.brand||'—'} \${di.model||''}</div></div>
    <div class="kv"><div class="k">颜色</div><div class="v">\${di.color||'—'}</div></div>
    <div class="kv"><div class="k">IMEI</div><div class="v">\${di.imei||'—'}</div></div>
    \` : ''}
  \`);
}

async function delContract(id) {
  if (!confirm('确认删除此合同？此操作不可撤销！')) return;
  await api('/contracts/' + id, 'DELETE');
  toast('已删除');
  dataCache.contracts = null;
  loadContracts();
}

// ===== Users =====
async function loadUsers() {
  const c = document.getElementById('content');
  const users = (dataCache.users) || (await api('/users')).filter(u=>u.role!=='admin');
  dataCache.users = users;

  const filtered = users.filter(u => {
    if (filterStatus !== 'all') {
      if (filterStatus === 'agent' && u.role !== 'agent') return false;
      if (filterStatus === 'user' && u.role === 'agent') return false;
    }
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      return (u.name||'').toLowerCase().includes(s) ||
             (u.phone||'').toLowerCase().includes(s) ||
             (u.referralCode||'').toLowerCase().includes(s);
    }
    return true;
  }).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));

  c.innerHTML = \`
    <div class="toolbar">
      <input class="search-box" placeholder="搜索姓名/手机/推荐码..." oninput="searchTerm=this.value;loadUsers()" value="\${searchTerm}">
    </div>
    <div class="toolbar">
      <span class="filter-pill \${filterStatus==='all'?'active':''}" onclick="filterStatus='all';loadUsers()">全部</span>
      <span class="filter-pill \${filterStatus==='agent'?'active':''}" onclick="filterStatus='agent';loadUsers()">代理商</span>
      <span class="filter-pill \${filterStatus==='user'?'active':''}" onclick="filterStatus='user';loadUsers()">普通用户</span>
    </div>
    <div id="userList"></div>
  \`;

  const list = document.getElementById('userList');
  if (!filtered.length) { list.innerHTML = '<div class="empty">暂无用户</div>'; return; }

  list.innerHTML = filtered.map(u => \`
    <div class="list-item">
      <div class="top">
        <div>
          <span class="id">\${u.name||u.phone}</span>
          <span class="badge \${u.role==='agent'?'badge-agent':'badge-user'}" style="margin-left:6px;">\${u.role==='agent'?'代理':'用户'}</span>
        </div>
        <span class="time">\${fmtTime(u.createdAt)}</span>
      </div>
      <div class="info">
        手机:\${u.phone} | 推荐码:\${u.referralCode||'无'} | 佣金:\${fmtMoney(u.totalCommission||0)}<br>
        推荐人:\${u.referrerId||'无'} | 代理状态:\${u.agentStatus||'none'}
      </div>
      <div class="actions">
        <button class="btn btn-blue btn-sm" onclick="showUser('\${u.id}')">详情</button>
        \${u.role!=='agent' ? \`<button class="btn btn-green btn-sm" onclick="approveAgent('\${u.id}',true)">\\u2705 审批代理</button>\` : ''}
        \${u.role==='agent' ? \`<button class="btn btn-yellow btn-sm" onclick="approveAgent('\${u.id}',false)">撤销代理</button>\` : ''}
      </div>
    </div>
  \`).join('');
}

function showUser(id) {
  const u = (dataCache.users||[]).find(x=>x.id===id);
  if (!u) return;
  showModal('用户详情', \`
    <div class="kv"><div class="k">用户ID</div><div class="v">\${u.id}</div></div>
    <div class="kv"><div class="k">姓名</div><div class="v">\${u.name||'未填'}</div></div>
    <div class="kv"><div class="k">手机</div><div class="v">\${u.phone||'未填'}</div></div>
    <div class="kv"><div class="k">角色</div><div class="v"><span class="badge \${u.role==='agent'?'badge-agent':'badge-user'}">\${u.role==='agent'?'代理商':'普通用户'}</span></div></div>
    <div class="kv"><div class="k">推荐码</div><div class="v highlight">\${u.referralCode||'无'}</div></div>
    <div class="kv"><div class="k">推荐人</div><div class="v">\${u.referrerId||'无'}</div></div>
    <div class="kv"><div class="k">代理状态</div><div class="v">\${u.agentStatus||'none'}</div></div>
    <div class="kv"><div class="k">代理类型</div><div class="v">\${u.agentType||'—'}</div></div>
    <div class="kv"><div class="k">累计佣金</div><div class="v highlight">\${fmtMoney(u.totalCommission||0)}</div></div>
    <div class="kv"><div class="k">注册时间</div><div class="v">\${fmtTime(u.createdAt)}</div></div>
    <div class="kv"><div class="k">审批时间</div><div class="v">\${u.approvedAt?fmtTime(u.approvedAt):'未审批'}</div></div>
  \`);
}

async function approveAgent(id, approved) {
  const msg = approved ? '确认审批此用户为代理商？' : '确认撤销此用户的代理商资格？';
  if (!confirm(msg)) return;
  await api('/users/' + id + '/agent', 'PATCH', {approved});
  toast(approved ? '已审批为代理商' : '已撤销代理');
  dataCache.users = null;
  loadUsers();
}

// ===== Commissions =====
async function loadCommissions() {
  const c = document.getElementById('content');
  const commissions = dataCache.commissions || await api('/commissions');
  dataCache.commissions = commissions;

  const filtered = commissions.filter(cm => {
    if (filterStatus !== 'all' && cm.status !== filterStatus) return false;
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      return (cm.id||'').toLowerCase().includes(s) ||
             (cm.userId||'').toLowerCase().includes(s) ||
             (cm.desc||'').toLowerCase().includes(s);
    }
    return true;
  }).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));

  const totalPaid = commissions.filter(c=>c.status==='paid').reduce((s,c)=>s+c.amount,0);
  const totalPending = commissions.filter(c=>c.status==='pending').reduce((s,c)=>s+c.amount,0);

  c.innerHTML = \`
    <div class="stats-grid" style="margin-bottom:12px;">
      <div class="stat-box green"><div class="num">\${fmtMoney(totalPaid)}</div><div class="label">已付佣金</div></div>
      <div class="stat-box yellow"><div class="num">\${fmtMoney(totalPending)}</div><div class="label">待付佣金</div></div>
    </div>
    <div class="toolbar">
      <input class="search-box" placeholder="搜索佣金ID/用户/描述..." oninput="searchTerm=this.value;loadCommissions()" value="\${searchTerm}">
    </div>
    <div class="toolbar">
      <span class="filter-pill \${filterStatus==='all'?'active':''}" onclick="filterStatus='all';loadCommissions()">全部</span>
      <span class="filter-pill \${filterStatus==='pending'?'active':''}" onclick="filterStatus='pending';loadCommissions()">待付</span>
      <span class="filter-pill \${filterStatus==='paid'?'active':''}" onclick="filterStatus='paid';loadCommissions()">已付</span>
    </div>
    <div id="commList"></div>
  \`;

  const list = document.getElementById('commList');
  if (!filtered.length) { list.innerHTML = '<div class="empty">暂无佣金记录</div>'; return; }

  list.innerHTML = filtered.map(cm => \`
    <div class="list-item">
      <div class="top">
        <div>
          <span class="id">\${cm.id}</span>
          <span class="badge badge-\${cm.status==='paid'?'paid':'unpaid'}" style="margin-left:6px;">\${cm.status==='paid'?'已付':'待付'}</span>
        </div>
        <span class="time">\${fmtTime(cm.createdAt)}</span>
      </div>
      <div class="info">
        金额:<span style="color:#3fb950;font-weight:600;">\${fmtMoney(cm.amount)}</span> | 用户:\${cm.userId||'—'} | 类型:\${cm.type||'—'}<br>
        描述:\${cm.desc||'无'} | 付款时间:\${cm.paidAt?fmtTime(cm.paidAt):'未付款'}
      </div>
      <div class="actions">
        \${cm.status==='pending' ? \`<button class="btn btn-green btn-sm" onclick="payCommission('\${cm.id}')">\\u2705 标记已付</button>\` : ''}
        \${cm.status==='paid' ? \`<button class="btn btn-yellow btn-sm" onclick="payCommission('\${cm.id}')">撤回付款</button>\` : ''}
      </div>
    </div>
  \`).join('');
}

async function payCommission(id) {
  const cm = (dataCache.commissions||[]).find(x=>x.id===id);
  if (!cm) return;
  const newStatus = cm.status === 'paid' ? 'pending' : 'paid';
  if (!confirm(newStatus==='paid' ? '确认标记此佣金为已付款？' : '确认撤回付款状态？')) return;
  await api('/commissions/' + id + '/status', 'PATCH', {status:newStatus});
  toast('操作成功');
  dataCache.commissions = null;
  loadCommissions();
}

// ===== Bank Accounts =====
async function loadBanks() {
  const c = document.getElementById('content');
  const banks = dataCache.banks || await api('/bank-accounts');
  dataCache.banks = banks;

  c.innerHTML = \`
    <div class="toolbar">
      <button class="btn btn-green" onclick="showBankForm()">+ 新增收款账户</button>
    </div>
    <div id="bankList"></div>
  \`;

  const list = document.getElementById('bankList');
  if (!banks.length) { list.innerHTML = '<div class="empty">暂无收款账户</div>'; return; }

  list.innerHTML = banks.map(b => \`
    <div class="list-item">
      <div class="top">
        <div>
          <span class="id">\${b.name}</span>
          <span class="badge \${b.enabled?'badge-active':'badge-cancelled'}" style="margin-left:6px;">\${b.enabled?'启用':'停用'}</span>
        </div>
        <span class="time">\${b.type||'个人账户'}</span>
      </div>
      <div class="info">
        银行:\${b.bank}<br>
        账号:\${b.account}
      </div>
      <div class="actions">
        <button class="btn btn-blue btn-sm" onclick="showBankForm('\${b.id}')">编辑</button>
        <button class="btn \${b.enabled?'btn-yellow':'btn-green'} btn-sm" onclick="toggleBank('\${b.id}', \${!b.enabled})">\${b.enabled?'停用':'启用'}</button>
        <button class="btn btn-red btn-sm" onclick="delBank('\${b.id}')">删除</button>
      </div>
    </div>
  \`).join('');
}

function showBankForm(id) {
  const b = id ? (dataCache.banks||[]).find(x=>x.id===id) : {};
  const modal = document.getElementById('modal');
  modal.innerHTML = \`
    <h3>\${id?'编辑收款账户':'新增收款账户'}</h3>
    <div class="form-group"><label>账户名称</label><input id="bk-name" value="\${b.name||''}" placeholder="如：张三 / 某某公司"></div>
    <div class="form-group"><label>开户银行</label><input id="bk-bank" value="\${b.bank||''}" placeholder="如：招商银行XX支行"></div>
    <div class="form-group"><label>银行账号</label><input id="bk-account" value="\${b.account||''}" placeholder="银行账号"></div>
    <div class="form-group"><label>账户类型</label>
      <select id="bk-type">
        <option value="个人账户" \${(b.type||'个人账户')==='个人账户'?'selected':''}>个人账户</option>
        <option value="公司账户" \${b.type==='公司账户'?'selected':''}>公司账户</option>
      </select>
    </div>
    <div class="form-group"><label>启用状态</label>
      <select id="bk-enabled">
        <option value="true" \${b.enabled!==false?'selected':''}>启用</option>
        <option value="false" \${b.enabled===false?'selected':''}>停用</option>
      </select>
    </div>
    <div style="display:flex;gap:8px;margin-top:16px;">
      <button class="btn btn-green" style="flex:1;" onclick="saveBank('\${id||''}')">保存</button>
      <button class="btn" style="background:#21262d;color:#e0e0e0;flex:1;" onclick="closeModal()">取消</button>
    </div>
  \`;
  document.getElementById('overlay').classList.add('show');
}

async function saveBank(id) {
  const body = {
    name: document.getElementById('bk-name').value.trim(),
    bank: document.getElementById('bk-bank').value.trim(),
    account: document.getElementById('bk-account').value.trim(),
    type: document.getElementById('bk-type').value,
    enabled: document.getElementById('bk-enabled').value === 'true'
  };
  if (!body.name || !body.account) { alert('请填写账户名称和银行账号'); return; }
  if (id) {
    await api('/bank-accounts/' + id, 'PUT', body);
  } else {
    await api('/bank-accounts', 'POST', body);
  }
  toast('保存成功');
  closeModal();
  dataCache.banks = null;
  loadBanks();
}

async function toggleBank(id, enabled) {
  await api('/bank-accounts/' + id, 'PUT', {enabled});
  toast(enabled ? '已启用' : '已停用');
  dataCache.banks = null;
  loadBanks();
}

async function delBank(id) {
  if (!confirm('确认删除此收款账户？')) return;
  await api('/bank-accounts/' + id, 'DELETE');
  toast('已删除');
  dataCache.banks = null;
  loadBanks();
}

// ===== Modal =====
function showModal(title, content) {
  const modal = document.getElementById('modal');
  modal.innerHTML = '<h3>' + title + ' <button class="btn btn-sm" style="background:#21262d;color:#8b949e;" onclick="closeModal()">\\u2715</button></h3>' + content +
    '<button class="close-btn" onclick="closeModal()">关闭</button>';
  document.getElementById('overlay').classList.add('show');
}

function closeModal() {
  document.getElementById('overlay').classList.remove('show');
}

// ===== Tab switching =====
async function switchTab(tab) {
  currentTab = tab;
  filterStatus = 'all';
  searchTerm = '';
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  const c = document.getElementById('content');
  c.innerHTML = '<div class="empty">加载中...</div>';
  try {
    if (tab === 'dashboard') await loadDashboard();
    else if (tab === 'orders') await loadOrders();
    else if (tab === 'contracts') await loadContracts();
    else if (tab === 'users') await loadUsers();
    else if (tab === 'commissions') await loadCommissions();
    else if (tab === 'banks') await loadBanks();
  } catch(e) {
    c.innerHTML = '<div class="empty">加载失败: ' + e.message + '</div>';
  }
}

document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => switchTab(t.dataset.tab)));
document.getElementById('overlay').addEventListener('click', (e) => {
  if (e.target.id === 'overlay') closeModal();
});

// Auto-refresh
setInterval(() => {
  if (currentTab === 'dashboard' && document.visibilityState === 'visible') {
    dataCache = {};
    loadDashboard();
  }
}, 60000);

switchTab('dashboard');
</script>
</body>
</html>`;
}

// ===== 启动 =====
initDefaults();
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n========================================`);
  console.log(`  AI数字员工后端服务已启动`);
  console.log(`  端口: ${PORT}`);
  console.log(`  管理面板: http://localhost:${PORT}/admin`);
  console.log(`  API地址: http://localhost:${PORT}/api`);
  console.log(`========================================\n`);
});
