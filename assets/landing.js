/* ============================================================
   MAWID — landing page rendering
   ============================================================ */
(function () {
  const M = window.MAWID;
  const UI = window.UI;
  const $ = UI.$, $$ = UI.$$, icon = UI.icon;

  const FEATURES = [
    { i: 'whatsapp', k: 'f1', wide: true },
    { i: 'wallet', k: 'f2', wide: true },
    { i: 'calendar', k: 'f3' },
    { i: 'grid', k: 'f4' },
    { i: 'bell', k: 'f5' },
    { i: 'chart', k: 'f6' }
  ];

  const PRICE_FEATURES = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'];
  const FAQ_KEYS = ['1', '2', '3', '4', '5', '6'];
  const HERO_SLOTS = ['10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];

  let cycle = 'monthly';

  function renderBento() {
    const box = $('#bentoGrid');
    if (!box) return;
    box.innerHTML = FEATURES.map(
      (f) =>
        '<article class="bento__item spot' + (f.wide ? ' bento__item--wide' : '') + '" data-reveal>' +
        '<div class="bento__glow"></div>' +
        '<span class="bento__ico">' + icon(f.i) + '</span>' +
        '<h3 class="bento__t">' + M.t('landing.features.' + f.k + 't') + '</h3>' +
        '<p class="bento__d">' + M.t('landing.features.' + f.k + 'd') + '</p>' +
        '</article>'
    ).join('');
  }

  function renderSteps() {
    const box = $('#stepsGrid');
    if (!box) return;
    box.innerHTML = ['1', '2', '3']
      .map(
        (n) =>
          '<div class="step" data-reveal>' +
          '<div class="step__num num">0' + n + '</div>' +
          '<h3 class="step__t">' + M.t('landing.how.s' + n + 't') + '</h3>' +
          '<p class="step__d">' + M.t('landing.how.s' + n + 'd') + '</p>' +
          '</div>'
      )
      .join('');
  }

  function renderMarquee() {
    const box = $('#marqueeTrack');
    if (!box) return;
    const items = M.t('landing.marquee') || [];
    const one = items
      .map((x) => '<span class="marquee__item"><span class="star">✦</span><b>' + UI.esc(x) + '</b></span>')
      .join('');
    box.innerHTML = one + one;
  }

  function renderFaq() {
    const box = $('#faqList');
    if (!box) return;
    box.innerHTML = FAQ_KEYS.map(
      (n, i) =>
        '<details class="faq__item" data-reveal' + (i === 0 ? ' open' : '') + '>' +
        '<summary class="faq__q"><span>' + M.t('landing.faq.q' + n) + '</span>' +
        '<span class="plus">' + icon('plus') + '</span></summary>' +
        '<div class="faq__a">' + M.t('landing.faq.a' + n) + '</div>' +
        '</details>'
    ).join('');
    $$('.faq__item', box).forEach((d) => {
      d.addEventListener('toggle', () => {
        if (d.open) $$('.faq__item', box).forEach((o) => { if (o !== d) o.open = false; });
      });
    });
  }

  function renderPriceList() {
    const box = $('#priceList');
    if (!box) return;
    box.innerHTML = PRICE_FEATURES.map(
      (k) => '<li>' + icon('check') + '<span>' + M.t('landing.pricing.' + k) + '</span></li>'
    ).join('');
  }

  function moneyNum(amountBase) {
    const txt = M.formatMoney(amountBase);
    return txt.replace(/[^\d.,]/g, '');
  }

  function renderPrice() {
    const main = $('[data-price-main]');
    const sym = $('[data-currency-symbol]');
    const per = $('[data-i18n="landing.pricing.per"]');
    const hint = $('#cycleHint');
    const monthly = $('[data-price-month]');
    const amount = cycle === 'yearly' ? 80 : 8;
    if (main) main.textContent = moneyNum(amount);
    if (sym) sym.textContent = M.currencies[M.currency].symbol;
    if (monthly) monthly.textContent = M.formatMoney(8);
    const perEl = document.querySelector('.price-amount .unit[data-i18n]');
    if (perEl) perEl.textContent = M.t(cycle === 'yearly' ? 'landing.pricing.perYear' : 'landing.pricing.per');
    if (hint) hint.textContent = cycle === 'yearly' ? M.t('landing.pricing.save') : M.t('landing.pricing.vat');
    if (per) per.textContent = M.t(cycle === 'yearly' ? 'landing.pricing.perYear' : 'landing.pricing.per');
  }

  function renderHeroSlots() {
    const box = $('#heroSlots');
    if (!box) return;
    box.innerHTML = HERO_SLOTS.map(
      (t, i) => '<div class="mini-slot' + (i === 3 ? ' is-off' : '') + '" data-i="' + i + '">' + t + '</div>'
    ).join('');
    let cur = 1;
    const paint = () => {
      $$('.mini-slot', box).forEach((s) => s.classList.remove('is-on'));
      const el = $('.mini-slot[data-i="' + cur + '"]', box);
      if (el && !el.classList.contains('is-off')) el.classList.add('is-on');
    };
    paint();
    setInterval(() => {
      do {
        cur = (cur + 1) % HERO_SLOTS.length;
      } while ($('.mini-slot[data-i="' + cur + '"]', box).classList.contains('is-off'));
      paint();
    }, 2100);
  }

  function renderAll() {
    renderBento();
    renderSteps();
    renderMarquee();
    renderFaq();
    renderPriceList();
    renderPrice();
    UI.initReveal();
  }

  function bindCycle() {
    const box = $('#cycleToggle');
    if (!box) return;
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cycle]');
      if (!b) return;
      cycle = b.dataset.cycle;
      $$('[data-cycle]', box).forEach((x) => x.classList.toggle('is-on', x === b));
      renderPrice();
    });
  }

  function init() {
    renderHeroSlots();
    renderAll();
    bindCycle();
    M.onChange(renderAll);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
