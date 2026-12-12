/* attendance.js — team-wide heatmap, per-employee breakdown, day-click detail. */
(function (global) {
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;
  var D = global.Domain;
  var UI = global.UI;

  function render(view, ctx) {
    var db = ctx.db;
    var period = ctx.period;
    var summary = D.attendanceSummary(db, period);
    var dim = new Date(period.year, period.month, 0).getDate();
    var now = new Date();
    var isCurrentMonth = now.getFullYear() === period.year && now.getMonth() + 1 === period.month;

    var html = '<div class="att-stats">' +
      '<div class="att-stat due"><div class="as-lbl">' + UI.icon('fingerprint', 12) + ' إجمالي المخالفات</div>' +
        '<div class="as-val"><span class="v" data-count="' + summary.violations + '" data-decimals="0">0</span></div></div>' +
      '<div class="att-stat brand"><div class="as-lbl">' + UI.icon('receipt', 12) + ' مجموع الخصم</div>' +
        '<div class="as-val"><span class="v" data-count="' + summary.total + '">0</span><span class="u">ر.س</span></div></div>' +
      '<div class="att-stat adv"><div class="as-lbl">' + UI.icon('users', 12) + ' موظفون متأثرون</div>' +
        '<div class="as-val"><span class="v" data-count="' + summary.employees + '" data-decimals="0">0</span></div></div>' +
      '<div class="att-stat"><div class="as-lbl">' + UI.icon('calendar-x', 12) + ' أكثر يوم</div>' +
        '<div class="as-val"><span class="v" style="font-size:16px">' + (summary.worstDay ? 'يوم ' + summary.worstDay.day : '—') + '</span></div></div>' +
    '</div>';

    html += '<div class="att-grid">' +
      '<div class="att-col">' + heatmap(db, period, summary, dim, isCurrentMonth) + '</div>' +
      '<div class="att-col">' + topOffenders(summary) + dayDistribution(summary, dim) + '</div>' +
    '</div>';

    view.innerHTML = html;
    wire(view, db, period);
  }

  function heatmap(db, period, summary, dim, isCurrentMonth) {
    var today = isCurrentMonth ? new Date().getDate() : 0;
    var weekend = { 5: true };

    var header = '';
    for (var d = 1; d <= dim; d++) {
      var dow = new Date(period.year, period.month - 1, d).getDay();
      header += '<div class="heat-dow' + (weekend[dow] ? ' weekend' : '') + '">' + d + '</div>';
    }

    var rows = '';
    var employeesInPeriod = db.employees.filter(function (emp) {
      return !!D.findDue(emp, period);
    });

    employeesInPeriod.forEach(function (emp) {
      var due = D.findDue(emp, period);
      var att = due.attendance || {};
      var total = 0;
      for (var k in att) if (att[k] && att[k].rebate > 0) total += Number(att[k].rebate) || 0;

      var cells = '';
      for (var day = 1; day <= dim; day++) {
        var rec = att[day];
        var cls = 'hc';
        if (rec && rec.rebate > 0) {
          cls += ' s' + D.severity(rec.rebate);
        }
        if (day === today) cls += ' today';
        if (isCurrentMonth && day > today) cls += ' future';
        cells += '<div class="' + cls + '" data-day="' + day + '" title="' + U.esc(emp.name + ' — يوم ' + day + (rec && rec.rebate > 0 ? ' — خصم ' + U.fmt(rec.rebate) + ' ر.س' : '')) + '"></div>';
      }

      rows += '<div class="heat-name" data-emp="' + emp.id + '" title="' + U.esc(emp.name) + '">' +
        UI.avatar(emp, { size: 'xs' }) +
        '<span class="hn-txt">' + U.esc(emp.name) + '</span>' +
        (total > 0 ? '<span class="hn-sum">−' + U.fmt(total) + '</span>' : '') +
      '</div>' + cells;
    });

    if (!employeesInPeriod.length) {
      rows = '<div style="grid-column:1/-1;padding:24px;text-align:center;color:var(--ink-3);font-size:11px">لا يوجد موظفون مسجّلون لهذه الفترة</div>';
    }

    return '<section class="card heat-card">' +
      '<div class="heat-head">' +
        '<div><div class="card-title">خريطة الحضور — ' + I.monthName(period.month) + ' ' + period.year + '</div>' +
        '<div class="card-sub">كل مربع = يوم. اضغط مربعاً لعرض التفاصيل.</div></div>' +
        '<div><button class="btn sm" type="button" data-add-violation data-mutate>' + UI.icon('plus', 13) + ' مخالفة</button></div>' +
      '</div>' +
      '<div class="heat-scroll">' +
        '<div class="heat-grid" style="--days:' + dim + '">' +
          '<div class="heat-name" style="background:transparent;cursor:default"></div>' +
          header + rows +
        '</div>' +
      '</div>' +
      '<div class="heat-legend">' +
        '<span class="hl"><span class="sw" style="background:var(--surface-2)"></span> حاضر</span>' +
        '<span class="hl"><span class="sw" style="background:var(--adv-soft);border:1px solid var(--adv-line)"></span> 1–2 ر.س</span>' +
        '<span class="hl"><span class="sw" style="background:var(--adv)"></span> 3–5</span>' +
        '<span class="hl"><span class="sw" style="background:var(--due)"></span> 6–9</span>' +
        '<span class="hl"><span class="sw" style="background:var(--brand-3)"></span> 10+</span>' +
      '</div>' +
    '</section>';
  }

  function topOffenders(summary) {
    var rows = summary.rows.slice(0, 6);
    var html = '<section class="card split-card">' +
      '<div class="card-head"><div><div class="card-title">الأكثر مخالفات</div><div class="card-sub">حسب مبلغ الخصم</div></div></div>';
    if (!rows.length) {
      html += '<div style="padding:20px;text-align:center;color:var(--paid);font-size:11px;font-weight:600">' +
        UI.icon('check-circle', 20) + '<div style="margin-top:6px">لا مخالفات — الفريق ممتاز</div></div>';
    } else {
      html += '<div class="rank-list">';
      rows.forEach(function (r, i) {
        html += '<div class="rank-row" data-emp="' + r.emp.id + '">' +
          '<span class="rr-n">' + (i + 1) + '</span>' +
          UI.avatar(r.emp, { size: 'xs' }) +
          '<div class="rr-body"><div class="rr-name">' + U.esc(r.emp.name) + '</div>' +
          '<div class="rr-sub">' + r.count + ' ' + I.plural(r.count, 'مخالفة', 'مخالفتان', 'مخالفات', 'مخالفة') + '</div></div>' +
          '<div class="rr-val">' + U.fmt(r.total) + '</div>' +
        '</div>';
      });
      html += '</div>';
    }
    html += '</section>';
    return html;
  }

  function dayDistribution(summary) {
    var max = 0;
    Object.keys(summary.byDay).forEach(function (d) { if (summary.byDay[d] > max) max = summary.byDay[d]; });
    var rows = Object.keys(summary.byDay).map(function (day) {
      return { day: Number(day), total: summary.byDay[day] };
    }).sort(function (a, b) { return a.day - b.day; }).slice(0, 10);

    var html = '<section class="card split-card">' +
      '<div class="card-head"><div><div class="card-title">توزيع الأيام</div><div class="card-sub">أيام فيها مخالفات</div></div></div>';
    if (!rows.length) {
      html += '<div style="padding:20px;text-align:center;color:var(--ink-3);font-size:11px">لا بيانات</div>';
    } else {
      html += '<div class="day-list">';
      rows.forEach(function (r) {
        var w = max ? (r.total / max) * 100 : 0;
        html += '<div class="day-row">' +
          '<span class="dr-day">' + r.day + '</span>' +
          '<div class="dr-bar"><i style="width:' + w + '%"></i></div>' +
          '<span class="dr-val">' + U.fmt(r.total) + '</span>' +
        '</div>';
      });
      html += '</div>';
    }
    html += '</section>';
    return html;
  }

  function wire(view, db, period) {
    view.onclick = function (e) {
      var add = e.target.closest('[data-add-violation]');
      if (add) {
        if (global.App.canMutate()) global.Forms.openViolation();
        return;
      }

      var empRow = e.target.closest('[data-emp]');
      if (empRow && !e.target.closest('.hc')) {
        var empId = empRow.getAttribute('data-emp');
        if (empId) global.App.go('#/employee/' + encodeURIComponent(empId) + '/attendance');
        return;
      }

      var cell = e.target.closest('.hc');
      if (cell) {
        var gridKids = Array.prototype.slice.call(cell.parentNode.children);
        var cellIdx = gridKids.indexOf(cell);
        var rowStart = -1;
        for (var i = cellIdx; i >= 0; i--) {
          if (gridKids[i].classList && gridKids[i].classList.contains('heat-name') && gridKids[i].hasAttribute('data-emp')) {
            rowStart = i;
            break;
          }
        }
        if (rowStart < 0) return;
        var empId2 = gridKids[rowStart].getAttribute('data-emp');
        var emp = db.employees.find(function (x) { return x.id === empId2; });
        if (!emp) return;
        var day = Number(cell.getAttribute('data-day'));
        openDayDetail(emp, period, day);
      }
    };
  }

  function openDayDetail(emp, period, day) {
    var due = D.findDue(emp, period);
    if (!due) return;
    var rec = due.attendance && due.attendance[day];
    var dateObj = new Date(period.year, period.month - 1, day);

    var info = rec
      ? '<div class="day-detail">' +
          '<div class="dd-row"><span class="k">النوع</span><b>' + I.kind(rec.kind).label + '</b></div>' +
          '<div class="dd-row"><span class="k">الخصم</span><b style="color:var(--due)">' + U.fmt(rec.rebate) + ' ر.س</b></div>' +
          '<div class="dd-row"><span class="k">سجّلها</span><b>' + U.esc(S.userDisplay(rec.recordedBy) || rec.recordedBy || '—') + '</b></div>' +
          '<div class="dd-row"><span class="k">التاريخ</span><b>' + U.shortDate(rec.recordedAt) + '</b></div>' +
        '</div>'
      : '<div class="day-detail">' +
          '<div class="dd-row"><span class="k">الحالة</span><b style="color:var(--paid)">حاضر</b></div>' +
          '<div class="dd-row"><span class="k">التاريخ</span><b>' + I.dowName(dateObj.getDay()) + '، ' + day + ' ' + I.monthName(period.month) + ' ' + period.year + '</b></div>' +
        '</div>';

    var proofHtml = rec && rec.proofId
      ? '<div style="text-align:center;margin-bottom:12px"><img src="' + S.proofUrl(rec.proofId) + '" style="max-width:100%;max-height:40vh;border-radius:10px" /></div>'
      : '';

    UI.modal({
      title: emp.name + ' — يوم ' + day,
      sub: I.dowName(dateObj.getDay()) + '، ' + I.monthName(period.month) + ' ' + period.year,
      size: 'narrow',
      body: proofHtml + info,
      foot:
        '<button class="btn" data-close-modal>إغلاق</button>' +
        (rec
          ? '<button class="btn danger" type="button" data-remove>' + UI.icon('trash', 14) + ' حذف المخالفة</button>' +
            '<button class="btn" type="button" data-edit>' + UI.icon('edit', 14) + ' تعديل</button>'
          : '<button class="btn primary" type="button" data-add>' + UI.icon('plus', 14) + ' تسجيل مخالفة</button>'),
      onMount: function (ov) {
        var add = ov.querySelector('[data-add]');
        if (add) add.addEventListener('click', function () {
          UI.closeModal();
          setTimeout(function () { if (global.App.canMutate()) global.Forms.openViolation(emp.id, due.id); }, 220);
        });
        var edit = ov.querySelector('[data-edit]');
        if (edit) edit.addEventListener('click', function () {
          UI.closeModal();
          setTimeout(function () { if (global.App.canMutate()) global.Forms.openViolation(emp.id, due.id); }, 220);
        });
        var del = ov.querySelector('[data-remove]');
        if (del) del.addEventListener('click', function () {
          if (!global.App.canMutate()) return;
          UI.closeModal();
          setTimeout(function () {
            UI.confirmAction({
              title: 'حذف المخالفة',
              headline: 'حذف مخالفة يوم ' + day + '؟',
              onConfirm: function () {
                return U.withSaveFeedback('تم الحذف', async function () {
                  if (due.attendance) delete due.attendance[day];
                  await S.persist();
                  global.App.refresh();
                });
              }
            });
          }, 240);
        });
      }
    });
  }

  global.Attendance = { render: render };
})(window);