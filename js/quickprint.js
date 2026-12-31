/* quickprint.js — one-page printable list of remaining salaries for a month. */
(function (global) {
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;
  var D = global.Domain;
  var UI = global.UI;

  var state = { periodKey: null, empIds: null, mode: 'remaining' };

  function render(view, ctx) {
    var db = ctx.db;
    var periods = ctx.periods.length ? ctx.periods : [ctx.period];
    if (!state.periodKey || !periods.some(function (p) { return p.key === state.periodKey; })) {
      state.periodKey = ctx.period.key;
    }
    var period = periods.filter(function (p) { return p.key === state.periodKey; })[0] || ctx.period;
    var emps = db.employees.filter(function (e) { return D.isActive(e); })
      .sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); });
    var selected = state.empIds == null ? emps.map(function (e) { return e.id; }) : state.empIds;

    var html = '<div class="qp">';

    html += '<div class="card qp-controls no-print">' +
      '<div class="field"><label>الشهر</label>' +
        '<select class="input" id="qpPeriod">' +
          periods.map(function (p) {
            return '<option value="' + U.esc(p.key) + '"' + (p.key === period.key ? ' selected' : '') + '>' + U.esc(p.label) + '</option>';
          }).join('') +
        '</select>' +
      '</div>' +
      '<div class="field"><label>الوضع</label>' +
        '<select class="input" id="qpMode">' +
          '<option value="remaining"' + (state.mode === 'remaining' ? ' selected' : '') + '>المتبقي فقط (غير المسدّدين)</option>' +
          '<option value="all"' + (state.mode === 'all' ? ' selected' : '') + '>الكل (مع حالة السداد)</option>' +
        '</select>' +
      '</div>' +
      '<button class="btn primary" type="button" id="qpPrint">' + UI.icon('printer', 15) + ' طباعة</button>' +
    '</div>';

    html += '<div class="card qp-picker no-print">' +
      '<div class="card-head"><div><div class="card-title">الموظفون</div>' +
        '<div class="card-sub"><span id="qpCount">' + selected.length + '</span> من ' + emps.length + ' محدد</div></div>' +
        '<div style="display:flex;gap:6px">' +
          '<button class="btn xs" type="button" id="qpAll">تحديد الكل</button>' +
          '<button class="btn xs" type="button" id="qpNone">إلغاء الكل</button>' +
        '</div>' +
      '</div>' +
      '<div class="qp-list" id="qpList">' +
        emps.map(function (e) {
          var checked = selected.indexOf(e.id) >= 0;
          return '<label class="qp-item">' +
            '<input type="checkbox" data-emp="' + U.esc(e.id) + '"' + (checked ? ' checked' : '') + ' />' +
            UI.avatar(e, { size: 'xs' }) +
            '<span class="qp-item-name">' + U.esc(e.name) + '</span>' +
            '<span class="qp-item-sal">' + U.fmt(e.salary) + ' ر.س</span>' +
          '</label>';
        }).join('') +
      '</div>' +
    '</div>';

    html += '<div id="qpPreview" class="qp-preview"></div>';

    html += '</div>';
    view.innerHTML = html;

    function currentSelection() {
      return U.$$('#qpList input[type=checkbox]:checked').map(function (c) { return c.getAttribute('data-emp'); });
    }
    function updateCount() {
      var n = currentSelection().length;
      U.$('qpCount').textContent = n;
    }
    function renderPreview() {
      state.empIds = currentSelection();
      var list = emps.filter(function (e) { return state.empIds.indexOf(e.id) >= 0; });
      var html = buildSheet(list, period, state.mode);
      U.$('qpPreview').innerHTML = html;
    }

    U.$('qpPeriod').addEventListener('change', function () {
      state.periodKey = this.value;
      global.App.refresh({ scroll: false });
    });
    U.$('qpMode').addEventListener('change', function () {
      state.mode = this.value;
      renderPreview();
    });
    U.$('qpList').addEventListener('change', function () { updateCount(); renderPreview(); });
    U.$('qpAll').addEventListener('click', function () {
      U.$$('#qpList input[type=checkbox]').forEach(function (c) { c.checked = true; });
      updateCount(); renderPreview();
    });
    U.$('qpNone').addEventListener('click', function () {
      U.$$('#qpList input[type=checkbox]').forEach(function (c) { c.checked = false; });
      updateCount(); renderPreview();
    });
    U.$('qpPrint').addEventListener('click', function () {
      openPrint(emps.filter(function (e) { return (state.empIds == null ? emps : state.empIds).indexOf(e.id) >= 0; }), period, state.mode);
    });

    renderPreview();
  }

  function buildSheet(emps, period, mode) {
    var rows = [];
    emps.forEach(function (emp) {
      var due = D.findDue(emp, period);
      var rem = due ? D.dueRem(due) : 0;
      var paid = due ? (Number(due.paidAmount) || 0) : 0;
      var amount = due ? (Number(due.amount) || 0) : 0;
      if (mode === 'remaining' && rem <= 0.004) return;
      rows.push({ emp: emp, due: due, amount: amount, paid: paid, rem: rem });
    });
    var totalRem = rows.reduce(function (s, r) { return s + r.rem; }, 0);
    var totalPaid = rows.reduce(function (s, r) { return s + r.paid; }, 0);
    var totalAmt = rows.reduce(function (s, r) { return s + r.amount; }, 0);

    var html = '<div class="qp-sheet">' +
      '<div class="qp-head">' +
        '<div><b>مشويات الرافدين</b><small>كشف سريع — ' + U.esc(period.label) + '</small></div>' +
        '<div class="qp-head-meta">' + (mode === 'remaining' ? 'غير المسدّدين' : 'الكل') + ' · ' + rows.length + ' موظف</div>' +
      '</div>' +
      '<table class="qp-table">' +
        '<thead><tr><th>#</th><th>الاسم</th><th class="end">الراتب</th><th class="end">المدفوع</th><th class="end">المتبقي</th><th>الحالة</th></tr></thead>' +
        '<tbody>' +
        rows.map(function (r, i) {
          var status = r.rem <= 0.004 && r.amount > 0 ? 'مسدد' : (r.paid > 0 ? 'جزئي' : 'مستحق');
          return '<tr>' +
            '<td>' + (i + 1) + '</td>' +
            '<td class="name">' + U.esc(r.emp.name) + '</td>' +
            '<td class="end">' + U.fmt(r.amount) + '</td>' +
            '<td class="end paid">' + U.fmt(r.paid) + '</td>' +
            '<td class="end due"><b>' + U.fmt(r.rem) + '</b></td>' +
            '<td>' + status + '</td>' +
          '</tr>';
        }).join('') +
        '</tbody>' +
        '<tfoot><tr>' +
          '<td colspan="2">الإجمالي</td>' +
          '<td class="end">' + U.fmt(totalAmt) + '</td>' +
          '<td class="end paid">' + U.fmt(totalPaid) + '</td>' +
          '<td class="end due"><b>' + U.fmt(totalRem) + '</b></td>' +
          '<td></td>' +
        '</tr></tfoot>' +
      '</table>' +
      '<div class="qp-foot">' + U.shortDate(U.today()) + ' · مشويات الرافدين</div>' +
    '</div>';
    return html;
  }

  function openPrint(emps, period, mode) {
    var w = global.open('', '_blank');
    if (!w) { U.toast('المتصفح منع فتح النافذة', 'err'); return; }
    var html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8" />' +
      '<title>كشف سريع — ' + U.esc(period.label) + '</title>' +
      '<style>' + printCss() + '</style></head><body>' +
      buildSheet(emps, period, mode) +
      '</body></html>';
    w.document.open();
    w.document.write(html);
    w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) { } }, 500);
  }

  function printCss() {
    return (
      '*{box-sizing:border-box;margin:0;padding:0}' +
      'body{font-family:"Segoe UI",Tahoma,sans-serif;background:#fff;color:#191611;font-size:12px;padding:16px}' +
      '.qp-head{display:flex;justify-content:space-between;align-items:flex-start;padding:12px 14px;background:#f6f2ea;border:1px solid #e6e0d3;border-radius:10px;margin-bottom:12px}' +
      '.qp-head b{display:block;font-size:14px}' +
      '.qp-head small{display:block;font-size:10px;color:#8b8373}' +
      '.qp-head-meta{font-size:11px;font-weight:700;color:#575146}' +
      '.qp-table{width:100%;border-collapse:collapse;background:#fff}' +
      '.qp-table thead th{background:#f6f2ea;border-bottom:1px solid #d8d4cc;padding:7px 8px;text-align:start;font-size:10px;font-weight:700;color:#575146}' +
      '.qp-table thead th.end,.qp-table tbody td.end,.qp-table tfoot td.end{text-align:end;direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums}' +
      '.qp-table tbody td{padding:6px 8px;border-bottom:1px solid #ede8dd;font-size:11px}' +
      '.qp-table tbody tr:nth-child(even) td{background:#fbfaf8}' +
      '.qp-table td.name{font-weight:600}' +
      '.qp-table td.paid{color:#1e6b4d}' +
      '.qp-table td.due{color:#a8452b}' +
      '.qp-table tfoot td{padding:8px 8px;background:#f6f2ea;font-weight:700;border-top:2px solid #d8d4cc;font-size:12px}' +
      '.qp-foot{margin-top:14px;padding-top:10px;border-top:1px solid #e6e0d3;font-size:10px;color:#8b8373;text-align:center}' +
      '@media print{@page{size:A4;margin:12mm}body{padding:0}}'
    );
  }

  global.QuickPrint = { render: render };
})(window);