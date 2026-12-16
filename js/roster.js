/* roster.js — the team, each card a small world. */
(function (global) {
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;
  var D = global.Domain;
  var UI = global.UI;
  var C = global.Charts;

  function norm(s) {
    return String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
  }

  function buildRows(db, period) {
    return db.employees.map(function (emp) {
      var due = D.findDue(emp, period);
      var rem = due ? D.dueRem(due) : 0;
      var amount = due ? Number(due.amount) || 0 : 0;
      var paid = due ? Number(due.paidAmount) || 0 : 0;
      var adv = due ? D.advSum(due) : 0;
      var coverage = due ? D.coverageOf(due) : 0;
      var v = due ? D.monthViolations(due) : { count: 0, total: 0 };
      return {
        emp: emp, due: due, remaining: rem, amount: amount, paid: paid, adv: adv,
        coverage: coverage, status: D.statusOf(emp, period),
        violations: v.count, violationTotal: v.total,
        active: D.isActive(emp)
      };
    });
  }

  function applyFilters(rows, rs) {
    var q = norm(rs.q);
    var filter = rs.filter || 'all';
    var list = rows.filter(function (r) {
      if (q) {
        var hay = norm(r.emp.name + ' ' + (r.emp.jobTitle || '') + ' ' + (r.emp.phone || ''));
        if (hay.indexOf(q) < 0) return false;
      }
      if (filter === 'due') return r.remaining > 0.004;
      if (filter === 'cleared') return !!r.due && r.remaining <= 0.004;
      if (filter === 'partial') return r.paid > 0 && r.remaining > 0.004;
      if (filter === 'adv') return r.adv > 0;
      if (filter === 'stopped') return !r.active;
      if (filter === 'active') return r.active;
      return true;
    });
    var sort = rs.sort || 'salary';
    list.sort(function (a, b) {
      if (sort === 'remaining') return b.remaining - a.remaining;
      if (sort === 'name') return a.emp.name.localeCompare(b.emp.name, 'ar');
      if (sort === 'coverage') return a.coverage - b.coverage;
      return (Number(b.emp.salary) || 0) - (Number(a.emp.salary) || 0);
    });
    return list;
  }

  function card(r, i) {
    var emp = r.emp;
    var due = r.due;
    var status = r.status;
    var pct = Math.round(r.coverage);
    var rem = r.remaining;
    var active = r.active;
    var statusDot = !active ? 'stopped'
                  : status === 'paid' ? 'paid'
                  : status === 'partial' ? 'partial'
                  : status === 'none' ? ''
                  : 'due';
    var job = emp.jobTitle ? '<span>' + U.esc(emp.jobTitle) + '</span><span class="dot-sep"></span>' : '';

    var center = due
      ? '<div class="rc-pct">' + pct + '<small>%</small></div><div class="rc-lbl">مغطّى</div>'
      : '<div class="rc-pct" style="color:var(--ink-4)">—</div><div class="rc-lbl">لا مستحق</div>';

    var ribbon = '';
    if (due) {
      ribbon = C.ribbon(due) +
        '<div class="ribbon-caption">' +
          (r.violations
            ? '<span class="rc-warn">' + UI.icon('alert', 10) + ' ' + r.violations + ' ' + I.plural(r.violations, 'مخالفة', 'مخالفتان', 'مخالفات', 'مخالفة') + ' · ' + U.fmt(r.violationTotal) + ' ر.س</span>'
            : '<span class="rc-ok">' + UI.icon('check-circle', 10) + ' لا مخالفات بصمة</span>') +
          '<span>' + new Date(due.year, due.month, 0).getDate() + ' يوماً</span>' +
        '</div>';
    } else {
      ribbon = '<div class="ribbon" aria-hidden="true">' + new Array(31).fill('<i class="future"></i>').join('') + '</div>' +
        '<div class="ribbon-caption"><span style="color:var(--ink-4)">لم يُسجّل مستحق لهذه الفترة</span><span>—</span></div>';
    }

    var quick = '';
    if (!active) {
      quick = '<span class="quick-btn" style="color:var(--due);cursor:default">' + UI.icon('alert', 12) + ' موقوف عن العمل</span>';
    } else if (!due) {
      quick = '<button class="quick-btn" type="button" data-due="' + U.esc(emp.id) + '" data-mutate>' + UI.icon('plus', 12) + ' إضافة شهر</button>';
    } else if (rem > 0.004) {
      quick = '<button class="quick-btn pay" type="button" data-pay="' + U.esc(emp.id) + '" data-mutate>' + UI.icon('cash', 12) + ' دفعة</button>' +
        '<button class="quick-btn adv" type="button" data-adv="' + U.esc(emp.id) + '" data-mutate>' + UI.icon('wallet', 12) + ' سلفة</button>';
    } else {
      quick = '<span class="quick-btn" style="color:var(--paid);cursor:default">' + UI.icon('check-circle', 12) + ' مسدّد</span>';
    }

    var stoppedBadge = !active
      ? '<span class="badge stopped">موقوف</span>'
      : '';

    var stoppedNote = '';
    if (!active) {
      var info = D.stoppedInfo(emp);
      if (info) {
        stoppedNote = '<div class="stopped-note">' + UI.icon('alert', 11) +
          ' موقوف منذ ' + U.shortDate(info.date) + (info.reason ? ' · ' + U.esc(info.reason) : '') +
        '</div>';
      }
    }

    return '<article class="emp-card' + (!active ? ' stopped' : '') + '" data-emp="' + U.esc(emp.id) + '" style="--i:' + Math.min(i, 12) + '" tabindex="0" role="button" aria-label="ملف ' + U.esc(emp.name) + '">' +
      '<div class="emp-top">' +
        '<div class="emp-avatar-wrap">' + UI.avatar(emp) + '<span class="status-dot ' + statusDot + '"></span></div>' +
        '<div class="emp-id-text">' +
          '<div class="emp-name" title="' + U.esc(emp.name) + '">' + U.esc(emp.name) + ' ' + stoppedBadge + '</div>' +
          '<div class="emp-sub">' + job + UI.sponsor(emp) + '</div>' +
        '</div>' +
        '<div class="emp-status-pill">' + UI.statusPill(status) + '</div>' +
      '</div>' +
      stoppedNote +
      '<div class="emp-mid">' +
        '<div class="emp-ring">' +
          C.ring(r.coverage, { size: 66, stroke: 5, from: 'var(--paid)', to: 'var(--paid-2)' }) +
          '<div class="ring-center">' + center + '</div>' +
        '</div>' +
        '<div class="emp-money">' +
          '<div class="em-lbl">' + (due ? (rem > 0.004 ? 'المتبقي' : 'مغطّى بالكامل') : 'الراتب الشهري') + '</div>' +
          '<div class="em-val"><span class="v ' + (due && rem > 0.004 ? 'due' : due ? 'paid' : '') + '">' +
            (due ? U.fmt(rem) : U.fmt(emp.salary)) + '</span><span class="u">ر.س</span></div>' +
          '<div class="em-note">' +
            (due
              ? 'من ' + U.fmt(r.amount) + ' ر.س · ' + (r.adv ? 'سلف ' + U.fmt(r.adv) : 'بدون سلف')
              : 'لم يُضف مستحق لهذا الشهر بعد') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="emp-ribbon">' + ribbon + '</div>' +
      '<div class="emp-foot">' +
        '<div class="emp-quick">' + quick + '</div>' +
        '<span class="emp-open">الملف ' + UI.icon('chevron-left', 12) + '</span>' +
      '</div>' +
    '</article>';
  }

  function emptyFiltered() {
    return '<div class="empty" style="grid-column:1/-1">' +
      '<div class="empty-ic">' + UI.icon('search', 24) + '</div>' +
      '<b>لا نتائج مطابقة</b>' +
      '<span>جرّب اسماً آخر أو أعد ضبط الفلاتر.</span>' +
      '<button class="btn sm" type="button" data-clear>عرض كل الفريق</button>' +
    '</div>';
  }

  function render(view, ctx) {
    var db = ctx.db;
    var period = ctx.period;
    var rows = buildRows(db, period);

    if (!db.employees.length) {
      view.innerHTML = '<div class="roster">' +
        '<div class="roster-meta"><span>الفريق</span><span>' + U.esc(period.label) + '</span></div>' +
        UI.emptyState('users', 'الفريق فارغ', 'أضف أول موظف لتبدأ رحلة الرواتب والحضور والمستندات.',
          '<button class="btn primary" type="button" data-add-emp data-mutate>' + UI.icon('users-plus', 16) + ' إضافة موظف</button>') +
      '</div>';
      view.onclick = function (e) {
        if (e.target.closest('[data-add-emp]')) {
          if (global.App.canMutate()) global.Forms.openEmployee();
        }
      };
      return;
    }

    var counts = {
      all: rows.length,
      due: rows.filter(function (r) { return r.active && r.remaining > 0.004; }).length,
      cleared: rows.filter(function (r) { return r.active && r.due && r.remaining <= 0.004; }).length,
      partial: rows.filter(function (r) { return r.active && r.paid > 0 && r.remaining > 0.004; }).length,
      adv: rows.filter(function (r) { return r.active && r.adv > 0; }).length,
      stopped: rows.filter(function (r) { return !r.active; }).length
    };

    var rs = global.App.state.roster;
    var html = '<div class="roster">' +
      '<div class="roster-toolbar">' +
        '<div class="rt-search">' + UI.icon('search', 15) +
          '<input id="rosterSearch" type="search" placeholder="ابحث بالاسم أو الوظيفة أو الجوال…" value="' + U.esc(rs.q) + '" autocomplete="off" />' +
          '<button class="rt-clear' + (rs.q ? '' : ' hidden') + '" type="button" data-clear-search aria-label="مسح البحث">' + UI.icon('x', 12) + '</button>' +
        '</div>' +
        '<div class="filter-chips" role="group" aria-label="تصفية الفريق">' +
          chip('all', 'الكل', counts.all, rs.filter) +
          chip('due', 'عليهم مستحق', counts.due, rs.filter) +
          chip('partial', 'دفع جزئي', counts.partial, rs.filter) +
          chip('cleared', 'مسدد', counts.cleared, rs.filter) +
          chip('adv', 'سلف', counts.adv, rs.filter) +
          (counts.stopped ? chip('stopped', 'موقوفون', counts.stopped, rs.filter) : '') +
        '</div>' +
        '<select class="rt-sort" id="rosterSort" aria-label="ترتيب الفريق">' +
          option('salary', 'الأعلى راتباً', rs.sort) +
          option('remaining', 'الأكثر متبقياً', rs.sort) +
          option('coverage', 'الأقل تغطية', rs.sort) +
          option('name', 'الاسم أبجدياً', rs.sort) +
        '</select>' +
        '<button class="btn sm" type="button" id="bulkDueBtn" data-mutate>' + UI.icon('calendar-plus', 14) + ' شهر للجميع</button>' +
      '</div>' +
      '<div class="roster-meta" id="rosterMeta">' +
        '<span id="rosterCount">—</span>' +
        '<span id="rosterSum">—</span>' +
      '</div>' +
      '<div class="roster-grid" id="rosterGrid"></div>' +
    '</div>';

    view.innerHTML = html;
    var grid = U.$('rosterGrid', view);
    var search = U.$('rosterSearch', view);
    var sort = U.$('rosterSort', view);
    var metaCount = U.$('rosterCount', view);
    var metaSum = U.$('rosterSum', view);
    var clearSearch = view.querySelector('[data-clear-search]');
    var bulkBtn = U.$('bulkDueBtn', view);
    var firstPaint = true;

    function paint(animate) {
      var list = applyFilters(rows, global.App.state.roster);
      var sum = list.reduce(function (a, r) { return a + r.remaining; }, 0);
      var draw = function () {
        grid.innerHTML = list.length ? list.map(card).join('') : emptyFiltered();
        if (!firstPaint) grid.classList.add('no-enter');
        firstPaint = false;
      };
      if (animate && !U.prefersReduced()) UI.flip(grid, '.emp-card', draw);
      else draw();

      metaCount.innerHTML = 'يعرض <b>' + list.length + '</b> من <b>' + rows.length + '</b> · ' + U.esc(period.label);
      metaSum.innerHTML = 'إجمالي المتبقي <b style="color:var(--due)">' + U.fmt(sum) + ' ر.س</b>';

      U.$$('.fchip', view).forEach(function (b) {
        var on = b.getAttribute('data-filter') === global.App.state.roster.filter;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (clearSearch) clearSearch.classList.toggle('hidden', !global.App.state.roster.q);
      UI.hydrateIcons(grid);
    }

    paint(false);

    if (search) {
      search.addEventListener('input', U.debounce(function () {
        global.App.state.roster.q = search.value;
        paint(false);
      }, 90));
    }
    if (sort) {
      sort.addEventListener('change', function () {
        global.App.state.roster.sort = sort.value;
        paint(true);
      });
    }
    view.querySelectorAll('.fchip').forEach(function (b) {
      b.addEventListener('click', function () {
        global.App.state.roster.filter = b.getAttribute('data-filter');
        paint(true);
      });
    });
    if (clearSearch) {
      clearSearch.addEventListener('click', function () {
        global.App.state.roster.q = '';
        if (search) { search.value = ''; search.focus(); }
        paint(false);
      });
    }
    if (bulkBtn) {
      bulkBtn.addEventListener('click', function () {
        if (global.App.canMutate()) global.Forms.openBulkDue();
      });
    }

    view.onclick = function (e) {
      var clear = e.target.closest('[data-clear]');
      if (clear) {
        global.App.state.roster.filter = 'all';
        global.App.state.roster.q = '';
        if (search) search.value = '';
        paint(true);
        return;
      }
      var btn = e.target.closest('button');
      if (btn) {
        if (btn.hasAttribute('data-pay')) {
          if (global.App.canMutate()) global.Forms.openPay(btn.getAttribute('data-pay'));
          return;
        }
        if (btn.hasAttribute('data-adv')) {
          if (global.App.canMutate()) global.Forms.openAdvance(btn.getAttribute('data-adv'));
          return;
        }
        if (btn.hasAttribute('data-due')) {
          if (global.App.canMutate()) global.Forms.openDue(btn.getAttribute('data-due'));
          return;
        }
        if (btn.hasAttribute('data-add-emp')) {
          if (global.App.canMutate()) global.Forms.openEmployee();
          return;
        }
        return;
      }
      var cardEl = e.target.closest('.emp-card');
      if (cardEl) {
        global.App.go('#/employee/' + encodeURIComponent(cardEl.getAttribute('data-emp')) + '/overview');
      }
    };

    view.onkeydown = function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var cardEl = e.target.closest('.emp-card');
      if (!cardEl) return;
      if (e.target.closest('button')) return;
      e.preventDefault();
      global.App.go('#/employee/' + encodeURIComponent(cardEl.getAttribute('data-emp')) + '/overview');
    };
  }

  function chip(key, label, n, active) {
    return '<button class="fchip' + (active === key ? ' active' : '') + '" type="button" data-filter="' + key + '" aria-pressed="' + (active === key) + '">' +
      U.esc(label) + ' <span class="fc-n">' + n + '</span></button>';
  }
  function option(value, label, active) {
    return '<option value="' + value + '"' + (active === value ? ' selected' : '') + '>' + U.esc(label) + '</option>';
  }

  global.Roster = { render: render, buildRows: buildRows };
})(window);