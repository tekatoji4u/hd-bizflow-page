/* HD Theme 1.1 – bộ chọn bộ màu + công tắc Sáng/Tối + kiểu giao diện (Chuẩn / Soft UI) dùng chung cho các app HD BizFlow.
   Chuẩn hệ sinh thái = HD Employees: 7 bộ màu (Đá phiến mặc định) + công tắc Sáng/Tối kiểu iOS (như HD-QRNova) + "Theo thiết bị".
   Cần nạp kèm hd-theme.css. Hai tệp giống hệt nhau ở mọi repo; sửa ở đâu thì chép sang các repo khác.
   Không dùng style nội tuyến trong HTML, nên chạy được với CSP style-src 'self'.
   Dùng: HDTheme.mount(chỗ_đặt_nút, {ids, before, after, get, set})
     ids   : {slate:'id-của-app', blossom:..., violet:..., lagoon:..., forest:..., mono:..., crimson:...}
     before: (tùy chọn) [{id, name, note, sw}] hiện trước 7 bộ màu, ví dụ "Tự động theo lịch"
     after : (tùy chọn) [{id, name, note, sw}] hiện sau, ví dụ Giáng sinh, Tết 2027, màu cũ của app
     get() : trả {palette:'id-của-app', mode:'auto'|'light'|'dark'}
     set(x): nhận {palette, mode}; app tự lưu và tô màu
     HDTheme.isDark(mode) cho biết đang tối hay sáng.
   Kiểu giao diện (1.1): 'std' (Chuẩn) hoặc 'soft' (Soft UI), lưu ở localStorage khóa 'hd.ui.style'.
     Các app cùng chạy dưới www.hd-bizflow.vn nên dùng chung khóa này: bật ở một app là mọi app trên máy đổi theo.
     Tệp tự gắn <html data-hd-style="soft"> khi nạp; mỗi app tự viết CSS cho [data-hd-style="soft"] bằng các biến --hds-* trong hd-theme.css.
     HDTheme.getStyle() / HDTheme.setStyle('std'|'soft'). */
(function () {
  'use strict';
  var PALETTES = [
    { id: 'slate', name: 'Đá phiến', sw: ['#06141B', '#11212D', '#253745', '#4A5C6A', '#9BA8AB', '#CCD0CF'],
      light: { card: '#FFFFFF', ink: '#06141B', muted: '#4A5C6A', accent: '#253745', accentInk: '#FFFFFF' },
      dark: { card: '#11212D', ink: '#E3E7E6', muted: '#9BA8AB', accent: '#9BA8AB', accentInk: '#06141B' } },
    { id: 'blossom', name: 'Hồng ngọc', sw: ['#F7CBCA', '#DDD3D3', '#F1F7F7', '#D5E5E5', '#BDD7D8', '#5D6B6B'],
      light: { card: '#FFFFFF', ink: '#2E3636', muted: '#5D6B6B', accent: '#5D6B6B', accentInk: '#FFFFFF' },
      dark: { card: '#263030', ink: '#F1F7F7', muted: '#BDD7D8', accent: '#F7CBCA', accentInk: '#2E3636' } },
    { id: 'violet', name: 'Tím đêm', sw: ['#0B0720', '#25134D', '#6A2FC8', '#9D71E8', '#D1B8FF', '#F2E9FF'],
      light: { card: '#FFFFFF', ink: '#0B0720', muted: '#5B4A85', accent: '#6A2FC8', accentInk: '#FFFFFF' },
      dark: { card: '#1A0F3A', ink: '#F2E9FF', muted: '#D1B8FF', accent: '#9D71E8', accentInk: '#0B0720' } },
    { id: 'lagoon', name: 'Biển sâu', sw: ['#05161A', '#072E33', '#0C7075', '#0F969C', '#6DA5C0', '#294D61'],
      light: { card: '#FFFFFF', ink: '#05161A', muted: '#294D61', accent: '#0C7075', accentInk: '#FFFFFF' },
      dark: { card: '#072E33', ink: '#E6F1F4', muted: '#6DA5C0', accent: '#0F969C', accentInk: '#05161A' } },
    { id: 'forest', name: 'Rừng thông', sw: ['#051F20', '#0B2B26', '#163832', '#235347', '#8EB69B', '#DAF1DE'],
      light: { card: '#FFFFFF', ink: '#051F20', muted: '#235347', accent: '#235347', accentInk: '#FFFFFF' },
      dark: { card: '#0B2B26', ink: '#DAF1DE', muted: '#8EB69B', accent: '#8EB69B', accentInk: '#051F20' } },
    { id: 'mono', name: 'Đen trắng', sw: ['#0B0B0B', '#1A1A1A', '#333333', '#6B6B6B', '#D9D9D9', '#FFFFFF'],
      light: { card: '#FFFFFF', ink: '#0B0B0B', muted: '#6B6B6B', accent: '#1A1A1A', accentInk: '#FFFFFF' },
      dark: { card: '#1A1A1A', ink: '#FFFFFF', muted: '#9A9A9A', accent: '#D9D9D9', accentInk: '#0B0B0B' } },
    { id: 'crimson', name: 'Hồng nhung', sw: ['#800021', '#881144', '#C21E56', '#C24366', '#FF69B4', '#FFE4D8'],
      light: { card: '#FFFFFF', ink: '#3A0010', muted: '#881144', accent: '#881144', accentInk: '#FFFFFF' },
      dark: { card: '#2E0512', ink: '#FFE4D8', muted: '#FF9CC9', accent: '#FF69B4', accentInk: '#3A0010' } }
  ];
  var ICON_PAL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1 0 1.6-.8 1.6-1.6 0-.9-.7-1.4-.7-2.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7" r="1.2"/></svg>';
  var SWITCH = '<span class="hdt-track"><svg class="hdt-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="hdt-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg><span class="hdt-knob"></span></span>';
  var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false };
  var live = [];
  if (mq.addEventListener) mq.addEventListener('change', function () {
    live = live.filter(function (x) { return x.wrap.isConnected; });
    live.forEach(function (x) { x.sync(); });
  });
  var STYLE_KEY = 'hd.ui.style';
  function getStyle() { try { return localStorage.getItem(STYLE_KEY) === 'soft' ? 'soft' : 'std'; } catch (e) { return 'std'; } }
  function applyStyle() {
    var root = document.documentElement;
    if (getStyle() === 'soft') root.setAttribute('data-hd-style', 'soft'); else root.removeAttribute('data-hd-style');
  }
  function setStyle(v) {
    try { if (v === 'soft') localStorage.setItem(STYLE_KEY, 'soft'); else localStorage.removeItem(STYLE_KEY); } catch (e) {}
    applyStyle();
  }
  applyStyle();
  window.addEventListener('storage', function (e) { if (e.key === STYLE_KEY || e.key === null) applyStyle(); });
  function isDark(mode) { return mode === 'dark' || (mode !== 'light' && !!mq.matches); }
  function el(tag, cls, html) { var x = document.createElement(tag); if (cls) x.className = cls; if (html != null) x.innerHTML = html; return x; }
  function mount(target, o) {
    var list = PALETTES.map(function (p) { return { id: o.ids[p.id], name: p.name, sw: p.sw, std: p }; });
    function more(x) { return { id: x.id, name: x.name, note: x.note, sw: x.sw || [], std: PALETTES[0] }; }
    list = (o.before || []).map(more).concat(list, (o.after || []).map(more));
    var wrap = el('span', 'hdt-tools');
    var btn = el('button', 'hdt-pal', ICON_PAL); btn.type = 'button'; btn.title = 'Đổi bộ màu'; btn.setAttribute('aria-label', 'Đổi bộ màu');
    var sw = el('label', 'hdt-sw', '<input type="checkbox" role="switch" aria-label="Chế độ tối">' + SWITCH);
    var box = sw.querySelector('input');
    wrap.appendChild(btn); wrap.appendChild(sw); target.appendChild(wrap);
    function cur() { var c = o.get(); var hit = list.filter(function (x) { return x.id === c.palette; })[0] || list[0]; return { c: c, p: hit }; }
    function sync() { var d = isDark(o.get().mode); box.checked = d; sw.title = d ? 'Đang dùng giao diện tối' : 'Đang dùng giao diện sáng'; }
    function paint(sheet) {
      var k = cur(), t = isDark(k.c.mode) ? k.p.std.dark : k.p.std.light, st = sheet.style;
      st.setProperty('--hdt-card', t.card); st.setProperty('--hdt-ink', t.ink); st.setProperty('--hdt-muted', t.muted);
      st.setProperty('--hdt-accent', t.accent); st.setProperty('--hdt-accent-ink', t.accentInk);
    }
    function open() {
      var sc = el('div', 'hdt-scrim'), sh = el('div', 'hdt-sheet');
      sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', 'Chọn bộ màu');
      function draw() {
        var k = cur();
        sh.innerHTML = '<div class="hdt-head"><h3>Chọn bộ màu</h3><button type="button" class="hdt-x" data-x aria-label="Đóng"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
          '<div class="hdt-grid"></div><div class="hdt-foot"><button type="button" class="hdt-auto' + (k.c.mode === 'auto' ? ' on' : '') + '" data-auto>Theo thiết bị</button><span class="hdt-note">' +
          (k.c.mode === 'auto' ? 'Sáng/tối đang theo cài đặt của thiết bị' : 'Sáng/tối đang chọn tay bằng công tắc') + '</span></div>' +
          '<div class="hdt-foot"><b class="hdt-lbl">Kiểu giao diện</b><span class="hdt-seg" role="group" aria-label="Kiểu giao diện">' +
          '<button type="button" data-style="std" aria-pressed="' + (getStyle() === 'std') + '">Chuẩn</button>' +
          '<button type="button" data-style="soft" aria-pressed="' + (getStyle() === 'soft') + '">Soft UI</button></span>' +
          '<span class="hdt-note">Áp dụng cho mọi app HD BizFlow trên máy này</span></div>';
        var grid = sh.querySelector('.hdt-grid');
        list.forEach(function (x) {
          var b = el('button', 'hdt-opt' + (x === k.p ? ' on' : '')), swatch = el('span', 'hdt-swatch');
          b.type = 'button'; b.setAttribute('data-id', x.id); b.setAttribute('aria-pressed', String(x === k.p));
          x.sw.forEach(function (c) { var i = el('i'); i.style.background = c; swatch.appendChild(i); });
          if (x.sw.length) b.appendChild(swatch);
          b.appendChild(document.createTextNode(x.name));
          if (x.note) { var n = el('small', 'hdt-note'); n.textContent = x.note; b.appendChild(n); }
          grid.appendChild(b);
        });
        paint(sh);
      }
      draw(); sc.appendChild(sh); document.body.appendChild(sc);
      function close() { document.removeEventListener('keydown', key); sc.remove(); btn.focus(); }
      function key(e) { if (e.key === 'Escape') close(); }
      document.addEventListener('keydown', key);
      sc.addEventListener('click', function (e) {
        if (e.target === sc || e.target.closest('[data-x]')) return close();
        var b = e.target.closest('[data-id]');
        if (b) { o.set({ palette: b.getAttribute('data-id'), mode: o.get().mode }); draw(); sync(); return; }
        if (e.target.closest('[data-auto]')) { o.set({ palette: o.get().palette, mode: 'auto' }); draw(); sync(); return; }
        var s = e.target.closest('[data-style]');
        if (s) { setStyle(s.getAttribute('data-style')); draw(); var f = sh.querySelector('[data-style="' + getStyle() + '"]'); if (f) f.focus(); }
      });
      var first = sh.querySelector('.hdt-opt.on') || sh.querySelector('button'); if (first) first.focus();
    }
    btn.addEventListener('click', open);
    box.addEventListener('change', function () { o.set({ palette: o.get().palette, mode: box.checked ? 'dark' : 'light' }); sync(); });
    live = live.filter(function (x) { return x.wrap.isConnected; });
    live.push({ wrap: wrap, sync: sync });
    sync();
    return { el: wrap, sync: sync };
  }
  window.HDTheme = { PALETTES: PALETTES, isDark: isDark, mount: mount, getStyle: getStyle, setStyle: setStyle };
})();
