/* ============================================================
   MAWID — salon dashboard
   ============================================================ */
(function () {
  const M = window.MAWID;
  const D = window.MAWID_DATA;
  const UI = window.UI;
  const $ = UI.$, $$ = UI.$$, icon = UI.icon;

  const svcById = (id) => D.SERVICES.find((s) => s.id === id);
  const staffById = (id) => D.STAFF.find((s) => s.id === id);
  const staffName = (id) => (staffById(id) || {}).name || id;
  const svcName = (id) => { const s = svcById(id); return s ? (s.custom || M.t(s.nameKey || '')) : ''; };
  const priceOf = (id) => ((svcById(id) || {}).price || 0);

  const NAV = [
    { id: 'overview', icon: 'grid', key: 'dash.nav.overview' },
    { id: 'calendar', icon: 'calendar', key: 'dash.nav.calendar' },
    { id: 'bookings', icon: 'users', key: 'dash.nav.bookings', count: true },
    { id: 'services', icon: 'scissors', key: 'dash.nav.services' },
    { id: 'team', icon: 'users', key: 'dash.nav.team' },
    { id: 'whatsapp', icon: 'whatsapp', key: 'dash.nav.whatsapp' },
    { id: 'settings', icon: 'settings', key: 'dash.nav.settings' }
  ];

  const STATUS_CLASS = { confirmed: 'chip--ok', pending: 'chip--warn', done: 'chip--info', cancelled: 'chip--danger' };

  let view = 'overview';
  let filter = 'all';
  let query = '';
  const services = () => D.SERVICES;
  const team = () => D.STAFF;

  /* what a service's own deposit field says, in words */
  const depositMeta = (s) => {
    const d = s.deposit || { mode: 'none', value: 0 };
    const amount = D.depositFor ? D.depositFor(s) : 0;
    if (!amount) return 'بدون عربون';
    if (d.mode === 'percent') return 'نسبة ' + d.value + '% (' + M.formatMoney(amount) + ')';
    return 'مبلغ ثابت ' + M.formatMoney(amount);
  };
  const todayBookings = () => D.all().filter((b) => b.day === D.todayISO());

  /* ---------- sidebar ---------- */
  function renderNav() {
    const box = $('#sideNav');
    if (!box) return;
    const open = D.all().filter((b) => b.status !== 'cancelled' && b.status !== 'done').length;
    box.innerHTML = NAV.map(
      (n) =>
        '<button class="side__item' + (view === n.id ? ' is-on' : '') + '" data-nav="' + n.id + '">' +
        icon(n.icon) + '<span>' + M.t(n.key) + '</span>' +
        (n.count ? '<span class="count num">' + open + '</span>' : '') +
        '</button>'
    ).join('');
    box.querySelectorAll('[data-nav]').forEach((b) =>
      b.addEventListener('click', () => {
        go(b.dataset.nav);
        $('#side').classList.remove('is-open');
      })
    );
  }

  function go(id) {
    view = id;
    $$('.view').forEach((v) => v.classList.toggle('is-on', v.dataset.view === id));
    const meta = NAV.find((n) => n.id === id);
    const t = $('#topTitle');
    if (t && meta) t.textContent = M.t(meta.key);
    renderNav();
    renderView();
  }

  /* ---------- KPIs ---------- */
  function renderKpis() {
    const box = $('#kpis');
    if (!box) return;
    const list = todayBookings().filter((b) => b.status !== 'cancelled');
    const revenue = list.reduce((a, b) => a + priceOf(b.service), 0);
    const deposits = list.reduce((a, b) => a + (b.deposit || 0), 0);
    const done = list.filter((b) => b.status === 'done').length;
    const attend = list.length ? Math.round((done / list.length) * 100) : 0;
    const cards = [
      { label: 'dash.kpi.today', val: list.length, ico: 'calendar', delta: '+3', up: true },
      { label: 'dash.kpi.revenue', val: M.formatMoney(revenue), ico: 'chart', delta: '+18%', up: true },
      { label: 'dash.kpi.deposit', val: M.formatMoney(deposits), ico: 'wallet', delta: '+9%', up: true },
      { label: 'dash.kpi.attendance', val: attend + '%', ico: 'users', delta: '−4%', up: false }
    ];
    box.innerHTML = cards
      .map(
        (c) =>
          '<div class="kpi spot">' +
          '<div class="kpi__top"><span class="kpi__label">' + M.t(c.label) + '</span>' +
          '<span class="kpi__ico">' + icon(c.ico) + '</span></div>' +
          '<div class="kpi__val num">' + c.val + '</div>' +
          '<div class="kpi__foot"><span class="kpi__delta' + (c.up ? '' : ' down') + '">' +
          (c.up ? '▲' : '▼') + ' ' + c.delta + '</span><span>' + M.t('dash.kpi.vs') + '</span></div>' +
          '</div>'
      )
      .join('');
  }

  /* ---------- chart ---------- */
  function renderChart() {
    const box = $('#chartBox');
    if (!box) return;
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(D.isoDay(d));
    }
    const all = D.all().filter((b) => b.status !== 'cancelled');
    const vals = days.map((day) => all.filter((b) => b.day === day).reduce((a, b) => a + priceOf(b.service), 0));
    const max = Math.max.apply(null, vals.concat([40]));
    const W = 520, H = 190, pad = 8;
    const step = (W - pad * 2) / (vals.length - 1);
    const pts = vals.map((v, i) => [pad + i * step, H - pad - (v / max) * (H - pad * 2)]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const area = line + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + H + ' L' + pts[0][0].toFixed(1) + ' ' + H + ' Z';
    const total = vals.reduce((a, b) => a + b, 0);
    const ct = $('#chartTotal');
    if (ct) ct.textContent = M.formatMoney(total);

    box.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
      '<defs>' +
      '<linearGradient id="goldLine" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0%" stop-color="#A87F3D"/><stop offset="50%" stop-color="#F8ECC8"/><stop offset="100%" stop-color="#D9B36C"/>' +
      '</linearGradient>' +
      '<linearGradient id="goldFade" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="rgba(217,179,108,.38)"/><stop offset="100%" stop-color="rgba(217,179,108,0)"/>' +
      '</linearGradient>' +
      '</defs>' +
      '<g class="chart__grid">' +
      [0, 1, 2, 3].map((i) => '<line x1="0" y1="' + (pad + i * ((H - pad * 2) / 3)) + '" x2="' + W + '" y2="' + (pad + i * ((H - pad * 2) / 3)) + '"/>').join('') +
      '</g>' +
      '<path class="chart__area" d="' + area + '"/>' +
      '<path class="chart__line" d="' + line + '"/>' +
      pts.map((p) => '<circle class="chart__dot" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.4"/>').join('') +
      '</svg>' +
      '<div class="chart__labels">' +
      days.map((d) => '<span>' + M.formatDate(new Date(d + 'T12:00:00'), 'weekday') + '</span>').join('') +
      '</div>';
  }

  /* ---------- today list ---------- */
  function renderToday() {
    const box = $('#todayList');
    if (!box) return;
    const list = todayBookings()
      .filter((b) => b.status !== 'cancelled')
      .sort((a, b) => a.time.localeCompare(b.time));
    if (!list.length) {
      box.innerHTML = '<p class="small muted">' + M.t('dash.today.empty') + '</p>';
      return;
    }
    box.innerHTML = list
      .map(
        (b) =>
          '<div class="tl-item" data-booking="' + b.id + '">' +
          '<span class="tl-item__time num">' + M.formatTime(b.time) + '</span>' +
          '<span class="tl-item__bar" style="background:' + (b.status === 'done' ? 'var(--ok)' : b.status === 'pending' ? 'var(--warn)' : 'var(--gold-2)') + '"></span>' +
          '<span class="tl-item__body">' +
          '<span class="tl-item__name">' + UI.esc(b.customer) + '</span>' +
          '<span class="tl-item__svc">' + svcName(b.service) + ' · ' + staffName(b.staff) + '</span></span>' +
          '<span class="chip ' + STATUS_CLASS[b.status] + '">' + M.t('dash.status.' + b.status) + '</span>' +
          '</div>'
      )
      .join('');
    box.querySelectorAll('[data-booking]').forEach((r) =>
      r.addEventListener('click', () => openBooking(r.dataset.booking))
    );
  }

  /* ---------- calendar ---------- */
  function renderCalendar() {
    const box = $('#calGrid');
    if (!box) return;
    const cd = $('#calDate');
    if (cd) cd.textContent = M.formatDate(new Date());
    const staffList = team();
    const startH = 10, endH = 22, rowH = 72;
    const rows = endH - startH;
    const list = todayBookings().filter((b) => b.status !== 'cancelled');

    let html = '<div></div><div class="cal__head">' + staffList.map((s) => '<div>' + UI.esc(s.name) + '<div class="tiny muted" style="font-weight:400">' + M.t(s.roleKey) + '</div></div>').join('') + '</div>';
    html += '<div class="cal__times">';
    for (let h = startH; h < endH; h++) html += '<div class="cal__time num">' + M.formatTime(String(h).padStart(2, '0') + ':00') + '</div>';
    html += '</div><div class="cal__cols">';
    staffList.forEach((s) => {
      html += '<div class="cal__col" data-staff-col="' + s.id + '">';
      for (let i = 0; i < rows; i++) html += '<div class="cal__slot"></div>';
      list
        .filter((b) => b.staff === s.id)
        .forEach((b) => {
          const [hh, mm] = b.time.split(':').map(Number);
          const fromStart = (hh - startH) * 60 + mm;
          const dur = (svcById(b.service) || { min: 30 }).min;
          const top = (fromStart / 60) * rowH;
          const height = Math.max((dur / 60) * rowH - 6, 34);
          const cls = b.status === 'pending' ? 'appt--warn' : b.status === 'done' ? 'appt--ok' : '';
          const isNew = Date.now() - (b.createdAt || 0) < 60000;
          html +=
            '<div class="appt ' + cls + (isNew ? ' appt--new' : '') + '" style="top:' + top + 'px;height:' + height + 'px" data-booking="' + b.id + '">' +
            '<div class="appt__t">' + UI.esc(b.customer) + '</div>' +
            (height > 44 ? '<div class="appt__s">' + M.formatTime(b.time) + ' · ' + svcName(b.service) + '</div>' : '') +
            '</div>';
        });
      html += '</div>';
    });
    html += '</div>';
    box.innerHTML = html;
    box.querySelectorAll('[data-booking]').forEach((r) =>
      r.addEventListener('click', () => openBooking(r.dataset.booking))
    );
  }

  /* ---------- bookings table ---------- */
  function renderBookings() {
    const filters = $('#bookingFilters');
    const table = $('#bookingsTable');
    if (!filters || !table) return;
    const keys = ['all', 'confirmed', 'pending', 'done', 'cancelled'];
    filters.innerHTML = keys
      .map((k) => '<button class="chip' + (filter === k ? ' is-on' : '') + '" data-filter="' + k + '">' + M.t('dash.filter.' + k) + '</button>')
      .join('');
    filters.querySelectorAll('[data-filter]').forEach((b) =>
      b.addEventListener('click', () => {
        filter = b.dataset.filter;
        renderBookings();
      })
    );

    let list = D.all().slice().sort((a, b) => (b.day + b.time).localeCompare(a.day + a.time));
    if (filter !== 'all') list = list.filter((b) => b.status === filter);
    if (query) {
      const q = query.toLowerCase();
      list = list.filter(
        (b) =>
          b.customer.toLowerCase().includes(q) ||
          b.phone.includes(q) ||
          svcName(b.service).toLowerCase().includes(q)
      );
    }
    const cards = $('#bookingsCards');
    if (!list.length) {
      table.innerHTML = '<tr><td><p class="small muted" style="padding:20px 0">' + M.t('dash.bookings.empty') + '</p></td></tr>';
      if (cards) cards.innerHTML = '<p class="small muted" style="padding:8px 0">' + M.t('dash.bookings.empty') + '</p>';
      return;
    }
    table.innerHTML =
      '<thead><tr>' +
      ['common.customer', 'common.service', 'common.staff', 'common.date', 'common.time', 'common.price', 'common.status']
        .map((k) => '<th>' + M.t(k) + '</th>').join('') +
      '</tr></thead><tbody>' +
      list
        .map(
          (b) =>
            '<tr data-booking="' + b.id + '" style="cursor:pointer">' +
            '<td><div class="who"><span class="avatar avatar--sm">' + UI.esc(b.customer.slice(0, 1)) + '</span>' +
            '<div><div style="font-weight:600">' + UI.esc(b.customer) + '</div><div class="tiny muted num">' + UI.bidi(b.phone) + '</div></div></div></td>' +
            '<td>' + svcName(b.service) + '</td>' +
            '<td>' + staffName(b.staff) + '</td>' +
            '<td class="num">' + M.formatDate(new Date(b.day + 'T12:00:00'), 'short') + '</td>' +
            '<td class="num">' + M.formatTime(b.time) + '</td>' +
            '<td class="num" style="font-weight:600">' + M.formatMoney(priceOf(b.service)) + '</td>' +
            '<td><span class="chip ' + STATUS_CLASS[b.status] + '">' + M.t('dash.status.' + b.status) + '</span></td>' +
            '</tr>'
        )
        .join('') +
      '</tbody>';
    table.querySelectorAll('[data-booking]').forEach((r) =>
      r.addEventListener('click', () => openBooking(r.dataset.booking))
    );

    /* the same bookings as cards, shown on phones instead of the wide table */
    if (cards) {
      const row = (k, v) =>
        '<div class="bcard__row"><span class="k">' + M.t(k) + '</span><span class="v num">' + v + '</span></div>';
      cards.innerHTML = list
        .map(
          (b) =>
            '<div class="bcard" data-booking="' + b.id + '" role="button" tabindex="0">' +
            '<div class="bcard__top">' +
            '<span class="avatar avatar--sm">' + UI.esc(b.customer.slice(0, 1)) + '</span>' +
            '<div class="bcard__who"><div class="bcard__name">' + UI.esc(b.customer) + '</div>' +
            '<div class="tiny muted num">' + UI.bidi(b.phone) + '</div></div>' +
            '<span class="chip ' + STATUS_CLASS[b.status] + '">' + M.t('dash.status.' + b.status) + '</span>' +
            '</div>' +
            '<div class="bcard__rows">' +
            row('common.service', svcName(b.service)) +
            row('common.staff', staffName(b.staff)) +
            row('common.date', M.formatDate(new Date(b.day + 'T12:00:00'), 'short') + ' · ' + M.formatTime(b.time)) +
            row('common.price', M.formatMoney(priceOf(b.service))) +
            '<div class="bcard__row"><span class="k">' + M.t('dash.bookings.dep') + '</span>' +
            (b.deposit
              ? '<span class="chip chip--ok num">' + M.formatMoney(b.deposit) + '</span>'
              : '<span class="chip num">' + M.t('dash.bookings.nodep') + '</span>') +
            '</div>' +
            '</div></div>'
        )
        .join('');
      cards.querySelectorAll('[data-booking]').forEach((c) =>
        c.addEventListener('click', () => openBooking(c.dataset.booking))
      );
    }
  }

  /* ---------- services ---------- */
  function renderServices() {
    const box = $('#servicesGrid');
    if (!box) return;
    box.innerHTML = services()
      .map((s) => {
        const key = s.id || s.nameKey;
        /* one state, one word: green "مفعّلة" or red "موقوفة" - never both */
        const stateWord = s.off ? 'موقوفة' : 'مفعّلة';
        const stateChip = '<span class="chip ' + (s.off ? 'chip--danger' : 'chip--ok') + '" style="margin-inline-start:auto;font-size:.68rem">' + stateWord + '</span>';
        return '<div class="mitem' + (s.off ? ' is-off' : '') + '" data-open-svc="' + key + '" role="button" tabindex="0">' +
          '<div class="mitem__top">' +
          '<span class="svc__ico" style="width:38px;height:38px">' + icon(s.icon || 'scissors') + '</span>' +
          '<div style="min-width:0"><div class="mitem__name">' + UI.esc(s.custom || M.t(s.nameKey || '')) + '</div>' +
          '<div class="mitem__meta num">' + s.min + ' ' + M.t('common.minutes') + ' · ' + M.formatMoney(s.price) + '</div></div>' +
          stateChip +
          '</div>' +
          '<div class="mitem__foot"><span class="mitem__price num">' + M.formatMoney(s.price) + '</span>' +
          '<span class="row gap-8">' +
          '<button class="btn btn--quiet btn--xs" data-edit-svc="' + key + '">تعديل</button>' +
          '<button class="btn btn--quiet btn--xs" data-toggle-svc="' + key + '">' + (s.off ? 'تفعيل' : 'إيقاف') + '</button>' +
          '<button class="btn btn--quiet btn--xs" data-del-svc="' + UI.esc(key) + '" style="color:var(--danger)">حذف</button>' +
          '</span>' +
          '</div></div>';
      })
      .join('');
    box.querySelectorAll('[data-edit-svc]').forEach((b) =>
      b.addEventListener('click', (ev) => { ev.stopPropagation(); editServiceModal(b.dataset.editSvc); })
    );
    box.querySelectorAll('[data-open-svc]').forEach((c) =>
      c.addEventListener('click', () => editServiceModal(c.dataset.openSvc))
    );
    /* delete is two taps: the first arms the button, the second removes the row */
    box.querySelectorAll('[data-del-svc]').forEach((b) =>
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const id = b.dataset.delSvc;
        if (!b.dataset.armed) {
          b.dataset.armed = '1';
          b.textContent = 'تأكيد الحذف؟';
          setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = 'حذف'; } }, 4000);
          return;
        }
        D.catalog.removeService(id);
        renderServices();
        UI.toast('اتحذفت الخدمة من القائمة ومن صفحة الحجز', 'gold');
      })
    );
    box.querySelectorAll('[data-toggle-svc]').forEach((b) =>
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const id = b.dataset.toggleSvc;
        const target = services().find((s) => (s.id || s.nameKey) === id);
        if (target) target.off = !target.off;
        if (target && D.setServiceState) D.setServiceState(target.id || target.nameKey, { off: !!target.off });
        renderServices();
        UI.toast(target && target.off ? 'اتوقفت الخدمة ومش هتظهر للعميل' : 'اتفعّلت الخدمة وبقت متاحة للعميل', 'gold');
      })
    );
  }

  /* ---------- team ---------- */
  function renderTeam() {
    const box = $('#staffGridDash');
    if (!box) return;
    const list = team();
    box.innerHTML = list
      .map((s) => {
        const count = todayBookings().filter((b) => b.staff === s.id && b.status !== 'cancelled').length;
        return (
          '<div class="mitem">' +
          '<div class="mitem__top">' +
          '<span class="avatar avatar--md" style="background:linear-gradient(135deg,hsl(' + (s.hue || 40) + ' 60% 72%),hsl(' + (s.hue || 40) + ' 45% 48%))">' + UI.esc(s.name.slice(0, 1)) + '</span>' +
          '<div style="min-width:0"><div class="mitem__name">' + UI.esc(s.name) + '</div><div class="mitem__meta">' + M.t(s.roleKey || 'role.barber') + '</div></div>' +
          '<span class="chip chip--gold num" style="margin-inline-start:auto">' + count + '</span>' +
          '</div>' +
          '<div class="row gap-4 wrapflex" style="margin-bottom:10px">' +
          (s.services || []).map((id) => '<span class="chip" style="height:26px;font-size:.68rem">' + svcName(id) + '</span>').join('') +
          '</div>' +
          '<div class="mitem__foot"><span class="tiny muted">' + M.t('dash.team.today') + '</span>' +
          '<span class="row gap-8" style="align-items:center">' +
          '<span class="tiny" style="color:' + (s.free ? 'var(--ok)' : 'var(--warn)') + '">' + M.t(s.free ? 'book.staff.free' : 'book.staff.busy') + '</span>' +
          '<button class="btn btn--quiet btn--xs" data-edit-staff="' + UI.esc(s.id) + '">تعديل</button>' +
          '<button class="btn btn--quiet btn--xs" data-del-staff="' + UI.esc(s.id) + '" style="color:var(--danger)">حذف</button>' +
          '</span>' +
          '</div></div>'
        );
      })
      .join('');
    box.querySelectorAll('[data-edit-staff]').forEach((b) =>
      b.addEventListener('click', (ev) => { ev.stopPropagation(); editStaffModal(b.dataset.editStaff); })
    );
    box.querySelectorAll('[data-del-staff]').forEach((b) =>
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const id = b.dataset.delStaff;
        if (!b.dataset.armed) {
          b.dataset.armed = '1';
          b.textContent = 'تأكيد الحذف؟';
          setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = 'حذف'; } }, 4000);
          return;
        }
        D.catalog.removeStaff(id);
        renderTeam();
        renderKpis();
        UI.toast('اتحذف الفني من الفريق ومن صفحة الحجز', 'gold');
      })
    );
  }

  /* ---------- whatsapp ---------- */
  const WA_DEFAULT =
    'أهلاً {name} 👋\n' + 'موعدك في {salon} يوم {date} الساعة {time} لخدمة {service}.\n' + 'رقم الحجز: {ref}\n' + 'للتأكيد أو التعديل رد على هذه الرسالة.';

  function waValues() {
    const b = todayBookings()[0] || D.all()[0] || {};
    return {
      name: b.customer || '—',
      salon: M.t('salon.name'),
      date: b.day ? M.formatDate(new Date(b.day + 'T12:00:00')) : '—',
      time: b.time ? M.formatTime(b.time) : '—',
      service: b.service ? svcName(b.service) : '—',
      ref: UI.ltrText(b.id || 'MAWID-000000')
    };
  }

  function renderWa() {
    const ta = $('#waTemplate');
    const bubble = $('#waBubble');
    if (!ta || !bubble) return;
    if (!ta.value) ta.value = WA_DEFAULT;
    const v = waValues();
    const text = ta.value.replace(/\{(\w+)\}/g, (m, k) => (v[k] !== undefined ? v[k] : m));
    bubble.textContent = text;
    const clock = $('#waClock');
    if (clock) clock.textContent = M.formatTime(new Date().toTimeString().slice(0, 5));
    const phone = ($('#waPhone') || {}).value || D.SALON.phone;
    const open = $('#waOpen');
    if (open) open.href = 'https://wa.me/' + phone.replace(/\D/g, '') + '?text=' + encodeURIComponent(text);

    const tokens = $('#waTokens');
    if (tokens && !tokens.dataset.bound) {
      tokens.innerHTML = ['name', 'salon', 'date', 'time', 'service', 'ref']
        .map((k) => '<button class="token" type="button" data-token="{' + k + '}">{' + k + '}</button>')
        .join('');
      tokens.dataset.bound = '1';
      tokens.querySelectorAll('[data-token]').forEach((b) =>
        b.addEventListener('click', () => {
          ta.value = ta.value + ' ' + b.dataset.token;
          renderWa();
        })
      );
    }
  }

  /* ---------- settings ---------- */
  function renderSettings() {
    const lang = $('#setLang');
    const cur = $('#setCurrency');
    if (lang && !lang.dataset.bound) {
      lang.innerHTML = M.languages().map((l) => '<option value="' + l.code + '">' + UI.esc(l.name) + '</option>').join('');
      lang.dataset.bound = '1';
      lang.addEventListener('change', () => M.setLang(lang.value));
    }
    if (lang) lang.value = M.lang;
    if (cur && !cur.dataset.bound) {
      cur.innerHTML = Object.keys(M.currencies).map((c) => '<option value="' + c + '">' + c + ' — ' + M.currencies[c].symbol + '</option>').join('');
      cur.dataset.bound = '1';
      cur.addEventListener('change', () => M.setCurrency(cur.value));
    }
    if (cur) cur.value = M.currency;
    /* ---- deposits live on each service; this screen shows them and the one
       cancellation window that both cards on a service page read ---- */
    renderHours();
    renderTimeOff();
    bindTimeOffForm();
    const win = $('#setDepositWindow');
    if (win) win.value = String((D.SALON.deposit && D.SALON.deposit.windowHours) || 24);
    const list = $('#depServiceList');
    if (list) {
      list.innerHTML = services().map((s) => {
        const key = s.id || s.nameKey;
        return '<div class="dep-row"><span class="dep-row__n">' + UI.esc(s.custom || M.t(s.nameKey || '')) + '</span>' +
          '<span class="dep-row__v num">' + depositMeta(s) + '</span>' +
          '<button class="btn btn--quiet btn--xs" data-edit-svc="' + UI.esc(key) + '">تعديل</button></div>';
      }).join('');
      if (!list.dataset.bound) {
        list.dataset.bound = '1';
        list.addEventListener('click', (e) => {
          const b = e.target.closest && e.target.closest('[data-edit-svc]');
          if (b) editServiceModal(b.dataset.editSvc);
        });
      }
    }
    if (win && !win.dataset.bound) {
      win.dataset.bound = '1';
      win.addEventListener('change', () => {
        D.SALON.deposit.windowHours = Math.max(0, parseInt(win.value, 10) || 0);
        UI.toast(M.t('dash.toast.saved'));
      });
    }
  }

  /* ---------- drawer ---------- */
  function openBooking(id) {
    const b = D.all().find((x) => x.id === id);
    if (!b) return;
    const svc = svcById(b.service) || {};
    const rows = [
      ['book.sum.service', svcName(b.service)],
      ['book.sum.staff', staffName(b.staff)],
      ['book.sum.date', M.formatDate(new Date(b.day + 'T12:00:00'))],
      ['book.sum.time', M.formatTime(b.time)],
      ['book.sum.duration', (svc.min || 0) + ' ' + M.t('common.minutes')],
      ['common.price', M.formatMoney(priceOf(b.service))],
      ['book.sum.deposit', M.formatMoney(b.deposit || 0)]
    ];
    UI.openDrawer(
      '<div class="detail__hero">' +
      '<div class="row between" style="margin-bottom:14px">' +
      '<span class="chip ' + STATUS_CLASS[b.status] + '">' + M.t('dash.status.' + b.status) + '</span>' +
      '<button class="icon-btn" data-close style="width:36px;height:36px">' + icon('x') + '</button></div>' +
      '<div class="row gap-12">' +
      '<span class="avatar avatar--lg">' + UI.esc(b.customer.slice(0, 1)) + '</span>' +
      '<div><div class="h4">' + UI.esc(b.customer) + '</div>' +
      '<div class="small muted num">' + UI.bidi(b.phone) + '</div>' +
      '<div class="tiny muted" style="margin-top:4px">' + M.t('book.success.code') + ': <span class="num">' + UI.bidi(b.id) + '</span></div></div>' +
      '</div></div>' +
      '<div class="detail__body">' +
      rows.map((r) => '<div class="detail__row"><span class="k">' + M.t(r[0]) + '</span><span class="num">' + UI.esc(r[1]) + '</span></div>').join('') +
      (b.notes ? '<div class="detail__row" style="align-items:flex-start"><span class="k">' + M.t('book.form.notes') + '</span><span style="max-width:60%;text-align:end">' + UI.esc(b.notes) + '</span></div>' : '') +
      '</div>' +
      '<div class="detail__actions">' +
      '<button class="btn btn--primary btn--sm" data-act="confirmed">' + M.t('dash.drawer.confirm') + '</button>' +
      '<button class="btn btn--ghost btn--sm" data-act="done">' + M.t('dash.drawer.done') + '</button>' +
      '<button class="btn btn--quiet btn--sm" data-act="cancelled" style="color:var(--danger)">' + M.t('dash.drawer.cancel') + '</button>' +
      '</div>'
    );
    const dr = $('#drawer');
    dr.querySelector('[data-close]').addEventListener('click', UI.closeOverlays);
    dr.querySelectorAll('[data-act]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const st = btn.dataset.act;
        D.update(b.id, { status: st });
        UI.closeOverlays();
        UI.toast(st === 'cancelled' ? M.t('dash.toast.cancelled') : st === 'confirmed' ? M.t('dash.toast.confirmed') : M.t('dash.toast.saved'), 'gold');
        renderView();
        renderNav();
      })
    );
  }

  /* ---------- edit one service ---------- */
  function editServiceModal(key) {
    const s = services().find((x) => (x.id || x.nameKey) === key);
    if (!s) return;
    const dep = Object.assign({ mode: 'none', value: 0 }, s.deposit || {});
    UI.openModal(
      '<div class="modal__head"><h3 class="h3">تعديل الخدمة</h3>' +
      '<button class="icon-btn" data-close style="width:36px;height:36px">' + icon('x') + '</button></div>' +
      '<div class="stack gap-16">' +
      '<div class="field"><label class="label">' + M.t('common.name') + '</label>' +
      '<input class="input" id="esName" value="' + UI.esc(s.custom || M.t(s.nameKey || '')) + '"></div>' +
      '<div class="row gap-12"><div class="field" style="flex:1"><label class="label">' + M.t('common.price') + ' (' + M.currency + ')</label>' +
      '<input class="input num" id="esPrice" dir="ltr" value="' + Number(s.price).toFixed(3) + '"></div>' +
      '<div class="field" style="flex:1"><label class="label">' + M.t('common.minutes') + '</label>' +
      '<input class="input num" id="esMin" dir="ltr" value="' + s.min + '"></div></div>' +
      '<div class="field"><label class="label">الحالة</label>' +
      '<select class="select" id="esState"><option value="on"' + (s.off ? '' : ' selected') + '>مفعّلة - تظهر للعميل</option>' +
      '<option value="off"' + (s.off ? ' selected' : '') + '>موقوفة - متظهرش للعميل</option></select></div>' +
      '<div class="field"><label class="label">العربون</label>' +
      '<div class="row gap-12">' +
      '<select class="select" id="esDepMode" style="flex:1">' +
      '<option value="none"' + (dep.mode === 'none' ? ' selected' : '') + '>بدون عربون</option>' +
      '<option value="fixed"' + (dep.mode === 'fixed' ? ' selected' : '') + '>مبلغ ثابت (' + M.currency + ')</option>' +
      '<option value="percent"' + (dep.mode === 'percent' ? ' selected' : '') + '>نسبة من السعر (%)</option>' +
      '</select>' +
      '<input class="input num" id="esDepVal" dir="ltr" style="max-width:110px" value="' + dep.value + '">' +
      '</div><div class="set-row__d num" id="esDepHint"></div></div>' +
      '<button class="btn btn--primary btn--block" id="esSave">' + M.t('common.save') + '</button></div>'
    );
    const md = $('#modal');
    md.querySelector('[data-close]').addEventListener('click', UI.closeOverlays);
    /* the deposit hint recalculates as the amount or the price changes */
    const depHint = () => {
      const mode = md.querySelector('#esDepMode').value;
      const value = parseFloat(String(md.querySelector('#esDepVal').value).replace(/[^\d.]/g, '')) || 0;
      const price = parseFloat(String(md.querySelector('#esPrice').value).replace(/[^\d.]/g, '')) || 0;
      const amount = mode === 'fixed' ? value : mode === 'percent' ? Math.round(price * Math.min(100, value) / 100 * 1000) / 1000 : 0;
      const hint = md.querySelector('#esDepHint');
      if (hint) hint.textContent = amount ? 'العميل بيدفع ' + M.formatMoney(amount) + ' وقت الحجز، ويتخصم من سعر الخدمة.' : 'مفيش دفع وقت الحجز، العميل بيدفع في الصالون.';
    };
    ['#esDepMode', '#esDepVal', '#esPrice'].forEach((sel) => {
      const el = md.querySelector(sel);
      if (el) { el.addEventListener('input', depHint); el.addEventListener('change', depHint); }
    });
    depHint();
    md.querySelector('#esSave').addEventListener('click', () => {
      const name = md.querySelector('#esName').value.trim();
      const price = parseFloat(String(md.querySelector('#esPrice').value).replace(/[^\d.]/g, '')) || 0;
      const min = parseInt(md.querySelector('#esMin').value, 10) || s.min;
      const off = md.querySelector('#esState').value === 'off';
      const depMode = md.querySelector('#esDepMode').value;
      const depValue = Math.max(0, parseFloat(String(md.querySelector('#esDepVal').value).replace(/[^\d.]/g, '')) || 0);
      if (name && name !== svcName(key)) s.custom = name;
      s.price = price;
      s.min = min;
      s.off = off;
      s.deposit = { mode: depMode, value: depMode === 'none' ? 0 : depValue };
      if (D.setServiceState) D.setServiceState(key, { price: price, min: min, off: off, custom: s.custom || '', deposit: s.deposit });
      UI.closeOverlays();
      renderServices();
      try { window.MAWID_SERVICE_PAGE && window.MAWID_SERVICE_PAGE.renderHome(); } catch (e) {}
      UI.toast('اتحفظت الخدمة', 'ok');
    });
  }

  /* ---------- add modals ---------- */
  function addServiceModal() {
    UI.openModal(
      '<div class="modal__head"><h3 class="h3">' + M.t('dash.services.add') + '</h3>' +
      '<button class="icon-btn" data-close style="width:36px;height:36px">' + icon('x') + '</button></div>' +
      '<div class="stack gap-16">' +
      '<div class="field"><label class="label">' + M.t('common.name') + '</label><input class="input" id="nsName"></div>' +
      '<div class="row gap-12"><div class="field" style="flex:1"><label class="label">' + M.t('common.price') + ' (' + M.currency + ')</label><input class="input num" id="nsPrice" value="5.000"></div>' +
      '<div class="field" style="flex:1"><label class="label">' + M.t('common.minutes') + '</label><input class="input num" id="nsMin" value="30"></div></div>' +
      '<button class="btn btn--primary btn--block" id="nsSave">' + M.t('common.save') + '</button></div>'
    );
    const md = $('#modal');
    md.querySelector('[data-close]').addEventListener('click', UI.closeOverlays);
    md.querySelector('#nsSave').addEventListener('click', () => {
      const name = md.querySelector('#nsName').value.trim();
      if (!name) return;
      const price = parseFloat(String(md.querySelector('#nsPrice').value).replace(/[^\d.]/g, '')) || 0;
      const min = parseInt(md.querySelector('#nsMin').value, 10) || 30;
      D.catalog.addService({
        id: 'custom-' + Date.now(),
        nameKey: '',
        custom: name,
        price: price,
        min: min,
        icon: 'scissors',
        off: false,
        deposit: { mode: 'none', value: 0 }
      });
      UI.closeOverlays();
      renderServices();
      UI.toast(M.t('dash.toast.added'), 'gold');
    });
  }

  function addStaffModal() {
    UI.openModal(
      '<div class="modal__head"><h3 class="h3">' + M.t('dash.team.add') + '</h3>' +
      '<button class="icon-btn" data-close style="width:36px;height:36px">' + icon('x') + '</button></div>' +
      '<div class="stack gap-16">' +
      '<div class="field"><label class="label">' + M.t('common.name') + '</label><input class="input" id="ntName"></div>' +
      '<div class="field"><label class="label">' + M.t('common.service') + '</label>' +
      '<div class="row gap-8 wrapflex" id="ntSvc">' + D.SERVICES.map((s) => '<label class="chip" style="cursor:pointer;gap:6px"><input type="checkbox" value="' + UI.esc(s.id) + '"> ' + UI.esc(s.custom || M.t(s.nameKey || '')) + '</label>').join('') + '</div></div>' +
      '<button class="btn btn--primary btn--block" id="ntSave">' + M.t('common.save') + '</button></div>'
    );
    const md = $('#modal');
    md.querySelector('[data-close]').addEventListener('click', UI.closeOverlays);
    md.querySelector('#ntSave').addEventListener('click', () => {
      const name = md.querySelector('#ntName').value.trim();
      if (!name) return;
      const picked = Array.prototype.slice.call(md.querySelectorAll('#ntSvc input:checked')).map((i) => i.value);
      if (!picked.length) { UI.toast('اختار خدمة واحدة على الأقل', 'gold'); return; }
      D.catalog.addStaff({
        id: 'st-' + Date.now(),
        name,
        roleKey: 'role.barber',
        services: picked,
        hue: Math.floor(Math.random() * 360),
        free: true,
        rating: 0,
        reviews: 0
      });
      UI.closeOverlays();
      renderTeam();
      renderKpis();
      UI.toast(M.t('dash.toast.added'), 'gold');
    });
  }

  function editStaffModal(id) {
    const s = staffById(id);
    if (!s) return;
    const roles = ['role.barber', 'role.skin', 'role.color', 'role.nails'];
    UI.openModal(
      '<div class="modal__head"><h3 class="h3">تعديل الفني</h3>' +
      '<button class="icon-btn" data-close style="width:36px;height:36px">' + icon('x') + '</button></div>' +
      '<div class="stack gap-16">' +
      '<div class="field"><label class="label">' + M.t('common.name') + '</label><input class="input" id="etName" value="' + UI.esc(s.name) + '"></div>' +
      '<div class="field"><label class="label">' + M.t('dash.team.role') + '</label>' +
      '<select class="select" id="etRole">' + roles.map((r) => '<option value="' + r + '"' + (r === (s.roleKey || 'role.barber') ? ' selected' : '') + '>' + M.t(r) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label class="label">' + M.t('common.service') + '</label>' +
      '<div class="row gap-8 wrapflex" id="etSvc">' + D.SERVICES.map((x) => '<label class="chip" style="cursor:pointer;gap:6px"><input type="checkbox" value="' + UI.esc(x.id) + '"' + ((s.services || []).indexOf(x.id) >= 0 ? ' checked' : '') + '> ' + UI.esc(x.custom || M.t(x.nameKey || '')) + '</label>').join('') + '</div></div>' +
      '<button class="btn btn--primary btn--block" id="etSave">' + M.t('common.save') + '</button></div>'
    );
    const md = $('#modal');
    md.querySelector('[data-close]').addEventListener('click', UI.closeOverlays);
    md.querySelector('#etSave').addEventListener('click', () => {
      const name = md.querySelector('#etName').value.trim();
      if (!name) return;
      const picked = Array.prototype.slice.call(md.querySelectorAll('#etSvc input:checked')).map((i) => i.value);
      if (!picked.length) { UI.toast('اختار خدمة واحدة على الأقل', 'gold'); return; }
      D.catalog.updateStaffRow(id, { name: name, roleKey: md.querySelector('#etRole').value, services: picked });
      UI.closeOverlays();
      renderTeam();
      UI.toast(M.t('dash.toast.saved'), 'gold');
    });
  }

  /* ---------- opening hours + time off ---------- */
  const DAY_KEY = ['dash.day.sun', 'dash.day.mon', 'dash.day.tue', 'dash.day.wed', 'dash.day.thu', 'dash.day.fri', 'dash.day.sat'];

  /* half-hour options, printed in the reader's language ("10:00 ص") */
  function timeOptions(cur) {
    const out = [];
    for (let m = 6 * 60; m <= 23 * 60 + 30; m += 30) {
      const t = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      out.push('<option value="' + t + '"' + (t === cur ? ' selected' : '') + '>' + M.formatTime(t) + '</option>');
    }
    return out.join('');
  }

  function renderHours() {
    const box = $('#hoursList');
    if (!box) return;
    const all = D.catalog.hoursAll();
    box.innerHTML = Object.keys(all).map((k) => {
      const h = all[k];
      /* two lines per day so the row still fits a 390 phone */
      return '<div data-day="' + k + '" style="padding:10px 0;border-bottom:1px solid var(--line)">' +
        '<div class="row between" style="margin-bottom:6px">' +
        '<span style="font-weight:600;font-size:.86rem">' + M.t(DAY_KEY[k]) + '</span>' +
        '<span class="row gap-8" style="align-items:center">' +
        '<span class="tiny muted">' + (h.closed ? M.t('dash.hours.closed') : '') + '</span>' +
        '<label class="switch"><input type="checkbox" data-h-closed="' + k + '"' + (h.closed ? ' checked' : '') + '><span class="track"></span></label>' +
        '</span></div>' +
        '<div class="row gap-8" style="align-items:center">' +
        '<select class="select num" data-h-open="' + k + '" style="max-width:120px;font-size:.82rem"' + (h.closed ? ' disabled' : '') + '>' + timeOptions(h.open) + '</select>' +
        '<span class="tiny muted">—</span>' +
        '<select class="select num" data-h-close="' + k + '" style="max-width:120px;font-size:.82rem"' + (h.closed ? ' disabled' : '') + '>' + timeOptions(h.close) + '</select>' +
        '</div></div>';
    }).join('');
    if (!box.dataset.bound) {
      box.dataset.bound = '1';
      const save = () => {
        const map = {};
        box.querySelectorAll('[data-day]').forEach((row) => {
          const k = row.dataset.day;
          const closed = row.querySelector('[data-h-closed]').checked;
          map[k] = {
            closed: closed,
            open: row.querySelector('[data-h-open]').value || '10:00',
            close: row.querySelector('[data-h-close]').value || '22:00'
          };
        });
        D.catalog.setHours(map);
        renderHours();
        UI.toast('اتحفظت ساعات العمل', 'gold');
      };
      box.addEventListener('change', (e) => {
        const t = e.target;
        if (t && (t.matches('[data-h-closed]') || t.matches('[data-h-open]') || t.matches('[data-h-close]'))) save();
      });
    }
  }

  function renderTimeOff() {
    const box = $('#timeOffList');
    if (!box) return;
    const list = D.catalog.timeOffAll();
    box.innerHTML = list.length
      ? list.map((r) => {
          const who = r.staff === 'all' ? 'كل الفريق' : staffName(r.staff);
          return '<div class="dep-row" data-off="' + UI.esc(r.id) + '">' +
            '<span class="dep-row__n">' + UI.esc(who) + '</span>' +
            '<span class="dep-row__v num">' + UI.esc(r.day) + (r.note ? ' · ' + UI.esc(r.note) : '') + '</span>' +
            '<button class="btn btn--quiet btn--xs" data-off-del="' + UI.esc(r.id) + '" style="color:var(--danger)">حذف</button></div>';
        }).join('')
      : '<p class="tiny muted" style="margin:6px 0">مفيش أيام إجازة مسجّلة. الفريق كله شغال في مواعيد العمل.</p>';
    if (!box.dataset.bound) {
      box.dataset.bound = '1';
      box.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('[data-off-del]');
        if (!b) return;
        D.catalog.removeTimeOff(b.dataset.offDel);
        renderTimeOff();
        UI.toast('اتشالت الإجازة، اليوم رجع متاح', 'gold');
      });
    }
  }

  function bindTimeOffForm() {
    const sel = $('#offStaff');
    const day = $('#offDate');
    const add = $('#offAdd');
    if (!sel || !add || sel.dataset.bound) return;
    sel.dataset.bound = '1';
    sel.innerHTML = '<option value="all">كل الفريق</option>' + D.STAFF.map((s) => '<option value="' + UI.esc(s.id) + '">' + UI.esc(s.name) + '</option>').join('');
    if (day && !day.value) day.value = D.todayISO();
    add.addEventListener('click', () => {
      const d = (day && day.value) || D.todayISO();
      D.catalog.addTimeOff({ staff: sel.value, day: d, note: '' });
      renderTimeOff();
      UI.toast('اتسجلت الإجازة، اليوم ده مش هيظهر للعميل', 'gold');
    });
  }

  /* ---------- render ---------- */
  function renderView() {
    if (view === 'overview') { renderKpis(); renderChart(); renderToday(); }
    if (view === 'calendar') renderCalendar();
    if (view === 'bookings') renderBookings();
    if (view === 'services') renderServices();
    if (view === 'team') renderTeam();
    if (view === 'whatsapp') renderWa();
    if (view === 'settings') renderSettings();
  }

  function renderAll() {
    renderNav();
    renderView();
  }

  function bind() {
    const addS = $('#addServiceBtn'); if (addS) addS.addEventListener('click', addServiceModal);
    const addT = $('#addStaffBtn'); if (addT) addT.addEventListener('click', addStaffModal);
    const waT = $('#waTemplate'); if (waT) waT.addEventListener('input', renderWa);
    const waP = $('#waPhone'); if (waP) waP.addEventListener('input', renderWa);
    const waC = $('#waCopy');
    if (waC)
      waC.addEventListener('click', () => {
        const b = $('#waBubble');
        navigator.clipboard && navigator.clipboard.writeText(b.textContent);
        UI.toast(M.t('common.copied'), 'gold');
      });
    const search = $('#globalSearch');
    if (search)
      search.addEventListener('input', () => {
        query = search.value.trim();
        if (query && view !== 'bookings') go('bookings');
        else if (view === 'bookings') renderBookings();
      });
    const bell = $('#bellBtn');
    if (bell)
      bell.addEventListener('click', () =>
        UI.toast(M.t('dash.kpi.today') + ': ' + todayBookings().filter((b) => b.status !== 'cancelled').length, 'gold')
      );
    /* mobile drawer: menu button, backdrop, close, escape, and any nav tap */
    const menu = $('#menuBtn');
    const backdrop = $('#sideBackdrop');
    const closeSide = () => {
      const side = $('#side');
      if (side) side.classList.remove('is-open');
      if (backdrop) { backdrop.classList.remove('is-open'); backdrop.hidden = true; }
      document.body.classList.remove('side-open');
    };
    const openSide = () => {
      const side = $('#side');
      if (side) { side.style.transform = ''; side.classList.add('is-open'); }
      if (backdrop) { backdrop.hidden = false; requestAnimationFrame(() => backdrop.classList.add('is-open')); }
      document.body.classList.add('side-open');
    };
    if (menu)
      menu.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const side = $('#side');
        if (side && side.classList.contains('is-open')) closeSide();
        else openSide();
      });
    if (backdrop) backdrop.addEventListener('click', closeSide);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSide(); });
    document.addEventListener('click', (e) => {
      if (window.innerWidth > 860) return;
      if (e.target.closest && e.target.closest('[data-nav],[data-route]')) closeSide();
    });
  }

  function init() {
    renderAll();
    bind();
    M.onChange(() => {
      renderAll();
      if (view === 'whatsapp') renderWa();
      if (view === 'settings') renderSettings();
    });
    window.addEventListener('mawid:booking-created', () => {
      renderAll();
    });
  }

  let inited = false;
  window.addEventListener('mawid:route', (e) => {
    if (e.detail.route !== 'dash') return;
    if (!inited) { init(); inited = true; }
    else renderAll();
  });
  document.addEventListener('DOMContentLoaded', () => {
    if (location.hash.startsWith('#/dashboard') && !inited) { init(); inited = true; }
  });
})();
