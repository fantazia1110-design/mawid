/* ============================================================
   MAWID — demo data + local store
   Prices are stored in ONE base currency (KWD, 3 decimals) and
   converted at render time by i18n.js. In production these rows
   live in the database, not in the browser.
   ============================================================ */
(function () {
  const SERVICES = [
    { id: 'cut',    nameKey: 'svcName.cut',    price: 6.5,  min: 45, icon: 'scissors' },
    { id: 'beard',  nameKey: 'svcName.beard',  price: 3.0,  min: 25, icon: 'razor' },
    { id: 'skin',   nameKey: 'svcName.skin',   price: 12.0, min: 60, icon: 'spa' },
    { id: 'color',  nameKey: 'svcName.color',  price: 18.0, min: 90, icon: 'color' },
    { id: 'massage',nameKey: 'svcName.massage',price: 5.0,  min: 30, icon: 'hands' },
    { id: 'pedi',   nameKey: 'svcName.pedi',   price: 7.5,  min: 45, icon: 'foot' }
  ];

  const STAFF = [
    { id: 'yousef', name: 'يوسف',  roleKey: 'role.barber', services: ['cut', 'beard'], hue: 38, free: true },
    { id: 'mariam', name: 'مريم',  roleKey: 'role.skin',   services: ['skin', 'massage'], hue: 330, free: true },
    { id: 'ali',    name: 'علي',   roleKey: 'role.color',  services: ['cut', 'color'], hue: 200, free: false },
    { id: 'noor',   name: 'نور',   roleKey: 'role.nails',  services: ['pedi'], hue: 160, free: true }
  ];

  const SALON = {
    nameKey: 'salon.name',
    branchKey: 'salon.branch',
    phone: '+96550001234',
    open: '10:00',
    close: '22:00',
    /* Deposit policy (Hossam's decision): OFF by default - a booking
       completes with no payment at all. The salon can switch it on globally
       or for chosen services, as a fixed amount (KWD base) or a % of the
       service price. Taking the money itself is a placeholder: no gateway,
       no KNet; the route is built to be swapped. */
    deposit: { enabled: false, mode: 'fixed', fixed: 2.0, percent: 20, scope: 'global', services: {}, windowHours: 24 },
    get depositBase() { return this.deposit.fixed; },
    set depositBase(v) { this.deposit.fixed = v; }
  };

  /* deposit due for one service, in base currency */
  function depositFor(svc) {
    const c = SALON.deposit;
    if (!svc || !c.enabled) return 0;
    if (c.scope === 'services' && !c.services[svc.id]) return 0;
    const raw = c.mode === 'percent' ? (svc.price * c.percent) / 100 : c.fixed;
    return Math.max(0, Math.round(raw * 1000) / 1000);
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
  window.MAWID_DATA = { SERVICES, STAFF, SALON, depositFor, all, add, update, remove, slotsFor, ref, todayISO, isoDay, seed, setServiceState, serviceState: svcRead };
})();
