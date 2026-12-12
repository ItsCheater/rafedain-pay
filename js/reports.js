/* reports.js — team payroll report table + Excel export with month filter. */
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
    var rows = D.teamRows(db, period);
    var stats = D.statsFor(db, period);

    var html = '<div class="report-controls card">' +
      '<div class="field"><label>الموظف</label>' +
        '<select class="input" id="repEmp"><option value="all">الكل</option>' +
          db.employees.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); }).map(function (e) {
            return '<option value="' + e.id + '">' + U.esc(e.name) + '</option>';
          }).join('') +
        '</select>' +
      '</div>' +
      '<div class="field"><label>الشهر</label>' +
        '<select class="input" id="repPeriod">' +
          ctx.periods.map(function (p) {
            return '<option value="' + p.key + '"' + (p.key === period.key ? ' selected' : '') + '>' + U.esc(p.label) + '</option>';
          }).join('') +
        '</select>' +
      '</div>' +
      '<button class="btn primary" type="button" id="exportBtn">' + UI.icon('download', 15) + ' تصدير Excel</button>' +
      '<button class="btn" type="button" onclick="window.print()">' + UI.icon('printer', 15) + ' طباعة</button>' +
    '</div>';

    html += '<div class="rep-summary">' +
      '<div class="rep-box"><div class="rb-k">الموظفون</div><div class="rb-v"><span class="v" data-count="' + stats.count + '" data-decimals="0">0</span></div></div>' +
      '<div class="rep-box"><div class="rb-k">المستحقات</div><div class="rb-v"><span class="v" data-count="' + stats.amount + '">0</span><span class="u">ر.س</span></div></div>' +
      '<div class="rep-box paid"><div class="rb-k">المدفوع</div><div class="rb-v"><span class="v" data-count="' + stats.paid + '">0</span><span class="u">ر.س</span></div></div>' +
      '<div class="rep-box due"><div class="rb-k">المتبقي</div><div class="rb-v"><span class="v" data-count="' + stats.remaining + '">0</span><span class="u">ر.س</span></div></div>' +
    '</div>';

    html += '<div class="table-wrap">' +
      '<table class="rep-table" id="repTable">' +
        '<thead><tr>' +
          '<th>الموظف</th>' +
          '<th>الشهر</th>' +
          '<th class="end">الراتب</th>' +
          '<th class="end">المدفوع</th>' +
          '<th class="end">السلف</th>' +
          '<th class="end">خصومات</th>' +
          '<th class="end">المتبقي</th>' +
          '<th>الحالة</th>' +
        '</tr></thead>' +
        '<tbody>' +
          rows.map(function (r) {
            var due = r.due;
            var comp = due ? D.dueComposition(due) : null;
            return '<tr data-emp="' + r.emp.id + '">' +
              '<td class="name"><a href="#/employee/' + encodeURIComponent(r.emp.id) + '/overview">' +
                UI.avatar(r.emp, { size: 'xs' }) + ' ' + U.esc(r.emp.name) + '</a></td>' +
              '<td>' + I.monthName(period.month) + ' ' + period.year + '</td>' +
              '<td class="end">' + (comp ? U.fmt(comp.amount) : '—') + '</td>' +
              '<td class="end">' + (comp ? U.fmt(comp.paid) : '—') + '</td>' +
              '<td class="end">' + (comp ? U.fmt(comp.adv) : '—') + '</td>' +
              '<td class="end">' + (comp ? U.fmt(comp.ded) : '—') + '</td>' +
              '<td class="end"><b>' + (comp ? U.fmt(comp.remaining) : '—') + '</b></td>' +
              '<td>' + UI.statusPill(r.status) + '</td>' +
            '</tr>';
          }).join('') +
        '</tbody>' +
        '<tfoot><tr>' +
          '<td colspan="2">الإجمالي</td>' +
          '<td class="end">' + U.fmt(stats.amount) + '</td>' +
          '<td class="end">' + U.fmt(stats.paid) + '</td>' +
          '<td class="end">' + U.fmt(stats.adv) + '</td>' +
          '<td class="end">' + U.fmt(stats.ded) + '</td>' +
          '<td class="end">' + U.fmt(stats.remaining) + '</td>' +
          '<td></td>' +
        '</tr></tfoot>' +
      '</table>' +
    '</div>';

    html += '<div class="rep-actions">' +
      '<span class="rep-note">' + UI.icon('info', 12) + ' الصفوف تعرض بيانات الشهر المحدد فقط.</span>' +
    '</div>';

    view.innerHTML = html;
    wire(view, db, period, ctx);
  }

  function wire(view, db, period, ctx) {
    U.$('repPeriod').addEventListener('change', function () {
      var p = ctx.periods.find(function (x) { return x.key === this.value; }.bind(this));
      if (p) global.App.setPeriod(p);
    });

    U.$('exportBtn').addEventListener('click', function () {
      if (!global.App.canMutate && !S.isAdmin()) { /* allow viewers to export */ }
      openExportModal(db, period, ctx);
    });

    view.querySelectorAll('tr[data-emp]').forEach(function (tr) {
      tr.style.cursor = 'pointer';
      tr.addEventListener('click', function (e) {
        if (e.target.closest('a')) return;
        global.App.go('#/employee/' + encodeURIComponent(tr.getAttribute('data-emp')) + '/overview');
      });
    });
  }

  /* ---------- Excel export ---------- */
  function openExportModal(db, defaultPeriod, ctx) {
    var months = ctx.periods.length ? ctx.periods : [defaultPeriod];

    UI.modal({
      title: 'تصدير إلى Excel',
      sub: 'اختر الشهر والموظفين ثم اضغط تصدير',
      size: 'narrow',
      body:
        '<div class="field"><label>الشهر</label>' +
          '<select class="input" id="exMonth"><option value="all">كل الأشهر</option>' +
            months.map(function (m) {
              return '<option value="' + m.key + '"' + (m.key === defaultPeriod.key ? ' selected' : '') + '>' + U.esc(m.label) + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="field"><label>الموظفون</label>' +
          '<select class="input" id="exEmp"><option value="all">كل الموظفين</option>' +
            db.employees.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); }).map(function (e) {
              return '<option value="' + e.id + '">' + U.esc(e.name) + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div id="exDone" class="hidden" style="margin-top:14px;padding:14px;background:var(--paid-soft);border:1px solid var(--paid-line);border-radius:10px;text-align:center">' +
          '<button class="btn primary" id="exDownloadBtn" style="width:100%;padding:14px">' + UI.icon('download', 16) + ' اضغط هنا للتحميل</button>' +
          '<div style="font-size:11px;color:var(--ink-3);margin-top:8px" id="exFileName"></div>' +
        '</div>',
      foot:
        '<button class="btn" data-close-modal>إلغاء</button>' +
        '<button class="btn primary" type="button" data-run-export>تصدير</button>',
      onMount: function (ov) {
        var pendingRows = null;
        var pendingFile = null;

        ov.querySelector('[data-run-export]').addEventListener('click', function () {
          var monthKey = ov.querySelector('#exMonth').value;
          var empId = ov.querySelector('#exEmp').value;

          var rows = buildRows(db, monthKey === 'all' ? null : monthKey, empId);
          if (!rows.length) { U.toast('لا بيانات للتصدير', 'err'); return; }

          var label = monthKey === 'all' ? 'كل-الأشهر' : monthKey;
          pendingFile = 'رواتب-' + label + '.xlsx';

          U.withSaveFeedback('تم تجهيز الملف', async function () {
            pendingRows = rows;
            ov.querySelector('#exDone').classList.remove('hidden');
            ov.querySelector('#exFileName').textContent = pendingFile;
          });
        });

        ov.querySelector('#exDownloadBtn').addEventListener('click', function () {
          if (!pendingRows || !pendingRows.length) return;
          try {
            if (!global.XLSX) { U.toast('مكتبة Excel لم تُحمّل بعد', 'err'); return; }
            var ws = XLSX.utils.json_to_sheet(pendingRows);
            ws['!cols'] = [
              { wch: 32 }, { wch: 10 }, { wch: 16 }, { wch: 12 }, { wch: 12 },
              { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 12 }
            ];
            ws['!views'] = [{ RTL: true }];
            var wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'الرواتب');
            XLSX.writeFile(wb, pendingFile);
            U.toast('تم تحميل الملف', 'ok');
          } catch (e) {
            console.error(e);
            U.toast('فشل إنشاء الملف', 'err');
          }
        });
      }
    });
  }

  function buildRows(db, monthKey, empId) {
    var out = [];
    db.employees.forEach(function (emp) {
      if (empId !== 'all' && emp.id !== empId) return;
      (emp.dues || []).forEach(function (d) {
        var key = d.year + '-' + (d.month < 10 ? '0' : '') + d.month;
        if (monthKey && key !== monthKey) return;
        var comp = D.dueComposition(d);
        out.push({
          'الاسم': emp.name,
          'الراتب': Number(emp.salary) || 0,
          'الشهر': I.monthName(d.month) + ' ' + d.year,
          'المستحقات': comp.amount,
          'المدفوع': comp.paid,
          'السلف': comp.adv,
          'خصومات البصمة': comp.rebate,
          'الوجبات': comp.meals,
          'المتبقي': comp.remaining
        });
      });
    });
    out.sort(function (a, b) {
      if (b['الراتب'] !== a['الراتب']) return b['الراتب'] - a['الراتب'];
      return String(a['الاسم']).localeCompare(String(b['الاسم']), 'ar');
    });
    return out;
  }

  global.Reports = { render: render };
})(window);