/* app.js — shell boot, routing, period state, quick-add and search. */
(function (global) {
  'use strict';

  var U = global.Utils;
  var S = global.Storage;
  var D = global.Domain;
  var I = global.I18n;

  var state = {
    period: null,
    periods: [],
    roster: { q: '', filter: 'all', sort: 'salary' },
    documents: { q: '', type: 'all', status: 'all', emp: 'all' },
    route: { name: 'overview' }
  };

  var shellWired = false;
  var lastRouteKey = null;
  var periodPop = null;
  var cmdOpen = false;
  var cmdEl = null;
  var cmdItems = [];
  var cmdIndex = 0;

  function showSplash() {
    if (document.getElementById('bootSplash')) return;
    var el = document.createElement('div');
    el.id = 'bootSplash';
    el.className = 'boot-splash';
    el.innerHTML =
      '<div class="bs-inner">' +
        '<div class="bs-mark">م</div>' +
        '<div class="bs-label">الرافدين</div>' +
        '<div class="bs-line"><i></i></div>' +
      '</div>';
    document.body.appendChild(el);
  }
  function hideSplash() {
    var el = document.getElementById('bootSplash');
    if (!el) return;
    el.classList.add('out');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 420);
  }

  function refreshPeriods() {
    var periods = D.listPeriods(S.getDB());
    state.periods = periods;
    if (!periods.length) {
      var now = new Date();
      state.period = {
        key: D.key(now.getMonth() + 1, now.getFullYear()),
        month: now.getMonth() + 1, year: now.getFullYear(),
        label: I.monthName(now.getMonth() + 1) + ' ' + now.getFullYear(),
        amount: 0, count: 0, paid: 0, adv: 0, ded: 0, remaining: 0
      };
      return;
    }
    var current = null;
    if (state.period) {
      current = periods.filter(function (p) { return p.key === state.period.key; })[0] || null;
    }
    if (!current) {
      var saved = null;
      try { saved = localStorage.getItem('rafedain_period'); } catch (e) { }
      current = saved ? periods.filter(function (p) { return p.key === saved; })[0] : null;
    }
    if (!current) current = D.defaultPeriod(periods);
    state.period = current;
  }

  function setPeriod(p) {
    if (!p) return;
    state.period = p;
    try { localStorage.setItem('rafedain_period', p.key); } catch (e) { }
    closePeriodPopover();
    App.refresh();
  }

  function periodLabel() {
    return state.period ? state.period.label : '';
  }

  function updateTopbar(route) {
    var title = U.$('pageTitle');
    var sub = U.$('pageSub');
    var now = new Date();
    var period = periodLabel();
    var tt = '', ss = '';
    var db = S.getDB();

    if (route.name === 'overview') {
      tt = 'نظرة عامة';
      ss = I.dowName(now.getDay()) + '، ' + U.dateLabel(U.today()) + ' · ' + period;
    } else if (route.name === 'roster') {
      tt = 'الفريق';
      ss = db.employees.length + ' ' + I.plural(db.employees.length, 'موظف', 'موظفان', 'موظفين', 'موظفاً') + ' · ' + period;
    } else if (route.name === 'org') {
      tt = 'الهيكل التنظيمي';
      ss = 'الأدوار والأقسام ومحطات المطبخ';
    } else if (route.name === 'attendance') {
      tt = 'الحضور';
      var as = D.attendanceSummary(db, state.period);
      ss = as.violations + ' ' + I.plural(as.violations, 'مخالفة', 'مخالفتان', 'مخالفات', 'مخالفة') + ' · ' + period;
    } else if (route.name === 'documents') {
      tt = 'المستندات';
      var ds = D.docSummary(db);
      ss = ds.total + ' ' + I.plural(ds.total, 'مستند', 'مستندان', 'مستندات', 'مستنداً');
      if (ds.expiring) ss += ' · ' + ds.expiring + ' ' + I.plural(ds.expiring, 'ينتهي قريباً', 'ينتهيان قريباً', 'تنتهي قريباً', 'تنتهي قريباً');
      else if (ds.expired) ss += ' · ' + ds.expired + ' ' + I.plural(ds.expired, 'منتهٍ', 'منتهيان', 'منتهية', 'منتهية');
    } else if (route.name === 'reports') {
      tt = 'التقارير';
      ss = 'كشوف الرواتب، الملخصات والتصدير';
    } else if (route.name === 'quickprint') {
      tt = 'طباعة سريعة';
      ss = 'كشف مختصر بأسعار الرواتب — للطباعة الورقية';
    } else if (route.name === 'employee') {
      tt = 'ملف الموظف';
      var emp = db.employees.filter(function (e) { return e.id === route.id; })[0];
      ss = emp ? emp.name : 'موظف غير موجود';
    }

    if (title) title.textContent = tt;
    if (sub) sub.textContent = ss;
    document.title = tt + ' — مشويات الرافدين';

    var picker = U.$('periodPicker');
    if (picker) picker.classList.toggle('hidden', !(route.name === 'overview' || route.name === 'roster' || route.name === 'attendance' || route.name === 'quickprint'));
    var lbl = U.$('periodLabel');
    if (lbl) lbl.textContent = period;
  }

  function updateNav(route) {
    var key = route.name === 'employee' ? 'roster' : route.name;
    U.$$('.nav-item').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-route') === key);
    });
    U.$$('.bn-item').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-route') === key);
    });
    U.$$('.nav-item').forEach(function (a) {
      if (a.getAttribute('data-route') === key) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });

    var count = U.$('navEmpCount');
    if (count) count.textContent = S.getDB().employees.length;
    var att = U.$('navAttBadge');
    if (att) {
      var summary = D.attendanceSummary(S.getDB(), state.period);
      att.textContent = summary.violations;
      att.classList.toggle('hidden', !summary.violations);
    }

    var chip = U.$('demoChip');
    if (chip) chip.classList.toggle('hidden', !S.isDemo());
  }

  function togglePeriodPopover() {
    if (periodPop) { closePeriodPopover(); return; }
    var btn = U.$('periodBtn');
    var host = U.$('periodPicker');
    if (!btn || !host) return;
    var items = state.periods.length ? state.periods : [state.period];
    var html = '<div class="period-pop-head">اختر فترة الرواتب</div>';
    if (!state.periods.length) {
      html += '<div style="padding:10px 12px;font-size:10.5px;color:var(--ink-3);line-height:1.7">لا توجد مستحقات مسجّلة بعد. أضف شهراً لأول موظف لتظهر الفترات هنا.</div>';
    } else {
      items.forEach(function (p) {
        var active = state.period && p.key === state.period.key;
        html += '<button type="button" class="period-opt' + (active ? ' active' : '') + '" data-period="' + U.esc(p.key) + '">' +
          '<span class="po-label">' + U.esc(p.label) + '</span>' +
          '<span class="po-amt">' + U.fmt(p.amount) + '</span>' +
          (active ? '<span class="po-check">' + UI.icon('check', 14) + '</span>' : '') +
        '</button>';
      });
    }
    periodPop = document.createElement('div');
    periodPop.className = 'period-pop';
    periodPop.innerHTML = html;
    host.appendChild(periodPop);
    btn.setAttribute('aria-expanded', 'true');
    periodPop.addEventListener('click', function (e) {
      var opt = e.target.closest('[data-period]');
      if (!opt) return;
      var p = state.periods.filter(function (x) { return x.key === opt.getAttribute('data-period'); })[0];
      if (p) setPeriod(p);
    });
    setTimeout(function () {
      document.addEventListener('click', onDocClickForPeriod, true);
    }, 0);
  }

  function onDocClickForPeriod(e) {
    if (!periodPop) return;
    if (periodPop.contains(e.target) || e.target === U.$('periodBtn') || U.$('periodBtn').contains(e.target)) return;
    closePeriodPopover();
  }

  function closePeriodPopover() {
    if (periodPop && periodPop.parentNode) periodPop.parentNode.removeChild(periodPop);
    periodPop = null;
    var btn = U.$('periodBtn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', onDocClickForPeriod, true);
  }

  function installViewerGuard() {
    document.addEventListener('click', function (e) {
      if (!S.isViewer()) return;
      var el = e.target.closest ? e.target.closest('[data-mutate]') : null;
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      U.blockedPopup();
    }, true);
  }

  function canMutate() {
    if (S.isViewer()) {
      U.blockedPopup();
      return false;
    }
    return true;
  }

  function normalize(s) {
    return String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
  }

  function openCommand() {
    if (cmdOpen) return;
    var root = U.$('cmdRoot');
    if (!root) return;
    cmdOpen = true;
    root.innerHTML =
      '<div class="cmd-overlay" id="cmdOverlay">' +
        '<div class="cmd" role="dialog" aria-modal="true" aria-label="بحث سريع">' +
          '<div class="cmd-input-wrap">' +
            UI.icon('search', 18) +
            '<input class="cmd-input" id="cmdInput" type="text" placeholder="ابحث عن موظف، مستند، أو إجراء…" autocomplete="off" />' +
            '<span class="cmd-esc">ESC</span>' +
          '</div>' +
          '<div class="cmd-results" id="cmdResults"></div>' +
          '<div class="cmd-foot"><span class="cf"><span class="kbd">↑↓</span> تنقل</span><span class="cf"><span class="kbd">↵</span> فتح</span><span class="cf"><span class="kbd">esc</span> إغلاق</span></div>' +
        '</div>' +
      '</div>';
    cmdEl = U.$('cmdOverlay');
    U.nextFrame(function () { cmdEl.classList.add('open'); });
    var input = U.$('cmdInput');
    input.addEventListener('input', function () { renderCommand(input.value); });
    input.addEventListener('keydown', onCommandKey);
    cmdEl.addEventListener('mousedown', function (e) {
      if (e.target === cmdEl) closeCommand();
    });
    renderCommand('');
    setTimeout(function () { input.focus(); }, 60);
  }

  function closeCommand() {
    if (!cmdOpen) return;
    cmdOpen = false;
    var el = cmdEl;
    if (el) {
      el.classList.remove('open');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
        if (U.$('cmdRoot')) U.$('cmdRoot').innerHTML = '';
      }, 200);
    }
    cmdEl = null;
    cmdItems = [];
    cmdIndex = 0;
  }

  function buildCommandItems(q) {
    var db = S.getDB();
    var items = [];
    var nq = normalize(q);
    var match = function (text) { return !nq || normalize(text).indexOf(nq) >= 0; };

    var pages = [
      { id: 'overview', label: 'نظرة عامة', sub: 'نبض الشهر والأرقام', icon: 'grid' },
      { id: 'roster', label: 'الفريق', sub: 'كل الموظفين', icon: 'users' },
      { id: 'org', label: 'الهيكل التنظيمي', sub: 'الأدوار والمحطات', icon: 'building' },
      { id: 'attendance', label: 'الحضور', sub: 'البصمة والمخالفات', icon: 'calendar-check' },
      { id: 'documents', label: 'المستندات', sub: 'الهويات والعقود', icon: 'folder' },
      { id: 'reports', label: 'التقارير', sub: 'كشوف وتصدير', icon: 'chart' }
    ];
    pages.forEach(function (p) {
      if (match(p.label)) items.push({ group: 'الأقسام', icon: p.icon, label: p.label, sub: p.sub, run: function () { App.go('#/' + p.id); } });
    });

    if (!nq || normalize('إضافة موظف شهر سلفة دفعة وجبة مخالفة مستند جزاء مكافأة').indexOf(nq) >= 0) {
      var actions = [
        { label: 'موظف جديد', sub: 'إضافة إلى الفريق', icon: 'users-plus', run: function () { if (canMutate()) global.Forms.openEmployee(); } },
        { label: 'شهر راتب', sub: 'مستحق شهري', icon: 'calendar-plus', run: function () { if (canMutate()) global.Forms.openDue(); } },
        { label: 'سلفة', sub: 'خصم من شهر', icon: 'wallet', run: function () { if (canMutate()) global.Forms.openAdvance(); } },
        { label: 'تسجيل دفعة', sub: 'دفعة من الراتب', icon: 'cash', run: function () { if (canMutate()) global.Forms.openPay(); } },
        { label: 'خصم وجبة', sub: 'وجبات الموظف', icon: 'utensils', run: function () { if (canMutate()) global.Forms.openMeal(); } },
        { label: 'مخالفة بصمة', sub: 'خصم يوم', icon: 'fingerprint', run: function () { if (canMutate()) global.Forms.openViolation(); } },
        { label: 'جزاء', sub: 'خصم إضافي', icon: 'alert', run: function () { if (canMutate()) global.Forms.openPenalty(); } },
        { label: 'مكافأة', sub: 'إضافة رصيد', icon: 'award', run: function () { if (canMutate()) global.Forms.openBonus(); } },
        { label: 'مستند', sub: 'هوية، عقد، شهادة', icon: 'file-plus', run: function () { if (canMutate()) global.Forms.openDocument(); } }
      ];
      actions.forEach(function (a) {
        if (match(a.label + ' ' + a.sub)) items.push({ group: 'إجراءات', icon: a.icon, label: a.label, sub: a.sub, run: a.run });
      });
    }

    var emps = db.employees.filter(function (e) {
      return match(e.name) || match(e.jobTitle || '') || match(e.phone || '');
    }).slice(0, nq ? 8 : 5);
    emps.forEach(function (e) {
      items.push({
        group: 'الموظفون', icon: 'user', avatar: e, label: e.name,
        sub: (e.jobTitle || 'موظف') + (e.salary ? ' · ' + U.fmt(e.salary) + ' ر.س' : ''),
        side: 'ملف',
        run: function () { App.go('#/employee/' + encodeURIComponent(e.id) + '/overview'); }
      });
    });

    if (nq) {
      var docs = D.flattenDocs(db).filter(function (item) {
        return match(item.doc.title) || match(I.docType(item.doc.type).label) || match(item.emp.name);
      }).slice(0, 6);
      docs.forEach(function (item) {
        items.push({
          group: 'المستندات', icon: I.docType(item.doc.type).icon, label: item.doc.title,
          sub: item.emp.name + ' · ' + I.docType(item.doc.type).label,
          side: item.status.label,
          run: function () { global.Documents.preview(item.emp.id, item.doc.id); }
        });
      });
    }

    return items;
  }

  function renderCommand(q) {
    var results = U.$('cmdResults');
    if (!results) return;
    cmdItems = buildCommandItems(q);
    cmdIndex = 0;
    if (!cmdItems.length) {
      results.innerHTML = '<div class="cmd-empty">' + UI.icon('search', 22) + '<div style="margin-top:8px">لا نتائج مطابقة</div></div>';
      return;
    }
    var html = '';
    var lastGroup = '';
    cmdItems.forEach(function (item, i) {
      if (item.group !== lastGroup) {
        html += '<div class="cmd-group-label">' + U.esc(item.group) + '</div>';
        lastGroup = item.group;
      }
      var av = item.avatar ? UI.avatar(item.avatar, { size: 'xs' }) :
        '<span class="ci-ic">' + UI.icon(item.icon || 'chevron-left', 14) + '</span>';
      html += '<button type="button" class="cmd-item' + (i === 0 ? ' active' : '') + '" data-i="' + i + '">' +
        av +
        '<span class="ci-txt"><b>' + U.esc(item.label) + '</b><small>' + U.esc(item.sub || '') + '</small></span>' +
        (item.side ? '<span class="ci-side">' + U.esc(item.side) + '</span>' : '') +
      '</button>';
    });
    results.innerHTML = html;
    results.querySelectorAll('.cmd-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var item = cmdItems[Number(btn.getAttribute('data-i'))];
        closeCommand();
        if (item && item.run) item.run();
      });
    });
  }

  function setCmdActive(next) {
    if (!cmdItems.length) return;
    cmdIndex = (next + cmdItems.length) % cmdItems.length;
    U.$$('.cmd-item').forEach(function (el, i) {
      el.classList.toggle('active', i === cmdIndex);
      if (i === cmdIndex && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function onCommandKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); closeCommand(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setCmdActive(cmdIndex + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setCmdActive(cmdIndex - 1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      var item = cmdItems[cmdIndex];
      if (item) {
        closeCommand();
        if (item.run) item.run();
      }
    }
  }

  function openAddSheet() {
    var items = [
      { label: 'موظف جديد', sub: 'إضافة إلى الفريق', icon: 'users-plus', tone: 'accent', run: function () { global.Forms.openEmployee(); } },
      { label: 'شهر راتب', sub: 'مستحق شهري', icon: 'calendar-plus', tone: 'due', run: function () { global.Forms.openDue(); } },
      { label: 'سلفة', sub: 'تُخصم من الشهر', icon: 'wallet', tone: 'adv', run: function () { global.Forms.openAdvance(); } },
      { label: 'تسجيل دفعة', sub: 'دفعة من الراتب', icon: 'cash', tone: 'paid', run: function () { global.Forms.openPay(); } },
      { label: 'خصم وجبة', sub: 'مع نسبة خصم الموظف', icon: 'utensils', tone: 'due', run: function () { global.Forms.openMeal(); } },
      { label: 'مخالفة بصمة', sub: 'خصم عن يوم', icon: 'fingerprint', tone: 'accent', run: function () { global.Forms.openViolation(); } },
      { label: 'جزاء', sub: 'خصم إضافي', icon: 'alert', tone: 'due', run: function () { global.Forms.openPenalty(); } },
      { label: 'مكافأة', sub: 'إضافة رصيد', icon: 'award', tone: 'paid', run: function () { global.Forms.openBonus(); } },
      { label: 'مستند', sub: 'هوية، عقد، شهادة', icon: 'file-plus', tone: 'info', run: function () { global.Forms.openDocument(); } }
    ];
    var body = '<div class="as-grid">' + items.map(function (it, i) {
      return '<button type="button" class="as-item ' + it.tone + '" data-as="' + i + '" data-mutate>' +
        '<span class="as-ic">' + UI.icon(it.icon, 16) + '</span>' +
        '<span class="as-txt"><b>' + U.esc(it.label) + '</b><small>' + U.esc(it.sub) + '</small></span>' +
        '<span class="as-arrow">' + UI.icon('chevron-left', 13) + '</span>' +
      '</button>';
    }).join('') + '</div>';
    var overlay = UI.modal({
      title: 'إضافة إلى النظام',
      sub: 'كل ما تحتاجه لإضافة معلومة لموظف — من مكان واحد.',
      size: 'narrow',
      body: body
    });
    overlay.querySelectorAll('[data-as]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var it = items[Number(btn.getAttribute('data-as'))];
        UI.closeModal();
        setTimeout(function () { if (it) it.run(); }, 180);
      });
    });
  }

  function parseRoute() {
    var raw = (location.hash || '#/overview').replace(/^#\/?/, '');
    var parts = raw.split('/').filter(Boolean);
    if (!parts.length) return { name: 'overview', key: 'overview' };
    if (parts[0] === 'employee') {
      return { name: 'employee', id: decodeURIComponent(parts[1] || ''), tab: parts[2] || 'overview', key: 'employee/' + (parts[1] || '') + '/' + (parts[2] || 'overview') };
    }
    var allowed = { overview: 1, roster: 1, org: 1, attendance: 1, documents: 1, reports: 1, quickprint: 1 };
    if (allowed[parts[0]]) return { name: parts[0], key: parts[0] };
    return { name: 'overview', key: 'overview' };
  }

  function renderRoute() {
    var route = parseRoute();
    state.route = route;
    refreshPeriods();
    closePeriodPopover();

    var view = U.$('view');
    if (!view) return;
    var db = S.getDB();
    var ctx = { period: state.period, periods: state.periods, state: state, db: db };

    if (route.name === 'overview' && global.Dashboard) global.Dashboard.render(view, ctx);
    else if (route.name === 'roster' && global.Roster) global.Roster.render(view, ctx);
    else if (route.name === 'org' && global.Org) global.Org.render(view, ctx);
    else if (route.name === 'attendance' && global.Attendance) global.Attendance.render(view, ctx);
    else if (route.name === 'documents' && global.Documents) global.Documents.render(view, ctx);
    else if (route.name === 'reports' && global.Reports) global.Reports.render(view, ctx);
    else if (route.name === 'quickprint' && global.QuickPrint) global.QuickPrint.render(view, ctx);
    else if (route.name === 'employee' && global.Profile) global.Profile.render(view, ctx, route);
    else view.innerHTML = UI.emptyState('sparkles', 'الصفحة غير موجودة', 'جرّب العودة إلى النظرة العامة.');

    updateTopbar(route);
    updateNav(route);
    UI.hydrateIcons(view);
    UI.countAll(view);

    if (route.key !== lastRouteKey) {
      lastRouteKey = route.key;
      try { global.scrollTo({ top: 0, behavior: U.prefersReduced() ? 'auto' : 'smooth' }); } catch (e) { global.scrollTo(0, 0); }
    }
  }

  function refresh(opts) {
    opts = opts || {};
    var active = document.activeElement;
    var activeId = active && active.id ? active.id : null;
    var selStart = null, selEnd = null;
    if (active && activeId && typeof active.selectionStart === 'number') {
      try { selStart = active.selectionStart; selEnd = active.selectionEnd; } catch (e) { }
    }
    var scrollY = global.scrollY || 0;
    refreshPeriods();
    renderRoute();
    if (activeId) {
      var again = document.getElementById(activeId);
      if (again) {
        try {
          again.focus({ preventScroll: true });
          if (selStart != null && typeof again.setSelectionRange === 'function') {
            again.setSelectionRange(selStart, selEnd);
          }
        } catch (e) { }
      }
    }
    if (opts.scroll === false) {
      try { global.scrollTo({ top: scrollY, behavior: 'auto' }); } catch (e) { }
    }
    var pulseId = opts.pulse || null;
    if (pulseId) {
      setTimeout(function () {
        var card = document.querySelector('.emp-card[data-emp="' + pulseId + '"]');
        if (card) U.flash(card);
      }, 80);
    }
  }

  function go(hash) {
    if (!hash) hash = '#/overview';
    if (location.hash === hash) renderRoute();
    else location.hash = hash;
  }

  function wireShell() {
    if (shellWired) return;
    shellWired = true;

    var add = U.$('addBtn');
    if (add) add.addEventListener('click', function () { if (canMutate()) openAddSheet(); });
    var sideAdd = U.$('sideAddBtn');
    if (sideAdd) sideAdd.addEventListener('click', function () { if (canMutate()) openAddSheet(); });
    var fabAdd = U.$('fabAdd');
    if (fabAdd) fabAdd.addEventListener('click', function () { if (canMutate()) openAddSheet(); });

    ['searchBtn', 'sideSearchBtn', 'mobileSearchBtn'].forEach(function (id) {
      var el = U.$(id);
      if (el) el.addEventListener('click', openCommand);
    });

    var periodBtn = U.$('periodBtn');
    if (periodBtn) periodBtn.addEventListener('click', togglePeriodPopover);

    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      var typing = /INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        openCommand();
        return;
      }
      if (e.key === 'Escape') {
        closePeriodPopover();
        if (cmdOpen) closeCommand();
        return;
      }
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          if (canMutate()) openAddSheet();
        }
        if (e.key === '/') {
          var s = U.$('rosterSearch');
          if (s) { e.preventDefault(); s.focus(); }
        }
      }
    });

    global.addEventListener('hashchange', function () {
      var route = parseRoute();
      if (route.name !== 'employee') closePeriodPopover();
      renderRoute();
    });

    global.addEventListener('storage', function (e) {
      if (e.key && e.key.indexOf('rafedain_') === 0 && e.key !== 'rafedain_theme') {
        if (global.App) App.refresh({ scroll: false });
      }
    });
  }

  function enter() {
    wireShell();
    refreshPeriods();
    if (!location.hash) {
      try { history.replaceState(null, '', location.pathname + location.search + '#/overview'); } catch (e) { location.hash = '#/overview'; }
    }
    renderRoute();
    hideSplash();
    var chip = U.$('demoChip');
    if (chip) chip.classList.toggle('hidden', !S.isDemo());
  }

  function installErrorCatcher() {
    var shown = false;
    global.addEventListener('error', function (e) {
      console.error('APP ERROR:', e.message, e.filename, e.lineno + ':' + e.colno, e.error);
      if (!shown && document.readyState === 'complete') {
        shown = true;
        U.toast('حدث خطأ غير متوقع — تم تسجيل التفاصيل', 'err');
      }
    });
    global.addEventListener('unhandledrejection', function (e) {
      console.error('UNHANDLED:', e.reason);
    });
  }

  async function boot() {
    installErrorCatcher();
    global.Theme.init();
    UI.hydrateIcons(document);
    UI.initTooltip();
    global.Auth.wire();
    wireShell();
    installViewerGuard();

    if (S.getSession()) showSplash();

    var ok = await S.init();
    if (!ok) {
      hideSplash();
      global.Auth.showLogin('تعذّر الاتصال بالخادم. تحقّق من الشبكة ثم أعد المحاولة.');
      return;
    }
    if (S.isDemo()) {
      var as = U.getParam('as');
      if (as) {
        var u = S.getDB().users.filter(function (x) { return x.username === as; })[0];
        if (u) S.setSession(u.username);
      }
    }
    var had = global.Auth.autoLoginIfSessionExists();
    if (!had) {
      hideSplash();
      global.Auth.showLogin();
    }
  }

  var App = {
    boot: boot,
    enter: enter,
    refresh: refresh,
    go: go,
    render: renderRoute,
    openAddSheet: openAddSheet,
    openCommand: openCommand,
    canMutate: canMutate,
    currentPeriod: function () { return state.period; },
    currentPeriods: function () { return state.periods; },
    state: state,
    setPeriod: function (p) { setPeriod(p); }
  };

  global.App = App;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);