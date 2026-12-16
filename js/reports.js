/* reports.js — team payroll report + Excel (multi-sheet) + 2 print options (table / cards). */
(function (global) {
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;
  var D = global.Domain;
  var UI = global.UI;
  var OD = global.OrgData;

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
      '<button class="btn" type="button" id="printTableBtn">' + UI.icon('printer', 15) + ' طباعة — جدول واحد</button>' +
      '<button class="btn" type="button" id="printCardsBtn">' + UI.icon('printer', 15) + ' طباعة — بطاقة لكل موظف</button>' +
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
          '<th class="end">جزاءات</th>' +
          '<th class="end">مكافآت</th>' +
          '<th class="end">المتبقي</th>' +
          '<th>الحالة</th>' +
        '</tr></thead>' +
        '<tbody>' +
          rows.map(function (r) {
            var due = r.due;
            var comp = due ? D.dueComposition(due) : null;
            var active = D.isActive(r.emp);
            return '<tr data-emp="' + r.emp.id + '"' + (!active ? ' style="opacity:.6"' : '') + '>' +
              '<td class="name"><a href="#/employee/' + encodeURIComponent(r.emp.id) + '/overview">' +
                UI.avatar(r.emp, { size: 'xs' }) + ' ' + U.esc(r.emp.name) +
                (!active ? ' <span class="badge stopped">موقوف</span>' : '') +
              '</a></td>' +
              '<td>' + I.monthName(period.month) + ' ' + period.year + '</td>' +
              '<td class="end">' + (comp ? U.fmt(comp.amount) : '—') + '</td>' +
              '<td class="end">' + (comp ? U.fmt(comp.paid) : '—') + '</td>' +
              '<td class="end">' + (comp ? U.fmt(comp.adv) : '—') + '</td>' +
              '<td class="end">' + (comp ? U.fmt(comp.rebate + comp.meals) : '—') + '</td>' +
              '<td class="end">' + (comp ? U.fmt(comp.penalties) : '—') + '</td>' +
              '<td class="end">' + (comp ? U.fmt(comp.bonuses) : '—') + '</td>' +
              '<td class="end"><b>' + (comp ? U.fmt(comp.remaining) : '—') + '</b></td>' +
              '<td>' + (!active ? '<span class="badge stopped">موقوف</span>' : UI.statusPill(r.status)) + '</td>' +
            '</tr>';
          }).join('') +
        '</tbody>' +
        '<tfoot><tr>' +
          '<td colspan="2">الإجمالي</td>' +
          '<td class="end">' + U.fmt(stats.amount) + '</td>' +
          '<td class="end">' + U.fmt(stats.paid) + '</td>' +
          '<td class="end">' + U.fmt(stats.adv) + '</td>' +
          '<td class="end">' + U.fmt(stats.rebate + stats.meals) + '</td>' +
          '<td class="end">' + U.fmt(stats.penalties) + '</td>' +
          '<td class="end">' + U.fmt(stats.bonuses) + '</td>' +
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
      var v = this.value;
      var p = ctx.periods.find(function (x) { return x.key === v; });
      if (p) global.App.setPeriod(p);
    });

    U.$('exportBtn').addEventListener('click', function () {
      openExportModal(db, period, ctx);
    });

    U.$('printTableBtn').addEventListener('click', function () {
      openPrint('table', db, period);
    });

    U.$('printCardsBtn').addEventListener('click', function () {
      openPrint('cards', db, period);
    });

    view.querySelectorAll('tr[data-emp]').forEach(function (tr) {
      tr.style.cursor = 'pointer';
      tr.addEventListener('click', function (e) {
        if (e.target.closest('a')) return;
        global.App.go('#/employee/' + encodeURIComponent(tr.getAttribute('data-emp')) + '/overview');
      });
    });
  }

  /* ============================================================
   * EXCEL EXPORT
   * ============================================================ */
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
        var pendingWb = null;
        var pendingFile = null;

        ov.querySelector('[data-run-export]').addEventListener('click', function () {
          var monthKey = ov.querySelector('#exMonth').value;
          var empId = ov.querySelector('#exEmp').value;
          var mk = monthKey === 'all' ? null : monthKey;

          var filteredEmps = empId === 'all' ? db.employees : db.employees.filter(function (e) { return e.id === empId; });
          if (!filteredEmps.length) { U.toast('لا موظفين للتصدير', 'err'); return; }

          var label = monthKey === 'all' ? 'كل-الأشهر' : monthKey;
          pendingFile = 'رواتب-الرافدين-' + label + '.xlsx';

          U.withSaveFeedback('تم تجهيز الملف', async function () {
            try {
              pendingWb = buildWorkbook(db, filteredEmps, mk);
            } catch (e) {
              console.error(e);
              throw new Error('فشل تجهيز الملف');
            }
            ov.querySelector('#exDone').classList.remove('hidden');
            ov.querySelector('#exFileName').textContent = pendingFile;
          });
        });

        ov.querySelector('#exDownloadBtn').addEventListener('click', function () {
          if (!pendingWb) return;
          try {
            if (!global.XLSX) { U.toast('مكتبة Excel لم تُحمّل بعد', 'err'); return; }
            XLSX.writeFile(pendingWb, pendingFile);
            U.toast('تم تحميل الملف', 'ok');
          } catch (e) {
            console.error(e);
            U.toast('فشل إنشاء الملف', 'err');
          }
        });
      }
    });
  }

  function buildWorkbook(db, employees, monthKey) {
    var wb = XLSX.utils.book_new();

    /* Sheet 1: ملخص الموظفين */
    var empRows = employees.map(function (emp) {
      var sp = emp.sponsorData || {};
      var bk = emp.bankAccount || {};
      var org = emp.orgRole ? OD.roleLabel(emp.orgRole) : '';
      var t = D.empTotals(emp);
      var active = D.isActive(emp);
      var stopInfo = !active ? D.stoppedInfo(emp) : null;
      return {
        'الاسم': emp.name || '',
        'الحالة': active ? 'على رأس العمل' : 'موقوف عن العمل',
        'تاريخ الإيقاف': stopInfo && stopInfo.date ? stopInfo.date : '',
        'سبب الإيقاف': stopInfo && stopInfo.reason ? stopInfo.reason : '',
        'المسمى الوظيفي': emp.jobTitle || '',
        'الدور التنظيمي': org,
        'الراتب الأساسي': Number(emp.salaryBase != null ? emp.salaryBase : emp.salary) || 0,
        'البدلات': Number(emp.salaryAllowances) || 0,
        'الراتب الإجمالي': Number(emp.salary) || 0,
        'التأمين': emp.insured ? 'مؤمن بالكامل' : 'غير مؤمن',
        'الكفالة': emp.sponsor === 'non' ? 'غير مكفول' : 'مكفول',
        'اسم الكفيل': sp.name || '',
        'رقم هوية الكفيل': sp.idNumber || '',
        'جوال الكفيل': sp.phone || '',
        'صلة القرابة': sp.relation || '',
        'ملاحظة الكفيل': sp.note || '',
        'الجوال': emp.phone || '',
        'البريد الإلكتروني': emp.email || '',
        'رقم الهوية': emp.nationalId || '',
        'انتهاء الهوية': emp.idExpiry || '',
        'تاريخ المباشرة': emp.hireDate || '',
        'البنك': bk.bankName || '',
        'المستفيد': bk.beneficiary || '',
        'IBAN': bk.iban || '',
        'رقم الحساب': bk.accountNumber || '',
        'ملاحظات الحساب': bk.note || '',
        'عدد المستندات': (emp.documents || []).length,
        'عناوين المستندات': (emp.documents || []).map(function (d) { return d.title; }).join(' | '),
        'عدد الأشهر المسجّلة': (emp.dues || []).length,
        'إجمالي المستحقات': t.totalDues,
        'إجمالي المدفوع': t.totalPaid,
        'إجمالي السلف': t.totalAdv,
        'إجمالي الجزاءات': t.totalPenalties,
        'إجمالي المكافآت': t.totalBonuses,
        'المتبقي التراكمي': t.remaining
      };
    });
    addSheet(wb, 'ملخص الموظفين', empRows, [30, 18, 14, 18, 20, 22, 14, 12, 14, 16, 12, 22, 16, 14, 14, 22, 16, 24, 16, 14, 14, 14, 16, 24, 14, 20, 10, 40, 12, 14, 14, 14, 14, 14, 14]);

    /* Sheet 2: الرواتب */
    var payRows = [];
    employees.forEach(function (emp) {
      (emp.dues || []).forEach(function (d) {
        var k = d.year + '-' + (d.month < 10 ? '0' : '') + d.month;
        if (monthKey && k !== monthKey) return;
        var comp = D.dueComposition(d);
        payRows.push({
          'الاسم': emp.name || '',
          'الشهر': I.monthName(d.month) + ' ' + d.year,
          'يوم البداية': d.startDay || '',
          'الراتب': comp.amount,
          'المدفوع': comp.paid,
          'السلف': comp.adv,
          'خصومات البصمة': comp.rebate,
          'الوجبات': comp.meals,
          'الجزاءات': comp.penalties,
          'المكافآت': comp.bonuses,
          'إجمالي الخصومات': comp.ded,
          'المتبقي': comp.remaining,
          'نسبة التغطية %': comp.amount ? Math.round((comp.covered / comp.amount) * 100) : 0
        });
      });
    });
    addSheet(wb, 'الرواتب', payRows, [30, 16, 12, 12, 12, 12, 14, 12, 12, 12, 14, 12, 16]);

    /* Sheet 3: السلف */
    var advRows = [];
    employees.forEach(function (emp) {
      (emp.dues || []).forEach(function (d) {
        var k = d.year + '-' + (d.month < 10 ? '0' : '') + d.month;
        if (monthKey && k !== monthKey) return;
        (d.advances || []).forEach(function (a) {
          advRows.push({ 'الاسم': emp.name || '', 'الشهر': I.monthName(d.month) + ' ' + d.year, 'المبلغ': Number(a.amount) || 0, 'التاريخ': a.date || '', 'الطريقة': I.methodLabel(a.method || 'cash'), 'سجّلها': S.userDisplay(a.recordedBy) || '' });
        });
      });
    });
    addSheet(wb, 'السلف', advRows, [30, 16, 14, 14, 16, 20]);

    /* Sheet 4: الدفعات */
    var pay2Rows = [];
    employees.forEach(function (emp) {
      (emp.dues || []).forEach(function (d) {
        var k = d.year + '-' + (d.month < 10 ? '0' : '') + d.month;
        if (monthKey && k !== monthKey) return;
        (d.proofs || []).forEach(function (p) {
          pay2Rows.push({ 'الاسم': emp.name || '', 'الشهر': I.monthName(d.month) + ' ' + d.year, 'المبلغ': Number(p.amount) || 0, 'التاريخ': p.date || '', 'الطريقة': I.methodLabel(p.method || 'cash'), 'سجّلها': S.userDisplay(p.recordedBy) || '' });
        });
      });
    });
    addSheet(wb, 'الدفعات', pay2Rows, [30, 16, 14, 14, 16, 20]);

    /* Sheet 5: المخالفات */
    var fpRows = [];
    employees.forEach(function (emp) {
      (emp.dues || []).forEach(function (d) {
        var k = d.year + '-' + (d.month < 10 ? '0' : '') + d.month;
        if (monthKey && k !== monthKey) return;
        Object.keys(d.attendance || {}).forEach(function (day) {
          var r = d.attendance[day];
          if (!r || !(r.rebate > 0)) return;
          fpRows.push({ 'الاسم': emp.name || '', 'الشهر': I.monthName(d.month) + ' ' + d.year, 'اليوم': Number(day), 'نوع المخالفة': I.kind(r.kind).label, 'الخصم': Number(r.rebate) || 0, 'سجّلها': S.userDisplay(r.recordedBy) || '' });
        });
      });
    });
    addSheet(wb, 'المخالفات', fpRows, [30, 16, 10, 16, 12, 20]);

    /* Sheet 6: الوجبات */
    var mealRows = [];
    employees.forEach(function (emp) {
      (emp.dues || []).forEach(function (d) {
        var k = d.year + '-' + (d.month < 10 ? '0' : '') + d.month;
        if (monthKey && k !== monthKey) return;
        (d.meals || []).forEach(function (m) {
          mealRows.push({ 'الاسم': emp.name || '', 'الشهر': I.monthName(d.month) + ' ' + d.year, 'المبلغ': Number(m.amount) || 0, 'نسبة الخصم %': m.discountPct != null ? m.discountPct : 0, 'المدفوع فعلياً': m.paidAmount != null ? m.paidAmount : m.amount, 'التاريخ': m.date || '', 'ملاحظة': m.note || '', 'سجّلها': S.userDisplay(m.recordedBy) || '' });
        });
      });
    });
    addSheet(wb, 'الوجبات', mealRows, [30, 16, 12, 14, 14, 14, 30, 20]);

    /* Sheet 7: الجزاءات والمكافآت */
    var pbRows = [];
    employees.forEach(function (emp) {
      (emp.dues || []).forEach(function (d) {
        var k = d.year + '-' + (d.month < 10 ? '0' : '') + d.month;
        if (monthKey && k !== monthKey) return;
        (d.penalties || []).forEach(function (p) {
          pbRows.push({ 'النوع': 'جزاء', 'الاسم': emp.name || '', 'الشهر': I.monthName(d.month) + ' ' + d.year, 'المبلغ': Number(p.amount) || 0, 'التاريخ': p.date || '', 'السبب': p.note || '', 'سجّلها': S.userDisplay(p.recordedBy) || '' });
        });
        (d.bonuses || []).forEach(function (b) {
          pbRows.push({ 'النوع': 'مكافأة', 'الاسم': emp.name || '', 'الشهر': I.monthName(d.month) + ' ' + d.year, 'المبلغ': Number(b.amount) || 0, 'التاريخ': b.date || '', 'السبب': b.note || '', 'سجّلها': S.userDisplay(b.recordedBy) || '' });
        });
      });
    });
    addSheet(wb, 'الجزاءات والمكافآت', pbRows, [12, 30, 16, 12, 14, 30, 20]);

    /* Sheet 8: المستندات */
    var docRows = [];
    employees.forEach(function (emp) {
      (emp.documents || []).forEach(function (doc) {
        var status = D.docStatus(doc);
        docRows.push({ 'الاسم': emp.name || '', 'نوع المستند': I.docType(doc.type).label, 'العنوان': doc.title || '', 'الرقم': doc.number || '', 'تاريخ الإصدار': doc.issueDate || '', 'تاريخ الانتهاء': doc.expiryDate || '', 'الحالة': status.label, 'ملاحظة': doc.note || '', 'أضافه': S.userDisplay(doc.addedBy) || '', 'تاريخ الإضافة': doc.addedAt || '' });
      });
    });
    addSheet(wb, 'المستندات', docRows, [30, 18, 30, 16, 14, 14, 16, 30, 20, 14]);

    return wb;
  }

  function addSheet(wb, name, rows, widths) {
    if (!rows.length) rows = [{}];
    var ws = XLSX.utils.json_to_sheet(rows);
    if (widths) ws['!cols'] = widths.map(function (w) { return { wch: w }; });
    ws['!views'] = [{ RTL: true }];
    ws['!freeze'] = { xSplit: 0, ySplit: 1 };
    XLSX.utils.book_append_sheet(wb, ws, name);
  }

  /* ============================================================
   * PRINT
   * ============================================================ */
  function openPrint(mode, db, period) {
    var w = global.open('', '_blank');
    if (!w) { U.toast('المتصفح منع فتح النافذة', 'err'); return; }

    var html = mode === 'table' ? buildPrintTableHtml(db, period) : buildPrintCardsHtml(db, period);
    w.document.open();
    w.document.write(html);
    w.document.close();
    setTimeout(function () {
      try { w.focus(); w.print(); } catch (e) { }
    }, 800);
  }

  function buildPrintTableHtml(db, period) {
    var rows = [];
    db.employees.forEach(function (emp) {
      if (!D.isActive(emp)) return; /* skip stopped in print */
      (emp.dues || []).forEach(function (d) {
        if (d.month !== period.month || d.year !== period.year) return;
        var comp = D.dueComposition(d);
        rows.push({ emp: emp, due: d, comp: comp });
      });
    });
    rows.sort(function (a, b) { return (Number(b.emp.salary) || 0) - (Number(a.emp.salary) || 0); });

    var totals = rows.reduce(function (s, r) {
      s.amount += r.comp.amount;
      s.paid += r.comp.paid;
      s.adv += r.comp.adv;
      s.rebate += r.comp.rebate;
      s.meals += r.comp.meals;
      s.penalties += r.comp.penalties;
      s.bonuses += r.comp.bonuses;
      s.ded += r.comp.ded;
      s.remaining += r.comp.remaining;
      return s;
    }, { amount: 0, paid: 0, adv: 0, rebate: 0, meals: 0, penalties: 0, bonuses: 0, ded: 0, remaining: 0 });

    var now = new Date();
    var dateStr = now.getDate() + '/' + (now.getMonth() + 1) + '/' + now.getFullYear();

    var html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8" />' +
      '<title>جدول الرواتب — ' + I.monthName(period.month) + ' ' + period.year + '</title>' +
      '<style>' + printTableCss() + '</style></head><body>';

    html += '<div class="print-header">' +
      '<div class="ph-brand"><span class="ph-mark">م</span><div><b>مشويات الرافدين</b><small>الرواتب والموارد البشرية</small></div></div>' +
      '<div class="ph-meta"><div>جدول الرواتب الشهري</div><b>' + I.monthName(period.month) + ' ' + period.year + '</b><small>تاريخ الطباعة: ' + dateStr + '</small></div>' +
    '</div>';

    html += '<table class="print-table">' +
      '<thead><tr>' +
        '<th>الاسم</th>' +
        '<th>الشهر</th>' +
        '<th class="end">يوم البداية</th>' +
        '<th class="end">الراتب</th>' +
        '<th class="end">المدفوع</th>' +
        '<th class="end">السلف</th>' +
        '<th class="end">خصومات البصمة</th>' +
        '<th class="end">الوجبات</th>' +
        '<th class="end">الجزاءات</th>' +
        '<th class="end">المكافآت</th>' +
        '<th class="end">إجمالي الخصومات</th>' +
        '<th class="end">المتبقي</th>' +
        '<th class="end">التغطية %</th>' +
      '</tr></thead>' +
      '<tbody>' +
        rows.map(function (r) {
          var cov = r.comp.amount ? Math.round((r.comp.covered / r.comp.amount) * 100) : 0;
          return '<tr>' +
            '<td class="name">' + U.esc(r.emp.name) + '</td>' +
            '<td>' + I.monthName(r.due.month) + ' ' + r.due.year + '</td>' +
            '<td class="end">' + (r.due.startDay && r.due.startDay > 1 ? r.due.startDay : '—') + '</td>' +
            '<td class="end">' + U.fmt(r.comp.amount) + '</td>' +
            '<td class="end paid">' + U.fmt(r.comp.paid) + '</td>' +
            '<td class="end">' + U.fmt(r.comp.adv) + '</td>' +
            '<td class="end">' + U.fmt(r.comp.rebate) + '</td>' +
            '<td class="end">' + U.fmt(r.comp.meals) + '</td>' +
            '<td class="end due">' + U.fmt(r.comp.penalties) + '</td>' +
            '<td class="end paid">' + U.fmt(r.comp.bonuses) + '</td>' +
            '<td class="end due">' + U.fmt(r.comp.ded) + '</td>' +
            '<td class="end"><b>' + U.fmt(r.comp.remaining) + '</b></td>' +
            '<td class="end">' + cov + '%</td>' +
          '</tr>';
        }).join('') +
      '</tbody>' +
      '<tfoot><tr>' +
        '<td colspan="3">الإجمالي</td>' +
        '<td class="end">' + U.fmt(totals.amount) + '</td>' +
        '<td class="end paid">' + U.fmt(totals.paid) + '</td>' +
        '<td class="end">' + U.fmt(totals.adv) + '</td>' +
        '<td class="end">' + U.fmt(totals.rebate) + '</td>' +
        '<td class="end">' + U.fmt(totals.meals) + '</td>' +
        '<td class="end due">' + U.fmt(totals.penalties) + '</td>' +
        '<td class="end paid">' + U.fmt(totals.bonuses) + '</td>' +
        '<td class="end due">' + U.fmt(totals.ded) + '</td>' +
        '<td class="end">' + U.fmt(totals.remaining) + '</td>' +
        '<td class="end">—</td>' +
      '</tr></tfoot>' +
    '</table>';

    if (!rows.length) {
      html += '<div style="text-align:center;padding:40px;color:#888">لا يوجد موظفون مسجّلون لهذا الشهر</div>';
    }

    html += '<div class="print-footer">' +
      '<div>مشويات الرافدين — نظام الرواتب والموارد البشرية</div>' +
      '<div>عدد الصفوف: ' + rows.length + ' · تاريخ الطباعة: ' + dateStr + '</div>' +
    '</div>';

    html += '</body></html>';
    return html;
  }

  function buildPrintCardsHtml(db, period) {
    var emps = db.employees.slice().filter(function (e) { return D.isActive(e); }).sort(function (a, b) { return (Number(b.salary) || 0) - (Number(a.salary) || 0); });
    var stats = D.statsFor(db, period);
    var now = new Date();
    var dateStr = now.getDate() + '/' + (now.getMonth() + 1) + '/' + now.getFullYear();

    var html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8" />' +
      '<title>كشف رواتب — ' + I.monthName(period.month) + ' ' + period.year + '</title>' +
      '<style>' + printCardsCss() + '</style></head><body>';

    html += '<div class="print-header">' +
      '<div class="ph-brand"><span class="ph-mark">م</span><div><b>مشويات الرافدين</b><small>الرواتب والموارد البشرية</small></div></div>' +
      '<div class="ph-meta"><div>كشف رواتب شهري</div><b>' + I.monthName(period.month) + ' ' + period.year + '</b><small>تاريخ الطباعة: ' + dateStr + '</small></div>' +
    '</div>';

    html += '<div class="print-totals">' +
      '<div class="pt-box"><span>عدد الموظفين</span><b>' + stats.count + '</b></div>' +
      '<div class="pt-box"><span>إجمالي المستحقات</span><b>' + U.fmt(stats.amount) + ' ر.س</b></div>' +
      '<div class="pt-box paid"><span>المدفوع</span><b>' + U.fmt(stats.paid) + ' ر.س</b></div>' +
      '<div class="pt-box"><span>السلف</span><b>' + U.fmt(stats.adv) + ' ر.س</b></div>' +
      '<div class="pt-box"><span>خصومات</span><b>' + U.fmt(stats.rebate + stats.meals + stats.penalties) + ' ر.س</b></div>' +
      '<div class="pt-box"><span>مكافآت</span><b>+' + U.fmt(stats.bonuses) + ' ر.س</b></div>' +
      '<div class="pt-box due"><span>المتبقي</span><b>' + U.fmt(stats.remaining) + ' ر.س</b></div>' +
    '</div>';

    var count = 0;
    emps.forEach(function (emp) {
      var due = D.findDue(emp, period);
      if (!due) return;
      count++;
      var comp = D.dueComposition(due);
      var sp = emp.sponsorData || {};
      var bk = emp.bankAccount || {};
      var org = emp.orgRole ? OD.roleLabel(emp.orgRole) : '';

      html += '<div class="emp-block">';

      html += '<div class="emp-head">' +
        '<div class="emp-name">' +
          '<span class="emp-num">' + count + '</span>' +
          '<b>' + U.esc(emp.name) + '</b>' +
          (emp.jobTitle ? '<span class="emp-job">' + U.esc(emp.jobTitle) + '</span>' : '') +
          (org ? '<span class="emp-org">' + U.esc(org) + '</span>' : '') +
        '</div>' +
        '<div class="emp-status ' + (comp.remaining <= 0 ? 'paid' : 'due') + '">' +
          (comp.remaining <= 0 ? 'مسدد' : 'متبقٍ ' + U.fmt(comp.remaining) + ' ر.س') +
        '</div>' +
      '</div>';

      html += '<div class="emp-info">' +
        infoCell('الراتب الأساسي', U.fmt(emp.salaryBase != null ? emp.salaryBase : emp.salary) + ' ر.س') +
        infoCell('البدلات', U.fmt(emp.salaryAllowances || 0) + ' ر.س') +
        infoCell('الراتب الإجمالي', U.fmt(emp.salary) + ' ر.س') +
        infoCell('التأمين', emp.insured ? 'مؤمن بالكامل' : 'غير مؤمن') +
        infoCell('الكفالة', emp.sponsor === 'non' ? 'غير مكفول' : 'مكفول') +
        (emp.sponsor === 'non' && sp.name ? infoCell('اسم الكفيل', sp.name) : '') +
        (emp.sponsor === 'non' && sp.phone ? infoCell('جوال الكفيل', sp.phone) : '') +
        (emp.phone ? infoCell('الجوال', emp.phone) : '') +
        (emp.email ? infoCell('البريد الإلكتروني', emp.email) : '') +
        (emp.nationalId ? infoCell('رقم الهوية', emp.nationalId) : '') +
        (emp.hireDate ? infoCell('تاريخ المباشرة', U.shortDate(emp.hireDate)) : '') +
        (bk.bankName ? infoCell('البنك', bk.bankName) : '') +
        (bk.iban ? infoCell('IBAN', bk.iban) : '') +
        ((emp.documents || []).length ? infoCell('المستندات', (emp.documents || []).length + ' مستند') : '') +
      '</div>';

      html += '<table class="emp-table"><thead><tr><th>البند</th><th class="end">المبلغ</th></tr></thead><tbody>' +
        row('الراتب المستحق', comp.amount) +
        row('المدفوع', comp.paid, 'paid') +
        row('السلف', comp.adv, 'due') +
        row('خصومات البصمة', comp.rebate, 'due') +
        row('الوجبات', comp.meals, 'due') +
        row('الجزاءات', comp.penalties, 'due') +
        row('المكافآت', comp.bonuses, 'paid', '+') +
        '</tbody>' +
        '<tfoot><tr><td>المتبقي</td><td class="end"><b>' + U.fmt(comp.remaining) + ' ر.س</b></td></tr></tfoot>' +
      '</table>';

      var details = [];
      (due.advances || []).forEach(function (a) { details.push(detailRow('سلفة', U.fmt(a.amount) + ' ر.س', a.date + ' · ' + I.methodLabel(a.method))); });
      (due.proofs || []).forEach(function (p) { details.push(detailRow('دفعة', U.fmt(p.amount) + ' ر.س', p.date + ' · ' + I.methodLabel(p.method))); });
      Object.keys(due.attendance || {}).forEach(function (day) {
        var r = due.attendance[day];
        if (r && r.rebate > 0) details.push(detailRow('مخالفة يوم ' + day, U.fmt(r.rebate) + ' ر.س', I.kind(r.kind).label + (r.recordedAt ? ' · ' + r.recordedAt : '')));
      });
      (due.meals || []).forEach(function (m) {
        var paidM = m.paidAmount != null ? m.paidAmount : m.amount;
        details.push(detailRow('وجبة' + (m.note ? ' — ' + m.note : ''), U.fmt(paidM) + ' ر.س', m.date + (m.discountPct ? ' · خصم ' + m.discountPct + '%' : '')));
      });
      (due.penalties || []).forEach(function (p) { details.push(detailRow('جزاء' + (p.note ? ' — ' + p.note : ''), U.fmt(p.amount) + ' ر.س', p.date)); });
      (due.bonuses || []).forEach(function (b) { details.push(detailRow('مكافأة' + (b.note ? ' — ' + b.note : ''), '+' + U.fmt(b.amount) + ' ر.س', b.date)); });

      if (details.length) {
        html += '<div class="emp-details"><div class="ed-title">تفاصيل العمليات</div><div class="ed-grid">' + details.join('') + '</div></div>';
      }

      html += '</div>';
    });

    if (!count) {
      html += '<div style="text-align:center;padding:60px;color:#888;font-size:14px">لا يوجد موظفون مسجّلون لهذا الشهر</div>';
    }

    html += '<div class="print-footer"><div>مشويات الرافدين — نظام الرواتب والموارد البشرية</div><div>تم إنشاء هذا الكشف بتاريخ ' + dateStr + '</div></div>';

    html += '</body></html>';
    return html;
  }

  function infoCell(label, value) {
    return '<div class="ic-cell"><span class="ic-lbl">' + U.esc(label) + '</span><span class="ic-val">' + U.esc(value) + '</span></div>';
  }
  function row(label, amount, cls, prefix) {
    var p = prefix || '';
    return '<tr><td>' + U.esc(label) + '</td><td class="end ' + (cls || '') + '">' + p + U.fmt(amount) + ' ر.س</td></tr>';
  }
  function detailRow(label, amount, sub) {
    return '<div class="ed-item"><div class="ed-lbl">' + U.esc(label) + '</div><div class="ed-amt">' + U.esc(amount) + '</div><div class="ed-sub">' + U.esc(sub || '') + '</div></div>';
  }

  function basePrintCss() {
    return (
      '*{box-sizing:border-box;margin:0;padding:0}' +
      'body{font-family:"Segoe UI",Tahoma,sans-serif;background:#f5f5f0;color:#191611;font-size:12px;line-height:1.7;padding:20px}' +
      '.print-header{display:flex;justify-content:space-between;align-items:flex-start;padding:18px 22px;background:#fff;border:1px solid #e6e0d3;border-radius:14px;margin-bottom:14px}' +
      '.ph-brand{display:flex;align-items:center;gap:12px}' +
      '.ph-mark{width:42px;height:42px;border-radius:11px;background:#7c1f2c;color:#fff;font-weight:700;font-size:20px;display:grid;place-items:center}' +
      '.ph-brand b{display:block;font-size:15px;font-weight:700}' +
      '.ph-brand small{display:block;font-size:10px;color:#8b8373}' +
      '.ph-meta{text-align:left;font-size:11px;color:#575146}' +
      '.ph-meta b{display:block;font-size:17px;font-weight:700;color:#191611;margin:2px 0}' +
      '.ph-meta small{display:block;font-size:10px;color:#8b8373}' +
      '.print-footer{margin-top:16px;padding-top:12px;border-top:1px solid #e6e0d3;display:flex;justify-content:space-between;font-size:10px;color:#8b8373}' +
      '@media print{body{padding:0;background:#fff}@page{margin:14mm;size:A4}}'
    );
  }

  function printTableCss() {
    return basePrintCss() +
      '@page{size:A4 landscape;margin:10mm}' +
      '.print-table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #d8d4cc;border-radius:10px;overflow:hidden;box-shadow:none}' +
      '.print-table thead th{background:#f6f2ea;border-bottom:1px solid #d8d4cc;padding:8px 7px;text-align:start;font-size:9px;font-weight:700;color:#575146;white-space:nowrap}' +
      '.print-table thead th.end{text-align:end}' +
      '.print-table tbody td{padding:7px;border-bottom:1px solid #ede8dd;font-size:10px;color:#191611;white-space:nowrap}' +
      '.print-table tbody tr:nth-child(even) td{background:#fbfaf8}' +
      '.print-table tbody tr:last-child td{border-bottom:0}' +
      '.print-table td.end{text-align:end;direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums}' +
      '.print-table td.name{font-weight:600;min-width:130px}' +
      '.print-table td.paid{color:#1e6b4d}' +
      '.print-table td.due{color:#a8452b}' +
      '.print-table tfoot td{padding:8px 7px;background:#f6f2ea;font-weight:700;color:#191611;border-top:2px solid #d8d4cc;font-size:10px;white-space:nowrap}' +
      '.print-table tfoot td.end{text-align:end;direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums}' +
      '.print-table tfoot td.paid{color:#1e6b4d}' +
      '.print-table tfoot td.due{color:#a8452b}';
  }

  function printCardsCss() {
    return basePrintCss() +
      '@page{size:A4;margin:14mm}' +
      '.print-totals{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;margin-bottom:16px}' +
      '.pt-box{background:#fff;border:1px solid #e6e0d3;border-radius:10px;padding:9px 11px;text-align:center}' +
      '.pt-box span{display:block;font-size:9px;color:#8b8373;font-weight:600;margin-bottom:2px}' +
      '.pt-box b{display:block;font-size:14px;font-weight:700;color:#191611;font-variant-numeric:tabular-nums}' +
      '.pt-box.paid b{color:#1e6b4d}' +
      '.pt-box.due b{color:#a8452b}' +
      '.emp-block{background:#fff;border:1px solid #e6e0d3;border-radius:14px;padding:16px 18px;margin-bottom:12px;page-break-inside:avoid;break-inside:avoid}' +
      '.emp-head{display:flex;justify-content:space-between;align-items:center;padding-bottom:10px;border-bottom:1px solid #e6e0d3;margin-bottom:10px}' +
      '.emp-name{display:flex;align-items:center;gap:10px;flex-wrap:wrap}' +
      '.emp-num{width:24px;height:24px;border-radius:50%;background:#f5e7e7;color:#7c1f2c;display:grid;place-items:center;font-size:11px;font-weight:700}' +
      '.emp-name b{font-size:14px;font-weight:700}' +
      '.emp-job{font-size:11px;color:#575146;background:#f6f2ea;padding:2px 7px;border-radius:5px}' +
      '.emp-org{font-size:10px;color:#7c1f2c;background:#f5e7e7;border:1px solid #e5c9ca;padding:1px 6px;border-radius:5px}' +
      '.emp-status{padding:5px 11px;border-radius:20px;font-size:11px;font-weight:700;white-space:nowrap}' +
      '.emp-status.paid{background:#e6f0e9;color:#1e6b4d;border:1px solid #bcd9c9}' +
      '.emp-status.due{background:#f8e9e2;color:#a8452b;border:1px solid #e9cabb}' +
      '.emp-info{display:grid;grid-template-columns:repeat(4,1fr);gap:8px 14px;padding-bottom:10px;border-bottom:1px dashed #e6e0d3;margin-bottom:12px}' +
      '.ic-cell{min-width:0}' +
      '.ic-lbl{display:block;font-size:9px;color:#8b8373;font-weight:600;margin-bottom:1px}' +
      '.ic-val{display:block;font-size:11.5px;color:#191611;font-weight:600;overflow-wrap:anywhere}' +
      '.emp-table{width:100%;border-collapse:collapse;margin-bottom:12px}' +
      '.emp-table th,.emp-table td{padding:6px 8px;border-bottom:1px solid #ede8dd;font-size:11px;text-align:start}' +
      '.emp-table thead th{background:#f6f2ea;font-size:9px;color:#8b8373;font-weight:700;text-transform:uppercase}' +
      '.emp-table th.end,.emp-table td.end{text-align:end;direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums}' +
      '.emp-table tfoot td{padding-top:9px;font-size:12px;font-weight:700;border-top:2px solid #e6e0d3;border-bottom:0;color:#191611}' +
      '.emp-table td.paid{color:#1e6b4d}' +
      '.emp-table td.due{color:#a8452b}' +
      '.emp-details{padding-top:10px;border-top:1px dashed #e6e0d3}' +
      '.ed-title{font-size:10px;font-weight:700;color:#8b8373;margin-bottom:8px}' +
      '.ed-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:5px 14px}' +
      '.ed-item{display:grid;grid-template-columns:1fr auto;gap:2px 8px;padding:5px 8px;border-radius:6px;background:#f6f2ea;border:1px solid #ede8dd;font-size:10.5px}' +
      '.ed-lbl{font-weight:600;color:#575146}' +
      '.ed-amt{font-weight:700;color:#191611;font-variant-numeric:tabular-nums;direction:ltr}' +
      '.ed-sub{grid-column:1/-1;font-size:9px;color:#8b8373}' +
      '@media print and (max-width:1000px){.emp-info{grid-template-columns:repeat(2,1fr)}}';
  }

  global.Reports = { render: render };
})(window);