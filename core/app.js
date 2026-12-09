// HD BizFlow Core – Control Center tổng cho Platform Admin.
// Trang tĩnh: đăng nhập Supabase (tài khoản chung) + mã 2 lớp, rồi chỉ gọi một hàm public.hd_core_admin.
// Chỉ dùng publishable key (công khai). Quyền được kiểm tra trong PostgreSQL (platform_admins + aal2).
// Phiên đăng nhập giữ trong sessionStorage của tab, đóng tab là hết.
'use strict';
const SB = 'https://hfwjcdswbeqpekyuqymp.supabase.co';
const KEY = 'sb_publishable_875gxbmkblFeZooCd9EUfA_qsHUOhA5';

const APPS = {
  HD_FLEET: { name: 'HD Fleet', color: '#10B981', icon: '/assets/logo/hd-fleet-icon.svg', url: '/fleet/' },
  HD_RETAIL: { name: 'HD Retail', color: '#22C55E', icon: '/assets/logo/hd-retail-icon.svg', url: '/retail/' },
  HD_COFFEE: { name: 'HD Coffee', color: '#C08552', icon: '/assets/logo/hd-coffee-icon.svg', url: '/coffee/' },
  HD_EMPLOYEES: { name: 'HD Employees', color: '#F472B6', icon: '/assets/logo/hd-employees-icon.svg', url: '/employees/' },
  HD_UTBIZ: { name: 'ÚtBiz', color: '#A78BFA', icon: '/assets/logo/hd-bizflow-icon.svg', url: '/utbiz/' }
};
const ORDER = ['HD_FLEET', 'HD_RETAIL', 'HD_COFFEE', 'HD_EMPLOYEES', 'HD_UTBIZ'];
const ST = {
  ACTIVE: { label: 'Đang dùng', color: '#087EF0', bg: '#DBEAFE', fg: '#1E3A8A' },
  TRIAL: { label: 'Dùng thử', color: '#35C8CF', bg: '#CFFAFE', fg: '#155E75' },
  GRACE: { label: 'Gia hạn 72h', color: '#F59E0B', bg: '#FEF3C7', fg: '#92400E' },
  EXPIRED: { label: 'Hết hạn', color: '#94A3B8', bg: '#E2E8F0', fg: '#334155' },
  SUSPENDED: { label: 'Bị khóa', color: '#7F1D1D', bg: '#FEE2E2', fg: '#7F1D1D' },
  DRAFT: { label: 'Chưa bắt đầu', color: '#CBD5E1', bg: '#F1F5F9', fg: '#334155' },
  NONE: { label: 'Chưa kích hoạt', color: '#E2E8F0', bg: '#F1F5F9', fg: '#475569' }
};
const STATE_ORDER = ['ACTIVE', 'TRIAL', 'GRACE', 'EXPIRED', 'SUSPENDED', 'DRAFT', 'NONE'];
const ERR = {
  PLATFORM_MFA_REQUIRED: 'Cần đăng nhập bằng tài khoản Platform Admin và nhập mã 2 lớp.',
  BANK_REF_REQUIRED: 'Nhập mã giao dịch ngân hàng trước khi duyệt.',
  INVOICE_NOT_PENDING: 'Hóa đơn này đã được xử lý.',
  INVOICE_PENDING: 'Thuê bao này đang có một hóa đơn chờ thanh toán. Duyệt hoặc từ chối hóa đơn đó trước.',
  PLAN_NOT_PRICED: 'Gói này chưa có giá cho kỳ đã chọn.',
  INVALID_PLAN: 'Gói không hợp lệ cho ứng dụng này.',
  SEAT_LIMIT: 'Số tài khoản đang dùng vượt giới hạn của gói. Chọn gói lớn hơn.',
  ADDON_FOLLOWS_HOST: 'Add-on đi theo hạn và trạng thái của app chính. Thao tác trên app chính.',
  INTERNAL_PRODUCT: 'ÚtBiz là sản phẩm nội bộ, không thao tác thuê bao.',
  NOT_TRIAL: 'Chỉ cấp dùng thử cho thuê bao đang ở dạng dùng thử.',
  SUSPENDED: 'Thuê bao đang bị khóa. Mở khóa trước.',
  INVALID_DAYS: 'Số ngày dùng thử từ 1 đến 90.',
  ADDON_EXISTS: 'Thuê bao này đã có add-on HD Employees.',
  HOST_NO_SUBSCRIPTION: 'App chính chưa có thuê bao.',
  OWNER_AUTH_USER_REQUIRED: 'App chính chưa có chủ tài khoản.',
  PAYMENT_REVIEW_REQUIRED: 'HD Fleet từ chối xác nhận (số tiền, thời điểm hoặc thuê bao đang khóa).',
  ORDER_STALE: 'Đơn HD Fleet đã cũ so với gói hiện tại. Từ chối đơn này và lập hóa đơn mới.',
  MID_CYCLE_CHANGE_NOT_APPROVED: 'HD Fleet không cho đổi gói giữa kỳ theo cách này.',
  PLAN_CHANGE_ALREADY_SCHEDULED: 'HD Fleet đã hẹn đổi gói cho kỳ sau.',
  NO_SUBSCRIPTION: 'Thuê bao chưa được kích hoạt trong app.'
};

let sess = null;
try { sess = JSON.parse(sessionStorage.getItem('hdcore.sess') || 'null'); } catch (e) { sess = null; }
const ui = { view: 'overview', app: null, filter: null, sel: null, data: {}, tenant: null, busy: false, mfa: null, loginErr: '' };

// ---------- DOM ----------
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}
const $app = () => document.getElementById('app');
function mount(node) { const a = $app(); a.replaceChildren(node); }
function toast(msg, bad) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  const t = h('div', { class: 'toast' + (bad ? ' bad' : ''), role: 'status' }, msg);
  document.body.append(t); setTimeout(() => t.remove(), bad ? 6000 : 3500);
}
const money = (n) => n == null ? '—' : Number(n).toLocaleString('vi-VN') + ' đ';
const mil = (n) => (Number(n || 0) / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const day = (s) => s ? new Date(s).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
const dtime = (s) => s ? new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';
const appName = (c) => (APPS[c] || { name: c }).name;
function statePill(s) { const x = ST[s] || ST.NONE; return h('span', { class: 'pill', style: `background:${x.bg};color:${x.fg}` }, x.label); }
function errText(e) { const m = String(e && e.message || e); return ERR[m] || m; }

// ---------- Supabase ----------
function saveSession(j) {
  sess = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: j.user || (sess && sess.user) };
  sessionStorage.setItem('hdcore.sess', JSON.stringify(sess));
}
function clearSession() { sess = null; sessionStorage.removeItem('hdcore.sess'); }
async function authCall(path, body, method) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json' };
  if (sess && !path.startsWith('token')) headers.Authorization = 'Bearer ' + sess.access_token;
  const r = await fetch(SB + '/auth/v1/' + path, { method: method || 'POST', headers, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.msg || j.error_description || j.message || ('Lỗi ' + r.status));
  return j;
}
async function accessToken() {
  if (!sess) throw new Error('PLATFORM_MFA_REQUIRED');
  if (sess.expires_at * 1000 < Date.now() + 60000) {
    try { saveSession(await authCall('token?grant_type=refresh_token', { refresh_token: sess.refresh_token })); }
    catch (e) { clearSession(); render(); throw new Error('Phiên đăng nhập đã hết. Đăng nhập lại.'); }
  }
  return sess.access_token;
}
async function core(action, data) {
  const t = await accessToken();
  const r = await fetch(SB + '/rest/v1/rpc/hd_core_admin', {
    method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_action: action, p_data: data || {} })
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && (j.message || j.error)) || ('Lỗi ' + r.status));
  return j;
}

// ---------- Đăng nhập ----------
async function doLogin(ev) {
  ev.preventDefault();
  const f = ev.target; ui.loginErr = ''; ui.email = f.email.value.trim();
  const btn = f.querySelector('button'); btn.disabled = true;
  try {
    clearSession();
    saveSession(await authCall('token?grant_type=password', { email: f.email.value.trim(), password: f.password.value }));
    await afterLogin();
  } catch (e) { ui.loginErr = e.message === 'Invalid login credentials' ? 'Sai email hoặc mật khẩu.' : errText(e); render(); }
}
async function afterLogin() {
  const me = await core('me');
  if (me.platform_admin) { ui.mfa = null; ui.loginErr = ''; return go('overview'); }
  if (!me.needs_mfa) { clearSession(); ui.loginErr = 'Tài khoản này không phải Platform Admin.'; return render(); }
  const user = await authCall('user', null, 'GET');
  const factors = (user.factors || []).filter((x) => x.factor_type === 'totp' && x.status === 'verified');
  if (!factors.length) { clearSession(); ui.loginErr = 'Tài khoản chưa bật xác thực 2 lớp. Bật trong HD Fleet hoặc HD Coffee (Tài khoản của tôi), rồi đăng nhập lại.'; return render(); }
  ui.mfa = { factors }; render();
}
async function doVerify(ev) {
  ev.preventDefault();
  const f = ev.target; const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
  try {
    const fid = f.factor ? f.factor.value : ui.mfa.factors[0].id;
    const c = await authCall(`factors/${fid}/challenge`, {});
    saveSession(await authCall(`factors/${fid}/verify`, { challenge_id: c.id, code: f.code.value.replace(/\s/g, '') }));
    ui.mfa = null; await afterLogin();
  } catch (e) { ui.loginErr = /invalid/i.test(e.message) ? 'Mã không đúng hoặc đã hết hạn.' : errText(e); btn.disabled = false; render(); }
}
async function logout() {
  try { if (sess) await authCall('logout', {}); } catch (e) { /* phiên đã hết */ }
  clearSession(); ui.mfa = null; ui.data = {}; render();
}
function loginView() {
  const brand = h('div', { class: 'brand' }, h('img', { src: '/assets/logo/hd-bizflow-icon.svg', alt: '' }),
    h('div', {}, h('b', {}, 'HD BizFlow Core'), h('small', {}, 'Control Center tổng · chỉ Platform Admin')));
  const err = ui.loginErr ? h('p', { class: 'err', role: 'alert' }, ui.loginErr) : null;
  if (ui.mfa) {
    const many = ui.mfa.factors.length > 1;
    return h('div', { class: 'login' }, h('form', { class: 'card', onsubmit: doVerify }, brand,
      h('p', { class: 'note' }, 'Nhập mã 6 số từ ứng dụng xác thực. Dùng chung mã 2 lớp với HD Fleet, HD Coffee, HD Employees.'),
      many ? h('label', {}, 'Thiết bị', h('select', { name: 'factor' }, ui.mfa.factors.map((x) => h('option', { value: x.id }, x.friendly_name || x.id)))) : null,
      h('label', {}, 'Mã xác thực 2 lớp', h('input', { name: 'code', class: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', required: true, maxlength: 7, autofocus: true })),
      err, h('button', { class: 'btn', type: 'submit' }, 'Xác nhận'),
      h('button', { class: 'btn ghost', type: 'button', onclick: logout }, 'Đăng nhập tài khoản khác')));
  }
  return h('div', { class: 'login' }, h('form', { class: 'card', onsubmit: doLogin }, brand,
    h('label', {}, 'Email', h('input', { name: 'email', type: 'email', autocomplete: 'username', required: true, autofocus: true, value: ui.email || null })),
    h('label', {}, 'Mật khẩu', h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true })),
    err, h('button', { class: 'btn', type: 'submit' }, 'Đăng nhập'),
    h('p', { class: 'note' }, 'Dùng tài khoản chung của hệ sinh thái HD BizFlow. Chỉ tài khoản Platform Admin đã bật xác thực 2 lớp vào được.')));
}

// ---------- Điều hướng ----------
async function go(view, app) {
  ui.view = view; ui.app = app || null; ui.filter = null; ui.sel = null; ui.tenant = null;
  render(); await load();
}
async function load() {
  try {
    if (!ui.data.overview || ui.view === 'overview') ui.data.overview = await core('overview');
    if (ui.view === 'overview' || ui.view === 'pending') ui.data.todos = await core('todos');
    if (ui.view === 'app') ui.data.tenants = await core('tenants', { product: ui.app });
    if (ui.view === 'audit') ui.data.audit = await core('audit');
    if (ui.view === 'app' && ui.sel) ui.tenant = await core('tenant', { tenant_id: ui.sel });
  } catch (e) {
    if (/PLATFORM_MFA_REQUIRED|hết/.test(e.message)) { clearSession(); ui.loginErr = errText(e); }
    else toast(errText(e), true);
  }
  render();
}
async function act(action, data, okMsg) {
  if (ui.busy) return null;
  ui.busy = true; render();
  try {
    const r = await core(action, data);
    toast(okMsg || 'Đã lưu.');
    ui.data.overview = null; await load();
    return r;
  } catch (e) { toast(errText(e), true); return null; }
  finally { ui.busy = false; render(); }
}

function navView() {
  const ov = ui.data.overview;
  const counts = {}; (ov ? ov.products : []).forEach((p) => { counts[p.code] = p.tenants; });
  const pend = ov ? ov.pending.count : 0;
  const cur = (v, a) => (ui.view === v && ui.app === (a || null)) ? 'page' : null;
  return h('nav', { 'aria-label': 'Điều hướng' },
    h('div', { class: 'brand' }, h('img', { src: '/assets/logo/hd-bizflow-icon.svg', alt: '' }), h('b', {}, 'BizFlow Core')),
    h('button', { 'aria-current': cur('overview'), onclick: () => go('overview') }, 'Tổng quan'),
    h('button', { 'aria-current': cur('pending'), onclick: () => go('pending') }, 'Hóa đơn chờ duyệt', h('span', { class: 'n' }, pend || '')),
    h('div', { class: 'sec' }, 'Ứng dụng'),
    ORDER.map((c) => h('button', { 'aria-current': cur('app', c), onclick: () => go('app', c) },
      h('i', { class: 'dot', style: `background:${APPS[c].color}` }), appName(c), h('span', { class: 'n' }, counts[c] ?? ''))),
    h('div', { class: 'sec' }, 'Hệ thống'),
    h('button', { 'aria-current': cur('audit'), onclick: () => go('audit') }, 'Nhật ký'),
    h('div', { class: 'grow' }),
    h('button', { onclick: logout }, 'Đăng xuất'));
}

// ---------- Tổng quan ----------
function overviewView() {
  const ov = ui.data.overview, td = ui.data.todos;
  if (!ov) return h('p', { class: 'empty' }, 'Đang tải…');
  const sum = (k) => ov.products.filter((p) => p.sellable).reduce((a, p) => a + (p.states[k] || 0), 0);
  const thisMonth = ov.revenue[ov.revenue.length - 1] || { total: 0 };
  const kpis = [
    ['Thuê bao đang dùng', sum('ACTIVE'), 'gồm cả add-on, trên 4 app bán ra'],
    ['Đang dùng thử', sum('TRIAL'), ov.trial_ending_7d + ' thuê bao hết thử trong 7 ngày'],
    ['Cần chú ý', sum('GRACE') + sum('EXPIRED') + sum('SUSPENDED'), 'gia hạn 72h, hết hạn, bị khóa'],
    ['Đã thu tháng này', mil(thisMonth.total) + ' tr', ov.pending.count + ' hóa đơn chờ · ' + money(ov.pending.total)]
  ];
  const max = Math.max(1, ...ov.revenue.map((m) => m.total));
  return h('div', { style: 'display:flex;flex-direction:column;gap:20px' },
    h('div', { class: 'kpis' }, kpis.map(([l, v, s]) => h('div', { class: 'card kpi' }, h('div', { class: 'l' }, l), h('div', { class: 'v' }, v), h('div', { class: 's' }, s)))),
    h('section', { class: 'card' }, h('h2', {}, 'Thuê bao theo ứng dụng'),
      h('div', { class: 'legend' }, STATE_ORDER.slice(0, 5).map((k) => h('span', {}, h('i', { style: `background:${ST[k].color}` }), ST[k].label))),
      ov.products.map((p) => {
        const tot = p.tenants || 1;
        const segs = STATE_ORDER.filter((k) => p.states[k]).map((k) => h('span', { title: ST[k].label + ': ' + p.states[k], style: `width:${p.states[k] / tot * 100}%;background:${ST[k].color}` }));
        const s = p.states;
        const txt = p.sellable ? `${s.ACTIVE || 0} đang dùng · ${s.TRIAL || 0} dùng thử · ${(s.GRACE || 0) + (s.EXPIRED || 0) + (s.SUSPENDED || 0)} cần chú ý` + (p.addons ? ` · ${p.addons} add-on` : '')
          : 'Nội bộ, không bán';
        return h('button', { class: 'approw', onclick: () => go('app', p.code) },
          h('span', { class: 'nm' }, h('i', { class: 'dot', style: `background:${(APPS[p.code] || {}).color || '#999'}` }), appName(p.code), h('small', { class: 'note' }, ' ' + p.tenants)),
          h('span', { class: 'bar' }, segs), h('span', { class: 'sum' }, txt));
      })),
    h('div', { class: 'grid2' },
      h('section', { class: 'card' }, h('h2', {}, 'Cần xử lý'), todoList(td)),
      h('section', { class: 'card' }, h('h2', {}, 'Đã thu theo tháng (triệu đồng)'),
        h('div', { class: 'chart' }, ov.revenue.map((m) => h('div', {}, h('span', {}, mil(m.total)), h('i', { style: `height:${Math.max(3, m.total / max * 130)}px`, title: Object.entries(m.by_product).map(([k, v]) => appName(k) + ': ' + money(v)).join(', ') }), h('span', {}, 'T' + Number(m.month.slice(5)))))),
        h('p', { class: 'note' }, 'Từ hóa đơn chung đã thu. ÚtBiz nội bộ không có hóa đơn.'))));
}
function todoList(td) {
  if (!td) return h('p', { class: 'empty' }, 'Đang tải…');
  const items = [];
  td.invoices.forEach((i) => items.push(h('div', { class: 'item' }, h('span', { class: 'pill', style: 'background:#DBEAFE;color:#1E3A8A' }, 'Chờ duyệt'),
    h('span', { class: 't' }, `${i.tenant} · ${money(i.total)} · ${i.plan || ''}${i.months === 12 ? ' (năm)' : ''}`), h('span', { class: 'a' }, appName(i.product)),
    h('button', { class: 'btn sm ghost', onclick: () => openTenant(i.product, i.tenant_id) }, 'Mở'))));
  td.grace.forEach((t) => items.push(h('div', { class: 'item' }, statePill('GRACE'), h('span', { class: 't' }, `${t.name} hết hạn ${day(t.expires_at)}`), h('span', { class: 'a' }, appName(t.product)),
    h('button', { class: 'btn sm ghost', onclick: () => openTenant(t.product, t.id) }, 'Mở'))));
  td.trial_ending.forEach((t) => items.push(h('div', { class: 'item' }, statePill('TRIAL'), h('span', { class: 't' }, `${t.name} hết dùng thử ${day(t.expires_at)}`), h('span', { class: 'a' }, appName(t.product)),
    h('button', { class: 'btn sm ghost', onclick: () => openTenant(t.product, t.id) }, 'Mở'))));
  return items.length ? items : h('p', { class: 'empty' }, 'Không có việc cần xử lý.');
}
async function openTenant(product, id) { ui.view = 'app'; ui.app = product; ui.filter = null; ui.sel = id; ui.tenant = null; render(); await load(); }

// ---------- Hóa đơn chờ ----------
function pendingView() {
  const td = ui.data.todos;
  if (!td) return h('p', { class: 'empty' }, 'Đang tải…');
  if (!td.invoices.length) return h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Không có hóa đơn chờ duyệt.'));
  return h('section', { class: 'card' }, h('h2', {}, 'Hóa đơn chờ thanh toán QR'),
    h('p', { class: 'note' }, 'Đối chiếu sao kê ngân hàng theo nội dung chuyển khoản, nhập mã giao dịch rồi duyệt. Duyệt xong thuê bao được gia hạn ngay.'),
    td.invoices.map((i) => invoiceBox(i, true)));
}
function invoiceBox(i, showTenant) {
  const ref = h('input', { placeholder: 'Mã giao dịch ngân hàng', 'aria-label': 'Mã giao dịch ngân hàng', maxlength: 100 });
  return h('div', { class: 'box' },
    h('div', { class: 'row', style: 'justify-content:space-between' },
      h('b', {}, (showTenant ? i.tenant + ' · ' : '') + money(i.total)),
      h('span', { class: 'note' }, `${appName(i.product)} · ${i.plan || ''} · ${i.months === 12 ? '1 năm' : (i.months || 1) + ' tháng'} · lập ${dtime(i.issued_at)}`)),
    h('div', { class: 'note' }, 'Nội dung chuyển khoản: ', h('b', {}, i.payment_ref || i.code)),
    h('div', { class: 'row' }, ref,
      h('button', { class: 'btn sm', disabled: ui.busy, onclick: () => act('invoice_approve', { invoice_id: i.id, bank_ref: ref.value.trim() }, 'Đã duyệt, thuê bao đã gia hạn.') }, 'Duyệt đã thu'),
      h('button', { class: 'btn sm ghost', disabled: ui.busy, onclick: () => confirm('Từ chối hóa đơn ' + (i.payment_ref || i.code) + '?') && act('invoice_reject', { invoice_id: i.id }, 'Đã từ chối hóa đơn.') }, 'Từ chối')));
}

// ---------- Một ứng dụng ----------
function appView() {
  const rows = ui.data.tenants;
  if (!rows) return h('p', { class: 'empty' }, 'Đang tải…');
  const c = {}; rows.forEach((r) => { c[r.state] = (c[r.state] || 0) + 1; });
  const keys = STATE_ORDER.filter((k) => c[k] || ['ACTIVE', 'TRIAL', 'GRACE', 'EXPIRED', 'SUSPENDED'].includes(k));
  const list = rows.filter((r) => !ui.filter || r.state === ui.filter);
  return h('div', { style: 'display:flex;flex-direction:column;gap:18px' },
    h('div', { class: 'cards' }, keys.map((k) => h('button', { 'aria-pressed': ui.filter === k ? 'true' : 'false', onclick: () => { ui.filter = ui.filter === k ? null : k; render(); } },
      h('span', { class: 'c' }, h('i', { class: 'dot', style: `background:${ST[k].color};border-radius:3px` }), ST[k].label), h('span', { class: 'n' }, c[k] || 0)))),
    h('div', { class: 'split' },
      h('section', { class: 'card' },
        h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:6px' },
          h('h2', { style: 'margin:0' }, (ui.filter ? ST[ui.filter].label : 'Tất cả thuê bao') + ` (${list.length})`),
          h('a', { href: APPS[ui.app].url, target: '_blank', rel: 'noopener' }, 'Mở app ' + appName(ui.app))),
        h('div', { class: 'scroll' }, h('table', {},
          h('thead', {}, h('tr', {}, ['Khách hàng / cửa hàng', 'Gói', 'Trạng thái', 'Hết hạn', 'Tài khoản', 'Add-on NV'].map((t) => h('th', {}, t)))),
          h('tbody', {}, list.length ? list.map((r) => h('tr', { class: r.id === ui.sel ? 'sel' : null },
            h('td', {}, h('button', { class: 'link', onclick: () => openTenant(ui.app, r.id) }, r.name), r.pending_invoices ? h('span', { class: 'pill', style: 'background:#DBEAFE;color:#1E3A8A;margin-left:6px' }, 'HĐ chờ') : null),
            h('td', {}, r.plan || '—'), h('td', {}, statePill(r.state)), h('td', {}, r.kind === 'internal' ? 'Không giới hạn' : day(r.expires_at)),
            h('td', {}, r.seats ? `${r.seats_used ?? '—'}/${r.seats}` : (r.seats_used ?? '—')),
            h('td', {}, r.addon ? r.addon.plan.replace('EMPLOYEES_ADDON_', '') : r.host ? 'Theo ' + appName(r.host.product) : '—')))
            : h('tr', {}, h('td', { colspan: 6, class: 'empty' }, 'Không có thuê bao.')))))),
      h('section', { class: 'card' }, tenantPanel())));
}
function tenantPanel() {
  const t = ui.tenant;
  if (!ui.sel) return h('p', { class: 'empty' }, 'Chọn một thuê bao để xem chi tiết và thao tác.');
  if (!t) return h('p', { class: 'empty' }, 'Đang tải…');
  const internal = t.kind === 'internal', addon = !!t.host, none = !t.kind;
  const pend = (t.invoices || []).filter((i) => i.status === 'issued');
  const unit = { seats: 'tài khoản', vehicles: 'xe', trips_per_month: 'chuyến/tháng', tables: 'bàn', products: 'sản phẩm' };
  const limits = Object.entries(t.limits || {}).map(([k, v]) => `${v} ${unit[k] || k}`).join(' · ');
  return h('div', {},
    h('h2', {}, t.name),
    h('div', { class: 'facts' },
      h('div', {}, h('span', {}, 'Trạng thái'), statePill(t.state)),
      h('div', {}, h('span', {}, 'Gói'), h('b', {}, (t.plan || '—') + (t.cycle === 'year' ? ' · năm' : ''))),
      h('div', {}, h('span', {}, 'Hết hạn'), h('b', {}, internal ? 'Không giới hạn' : day(t.expires_at))),
      h('div', {}, h('span', {}, 'Chủ tài khoản'), h('b', {}, t.owner || '—')),
      h('div', {}, h('span', {}, 'Tài khoản đang dùng'), h('b', {}, `${t.seats_used ?? '—'}${t.seats ? '/' + t.seats : ''}`)),
      h('div', {}, h('span', {}, 'Giới hạn gói'), h('b', {}, limits || '—')),
      h('div', {}, h('span', {}, 'Khách hàng'), h('b', {}, t.customer)),
      h('div', {}, h('span', {}, 'Tạo lúc'), h('b', {}, day(t.created_at)))),
    t.host ? h('p', { class: 'note' }, 'Add-on của ', h('b', {}, t.host.name), ' (' + appName(t.host.product) + '): hạn dùng và trạng thái khóa đi theo app chính.') : null,
    internal ? h('p', { class: 'note' }, 'Sản phẩm nội bộ: không bán, không xuất hóa đơn.') : null,
    none ? h('p', { class: 'note' }, 'Thuê bao chưa được kích hoạt. Cấp dùng thử trong app ' + appName(t.product) + '.') : null,
    pend.map((i) => invoiceBox(i, false)),
    !internal && !addon && !none ? tenantActions(t, pend.length > 0) : null,
    t.addon_plans && t.addon_plans.length ? addonBox(t) : null,
    h('h2', { style: 'margin-top:16px' }, 'Hóa đơn'),
    (t.invoices || []).length ? t.invoices.map((i) => h('div', { class: 'inv' }, h('span', {}, i.payment_ref || i.code), h('span', {}, money(i.total)),
      h('span', { class: 'note' }, ({ issued: 'Chờ thanh toán', paid: 'Đã thu ' + day(i.paid_at), cancelled: 'Đã hủy' })[i.status]))) : h('p', { class: 'empty' }, 'Chưa có hóa đơn.'),
    h('h2', { style: 'margin-top:16px' }, 'Nhật ký'),
    (t.audit || []).length ? t.audit.map((a) => h('div', { class: 'log' }, `${dtime(a.at)} · ${a.action} · ${a.actor || 'hệ thống'}`)) : h('p', { class: 'empty' }, 'Chưa có.'));
}
function tenantActions(t, hasPending) {
  const plan = h('select', { 'aria-label': 'Gói' }, (t.plans || []).map((p) => h('option', { value: p.id, selected: p.code === t.plan ? true : null }, `${p.code} · ${money(p.month)}/tháng`)));
  const cycle = h('select', { 'aria-label': 'Kỳ' }, h('option', { value: 'month' }, '1 tháng'), h('option', { value: 'year' }, '1 năm (giá 10 tháng)'));
  const days = h('input', { type: 'number', min: 1, max: 90, value: 7, 'aria-label': 'Số ngày dùng thử', style: 'width:90px' });
  return h('div', {},
    hasPending ? null : h('div', { class: 'box' }, h('b', {}, 'Lập hóa đơn thanh toán QR'),
      h('div', { class: 'row' }, h('label', {}, 'Gói', plan), h('label', {}, 'Kỳ', cycle),
        h('button', { class: 'btn sm', disabled: ui.busy || !(t.plans || []).length, onclick: () => act('invoice_create', { tenant_id: t.id, plan_id: plan.value, cycle: cycle.value }, 'Đã lập hóa đơn. Gửi nội dung chuyển khoản cho khách.') }, 'Lập hóa đơn')),
      t.product === 'HD_FLEET' ? h('p', { class: 'note' }, 'HD Fleet tự tính giá khi nâng gói hoặc đổi kỳ.') : null),
    h('div', { class: 'actions' },
      t.kind === 'trial' && !t.suspended ? h('span', { class: 'row' }, days, h('button', { class: 'btn sm ghost', disabled: ui.busy, onclick: () => act('trial_set', { tenant_id: t.id, days: Number(days.value), reason: 'Core' }, 'Đã cấp dùng thử.') }, 'Cấp dùng thử (ngày, tính từ hôm nay)')) : null,
      t.suspended
        ? h('button', { class: 'btn sm', disabled: ui.busy, onclick: () => act('suspend', { tenant_id: t.id, suspended: false }, 'Đã mở khóa.') }, 'Mở khóa')
        : h('button', { class: 'btn sm danger', disabled: ui.busy, onclick: () => { const r = prompt('Lý do khóa ' + t.name + ' (khách sẽ không dùng được app):'); if (r !== null) act('suspend', { tenant_id: t.id, suspended: true, reason: r }, 'Đã khóa.'); } }, 'Khóa')));
}
function addonBox(t) {
  const sel = h('select', { 'aria-label': 'Gói add-on' }, t.addon_plans.map((p) => h('option', { value: p.code, selected: t.addon && t.addon.plan === p.code ? true : null }, `${p.code.replace('EMPLOYEES_ADDON_', '')} · ${p.seats} người · ${money(p.monthly_vnd)}/tháng`)));
  return h('div', { class: 'box' }, h('b', {}, 'Add-on HD Employees (50% giá lẻ)'),
    t.addon ? h('p', { class: 'note' }, 'Đang gắn gói ', h('b', {}, t.addon.plan.replace('EMPLOYEES_ADDON_', '')), ` (${t.addon.seats} người).`) : h('p', { class: 'note' }, 'Chưa gắn. Gắn sẽ tạo quán HD Employees cho chủ tài khoản, hạn dùng theo app chính.'),
    h('div', { class: 'row' }, sel,
      t.addon
        ? [h('button', { class: 'btn sm ghost', disabled: ui.busy, onclick: () => act('addon_set_plan', { host: t.id, plan: sel.value }, 'Đã đổi gói add-on.') }, 'Đổi gói'),
          h('button', { class: 'btn sm ghost', disabled: ui.busy, onclick: () => confirm('Gỡ add-on? Dữ liệu chấm công giữ lại, quán HD Employees bị khóa tới khi mua lẻ.') && act('addon_detach', { host: t.id }, 'Đã gỡ add-on.') }, 'Gỡ')]
        : h('button', { class: 'btn sm', disabled: ui.busy, onclick: () => act('addon_attach', { host: t.id, plan: sel.value }, 'Đã gắn add-on.') }, 'Gắn add-on')));
}

// ---------- Nhật ký ----------
function auditView() {
  const a = ui.data.audit;
  if (!a) return h('p', { class: 'empty' }, 'Đang tải…');
  return h('section', { class: 'card' }, h('h2', {}, '100 thao tác gần nhất'),
    a.length ? a.map((x) => h('div', { class: 'log' }, `${dtime(x.at)} · ${x.action} · ${x.tenant ? x.tenant + ' (' + appName(x.product) + ')' : 'hệ thống'} · ${x.actor || ''}`)) : h('p', { class: 'empty' }, 'Chưa có.'));
}

// ---------- Khung ----------
function render() {
  if (!sess || ui.mfa) return mount(loginView());
  const title = { overview: 'Tổng quan hệ sinh thái', pending: 'Hóa đơn chờ duyệt', audit: 'Nhật ký', app: appName(ui.app) }[ui.view];
  const body = { overview: overviewView, pending: pendingView, audit: auditView, app: appView }[ui.view]();
  mount(h('div', { class: 'shell' }, navView(),
    h('main', {}, h('div', { class: 'head' }, h('h1', {}, title), h('span', { class: 'pill', style: 'background:#DCFCE7;color:#166534' }, 'Đã xác thực 2 lớp'),
      h('button', { class: 'btn sm ghost', disabled: ui.busy, onclick: () => { ui.data.overview = null; load(); } }, 'Làm mới')), body)));
}

(async function start() {
  if (!sess) return render();
  try { const me = await core('me'); if (me.platform_admin) return go('overview'); } catch (e) { /* đăng nhập lại */ }
  clearSession(); render();
})();
