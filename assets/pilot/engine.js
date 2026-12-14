/* HD Pilot – bộ máy hiểu câu hỏi (không dùng AI, trả lời từ kho dữ liệu đã duyệt) */
(function (root) {
  'use strict';

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim();
  }
  function has(t, list) {
    var p = ' ' + t + ' ';
    return list.some(function (k) { return p.indexOf(' ' + k + ' ') !== -1; });
  }
  function pos(t, k) { return (' ' + t + ' ').indexOf(' ' + k + ' '); }
  function money(n) { return Number(n).toLocaleString('vi-VN') + 'đ'; }

  var ALIASES = {
    fleet: ['hd fleet', 'fleet', 'doi xe', 'tai xe', 'taxi', 'xe dich vu', 'xe hop dong', 'xe cong nghe', 'van tai', 'dieu phoi', 'cuoc xe', 'nha xe'],
    retail: ['hd retail', 'retail', 'ban le', 'tap hoa', 'mini mart', 'minimart', 'sieu thi', 'cua hang', 'shop', 'my pham', 'thoi trang', 'kho hang'],
    coffee: ['hd coffee', 'coffee', 'cafe', 'ca phe', 'cafe', 'quan nuoc', 'tra sua', 'fnb', 'f b', 'do uong', 'take away', 'takeaway', 'quan cafe'],
    employees: ['hd employees', 'employees', 'employee', 'nhan su', 'cham cong', 'tinh luong', 'bang luong', 'phieu luong', 'tra luong', 'ca lam', 'tam ung', 'app nhan su'],
    sporthub: ['hd sporthub', 'sporthub', 'sport hub', 'san the thao', 'pickleball', 'bong chuyen', 'cau long', 'tennis', 'san bong', 'quan ly san', 'dat san', 'cum san', 'lich san', 'chu san']
  };
  var PLAN_WORDS = ['personal', 'team', 'business', 'pro', 'mini', 'plus', 'starter', 'complex'];
  var UNITS = [
    [/(\d+)\s*(chiec xe|xe|oto|o to)\b/g, 'vehicles'],
    [/(\d+)\s*(chuyen|cuoc)\b/g, 'trips'],
    [/(\d+)\s*(ban)\b/g, 'tables'],
    [/(\d+)\s*(san pham|sp|mat hang|ma hang)\b/g, 'products'],
    [/(\d+)\s*(san)\b(?! pham)/g, 'courts'],
    [/(\d+)\s*(nhan vien|nv|nguoi|tai khoan|tk|user)\b/g, 'accounts']
  ];
  var UNIT_APP = { vehicles: 'fleet', trips: 'fleet', tables: 'coffee', products: 'retail', courts: 'sporthub' };
  var UNIT_LABEL = { vehicles: 'xe', trips: 'chuyến/tháng', tables: 'bàn', products: 'sản phẩm', courts: 'sân', accounts: 'tài khoản' };

  var KW = {
    promo: ['sang lap', 'go live', 'golive', '20 khach', 'khach hang dau tien', 'dac quyen', 'uu dai dac biet', 'giu suat'],
    greet: ['xin chao', 'chao', 'hello', 'hi', 'alo', 'giup', 'huong dan', 'ban la ai', 'hd pilot'],
    lifetime: ['tron doi', 'mua dut', 'vinh vien', 'tra 1 lan', 'tra mot lan', 'lifetime'],
    contact: ['lien he', 'hotline', 'sdt', 'so dien thoai', 'dien thoai lien he', 'zalo', 'telegram', 'dia chi', 'email', 'fanpage', 'facebook', 'website', 'web', 'trang web', 'chu so huu', 'tu van', 'goi cho'],
    trial: ['dung thu', 'demo', 'thu nghiem', 'trial', 'xai thu', 'test thu'],
    addon: ['add on', 'addon', 'kem', 'di kem', 'mua kem', 'combo', 'giam 50', 'giam gia', 'uu dai', 'khuyen mai'],
    compare: ['so sanh', 'vs', 'khac nhau', 'khac gi', 'nen chon'],
    cheapest: ['re nhat', 'thap nhat', 'chi tu', 'tu bao nhieu', 'khoi diem', 'goi nho nhat', 'goi co ban', 're'],
    year: ['tra nam', 'theo nam', 'goi nam', '1 nam', 'mot nam', 'ca nam', 'gia nam', 'hang nam', '12 thang', 'nam'],
    price: ['gia', 'bao nhieu', 'bn', 'bnhieu', 'phi', 'chi phi', 'tien', 'bang gia', 'goi', 'cac goi', 'gia ca', 'thang'],
    features: ['tinh nang', 'chuc nang', 'lam duoc gi', 'co gi', 'la gi', 'gioi thieu', 'lam gi', 'ho tro gi', 'dung de'],
    fit: ['phu hop', 'danh cho', 'nganh', 'loai hinh', 'mo hinh', 'ai dung'],
    device: ['dien thoai', 'may tinh', 'laptop', 'ipad', 'tablet', 'cai dat', 'cai app', 'tai app', 'offline', 'pwa', 'iphone', 'android'],
    payment: ['thanh toan', 'chuyen khoan', 'vietqr', 'qr', 'tra tien', 'dong tien'],
    upgrade: ['nang cap', 'doi goi', 'len goi', 'nang goi', 'them tai khoan'],
    data: ['du lieu', 'bao mat', 'an toan', 'mat du lieu', 'sao luu'],
    ecosystem: ['hd bizflow', 'bizflow', 'he sinh thai', 'san pham', 'cac app', 'nhung app', 'co may app']
  };

  function Engine(kb) {
    this.kb = kb;
    this.apps = {};
    var self = this;
    kb.apps.forEach(function (a) { self.apps[a.id] = a; });
    this.staff = null;
    this.ctx = { app: null };
  }

  Engine.prototype.yearOf = function (m) { return m * (this.kb.policy.yearMonths || 10); };

  Engine.prototype.detectApps = function (t) {
    var found = [];
    Object.keys(ALIASES).forEach(function (id) {
      var best = -1;
      ALIASES[id].forEach(function (k) { var p = pos(t, k); if (p !== -1 && (best === -1 || p < best)) best = p; });
      if (best !== -1) found.push([id, best]);
    });
    return found.sort(function (a, b) { return a[1] - b[1]; }).map(function (x) { return x[0]; });
  };

  Engine.prototype.planAfter = function (t, appId, list) {
    var words = (' ' + t + ' ').split(' ');
    var plans = list || this.apps[appId].plans;
    var names = plans.map(function (p) { return p.name.toLowerCase(); });
    var codes = plans.map(function (p) { return (p.code || '').toLowerCase(); });
    var idx = -1;
    ALIASES[appId].forEach(function (k) {
      var kw = k.split(' ');
      for (var i = 0; i < words.length; i++) {
        if (words.slice(i, i + kw.length).join(' ') === k && (idx === -1 || i < idx)) idx = i + kw.length;
      }
    });
    if (idx === -1) return null;
    for (var j = idx; j < Math.min(words.length, idx + 4); j++) {
      var n = names.indexOf(words[j]);
      if (n === -1 && words[j]) n = codes.indexOf(words[j]);
      if (n !== -1) return plans[n];
      if (words[j] === 'add' || words[j] === 'addon' || words[j] === 'on' || words[j] === 'goi') continue;
    }
    return null;
  };

  Engine.prototype.quantities = function (t) {
    var q = {};
    UNITS.forEach(function (u) {
      u[0].lastIndex = 0; var m;
      while ((m = u[0].exec(t))) q[u[1]] = Math.max(q[u[1]] || 0, parseInt(m[1], 10));
    });
    return q;
  };

  Engine.prototype.planLine = function (app, p, addon) {
    var bits = [p.accounts + ' tài khoản'];
    if (p.limit) bits.push(p.limit);
    return (addon ? 'Add-on ' : '') + p.name + ' · ' + bits.join(', ') + ' — ' + money(p.month) + '/tháng · ' + money(this.yearOf(p.month)) + '/năm';
  };

  Engine.prototype.cheapest = function (app) {
    return app.plans.reduce(function (a, b) { return b.month < a.month ? b : a; });
  };

  Engine.prototype.chipsFor = function (app) {
    if (!app) return ['Bảng giá các app', 'Gói rẻ nhất', 'Add-on HD Employees'];
    var c = ['Bảng giá ' + app.name, 'Tính năng ' + app.name];
    if (app.id === 'fleet') c.push('Đội 8 xe dùng gói nào?');
    if (app.id === 'coffee') c.push('Quán 20 bàn dùng gói nào?');
    if (app.id === 'retail') c.push('Có trả theo năm không?');
    if (app.id === 'employees') c.push('Add-on kèm HD Coffee giá bao nhiêu?');
    if (app.id === 'sporthub') c.push('Cụm 5 sân dùng gói nào?');
    return c;
  };

  Engine.prototype.ask = function (q) {
    var t = norm(q);
    var res = this.answer(t);
    res.internal = this.internalFor(t, res);
    return res;
  };

  Engine.prototype.answer = function (t) {
    var self = this, kb = this.kb, C = kb.contact;
    if (!t) return this.help();
    var apps = this.detectApps(t);
    var qty = this.quantities(t);
    var unitApp = null;
    Object.keys(qty).forEach(function (k) { if (UNIT_APP[k] && !unitApp) unitApp = UNIT_APP[k]; });
    var appId = apps[0] || unitApp || null;
    var app = appId ? this.apps[appId] : null;
    var useCtx = function () { if (!app && self.ctx.app) { app = self.apps[self.ctx.app]; appId = app.id; } };

    if (has(t, KW.lifetime)) {
      return { kind: 'lifetime', title: 'Không bán gói trọn đời', highlight: 'Chỉ bán theo tháng hoặc theo năm',
        bullets: ['Áp dụng cho mọi sản phẩm HD BizFlow.', 'Gói năm chỉ tính ' + kb.policy.yearMonths + ' tháng phí (tặng 2 tháng).'],
        chips: this.chipsFor(app) };
    }
    if (has(t, KW.contact) && !has(t, KW.price)) {
      return { kind: 'contact', title: 'Liên hệ HD BizFlow', highlight: 'Hotline / Zalo / Telegram: ' + C.hotline,
        bullets: ['Chủ sở hữu: ' + C.owner, 'Địa chỉ: ' + C.address, 'Telegram: ' + C.telegram, 'Email: ' + C.email, 'Website: ' + C.website.replace(/^https?:\/\//, '')],
        links: [{ label: 'Gọi ngay', href: 'tel:' + C.hotline.replace(/\D/g, '') }, { label: 'Mở Zalo', href: C.zalo }, { label: 'Website', href: C.website }],
        chips: ['Đăng ký dùng thử', 'Bảng giá các app'] };
    }
    if (has(t, KW.trial)) {
      return { kind: 'trial', title: 'Đăng ký dùng thử / demo', highlight: 'Liên hệ ' + C.hotline + ' (Zalo)',
        bullets: ['Được cấp tài khoản dùng thử để nhập dữ liệu thật và trải nghiệm cùng nhân viên.', 'Khi chuyển sang gói chính thức, dữ liệu đã nhập được giữ nguyên.'],
        links: [{ label: 'Mở Zalo', href: C.zalo }], chips: this.chipsFor(app) };
    }

    if (has(t, KW.promo) || (has(t, ['uu dai', 'khuyen mai']) && !apps.length)) return this.promo();

    if (has(t, KW.year) && !app && !this.ctx.app && has(t, ['tinh', 'the nao', 'sao', 'goi nam', 'tra nam', 'theo nam'])) {
      return { kind: 'year', title: 'Gói năm tính thế nào?', highlight: 'Năm = ' + kb.policy.yearMonths + ' tháng phí (tặng ' + (12 - kb.policy.yearMonths) + ' tháng)',
        bullets: kb.apps.map(function (a) { var c = self.cheapest(a); return a.name + ' ' + c.name + ': ' + money(self.yearOf(c.month)) + '/năm (thay vì ' + money(c.month * 12) + ')'; }),
        note: 'Không bán gói trọn đời.', chips: ['Bảng giá các app', 'Thanh toán thế nào?', 'Có dùng thử không?'] };
    }

    if (has(t, KW.compare) || (apps.length >= 2 && has(t, ['hay', 'hoac', 'voi']) && !has(t, KW.addon))) {
      if (apps.length >= 2) return this.compare(apps.slice(0, 3).map(function (a) { return self.apps[a]; }));
      useCtx();
      if (app) { var ps = this.plansIn(t, app); return this.comparePlans(app, ps.length >= 2 ? ps : app.plans); }
    }

    var empMentioned = apps.indexOf('employees') !== -1;
    var others = apps.filter(function (a) { return a !== 'employees'; });
    if ((has(t, KW.addon) && (empMentioned || !others.length || has(t, ['add on', 'addon']))) || (empMentioned && others.length)) {
      return this.addon(t, others[0] ? this.apps[others[0]] : null);
    }

    if (Object.keys(qty).length) {
      if (!app && qty.accounts) useCtx();
      if (!app) {
        return { kind: 'ask', title: 'Bạn đang hỏi cho app nào?', bullets: ['Mình cần biết app để chọn đúng gói cho ' + qty.accounts + ' tài khoản.'],
          chips: ['HD Retail ' + qty.accounts + ' nhân viên', 'HD Coffee ' + qty.accounts + ' nhân viên', 'HD Fleet ' + qty.accounts + ' tài khoản', 'HD Employees ' + qty.accounts + ' nhân viên', 'HD SportHub ' + qty.accounts + ' tài khoản'] };
      }
      return this.recommend(app, qty);
    }


    if (has(t, KW.cheapest) && !has(t, ['re hon'])) {
      if (app) {
        var c = this.cheapest(app); this.ctx.app = app.id;
        return { kind: 'cheapest', app: app.id, title: app.name + ' chỉ từ ' + money(c.month) + '/tháng', highlight: money(c.month) + '/tháng',
          bullets: [this.planLine(app, c)].concat(app.id === 'employees' ? ['Add-on (kèm HD Retail, HD Coffee, HD Fleet): chỉ từ ' + money(app.addonPlans[0].month) + '/tháng'] : []),
          chips: this.chipsFor(app) };
      }
      return this.overviewPrices();
    }

    if (has(t, KW.year) && (app || this.ctx.app) && !has(t, ['tren nam', 'nam nay'])) {
      useCtx();
      return { kind: 'year', app: app.id, title: 'Giá theo năm · ' + app.name, highlight: 'Năm = ' + kb.policy.yearMonths + ' tháng phí',
        bullets: app.plans.map(function (p) { return p.name + ': ' + money(self.yearOf(p.month)) + '/năm (thay vì ' + money(p.month * 12) + ')'; }),
        chips: this.chipsFor(app) };
    }

    if (has(t, KW.payment)) {
      return { kind: 'payment', title: 'Thanh toán', bullets: ['Thanh toán theo tháng hoặc theo năm (năm = ' + kb.policy.yearMonths + ' tháng).', 'Chuyển khoản qua mã VietQR.', 'Không bán gói trọn đời.'], chips: this.chipsFor(app) };
    }
    if (has(t, KW.device)) {
      return { kind: 'device', title: 'Dùng trên thiết bị nào?', bullets: ['Dùng tốt trên điện thoại, máy tính bảng và laptop.', 'Là ứng dụng web (PWA): thêm ra màn hình chính điện thoại như một app, không cần tải từ kho ứng dụng.', 'Dữ liệu lưu trên cloud, đồng bộ giữa các thiết bị.'], chips: this.chipsFor(app) };
    }
    if (has(t, KW.data)) {
      return { kind: 'data', title: 'Dữ liệu & bảo mật', bullets: ['Dữ liệu lưu trên cloud, mỗi doanh nghiệp một vùng dữ liệu riêng.', 'Phân quyền theo vai trò: mỗi tài khoản chỉ thấy phần việc được giao.'], chips: this.chipsFor(app) };
    }
    if (has(t, KW.upgrade)) {
      useCtx();
      return { kind: 'upgrade', title: 'Nâng gói / thêm tài khoản', bullets: ['Khi cần thêm tài khoản, xe hoặc bàn, chuyển lên gói cao hơn.', 'Liên hệ ' + C.hotline + ' để được chuyển gói.'], chips: this.chipsFor(app) };
    }

    if (app) {
      var one = this.planAfter(t, app.id);
      if (one) {
        this.ctx.app = app.id;
        return { kind: 'plan', app: app.id, title: app.name + ' gói ' + one.name, highlight: money(one.month) + '/tháng · ' + money(this.yearOf(one.month)) + '/năm',
          bullets: [one.accounts + ' tài khoản' + (one.limit ? ', ' + one.limit : '')], note: 'Năm = ' + kb.policy.yearMonths + ' tháng phí.', chips: this.chipsFor(app) };
      }
    }
    if (app && (has(t, KW.price) || has(t, ['bang gia']))) return this.priceTable(app);
    if (app && has(t, KW.fit)) {
      this.ctx.app = app.id;
      return { kind: 'fit', app: app.id, title: app.name + ' phù hợp cho', bullets: app.fit, chips: this.chipsFor(app) };
    }
    if (app) return this.overview(app);
    if (has(t, KW.price)) return this.overviewPrices();
    if (has(t, KW.ecosystem) || has(t, KW.features)) return this.ecosystem();
    if (has(t, KW.greet)) return this.help();
    return { kind: 'fallback', title: 'Mình chưa tìm thấy thông tin này', bullets: ['Thử hỏi theo tên app (HD Retail, HD Coffee, HD Fleet, HD Employees, HD SportHub) kèm điều cần biết: giá, gói, tính năng, số xe/bàn/sân/nhân viên.', 'Hoặc liên hệ trực tiếp: ' + C.hotline + ' (Zalo).'],
      chips: ['Bảng giá các app', 'Đội 8 xe dùng gói nào?', 'Liên hệ'] };
  };

  /* Câu hỏi gợi ý sẵn: mỗi lần mở hiện 6 câu, lấy đều từ các nhóm */
  var SUGGEST = [
    ['Tiệm tạp hóa 2 người bán dùng gói nào?', 'Quán 8 bàn dùng gói nào?', 'Đội 3 xe dùng gói nào?', 'Công ty 15 nhân viên chấm công gói nào?', 'Quán 20 bàn dùng gói nào?', 'Cụm 5 sân pickleball dùng gói nào?'],
    ['Fleet Team + Employees Starter', 'Coffee Small + Employees Starter', 'Retail Plus + Employees Starter'],
    ['Gói năm tính thế nào?', 'Có dùng thử không?', 'Dùng trên điện thoại được không?', 'Dữ liệu có an toàn không?', 'Thanh toán thế nào?'],
    ['So sánh HD Retail và HD Coffee', 'So sánh các gói HD Coffee', 'So sánh Fleet Team và Business', 'So sánh các gói HD SportHub', 'Bảng giá các app', 'Gói rẻ nhất'],
    ['Ưu đãi khách hàng sáng lập là gì?']
  ];
  function pick(list, n) { var a = list.slice(), out = []; while (a.length && out.length < n) out.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return out; }

  Engine.prototype.suggestions = function () {
    var out = pick(SUGGEST[0], 2).concat(pick(SUGGEST[1], 1), pick(SUGGEST[2], 1), pick(SUGGEST[3], 1));
    if (this.promoActive()) out.push(SUGGEST[4][0]); else out = out.concat(pick(SUGGEST[2].filter(function (q) { return out.indexOf(q) === -1; }), 1));
    return out;
  };

  Engine.prototype.promoActive = function () {
    var p = this.kb.promo; return !!(p && Date.now() < Date.parse(p.endsISO));
  };

  Engine.prototype.promo = function () {
    var p = this.kb.promo, C = this.kb.contact;
    if (!p) return this.answer('lien he');
    if (!this.promoActive()) return { kind: 'promo', title: p.title, highlight: 'Chương trình đã kết thúc', bullets: ['Liên hệ ' + C.hotline + ' để biết ưu đãi hiện hành.'], links: [{ label: 'Mở Zalo', href: C.zalo }], chips: ['Bảng giá các app', 'Có dùng thử không?'] };
    return { kind: 'promo', title: p.title, highlight: p.slots + ' khách hàng đầu tiên · Go-live ' + p.goLive, bullets: p.bullets, note: p.note,
      links: [{ label: 'Gọi ' + C.hotline, href: 'tel:' + C.hotline.replace(/\D/g, '') }, { label: 'Mở Zalo', href: C.zalo }],
      chips: ['Bảng giá các app', 'Có dùng thử không?', 'Gói rẻ nhất'] };
  };

  Engine.prototype.help = function () {
    return { kind: 'help', title: 'Xin chào, mình là HD Pilot', bullets: ['Tra cứu nhanh giá, gói, giới hạn và tính năng của HD Retail, HD Coffee, HD Fleet, HD Employees, HD SportHub.', 'Chạm vào một câu hỏi gợi ý bên dưới, hoặc gõ / nói câu hỏi của bạn.'],
      chips: this.suggestions() };
  };

  Engine.prototype.ecosystem = function () {
    var self = this;
    return { kind: 'ecosystem', title: 'Hệ sinh thái HD BizFlow', bullets: this.kb.apps.map(function (a) { return a.name + ': ' + a.tagline + ' — chỉ từ ' + money(self.cheapest(a).month) + '/tháng'; }),
      chips: ['Bảng giá HD Coffee', 'Bảng giá HD Fleet', 'Add-on HD Employees'] };
  };

  Engine.prototype.overviewPrices = function () {
    var self = this;
    return { kind: 'prices', title: 'Giá chỉ từ (theo tháng)', bullets: this.kb.apps.map(function (a) { var c = self.cheapest(a); return a.name + ': ' + money(c.month) + ' (gói ' + c.name + ')'; })
      .concat(['HD Employees dạng Add-on (kèm Retail/Coffee/Fleet): giảm ' + this.kb.policy.addonDiscount + '%, chỉ từ ' + money(this.apps.employees.addonPlans[0].month)]),
      note: 'Năm = ' + this.kb.policy.yearMonths + ' tháng phí. Không bán trọn đời.', chips: ['Bảng giá HD Retail', 'Bảng giá HD Coffee', 'Bảng giá HD Fleet'] };
  };

  Engine.prototype.priceTable = function (app) {
    var self = this; this.ctx.app = app.id;
    var b = app.plans.map(function (p) { return self.planLine(app, p); });
    if (app.addonPlans) b = b.concat(app.addonPlans.map(function (p) { return self.planLine(app, p, true); }));
    return { kind: 'price', app: app.id, title: 'Bảng giá ' + app.name, highlight: 'Chỉ từ ' + money(this.cheapest(app).month) + '/tháng', bullets: b,
      note: (app.note ? app.note + ' ' : '') + (app.addonPlans ? 'Add-on áp dụng khi dùng kèm HD Fleet, HD Retail hoặc HD Coffee. ' : '') + 'Năm = ' + this.kb.policy.yearMonths + ' tháng phí.',
      chips: this.chipsFor(app) };
  };

  Engine.prototype.overview = function (app) {
    this.ctx.app = app.id;
    return { kind: 'overview', app: app.id, title: app.name, lead: app.tagline, highlight: 'Chỉ từ ' + money(this.cheapest(app).month) + '/tháng',
      bullets: app.features, note: 'Phù hợp: ' + app.fit.join(', ') + '.', chips: this.chipsFor(app) };
  };

  Engine.prototype.recommend = function (app, qty) {
    this.ctx.app = app.id;
    var keys = Object.keys(qty).filter(function (k) { return k === 'accounts' || app.plans.some(function (p) { return k in p; }); });
    var fits = app.plans.filter(function (p) {
      return keys.every(function (k) {
        var cap = p[k];
        if (cap === null) return true;
        if (cap === undefined) return true;
        return cap >= qty[k];
      });
    });
    var need = keys.map(function (k) { return qty[k] + ' ' + UNIT_LABEL[k]; }).join(', ');
    if (!fits.length) {
      var top = app.plans[app.plans.length - 1];
      return { kind: 'recommend', app: app.id, title: app.name + ': ' + need + ' vượt gói ' + top.name, highlight: 'Liên hệ để được báo giá riêng',
        bullets: ['Gói lớn nhất hiện có: ' + this.planLine(app, top), 'Liên hệ ' + this.kb.contact.hotline + ' để được tư vấn gói phù hợp.'], chips: this.chipsFor(app) };
    }
    var p = fits[0];
    var b = [this.planLine(app, p)];
    if (qty.products && p.products === undefined) b.push('Bảng giá không ghi giới hạn số sản phẩm cho gói ' + p.name + ', cần xác nhận khi tư vấn.');
    var next = app.plans[app.plans.indexOf(p) + 1];
    if (next) b.push('Gói kế tiếp nếu mở rộng: ' + this.planLine(app, next));
    var caps = [p.accounts + ' tài khoản'].concat(p.limit ? [p.limit] : []).join(', ');
    return { kind: 'recommend', app: app.id, title: app.name + ' cho ' + need + ': gói ' + p.name, highlight: money(p.month) + '/tháng · ' + money(this.yearOf(p.month)) + '/năm', bullets: b, chips: this.chipsFor(app),
      summary: [app.name + ' cho ' + need + ' nên dùng gói ' + p.name + '.', 'Giá ' + money(p.month) + '/tháng, trả năm ' + money(this.yearOf(p.month)) + '.', 'Gói ' + p.name + ' có ' + caps + '.'] };
  };

  Engine.prototype.addon = function (t, base) {
    var self = this, emp = this.apps.employees, d = this.kb.policy.addonDiscount;
    if (base && base.id === 'sporthub') return { kind: 'addon', app: 'sporthub', title: 'HD SportHub chưa có Add-on HD Employees',
      bullets: ['Add-on HD Employees giảm ' + d + '% hiện áp dụng khi dùng kèm HD Fleet, HD Retail hoặc HD Coffee.', 'HD SportHub có sẵn mục Nhân sự & tài khoản (chủ sân, quản lý, nhân viên) theo số tài khoản của gói.'],
      chips: this.chipsFor(base) };
    var basePlan = base ? this.planAfter(t, base.id) : null;
    var empPlan = this.planAfter(t, 'employees', emp.addonPlans);
    if (!empPlan && has(t, ['add on starter', 'addon starter'])) empPlan = emp.addonPlans[0];
    if (!empPlan) ['starter', 'team', 'business'].forEach(function (w) {
      if (!empPlan && base && has(t, ['add on ' + w, 'addon ' + w])) empPlan = emp.addonPlans.filter(function (p) { return p.name.toLowerCase() === w; })[0];
    });
    if (base && basePlan && empPlan) {
      var total = basePlan.month + empPlan.month;
      return { kind: 'combo', app: base.id, title: base.name + ' ' + basePlan.name + ' + Employees Add-on ' + empPlan.name, highlight: money(total) + '/tháng · ' + money(this.yearOf(total)) + '/năm',
        bullets: [base.name + ' ' + basePlan.name + ': ' + money(basePlan.month) + '/tháng', 'HD Employees Add-on ' + empPlan.name + ' (' + empPlan.accounts + ' nhân viên, giảm ' + d + '%): ' + money(empPlan.month) + '/tháng'],
        note: 'Năm = ' + this.kb.policy.yearMonths + ' tháng phí.', chips: ['Bảng giá ' + base.name, 'Add-on HD Employees'],
        summary: [base.name + ' ' + basePlan.name + ' + Employees Add-on ' + empPlan.name + ' tổng ' + money(total) + '/tháng.', 'Trả năm ' + money(this.yearOf(total)) + '.', 'HD Employees được giảm ' + d + '% khi dùng kèm.'] };
    }
    var b = emp.addonPlans.map(function (p, i) { return 'Add-on ' + p.name + ' · ' + p.accounts + ' nhân viên — ' + money(p.month) + '/tháng (giá lẻ ' + money(emp.plans[i].month) + ')'; });
    if (base && !basePlan) b.push('Ví dụ: ' + base.name + ' ' + this.cheapest(base).name + ' + Add-on Starter = ' + money(this.cheapest(base).month + emp.addonPlans[0].month) + '/tháng');
    return { kind: 'addon', app: 'employees', title: 'HD Employees Add-on: giảm ' + d + '%', highlight: 'Chỉ từ ' + money(emp.addonPlans[0].month) + '/tháng',
      lead: 'Áp dụng khi dùng kèm HD Fleet, HD Retail hoặc HD Coffee.', bullets: b,
      chips: ['Fleet Team + Employees Starter', 'Retail Plus + Employees Starter', 'Coffee Medium + Employees Team'] };
  };

  /* Khoảng giới hạn của một app, ví dụ "1 → 25 xe" */
  var LIMIT_KEYS = [['vehicles', 'xe'], ['tables', 'bàn'], ['products', 'sản phẩm'], ['courts', 'sân']];
  Engine.prototype.limitRange = function (app) {
    for (var i = 0; i < LIMIT_KEYS.length; i++) {
      var k = LIMIT_KEYS[i][0], u = LIMIT_KEYS[i][1];
      var vals = app.plans.filter(function (p) { return k in p; }).map(function (p) { return p[k]; });
      if (!vals.length) continue;
      var lo = vals[0], hi = vals[vals.length - 1];
      var known = vals.filter(function (v) { return v !== null && v !== undefined; });
      if (vals.length === 1) return lo + ' ' + u + ' (gói ' + app.plans.filter(function (p) { return k in p; })[0].name + ')';
      return lo + ' → ' + (hi === null ? 'không giới hạn' : (known[known.length - 1] + ' ' + u)) + (hi === null ? ' ' + u : '');
    }
    return 'Theo số tài khoản';
  };

  Engine.prototype.plansIn = function (t, app) {
    var words = ' ' + t + ' ';
    return app.plans.filter(function (p) {
      return words.indexOf(' ' + p.name.toLowerCase() + ' ') !== -1 || (p.code && words.indexOf(' ' + p.code.toLowerCase() + ' ') !== -1);
    });
  };

  Engine.prototype.compare = function (list) {
    var self = this, d = this.kb.policy.addonDiscount;
    var cheap = list.map(function (a) { return self.cheapest(a); });
    var accs = function (a) { var lo = a.plans[0].accounts, hi = a.plans[a.plans.length - 1].accounts; return lo + ' → ' + hi; };
    var rows = [
      ['Giá chỉ từ', cheap.map(function (c) { return money(c.month) + '/tháng'; })],
      ['Gói khởi điểm', cheap.map(function (c) { return c.name; })],
      ['Giá năm từ', cheap.map(function (c) { return money(self.yearOf(c.month)); })],
      ['Các gói', list.map(function (a) { return a.plans.map(function (p) { return p.name; }).join(', '); })],
      ['Tài khoản', list.map(accs)],
      ['Giới hạn', list.map(function (a) { return self.limitRange(a); })],
      ['Kèm HD Employees', list.map(function (a) { return a.id === 'employees' ? 'Dùng riêng hoặc làm Add-on' : a.id === 'sporthub' ? 'Chưa áp dụng Add-on' : 'Add-on giảm ' + d + '%'; })],
      ['Tính năng chính', list.map(function (a) { return a.features.slice(0, 3).join(', '); })],
      ['Phù hợp', list.map(function (a) { return a.fit.slice(0, 3).join(', '); })]
    ];
    var low = list.reduce(function (a, b) { return self.cheapest(b).month < self.cheapest(a).month ? b : a; });
    var summary = [
      list.map(function (a, i) { return a.name + ' chỉ từ ' + money(cheap[i].month) + ' một tháng'; }).join(', ') + '.',
      'Chi phí khởi điểm thấp nhất: ' + low.name + ' gói ' + this.cheapest(low).name + '.',
      'Chọn theo loại hình kinh doanh; cần tư vấn gọi ' + this.kb.contact.hotline + '.'
    ];
    return { kind: 'compare', title: 'So sánh ' + list.map(function (a) { return a.name; }).join(' · '),
      table: { cols: list.map(function (a) { return a.name; }), rows: rows }, summary: summary,
      note: 'Năm = ' + this.kb.policy.yearMonths + ' tháng phí.',
      chips: list.map(function (a) { return 'So sánh các gói ' + a.name; }).concat(['Bảng giá các app']) };
  };

  Engine.prototype.comparePlans = function (app, plans) {
    var self = this; this.ctx.app = app.id;
    plans = plans.slice(0, 4);
    var lim = function (p) {
      for (var i = 0; i < LIMIT_KEYS.length; i++) { var k = LIMIT_KEYS[i][0]; if (k in p) return p[k] === null ? 'Không giới hạn ' + LIMIT_KEYS[i][1] : p[k] + ' ' + LIMIT_KEYS[i][1]; }
      return '—';
    };
    var rows = [
      ['Giá tháng', plans.map(function (p) { return money(p.month); })],
      ['Giá năm', plans.map(function (p) { return money(self.yearOf(p.month)); })],
      ['Tài khoản', plans.map(function (p) { return String(p.accounts); })],
      ['Giới hạn', plans.map(lim)]
    ];
    if (plans.some(function (p) { return p.trips; })) rows.push(['Chuyến/tháng', plans.map(function (p) { return p.trips ? String(p.trips) : 'Không giới hạn'; })]);
    if (app.id === 'employees' && app.addonPlans) rows.push(['Giá Add-on', plans.map(function (p) { var i = app.plans.indexOf(p); return app.addonPlans[i] ? money(app.addonPlans[i].month) : '—'; })]);
    rows = rows.filter(function (r) { return r[1].some(function (v) { return v !== '—'; }); });
    var a = plans[0], z = plans[plans.length - 1];
    var summary = [
      app.name + ' gói ' + a.name + ' ' + money(a.month) + ' một tháng, gói ' + z.name + ' ' + money(z.month) + ' một tháng.',
      'Gói ' + z.name + ' có ' + z.accounts + ' tài khoản' + (lim(z) !== '—' ? ', ' + lim(z) : '') + ', so với ' + a.accounts + ' tài khoản ở gói ' + a.name + '.',
      'Trả theo năm chỉ tính ' + this.kb.policy.yearMonths + ' tháng phí.'
    ];
    return { kind: 'compare', app: app.id, title: 'So sánh gói ' + app.name,
      table: { cols: plans.map(function (p) { return p.name; }), rows: rows }, summary: summary,
      note: 'Năm = ' + this.kb.policy.yearMonths + ' tháng phí. Không bán trọn đời.', chips: this.chipsFor(app) };
  };

  /* Tóm tắt 15 giây: tối đa 3 câu ngắn */
  Engine.prototype.summarize = function (res) {
    if (res.summary) return res.summary.slice(0, 3);
    var out = [], strip = function (x) { return String(x).replace(/\s*\([^)]*\)/g, '').replace(/\s+—\s+/g, ': ').replace(/\s*·\s*/g, ', ').replace(/[.。]*$/, '') + '.'; };
    out.push(strip(res.title + (res.highlight ? ': ' + res.highlight : '')));
    if (res.bullets && res.bullets[0]) out.push(strip(res.bullets[0]));
    if (res.bullets && res.bullets[1] && res.kind !== 'contact') out.push(strip(res.bullets[1]));
    if (out.length < 3) out.push('Gọi hoặc Zalo ' + this.kb.contact.hotline + ' để được tư vấn.');
    return out.slice(0, 3);
  };

  /* Chuẩn hoá chữ để máy đọc tiếng Việt cho rõ */
  Engine.speechText = function (s) {
    return String(s)
      .replace(/0907\.704\.429/g, '0 9 0 7, 7 0 4, 4 2 9')
      .replace(/(\d)\.(?=\d{3}\b)/g, '$1')
      .replace(/(\d)đ/g, '$1 đồng')
      .replace(/\/tháng/g, ' một tháng').replace(/\/năm/g, ' một năm')
      .replace(/™/g, '').replace(/\s*[·—]\s*/g, ', ').replace(/\s\+\s/g, ' cộng ').replace(/→/g, ' đến ')
      .replace(/\bHD\b/g, 'H D').replace(/Add-on/gi, 'át ôn').replace(/\bGo-live\b/gi, 'gô lai');
  };

  /* Dữ liệu nội bộ: { notes: [ { keys: ["tron doi", "app:retail", "*"], title, bullets[] } ] } */
  Engine.prototype.internalFor = function (t, res) {
    if (!this.staff || !this.staff.notes) return null;
    var out = this.staff.notes.filter(function (n) {
      return (n.keys || []).some(function (k) {
        if (k === '*') return false;
        if (k.indexOf('app:') === 0) return res.app === k.slice(4);
        if (k.indexOf('kind:') === 0) return res.kind === k.slice(5);
        return has(t, [norm(k)]);
      });
    });
    return out.length ? out : null;
  };

  Engine.prototype.toText = function (res) {
    var L = [res.title];
    if (res.lead) L.push(res.lead);
    if (res.highlight) L.push(res.highlight);
    (res.bullets || []).forEach(function (b) { L.push('• ' + b); });
    if (res.table) {
      L.push('Tiêu chí: ' + res.table.cols.join(' | '));
      res.table.rows.forEach(function (r) { L.push('• ' + r[0] + ': ' + r[1].join(' | ')); });
    }
    if (res.note) L.push(res.note);
    L.push('— HD BizFlow · Hotline/Zalo ' + this.kb.contact.hotline);
    return L.join('\n');
  };

  Engine.norm = norm;
  root.HDPilotEngine = Engine;
  if (typeof module !== 'undefined') module.exports = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
