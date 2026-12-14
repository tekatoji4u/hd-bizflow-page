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
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    speak: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'
  };

  var kbPromise = null;
  function loadKB() {
    if (!kbPromise) kbPromise = fetch(BASE + 'kb.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (kb) {
      return fetchPricing().then(function (pr) { return pr ? applyPricing(kb, pr) : kb; });
    });
    return kbPromise;
  }

  /* Giá, tên gói, giới hạn và ưu đãi Go-live lấy từ Core (hàm công khai hd_public_pricing); mất mạng thì dùng bản gần nhất, rồi tới kb.json */
  var SB_URL = 'https://hfwjcdswbeqpekyuqymp.supabase.co';
  var SB_KEY = 'sb_publishable_875gxbmkblFeZooCd9EUfA_qsHUOhA5';
  var APP_OF = { HD_FLEET: 'fleet', HD_RETAIL: 'retail', HD_COFFEE: 'coffee', HD_EMPLOYEES: 'employees', HD_SPORTHUB: 'sporthub' };
  function fetchPricing() {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
    return fetch(SB_URL + '/rest/v1/rpc/hd_public_pricing', {
      method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: '{}', signal: ctl ? ctl.signal : undefined
    }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
      clearTimeout(timer);
      try { localStorage.setItem('hdpilot.pricing', JSON.stringify(j)); } catch (e) {}
      return j;
    }).catch(function () {
      clearTimeout(timer);
      try { return JSON.parse(localStorage.getItem('hdpilot.pricing') || 'null'); } catch (e) { return null; }
    });
  }
  function planOf(appId, p) {
    var o = { name: p.name, accounts: p.accounts, month: p.month };
    if (appId === 'coffee') o.code = String(p.code || '').toLowerCase();
    if (appId === 'fleet') {
      o.vehicles = p.vehicles; if (p.trips != null) o.trips = p.trips;
      o.limit = p.vehicles + ' xe' + (p.trips != null ? ', ' + p.trips + ' chuyến/tháng' : '');
    } else if (appId === 'coffee') {
      o.tables = p.tables == null ? null : p.tables;
      o.limit = p.tables == null ? 'không giới hạn bàn' : p.tables + ' bàn';
    } else if (appId === 'retail' && p.products != null) {
      o.products = p.products; o.limit = p.products + ' sản phẩm';
    } else if (appId === 'sporthub') {
      o.courts = p.courts == null ? null : p.courts;
      o.limit = p.courts == null ? 'không giới hạn sân' : p.courts + ' sân';
    }
    return o;
  }
  function dmy(iso) { var a = String(iso).split('-'); return a[2] + '/' + a[1] + '/' + a[0]; }
  function applyPricing(kb, pr) {
    try {
      (pr.apps || []).forEach(function (a) {
        var id = APP_OF[a.product], app = id && kb.apps.filter(function (x) { return x.id === id; })[0];
        if (!app || !a.plans || !a.plans.length) return;
        app.plans = a.plans.map(function (p) { return planOf(id, p); });
        if (id === 'employees' && a.addonPlans && a.addonPlans.length) app.addonPlans = a.addonPlans.map(function (p) { return planOf(id, p); });
      });
      if (pr.policy) { kb.policy.yearMonths = pr.policy.yearMonths; kb.policy.addonDiscount = pr.policy.addonDiscount; }
      var g = pr.golive;
      if (g && g.active) {
        var end = new Date(g.go_live + 'T00:00:00+07:00'); end.setDate(end.getDate() + 1);
        kb.promo = { title: g.title, slots: g.slots, goLive: dmy(g.go_live), endsISO: end.toISOString(), note: g.note,
          bullets: ['Dành cho ' + g.slots + ' khách hàng đầu tiên của HD BizFlow™.', 'Áp dụng duy nhất trong ngày Go-live ' + dmy(g.go_live) + '.',
            'Giảm ' + Number(g.discount_vnd_month).toLocaleString('vi-VN') + 'đ mỗi tháng so với giá niêm yết ở mọi App.',
            'Áp dụng cho HD Retail™, HD Coffee™, HD Fleet™, HD Employees™ và HD SportHub™.'] };
      } else if (g) kb.promo = null;
    } catch (e) { /* giữ kb.json */ }
    return kb;
  }

  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    var ta = el('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove();
    return Promise.resolve();
  }

  /* Lịch sử tra cứu: lưu trên máy này, giữ trong 1 ca (12 giờ), tối đa 20 câu */
  var HIST_KEY = 'hdp-history', HIST_TTL = 12 * 3600 * 1000, HIST_MAX = 20;
  function histGet() {
    try {
      var now = Date.now();
      return (JSON.parse(localStorage.getItem(HIST_KEY)) || []).filter(function (h) { return h && h.q && now - h.t < HIST_TTL; });
    } catch (e) { return []; }
  }
  function histAdd(q) {
    var list = histGet().filter(function (h) { return h.q.toLowerCase() !== q.toLowerCase(); });
    list.unshift({ q: q, t: Date.now() });
    try { localStorage.setItem(HIST_KEY, JSON.stringify(list.slice(0, HIST_MAX))); } catch (e) {}
  }
  function histClear() { try { localStorage.removeItem(HIST_KEY); } catch (e) {} }
  function ago(t) {
    var m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? 'vừa xong' : m < 60 ? m + ' phút trước' : Math.floor(m / 60) + ' giờ trước';
  }

  /* Đọc to bằng giọng tiếng Việt có sẵn trên máy */
  var TTS = window.speechSynthesis || null;
  function viVoice() {
    if (!TTS) return null;
    var vs = TTS.getVoices() || [];
    return vs.filter(function (v) { return /^vi/i.test(v.lang); })[0] || null;
  }
  function ttsUnavailable() {
    if (!TTS || typeof window.SpeechSynthesisUtterance === 'undefined') return true;
    var vs = TTS.getVoices() || [];
    return vs.length > 0 && !viVoice();
  }

  function mount(root, opts) {
    opts = opts || {};
    var engine = null;
    var staffCode = null;
    try { staffCode = sessionStorage.getItem('hdp-staff'); } catch (e) {}

    var staffBtn = el('button', { type: 'button', class: 'hdp-hbtn', 'aria-label': 'Chế độ nhân viên' }, [svg(IC.lock), el('span', { text: 'NV' })]);
    var histBtn = el('button', { type: 'button', class: 'hdp-hbtn', 'aria-label': 'Câu hỏi gần đây', title: 'Câu hỏi gần đây' }, [svg(IC.clock)]);
    var head = el('div', { class: 'hdp-head' }, [
      el('img', { src: ICON, alt: '' }),
      el('div', { class: 'hdp-title' }, [el('b', { text: 'HD Pilot' }), el('span', { text: 'Tra cứu nhanh HD BizFlow™' })]),
      histBtn,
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
        el('p', null, [document.createTextNode('© 2026 '), site('HD BizFlow'), document.createTextNode(' · ☎ Hotline: '), el('a', { href: 'tel:0907704429', class: 'hdp-fhot', text: '0907.704.429' })]),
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

    function table(tb) {
      var thead = el('thead', null, [el('tr', null, [el('th', { scope: 'col', text: 'Tiêu chí' })].concat(tb.cols.map(function (c) { return el('th', { scope: 'col', text: c }); })))]);
      var tbody = el('tbody', null, tb.rows.map(function (r) {
        return el('tr', null, [el('th', { scope: 'row', text: r[0] })].concat(r[1].map(function (v) { return el('td', { text: v }); })));
      }));
      return el('div', { class: 'hdp-tbl', tabindex: '0', role: 'region', 'aria-label': 'Bảng so sánh' }, [el('table', { class: 'n' + tb.cols.length }, [thead, tbody])]);
    }

    var speakingBtn = null;
    function setSpeak(btn, on) {
      btn.classList.toggle('on', on);
      btn.replaceChild(svg(on ? IC.stop : IC.speak), btn.firstChild);
      btn.lastChild.textContent = on ? 'Dừng' : 'Đọc to';
    }
    function stopSpeak() { if (TTS) TTS.cancel(); if (speakingBtn) { setSpeak(speakingBtn, false); speakingBtn = null; } }
    function speak(text, btn) {
      if (!TTS) return;
      var was = speakingBtn; stopSpeak();
      if (was === btn) return;
      var u = new SpeechSynthesisUtterance(window.HDPilotEngine.speechText(text));
      var v = viVoice(); if (v) u.voice = v;
      u.lang = 'vi-VN'; u.rate = 1.05;
      u.onend = u.onerror = function () { if (speakingBtn === btn) { setSpeak(btn, false); speakingBtn = null; } };
      speakingBtn = btn; setSpeak(btn, true);
      TTS.speak(u);
    }
    function checkTTS() { box.classList.toggle('no-tts', ttsUnavailable()); }
    checkTTS();
    if (TTS && TTS.addEventListener) TTS.addEventListener('voiceschanged', checkTTS);

    function showHistory() {
      var list = histGet();
      if (!list.length) {
        show({ kind: 'history', title: 'Câu hỏi gần đây', bullets: ['Chưa có câu hỏi nào trong ca này.', 'Các câu đã hỏi được lưu trên máy này 12 giờ để mở lại nhanh khi khách hỏi tiếp.'] });
        return;
      }
      var c = el('div', { class: 'hdp-card' }, [
        el('h3', { text: 'Câu hỏi gần đây' }),
        el('p', { class: 'hdp-lead', text: 'Chạm để tra lại · lưu trên máy này trong 12 giờ' }),
        el('div', { class: 'hdp-hist' }, list.map(function (h) {
          return el('button', { type: 'button', class: 'hdp-hitem', on: { click: function () { ask(h.q); } } }, [el('span', { text: h.q }), el('small', { text: ago(h.t) })]);
        }))
      ]);
      var clr = el('button', { type: 'button', class: 'hdp-act', text: 'Xóa lịch sử' });
      clr.addEventListener('click', function () { histClear(); c.remove(); show({ kind: 'history', title: 'Đã xóa lịch sử tra cứu', bullets: ['Danh sách câu hỏi gần đây trên máy này đã được xóa.'] }); });
      c.appendChild(el('div', { class: 'hdp-acts' }, [clr]));
      add(c); scroll();
    }
    histBtn.addEventListener('click', function () { if (engine) showHistory(); });

    function card(res, internal) {
      var kids = [];
      if (internal) kids.push(el('span', { class: 'hdp-tag', text: 'Nội bộ – không gửi cho khách' }));
      kids.push(el('h3', { text: res.title }));
      if (res.lead) kids.push(el('p', { class: 'hdp-lead', text: res.lead }));
      if (res.highlight) kids.push(el('p', { class: 'hdp-hl', text: res.highlight }));
      if (res.bullets && res.bullets.length) kids.push(el('ul', null, res.bullets.map(function (b) { return el('li', { text: b }); })));
      if (res.table) kids.push(table(res.table));
      if (res.note) kids.push(el('p', { class: 'hdp-note', text: res.note }));
      var acts = [], sumBox = null;
      if (!internal && res.kind && ['help', 'fallback', 'ask', 'history'].indexOf(res.kind) === -1) {
        var cbtn = el('button', { type: 'button', class: 'hdp-act' }, [svg(IC.copy), el('span', { text: 'Copy' })]);
        cbtn.addEventListener('click', function () {
          copyText(engine.toText(res)).then(function () { cbtn.lastChild.textContent = 'Đã copy'; setTimeout(function () { cbtn.lastChild.textContent = 'Copy'; }, 1600); });
        });
        acts.push(cbtn);
        var lines = engine.summarize(res);
        var sbtn = el('button', { type: 'button', class: 'hdp-act', 'aria-expanded': 'false' }, [svg(IC.bolt), el('span', { text: 'Tóm tắt' })]);
        sbtn.addEventListener('click', function () {
          if (!sumBox) {
            sumBox = el('div', { class: 'hdp-sum' }, [el('b', { text: 'Tóm tắt 15 giây' }), el('ol', null, lines.map(function (l) { return el('li', { text: l }); }))]);
            sbtn.parentNode.parentNode.insertBefore(sumBox, sbtn.parentNode);
          } else sumBox.hidden = !sumBox.hidden;
          sbtn.setAttribute('aria-expanded', String(!sumBox.hidden));
        });
        acts.push(sbtn);
        var tbtn = el('button', { type: 'button', class: 'hdp-act hdp-tts' }, [svg(IC.speak), el('span', { text: 'Đọc to' })]);
        tbtn.addEventListener('click', function () { speak(lines.join(' '), tbtn); });
        acts.push(tbtn);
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
      histAdd(q);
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

    return { focus: function () { input.focus(); }, ask: ask, stop: stopSpeak };
  }

  /* Nút nổi trên landing page */
  function widget() {
    var fab = el('button', { type: 'button', class: 'hdp-fab', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'hdp-panel' },
      [el('img', { src: ICON, alt: '' }), el('span', { text: 'Hỏi HD Pilot' })]);
    fab.setAttribute('aria-label', 'Mở trợ lý HD Pilot');
    var panel = el('div', { class: 'hdp-panel', id: 'hdp-panel', role: 'dialog', 'aria-label': 'HD Pilot' });
    var api = null;
    function close() { if (api) api.stop(); panel.classList.remove('open'); fab.setAttribute('aria-expanded', 'false'); fab.style.display = ''; fab.focus(); }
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
