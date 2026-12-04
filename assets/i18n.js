/* ============================================================
   MAWID — i18n core + money + dates
   Adding a language = drop i18n-xx.js next to the others and add
   one <script src="i18n-xx.js" data-lang="xx">(closing tag) tag.
   The file registers its own dictionary and language meta.
   ============================================================ */
(function () {
  const dict = (window.MAWID_DICT = window.MAWID_DICT || {});
  const meta = (window.MAWID_LANG_META = window.MAWID_LANG_META || {});

  const LS_LANG = 'mawid.lang';
  const LS_CURRENCY = 'mawid.currency';
  const LS_COUNTRY = 'mawid.country';

  /* ---------- currencies: prices are stored in ONE base currency ---------- */
  const BASE = 'KWD';
  const CURRENCIES = {
    KWD: { code: 'KWD', symbol: 'د.ك', decimals: 3, rate: 1 },
    SAR: { code: 'SAR', symbol: 'ر.س', decimals: 2, rate: 12.2 },
    AED: { code: 'AED', symbol: 'د.إ', decimals: 2, rate: 11.95 },
    QAR: { code: 'QAR', symbol: 'ر.ق', decimals: 2, rate: 12.1 },
    OMR: { code: 'OMR', symbol: 'ر.ع', decimals: 3, rate: 1.28 },
    BHD: { code: 'BHD', symbol: 'د.ب', decimals: 3, rate: 1.23 },
    USD: { code: 'USD', symbol: '$', decimals: 2, rate: 3.26 }
  };
  const COUNTRY_CURRENCY = { KW: 'KWD', SA: 'SAR', AE: 'AED', QA: 'QAR', OM: 'OMR', BH: 'BHD' };

  /* ---------- state ---------- */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  const state = {
    lang: lsGet(LS_LANG) || 'ar',
    currency: lsGet(LS_CURRENCY) || 'KWD',
    country: lsGet(LS_COUNTRY) || 'KW'
  };
  if (!dict[state.lang]) state.lang = 'ar';
  if (!CURRENCIES[state.currency]) state.currency = 'KWD';

  const listeners = new Set();

  function localeOf(lang) {
    const map = { ar: 'ar-KW', en: 'en-US', hi: 'hi-IN', ur: 'ur-PK', fil: 'fil-PH' };
    return (map[lang] || 'en-US') + '-u-nu-latn';
  }

  function resolve(obj, path) {
    return path.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), obj);
  }

  /* t('key', {name:'...'}) with {placeholder} interpolation */
  function t(key, vars) {
    let v = resolve(dict[state.lang] || {}, key);
    if (v === undefined) v = resolve(dict.ar || {}, key);
    if (v === undefined) return key;
    if (vars && typeof v === 'string') {
      v = v.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
    }
    return v;
  }

  /* ---------- money ---------- */
  function convert(amountBase, currency) {
    const c = CURRENCIES[currency || state.currency];
    return amountBase * (c.rate / CURRENCIES[BASE].rate);
  }
  function formatMoney(amountBase, opts = {}) {
    const cur = CURRENCIES[opts.currency || state.currency];
    const value = opts.raw ? amountBase : convert(amountBase, cur.code);
    const nf = new Intl.NumberFormat(localeOf(state.lang), {
      minimumFractionDigits: cur.decimals,
      maximumFractionDigits: cur.decimals
    });
    const num = nf.format(value);
    if (cur.code === 'USD') return '$' + num;
    return num + '\u00A0' + cur.symbol;
  }
  function moneyDecimals() {
    return CURRENCIES[state.currency].decimals;
  }

  /* ---------- dates ---------- */
  function formatDate(d, style = 'long') {
    const opts =
      style === 'short'
        ? { day: 'numeric', month: 'short' }
        : style === 'weekday'
        ? { weekday: 'long' }
        : { weekday: 'long', day: 'numeric', month: 'long' };
    try {
      return new Intl.DateTimeFormat(localeOf(state.lang), opts).format(d);
    } catch (e) {
      return d.toDateString();
    }
  }
  function formatTime(hhmm) {
    if (!hhmm || typeof hhmm !== 'string' || hhmm.indexOf(':') < 0) return '';
    const [h, m] = hhmm.split(':').map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    try {
      return new Intl.DateTimeFormat(localeOf(state.lang), { hour: '2-digit', minute: '2-digit', hour12: true }).format(d);
    } catch (e) {
      return hhmm;
    }
  }

  /* ---------- language ---------- */
  function applyDocument() {
    const m = meta[state.lang] || { dir: 'rtl' };
    document.documentElement.lang = state.lang;
    document.documentElement.dir = m.dir || 'rtl';
    document.documentElement.dataset.lang = state.lang;
    document.documentElement.dataset.currency = state.currency;
  }

  function translateStatic(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const v = t(el.getAttribute('data-i18n'));
      if (typeof v === 'string') el.textContent = v;
    });
    root.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const v = t(el.getAttribute('data-i18n-html'));
      if (typeof v === 'string') el.innerHTML = v;
    });
    root.querySelectorAll('[data-i18n-ph]').forEach((el) => {
      const v = t(el.getAttribute('data-i18n-ph'));
      if (typeof v === 'string') el.setAttribute('placeholder', v);
    });
    root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const v = t(el.getAttribute('data-i18n-aria'));
      if (typeof v === 'string') el.setAttribute('aria-label', v);
    });
    root.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const v = t(el.getAttribute('data-i18n-title'));
      if (typeof v === 'string') el.setAttribute('title', v);
    });
  }

  function setLang(code, silent) {
    if (!dict[code]) return;
    state.lang = code;
    lsSet(LS_LANG, code);
    applyDocument();
    translateStatic();
    listeners.forEach((fn) => {
      try { fn(); } catch (e) { console.error(e); }
    });
    if (!silent) window.dispatchEvent(new CustomEvent('mawid:lang', { detail: { lang: code } }));
  }

  function setCurrency(code) {
    if (!CURRENCIES[code]) return;
    state.currency = code;
    lsSet(LS_CURRENCY, code);
    listeners.forEach((fn) => { try { fn(); } catch (e) {} });
    window.dispatchEvent(new CustomEvent('mawid:currency', { detail: { currency: code } }));
  }

  function setCountry(code) {
    state.country = code;
    lsSet(LS_COUNTRY, code);
    if (COUNTRY_CURRENCY[code]) setCurrency(COUNTRY_CURRENCY[code]);
  }

  function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

  function languages() {
    return Object.keys(meta).map((code) => ({ code, ...meta[code] }));
  }

  applyDocument();

  window.MAWID = {
    t,
    setLang,
    setCurrency,
    setCountry,
    onChange,
    languages,
    translateStatic,
    formatMoney,
    formatDate,
    formatTime,
    moneyDecimals,
    currencies: CURRENCIES,
    countryCurrency: COUNTRY_CURRENCY,
    get lang() { return state.lang; },
    get dir() { return (meta[state.lang] || {}).dir || 'rtl'; },
    get currency() { return state.currency; },
    get country() { return state.country; },
    state
  };
})();
