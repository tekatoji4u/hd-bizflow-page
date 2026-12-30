// HD BizFlow Core – Control Center tổng cho Platform Admin.
// Trang tĩnh: đăng nhập Supabase (tài khoản chung) + mã 2 lớp, rồi chỉ gọi hai hàm public.hd_core_admin và public.hd_core_accounts.
// Chỉ dùng publishable key (công khai). Quyền được kiểm tra trong PostgreSQL (platform_admins + aal2).
// Phiên đăng nhập giữ trong sessionStorage của tab, đóng tab là hết. localStorage chỉ giữ lựa chọn bộ màu và Sáng/Tối.
// Giao diện theo từng App: mỗi App một trang, mỗi thuê bao một thẻ, bấm vào là mở đủ cài đặt thuê bao (gói, hạn, khóa,
// dùng thử, add-on, tài khoản và 2 lớp, hóa đơn, nhật ký) mà không cần đăng nhập vào App. Cài đặt nghiệp vụ chi tiết làm trong App.
'use strict';
const SB = 'https://hfwjcdswbeqpekyuqymp.supabase.co';
const KEY = 'sb_publishable_875gxbmkblFeZooCd9EUfA_qsHUOhA5';

const APPS = {
  HD_FLEET: { name: 'HD Fleet', color: '#10B981', icon: '/assets/logo/hd-fleet-icon.svg', url: '/fleet/', desc: 'Quản lý và điều phối đội xe', detail: 'xe, tài xế, bảng cước, chuyến' },
  HD_RETAIL: { name: 'HD Retail', color: '#22C55E', icon: '/assets/logo/hd-retail-icon.svg', url: '/retail/', desc: 'Quản lý bán lẻ, kho, công nợ', detail: 'hàng hóa, giá bán, kho, công nợ' },
  HD_COFFEE: { name: 'HD Coffee', color: '#C08552', icon: '/assets/logo/hd-coffee-icon.svg', url: '/coffee/', desc: 'Quản lý quán cà phê, trà sữa', detail: 'thực đơn, bàn, ca, kho' },
  HD_EMPLOYEES: { name: 'HD Employees', color: '#F472B6', icon: '/assets/logo/hd-employees-icon.svg', url: '/employees/', desc: 'Chấm công, tính lương, nhân sự', detail: 'ca làm, chấm công, lương' },
  HD_SPORTHUB: { name: 'HD SportHub', color: '#1976D2', icon: '/assets/logo/hd-sporthub-icon.svg', url: '/sporthub/', desc: 'Quản lý sân thể thao thông minh', detail: 'cụm sân, sân, lịch đặt, tài khoản' },
  HD_UTBIZ: { name: 'ÚtBiz', color: '#A78BFA', icon: '/assets/logo/hd-bizflow-icon.svg', url: '/utbiz/', desc: 'Sản phẩm nội bộ, không bán', detail: 'kho, mua bán, sản xuất' }
};
const ORDER = ['HD_FLEET', 'HD_RETAIL', 'HD_COFFEE', 'HD_EMPLOYEES', 'HD_SPORTHUB', 'HD_UTBIZ'];
const ST = {
  ACTIVE: { label: 'Đang dùng', color: 'var(--good)', cls: 'good' },
  TRIAL: { label: 'Dùng thử', color: 'var(--info)', cls: 'info' },
  GRACE: { label: 'Gia hạn 72h', color: 'var(--warn)', cls: 'warn' },
  EXPIRED: { label: 'Hết hạn', color: 'var(--off)', cls: '' },
  SUSPENDED: { label: 'Bị khóa', color: 'var(--bad)', cls: 'bad' },
  DRAFT: { label: 'Chưa bắt đầu', color: 'var(--soft)', cls: '' },
  NONE: { label: 'Chưa kích hoạt', color: 'var(--soft)', cls: '' }
};
const STATE_ORDER = ['ACTIVE', 'TRIAL', 'GRACE', 'EXPIRED', 'SUSPENDED', 'DRAFT', 'NONE'];
const ERR = {
  PLATFORM_MFA_REQUIRED: 'Cần đăng nhập bằng tài khoản Platform Admin và nhập mã 2 lớp.',
  BANK_REF_REQUIRED: 'Nhập mã giao dịch ngân hàng trước khi duyệt.',
  INVOICE_NOT_PENDING: 'Hóa đơn này đã được xử lý.',
  INVOICE_PENDING: 'Thuê bao này đang có một hóa đơn chờ thanh toán. Duyệt hoặc từ chối hóa đơn đó trước.',
  PLAN_NOT_PRICED: 'Gói này chưa có giá cho kỳ đã chọn.',
  INVALID_PLAN: 'Gói không hợp lệ: kiểm tra giá, số tài khoản và giới hạn (số nguyên dương).',
  PLAN_NOT_FOUND: 'Không tìm thấy gói này.',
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
  NO_SUBSCRIPTION: 'Thuê bao chưa được kích hoạt trong app.',
  TENANT_NOT_FOUND: 'Không tìm thấy thuê bao.',
  ACCOUNT_NOT_IN_TENANT: 'Tài khoản này không thuộc thuê bao.',
  OWN_MFA_SELF_SERVICE: 'Xác thực 2 lớp của chính bạn bật/tắt ở mục Bảo mật 2 lớp.',
  PLATFORM_ADMIN_MFA: 'Không tắt 2 lớp của Platform Admin khác tại đây. Người đó tự tắt trong Core.',
  MFA_NOT_ENABLED: 'Tài khoản này chưa bật xác thực 2 lớp.'
};

let sess = null;
try { sess = JSON.parse(sessionStorage.getItem('hdcore.sess') || 'null'); } catch (e) { sess = null; }
const ui = { view: 'overview', app: null, filter: null, q: '', sel: null, tab: 'sub', data: {}, tenant: null, accounts: null, busy: false, mfa: null, loginErr: '', sec: { enroll: null } };

// ---------- Bộ màu (chuẩn hệ sinh thái: mặc định Tự động theo lịch, Noel → Tết 2027) ----------
const MODE_KEY = 'hd-core.mode', SEASON_KEY = 'hd-core.festive.choice.2027';
const PALETTE_IDS = { slate: 'slate', blossom: 'blossom', violet: 'violet', lagoon: 'lagoon', forest: 'forest', mono: 'mono', crimson: 'crimson' };
let mode = 'auto';
try { mode = localStorage.getItem(MODE_KEY) || 'auto'; } catch (e) { /* không có localStorage */ }
if (!['auto', 'light', 'dark'].includes(mode)) mode = 'auto';
function hdPeriod(now = Date.now()) { return now < Date.parse('2027-01-01T00:00:00+07:00') ? 'noel' : 'tet'; }
function hdChoice() { try { const v = JSON.parse(localStorage.getItem(SEASON_KEY) || 'null'); if (v && v.period === hdPeriod()) return v.value; } catch (e) { /* bỏ qua */ } return 'auto'; }
function hdSave(v) { try { if (v === 'auto') localStorage.removeItem(SEASON_KEY); else localStorage.setItem(SEASON_KEY, JSON.stringify({ period: hdPeriod(), value: v })); } catch (e) { /* bỏ qua */ } }
function hdActive() { const v = hdChoice(); return v === 'auto' ? hdPeriod() : v; }
function isDark() { return window.HDTheme ? HDTheme.isDark(mode) : mode === 'dark'; }
function applyTheme() {
  const r = document.documentElement, p = hdActive();
  if (p === 'slate') delete r.dataset.palette; else r.dataset.palette = p;
  if (isDark()) r.dataset.dark = ''; else delete r.dataset.dark;
}
applyTheme();
if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
(function watchPeriod() { let p = hdPeriod(); setInterval(() => { if (p !== hdPeriod()) { p = hdPeriod(); applyTheme(); } }, 60000); })();
function themeTools() {
  const box = h('span', { class: 'theme' });
  if (window.HDTheme) HDTheme.mount(box, {
    ids: PALETTE_IDS,
    before: [{ id: 'auto', name: 'Tự động theo lịch', note: 'Giáng sinh → Tết 2027' }],
    after: [{ id: 'noel', name: 'Giáng sinh', sw: ['#124735', '#176048', '#A52E46', '#E9C67A', '#EFF7F1', '#FFFFFF'] },
      { id: 'tet', name: 'Tết 2027', sw: ['#96283A', '#A72C3C', '#A52E46', '#FFDC85', '#FFF5E4', '#FFFFFF'] }],
    get: () => ({ palette: hdChoice(), mode }),
    set: (x) => { hdSave(x.palette); mode = x.mode; try { localStorage.setItem(MODE_KEY, mode); } catch (e) { /* bỏ qua */ } applyTheme(); syncLanding(x); }
  });
  return box;
}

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
const daysLeft = (s) => s ? Math.ceil((new Date(s) - Date.now()) / 864e5) : null;
function statePill(s) { const x = ST[s] || ST.NONE; return h('span', { class: ('pill ' + x.cls).trim() }, x.label); }
function errText(e) {
  const m = String(e && e.message || e);
  if (/hd_core_pricing/.test(m)) return 'CSDL chưa có hàm bảng giá của Core. Chạy file SQL "buoc-gia-goi-core.sql" trong Supabase.';
  if (/hd_core_appearance/.test(m)) return 'CSDL chưa có hàm giao diện trang chủ. Chạy file SQL "buoc-giao-dien-trang-chu.sql" trong Supabase.';
  if (/hd_core_accounts/.test(m)) return 'CSDL chưa có hàm tài khoản của Core. Chạy file SQL "buoc-core-tai-khoan-2-lop.sql" trong Supabase.';
  return ERR[m] || m;
}
function appIcon(code, cls) { const a = APPS[code] || {}; return h('span', { class: 'appicon ' + (cls || ''), style: `--app:${a.color || '#999'}` }, h('img', { src: a.icon || '/assets/logo/hd-bizflow-icon.svg', alt: '' })); }
function meter(used, max) {
  const pct = max ? Math.min(100, Math.round((used || 0) / max * 100)) : 0;
  return h('span', { class: 'meter' + (pct >= 100 ? ' full' : pct >= 80 ? ' near' : '') }, h('i', { style: `width:${pct}%` }));
}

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
async function rpc(fn, action, data) {
  const t = await accessToken();
  const r = await fetch(SB + '/rest/v1/rpc/' + fn, {
    method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_action: action, p_data: data || {} })
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && (j.message || j.error)) || ('Lỗi ' + r.status));
  return j;
}
const core = (action, data) => rpc('hd_core_admin', action, data);
const accounts = (action, data) => rpc('hd_core_accounts', action, data);

// ---------- Xác thực 2 lớp (TOTP của Supabase, dùng chung mọi app HD BizFlow) ----------
async function myFactors() {
  const user = await authCall('user', null, 'GET');
  return { email: user.email, all: user.factors || [], verified: (user.factors || []).filter((x) => x.factor_type === 'totp' && x.status === 'verified') };
}
async function startEnroll() {
  // Bỏ các lần đăng ký dở dang (chưa xác nhận) rồi tạo thiết bị mới.
  const f = await myFactors();
  for (const x of f.all.filter((y) => y.status !== 'verified')) { try { await authCall('factors/' + x.id, null, 'DELETE'); } catch (e) { /* bỏ qua */ } }
  const name = 'HD Core ' + new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
  const e = await authCall('factors', { factor_type: 'totp', friendly_name: name, issuer: 'HD BizFlow' });
  return { id: e.id, qr: e.totp && e.totp.qr_code, secret: e.totp && e.totp.secret };
}
async function verifyFactor(fid, code) {
  const c = await authCall(`factors/${fid}/challenge`, {});
  saveSession(await authCall(`factors/${fid}/verify`, { challenge_id: c.id, code: String(code).replace(/\s/g, '') }));
}
function enrollBox(en, onDone, onCancel) {
  const qr = /^data:image\/svg\+xml/.test(en.qr || '') ? h('img', { class: 'qr', src: en.qr, alt: 'Mã QR xác thực 2 lớp' }) : null;
  const err = h('p', { class: 'err', role: 'alert' });
  return h('form', { class: 'enroll', onsubmit: async (ev) => {
    ev.preventDefault(); const b = ev.target.querySelector('button[type=submit]'); b.disabled = true; err.textContent = '';
    try { await verifyFactor(en.id, ev.target.code.value); await onDone(); }
    catch (e) { err.textContent = /invalid/i.test(e.message) ? 'Mã không đúng hoặc đã hết hạn.' : errText(e); b.disabled = false; }
  } },
  h('p', { class: 'note' }, '1. Mở ứng dụng xác thực (Google Authenticator, Microsoft Authenticator…) và quét mã QR.'),
  qr, en.secret ? h('p', { class: 'note' }, 'Hoặc nhập khóa: ', h('code', { class: 'secret' }, en.secret)) : null,
  h('label', {}, '2. Nhập mã 6 số ứng dụng hiện ra', h('input', { name: 'code', class: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', required: true, maxlength: 7 })),
  err, h('div', { class: 'row' }, h('button', { class: 'btn', type: 'submit' }, 'Bật xác thực 2 lớp'), onCancel ? h('button', { class: 'btn ghost', type: 'button', onclick: onCancel }, 'Hủy') : null));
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
  const f = await myFactors();
  ui.mfa = { factors: f.verified, enroll: null }; render();
}
async function doVerify(ev) {
  ev.preventDefault();
  const f = ev.target; const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
  try {
    await verifyFactor(f.factor ? f.factor.value : ui.mfa.factors[0].id, f.code.value);
    ui.mfa = null; await afterLogin();
  } catch (e) { ui.loginErr = /invalid/i.test(e.message) ? 'Mã không đúng hoặc đã hết hạn.' : errText(e); btn.disabled = false; render(); }
}
async function logout() {
  try { if (sess) await authCall('logout', {}); } catch (e) { /* phiên đã hết */ }
  clearSession(); ui.mfa = null; ui.data = {}; ui.sel = null; ui.sec = { enroll: null }; render();
}
function loginView() {
  const brand = h('div', { class: 'brand' }, h('img', { src: '/assets/logo/hd-bizflow-icon.svg', alt: '' }),
    h('div', {}, h('b', {}, 'HD BizFlow Core'), h('small', {}, 'Cài đặt toàn hệ sinh thái · chỉ Platform Admin')));
  const err = ui.loginErr ? h('p', { class: 'err', role: 'alert' }, ui.loginErr) : null;
  const apps = h('div', { class: 'loginapps', 'aria-hidden': 'true' }, ORDER.map((c) => appIcon(c, 'sm')));
  const top = h('div', { class: 'logintop' }, h('a', { href: '/', class: 'back' }, '← Trang chủ HD BizFlow'));
  let form;
  if (ui.mfa && !ui.mfa.factors.length) {
    form = h('div', { class: 'card loginbox' }, brand,
      h('h2', {}, 'Bật xác thực 2 lớp'),
      h('p', { class: 'note' }, 'Core bắt buộc xác thực 2 lớp. Tài khoản này chưa bật, bật ngay tại đây (dùng chung cho mọi app HD BizFlow).'),
      ui.mfa.enroll ? enrollBox(ui.mfa.enroll, async () => { ui.mfa = null; await afterLogin(); }, null)
        : h('button', { class: 'btn', type: 'button', onclick: async (ev) => {
          ev.target.disabled = true;
          try { ui.mfa.enroll = await startEnroll(); } catch (e) { ui.loginErr = errText(e); }
          render();
        } }, 'Bắt đầu: hiện mã QR'),
      err, h('button', { class: 'btn ghost', type: 'button', onclick: logout }, 'Đăng nhập tài khoản khác'));
  } else if (ui.mfa) {
    const many = ui.mfa.factors.length > 1;
    form = h('form', { class: 'card loginbox', onsubmit: doVerify }, brand,
      h('p', { class: 'note' }, 'Nhập mã 6 số từ ứng dụng xác thực. Dùng chung mã 2 lớp với mọi app HD BizFlow.'),
      many ? h('label', {}, 'Thiết bị', h('select', { name: 'factor' }, ui.mfa.factors.map((x) => h('option', { value: x.id }, x.friendly_name || x.id)))) : null,
      h('label', {}, 'Mã xác thực 2 lớp', h('input', { name: 'code', class: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', required: true, maxlength: 7, autofocus: true })),
      err, h('button', { class: 'btn', type: 'submit' }, 'Xác nhận'),
      h('button', { class: 'btn ghost', type: 'button', onclick: logout }, 'Đăng nhập tài khoản khác'));
  } else {
    form = h('form', { class: 'card loginbox', onsubmit: doLogin }, brand,
      h('label', {}, 'Email', h('input', { name: 'email', type: 'email', autocomplete: 'username', required: true, autofocus: true, value: ui.email || null })),
      h('label', {}, 'Mật khẩu', h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true })),
      err, h('button', { class: 'btn', type: 'submit' }, 'Đăng nhập Core'),
      h('p', { class: 'note' }, 'Dùng tài khoản chung của hệ sinh thái HD BizFlow. Chỉ Platform Admin vào được, bắt buộc xác thực 2 lớp.'));
  }
  return h('div', { class: 'login' }, top, apps, form);
}

// ---------- Điều hướng ----------
async function go(view, app) {
  ui.view = view; ui.app = app || null; ui.filter = null; ui.q = ''; ui.sel = null; ui.drawerShown = false; ui.tenant = null; ui.accounts = null; ui.sec = { enroll: null };
  render(); await load();
}
async function load() {
  try {
    if (!ui.data.overview || ui.view === 'overview') ui.data.overview = await core('overview');
    if (ui.view === 'overview' || ui.view === 'pending') ui.data.todos = await core('todos');
    if (ui.view === 'app') ui.data.tenants = await core('tenants', { product: ui.app });
    if (ui.view === 'audit') ui.data.audit = await core('audit');
    if (ui.view === 'pricing') ui.data.pricing = await pricing('get');
    if (ui.view === 'look') ui.data.look = await appearance('get');
    if (ui.view === 'security') ui.data.me = await myFactors();
    if (ui.view === 'app' && ui.sel) {
      ui.tenant = await core('tenant', { tenant_id: ui.sel });
      try { ui.accounts = await accounts('list', { tenant_id: ui.sel }); } catch (e) { ui.accounts = { error: errText(e) }; }
    }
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
async function openTenant(product, id, tab) {
  const same = ui.view === 'app' && ui.app === product;
  ui.view = 'app'; ui.app = product; ui.sel = id; ui.tab = tab || 'sub'; ui.tenant = null; ui.accounts = null;
  if (!same) { ui.filter = null; ui.q = ''; ui.data.tenants = null; }
  render(); await load();
}
function closeTenant() { ui.drawerShown = false; ui.sel = null; ui.tenant = null; ui.accounts = null; render(); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.sel && !document.querySelector('.hdt-scrim')) closeTenant(); });

function navView() {
  const ov = ui.data.overview;
  const counts = {}; (ov ? ov.products : []).forEach((p) => { counts[p.code] = p.tenants; });
  const pend = ov ? ov.pending.count : 0;
  const cur = (v, a) => (ui.view === v && ui.app === (a || null)) ? 'page' : null;
  return h('nav', { 'aria-label': 'Điều hướng' },
    h('div', { class: 'brand' }, h('span', { class: 'logo' }, h('img', { src: '/assets/logo/hd-bizflow-icon.svg', alt: '' })), h('b', {}, 'HD BizFlow Core'), h('small', {}, 'Cài đặt toàn hệ sinh thái')),
    h('button', { 'aria-current': cur('overview'), onclick: () => go('overview') }, 'Tổng quan'),
    h('button', { 'aria-current': cur('pending'), onclick: () => go('pending') }, 'Hóa đơn chờ duyệt', h('span', { class: 'n' }, pend || '')),
    h('div', { class: 'sec' }, 'Ứng dụng'),
    ORDER.map((c) => h('button', { 'aria-current': cur('app', c), onclick: () => go('app', c) },
      appIcon(c, 'xs'), appName(c), h('span', { class: 'n' }, counts[c] ?? ''))),
    h('div', { class: 'sec' }, 'Hệ thống'),
    h('button', { 'aria-current': cur('pricing'), onclick: () => go('pricing') }, 'Bảng giá & thanh toán'),
    h('button', { 'aria-current': cur('look'), onclick: () => go('look') }, 'Giao diện trang chủ'),
    h('button', { 'aria-current': cur('security'), onclick: () => go('security') }, 'Bảo mật 2 lớp'),
    h('button', { 'aria-current': cur('audit'), onclick: () => go('audit') }, 'Nhật ký'),
    h('div', { class: 'grow' }),
    h('a', { class: 'navlink', href: '/' }, '← Trang chủ HD BizFlow'),
    h('button', { onclick: logout }, 'Đăng xuất'));
}

// ---------- Tổng quan: mỗi App một thẻ ----------
function appStats(p) {
  const s = (p && p.states) || {};
  return { total: p ? p.tenants : 0, active: s.ACTIVE || 0, trial: s.TRIAL || 0, attention: (s.GRACE || 0) + (s.EXPIRED || 0) + (s.SUSPENDED || 0), addons: p ? p.addons : 0 };
}
function stateBar(p) {
  const tot = (p && p.tenants) || 1;
  return h('span', { class: 'bar' }, STATE_ORDER.filter((k) => p && p.states[k]).map((k) => h('span', { title: ST[k].label + ': ' + p.states[k], style: `width:${p.states[k] / tot * 100}%;background:${ST[k].color}` })));
}
function overviewView() {
  const ov = ui.data.overview, td = ui.data.todos;
  if (!ov) return h('p', { class: 'empty' }, 'Đang tải…');
  const sum = (k) => ov.products.filter((p) => p.sellable).reduce((a, p) => a + (p.states[k] || 0), 0);
  const thisMonth = ov.revenue[ov.revenue.length - 1] || { total: 0, by_product: {} };
  const kpis = [
    ['Thuê bao đang dùng', sum('ACTIVE'), 'gồm cả add-on, trên 4 app bán ra'],
    ['Đang dùng thử', sum('TRIAL'), ov.trial_ending_7d + ' thuê bao hết thử trong 7 ngày'],
    ['Cần chú ý', sum('GRACE') + sum('EXPIRED') + sum('SUSPENDED'), 'gia hạn 72h, hết hạn, bị khóa'],
    ['Đã thu tháng này', mil(thisMonth.total) + ' tr', ov.pending.count + ' hóa đơn chờ · ' + money(ov.pending.total)]
  ];
  const max = Math.max(1, ...ov.revenue.map((m) => m.total));
  return h('div', { class: 'stack' },
    h('div', { class: 'kpis' }, kpis.map(([l, v, s], i) => h('div', { class: i === 0 ? 'card kpi hero' : 'card kpi' }, h('div', { class: 'l' }, l), h('div', { class: 'v' }, v), h('div', { class: 's' }, s)))),
    h('section', {}, h('h2', {}, 'Ứng dụng trong hệ sinh thái'),
      h('div', { class: 'legend' }, STATE_ORDER.slice(0, 5).map((k) => h('span', {}, h('i', { style: `background:${ST[k].color}` }), ST[k].label))),
      h('div', { class: 'apps' }, ORDER.map((c) => {
        const p = ov.products.find((x) => x.code === c), s = appStats(p), A = APPS[c];
        const pend = (td ? td.invoices : []).filter((i) => i.product === c).length;
        return h('button', { class: 'card apptile', style: `--app:${A.color}`, onclick: () => go('app', c) },
          h('div', { class: 'tilehead' }, appIcon(c), h('div', {}, h('b', {}, A.name), h('small', {}, A.desc))),
          h('div', { class: 'big' }, h('span', { class: 'v' }, s.total), h('span', { class: 'note' }, ' thuê bao')),
          stateBar(p),
          h('div', { class: 'tilestats' },
            p && p.sellable ? [h('span', {}, h('b', {}, s.active), ' đang dùng'), h('span', {}, h('b', {}, s.trial), ' dùng thử'), h('span', { class: s.attention ? 'warn' : '' }, h('b', {}, s.attention), ' cần chú ý')]
              : h('span', {}, 'Nội bộ, không bán')),
          h('div', { class: 'tilefoot' },
            p && p.sellable ? h('span', {}, 'Thu tháng này ', h('b', {}, money((thisMonth.by_product || {})[c] || 0))) : h('span', {}, ' '),
            pend ? h('span', { class: 'pill info' }, pend + ' HĐ chờ') : null,
            s.addons ? h('span', { class: 'pill' }, s.addons + ' add-on') : null,
            h('span', { class: 'go' }, 'Xem thuê bao →')));
      }))),
    h('div', { class: 'grid2' },
      h('section', { class: 'card' }, h('h2', {}, 'Cần xử lý'), todoList(td)),
      h('section', { class: 'card' }, h('h2', {}, 'Đã thu theo tháng (triệu đồng)'),
        h('div', { class: 'chart' }, ov.revenue.map((m) => h('div', {}, h('span', {}, mil(m.total)), h('i', { style: `height:${Math.max(3, m.total / max * 130)}px`, title: Object.entries(m.by_product).map(([k, v]) => appName(k) + ': ' + money(v)).join(', ') }), h('span', {}, 'T' + Number(m.month.slice(5)))))),
        h('p', { class: 'note' }, 'Từ hóa đơn chung đã thu. ÚtBiz nội bộ không có hóa đơn.'))));
}
function todoList(td) {
  if (!td) return h('p', { class: 'empty' }, 'Đang tải…');
  const items = [];
  const item = (pill, text, product, id, tab) => h('div', { class: 'item' }, pill, h('span', { class: 't' }, text), h('span', { class: 'a' }, appIcon(product, 'xs'), appName(product)),
    h('button', { class: 'btn sm ghost', onclick: () => openTenant(product, id, tab) }, 'Mở'));
  td.invoices.forEach((i) => items.push(item(h('span', { class: 'pill info' }, 'Chờ duyệt'), `${i.tenant} · ${money(i.total)} · ${i.plan || ''}${i.months === 12 ? ' (năm)' : ''}`, i.product, i.tenant_id, 'sub')));
  td.grace.forEach((t) => items.push(item(statePill('GRACE'), `${t.name} hết hạn ${day(t.expires_at)}`, t.product, t.id)));
  td.trial_ending.forEach((t) => items.push(item(statePill('TRIAL'), `${t.name} hết dùng thử ${day(t.expires_at)}`, t.product, t.id)));
  return items.length ? items : h('p', { class: 'empty' }, 'Không có việc cần xử lý.');
}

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
    h('div', { class: 'row spread' },
      h('b', {}, (showTenant ? i.tenant + ' · ' : '') + money(i.total)),
      h('span', { class: 'note' }, i.source === 'addon_order' ? `${i.description} · lập ${dtime(i.issued_at)}` : `${appName(i.product)} · ${i.plan || ''} · ${i.months === 12 ? '1 năm' : (i.months || 1) + ' tháng'}${i.addon_vnd ? ' · gồm HD Employees ' + money(i.addon_vnd) : ''} · lập ${dtime(i.issued_at)}`)),
    h('div', { class: 'note' }, 'Nội dung chuyển khoản: ', h('b', {}, i.payment_ref || i.code)),
    h('div', { class: 'row' }, ref,
      h('button', { class: 'btn sm', disabled: ui.busy, onclick: () => act('invoice_approve', { invoice_id: i.id, bank_ref: ref.value.trim() }, i.source === 'addon_order' ? 'Đã duyệt, HD Employees đã mở.' : 'Đã duyệt, thuê bao đã gia hạn.') }, 'Duyệt đã thu'),
      h('button', { class: 'btn sm ghost', disabled: ui.busy, onclick: () => confirm('Từ chối hóa đơn ' + (i.payment_ref || i.code) + '?') && act('invoice_reject', { invoice_id: i.id }, 'Đã từ chối hóa đơn.') }, 'Từ chối')));
}

// ---------- Một App: thẻ thuê bao ----------
function appView() {
  const A = APPS[ui.app], rows = ui.data.tenants, ov = ui.data.overview;
  const p = ov && ov.products.find((x) => x.code === ui.app), s = appStats(p);
  const thisMonth = ov ? (ov.revenue[ov.revenue.length - 1] || {}).by_product || {} : {};
  const hero = h('section', { class: 'card apphero', style: `--app:${A.color}` },
    appIcon(ui.app, 'lg'),
    h('div', { class: 'grow1' }, h('h2', {}, A.name), h('p', { class: 'note' }, A.desc + '. Cài đặt thuê bao ngay tại đây; cài đặt nghiệp vụ (' + A.detail + ') làm trong app.')),
    h('div', { class: 'herostats' },
      [['Thuê bao', s.total], ['Đang dùng', s.active], ['Dùng thử', s.trial], ['Cần chú ý', s.attention]].map(([l, v]) => h('div', {}, h('b', {}, v), h('span', {}, l))),
      p && p.sellable ? h('div', {}, h('b', {}, mil(thisMonth[ui.app]) + ' tr'), h('span', {}, 'Thu tháng này')) : null),
    h('a', { class: 'btn ghost sm', href: A.url, target: '_blank', rel: 'noopener' }, 'Mở ' + A.name + ' ↗'));
  if (!rows) return h('div', { class: 'stack' }, hero, h('p', { class: 'empty' }, 'Đang tải…'));
  const c = {}; rows.forEach((r) => { c[r.state] = (c[r.state] || 0) + 1; });
  const keys = STATE_ORDER.filter((k) => c[k]);
  const list = rows.filter((r) => !ui.filter || r.state === ui.filter);
  const grid = h('div', { class: 'subs' }, list.length ? list.map(subCard) : h('p', { class: 'empty' }, 'Không có thuê bao.'));
  const search = h('input', { type: 'search', class: 'search', placeholder: 'Tìm thuê bao, chủ tài khoản…', 'aria-label': 'Tìm thuê bao', value: ui.q || null, oninput: (e) => { ui.q = e.target.value; filterCards(grid); } });
  filterCards(grid);
  return h('div', { class: 'stack' }, hero,
    h('div', { class: 'toolbar' },
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Lọc theo trạng thái' },
        h('button', { class: 'chip', 'aria-pressed': ui.filter ? 'false' : 'true', onclick: () => { ui.filter = null; render(); } }, 'Tất cả ', h('b', {}, rows.length)),
        keys.map((k) => h('button', { class: 'chip', 'aria-pressed': ui.filter === k ? 'true' : 'false', onclick: () => { ui.filter = ui.filter === k ? null : k; render(); } },
          h('i', { class: 'dot', style: `background:${ST[k].color}` }), ST[k].label + ' ', h('b', {}, c[k])))),
      search),
    grid,
    ui.sel ? drawer() : null);
}
function filterCards(grid) {
  const q = (ui.q || '').trim().toLowerCase();
  grid.querySelectorAll('.sub').forEach((el) => { el.hidden = !!q && !el.dataset.q.includes(q); });
}
function expiryText(r) {
  if (r.kind === 'internal') return 'Không giới hạn';
  if (!r.expires_at) return '—';
  const d = daysLeft(r.expires_at);
  return (d >= 0 ? `Còn ${d} ngày` : `Quá ${-d} ngày`) + ' · ' + day(r.expires_at);
}
function subCard(r) {
  const d = daysLeft(r.expires_at);
  return h('button', { class: 'card sub' + (r.id === ui.sel ? ' on' : ''), 'data-q': [r.name, r.owner, r.customer, r.plan].join(' ').toLowerCase(), onclick: () => openTenant(ui.app, r.id) },
    h('div', { class: 'subtop' }, h('b', {}, r.name), statePill(r.state)),
    h('div', { class: 'note ell' }, r.owner || 'Chưa có chủ tài khoản'),
    h('div', { class: 'chips' },
      r.plan ? h('span', { class: 'pill' }, r.plan + (r.cycle === 'year' ? ' · năm' : '')) : null,
      r.addon ? h('span', { class: 'pill' }, '+ HD Employees ' + r.addon.plan.replace('EMPLOYEES_ADDON_', '')) : null,
      r.host ? h('span', { class: 'pill' }, 'Add-on của ' + r.host.name) : null,
      r.pending_invoices ? h('span', { class: 'pill info' }, 'HĐ chờ') : null),
    h('div', { class: 'subrow' }, h('span', {}, 'Tài khoản'), h('b', {}, `${r.seats_used ?? '—'}${r.seats ? '/' + r.seats : ''}`), r.seats ? meter(r.seats_used, r.seats) : null),
    h('div', { class: 'subrow' + (d != null && d < 0 && r.kind !== 'internal' ? ' late' : d != null && d <= 7 && r.kind !== 'internal' ? ' soon' : '') }, h('span', {}, 'Hạn dùng'), h('b', {}, expiryText(r))));
}

// ---------- Ngăn cài đặt của một thuê bao ----------
function drawer() {
  const t = ui.tenant, A = APPS[ui.app];
  const tabs = [['sub', 'Thuê bao'], ['acc', 'Tài khoản & 2 lớp'], ['inv', 'Hóa đơn'], ['log', 'Nhật ký']];
  const body = !t ? h('p', { class: 'empty' }, 'Đang tải…') : { sub: subTab, acc: accTab, inv: invTab, log: logTab }[ui.tab](t);
  const first = !ui.drawerShown; ui.drawerShown = true; // chỉ chạy hiệu ứng mở lần đầu, không chạy lại mỗi lần vẽ lại
  return h('div', { class: 'scrim' + (first ? ' anim' : ''), onclick: (e) => { if (e.target === e.currentTarget) closeTenant(); } },
    h('aside', { class: 'drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Cài đặt thuê bao', style: `--app:${A.color}` },
      h('div', { class: 'drawhead' }, appIcon(ui.app),
        h('div', { class: 'grow1' }, h('b', {}, t ? t.name : 'Thuê bao'), h('small', {}, A.name + (t ? ' · ' + t.customer : ''))),
        t ? statePill(t.state) : null,
        h('button', { class: 'x', 'aria-label': 'Đóng', onclick: closeTenant }, '×')),
      h('div', { class: 'tabs', role: 'tablist' }, tabs.map(([k, l]) => h('button', { role: 'tab', 'aria-selected': ui.tab === k ? 'true' : 'false', onclick: () => { ui.tab = k; render(); } },
        l, k === 'acc' && Array.isArray(ui.accounts) ? h('span', { class: 'n' }, ui.accounts.length) : null,
        k === 'inv' && t && (t.invoices || []).some((i) => i.status === 'issued') ? h('i', { class: 'dot', style: 'background:var(--info)' }) : null))),
      h('div', { class: 'drawbody' }, body),
      h('div', { class: 'drawfoot' }, h('span', { class: 'note' }, 'Cài đặt nghiệp vụ (' + A.detail + ') làm trong app.'),
        h('a', { class: 'btn sm ghost', href: A.url, target: '_blank', rel: 'noopener' }, 'Mở ' + A.name + ' ↗'))));
}
function subTab(t) {
  const internal = t.kind === 'internal', addon = !!t.host, none = !t.kind;
  const pend = (t.invoices || []).filter((i) => i.status === 'issued');
  const unit = { seats: 'tài khoản', vehicles: 'xe', trips_per_month: 'chuyến/tháng', tables: 'bàn', products: 'sản phẩm' };
  const limits = Object.entries(t.limits || {}).map(([k, v]) => `${v} ${unit[k] || k}`).join(' · ');
  return h('div', {},
    h('div', { class: 'facts' },
      h('div', {}, h('span', {}, 'Gói'), h('b', {}, (t.plan || '—') + (t.cycle === 'year' ? ' · năm' : t.cycle === 'month' ? ' · tháng' : ''))),
      h('div', {}, h('span', {}, 'Giá gói'), h('b', {}, t.monthly_vnd ? money(t.monthly_vnd) + '/tháng' : '—')),
      h('div', {}, h('span', {}, 'Hạn dùng'), h('b', {}, expiryText(t))),
      h('div', {}, h('span', {}, 'Loại'), h('b', {}, ({ paid: 'Trả phí', trial: 'Dùng thử', internal: 'Nội bộ', addon: 'Add-on' })[t.kind] || 'Chưa kích hoạt')),
      h('div', {}, h('span', {}, 'Chủ tài khoản'), h('b', {}, t.owner || '—')),
      h('div', {}, h('span', {}, 'Tài khoản đang dùng'), h('b', {}, `${t.seats_used ?? '—'}${t.seats ? '/' + t.seats : ''}`), t.seats ? meter(t.seats_used, t.seats) : null),
      h('div', {}, h('span', {}, 'Giới hạn gói'), h('b', {}, limits || '—')),
      h('div', {}, h('span', {}, 'Tạo lúc'), h('b', {}, day(t.created_at)))),
    t.host ? h('p', { class: 'note' }, 'Add-on của ', h('b', {}, t.host.name), ' (' + appName(t.host.product) + '): hạn dùng và trạng thái khóa đi theo app chính. ',
      h('button', { class: 'linkbtn', onclick: () => openTenant(t.host.product, t.host.tenant_id) }, 'Mở thuê bao chính')) : null,
    internal ? h('p', { class: 'note' }, 'Sản phẩm nội bộ: không bán, không xuất hóa đơn.') : null,
    none ? h('p', { class: 'note' }, 'Thuê bao chưa được kích hoạt. Cấp dùng thử trong app ' + appName(t.product) + '.') : null,
    pend.map((i) => invoiceBox(i, false)),
    !internal && !addon && !none ? tenantActions(t, pend.length > 0) : null,
    t.addon_plans && t.addon_plans.length ? addonBox(t) : null);
}
function tenantActions(t, hasPending) {
  const plan = h('select', { 'aria-label': 'Gói' }, (t.plans || []).map((p) => h('option', { value: p.id, selected: p.code === t.plan ? true : null }, `${p.code} · ${money(p.month)}/tháng`)));
  const cycle = h('select', { 'aria-label': 'Kỳ' }, h('option', { value: 'month' }, '1 tháng'), h('option', { value: 'year' }, '1 năm (giá 10 tháng)'));
  const days = h('input', { type: 'number', min: 1, max: 90, value: 7, 'aria-label': 'Số ngày dùng thử', class: 'days' });
  return h('div', {},
    hasPending ? null : h('div', { class: 'box' }, h('b', {}, 'Gia hạn / đổi gói: lập hóa đơn QR'),
      h('div', { class: 'row' }, h('label', {}, 'Gói', plan), h('label', {}, 'Kỳ', cycle),
        h('button', { class: 'btn sm', disabled: ui.busy || !(t.plans || []).length, onclick: () => act('invoice_create', { tenant_id: t.id, plan_id: plan.value, cycle: cycle.value }, 'Đã lập hóa đơn. Gửi nội dung chuyển khoản cho khách.') }, 'Lập hóa đơn')),
      t.product === 'HD_FLEET' ? h('p', { class: 'note' }, 'HD Fleet tự tính giá khi nâng gói hoặc đổi kỳ.') : null,
      t.addon ? h('p', { class: 'note' }, 'Hóa đơn gia hạn tự cộng tiền HD Employees, trừ khi khách đã ngừng gia hạn add-on.') : null),
    t.kind === 'trial' && !t.suspended ? h('div', { class: 'box' }, h('b', {}, 'Dùng thử'),
      h('div', { class: 'row' }, h('label', {}, 'Số ngày, tính từ hôm nay', days),
        h('button', { class: 'btn sm ghost', disabled: ui.busy, onclick: () => act('trial_set', { tenant_id: t.id, days: Number(days.value), reason: 'Core' }, 'Đã cấp dùng thử.') }, 'Cấp dùng thử'))) : null,
    h('div', { class: 'box' }, h('b', {}, 'Trạng thái'),
      h('div', { class: 'row spread' },
        h('span', { class: 'note' }, t.suspended ? 'Đang khóa: khách không dùng được app.' : 'Đang mở. Khóa khi khách vi phạm hoặc yêu cầu tạm dừng.'),
        t.suspended
          ? h('button', { class: 'btn sm', disabled: ui.busy, onclick: () => act('suspend', { tenant_id: t.id, suspended: false }, 'Đã mở khóa.') }, 'Mở khóa')
          : h('button', { class: 'btn sm danger', disabled: ui.busy, onclick: () => { const r = prompt('Lý do khóa ' + t.name + ' (khách sẽ không dùng được app):'); if (r !== null) act('suspend', { tenant_id: t.id, suspended: true, reason: r }, 'Đã khóa.'); } }, 'Khóa'))));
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
function accTab() {
  const list = ui.accounts;
  if (!list) return h('p', { class: 'empty' }, 'Đang tải…');
  if (list.error) return h('p', { class: 'err' }, list.error);
  const on = list.filter((a) => a.mfa).length;
  return h('div', {},
    h('div', { class: 'row spread' }, h('b', {}, `${list.length} tài khoản`), h('span', { class: 'pill ' + (on === list.length && on ? 'good' : on ? 'info' : '') }, `${on}/${list.length} đã bật 2 lớp`)),
    list.length ? h('div', { class: 'accs' }, list.map((a) => h('div', { class: 'acc' + (a.active ? '' : ' off') },
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, (a.name || a.email || '?').trim().charAt(0).toUpperCase()),
      h('div', { class: 'grow1' }, h('b', { class: 'ell' }, a.name || a.email), a.name ? h('div', { class: 'note ell' }, a.email) : null,
        h('div', { class: 'chips' }, h('span', { class: 'pill' }, a.role), a.active ? null : h('span', { class: 'pill' }, 'Đã tắt'),
          a.platform_admin ? h('span', { class: 'pill info' }, 'Platform Admin') : null,
          h('span', { class: 'pill ' + (a.mfa ? 'good' : '') }, a.mfa ? '2 lớp: đang bật' : '2 lớp: chưa bật'))),
      a.mfa && !a.platform_admin ? h('button', { class: 'btn sm ghost', disabled: ui.busy, onclick: () => mfaReset(a) }, 'Tắt 2 lớp') : null)))
      : h('p', { class: 'empty' }, 'Chưa có tài khoản.'),
    h('p', { class: 'note' }, 'Xác thực 2 lớp gắn với từng người và dùng chung mọi app HD BizFlow. Bật phải làm trên điện thoại của chính người dùng (trong app, mục Tài khoản). ',
      'Core tắt được khi khách mất hoặc đổi điện thoại: khách đăng nhập lại bằng mật khẩu rồi bật lại. Thêm, bớt tài khoản và phân quyền làm trong app.'));
}
async function mfaReset(a) {
  if (ui.busy || !confirm(`Tắt xác thực 2 lớp của ${a.email}? Người này đăng nhập bằng mật khẩu, rồi tự bật lại trên điện thoại mới.`)) return;
  ui.busy = true; render();
  try { ui.accounts = await accounts('mfa_reset', { tenant_id: ui.sel, user_id: a.user_id }); toast('Đã tắt xác thực 2 lớp của ' + a.email + '.'); ui.tenant = await core('tenant', { tenant_id: ui.sel }); }
  catch (e) { toast(errText(e), true); }
  finally { ui.busy = false; render(); }
}
function invTab(t) {
  const inv = t.invoices || [];
  return h('div', {}, inv.filter((i) => i.status === 'issued').map((i) => invoiceBox(i, false)),
    inv.length ? inv.map((i) => h('div', { class: 'inv' }, h('span', {}, i.payment_ref || i.code), h('span', {}, money(i.total)),
      h('span', { class: 'note' }, ({ issued: 'Chờ thanh toán', paid: 'Đã thu ' + day(i.paid_at), cancelled: 'Đã hủy' })[i.status]))) : h('p', { class: 'empty' }, 'Chưa có hóa đơn.'));
}
function logTab(t) {
  return (t.audit || []).length ? h('div', {}, t.audit.map((a) => h('div', { class: 'log' }, `${dtime(a.at)} · ${a.action} · ${a.actor || 'hệ thống'}`))) : h('p', { class: 'empty' }, 'Chưa có.');
}

// ---------- Bảo mật 2 lớp của chính Platform Admin ----------
function securityView() {
  const me = ui.data.me;
  if (!me) return h('p', { class: 'empty' }, 'Đang tải…');
  const on = me.verified.length > 0;
  return h('div', { class: 'stack' },
    h('section', { class: 'card' },
      h('div', { class: 'row spread' }, h('h2', {}, 'Xác thực 2 lớp của bạn'), h('span', { class: 'pill ' + (on ? 'good' : 'bad') }, on ? 'Đang bật' : 'Đang tắt')),
      h('p', { class: 'note' }, me.email + ' · Mã 2 lớp dùng chung cho Core và mọi app HD BizFlow (Fleet, Retail, Coffee, Employees, ÚtBiz).'),
      me.verified.map((f) => h('div', { class: 'item' }, h('span', { class: 't' }, h('b', {}, f.friendly_name || 'Thiết bị xác thực'), h('div', { class: 'note' }, 'Bật từ ' + day(f.created_at))),
        h('button', { class: 'btn sm ghost', disabled: ui.busy, onclick: () => removeFactor(f, me.verified.length === 1) }, 'Tắt'))),
      ui.sec.enroll
        ? h('div', { class: 'box' }, h('b', {}, 'Thêm thiết bị xác thực'), enrollBox(ui.sec.enroll, async () => { ui.sec.enroll = null; toast('Đã bật thêm thiết bị xác thực.'); await load(); }, () => { ui.sec.enroll = null; render(); }))
        : h('div', { class: 'actions' }, h('button', { class: 'btn sm', disabled: ui.busy, onclick: async () => {
          try { ui.sec.enroll = await startEnroll(); } catch (e) { toast(errText(e), true); }
          render();
        } }, on ? 'Thêm thiết bị (điện thoại dự phòng)' : 'Bật xác thực 2 lớp'))),
    h('section', { class: 'card' }, h('h2', {}, 'Tài khoản của khách'),
      h('p', { class: 'note' }, 'Xem ai đã bật 2 lớp và tắt 2 lớp cho khách mất điện thoại: mở App → chọn thuê bao → thẻ "Tài khoản & 2 lớp".')));
}
async function removeFactor(f, last) {
  const msg = last ? 'Tắt thiết bị cuối cùng? Core bắt buộc 2 lớp: bạn sẽ bị đăng xuất, lần đăng nhập sau Core hướng dẫn bật lại ngay.'
    : 'Tắt thiết bị "' + (f.friendly_name || f.id) + '"? Thiết bị này không tạo mã đăng nhập được nữa.';
  if (ui.busy || !confirm(msg)) return;
  ui.busy = true; render();
  try {
    await authCall('factors/' + f.id, null, 'DELETE');
    toast('Đã tắt thiết bị xác thực.');
    if (last) { ui.busy = false; return logout(); }
    await load();
  } catch (e) { toast(errText(e), true); }
  finally { ui.busy = false; render(); }
}

// ---------- Bảng giá & thanh toán (nguồn duy nhất cho Pilot và các App) ----------
const pricing = (action, data) => rpc('hd_core_pricing', action, data);
async function savePricing(action, data, okMsg) {
  if (ui.busy) return;
  ui.busy = true; render();
  try { ui.data.pricing = await pricing(action, data); toast(okMsg || 'Đã lưu.'); }
  catch (e) { toast(errText(e), true); }
  finally { ui.busy = false; render(); }
}
const LIMIT_FIELDS = { HD_FLEET: [['vehicles', 'Số xe'], ['trips', 'Chuyến/tháng (trống = không giới hạn)']], HD_COFFEE: [['tables', 'Số bàn (trống = không giới hạn)']], HD_RETAIL: [['products', 'Số mặt hàng (trống = không giới hạn)']], HD_EMPLOYEES: [], HD_SPORTHUB: [['courts', 'Số sân (trống = không giới hạn)']] };
const LIMIT_KEY = { trips: 'trips_per_month' };
function planForm(product, pl, addon) {
  const fields = LIMIT_FIELDS[product] || [];
  const inp = (name, val, label, type) => h('label', { class: 'f' }, label, h('input', { name, type: type || 'number', min: '0', value: val == null ? '' : val }));
  const f = h('form', { class: 'box', onsubmit: (ev) => {
    ev.preventDefault();
    const d = new FormData(ev.target), ch = { display_name: String(d.get('name') || '').trim(), monthly_vnd: Number(d.get('month')), seats: Number(d.get('accounts')) };
    for (const [k] of fields) { const v = String(d.get(k) || '').trim(); ch[LIMIT_KEY[k] || k] = v === '' ? null : Number(v); }
    savePricing('plan_save', { product, code: pl.code, changes: ch }, 'Đã lưu gói ' + ch.display_name + '. Pilot và các App dùng giá mới.');
  } },
    h('div', { class: 'row spread' }, h('b', {}, (addon ? 'Add-on ' : '') + pl.name), h('span', { class: 'note' }, 'Mã ' + pl.code + ' · phiên bản ' + pl.version + ' · năm ' + money(pl.month * 10))),
    h('div', { class: 'row' }, inp('name', pl.name, 'Tên gói', 'text'), inp('month', pl.month, 'Giá tháng (đ)'), inp('accounts', pl.accounts, 'Số tài khoản'),
      fields.map(([k, lab]) => inp(k, pl[k], lab))),
    h('div', { class: 'actions' }, h('button', { class: 'btn sm', type: 'submit', disabled: ui.busy }, 'Lưu gói')));
  return f;
}
function pricingView() {
  const d = ui.data.pricing;
  if (!d) return h('p', { class: 'empty' }, 'Đang tải…');
  const b = d.bank || {}, g = d.golive || {};
  const bankForm = h('form', { class: 'box', onsubmit: (ev) => {
    ev.preventDefault(); const x = new FormData(ev.target);
    savePricing('bank_save', { bank_name: x.get('bank_name'), bank_bin: x.get('bank_bin'), account_no: x.get('account_no'), account_name: x.get('account_name'), note: x.get('note') }, 'Đã lưu tài khoản nhận. Mọi App dùng tài khoản này.');
  } },
    h('div', { class: 'row' },
      h('label', { class: 'f' }, 'Ngân hàng', h('input', { name: 'bank_name', value: b.bank_name || '', required: true, placeholder: 'Vietcombank' })),
      h('label', { class: 'f' }, 'Mã BIN (6 số, theo NAPAS)', h('input', { name: 'bank_bin', value: b.bank_bin || '', required: true, inputmode: 'numeric', pattern: '[0-9]{6}', placeholder: '970436' }))),
    h('div', { class: 'row' },
      h('label', { class: 'f' }, 'Số tài khoản', h('input', { name: 'account_no', value: b.account_no || '', required: true, inputmode: 'numeric', pattern: '[0-9]{6,19}' })),
      h('label', { class: 'f' }, 'Tên chủ tài khoản (không dấu)', h('input', { name: 'account_name', value: b.account_name || '', required: true, pattern: '[A-Za-z0-9 ]{2,50}' }))),
    h('label', { class: 'f' }, 'Ghi chú', h('input', { name: 'note', value: b.note || '', maxlength: '200' })),
    h('div', { class: 'actions' }, h('button', { class: 'btn sm', type: 'submit', disabled: ui.busy }, 'Lưu tài khoản nhận')));
  const goForm = h('form', { class: 'box', onsubmit: (ev) => {
    ev.preventDefault(); const x = new FormData(ev.target);
    savePricing('golive_save', { title: x.get('title'), slots: Number(x.get('slots')), go_live: x.get('go_live'), discount_vnd_month: Number(x.get('discount')), note: x.get('note'), active: x.get('active') === 'on' }, 'Đã lưu ưu đãi Go-live.');
  } },
    h('label', { class: 'f' }, 'Tên chương trình', h('input', { name: 'title', value: g.title || '', required: true })),
    h('div', { class: 'row' },
      h('label', { class: 'f' }, 'Số suất', h('input', { name: 'slots', type: 'number', min: '1', value: g.slots || 20, required: true })),
      h('label', { class: 'f' }, 'Ngày Go-live', h('input', { name: 'go_live', type: 'date', value: g.go_live || '', required: true })),
      h('label', { class: 'f' }, 'Giảm mỗi tháng (đ)', h('input', { name: 'discount', type: 'number', min: '0', value: g.discount_vnd_month ?? 10000, required: true }))),
    h('label', { class: 'f' }, 'Nội dung hiển thị', h('input', { name: 'note', value: g.note || '', maxlength: '500' })),
    h('label', { class: 'row' }, h('input', { name: 'active', type: 'checkbox', checked: g.active !== false, style: 'width:auto;min-height:0' }), 'Đang áp dụng'),
    h('div', { class: 'actions' }, h('button', { class: 'btn sm', type: 'submit', disabled: ui.busy }, 'Lưu ưu đãi')));
  return h('div', { class: 'stack' },
    h('section', { class: 'card' }, h('h2', {}, 'Tài khoản nhận tiền chung'),
      h('p', { class: 'note' }, 'Một tài khoản cho cả hệ sinh thái. Đổi ở đây là mọi App dùng ngay, không vào từng App sửa.'), bankForm),
    ORDER.filter((c) => c !== 'HD_UTBIZ').map((c) => {
      const a = (d.apps || []).find((x) => x.product === c);
      if (!a) return null;
      return h('section', { class: 'card' }, h('div', { class: 'row' }, appIcon(c, 'xs'), h('h2', {}, 'Bảng giá ' + appName(c))),
        h('p', { class: 'note' }, 'Đổi giá hoặc giới hạn tạo phiên bản gói mới; thuê bao đang chạy giữ giá cũ tới khi đổi gói. Năm = 10 tháng.'),
        a.plans.map((pl) => planForm(c, pl, false)), a.addonPlans.map((pl) => planForm(c, pl, true)));
    }),
    h('section', { class: 'card' }, h('h2', {}, 'Ưu đãi Go-live'),
      h('p', { class: 'note' }, 'Chỉ nêu chi tiết ở chương trình này (HD Pilot và trang chủ). Trong App không có điều khoản giá sáng lập riêng.'), goForm));
}

// ---------- Giao diện trang chủ hd-bizflow.vn (khách không tự chỉnh; Core chọn cho mọi khách) ----------
const appearance = (action, data) => rpc('hd_core_appearance', action, data);
const LOOKS = [
  { id: 'auto', name: 'Tự động theo lịch', note: 'Giáng sinh đến hết 31/12, sau đó Tết 2027', sw: ['#124735', '#176048', '#f6d99c', '#a12b39', '#ffdc85'] },
  { id: 'noel', name: 'Giáng sinh', sw: ['#0a3026', '#12533e', '#176048', '#f1f7f3', '#f6d99c'] },
  { id: 'tet', name: 'Tết 2027', sw: ['#8d1d35', '#b5283c', '#a82a39', '#fff5e4', '#ffdc85'] },
  { id: 'original', name: 'HD BizFlow (màu gốc)', sw: ['#0E2F52', '#123B65', '#087EF0', '#35C8CF', '#F5F7FA'] }
];
async function saveLook(change) {
  if (ui.busy) return;
  ui.busy = true; render();
  try { ui.data.look = await appearance('save', change); toast('Đã lưu. Khách mở trang chủ sẽ thấy giao diện mới.'); }
  catch (e) { toast(errText(e), true); }
  finally { ui.busy = false; render(); }
}
// Nút bộ màu ở đầu trang Core đổi luôn trang chủ; xếp hàng để lần bấm cuối thắng.
let landingQueue = Promise.resolve();
function syncLanding(x) {
  landingQueue = landingQueue.then(async () => {
    try {
      ui.data.look = await appearance('save', { palette: x.palette, mode: x.mode });
      const festive = ['auto', 'noel', 'tet'].includes(x.palette);
      toast(festive && x.mode === 'dark' ? 'Đã áp cho Core và trang chủ. Trang chủ lễ hội luôn dùng nền sáng.' : 'Đã áp cho Core và trang chủ.');
    } catch (e) { toast('Trang chủ chưa đổi: ' + errText(e), true); }
    if (ui.view === 'look') render();
  });
}
function lookView() {
  const d = ui.data.look;
  if (!d) return h('p', { class: 'empty' }, 'Đang tải…');
  const all = LOOKS.concat((window.HDTheme ? HDTheme.PALETTES : []).map((p) => ({ id: p.id, name: p.name, sw: p.sw })));
  const festive = d.palette === 'auto' || d.palette === 'noel' || d.palette === 'tet';
  const chip = (x) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(d.palette === x.id), disabled: ui.busy, title: x.note || null, onclick: () => saveLook({ palette: x.id }) },
    h('span', { class: 'sw', 'aria-hidden': 'true' }, x.sw.slice(0, 5).map((c) => h('i', { style: 'background:' + c }))), x.name);
  const modes = [['auto', 'Theo thiết bị của khách'], ['light', 'Luôn sáng'], ['dark', 'Luôn tối']];
  return h('div', { class: 'stack' },
    h('section', { class: 'card' }, h('h2', {}, 'Bộ màu'),
      h('p', { class: 'note' }, 'Trang chủ không còn nút chỉnh giao diện cho khách. Chọn ở đây là áp cho mọi khách. Mặc định Tự động theo lịch.'),
      h('div', { class: 'chips' }, all.map(chip))),
    h('section', { class: 'card' }, h('h2', {}, 'Sáng / Tối'),
      h('p', { class: 'note' }, festive ? 'Giao diện lễ hội luôn dùng nền sáng. Lựa chọn này áp khi chọn màu gốc hoặc một trong 7 bộ màu.' : 'Theo thiết bị: máy khách đang để tối thì trang tối.'),
      h('div', { class: 'chips' }, modes.map(([id, name]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(d.mode === id), disabled: ui.busy, onclick: () => saveLook({ mode: id }) }, name)))),
    h('p', { class: 'note' }, h('a', { href: '/', target: '_blank', rel: 'noopener' }, 'Mở trang chủ để xem ↗'), d.updated_at ? ' · Lưu lần cuối ' + dtime(d.updated_at) : ''));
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
  const title = { overview: 'Tổng quan hệ sinh thái', pending: 'Hóa đơn chờ duyệt', audit: 'Nhật ký', security: 'Bảo mật 2 lớp', pricing: 'Bảng giá & thanh toán', look: 'Giao diện trang chủ', app: appName(ui.app) }[ui.view];
  const body = { overview: overviewView, pending: pendingView, audit: auditView, security: securityView, pricing: pricingView, look: lookView, app: appView }[ui.view]();
  const scroll = window.scrollY;
  mount(h('div', { class: 'shell' + (ui.sel ? ' locked' : '') }, navView(),
    h('main', {}, h('div', { class: 'head' }, h('h1', {}, title), h('span', { class: 'pill good' }, 'Đã xác thực 2 lớp'), themeTools(),
      h('button', { class: 'btn sm ghost', disabled: ui.busy, onclick: () => { ui.data.overview = null; load(); } }, 'Làm mới')), body)));
  window.scrollTo(0, scroll);
}

(async function start() {
  if (!sess) return render();
  try { const me = await core('me'); if (me.platform_admin) return go('overview'); } catch (e) { /* đăng nhập lại */ }
  clearSession(); render();
})();
