/* ============================================================
   MAWID — service pages
   Each service on the home page is a real link to its own page
   (#/service?id=…), and that page hands the booking flow the
   service the visitor came for.
   ============================================================ */
(function () {
  var M = window.MAWID, D = window.MAWID_DATA, UI = window.UI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = UI.esc;

  function svcById(id) {
    var list = D.SERVICES || [];
    for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return list[i];
    return null;
  }

  function idFromHref(href) {
    var m = /id=([^&]+)/.exec(href || '');
    return m ? decodeURIComponent(m[1]) : '';
  }

  /* ---------- the strip of services on the home page ---------- */
  function renderHomeServices() {
    var box = $('#homeServices');
    if (!box) return;
    box.innerHTML = (D.SERVICES || []).filter(function (x) { return !x.off; }).map(function (s) {
      return '<a class="svc svc--link" data-route="#/service?id=' + encodeURIComponent(s.id) + '" href="#/service?id=' + encodeURIComponent(s.id) + '">' +
        '<span class="svc__ico">' + UI.icon(s.icon) + '</span>' +
        '<span class="svc__body">' +
        '<span class="svc__name">' + esc(M.t(s.nameKey)) + '</span>' +
        '<span class="svc__meta">' + s.min + ' ' + M.t('common.minutes') + '</span></span>' +
        '<span class="svc__price num">' + M.formatMoney(s.price) + '</span>' +
        '<span class="svc__check">' + UI.icon('arrow') + '</span></a>';
    }).join('');
  }

  /* ---------- one service page ---------- */
  var DESC = {
    cut: 'قص وتصفيف بالشكل اللي يناسبك، مع تشطيب بالمقص والماكينة وتصفيف نهائي بالمنتج المناسب لشعرك.',
    beard: 'حلاقة وتحديد لحية بالموس والماكينة، مع كمادات ساخنة ودهان مهدئ بعد الحلاقة.',
    skin: 'تنظيف بشرة عميق بخطوات مرتبة: بخار، تقشير، تنضيف المسام، وماسك مرطب في الآخر.',
    color: 'صبغة شعر بدرجة تختارها مع خبير الألوان، واختبار حساسية قبل البدء لو دي أول مرة.',
    massage: 'مساج رأس وأكتاف يرخي عضلات الرقبة والكتفين، مناسب بعد يوم طويل أو قبل مناسبة.',
    pedi: 'باديكير كامل: نقع، تقشير، عناية بالأظافر والجلد، وترطيب نهائي.'
  };

  function depositLine() {
    var d = D.SALON && D.SALON.deposit;
    if (!d || !d.enabled) return 'بدون عربون — الدفع كامل في الصالون.';
    if (d.mode === 'percent') return 'عربون ' + d.percent + '% من قيمة الخدمة، يتخصم يوم الموعد.';
    return 'عربون ' + M.formatMoney(d.fixed) + ' يتخصم من قيمة الخدمة يوم الموعد.';
  }

  function renderServicePage(href) {
    var box = $('#svcPage');
    if (!box) return;
    var s = svcById(idFromHref(href)) || (D.SERVICES || [])[0];
    if (!s) return;
    var staff = (D.STAFF || []).filter(function (p) {
      return !p.services || !p.services.length || p.services.indexOf(s.id) >= 0;
    });
    var others = (D.SERVICES || []).filter(function (x) { return x.id !== s.id && !x.off; }).slice(0, 3);
    box.innerHTML =
      '<a class="back-link" data-route="#/">' + UI.icon('chev') + '<span>رجوع للرئيسية</span></a>' +
      '<div class="svc-page__grid">' +
        '<div class="svc-page__main">' +
          '<div class="svc-page__head">' +
            '<span class="svc-page__ico">' + UI.icon(s.icon) + '</span>' +
            '<div><h1 class="svc-page__t">' + esc(M.t(s.nameKey)) + '</h1>' +
            '<div class="svc-page__meta">' + s.min + ' ' + M.t('common.minutes') + ' · ' + M.formatMoney(s.price) + '</div></div>' +
          '</div>' +
          '<p class="svc-page__d">' + esc(DESC[s.id] || '') + '</p>' +
          '<div class="svc-page__facts">' +
            '<div class="svc-fact"><span>المدة</span><b>' + s.min + ' ' + M.t('common.minutes') + '</b></div>' +
            '<div class="svc-fact"><span>السعر</span><b>' + M.formatMoney(s.price) + '</b></div>' +
            '<div class="svc-fact"><span>العربون</span><b>' + esc(depositLine()) + '</b></div>' +
            '<div class="svc-fact"><span>الإلغاء</span><b>إلغاء قبل الموعد بـ٢٤ ساعة، والعربون يترجع كامل.</b></div>' +
          '</div>' +
          (staff.length
            ? '<div class="svc-page__block"><div class="svc-page__label">مين يقدر يقدمها</div>' +
              '<div class="svc-page__staff">' + staff.map(function (p) {
                return '<span class="svc-page__chip">' + esc(p.name) + (p.roleKey ? ' · ' + esc(M.t(p.roleKey)) : '') + '</span>';
              }).join('') + '</div></div>'
            : '') +
          '<div class="svc-page__block"><div class="svc-page__label">أسئلة سريعة</div>' +
            '<div class="svc-faq"><b>أقدر أغير الموعد بعد الحجز؟</b><span>أيوه، من لينك الحجز اللي يوصلك على واتساب.</span></div>' +
            '<div class="svc-faq"><b>الدفع أونلاين؟</b><span>' + esc(depositLine()) + '</span></div>' +
            '<div class="svc-faq"><b>لازم أستنى تأكيد؟</b><span>الحجز بيتأكد على طول، والتأكيد يوصلك على واتساب.</span></div>' +
          '</div>' +
        '</div>' +
        '<aside class="svc-page__side">' +
          '<div class="svc-page__cta">' +
            '<button class="btn btn--primary btn--lg btn--block" type="button" id="svcPageBook">احجز الخدمة</button>' +
            '<div class="svc-page__hint">' + esc(M.t('book.svc.sub') || '') + '</div>' +
          '</div>' +
          (others.length
            ? '<div class="svc-page__block"><div class="svc-page__label">خدمات تانية</div>' +
              others.map(function (o) {
                return '<a class="svc-page__other" data-route="#/service?id=' + encodeURIComponent(o.id) + '">' +
                  '<span>' + esc(M.t(o.nameKey)) + '</span>' +
                  '<b class="num">' + M.formatMoney(o.price) + '</b></a>';
              }).join('') + '</div>'
            : '') +
        '</aside>' +
      '</div>';
    var b = $('#svcPageBook');
    if (b) b.addEventListener('click', function () {
      window.MAWID_PENDING_SVC = s.id;
      window.MAWID_ROUTER.setRoute('#/book');
    });
  }

  window.addEventListener('mawid:route', function (e) {
    var d = (e && e.detail) || {};
    if (d.route === 'service') renderServicePage(d.href || '');
    if (d.route === 'landing') renderHomeServices();
  });
  /* the rows inside the hero phone become real service buttons */
  function wireHeroRows() {
    var rows = document.querySelectorAll('.mini-svc[data-route]');
    Array.prototype.forEach.call(rows, function (row, i) {
      var s = (D.SERVICES || [])[i];
      if (!s) return;
      row.dataset.svc = s.id;
      row.setAttribute('role', 'button');
      row.setAttribute('tabindex', '0');
      row.style.cursor = 'pointer';
      row.title = M.t(s.nameKey);
    });
  }

  window.addEventListener('mawid:ready', function () { renderHomeServices(); wireHeroRows(); });
  if (window.MAWID_DATA_READY) window.MAWID_DATA_READY.then(function () { renderHomeServices(); wireHeroRows(); });

  /* a service row in the hero phone: remember which one, then let the
     data-route handler open the booking page */
  document.addEventListener('click', function (e) {
    var row = e.target && e.target.closest && e.target.closest('.mini-svc[data-svc]');
    if (!row) return;
    window.MAWID_PENDING_SVC = row.dataset.svc;
  }, true);

  window.MAWID_SERVICE_PAGE = { render: renderServicePage, renderHome: renderHomeServices };
})();
