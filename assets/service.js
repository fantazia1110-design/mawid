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
    var live = (D.SERVICES || []).filter(function (x) { return !x.off; });
    if (!live.length) {
      box.innerHTML = '<p class="small muted" style="padding:18px 4px">' + esc(M.t('landing.svc_empty')) + '</p>';
      return;
    }
    box.innerHTML = live.map(function (s) {
      return '<a class="svc svc--link" data-route="#/service?id=' + encodeURIComponent(s.id) + '" href="#/service?id=' + encodeURIComponent(s.id) + '">' +
        '<span class="svc__ico">' + UI.icon(s.icon) + '</span>' +
        '<span class="svc__body">' +
        '<span class="svc__name">' + esc(D.svcLabel(s)) + '</span>' +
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

  /* one source of truth for money on this page: the same per-service deposit
     the booking flow charges (D.depositFor), and a cancellation line that can
     only promise a refund when there is a deposit to refund. */
  function depositFor(s) {
    try { return (D.depositFor && s) ? (D.depositFor(s) || 0) : 0; } catch (e) { return 0; }
  }
  function windowHours() {
    var c = D.SALON && D.SALON.deposit;
    return (c && typeof c.windowHours === 'number') ? c.windowHours : 24;
  }
  function depositLine(s) {
    var dep = depositFor(s);
    if (!dep) return 'بدون عربون، الدفع كامل في الصالون.';
    var d = (s && s.deposit) || {};
    if (d.mode === 'percent') return 'عربون ' + d.value + '% (' + M.formatMoney(dep) + ') يتخصم من قيمة الخدمة يوم الموعد.';
    return 'عربون ' + M.formatMoney(dep) + ' يتخصم من قيمة الخدمة يوم الموعد.';
  }
  function cancelLine(s) {
    var dep = depositFor(s), h = windowHours();
    if (!dep) return 'إلغاء قبل الموعد بـ' + h + ' ساعة، والموعد يرجع متاح تاني من غير أي مبلغ يتخصم.';
    return 'إلغاء قبل الموعد بـ' + h + ' ساعة، والعربون (' + M.formatMoney(dep) + ') يترجع كامل.';
  }
  function payFaq(s) {
    if (!depositFor(s)) return 'لأ، مفيش دفع أونلاين. الحجز من غير أي مبلغ، وتدفع كامل في الصالون.';
    return 'الدفع في الصالون، إلا العربون (' + M.formatMoney(depositFor(s)) + '): بيظهر قبل التأكيد وبيتخصم من قيمة الخدمة. الدفع الأونلاين لسه مش مفعّل في النسخة التجريبية، مفيش بوابة دفع ولا كي نت.';
  }

  function staffCard(p) {
    var role = p.roleKey ? M.t(p.roleKey) : '';
    var rating = (typeof p.rating === 'number')
      ? '<span class="svc-staff__rate">' + p.rating.toFixed(1) + ' <span class="svc-staff__star">★</span>' +
        (p.reviews ? ' <span class="svc-staff__c">(' + p.reviews + ' تقييم)</span>' : '') + '</span>'
      : '';
    return '<div class="svc-staff__card">' +
      '<span class="svc-staff__av">' + esc(String(p.name || '').charAt(0)) + '</span>' +
      '<span class="svc-staff__b"><span class="svc-staff__n">' + esc(p.name || '') + '</span>' +
      '<span class="svc-staff__r">' + esc(role) + (rating ? ' · ' + rating : '') + '</span></span>' +
      '<span class="svc-staff__st' + (p.free ? ' is-free' : '') + '">' + M.t(p.free ? 'book.staff.free' : 'book.staff.busy') + '</span>' +
      '</div>';
  }

  function renderServicePage(href) {
    var box = $('#svcPage');
    if (!box) return;
    var s = svcById(idFromHref(href)) || (D.SERVICES || [])[0];
    if (!s) return;
    var staff = (D.STAFF || []).filter(function (p) {
      return !p.services || !p.services.length || p.services.indexOf(s.id) >= 0;
    });
    var others = (D.SERVICES || []).filter(function (x) { return x.id !== s.id && !x.off; });
    var dep = depositFor(s), h = windowHours();
    var faq = [
      ['أقدر أغير الموعد بعد الحجز؟', 'أيوه، من لينك الحجز اللي يوصلك على واتساب، وتقدر تعدل الموعد أو تلغيه من نفس اللينك.'],
      ['الدفع أونلاين؟', payFaq(s)],
      ['لازم أستنى تأكيد؟', 'الحجز بيتأكد على طول، والتأكيد يوصلك على واتساب في نفس اللحظة.'],
      ['أقدر أختار الفني؟', 'أيوه، في خطوة «الفني» بتختار مين يقدم الخدمة من المتاحين في اليوم اللي تختاره.'],
      ['ينفع أحجز خدمتين مع بعض؟', 'الحجز الواحد بخدمة واحدة. لو عايز خدمتين، اعمل حجزين ورا بعض في نفس اليوم.'],
      ['لو اتأخرت عن الموعد؟', 'كلمنا على رقم الصالون قبل الموعد، وبنظبط الموعد في أقرب وقت متاح.']
    ];
    box.innerHTML =
      '<a class="back-link" data-route="#/">' + UI.icon('chev') + '<span>رجوع للرئيسية</span></a>' +
      '<div class="svc-page__grid">' +
        '<div class="svc-page__main">' +
          '<div class="svc-page__head">' +
            '<span class="svc-page__ico">' + UI.icon(s.icon) + '</span>' +
            '<div><h1 class="svc-page__t">' + esc(D.svcLabel(s)) + '</h1>' +
            '<div class="svc-page__meta">' + s.min + ' ' + M.t('common.minutes') + ' · ' + M.formatMoney(s.price) + '</div></div>' +
          '</div>' +
          '<p class="svc-page__d">' + esc(DESC[s.id] || '') + '</p>' +
          '<div class="svc-page__facts">' +
            '<div class="svc-fact"><span>المدة</span><b>' + s.min + ' ' + M.t('common.minutes') + '</b></div>' +
            '<div class="svc-fact"><span>السعر</span><b>' + M.formatMoney(s.price) + '</b></div>' +
            '<div class="svc-fact"><span>العربون</span><b>' + esc(depositLine(s)) + '</b></div>' +
            '<div class="svc-fact"><span>الإلغاء</span><b>' + esc(cancelLine(s)) + '</b></div>' +
          '</div>' +
          (staff.length
            ? '<div class="svc-page__block"><div class="svc-page__label">مين يقدر يقدمها (' + staff.length + ')</div>' +
              '<div class="svc-staff">' + staff.map(staffCard).join('') + '</div></div>'
            : '') +
          '<div class="svc-page__block svc-note">' +
            '<div class="svc-page__label">قبل ما تيجي</div>' +
            '<ul class="svc-note__list">' +
              '<li>تعالى قبل الموعد بـ10 دقايق، عشان نبدأ في الميعاد بالظبط.</li>' +
              '<li>السعر شامل المواد والأدوات، مفيش أي إضافة على اللي مكتوب فوق.</li>' +
              '<li>الخدمة بتاخد ' + s.min + ' دقيقة، فاحسب وقتك على الأساس ده.</li>' +
              '<li>لو عندك حساسية من منتج أو عطر معين، قولنا قبل ما نبدأ.</li>' +
            '</ul>' +
          '</div>' +
          '<div class="svc-page__block"><div class="svc-page__label">أسئلة شائعة</div>' +
            faq.map(function (q) {
              return '<div class="svc-faq"><b>' + esc(q[0]) + '</b><span>' + esc(q[1]).replace(/كي نت/g, '<span class="nw">كي نت</span>') + '</span></div>';
            }).join('') +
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
                  '<span>' + esc(D.svcLabel(o)) + '</span>' +
                  '<b class="num">' + M.formatMoney(o.price) + '</b></a>';
              }).join('') + '</div>'
            : '') +
          '<div class="svc-page__block svc-hours">' +
            '<div class="svc-page__label">الصالون</div>' +
            '<div class="svc-hours__row"><span>مواعيد العمل</span><b class="num">من ' + esc(D.SALON.open) + ' إلى ' + esc(D.SALON.close) + '</b></div>' +
            '<div class="svc-hours__row"><span>الفرع</span><b>' + esc(M.t(D.SALON.branchKey)) + '</b></div>' +
            '<div class="svc-hours__row"><span>للاستفسار</span><b class="num" dir="ltr">' + esc(D.SALON.phone) + '</b></div>' +
          '</div>' +
        '</aside>' +
      '</div>';
    var btn = $('#svcPageBook');
    if (btn) btn.addEventListener('click', function () {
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
      row.title = D.svcLabel(s);
    });
  }

  window.addEventListener('mawid:ready', function () { renderHomeServices(); wireHeroRows(); });
  /* the dashboard writes services to a store and fires this: keep the strip,
     the hero rows and an open service page in step with it */
  window.addEventListener('mawid:services-changed', function () {
    renderHomeServices();
    wireHeroRows();
    if (/^#\/service/.test(location.hash || '')) renderServicePage(location.hash);
  });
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
