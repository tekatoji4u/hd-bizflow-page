/* HD Pilot – giao diện trợ lý tra cứu. Cần engine.js nạp trước. */
(function () {
  'use strict';
  var BASE = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^/]*$/, '') : '/assets/pilot/';
  var STAFF_API = '/api/pilot-staff';
  var ICON = BASE + 'pilot-icon-192.png';
  var SITE = 'https://www.hd-bizflow.vn';

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'on') Object.keys(attrs.on).forEach(function (ev) { n.addEventListener(ev, attrs.on[ev]); });
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function svg(path) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '22'); s.setAttribute('height', '22');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = path; return s;
  }
  var IC = {
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
  };

  var kbPromise = null;
  function loadKB() {
    if (!kbPromise) kbPromise = fetch(BASE + 'kb.json', { cache: 'no-cache' }).then(function (r) { return r.json(); });
    return kbPromise;
  }

  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    var ta = el('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove();
    return Promise.resolve();
  }

  function mount(root, opts) {
    opts = opts || {};
    var engine = null;
    var staffCode = null;
    try { staffCode = sessionStorage.getItem('hdp-staff'); } catch (e) {}

    var staffBtn = el('button', { type: 'button', class: 'hdp-hbtn', 'aria-label': 'Chế độ nhân viên' }, [svg(IC.lock), el('span', { text: 'NV' })]);
    var head = el('div', { class: 'hdp-head' }, [
      el('img', { src: ICON, alt: '' }),
      el('div', { class: 'hdp-title' }, [el('b', { text: 'HD Pilot' }), el('span', { text: 'Tra cứu nhanh HD BizFlow™' })]),
      staffBtn,
      opts.onClose ? el('button', { type: 'button', class: 'hdp-hbtn', 'aria-label': 'Đóng HD Pilot', on: { click: opts.onClose } }, [svg(IC.x)]) : null
    ]);
    var log = el('div', { class: 'hdp-log', role: 'log', 'aria-live': 'polite' });
    var input = el('textarea', { class: 'hdp-in', rows: '1', placeholder: 'Hỏi về giá, gói, tính năng…', 'aria-label': 'Câu hỏi cho HD Pilot', enterkeyhint: 'send' });
    var mic = el('button', { type: 'button', class: 'hdp-btn hdp-mic', 'aria-label': 'Nói câu hỏi (giữ để nói, hoặc bấm để bật/tắt mic, phím Alt+M)' }, [svg(IC.mic)]);
    var send = el('button', { type: 'button', class: 'hdp-btn hdp-send', 'aria-label': 'Gửi' }, [svg(IC.send)]);
    var hint = el('p', { class: 'hdp-hint', text: 'Enter để gửi · Shift+Enter xuống dòng' });
    var bar = el('div', { class: 'hdp-bar' }, [el('div', { class: 'hdp-row' }, [input, mic, send]), hint]);
    var box = el('div', { class: 'hdp' }, [head, log, bar]);
    /* Footer (chỉ trang /pilot): nằm cuối khung hội thoại, chữ HD BizFlow luôn trỏ về website chính thức */
    var foot = null;
    if (opts.footer) {
      var site = function (t) { return el('a', { href: SITE, target: '_blank', rel: 'noopener', class: 'hdp-fbrand', text: t }); };
      foot = el('footer', { class: 'hdp-foot' }, [
        el('a', { href: SITE, target: '_blank', rel: 'noopener', 'aria-label': 'HD BizFlow – website chính thức' }, [el('img', { src: '/assets/logo/hd-bizflow.svg', alt: 'HD BizFlow' })]),
        el('p', null, [document.createTextNode('© 2026 '), site('HD BizFlow')]),
        el('p', null, [document.createTextNode('☎ Hotline: '), el('a', { href: 'tel:0907704429', class: 'hdp-fhot', text: '0907.704.429' })]),
        el('p', { class: 'hdp-fsub' }, [document.createTextNode('Powered By Hải Đăng · HD Pilot · '), site('HD BizFlow')])
      ]);
      log.appendChild(foot);
    }
    function add(n) { log.insertBefore(n, foot); }
    root.appendChild(box);

    /* Cuộn tới câu trả lời mới nhất; footer nằm ngay bên dưới, kéo xuống mới thấy */
    function scroll() { log.scrollTop = foot ? Math.max(0, foot.offsetTop - log.clientHeight) : log.scrollHeight; }
    function autosize() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; }

    function chipRow(list) {
      if (!list || !list.length) return null;
      return el('div', { class: 'hdp-chips' }, list.map(function (c) {
        return el('button', { type: 'button', class: 'hdp-chip', text: c, on: { click: function () { ask(c); } } });
      }));
    }

    function card(res, internal) {
      var kids = [];
      if (internal) kids.push(el('span', { class: 'hdp-tag', text: 'Nội bộ – không gửi cho khách' }));
      kids.push(el('h3', { text: res.title }));
      if (res.lead) kids.push(el('p', { class: 'hdp-lead', text: res.lead }));
      if (res.highlight) kids.push(el('p', { class: 'hdp-hl', text: res.highlight }));
      if (res.bullets && res.bullets.length) kids.push(el('ul', null, res.bullets.map(function (b) { return el('li', { text: b }); })));
      if (res.note) kids.push(el('p', { class: 'hdp-note', text: res.note }));
      var acts = [];
      if (!internal && res.kind && ['help', 'fallback', 'ask'].indexOf(res.kind) === -1) {
        var cbtn = el('button', { type: 'button', class: 'hdp-act' }, [svg(IC.copy), el('span', { text: 'Copy' })]);
        cbtn.addEventListener('click', function () {
          copyText(engine.toText(res)).then(function () { cbtn.lastChild.textContent = 'Đã copy'; setTimeout(function () { cbtn.lastChild.textContent = 'Copy'; }, 1600); });
        });
        acts.push(cbtn);
        (res.links || []).forEach(function (l) {
          var a = el('a', { class: 'hdp-act', href: l.href, text: l.label });
          if (/^https?:/.test(l.href)) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); }
          acts.push(a);
        });
      }
      if (acts.length) kids.push(el('div', { class: 'hdp-acts' }, acts));
      return el('div', { class: 'hdp-card' + (internal ? ' int' : '') }, kids);
    }

    function show(res) {
      add(card(res));
      (res.internal || []).forEach(function (n) { add(card(n, true)); });
      var chips = chipRow(res.chips); if (chips) add(chips);
      scroll();
    }

    function ask(q) {
      q = String(q || '').trim();
      if (!q || !engine) return;
      add(el('div', { class: 'hdp-me', text: q }));
      show(engine.ask(q));
      input.value = ''; autosize();
    }

    /* Chế độ nhân viên */
    function setStaffUI() {
      var on = !!(engine && engine.staff);
      staffBtn.classList.toggle('on', on);
      staffBtn.lastChild.textContent = on ? 'NV ✓' : 'NV';
      staffBtn.setAttribute('aria-label', on ? 'Đang ở chế độ nhân viên – bấm để thoát' : 'Chế độ nhân viên');
    }
    function unlock(code) {
      return fetch(STAFF_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code }) })
        .then(function (r) { if (!r.ok) throw new Error(r.status === 401 ? 'Mã nhân viên không đúng.' : 'Chưa kết nối được máy chủ.'); return r.json(); })
        .then(function (data) { engine.staff = data; staffCode = code; try { sessionStorage.setItem('hdp-staff', code); } catch (e) {} setStaffUI(); });
    }
    staffBtn.addEventListener('click', function () {
      if (!engine) return;
      if (engine.staff) {
        engine.staff = null; staffCode = null; try { sessionStorage.removeItem('hdp-staff'); } catch (e) {}
        setStaffUI(); show({ title: 'Đã thoát chế độ nhân viên', bullets: ['HD Pilot chỉ hiện thông tin công khai.'] }); return;
      }
      var pw = el('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Mã nhân viên', 'aria-label': 'Mã nhân viên' });
      var err = el('p', { class: 'hdp-err', role: 'alert' });
      var ok = el('button', { type: 'button', class: 'hdp-act', text: 'Mở khóa' });
      var form = el('div', { class: 'hdp-card' }, [el('h3', { text: 'Chế độ nhân viên' }), el('p', { class: 'hdp-lead', text: 'Nhập mã để xem thêm chính sách nội bộ.' }), el('div', { class: 'hdp-staff' }, [pw, ok]), err]);
      function go() {
        err.textContent = ''; ok.disabled = true;
        unlock(pw.value.trim()).then(function () { form.remove(); show({ title: 'Đã mở chế độ nhân viên', bullets: ['Thông tin nội bộ hiện trong khung viền vàng, không gửi cho khách.'] }); })
          .catch(function (e) { err.textContent = e.message; ok.disabled = false; pw.focus(); });
      }
      ok.addEventListener('click', go);
      pw.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      add(form); scroll(); pw.focus();
    });

    /* Nhập liệu */
    input.addEventListener('input', autosize);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
    });
    send.addEventListener('click', function () { ask(input.value); input.focus(); });

    /* Giọng nói: giữ để nói (push-to-talk) hoặc bấm để bật/tắt */
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { mic.style.display = 'none'; }
    else {
      var rec = null, listening = false, downAt = 0, base = '';
      var start = function () {
        if (listening) return;
        rec = new SR(); rec.lang = 'vi-VN'; rec.interimResults = true; rec.continuous = true;
        base = input.value ? input.value.replace(/\s*$/, ' ') : '';
        rec.onresult = function (ev) {
          var txt = '';
          for (var i = 0; i < ev.results.length; i++) txt += ev.results[i][0].transcript;
          input.value = base + txt; autosize();
        };
        rec.onerror = function (ev) { hint.textContent = ev.error === 'not-allowed' ? 'Chưa cho phép dùng micro.' : 'Không nghe rõ, thử lại.'; };
        rec.onend = function () { listening = false; mic.classList.remove('rec'); if (!/micro|nghe/.test(hint.textContent)) hint.textContent = 'Kiểm tra chữ rồi bấm Gửi · có thể sửa tên, con số'; input.focus(); };
        try { rec.start(); listening = true; mic.classList.add('rec'); hint.textContent = 'Đang nghe…'; } catch (e) {}
      };
      var stop = function () { if (rec && listening) rec.stop(); };
      mic.addEventListener('pointerdown', function (e) { e.preventDefault(); downAt = Date.now(); if (listening) { stop(); downAt = 0; } else start(); });
      mic.addEventListener('pointerup', function () { if (downAt && Date.now() - downAt > 400) stop(); downAt = 0; });
      mic.addEventListener('pointerleave', function () { if (downAt && Date.now() - downAt > 400) stop(); downAt = 0; });
      mic.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); listening ? stop() : start(); } });
      box.addEventListener('keydown', function (e) { if (e.altKey && e.code === 'KeyM') { e.preventDefault(); listening ? stop() : start(); } });
    }

    loadKB().then(function (kb) {
      engine = new window.HDPilotEngine(kb);
      show(engine.answer(''));
      if (staffCode) unlock(staffCode).catch(function () { try { sessionStorage.removeItem('hdp-staff'); } catch (e) {} });
    }).catch(function () {
      add(card({ title: 'Chưa tải được dữ liệu', bullets: ['Kiểm tra kết nối mạng rồi mở lại HD Pilot.'] }));
    });

    return { focus: function () { input.focus(); }, ask: ask };
  }

  /* Nút nổi trên landing page */
  function widget() {
    var fab = el('button', { type: 'button', class: 'hdp-fab', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'hdp-panel' },
      [el('img', { src: ICON, alt: '' }), el('span', { text: 'Hỏi HD Pilot' })]);
    fab.setAttribute('aria-label', 'Mở trợ lý HD Pilot');
    var panel = el('div', { class: 'hdp-panel', id: 'hdp-panel', role: 'dialog', 'aria-label': 'HD Pilot' });
    var api = null;
    function close() { panel.classList.remove('open'); fab.setAttribute('aria-expanded', 'false'); fab.style.display = ''; fab.focus(); }
    fab.addEventListener('click', function () {
      if (!api) api = mount(panel, { onClose: close });
      panel.classList.add('open'); fab.setAttribute('aria-expanded', 'true');
      if (window.matchMedia('(max-width:560px)').matches) fab.style.display = 'none';
      setTimeout(function () { api.focus(); }, 50);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('open')) close(); });
    document.body.appendChild(panel); document.body.appendChild(fab);
  }

  window.HDPilot = { mount: mount, widget: widget };
})();
