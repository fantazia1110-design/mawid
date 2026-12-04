/* ============================================================
   MAWID — customer side: manage one booking by its reference
   Look up a booking with the code the customer got, then cancel
   it or move it to another day/time. Writes through the same
   local store the booking page and the dashboard read.
   ============================================================ */
(function () {
  const M = window.MAWID;
  const D = window.MAWID_DATA;
  const UI = window.UI;
  const $ = UI.$, icon = UI.icon;

  let found = null;
  let note = '';
  let mode = 'view';      /* view | resched */
  let day = '';
  let armed = false;

  function svcLabel(id) {
    const s = D.SERVICES.find((x) => x.id === id);
    return s ? (s.custom || M.t(s.nameKey || '')) : '—';
  }
  function staffLabel(id) {
    const s = D.STAFF.find((x) => x.id === id);
    return s ? s.name : '—';
  }
  function statusText(b) {
    return M.t('dash.status.' + (b.status || 'pending'));
  }
  function statusClass(b) {
    return { confirmed: 'chip--ok', pending: 'chip--warn', done: 'chip--info', cancelled: 'chip--danger' }[b.status] || 'chip';
  }

  function rows(b) {
    const out = [
      [M.t('manage.customer'), b.customer || '—'],
      [M.t('book.sum.service'), svcLabel(b.service)],
      [M.t('book.sum.staff'), staffLabel(b.staff)],
      [M.t('book.sum.date'), M.formatDate(new Date(b.day + 'T12:00:00'))],
      [M.t('book.sum.time'), M.formatTime(b.time)]
    ];
    if (b.deposit) out.push([M.t('book.sum.deposit'), M.formatMoney(b.deposit)]);
    return out.map((r) => '<div class="detail__row"><span class="k">' + UI.esc(r[0]) + '</span><span class="num">' + UI.esc(r[1]) + '</span></div>').join('');
  }

  function slotsHtml(b) {
    const slots = D.slotsFor(b.staff, day, b.service).filter((s) => s.free || (b.day === day && s.time === b.time));
    if (!slots.length) {
      const hrs = D.catalog.hoursFor(day);
      return '<p class="small muted" style="margin:10px 0">' + M.t(hrs.closed ? 'manage.closed' : 'manage.no_slots') + '</p>';
    }
    return '<div class="slots">' + slots.map((s) =>
      '<button class="slot' + (b.day === day && b.time === s.time ? ' is-on' : '') + '" type="button" data-mg-slot="' + s.time + '">' + M.formatTime(s.time) + '</button>'
    ).join('') + '</div>';
  }

  function render() {
    const out = $('#mgOut');
    if (!out) return;
    if (!found) {
      out.innerHTML = note ? '<p class="small" style="color:var(--danger)">' + UI.esc(note) + '</p>' : '';
      return;
    }
    const b = found;
    const live = b.status !== 'cancelled';
    out.innerHTML =
      '<div class="card card--pad">' +
      '<div class="row between" style="margin-bottom:14px">' +
      '<div><div class="tiny muted">' + M.t('book.success.code') + '</div><b class="num" style="font-size:1.1rem">' + UI.esc(b.id) + '</b></div>' +
      '<span class="chip ' + statusClass(b) + '">' + UI.esc(statusText(b)) + '</span>' +
      '</div>' +
      rows(b) +
      (note ? '<p class="small" style="margin-top:14px;color:var(--ok)">' + UI.esc(note) + '</p>' : '') +
      (live
        ? '<div class="detail__actions" style="margin-top:16px">' +
          '<button class="btn btn--ghost btn--sm" data-mg="resched">' + M.t('manage.resched') + '</button>' +
          '<button class="btn btn--quiet btn--sm" data-mg="cancel" style="color:var(--danger)">' + (armed ? M.t('manage.cancel_yes') : M.t('manage.cancel')) + '</button>' +
          '</div>'
        : '') +
      (mode === 'resched' && live
        ? '<hr class="divider"><div class="field"><label class="label">' + M.t('manage.day') + '</label>' +
          '<input class="input num" type="date" id="mgDay" value="' + UI.esc(day) + '" style="max-width:200px"></div>' +
          '<div style="margin-top:12px">' + slotsHtml(b) + '</div></div>'
        : '') +
      '</div>';

    out.querySelectorAll('[data-mg]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const act = btn.dataset.mg;
        if (act === 'resched') {
          mode = mode === 'resched' ? 'view' : 'resched';
          day = day || b.day;
          note = '';
          render();
        } else if (act === 'cancel') {
          if (!armed) { armed = true; render(); return; }
          D.update(b.id, { status: 'cancelled' });
          found = D.all().find((x) => x.id === b.id);
          armed = false; mode = 'view';
          note = M.t('manage.done_cancel');
          render();
          try { window.dispatchEvent(new CustomEvent('mawid:booking-changed')); } catch (e) {}
        }
      })
    );
    const dayInput = $('#mgDay');
    if (dayInput)
      dayInput.addEventListener('change', () => { day = dayInput.value; render(); });
    out.querySelectorAll('[data-mg-slot]').forEach((btn) =>
      btn.addEventListener('click', () => {
        D.update(b.id, { day: day, time: btn.dataset.mgSlot });
        found = D.all().find((x) => x.id === b.id);
        mode = 'view';
        note = M.t('manage.done_resched');
        render();
        try { window.dispatchEvent(new CustomEvent('mawid:booking-changed')); } catch (e) {}
      })
    );
  }

  function lookup() {
    const input = $('#mgRef');
    const v = String((input && input.value) || '').trim().toUpperCase();
    armed = false; mode = 'view'; note = '';
    found = v ? D.all().find((b) => String(b.id).toUpperCase() === v) || null : null;
    if (!found) note = M.t('manage.notfound');
    day = found ? found.day : '';
    render();
  }

  function bind() {
    const btn = $('#mgFind');
    const input = $('#mgRef');
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = '1';
      btn.addEventListener('click', lookup);
    }
    if (input && !input.dataset.bound) {
      input.dataset.bound = '1';
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') lookup(); });
    }
  }

  window.addEventListener('mawid:route', (e) => {
    if (e.detail.route !== 'manage') return;
    bind();
    render();
  });
  document.addEventListener('DOMContentLoaded', () => {
    if (location.hash.startsWith('#/manage')) { bind(); render(); }
  });
})();
