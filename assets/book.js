/* ============================================================
   MAWID — customer booking flow
   ============================================================ */
(function () {
  const M = window.MAWID;
  const D = window.MAWID_DATA;
  const UI = window.UI;
  const $ = UI.$, $$ = UI.$$, icon = UI.icon;

  const state = {
    step: 1,
    service: null,
    staff: null,
    day: null,
    time: null,
    deposit: 0,
    ref: null
  };

  const svcById = (id) => D.SERVICES.find((s) => s.id === id);
  const staffById = (id) => D.STAFF.find((s) => s.id === id);
  const staffName = (id) => (staffById(id) || {}).name || '';

  function stepIndex() {
    return Math.min(state.step, 4);
  }

  /* ---------- stepper ---------- */
  function renderStepper() {
    const box = $('#stepper');
    if (!box) return;
    const labels = ['book.steps.service', 'book.steps.staff', 'book.steps.time', 'book.steps.confirm'];
    box.innerHTML = labels
      .map((k, i) => {
        const n = i + 1;
        const cls = state.step > n ? 'is-done' : state.step === n ? 'is-on' : '';
        return (
          '<div class="stepper__step ' + cls + '">' +
          '<span class="n">' + (state.step > n ? '✓' : n) + '</span>' +
          '<span class="lbl">' + M.t(k) + '</span></div>'
        );
      })
      .join('');
  }

  function showStep(n) {
    state.step = n;
    $$('.step-pane').forEach((p) => p.classList.toggle('is-on', Number(p.dataset.step) === n));
    renderStepper();
    const layout = $('.book__layout');
    if (layout && window.innerWidth < 1080) window.scrollTo({ top: 0, behavior: 'smooth' });
    if (n === 5) $('.summary') && ($('.summary').style.display = 'none');
    else $('.summary') && ($('.summary').style.display = '');
    renderSummary();
  }

  /* ---------- services ---------- */
  function renderServices() {
    const box = $('#svcGrid');
    if (!box) return;
    const bookable = D.SERVICES.filter((x) => !x.off);
    if (state.service && !bookable.some((x) => x.id === state.service)) state.service = null;
    if (!bookable.length) {
      box.innerHTML = '<p class="small muted" style="padding:18px 4px">' + M.t('book.svc.empty') + '</p>';
      return;
    }
    box.innerHTML = bookable.map(
      (s) =>
        '<button class="svc' + (state.service === s.id ? ' is-on' : '') + '" type="button" data-svc="' + s.id + '">' +
        '<span class="svc__ico">' + icon(s.icon) + '</span>' +
        '<span class="svc__body">' +
        '<span class="svc__name">' + D.svcLabel(s) + '</span>' +
        '<span class="svc__meta">' + s.min + ' ' + M.t('common.minutes') + '</span></span>' +
        '<span class="svc__price num">' + M.formatMoney(s.price) + '</span>' +
        '<span class="svc__check">' + icon('check') + '</span></button>'
    ).join('');
    box.querySelectorAll('[data-svc]').forEach((b) => {
      b.addEventListener('click', () => {
        state.service = b.dataset.svc;
        if (state.staff && !(staffById(state.staff).services || []).includes(state.service)) {
          state.staff = null;
          state.time = null;
        }
        renderServices();
        renderStaff();
        syncButtons();
        renderSummary();
      });
    });
  }

  /* ---------- staff ---------- */
  function renderStaff() {
    const box = $('#staffGrid');
    if (!box) return;
    const list = D.STAFF.filter((s) => !state.service || s.services.includes(state.service));
    if (!list.length) {
      box.innerHTML = '<p class="small muted" style="padding:18px 4px">' + M.t('book.staff.empty') + '</p>';
      return;
    }
    box.innerHTML = list
      .map(
        (s) =>
          '<button class="staff' + (state.staff === s.id ? ' is-on' : '') + '" type="button" data-staff="' + s.id + '">' +
          '<span class="avatar avatar--md" style="background:linear-gradient(135deg,hsl(' + s.hue + ' 60% 72%),hsl(' + s.hue + ' 45% 48%))">' +
          UI.esc(s.name.slice(0, 1)) + '</span>' +
          '<span class="staff__body">' +
          '<span class="staff__name">' + UI.esc(s.name) + '</span>' +
          '<span class="staff__role">' + M.t(s.roleKey) + '</span>' +
          '<span class="staff__free"><span class="dot"></span>' + M.t(s.free ? 'book.staff.free' : 'book.staff.busy') + '</span>' +
          '</span></button>'
      )
      .join('');
    box.querySelectorAll('[data-staff]').forEach((b) => {
      b.addEventListener('click', () => {
        state.staff = b.dataset.staff;
        state.time = null;
        renderStaff();
        renderDates();
        renderSlots();
        syncButtons();
        renderSummary();
      });
    });
  }

  /* ---------- dates ---------- */
  function renderDates() {
    const box = $('#dateStrip');
    if (!box) return;
    const days = [];
    const base = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(d.getDate() + i);
      days.push(d);
    }
    if (!state.day) state.day = D.isoDay(days[0]);
    box.innerHTML = days
      .map((d) => {
        const iso = D.isoDay(d);
        const on = state.day === iso;
        return (
          '<button class="day' + (on ? ' is-on' : '') + '" type="button" data-day="' + iso + '">' +
          '<span class="day__dow">' + (iso === D.todayISO() ? M.t('common.today') : M.formatDate(d, 'weekday')) + '</span>' +
          '<span class="day__d num">' + d.getDate() + '</span>' +
          '<span class="day__m">' + M.formatDate(d, 'short').replace(String(d.getDate()), '').trim() + '</span>' +
          '</button>'
        );
      })
      .join('');
    box.querySelectorAll('[data-day]').forEach((b) => {
      b.addEventListener('click', () => {
        state.day = b.dataset.day;
        state.time = null;
        renderDates();
        renderSlots();
        syncButtons();
        renderSummary();
      });
    });
  }

  /* ---------- slots ---------- */
  function renderSlots() {
    const box = $('#slotArea');
    if (!box) return;
    if (!state.staff) {
      box.innerHTML = '';
      return;
    }
    const slots = D.slotsFor(state.staff, state.day, state.service);
    if (!slots.some((x) => x.free)) {
      const closed = D.catalog.hoursFor(state.day).closed;
      box.innerHTML = '<p class="small muted" style="padding:18px 4px">' + M.t(closed ? 'book.time.closed' : 'book.time.empty') + '</p>';
      return;
    }
    const groups = { morning: [], afternoon: [], evening: [] };
    slots.forEach((s) => {
      const h = Number(s.time.split(':')[0]);
      const g = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening';
      groups[g].push(s);
    });
    box.innerHTML = Object.keys(groups)
      .filter((g) => groups[g].length)
      .map(
        (g) =>
          '<div class="period">' + M.t('book.time.' + g) + '</div><div class="slots">' +
          groups[g]
            .map(
              (s) =>
                '<button class="slot' + (state.time === s.time ? ' is-on' : '') + '" type="button" data-slot="' + s.time + '"' +
                (s.free ? '' : ' disabled') + '>' + M.formatTime(s.time) + '</button>'
            )
            .join('') +
          '</div>'
      )
      .join('');
    box.querySelectorAll('[data-slot]').forEach((b) => {
      b.addEventListener('click', () => {
        state.time = b.dataset.slot;
        renderSlots();
        syncButtons();
        renderSummary();
      });
    });
  }

  /* ---------- summary ---------- */
  function renderSummary() {
    const rows = $('#sumRows');
    if (!rows) return;
    const svc = svcById(state.service);
    const dep = D.depositFor(svc);
    const total = svc ? svc.price : 0;
    const items = [
      { k: 'book.sum.service', v: svc ? D.svcLabel(svc) : '—' },
      { k: 'book.sum.staff', v: state.staff ? staffName(state.staff) : '—' },
      { k: 'book.sum.date', v: state.day ? M.formatDate(new Date(state.day + 'T12:00:00'), 'short') : '—' },
      { k: 'book.sum.time', v: state.time ? M.formatTime(state.time) : '—' },
      { k: 'book.sum.duration', v: svc ? svc.min + ' ' + M.t('common.minutes') : '—' }
    ];
    rows.innerHTML = items
      .map(
        (i) =>
          '<div class="srow"><span class="srow__k">' + M.t(i.k) + '</span><span class="srow__v num">' + UI.esc(i.v) + '</span></div>'
      )
      .join('') +
      '<div class="srow"><span class="srow__k">' + M.t('book.sum.deposit') + '</span><span class="srow__v num" style="color:' + (dep ? 'var(--gold-1)' : 'var(--text-2)') + '">' + (dep ? M.formatMoney(dep) : M.t('book.pay.nodeposit_t')) + '</span></div>';
    const t = $('#sumTotal'), due = $('#sumDue');
    if (t) t.textContent = M.formatMoney(total);
    if (due) due.textContent = M.formatMoney(Math.max(total - dep, 0));
    const depEl = $('[data-deposit-amount]');
    if (depEl) depEl.textContent = M.formatMoney(dep);
    const ttl = $('#depTitle'), note = $('#depNote'), pw = $('#depPolicyWrap'), pol = $('#depPolicy'), pay = $('#btnPay');
    if (ttl) ttl.textContent = dep ? M.t('book.pay.deposit_t') : M.t('book.pay.nodeposit_t');
    if (note) note.textContent = dep ? M.t('book.pay.deposit_d') : M.t('book.pay.nodeposit_d');
    if (pw) pw.style.display = dep ? '' : 'none';
    if (pol) pol.textContent = M.t('book.pay.policy', { h: D.SALON.deposit.windowHours });
    if (pay) pay.textContent = M.t('book.pay.btn');
    syncButtons();
  }

  function syncButtons() {
    const b1 = $('[data-goto="2"]');
    const b2 = $('[data-goto="3"]');
    const b3 = $('[data-goto="4"]');
    if (b1) b1.disabled = !state.service;
    if (b2) b2.disabled = !state.staff;
    if (b3) b3.disabled = !state.time;
  }

  /* ---------- confirm ---------- */
  function waLink(phoneDigits, text) {
    return 'https://wa.me/' + phoneDigits.replace(/\D/g, '') + '?text=' + encodeURIComponent(text);
  }

  function confirmationText(b) {
    const svc = svcById(b.service) || { nameKey: '', min: 0, price: 0 };
    const date = M.formatDate(new Date((b.day || D.todayISO()) + 'T12:00:00'));
    return (
      M.t('book.success.title') + ' ✓\n' +
      M.t('salon.name') + ' — ' + M.t('salon.branch') + '\n' +
      M.t('book.sum.service') + ': ' + D.svcLabel(svc) + '\n' +
      M.t('book.sum.staff') + ': ' + staffName(b.staff) + '\n' +
      M.t('book.sum.date') + ': ' + date + '\n' +
      M.t('book.sum.time') + ': ' + M.formatTime(b.time) + '\n' +
      (b.deposit ? M.t('book.pay.deposit_t') + ': ' + M.formatMoney(b.deposit) : M.t('book.pay.nodeposit_t')) + '\n' +
      M.t('book.success.code') + ': ' + UI.ltrText(b.id)
    );
  }

  function makeIcs(b) {
    const svc = svcById(b.service) || { nameKey: '', min: 30, price: 0 };
    const start = new Date((b.day || D.todayISO()) + 'T' + (b.time || '10:00') + ':00');
    const end = new Date(start.getTime() + svc.min * 60000);
    const fmt = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    return [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MAWID//Booking//EN', 'BEGIN:VEVENT',
      'UID:' + b.id + '@mawid', 'DTSTAMP:' + fmt(new Date()), 'DTSTART:' + fmt(start), 'DTEND:' + fmt(end),
      'SUMMARY:' + D.svcLabel(svc) + ' — ' + M.t('salon.name'),
      'DESCRIPTION:' + M.t('book.success.code') + ' ' + UI.ltrText(b.id),
      'LOCATION:' + M.t('salon.branch'),
      'END:VEVENT', 'END:VCALENDAR'
    ].join('\r\n');
  }

  function confirmBooking() {
    const name = $('#fName').value.trim();
    const phone = $('#fPhone').value.trim();
    const dial = $('#fDial').value;
    const notes = $('#fNotes').value.trim();
    const dep = D.depositFor(svcById(state.service));
    let ok = true;
    const setErr = (key, show) => {
      const el = document.querySelector('[data-err="' + key + '"]');
      if (el) {
        el.style.display = show ? 'block' : 'none';
        el.textContent = M.t('book.validate.' + key);
      }
      if (show) ok = false;
    };
    setErr('name', !name);
    setErr('phone', phone.replace(/\D/g, '').length < 7);
    if (!ok) return;
    if (!state.service || !state.staff || !state.time || !svcById(state.service)) {
      UI.toast(M.t('book.err.missing'), 'gold');
      return;
    }

    const b = {
      id: D.ref(),
      day: state.day,
      time: state.time,
      service: state.service,
      staff: state.staff,
      customer: name,
      phone: dial + phone.replace(/\D/g, '').replace(/^0+/, ''),
      notes,
      deposit: dep,
      status: 'pending',
      channel: 'web',
      createdAt: Date.now()
    };
    D.add(b);
    state.ref = b;

    const refEl = $('#bookingRef');
    if (refEl) { refEl.innerHTML = UI.bidi(b.id); }
    const wa = $('#btnWaConfirm');
    if (wa) wa.href = waLink(D.SALON.phone, confirmationText(b));
    const ics = $('#btnIcs');
    if (ics) ics.onclick = () => {
      const blob = new Blob([makeIcs(b)], { type: 'text/calendar;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mawid-' + b.id + '.ics';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      UI.toast(M.t('book.success.addcal'), 'gold');
    };
    showStep(5);
    window.dispatchEvent(new CustomEvent('mawid:booking-created', { detail: b }));
  }

  function resetFlow() {
    state.service = null;
    state.staff = null;
    state.time = null;
    state.day = null;
    const f = $('#fName'); if (f) f.value = '';
    const p = $('#fPhone'); if (p) p.value = '';
    const n = $('#fNotes'); if (n) n.value = '';
    renderServices(); renderStaff(); renderDates(); renderSlots();
    syncButtons(); showStep(1);
  }

  /* ---------- wire ---------- */
  function bind() {
    $$('[data-goto]').forEach((b) =>
      b.addEventListener('click', () => showStep(Number(b.dataset.goto)))
    );
    const conf = $('#btnConfirm');
    if (conf) conf.addEventListener('click', confirmBooking);
    const again = $('#btnAgain');
    if (again) again.addEventListener('click', resetFlow);
    const pay = $('#btnPay');
    if (pay) pay.addEventListener('click', () => UI.toast(M.t('book.pay.placeholder'), 'gold'));
  }

  function init() {
    renderServices();
    renderStaff();
    renderDates();
    renderSlots();
    renderStepper();
    syncButtons();
    renderSummary();
    bind();
    const country = M.country;
    const dialMap = { KW: '+965', SA: '+966', BH: '+973', QA: '+974', OM: '+968', AE: '+971' };
    const d = $('#fDial');
    if (d && dialMap[country]) d.value = dialMap[country];
  }

  let inited = false;
  /* the one render path: every branch ends here, and here ends with
     syncButtons() - so the continue buttons can never go stale. */
  function refresh() {
    /* a service stopped in the dashboard must not stay selectable here */
    if (state.service) {
      const pick = D.SERVICES.filter((x) => !x.off).find((x) => (x.id || x.nameKey) === state.service);
      if (!pick) { state.service = null; }
    }
    renderServices();
    renderStaff();
    renderDates();
    renderSlots();
    renderStepper();
    renderSummary();
    syncButtons();
  }

  function boot() {
    if (!window.__mawidSvcBound) {
      window.__mawidSvcBound = true;
      window.addEventListener('mawid:services-changed', () => {
        try { refresh(); } catch (e) {}
      });
    }
    if (window.MAWID_PENDING_SVC) {
      state.service = window.MAWID_PENDING_SVC;
      window.MAWID_PENDING_SVC = null;
    }
    if (!inited) { init(); inited = true; }
    else { refresh(); }
    syncButtons();
  }

  window.addEventListener('mawid:route', (e) => {
    if (e.detail.route === 'book') boot();
  });
  window.addEventListener('mawid:ready', boot);
  document.addEventListener('DOMContentLoaded', boot);
})();
