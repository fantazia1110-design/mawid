/* ============================================================
   MAWID — demo data + local store
   Prices are stored in ONE base currency (KWD, 3 decimals) and
   converted at render time by i18n.js. In production these rows
   live in the database, not in the browser.
   ============================================================ */
(function () {
  /* deposit is ONE field per service: { mode: 'none' | 'fixed' | 'percent', value }
     - none    -> no money up front, the customer pays in the salon
     - fixed   -> value is an amount in the base currency
     - percent -> value is a share of this service's price
     Everything that talks about money on a service page reads this field. */
  const SERVICES = [
    { id: 'cut',    nameKey: 'svcName.cut',    price: 6.5,  min: 45, icon: 'scissors', deposit: { mode: 'none', value: 0 } },
    { id: 'beard',  nameKey: 'svcName.beard',  price: 3.0,  min: 25, icon: 'razor',    deposit: { mode: 'none', value: 0 } },
    { id: 'skin',   nameKey: 'svcName.skin',   price: 12.0, min: 60, icon: 'spa',      deposit: { mode: 'none', value: 0 } },
    { id: 'color',  nameKey: 'svcName.color',  price: 18.0, min: 90, icon: 'color',    deposit: { mode: 'none', value: 0 } },
    { id: 'massage',nameKey: 'svcName.massage',price: 5.0,  min: 30, icon: 'hands',    deposit: { mode: 'none', value: 0 } },
    { id: 'pedi',   nameKey: 'svcName.pedi',   price: 7.5,  min: 45, icon: 'foot',     deposit: { mode: 'none', value: 0 } }
  ];

  const STAFF = [
    { id: 'yousef', name: 'يوسف',  roleKey: 'role.barber', services: ['cut', 'beard'], hue: 38, free: true, rating: 4.9, reviews: 214 },
    { id: 'mariam', name: 'مريم',  roleKey: 'role.skin',   services: ['skin', 'massage'], hue: 330, free: true, rating: 4.8, reviews: 168 },
    { id: 'ali',    name: 'علي',   roleKey: 'role.color',  services: ['cut', 'color'], hue: 200, free: false, rating: 4.7, reviews: 96 },
    { id: 'noor',   name: 'نور',   roleKey: 'role.nails',  services: ['pedi'], hue: 160, free: true, rating: 5.0, reviews: 73 }
  ];

  const SALON = {
    nameKey: 'salon.name',
    branchKey: 'salon.branch',
    phone: '+96550001234',
    open: '10:00',
    close: '22:00',
    /* The deposit itself lives on each service row (see SERVICES above).
       What stays here is the one cancellation window both cards read, so
       changing it moves the deposit card and the cancellation card together. */
    deposit: { windowHours: 24 }
  };

  /* deposit due for one service, in base currency, from that service's own field */
  function depositFor(svc) {
    if (!svc) return 0;
    const d = svc.deposit || {};
    const mode = d.mode || 'none';
    const value = Number(d.value) || 0;
    if (mode === 'fixed') return Math.max(0, Math.round(value * 1000) / 1000);
    if (mode === 'percent') return Math.max(0, Math.round(((Number(svc.price) || 0) * Math.min(100, Math.max(0, value)) / 100) * 1000) / 1000);
    return 0;
  }

  /* what the deposit field says, for screens that describe it in words */
  function depositInfo(svc) {
    const d = (svc && svc.deposit) || { mode: 'none', value: 0 };
    return { mode: d.mode || 'none', value: Number(d.value) || 0, amount: depositFor(svc) };
  }

  /* ---------- storage ---------- */
  const KEY = 'mawid.bookings.v1';

  let memStore = null;
  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
      return memStore;
    } catch (e) { return memStore; }
  }
  function write(list) {
    memStore = list;
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
  }

  /* ---------- service state (stop / activate / edit) ----------
     Same storage layer the bookings use: localStorage first, in-memory
     fallback when storage is blocked. Survives refresh. */
  const SVC_KEY = 'mawid.services.v1';
  let svcMem = null;
  function svcRead() {
    try {
      const raw = localStorage.getItem(SVC_KEY);
      if (raw) return JSON.parse(raw) || {};
      return svcMem || {};
    } catch (e) { return svcMem || {}; }
  }
  function svcWrite(map) {
    svcMem = map;
    try { localStorage.setItem(SVC_KEY, JSON.stringify(map)); } catch (e) {}
  }
  function applyServiceState() {
    const map = svcRead();
    SERVICES.forEach((s) => {
      const st = map[s.id];
      if (!st) return;
      if (typeof st.off === 'boolean') s.off = st.off;
      if (typeof st.price === 'number') s.price = st.price;
      if (typeof st.min === 'number') s.min = st.min;
      if (typeof st.custom === 'string' && st.custom) s.custom = st.custom;
      if (st.deposit && typeof st.deposit === 'object') {
        const mode = ['none', 'fixed', 'percent'].indexOf(st.deposit.mode) >= 0 ? st.deposit.mode : 'none';
        const value = Math.max(0, Number(st.deposit.value) || 0);
        s.deposit = { mode: mode, value: value };
      }
    });
  }
  function setServiceState(id, patch) {
    if (!id) return;
    const map = svcRead();
    map[id] = Object.assign({}, map[id] || {}, patch || {});
    svcWrite(map);
    applyServiceState();
    try { window.dispatchEvent(new CustomEvent('mawid:services-changed')); } catch (e) {}
  }
  applyServiceState();

  function isoDay(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* seeded demo bookings, relative to today so the calendar always looks alive */
  function seed() {
    const today = new Date();
    const mk = (dayOffset, time, svc, staff, name, status, channel) => {
      const d = new Date(today);
      d.setDate(d.getDate() + dayOffset);
      return {
        id: 'seed-' + dayOffset + '-' + time.replace(':', '') + '-' + staff,
        day: isoDay(d),
        time,
        service: svc,
        staff,
        customer: name,
        phone: '+9655' + Math.floor(1000000 + Math.random() * 8999999),
        status,
        channel: channel || 'whatsapp',
        deposit: 0,
        createdAt: Date.now() - Math.random() * 8.64e7
      };
    };
    return [
      mk(0, '10:30', 'cut',    'yousef', 'عبدالله الشمري', 'confirmed'),
      mk(0, '11:15', 'beard',  'yousef', 'فيصل العتيبي',   'done'),
      mk(0, '12:00', 'skin',   'mariam', 'دانة المطيري',   'confirmed'),
      mk(0, '13:30', 'color',  'ali',    'شهد العنزي',     'pending'),
      mk(0, '15:00', 'cut',    'ali',    'خالد الحربي',    'confirmed'),
      mk(0, '16:30', 'massage','mariam', 'لطيفة السالم',   'confirmed'),
      mk(0, '17:45', 'pedi',   'noor',   'نورة الدوسري',   'pending'),
      mk(0, '19:00', 'cut',    'yousef', 'مشعل الرشيدي',   'confirmed'),
      mk(0, '20:30', 'beard',  'yousef', 'سعود القحطاني',  'cancelled'),
      mk(1, '11:00', 'skin',   'mariam', 'ريم الصباح',     'confirmed'),
      mk(1, '17:00', 'color',  'ali',    'هند الفهد',      'confirmed'),
      mk(2, '12:30', 'cut',    'yousef', 'طلال الملا',     'confirmed')
    ];
  }

  function all() {
    let list = read();
    if (!list) { list = seed(); write(list); }
    return list;
  }

  function add(booking) {
    const list = all();
    list.push(booking);
    write(list);
    return booking;
  }

  function update(id, patch) {
    const list = all();
    const i = list.findIndex((b) => b.id === id);
    if (i >= 0) { list[i] = { ...list[i], ...patch }; write(list); }
    return list[i];
  }

  function remove(id) {
    write(all().filter((b) => b.id !== id));
  }

  function todayISO() { return isoDay(new Date()); }

  function ref() {
    const s = 'MAWID-';
    const n = Math.floor(100000 + Math.random() * 899999);
    return s + n;
  }

  /* ---------- availability ---------- */
  function hash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function slotsFor(staffId, dayISO, serviceId) {
    const out = [];
    const booked = new Set(
      all().filter((b) => b.staff === staffId && b.day === dayISO && b.status !== 'cancelled').map((b) => b.time)
    );
    for (let m = 10 * 60; m <= 21 * 60; m += 30) {
      const hh = String(Math.floor(m / 60)).padStart(2, '0');
      const mm = String(m % 60).padStart(2, '0');
      const t = hh + ':' + mm;
      const seedOff = hash(staffId + dayISO + t + (serviceId || '')) % 5 === 0;
      out.push({ time: t, free: !booked.has(t) && !seedOff, taken: booked.has(t) });
    }
    return out;
  }

  applyServiceState();
  window.MAWID_DATA = { SERVICES, STAFF, SALON, depositFor, depositInfo, all, add, update, remove, slotsFor, ref, todayISO, isoDay, seed, setServiceState, serviceState: svcRead };
})();
