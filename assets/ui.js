/* ============================================================
   MAWID — shared UI: routing, pickers, reveal, motion, overlays
   ============================================================ */
(function () {
  const M = window.MAWID;
  const D = window.MAWID_DATA;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const icon = (n, cls = '') => '<svg class="' + cls + '"><use href="#i-' + n + '"/></svg>';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- routing ---------- */
  const views = { landing: $('#view-landing'), book: $('#view-book'), service: $('#view-service'), dash: $('#view-dash'), manage: $('#view-manage') };

  /* The hosted wrapper can serve this page inside a frame whose URL carries a
     short-lived token, so we never rely on the browser to navigate: the route
     is kept in memory and mirrored to the URL only when that is safe. */
  let routeHash = location.hash || '#/';

  function setRoute(href) {
    routeHash = href || '#/';
    /* Deliberately no history/hash writes: the hosted wrapper owns the URL and
       re-renders when it changes. Routing stays in memory. */
    applyRoute();
    if (!routeHash.startsWith('#/') && routeHash.length > 1) {
      const t = document.getElementById(routeHash.slice(1));
      if (t) setTimeout(() => t.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  }

  function currentRoute() {
    const h = routeHash || '#/';
    if (h.startsWith('#/service')) return 'service';
    if (h.startsWith('#/book')) return 'book';
    if (h.startsWith('#/dashboard')) return 'dash';
    if (h.startsWith('#/manage')) return 'manage';
    return 'landing';
  }

  function applyRoute() {
    const r = currentRoute();
    Object.keys(views).forEach((k) => {
      if (views[k]) views[k].hidden = k !== r;
    });
    /* data-route belongs to real navigation links only: putting it on <body>
       made every click look like a route link (closest matched the body) */
    document.body.dataset.currentRoute = r;
    window.scrollTo({ top: 0, behavior: 'instant' in document.body.style ? 'instant' : 'auto' });
    window.dispatchEvent(new CustomEvent('mawid:route', { detail: { route: r, href: routeHash } }));
  }

  window.addEventListener('hashchange', () => setRoute(location.hash));

  /* Inside a hosted wrapper the page can live in an iframe that inherits the
     wrapper's base URL, where a plain #hash link would navigate the frame
     away. Handle every in-page hash link ourselves. */
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const r = t.closest('[data-route]:not(body)');
    if (r) {
      e.preventDefault();
      e.stopPropagation();
      setRoute(r.getAttribute('data-route') || '#/');
      return;
    }
    const sc = t.closest('[data-scroll]');
    if (sc) {
      e.preventDefault();
      e.stopPropagation();
      const id = sc.getAttribute('data-scroll');
      const el = id && document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const a = t.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    const href = a.getAttribute('href') || '#';
    if (href !== '#') setRoute(href);
  }, true);

  /* ---------- language + currency pickers ---------- */
  function buildPickers() {
    $$('.picker[data-picker="lang"]').forEach((p) => {
      const menu = $('[data-picker-menu]', p);
      const label = $('[data-picker-label]', p);
      menu.innerHTML = M.languages()
        .map(
          (l) =>
            '<button class="picker__item' + (l.code === M.lang ? ' is-on' : '') + '" type="button" data-code="' + l.code + '">' +
            '<span>' + esc(l.name) + '<span class="native" style="margin-inline-start:8px">' + esc(l.code.toUpperCase()) + '</span></span>' +
            '<svg class="tick"><use href="#i-check"/></svg></button>'
        )
        .join('');
      const cur = M.languages().find((l) => l.code === M.lang);
      if (label && cur) label.textContent = cur.name;
      menu.addEventListener('click', (e) => {
        const b = e.target.closest('[data-code]');
        if (!b) return;
        M.setLang(b.dataset.code);
        closeAllPickers();
      });
    });

    $$('.picker[data-picker="currency"]').forEach((p) => {
      const menu = $('[data-picker-menu]', p);
      const label = $('[data-picker-label]', p);
      menu.innerHTML = Object.keys(M.currencies)
        .map(
          (c) =>
            '<button class="picker__item' + (c === M.currency ? ' is-on' : '') + '" type="button" data-cur="' + c + '">' +
            '<span>' + c + '<span class="native" style="margin-inline-start:8px">' + M.currencies[c].symbol + '</span></span>' +
            '<svg class="tick"><use href="#i-check"/></svg></button>'
        )
        .join('');
      if (label) label.textContent = M.currency;
      menu.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cur]');
        if (!b) return;
        M.setCurrency(b.dataset.cur);
        closeAllPickers();
      });
    });

    $$('.picker__btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const p = btn.closest('.picker');
        const open = p.classList.contains('is-open');
        closeAllPickers();
        p.classList.toggle('is-open', !open);
      });
    });
    document.addEventListener('click', closeAllPickers);
  }

  function closeAllPickers() {
    $$('.picker.is-open').forEach((p) => p.classList.remove('is-open'));
  }

  function refreshPickerLabels() {
    $$('.picker[data-picker="lang"]').forEach((p) => {
      const l = M.languages().find((x) => x.code === M.lang);
      const el = $('[data-picker-label]', p);
      if (el && l) el.textContent = l.name;
      $$('[data-code]', p).forEach((b) => b.classList.toggle('is-on', b.dataset.code === M.lang));
    });
    $$('.picker[data-picker="currency"]').forEach((p) => {
      const el = $('[data-picker-label]', p);
      if (el) el.textContent = M.currency;
      $$('[data-cur]', p).forEach((b) => b.classList.toggle('is-on', b.dataset.cur === M.currency));
    });
  }

  /* ---------- reveal ---------- */
  let io = null;
  function initReveal(root = document) {
    if (!('IntersectionObserver' in window)) {
      $$('[data-reveal]', root).forEach((el) => el.classList.add('is-in'));
      return;
    }
    if (!io) {
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) {
              const el = en.target;
              const sibs = el.parentElement ? Array.from(el.parentElement.children).filter((c) => c.hasAttribute && c.hasAttribute('data-reveal')) : [];
              const i = Math.max(0, sibs.indexOf(el));
              el.style.transitionDelay = Math.min(i * 70, 350) + 'ms';
              el.classList.add('is-in');
              io.unobserve(el);
            }
          });
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
      );
    }
    $$('[data-reveal]', root).forEach((el) => {
      if (!el.classList.contains('is-in')) io.observe(el);
    });
  }

  /* ---------- spotlight + tilt ---------- */
  function initMotion() {
    document.addEventListener('pointermove', (e) => {
      const spot = e.target.closest && e.target.closest('.spot');
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty('--mx', e.clientX - r.left + 'px');
        spot.style.setProperty('--my', e.clientY - r.top + 'px');
      }
      const tilt = e.target.closest && e.target.closest('.tilt');
      if (tilt && window.matchMedia('(hover:hover)').matches) {
        const r = tilt.getBoundingClientRect();
        const dx = (e.clientX - r.left) / r.width - 0.5;
        const dy = (e.clientY - r.top) / r.height - 0.5;
        tilt.style.transform = 'perspective(900px) rotateX(' + (-dy * 3.4) + 'deg) rotateY(' + (dx * 3.4) + 'deg) translateY(-4px)';
      }
    });
    document.addEventListener('pointerout', (e) => {
      const tilt = e.target.closest && e.target.closest('.tilt');
      if (tilt) tilt.style.transform = '';
    });
  }

  /* ---------- nav ---------- */
  function initNav() {
    const nav = $('#nav');
    if (!nav) return;
    const onScroll = () => nav.classList.toggle('is-stuck', window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- toasts ---------- */
  function toast(msg, kind = 'ok') {
    const box = $('#toasts');
    if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast' + (kind === 'gold' ? ' toast--gold' : '');
    t.innerHTML = '<span class="toast__icon">' + icon(kind === 'gold' ? 'sparkle' : 'check') + '</span><span>' + esc(msg) + '</span>';
    box.appendChild(t);
    setTimeout(() => {
      t.classList.add('is-out');
      setTimeout(() => t.remove(), 320);
    }, 3200);
  }

  /* ---------- overlays ---------- */
  const scrim = $('#scrim');
  const drawer = $('#drawer');
  const modal = $('#modal');

  function closeOverlays() {
    if (scrim) scrim.classList.remove('is-open');
    if (drawer) { drawer.classList.remove('is-open'); drawer.innerHTML = ''; }
    if (modal) { modal.classList.remove('is-open'); modal.innerHTML = ''; }
    document.body.style.overflow = '';
  }

  function openDrawer(html) {
    if (!drawer) return;
    drawer.innerHTML = html;
    drawer.classList.add('is-open');
    scrim.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function openModal(html) {
    if (!modal) return;
    modal.innerHTML = html;
    modal.classList.add('is-open');
    scrim.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  if (scrim) scrim.addEventListener('click', closeOverlays);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeOverlays();
  });

  /* ---------- price refresh helper ---------- */
  function refreshPrices() {
    $$('[data-price-month]').forEach((el) => (el.textContent = M.formatMoney(8)));
    $$('[data-price-main]').forEach((el) => (el.textContent = M.formatMoney(8, { raw: false }).replace(/\s*[^\d.,\s-]+$/, '').trim()));
    $$('[data-currency-symbol]').forEach((el) => (el.textContent = M.currencies[M.currency].symbol));
    $$('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
    const hp = $('[data-hero-price]');
    if (hp) hp.textContent = M.formatMoney(6.5);
    const hd = $('[data-hero-deposit]');
    if (hd) {
      const d = D.SALON.deposit;
      const on = !!d.enabled && (d.scope === 'global' || Object.keys(d.services || {}).length > 0);
      hd.textContent = on ? (d.mode === 'percent' ? d.percent + '%' : M.formatMoney(d.fixed)) : M.t('book.pay.nodeposit_t');
    }
    /* the deposit figure is owned by book.js: it depends on the chosen service */
  }

  /* ---------- boot ---------- */
  function boot() {
    M.translateStatic();
    buildPickers();
    initReveal();
    initMotion();
    initNav();
    refreshPrices();
    applyRoute();
    M.onChange(() => {
      refreshPickerLabels();
      refreshPrices();
      initReveal();
    });
    window.dispatchEvent(new CustomEvent('mawid:ready'));
  }

  /* A phone number or booking reference is a Latin run printed inside an RTL
     paragraph: without isolation the leading "+" resolves to the paragraph
     direction and jumps to the visual end. Everything that prints one goes
     through bidi() (HTML) or ltrText() (plain text). */
  function bidi(text) {
    return '<bdi dir="ltr" style="unicode-bidi:isolate">' + esc(text == null ? '' : text) + '</bdi>';
  }
  function ltrText(text) {
    return '\u2066' + (text == null ? '' : String(text)) + '\u2069';
  }

  window.UI = { $, $$, icon, esc, bidi, ltrText, toast, openDrawer, openModal, closeOverlays, initReveal, refreshPrices, applyRoute };
  window.MAWID_ROUTER = { setRoute, current: () => routeHash };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
