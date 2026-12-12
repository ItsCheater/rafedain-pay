/* storage.js — JSON persistence through the Cloudflare Worker.
 * Production and a safe demo mode (?demo=1) share the same model. */
(function (global) {
  'use strict';

  var API_BASE = 'https://rafedain-api.malkyousaf29.workers.dev';
  var SESSION_KEY = 'rafedain_session_user';
  var DEMO_KEY = 'rafedain_demo_db_v3';
  var DEMO_MODE = !!(global.Utils && global.Utils.getParam('demo') !== null);
  var DB = { users: [], employees: [] };
  var ready = false;
  var state = 'idle';

  var timer = null;
  var queued = false;
  var saving = false;
  var waiters = [];
  var dirty = false;

  /* ---------- session ---------- */
  function getSessionUsername() {
    try { return localStorage.getItem(SESSION_KEY) || null; } catch (e) { return null; }
  }
  function setSessionUsername(username) {
    try {
      if (username) localStorage.setItem(SESSION_KEY, username);
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { }
  }

  /* ---------- normalisation ---------- */
  function num(v) { return Number(v) || 0; }

  function normalizeDB(data) {
    var db = data && typeof data === 'object' ? data : {};
    db.users = Array.isArray(db.users) ? db.users : [];
    db.employees = Array.isArray(db.employees) ? db.employees : [];
    if ('currentUser' in db) delete db.currentUser;

    for (var i = 0; i < db.employees.length; i++) {
      var e = db.employees[i];
      e.id = e.id || ('emp_' + i);
      e.name = e.name || 'موظف';
      e.salary = num(e.salary);
      e.sponsor = e.sponsor === 'non' ? 'non' : 'kafeel';
      if (!Array.isArray(e.dues)) e.dues = [];
      if (!Array.isArray(e.documents)) e.documents = [];
      if (!Array.isArray(e.notes)) e.notes = [];

      for (var j = 0; j < e.dues.length; j++) {
        var d = e.dues[j];
        d.id = d.id || ('due_' + i + '_' + j);
        d.month = num(d.month) || 1;
        d.year = num(d.year) || new Date().getFullYear();
        d.amount = num(d.amount);
        d.paidAmount = num(d.paidAmount);
        if (!Array.isArray(d.proofs)) d.proofs = [];
        if (!Array.isArray(d.advances)) d.advances = [];
        if (!Array.isArray(d.meals)) d.meals = [];
        if (!d.attendance || typeof d.attendance !== 'object' || Array.isArray(d.attendance)) d.attendance = {};
        for (var a in d.attendance) {
          if (!d.attendance[a]) { delete d.attendance[a]; continue; }
          d.attendance[a].rebate = num(d.attendance[a].rebate);
        }
        for (var p = 0; p < d.proofs.length; p++) d.proofs[p].amount = num(d.proofs[p].amount);
        for (var q = 0; q < d.advances.length; q++) d.advances[q].amount = num(d.advances[q].amount);
        for (var m = 0; m < d.meals.length; m++) {
          d.meals[m].amount = num(d.meals[m].amount);
          if (d.meals[m].paidAmount != null) d.meals[m].paidAmount = num(d.meals[m].paidAmount);
        }
      }
    }
    return db;
  }

  /* ---------- demo seed ---------- */
  function shift(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function seedDemo(db) {
    var byId = {};
    db.employees.forEach(function (e) { byId[e.id] = e; });
    var date = shift(-4);

    function profile(id, fields) {
      var e = byId[id];
      if (!e) return;
      Object.keys(fields).forEach(function (k) {
        if (e[k] == null || e[k] === '') e[k] = fields[k];
      });
    }
    function docs(id, list) {
      var e = byId[id];
      if (!e) return;
      if (e.documents && e.documents.length) return;
      e.documents = list.map(function (d, ix) {
        return {
          id: 'doc_demo_' + id.slice(-4) + '_' + ix,
          type: d.type,
          title: d.title,
          number: d.number || '',
          issueDate: d.issueDate || '',
          expiryDate: d.expiryDate || '',
          proofId: null,
          note: d.note || '',
          addedBy: 'malek',
          addedAt: date
        };
      });
    }

    profile('mx2bme54vun4gs', {
      jobTitle: 'مدير المطعم', phone: '0555 210 440', nationalId: '1023 8841 0092',
      idExpiry: '2029-04-18', hireDate: '2021-03-01',
      notes: [{ id: 'note_demo_1', text: 'يفضّل تحويل الراتب قبل يوم 5 من كل شهر.', at: date, by: 'malek' }]
    });
    docs('mx2bme54vun4gs', [
      { type: 'contract', title: 'عقد عمل — نسخة موقعة', number: 'CT-2024-018', issueDate: '2024-03-01', expiryDate: '2027-03-01' },
      { type: 'health', title: 'شهادة صحية', number: 'HC-5521', issueDate: '2025-06-01', expiryDate: shift(29), note: 'تحتاج تجديداً قبل الانتهاء' },
      { type: 'id', title: 'هوية وطنية', number: '1023 8841 0092', issueDate: '2019-08-14', expiryDate: '2029-08-14' }
    ]);

    profile('mx2bo49xgtd99m', {
      jobTitle: 'مشرفة صالة', phone: '0555 312 908', nationalId: '1088 2201 7743',
      idExpiry: '2028-11-02', hireDate: '2022-07-15'
    });
    docs('mx2bo49xgtd99m', [
      { type: 'health', title: 'شهادة صحية', number: 'HC-4410', issueDate: '2025-10-01', expiryDate: shift(-72), note: 'منتهية — يجب التجديد' },
      { type: 'certificate', title: 'شهادة تدريب خدمة العملاء', issueDate: '2024-02-20' }
    ]);

    profile('mx2bonf3t3yhim', { jobTitle: 'شيف مشويات', phone: '0555 884 120', hireDate: '2022-01-10' });
    docs('mx2bonf3t3yhim', [{ type: 'passport', title: 'جواز سفر', number: 'P-882104', issueDate: '2021-05-11', expiryDate: '2028-05-11' }]);

    profile('mx2bpuy820n01q', { jobTitle: 'شيف', phone: '0555 441 203', hireDate: '2023-04-02' });
    profile('mx2bq8ugxnv5sq', { jobTitle: 'كاشير', phone: '0555 660 918', hireDate: '2023-09-18' });
    docs('mx2bq8ugxnv5sq', [
      { type: 'contract', title: 'عقد عمل', number: 'CT-2023-044', issueDate: '2023-09-18', expiryDate: '2026-09-18' },
      { type: 'id', title: 'هوية وطنية', number: '1044 7710 2281', issueDate: '2020-02-02', expiryDate: '2026-02-02' }
    ]);
    profile('mx2br4qqo0e6yc', { jobTitle: 'مشرف وردية', phone: '0555 902 771', hireDate: '2024-02-01' });
    profile('mx6kja5p5zsghu', { jobTitle: 'محاسب', phone: '0555 118 340', hireDate: '2023-01-05' });
    docs('mx6kja5p5zsghu', [
      { type: 'contract', title: 'عقد عمل — محاسب', number: 'CT-2023-009', issueDate: '2023-01-05', expiryDate: '2027-01-05' },
      { type: 'certificate', title: 'شهادة محاسبة معتمدة', issueDate: '2022-12-01' }
    ]);
    profile('mx6kjjtdnwqubv', { jobTitle: 'معقب', phone: '0555 730 016', hireDate: '2023-05-22' });
    profile('mx6kju3hyqzk01', { jobTitle: 'مسؤول التطبيقات', phone: '0555 009 182', hireDate: '2024-06-01' });

    return db;
  }

  async function loadDemo() {
    var raw = null;
    try { raw = localStorage.getItem(DEMO_KEY); } catch (e) { }
    if (raw) {
      try {
        DB = normalizeDB(JSON.parse(raw));
        ready = true;
        setState('saved');
        return DB;
      } catch (e) { /* reseed */ }
    }
    var res = await fetch('data/db.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('تعذّر تحميل بيانات العرض (' + res.status + ')');
    var data = await res.json();
    DB = normalizeDB(seedDemo(data));
    ready = true;
    try { localStorage.setItem(DEMO_KEY, JSON.stringify(DB)); } catch (e) { }
    setState('saved');
    return DB;
  }

  /* ---------- remote ---------- */
  async function loadFromServer() {
    var ctrl = global.AbortController ? new AbortController() : null;
    var timerId = null;
    if (ctrl) timerId = setTimeout(function () { ctrl.abort(); }, 22000);
    try {
      var res = await fetch(API_BASE + '/api/read', { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
      if (!res.ok) throw new Error('API read failed: ' + res.status);
      var data = await res.json();
      if (!data || !Array.isArray(data.users)) throw new Error('API returned invalid data');
      DB = normalizeDB(data);
      ready = true;
      setState('saved');
      return DB;
    } finally {
      if (timerId) clearTimeout(timerId);
    }
  }

  async function saveToServer() {
    if (DEMO_MODE) {
      localStorage.setItem(DEMO_KEY, JSON.stringify(DB));
      return;
    }
    var res = await fetch(API_BASE + '/api/write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(DB)
    });
    if (!res.ok) {
      var msg = '';
      try { var j = await res.json(); msg = j.error || ''; } catch (e) { }
      throw new Error('API write failed: ' + res.status + (msg ? ' — ' + msg : ''));
    }
  }

  /* ---------- save state ---------- */
  function setState(next, detail) {
    state = next;
    var el = document.getElementById('saveState');
    if (el) {
      el.dataset.state = next;
      var txt = el.querySelector('.save-text');
      if (txt) {
        txt.textContent = next === 'saving' ? 'جارٍ الحفظ…'
          : next === 'saved' ? 'كل شيء محفوظ'
            : next === 'error' ? 'تعذّر الحفظ' : '—';
      }
    }
    try {
      document.dispatchEvent(new CustomEvent('storage:state', { detail: { state: next, info: detail || null } }));
    } catch (e) { }
  }

  /* ---------- queued persist ---------- */
  function run() {
    timer = null;
    if (saving) { timer = setTimeout(run, 140); return; }
    if (!queued) return;
    queued = false;
    var batch = waiters;
    waiters = [];
    saving = true;
    dirty = true;
    setState('saving');
    saveToServer().then(function () {
      dirty = false;
      setState('saved');
      batch.forEach(function (w) { w.resolve(true); });
    }).catch(function (err) {
      console.error('persist failed:', err);
      setState('error', err);
      if (global.Utils && global.Utils.toast) {
        global.Utils.toast('تعذّر حفظ البيانات — تحقق من الاتصال', 'err');
      }
      batch.forEach(function (w) { w.reject(err); });
    }).finally(function () {
      saving = false;
      if (queued && !timer) timer = setTimeout(run, 140);
    });
  }

  function persist() {
    queued = true;
    var p = new Promise(function (resolve, reject) { waiters.push({ resolve: resolve, reject: reject }); });
    if (!timer) timer = setTimeout(run, 180);
    return p;
  }

  function persistNow() {
    if (timer) { clearTimeout(timer); timer = null; }
    queued = true;
    return new Promise(function (resolve, reject) {
      waiters.push({ resolve: resolve, reject: reject });
      if (saving) {
        var check = setInterval(function () {
          if (!saving) { clearInterval(check); run(); }
        }, 40);
      } else {
        run();
      }
    });
  }

  /* ---------- getters ---------- */
  function getDB() { return DB; }
  function setDB(next) { DB = normalizeDB(next); return persist(); }
  function isReady() { return ready; }
  function isDemo() { return DEMO_MODE; }
  function resetDemo() {
    try { localStorage.removeItem(DEMO_KEY); } catch (e) { }
    return global.location.reload();
  }

  function currentUser() {
    var name = getSessionUsername();
    if (!name) return null;
    for (var i = 0; i < DB.users.length; i++) {
      if (DB.users[i].username === name) return DB.users[i];
    }
    return null;
  }
  function currentUsername() { return getSessionUsername(); }
  function currentUserDisplay() {
    var u = currentUser();
    return u ? (u.display || u.username) : (getSessionUsername() || '');
  }
  function userDisplay(username) {
    for (var i = 0; i < DB.users.length; i++) {
      if (DB.users[i].username === username) return DB.users[i].display || DB.users[i].username;
    }
    return username || '';
  }
  function roleOf(username) {
    for (var i = 0; i < DB.users.length; i++) {
      if (DB.users[i].username === username) return DB.users[i].role || 'admin';
    }
    return null;
  }
  function isViewer() {
    var u = currentUser();
    return !!(u && u.role === 'viewer');
  }
  function isAdmin() {
    var u = currentUser();
    return !!(u && u.role !== 'viewer');
  }

  /* ---------- proofs ---------- */
  async function uploadProof(blobOrDataUrl) {
    if (DEMO_MODE) {
      if (blobOrDataUrl instanceof Blob) {
        return await global.ImageUtil.fileToDataUrl(blobOrDataUrl);
      }
      return String(blobOrDataUrl || '');
    }
    var proofId = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    if (blobOrDataUrl instanceof Blob) {
      var fd = new FormData();
      fd.append('proofId', proofId);
      fd.append('file', blobOrDataUrl, proofId + '.jpg');
      var res = await fetch(API_BASE + '/api/upload', { method: 'POST', body: fd });
      if (!res.ok) {
        var msg = '';
        try { var j = await res.json(); msg = j.error || JSON.stringify(j); } catch (e) { }
        throw new Error('Upload failed: ' + res.status + ' ' + msg);
      }
      return proofId;
    }
    var res2 = await fetch(API_BASE + '/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proofId: proofId, data: blobOrDataUrl })
    });
    if (!res2.ok) throw new Error('Upload failed: ' + res2.status);
    return proofId;
  }

  function proofUrl(proofId) {
    if (!proofId) return '';
    var s = String(proofId);
    if (s.indexOf('data:') === 0 || s.indexOf('blob:') === 0 || s.indexOf('http') === 0) return s;
    return API_BASE + '/api/proof/' + encodeURIComponent(s);
  }

  /* ---------- init ---------- */
  async function init() {
    try {
      if (DEMO_MODE) await loadDemo();
      else await loadFromServer();
      ready = true;
      return true;
    } catch (e) {
      console.error('Storage init failed:', e);
      setState('error', e);
      if (global.Utils && global.Utils.toast) {
        global.Utils.toast('تعذّر الاتصال بالخادم — تحقق من الشبكة', 'err');
      }
      return false;
    }
  }

  global.addEventListener('beforeunload', function () {
    if (!dirty || DEMO_MODE) return;
    try {
      var payload = JSON.stringify(DB);
      if (navigator.sendBeacon) {
        navigator.sendBeacon(API_BASE + '/api/write', new Blob([payload], { type: 'application/json' }));
      }
    } catch (e) { }
  });

  global.Storage = {
    API_BASE: API_BASE,
    init: init,
    getDB: getDB,
    setDB: setDB,
    persist: persist,
    persistNow: persistNow,
    isReady: isReady,
    isDemo: isDemo,
    resetDemo: resetDemo,
    currentUser: currentUser,
    currentUsername: currentUsername,
    currentUserDisplay: currentUserDisplay,
    userDisplay: userDisplay,
    roleOf: roleOf,
    isViewer: isViewer,
    isAdmin: isAdmin,
    setSession: setSessionUsername,
    getSession: getSessionUsername,
    uploadProof: uploadProof,
    proofUrl: proofUrl,
    getState: function () { return state; }
  };
})(window);
