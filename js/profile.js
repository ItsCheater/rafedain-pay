/* profile.js — the employee's world: overview, payroll, attendance, documents, penalties, bonuses, notes + stop/resume. */
(function (global) {
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;
  var D = global.Domain;
  var UI = global.UI;
  var C = global.Charts;
  var OD = global.OrgData;

  var TABS = [
    { id: 'overview',   label: 'نظرة عامة', icon: 'grid' },
    { id: 'payroll',    label: 'الرواتب',    icon: 'wallet' },
    { id: 'attendance', label: 'الحضور',     icon: 'fingerprint' },
    { id: 'documents',  label: 'المستندات',  icon: 'folder' },
    { id: 'penalties',  label: 'جزاءات',     icon: 'alert' },
    { id: 'bonuses',    label: 'مكافآت',     icon: 'award' },
    { id: 'history',    label: 'السجل',      icon: 'clock' },
    { id: 'notes',      label: 'ملاحظات',    icon: 'file-text' }
  ];

  /* ============================================================
   * HEADER
   * ============================================================ */
  function header(emp, tab) {
    var totals = D.empTotals(emp);
    var currentMonth = App.currentPeriod();
    var currentDue = D.findDue(emp, currentMonth);
    var currentRem = currentDue ? D.dueRem(currentDue) : 0;
    var coverage = currentDue ? D.coverageOf(currentDue) : 0;

    var active = D.isActive(emp);
    var stopInfo = !active ? D.stoppedInfo(emp) : null;

    var statusDot = !active ? 'stopped'
                  : totals.remaining <= 0.004 && emp.dues.length > 0 ? 'paid'
                  : totals.hasPartial ? 'partial'
                  : emp.dues.length === 0 ? ''
                  : 'due';

    var orgLabel = emp.orgRole ? OD.roleLabel(emp.orgRole) : null;

    var actions = '';
    if (tab === 'payroll') {
      actions =
        '<button class="btn primary" type="button" data-act="pay" data-mutate>' + UI.icon('cash', 15) + ' تسجيل دفعة</button>' +
        '<button class="btn" type="button" data-act="advance" data-mutate>' + UI.icon('wallet', 15) + ' سلفة</button>' +
        '<button class="btn" type="button" data-act="meal" data-mutate>' + UI.icon('utensils', 15) + ' خصم وجبة</button>' +
        '<button class="btn" type="button" data-act="violation" data-mutate>' + UI.icon('fingerprint', 15) + ' مخالفة بصمة</button>' +
        '<span class="profile-action-sep"></span>' +
        '<button class="btn ghost" type="button" data-act="add-month" data-mutate>' + UI.icon('calendar-plus', 15) + ' شهر جديد</button>';
    } else if (tab === 'documents') {
      actions = '<button class="btn primary" type="button" data-act="add-doc" data-mutate>' + UI.icon('file-plus', 15) + ' إضافة مستند</button>';
    } else if (tab === 'attendance') {
      actions = '<button class="btn primary" type="button" data-act="violation" data-mutate>' + UI.icon('fingerprint', 15) + ' تسجيل مخالفة</button>';
    } else if (tab === 'penalties') {
      actions = '<button class="btn primary" type="button" data-act="penalty" data-mutate>' + UI.icon('alert', 15) + ' تسجيل جزاء</button>';
    } else if (tab === 'bonuses') {
      actions = '<button class="btn primary" type="button" data-act="bonus" data-mutate>' + UI.icon('award', 15) + ' تسجيل مكافأة</button>';
    } else {
      actions =
        '<button class="btn primary" type="button" data-act="pay" data-mutate>' + UI.icon('cash', 15) + ' تسجيل دفعة</button>' +
        '<button class="btn" type="button" data-act="edit" data-mutate>' + UI.icon('edit', 15) + ' تعديل';
    }
    actions +=
      '<span class="profile-action-sep"></span>' +
      '<button class="btn ghost" type="button" data-act="photo" data-mutate>' + UI.icon('camera', 15) + ' صورة</button>' +
      (active
        ? '<button class="btn ghost danger" type="button" data-act="stop" data-mutate>' + UI.icon('user-x', 15) + ' إيقاف عن العمل</button>'
        : '<button class="btn primary" type="button" data-act="resume" data-mutate>' + UI.icon('refresh', 15) + ' إعادة للعمل</button>') +
      '<button class="btn ghost danger" type="button" data-act="delete" data-mutate>' + UI.icon('trash', 15) + ' حذف الموظف</button>' +
      '<button class="btn ghost" type="button" data-act="back">' + UI.icon('arrow-right', 15) + ' الفريق</button>';

    var stopBanner = '';
    if (!active && stopInfo) {
      stopBanner = '<div class="stop-banner">' +
        UI.icon('alert', 18) +
        '<div class="sb-body">' +
          '<b>موقوف عن العمل</b>' +
          '<span>منذ ' + U.shortDate(stopInfo.date) + (stopInfo.reason ? ' · ' + U.esc(stopInfo.reason) : '') +
          (stopInfo.note ? ' — ' + U.esc(stopInfo.note) : '') + '</span>' +
        '</div>' +
      '</div>';
    }

    return '<section class="profile-head' + (!active ? ' stopped' : '') + '">' +
      '<div class="profile-avatar">' +
        '<div style="position:relative;display:inline-block">' +
          UI.avatar(emp, { size: 'xl' }) +
          (statusDot
            ? '<span class="status-dot ' + statusDot + '" style="position:absolute;bottom:2px;inset-inline-end:2px;width:16px;height:16px;border-radius:50%;border:3px solid var(--surface);background:var(--' + (statusDot === 'stopped' ? 'due' : statusDot) + ')"></span>'
            : '') +
        '</div>' +
      '</div>' +
      '<div class="profile-id">' +
        '<div class="profile-eyebrow">' +
          (!active ? '<span class="badge stopped">موقوف</span>' : UI.statusPill(D.statusOf(emp, currentMonth))) +
          '<span class="profile-code">' + U.esc(emp.id || '—') + '</span>' +
          UI.sponsor(emp) +
        '</div>' +
        '<h1 class="profile-name">' + U.esc(emp.name) + '</h1>' +
        (emp.jobTitle ? '<div class="profile-role">' + U.esc(emp.jobTitle) + '</div>' : '') +
        (orgLabel ? '<div class="profile-role" style="color:var(--brand)">' + U.esc(orgLabel) + '</div>' : '') +
        '<div class="profile-meta">' +
          '<span>' + UI.icon('cash', 12) + ' <b>' + U.fmt(emp.salary) + '</b> ر.س/شهر</span>' +
          (emp.insured ? '<span style="color:var(--paid)">' + UI.icon('shield', 12) + ' <b>مؤمن بالكامل</b></span>' : '') +
          (emp.phone ? '<span>' + UI.icon('phone', 12) + ' <b>' + U.esc(emp.phone) + '</b></span>' : '') +
          (emp.hireDate ? '<span>' + UI.icon('calendar', 12) + ' ابتدأ ' + U.shortDate(emp.hireDate) + '</span>' : '') +
          '<span>' + UI.icon('layers', 12) + ' <b>' + emp.dues.length + '</b> شهر مسجّل</span>' +
        '</div>' +
      '</div>' +
      '<div class="profile-side">' +
        '<div class="profile-fig">' +
          '<div class="pf-lbl">المتبقي هذا الشهر</div>' +
          '<div class="pf-val"><span class="v">' + U.fmt(currentRem) + '</span><span class="u">ر.س</span></div>' +
          '<div class="pf-sub">' + (currentDue ? 'من ' + U.fmt(currentDue.amount) + ' ر.س' : 'لا مستحق') + '</div>' +
        '</div>' +
        '<div class="profile-ring">' +
          C.ring(coverage, { size: 100, stroke: 8 }) +
          '<div class="prc" style="position:absolute">' + Math.round(coverage) + '%</div>' +
          '<div class="prl" style="position:absolute;margin-top:44px">مغطّى</div>' +
        '</div>' +
      '</div>' +
      stopBanner +
      '<div class="profile-actions">' + actions + '</div>' +
    '</section>';
  }

  /* ============================================================
   * TAB: OVERVIEW
   * ============================================================ */
  function tabOverview(emp) {
    var totals = D.empTotals(emp);
    var history = D.history(emp, 12);
    var last = history[history.length - 1] || null;

    var html = '<div class="overview-grid">';

    html += '<div class="overview-col">';

    html += '<section class="card split-card">' +
      '<div class="card-head"><div><div class="card-title">ملخص تراكمي</div><div class="card-sub">مجموع كل الأشهر المسجّلة</div></div></div>' +
      '<div class="breakdown">' +
        '<div class="bd-row"><div class="bd-ic base">' + UI.icon('coins', 13) + '</div><div class="bd-lbl">إجمالي المستحقات</div><div class="bd-val">' + U.fmt(totals.totalDues) + ' ر.س</div></div>' +
        '<div class="bd-row"><div class="bd-ic pay">' + UI.icon('cash', 13) + '</div><div class="bd-lbl">المدفوع</div><div class="bd-val">' + U.fmt(totals.totalPaid) + ' ر.س</div></div>' +
        '<div class="bd-row"><div class="bd-ic adv">' + UI.icon('wallet', 13) + '</div><div class="bd-lbl">السلف (' + totals.advCount + ')</div><div class="bd-val">' + U.fmt(totals.totalAdv) + ' ر.س</div></div>' +
        '<div class="bd-row"><div class="bd-ic ded">' + UI.icon('fingerprint', 13) + '</div><div class="bd-lbl">خصومات</div><div class="bd-val">' + U.fmt(totals.totalRebate) + ' ر.س</div></div>' +
        (totals.totalPenalties ? '<div class="bd-row"><div class="bd-ic ded">' + UI.icon('alert', 13) + '</div><div class="bd-lbl">جزاءات</div><div class="bd-val" style="color:var(--due)">' + U.fmt(totals.totalPenalties) + ' ر.س</div></div>' : '') +
        (totals.totalBonuses ? '<div class="bd-row"><div class="bd-ic pay">' + UI.icon('award', 13) + '</div><div class="bd-lbl">مكافآت</div><div class="bd-val" style="color:var(--paid)">+' + U.fmt(totals.totalBonuses) + ' ر.س</div></div>' : '') +
        '<div class="bd-row total"><div class="bd-ic base" style="background:var(--surface-2);color:var(--ink-3)">' + UI.icon('receipt', 13) + '</div><div class="bd-lbl">المتبقي</div><div class="bd-val">' + U.fmt(totals.remaining) + ' ر.س</div></div>' +
      '</div>' +
    '</section>';

    var maxAmt = 0;
    history.forEach(function (h) { if (h.amount > maxAmt) maxAmt = h.amount; });
    if (!maxAmt) maxAmt = 1;

    html += '<section class="card split-card">' +
      '<div class="card-head"><div><div class="card-title">آخر 12 شهر</div><div class="card-sub">التغطية والأشهر</div></div>' +
        '<span class="card-link" data-act="goto-payroll">التفاصيل ' + UI.icon('chevron-left', 12) + '</span></div>' +
      (history.length
        ? '<div class="history-chart">' + history.map(function (h) {
            var hgt = Math.round((h.amount / maxAmt) * 82);
            var coveredH = Math.round(hgt * (h.coverage / 100));
            return '<div class="hc-col">' +
              '<div class="hc-bar-wrap" style="height:88px"><div class="hc-bar" style="height:' + Math.max(2, hgt) + 'px"><i style="height:' + coveredH + 'px"></i></div></div>' +
              '<div class="hc-val">' + U.fmt(h.remaining) + '</div>' +
              '<div class="hc-lbl">' + U.esc(I.monthShort(h.month)) + '</div>' +
            '</div>';
          }).join('') + '</div>'
        : '<div style="padding:24px;text-align:center;color:var(--ink-3);font-size:11px">لا أشهر مسجّلة بعد</div>') +
    '</section>';

    html += '</div>';

    html += '<div class="overview-col">';

    html += '<section class="card id-card">' +
      '<div class="id-card-head">' +
        '<div><div class="card-title">البيانات الشخصية</div><div class="card-sub">المعلومات التعريفية</div></div>' +
        '<button class="icon-btn subtle sm" type="button" data-act="edit" data-mutate>' + UI.icon('edit', 14) + '</button>' +
      '</div>' +
      '<div class="id-body">' +
        '<div class="id-field"><div class="idf-lbl">الاسم</div><div class="idf-val">' + U.esc(emp.name) + '</div></div>' +
        '<div class="id-field"><div class="idf-lbl">المسمى الوظيفي</div><div class="idf-val ' + (emp.jobTitle ? '' : 'empty') + '">' + U.esc(emp.jobTitle || 'غير محدد') + '</div></div>' +
        '<div class="id-field"><div class="idf-lbl">الدور التنظيمي</div><div class="idf-val ' + (emp.orgRole ? '' : 'empty') + '">' + U.esc(emp.orgRole ? OD.roleLabel(emp.orgRole) : 'غير معيّن') + '</div></div>' +
        '<div class="id-field"><div class="idf-lbl">رقم الهوية</div><div class="idf-val ltr ' + (emp.nationalId ? '' : 'empty') + '">' + U.esc(emp.nationalId || 'غير مسجّل') + '</div></div>' +
        '<div class="id-field"><div class="idf-lbl">انتهاء الهوية</div><div class="idf-val ' + (emp.idExpiry ? '' : 'empty') + '">' + (emp.idExpiry ? U.shortDate(emp.idExpiry) : 'غير مسجّل') + '</div></div>' +
        '<div class="id-field"><div class="idf-lbl">الجوال</div><div class="idf-val ltr ' + (emp.phone ? '' : 'empty') + '">' + U.esc(emp.phone || 'غير مسجّل') + '</div></div>' +
        '<div class="id-field"><div class="idf-lbl">البريد الإلكتروني</div><div class="idf-val ltr ' + (emp.email ? '' : 'empty') + '">' + U.esc(emp.email || 'غير مسجّل') + '</div></div>' +
        '<div class="id-field"><div class="idf-lbl">تاريخ المباشرة</div><div class="idf-val ' + (emp.hireDate ? '' : 'empty') + '">' + (emp.hireDate ? U.shortDate(emp.hireDate) : 'غير مسجّل') + '</div></div>' +
        '<div class="id-field"><div class="idf-lbl">الكفالة</div><div class="idf-val">' + (emp.sponsor === 'non' ? 'غير مكفول' : 'مكفول') + '</div></div>' +
        '<div class="id-field"><div class="idf-lbl">الراتب الأساسي</div><div class="idf-val ltr">' + U.fmt(emp.salaryBase != null ? emp.salaryBase : emp.salary) + ' ر.س</div></div>' +
        '<div class="id-field"><div class="idf-lbl">البدلات</div><div class="idf-val ltr">' + U.fmt(emp.salaryAllowances || 0) + ' ر.س</div></div>' +
        '<div class="id-field"><div class="idf-lbl">التأمين</div><div class="idf-val">' + (emp.insured ? '<span style="color:var(--paid);font-weight:700">مؤمن بالكامل</span>' : 'غير مؤمن') + '</div></div>' +
      '</div>' +
    '</section>';

    if (emp.sponsor === 'non' && emp.sponsorData) {
      var sp = emp.sponsorData;
      html += '<section class="card split-card">' +
        '<div class="card-head"><div><div class="card-title">بيانات الكفيل</div><div class="card-sub">معلومات الكفيل والملاحظات</div></div></div>' +
        '<div class="id-body" style="padding:0">' +
          '<div class="id-field"><div class="idf-lbl">اسم الكفيل</div><div class="idf-val ' + (sp.name ? '' : 'empty') + '">' + U.esc(sp.name || 'غير مسجّل') + '</div></div>' +
          '<div class="id-field"><div class="idf-lbl">رقم الهوية</div><div class="idf-val ltr ' + (sp.idNumber ? '' : 'empty') + '">' + U.esc(sp.idNumber || 'غير مسجّل') + '</div></div>' +
          '<div class="id-field"><div class="idf-lbl">الجوال</div><div class="idf-val ltr ' + (sp.phone ? '' : 'empty') + '">' + U.esc(sp.phone || 'غير مسجّل') + '</div></div>' +
          '<div class="id-field"><div class="idf-lbl">صلة القرابة</div><div class="idf-val ' + (sp.relation ? '' : 'empty') + '">' + U.esc(sp.relation || 'غير مسجّل') + '</div></div>' +
          (sp.note ? '<div class="id-field" style="grid-column:1/-1"><div class="idf-lbl">ملاحظة</div><div class="idf-val">' + U.esc(sp.note) + '</div></div>' : '') +
        '</div>' +
      '</section>';
    }

    if (emp.bankAccount && (emp.bankAccount.bankName || emp.bankAccount.iban || emp.bankAccount.accountNumber)) {
      var bk = emp.bankAccount;
      html += '<section class="card split-card">' +
        '<div class="card-head"><div><div class="card-title">الحساب البنكي</div><div class="card-sub">بيانات التحويل</div></div></div>' +
        '<div class="id-body" style="padding:0">' +
          '<div class="id-field"><div class="idf-lbl">البنك</div><div class="idf-val">' + U.esc(bk.bankName || '—') + '</div></div>' +
          '<div class="id-field"><div class="idf-lbl">المستفيد</div><div class="idf-val">' + U.esc(bk.beneficiary || '—') + '</div></div>' +
          (bk.iban ? '<div class="id-field" style="grid-column:1/-1"><div class="idf-lbl">IBAN</div><div class="idf-val ltr">' + U.esc(bk.iban) + '</div></div>' : '') +
          (bk.accountNumber ? '<div class="id-field" style="grid-column:1/-1"><div class="idf-lbl">رقم الحساب</div><div class="idf-val ltr">' + U.esc(bk.accountNumber) + '</div></div>' : '') +
          (bk.note ? '<div class="id-field" style="grid-column:1/-1"><div class="idf-lbl">ملاحظات</div><div class="idf-val">' + U.esc(bk.note) + '</div></div>' : '') +
        '</div>' +
      '</section>';
    }

    if (last && last.due) {
      var comp = D.dueComposition(last.due);
      html += '<section class="card split-card">' +
        '<div class="card-head"><div><div class="card-title">' + U.esc(last.label) + '</div><div class="card-sub">آخر شهر مسجّل</div></div>' +
          '<span class="card-link" data-act="goto-payroll">' + UI.icon('chevron-left', 12) + '</span></div>' +
        '<div class="bd-bar">' +
          '<i class="pay" style="width:' + (comp.amount ? (comp.paid / comp.amount * 100) : 0) + '%"></i>' +
          '<i class="adv" style="width:' + (comp.amount ? (comp.adv / comp.amount * 100) : 0) + '%"></i>' +
          '<i class="ded" style="width:' + (comp.amount ? (comp.ded / comp.amount * 100) : 0) + '%"></i>' +
          '<i class="rem" style="width:' + (comp.amount ? (comp.remaining / comp.amount * 100) : 0) + '%"></i>' +
        '</div>' +
        '<div class="breakdown">' +
          '<div class="bd-row"><div class="bd-lbl">المبلغ</div><div class="bd-val">' + U.fmt(comp.amount) + ' ر.س</div></div>' +
          '<div class="bd-row"><div class="bd-lbl">المدفوع</div><div class="bd-val" style="color:var(--paid)">' + U.fmt(comp.paid) + ' ر.س</div></div>' +
          '<div class="bd-row"><div class="bd-lbl">السلف + خصومات</div><div class="bd-val" style="color:var(--due)">' + U.fmt(comp.adv + comp.ded) + ' ر.س</div></div>' +
          (comp.bonuses ? '<div class="bd-row"><div class="bd-lbl">مكافآت</div><div class="bd-val" style="color:var(--paid)">+' + U.fmt(comp.bonuses) + ' ر.س</div></div>' : '') +
          '<div class="bd-row total"><div class="bd-lbl">المتبقي</div><div class="bd-val">' + U.fmt(comp.remaining) + ' ر.س</div></div>' +
        '</div>' +
      '</section>';
    }

    html += '</div></div>';
    return html;
  }

  /* ============================================================
   * TAB: PAYROLL
   * ============================================================ */
  function tabPayroll(emp) {
    var months = D.duesSorted(emp);
    if (!months.length) {
      return UI.emptyState('wallet', 'لا رواتب مسجّلة', 'أضف أول شهر لهذا الموظف لتبدأ متابعة الرواتب.',
        '<button class="btn primary" data-act="add-month" data-mutate>' + UI.icon('calendar-plus', 16) + ' إضافة شهر</button>');
    }
    return '<div>' + months.map(function (due) {
      var comp = D.dueComposition(due);
      var advChips = (due.advances || []).map(function (a) {
        return '<span class="chip adv">سلفة <b>' + U.fmt(a.amount) + ' ر.س</b> — ' + U.esc(a.date) +
          ' <span style="font-size:9px;opacity:.7">' + I.methodLabel(a.method) + '</span>' +
          ' <button type="button" data-view="adv|' + a.id + '" data-due="' + due.id + '">' + UI.icon('eye', 10) + '</button>' +
          ' <button type="button" data-del="adv|' + a.id + '" data-due="' + due.id + '" data-mutate>' + UI.icon('x', 10) + '</button>' +
        '</span>';
      }).join('');
      var payChips = (due.proofs || []).map(function (p, idx) {
        return '<span class="chip pay">دفع <b>' + U.fmt(p.amount) + ' ر.س</b> — ' + U.esc(p.date) +
          ' <span style="font-size:9px;opacity:.7">' + I.methodLabel(p.method) + '</span>' +
          ' <button type="button" data-view="pay|' + idx + '" data-due="' + due.id + '">' + UI.icon('eye', 10) + '</button>' +
          ' <button type="button" data-del="pay|' + idx + '" data-due="' + due.id + '" data-mutate>' + UI.icon('x', 10) + '</button>' +
        '</span>';
      }).join('');
      var rebChips = Object.keys(due.attendance || {}).filter(function (k) {
        return due.attendance[k] && due.attendance[k].rebate > 0;
      }).map(function (k) {
        var rec = due.attendance[k];
        return '<span class="chip reb">مخالفة يوم ' + k + ' (' + I.kind(rec.kind).short + ') <b>' + U.fmt(rec.rebate) + ' ر.س</b>' +
          (rec.proofId ? ' <button type="button" data-view="fp|' + k + '" data-due="' + due.id + '">' + UI.icon('eye', 10) + '</button>' : '') +
          ' <button type="button" data-del="fp|' + k + '" data-due="' + due.id + '" data-mutate>' + UI.icon('x', 10) + '</button>' +
        '</span>';
      }).join('');
      var mealChips = (due.meals || []).map(function (m) {
        var paidM = m.paidAmount != null ? m.paidAmount : m.amount;
        return '<span class="chip reb">وجبة' + (m.note ? ' (' + U.esc(m.note) + ')' : '') + ' <b>' + U.fmt(paidM) + ' ر.س</b>' +
          (m.proofId ? ' <button type="button" data-view="meal|' + m.id + '" data-due="' + due.id + '">' + UI.icon('eye', 10) + '</button>' : '') +
          ' <button type="button" data-del="meal|' + m.id + '" data-due="' + due.id + '" data-mutate>' + UI.icon('x', 10) + '</button>' +
        '</span>';
      }).join('');
      var penChips = (due.penalties || []).map(function (p) {
        return '<span class="chip reb">جزاء' + (p.note ? ' (' + U.esc(p.note) + ')' : '') + ' <b>' + U.fmt(p.amount) + ' ر.س</b>' +
          ' <button type="button" data-del="penalty|' + p.id + '" data-due="' + due.id + '" data-mutate>' + UI.icon('x', 10) + '</button>' +
        '</span>';
      }).join('');
      var bonChips = (due.bonuses || []).map(function (b) {
        return '<span class="chip pay">مكافأة' + (b.note ? ' (' + U.esc(b.note) + ')' : '') + ' <b>' + U.fmt(b.amount) + ' ر.س</b>' +
          ' <button type="button" data-del="bonus|' + b.id + '" data-due="' + due.id + '" data-mutate>' + UI.icon('x', 10) + '</button>' +
        '</span>';
      }).join('');

      var anyChips = advChips || payChips || rebChips || mealChips || penChips || bonChips;

      return '<div class="month-block" data-month="' + due.id + '">' +
        '<div class="month-head">' +
          '<div class="mh-month">' +
            '<b>' + I.monthName(due.month) + '</b><small>' + due.year + '</small>' +
            (due.startDay && due.startDay > 1 ? '<span class="mh-start">من يوم ' + due.startDay + '</span>' : '') +
          '</div>' +
          '<div class="mh-cell"><span>الراتب</span><b>' + U.fmt(due.amount) + '</b></div>' +
          '<div class="mh-cell"><span>المدفوع</span><b class="paid">' + U.fmt(due.paidAmount || 0) + '</b></div>' +
          '<div class="mh-cell"><span>المتبقي</span><b class="' + (comp.remaining <= 0 ? 'paid' : 'due') + '">' + U.fmt(comp.remaining) + '</b></div>' +
          '<button class="mh-chev" type="button" data-toggle="' + due.id + '" aria-label="تفاصيل">' + UI.icon('chevron-down', 15) + '</button>' +
        '</div>' +
        '<div class="month-progress"><i style="width:' + (comp.coverage || 0) + '%"></i></div>' +
        '<div class="month-body hidden" data-body="' + due.id + '">' +
          '<div class="month-stats">' +
            '<div class="ms-box"><div class="ms-k">المستحق</div><div class="ms-v">' + U.fmt(comp.amount) + '</div></div>' +
            '<div class="ms-box paid"><div class="ms-k">المدفوع</div><div class="ms-v">' + U.fmt(comp.paid) + '</div></div>' +
            '<div class="ms-box adv"><div class="ms-k">السلف</div><div class="ms-v">' + U.fmt(comp.adv) + '</div></div>' +
            '<div class="ms-box due"><div class="ms-k">خصومات</div><div class="ms-v">' + U.fmt(comp.ded) + '</div></div>' +
          '</div>' +
          (anyChips
            ? '<div class="chips-block">' +
                (advChips ? '<div class="chips-label-row">' + UI.icon('wallet', 10) + ' السلف</div><div class="chips-list">' + advChips + '</div>' : '') +
                (payChips ? '<div class="chips-label-row" style="margin-top:10px">' + UI.icon('cash', 10) + ' الدفعات</div><div class="chips-list">' + payChips + '</div>' : '') +
                (rebChips ? '<div class="chips-label-row" style="margin-top:10px">' + UI.icon('fingerprint', 10) + ' المخالفات</div><div class="chips-list">' + rebChips + '</div>' : '') +
                (mealChips ? '<div class="chips-label-row" style="margin-top:10px">' + UI.icon('utensils', 10) + ' الوجبات</div><div class="chips-list">' + mealChips + '</div>' : '') +
                (penChips ? '<div class="chips-label-row" style="margin-top:10px">' + UI.icon('alert', 10) + ' الجزاءات</div><div class="chips-list">' + penChips + '</div>' : '') +
                (bonChips ? '<div class="chips-label-row" style="margin-top:10px">' + UI.icon('award', 10) + ' المكافآت</div><div class="chips-list">' + bonChips + '</div>' : '') +
              '</div>'
            : '<div style="padding:16px 0;text-align:center;color:var(--ink-3);font-size:10.5px">لا عمليات مسجّلة لهذا الشهر بعد</div>') +
          '<div class="month-actions">' +
            (comp.remaining > 0 ? '<button class="btn sm primary" type="button" data-pay="' + due.id + '" data-mutate>' + UI.icon('cash', 13) + ' دفعة</button>' : '') +
            '<button class="btn sm" type="button" data-advance="' + due.id + '" data-mutate>' + UI.icon('wallet', 13) + ' سلفة</button>' +
            '<button class="btn sm" type="button" data-meal="' + due.id + '" data-mutate>' + UI.icon('utensils', 13) + ' وجبة</button>' +
            '<button class="btn sm" type="button" data-violation="' + due.id + '" data-mutate>' + UI.icon('fingerprint', 13) + ' مخالفة</button>' +
            '<button class="btn sm" type="button" data-penalty="' + due.id + '" data-mutate>' + UI.icon('alert', 13) + ' جزاء</button>' +
            '<button class="btn sm" type="button" data-bonus="' + due.id + '" data-mutate>' + UI.icon('award', 13) + ' مكافأة</button>' +
            '<button class="btn sm ghost" type="button" data-edit-due="' + due.id + '" data-mutate>' + UI.icon('edit', 13) + ' تعديل</button>' +
            '<button class="btn sm ghost danger" type="button" data-del-due="' + due.id + '" data-mutate>' + UI.icon('trash', 13) + ' حذف</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';
  }

  /* ============================================================
   * TAB: ATTENDANCE
   * ============================================================ */
  function tabAttendance(emp) {
    var months = D.duesSorted(emp);
    if (!months.length) {
      return UI.emptyState('fingerprint', 'لا بصمات مسجّلة', 'أضف شهراً أولاً ثم سجّل المخالفات.');
    }
    var focus = months[0];
    var recs = focus.attendance || {};
    var dim = new Date(focus.year, focus.month, 0).getDate();
    var firstDow = new Date(focus.year, focus.month - 1, 1).getDay();
    var totalViol = 0, totalReb = 0;
    Object.keys(recs).forEach(function (k) {
      var r = recs[k];
      if (r && r.rebate > 0) { totalViol++; totalReb += Number(r.rebate) || 0; }
    });

    var html = '<div class="att-stats">' +
      '<div class="att-stat due"><div class="as-lbl">' + UI.icon('fingerprint', 12) + ' مخالفات</div><div class="as-val"><span class="v">' + totalViol + '</span></div></div>' +
      '<div class="att-stat brand"><div class="as-lbl">' + UI.icon('receipt', 12) + ' مجموع الخصم</div><div class="as-val"><span class="v">' + U.fmt(totalReb) + '</span><span class="u">ر.س</span></div></div>' +
      '<div class="att-stat adv"><div class="as-lbl">' + UI.icon('calendar', 12) + ' الشهر</div><div class="as-val"><span class="v" style="font-size:15px">' + I.monthName(focus.month) + ' ' + focus.year + '</span></div></div>' +
      '<div class="att-stat"><div class="as-lbl">' + UI.icon('check-circle', 12) + ' أيام حضور</div><div class="as-val"><span class="v">' + (dim - totalViol) + '</span><span class="u">/ ' + dim + '</span></div></div>' +
    '</div>';

    html += '<div class="att-grid">' +
      '<div class="att-col">' +
        '<section class="card split-card">' +
          '<div class="card-head"><div><div class="card-title">تقويم الشهر</div><div class="card-sub">' + I.monthName(focus.month) + ' ' + focus.year + '</div></div></div>' +
          '<div class="fp-cal">' +
            ['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'].map(function (d) {
              return '<div class="fp-dow' + (d === 'جمعة' ? ' weekend' : '') + '">' + d + '</div>';
            }).join('') +
            Array.apply(null, { length: firstDow }).map(function () { return '<div class="fp-cell blank"></div>'; }).join('') +
            Array.apply(null, { length: dim }).map(function (_, i) {
              var day = i + 1;
              var rec = recs[day];
              var cls = 'ok';
              var tag = '✓';
              if (rec && rec.rebate > 0) {
                cls = rec.kind === 'absent' ? 'absent' : 'late';
                tag = U.fmt(rec.rebate);
              }
              return '<div class="fp-cell ' + cls + '" data-fpday="' + day + '">' +
                '<div class="fpc-day">' + day + '</div>' +
                '<div class="fpc-tag">' + tag + '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
          '<div class="fp-legend" style="margin-top:12px">' +
            '<span><span class="sw" style="background:var(--paid-soft);border:1px solid var(--paid-line)"></span> حاضر</span>' +
            '<span><span class="sw" style="background:var(--due-soft);border:1px solid var(--due-line)"></span> مخالفة</span>' +
            '<span><span class="sw" style="background:var(--brand-soft);border:1px solid var(--brand-line)"></span> غياب</span>' +
          '</div>' +
        '</section>' +
      '</div>' +
      '<div class="att-col">' +
        '<section class="card split-card">' +
          '<div class="card-head"><div><div class="card-title">حسب النوع</div><div class="card-sub">توزيع المخالفات</div></div></div>' +
          '<div class="kind-list">' +
            ['checkin','checkout','absent'].map(function (k) {
              var n = 0, sum = 0;
              Object.keys(recs).forEach(function (day) {
                var r = recs[day];
                if (r && r.kind === k && r.rebate > 0) { n++; sum += Number(r.rebate) || 0; }
              });
              return '<div class="kind-row"><div class="kr-ic">' + UI.icon(I.kind(k).icon, 12) + '</div>' +
                '<div class="kr-lbl">' + I.kind(k).label + '</div>' +
                '<div class="kr-val">' + n + '</div>' +
                '<div class="kr-amt">' + U.fmt(sum) + ' ر.س</div></div>';
            }).join('') +
          '</div>' +
        '</section>' +
      '</div>' +
    '</div>';

    return html;
  }

  /* ============================================================
   * TAB: DOCUMENTS
   * ============================================================ */
  function tabDocuments(emp) {
    var docs = (emp.documents || []).slice().sort(function (a, b) {
      return String(b.addedAt || '').localeCompare(String(a.addedAt || ''));
    });
    if (!docs.length) {
      return UI.emptyState('folder', 'لا مستندات', 'أضف هوية، عقد عمل أو أي وثيقة تخص الموظف.',
        '<button class="btn primary" data-act="add-doc" data-mutate>' + UI.icon('file-plus', 16) + ' إضافة مستند</button>');
    }
    return '<div class="doc-grid">' + docs.map(function (doc, i) {
      var status = D.docStatus(doc);
      var type = I.docType(doc.type);
      var preview = doc.proofId ? S.proofUrl(doc.proofId) : null;
      return '<button class="doc-card" type="button" data-doc="' + doc.id + '" style="--i:' + i + '">' +
        '<div class="doc-thumb">' +
          (preview ? '<img src="' + U.esc(preview) + '" alt="" loading="lazy" />'
                   : '<div class="dt-ic">' + UI.icon(type.icon, 21) + '</div>') +
          '<span class="doc-status">' + UI.docFlag(status) + '</span>' +
          '<span class="doc-type">' + type.label + '</span>' +
        '</div>' +
        '<div class="doc-body">' +
          '<div class="doc-title">' + U.esc(doc.title) + '</div>' +
          '<div class="doc-meta"><span class="dm-date">' + U.esc(doc.issueDate ? U.shortDate(doc.issueDate) : '—') + '</span>' +
            (doc.expiryDate
              ? '<span class="' + (status.key === 'expired' ? 'dm-exp' : status.key === 'expiring' ? 'dm-warn' : '') + '">' +
                  (status.key === 'expired' ? 'منتهي' : status.key === 'expiring' ? 'قريب' : 'حتى ' + U.shortDate(doc.expiryDate)) + '</span>'
              : '') +
          '</div>' +
        '</div>' +
      '</button>';
    }).join('') + '</div>';
  }

  /* ============================================================
   * TAB: PENALTIES
   * ============================================================ */
  function tabPenalties(emp) {
    var all = [];
    (emp.dues || []).forEach(function (d) {
      (d.penalties || []).forEach(function (p) { all.push({ p: p, due: d }); });
    });
    all.sort(function (a, b) { return String(b.p.date || '').localeCompare(String(a.p.date || '')); });
    var totalPen = all.reduce(function (s, x) { return s + (Number(x.p.amount) || 0); }, 0);

    var html = '<div class="att-stats">' +
      '<div class="att-stat due"><div class="as-lbl">' + UI.icon('alert', 12) + ' عدد الجزاءات</div><div class="as-val"><span class="v">' + all.length + '</span></div></div>' +
      '<div class="att-stat brand"><div class="as-lbl">' + UI.icon('receipt', 12) + ' مجموع الجزاءات</div><div class="as-val"><span class="v">' + U.fmt(totalPen) + '</span><span class="u">ر.س</span></div></div>' +
    '</div>';

    if (!all.length) {
      return html + UI.emptyState('alert', 'لا جزاءات', 'لا توجد جزاءات مسجّلة لهذا الموظف.',
        '<button class="btn primary" data-act="penalty" data-mutate>' + UI.icon('plus', 16) + ' تسجيل جزاء</button>');
    }

    html += '<section class="card split-card">' +
      '<div class="card-head"><div><div class="card-title">سجل الجزاءات</div><div class="card-sub">' + all.length + ' جزاء</div></div></div>' +
      '<div class="note-list">' + all.map(function (x) {
        return '<div class="note-item">' +
          '<div style="width:28px;height:28px;border-radius:8px;background:var(--due-soft);color:var(--due);display:grid;place-items:center;flex:0 0 auto">' + UI.icon('alert', 14) + '</div>' +
          '<div style="flex:1">' +
            '<div style="font-size:12px;font-weight:600;color:var(--ink)">' + (x.p.note ? U.esc(x.p.note) : 'جزاء') + '</div>' +
            '<div class="ni-meta">' + I.monthName(x.due.month) + ' ' + x.due.year + ' · ' + U.esc(x.p.date || '') + (x.p.recordedBy ? ' · ' + U.esc(S.userDisplay(x.p.recordedBy)) : '') + '</div>' +
          '</div>' +
          '<div style="font-size:14px;font-weight:700;color:var(--due);font-variant-numeric:tabular-nums;direction:ltr">−' + U.fmt(x.p.amount) + '</div>' +
          '<button class="icon-btn sm danger" type="button" data-del-penalty="' + U.esc(x.p.id) + '" data-due="' + U.esc(x.due.id) + '" data-mutate>' + UI.icon('trash', 12) + '</button>' +
        '</div>';
      }).join('') + '</div>' +
    '</section>';

    return html;
  }

  /* ============================================================
   * TAB: BONUSES
   * ============================================================ */
  function tabBonuses(emp) {
    var all = [];
    (emp.dues || []).forEach(function (d) {
      (d.bonuses || []).forEach(function (b) { all.push({ b: b, due: d }); });
    });
    all.sort(function (a, b) { return String(b.b.date || '').localeCompare(String(a.b.date || '')); });
    var totalBon = all.reduce(function (s, x) { return s + (Number(x.b.amount) || 0); }, 0);

    var html = '<div class="att-stats">' +
      '<div class="att-stat paid"><div class="as-lbl">' + UI.icon('award', 12) + ' عدد المكافآت</div><div class="as-val"><span class="v">' + all.length + '</span></div></div>' +
      '<div class="att-stat brand"><div class="as-lbl">' + UI.icon('receipt', 12) + ' مجموع المكافآت</div><div class="as-val"><span class="v" style="color:var(--paid)">' + U.fmt(totalBon) + '</span><span class="u">ر.س</span></div></div>' +
    '</div>';

    if (!all.length) {
      return html + UI.emptyState('award', 'لا مكافآت', 'لا توجد مكافآت مسجّلة لهذا الموظف.',
        '<button class="btn primary" data-act="bonus" data-mutate>' + UI.icon('plus', 16) + ' تسجيل مكافأة</button>');
    }

    html += '<section class="card split-card">' +
      '<div class="card-head"><div><div class="card-title">سجل المكافآت</div><div class="card-sub">' + all.length + ' مكافأة</div></div></div>' +
      '<div class="note-list">' + all.map(function (x) {
        return '<div class="note-item">' +
          '<div style="width:28px;height:28px;border-radius:8px;background:var(--paid-soft);color:var(--paid);display:grid;place-items:center;flex:0 0 auto">' + UI.icon('award', 14) + '</div>' +
          '<div style="flex:1">' +
            '<div style="font-size:12px;font-weight:600;color:var(--ink)">' + (x.b.note ? U.esc(x.b.note) : 'مكافأة') + '</div>' +
            '<div class="ni-meta">' + I.monthName(x.due.month) + ' ' + x.due.year + ' · ' + U.esc(x.b.date || '') + (x.b.recordedBy ? ' · ' + U.esc(S.userDisplay(x.b.recordedBy)) : '') + '</div>' +
          '</div>' +
          '<div style="font-size:14px;font-weight:700;color:var(--paid);font-variant-numeric:tabular-nums;direction:ltr">+' + U.fmt(x.b.amount) + '</div>' +
          '<button class="icon-btn sm danger" type="button" data-del-bonus="' + U.esc(x.b.id) + '" data-due="' + U.esc(x.due.id) + '" data-mutate>' + UI.icon('trash', 12) + '</button>' +
        '</div>';
      }).join('') + '</div>' +
    '</section>';

    return html;
  }

  /* ============================================================
   * TAB: HISTORY (stop/resume timeline + all events)
   * ============================================================ */
  function tabHistory(emp) {
    var hist = D.stopHistory(emp);
    var active = D.isActive(emp);

    var html = '<div class="att-stats">' +
      '<div class="att-stat ' + (active ? 'paid' : 'due') + '"><div class="as-lbl">' + UI.icon(active ? 'check-circle' : 'alert', 12) + ' الحالة</div><div class="as-val"><span class="v" style="font-size:15px">' + I.statusLabel(active) + '</span></div></div>' +
      '<div class="att-stat brand"><div class="as-lbl">' + UI.icon('clock', 12) + ' عدد التغييرات</div><div class="as-val"><span class="v">' + hist.length + '</span></div></div>' +
    '</div>';

    if (!hist.length) {
      return html + UI.emptyState('clock', 'لا سجل', 'لم يسبق لهذا الموظف أن أُوقف أو أُعيد للعمل.');
    }

    html += '<section class="card split-card">' +
      '<div class="card-head"><div><div class="card-title">سجل الإيقاف والعودة</div><div class="card-sub">الأحداث مرتبة من الأحدث</div></div></div>' +
      '<div class="stop-timeline">' + hist.map(function (h) {
        var isStop = h.action === 'stop';
        return '<div class="st-item ' + (isStop ? 'stop' : 'resume') + '">' +
          '<div class="st-dot">' + UI.icon(isStop ? 'user-x' : 'refresh', 14) + '</div>' +
          '<div class="st-body">' +
            '<div class="st-head">' +
              '<b>' + I.stopActionLabel(h.action) + '</b>' +
              '<span class="st-date">' + U.shortDate(h.date) + '</span>' +
            '</div>' +
            (h.reason ? '<div class="st-reason">السبب: ' + U.esc(h.reason) + '</div>' : '') +
            (h.note ? '<div class="st-note">' + U.esc(h.note) + '</div>' : '') +
            (h.by ? '<div class="st-meta">سجّلها: ' + U.esc(S.userDisplay(h.by) || h.by) + (h.at ? ' · ' + U.relTime(h.at) : '') + '</div>' : '') +
          '</div>' +
        '</div>';
      }).join('') + '</div>' +
    '</section>';

    return html;
  }

  /* ============================================================
   * TAB: NOTES
   * ============================================================ */
  function tabNotes(emp) {
    var notes = (emp.notes || []).slice().sort(function (a, b) {
      return String(b.at || '').localeCompare(String(a.at || ''));
    });
    var body = notes.length
      ? '<div class="note-list">' + notes.map(function (n) {
          return '<div class="note-item"><span class="ni-dot"></span>' +
            '<div style="flex:1">' + U.esc(n.text) +
              '<div class="ni-meta">' + U.esc(S.userDisplay(n.by) || n.by || '') + ' · ' + U.relTime(n.at) + '</div>' +
            '</div>' +
            '<button class="icon-btn sm danger" type="button" data-del-note="' + n.id + '" data-mutate>' + UI.icon('trash', 12) + '</button>' +
          '</div>';
        }).join('') + '</div>'
      : '<div style="padding:24px;text-align:center;color:var(--ink-3);font-size:11px">لا ملاحظات بعد</div>';

    return '<section class="card split-card">' +
      '<div class="card-head"><div><div class="card-title">ملاحظات</div><div class="card-sub">ملاحظات داخلية عن الموظف</div></div>' +
        '<button class="btn sm primary" type="button" data-add-note data-mutate>' + UI.icon('plus', 13) + ' إضافة</button>' +
      '</div>' + body +
    '</section>';
  }

  /* ============================================================
   * RENDER
   * ============================================================ */
  function render(view, ctx, route) {
    var db = ctx.db;
    var emp = db.employees.find(function (e) { return e.id === route.id; });
    if (!emp) {
      view.innerHTML = UI.emptyState('user-x', 'موظف غير موجود', 'ربما تم حذفه أو الرابط غير صحيح.',
        '<button class="btn primary" data-act="back">العودة للفريق</button>');
      view.onclick = function (e) {
        if (e.target.closest('[data-act="back"]')) App.go('#/roster');
      };
      return;
    }
    var tab = route.tab || 'overview';

    var html = '<div class="profile">' +
      header(emp, tab) +
      '<div class="tabs">' + TABS.map(function (t) {
        return '<a class="tab' + (t.id === tab ? ' active' : '') + '" href="#/employee/' +
          encodeURIComponent(emp.id) + '/' + t.id + '">' + UI.icon(t.icon, 14) + ' ' + t.label + '</a>';
      }).join('') + '</div>' +
      '<div class="profile-tab-content">' +
        (tab === 'payroll' ? tabPayroll(emp)
        : tab === 'attendance' ? tabAttendance(emp)
        : tab === 'documents' ? tabDocuments(emp)
        : tab === 'penalties' ? tabPenalties(emp)
        : tab === 'bonuses' ? tabBonuses(emp)
        : tab === 'history' ? tabHistory(emp)
        : tab === 'notes' ? tabNotes(emp)
        : tabOverview(emp)) +
      '</div>' +
    '</div>';

    view.innerHTML = html;
    wire(view, emp);
  }

  function wire(view, emp) {
    view.onclick = function (e) {
      var btn = e.target.closest('button, a, [data-act]');
      if (!btn) return;

      var act = btn.getAttribute('data-act');
      if (act === 'pay') { if (global.App.canMutate()) global.Forms.openPay(emp.id); return; }
      if (act === 'advance') { if (global.App.canMutate()) global.Forms.openAdvance(emp.id); return; }
      if (act === 'meal') { if (global.App.canMutate()) global.Forms.openMeal(emp.id); return; }
      if (act === 'violation') { if (global.App.canMutate()) global.Forms.openViolation(emp.id); return; }
      if (act === 'penalty') { if (global.App.canMutate()) global.Forms.openPenalty(emp.id); return; }
      if (act === 'bonus') { if (global.App.canMutate()) global.Forms.openBonus(emp.id); return; }
      if (act === 'add-month') { if (global.App.canMutate()) global.Forms.openDue(emp.id); return; }
      if (act === 'add-doc') { if (global.App.canMutate()) global.Forms.openDocument(emp.id); return; }
      if (act === 'edit') { if (global.App.canMutate()) global.Forms.openEmployee(emp.id); return; }
      if (act === 'photo') { if (global.App.canMutate()) global.Forms.openPhoto(emp.id); return; }
      if (act === 'stop') { if (global.App.canMutate()) global.Forms.openStop(emp.id); return; }
      if (act === 'resume') { if (global.App.canMutate()) global.Forms.openResume(emp.id); return; }
            if (act === 'delete') {
        if (!global.App.canMutate()) return;
        var t = D.empTotals(emp);
        UI.confirmAction({
          title: 'حذف الموظف',
          headline: 'حذف "' + U.esc(emp.name) + '" نهائياً؟',
          details:
            '<div>الأشهر المسجّلة: <b>' + (emp.dues || []).length + '</b></div>' +
            '<div>المستندات: <b>' + (emp.documents || []).length + '</b></div>' +
            '<div>إجمالي المستحقات: <b>' + U.fmt(t.totalDues) + ' ر.س</b></div>' +
            '<div>المتبقي: <b>' + U.fmt(t.remaining) + ' ر.س</b></div>',
          warning: 'سيُحذف الموظف وكل سجلاته (رواتب، سلف، دفعات، بصمات، وجبات، مستندات، ملاحظات) نهائياً ولا يمكن التراجع.',
          seconds: 5,
          confirmLabel: 'حذف نهائي',
          onConfirm: function () {
            return U.withSaveFeedback('تم حذف الموظف', async function () {
              var db = S.getDB();
              db.employees = db.employees.filter(function (x) { return x.id !== emp.id; });
              await S.persist();
              UI.closeModal();
              App.go('#/roster');
            });
          }
        });
        return;
      }
      if (act === 'back') { App.go('#/roster'); return; }
      if (act === 'goto-payroll') { App.go('#/employee/' + encodeURIComponent(emp.id) + '/payroll'); return; }

      var toggle = btn.getAttribute('data-toggle');
      if (toggle) {
        var body = view.querySelector('[data-body="' + toggle + '"]');
        var block = view.querySelector('[data-month="' + toggle + '"]');
        if (body && block) { body.classList.toggle('hidden'); block.classList.toggle('open'); }
        return;
      }

      var pay = btn.getAttribute('data-pay');
      if (pay) { if (global.App.canMutate()) global.Forms.openPay(emp.id, pay); return; }
      var adv = btn.getAttribute('data-advance');
      if (adv) { if (global.App.canMutate()) global.Forms.openAdvance(emp.id, adv); return; }
      var meal = btn.getAttribute('data-meal');
      if (meal) { if (global.App.canMutate()) global.Forms.openMeal(emp.id, meal); return; }
      var viol = btn.getAttribute('data-violation');
      if (viol) { if (global.App.canMutate()) global.Forms.openViolation(emp.id, viol); return; }
      var pen = btn.getAttribute('data-penalty');
      if (pen) { if (global.App.canMutate()) global.Forms.openPenalty(emp.id, pen); return; }
      var bon = btn.getAttribute('data-bonus');
      if (bon) { if (global.App.canMutate()) global.Forms.openBonus(emp.id, bon); return; }
      var editDue = btn.getAttribute('data-edit-due');
      if (editDue) { if (global.App.canMutate()) global.Forms.openDue(emp.id, editDue); return; }
      var delDue = btn.getAttribute('data-del-due');
      if (delDue) {
        if (!global.App.canMutate()) return;
        var due = emp.dues.find(function (d) { return d.id === delDue; });
        UI.confirmAction({
          title: 'حذف الشهر',
          headline: 'حذف شهر ' + I.monthName(due.month) + ' ' + due.year + '؟',
          details: 'الراتب: ' + U.fmt(due.amount) + ' ر.س<br>سلف: ' + (due.advances || []).length + ' · دفعات: ' + (due.proofs || []).length + ' · وجبات: ' + (due.meals || []).length,
          onConfirm: function () {
            return U.withSaveFeedback('تم حذف الشهر', async function () {
              emp.dues = emp.dues.filter(function (d) { return d.id !== delDue; });
              await S.persist();
              App.refresh();
            });
          }
        });
        return;
      }

      var viewAttr = btn.getAttribute('data-view');
      if (viewAttr) {
        var parts = viewAttr.split('|');
        var kind = parts[0];
        var ref = parts[1];
        var dueId = btn.getAttribute('data-due');
        var due = emp.dues.find(function (d) { return d.id === dueId; });
        if (!due) return;
        var item;
        if (kind === 'adv') item = (due.advances || []).find(function (a) { return a.id === ref; });
        else if (kind === 'pay') item = (due.proofs || [])[Number(ref)];
        else if (kind === 'fp') item = due.attendance[Number(ref)];
        else if (kind === 'meal') item = (due.meals || []).find(function (m) { return m.id === ref; });
        if (item && item.proofId) {
          UI.modal({
            title: 'إثبات',
            size: 'wide',
            body: '<div style="text-align:center"><img src="' + S.proofUrl(item.proofId) + '" style="max-width:100%;max-height:60vh;border-radius:10px" /></div>'
          });
        } else { U.toast('لا يوجد إثبات مرفق', 'err'); }
        return;
      }

      var delAttr = btn.getAttribute('data-del');
      if (delAttr) {
        if (!global.App.canMutate()) return;
        var parts2 = delAttr.split('|');
        var kind2 = parts2[0];
        var ref2 = parts2[1];
        var dueId2 = btn.getAttribute('data-due');
        var due2 = emp.dues.find(function (d) { return d.id === dueId2; });
        if (!due2) return;
        UI.confirmAction({
          title: 'حذف', headline: 'حذف هذه العملية؟',
          onConfirm: function () {
            return U.withSaveFeedback('تم الحذف', async function () {
              if (kind2 === 'adv') due2.advances = due2.advances.filter(function (a) { return a.id !== ref2; });
              else if (kind2 === 'pay') {
                var p = due2.proofs[Number(ref2)];
                if (p) { due2.paidAmount = Math.max(0, (due2.paidAmount || 0) - p.amount); due2.proofs.splice(Number(ref2), 1); }
              }
              else if (kind2 === 'meal') due2.meals = due2.meals.filter(function (m) { return m.id !== ref2; });
              else if (kind2 === 'penalty') due2.penalties = (due2.penalties || []).filter(function (x) { return x.id !== ref2; });
              else if (kind2 === 'bonus') due2.bonuses = (due2.bonuses || []).filter(function (x) { return x.id !== ref2; });
              else if (kind2 === 'fp') { if (due2.attendance) delete due2.attendance[Number(ref2)]; }
              await S.persist();
              App.refresh();
            });
          }
        });
        return;
      }

      var delPen = btn.getAttribute('data-del-penalty');
      if (delPen) {
        if (!global.App.canMutate()) return;
        var dueId3 = btn.getAttribute('data-due');
        var due3 = emp.dues.find(function (d) { return d.id === dueId3; });
        if (!due3) return;
        UI.confirmAction({
          title: 'حذف الجزاء', headline: 'حذف هذا الجزاء؟', seconds: 3,
          onConfirm: function () {
            return U.withSaveFeedback('تم الحذف', async function () {
              due3.penalties = (due3.penalties || []).filter(function (p) { return p.id !== delPen; });
              await S.persist();
              App.refresh();
            });
          }
        });
        return;
      }

      var delBon = btn.getAttribute('data-del-bonus');
      if (delBon) {
        if (!global.App.canMutate()) return;
        var dueId4 = btn.getAttribute('data-due');
        var due4 = emp.dues.find(function (d) { return d.id === dueId4; });
        if (!due4) return;
        UI.confirmAction({
          title: 'حذف المكافأة', headline: 'حذف هذه المكافأة؟', seconds: 3,
          onConfirm: function () {
            return U.withSaveFeedback('تم الحذف', async function () {
              due4.bonuses = (due4.bonuses || []).filter(function (b) { return b.id !== delBon; });
              await S.persist();
              App.refresh();
            });
          }
        });
        return;
      }

      var docId = btn.getAttribute('data-doc');
      if (docId) {
        var doc = (emp.documents || []).find(function (d) { return d.id === docId; });
        if (!doc) return;
        var status = D.docStatus(doc);
        var type = I.docType(doc.type);
        UI.modal({
          title: doc.title,
          sub: type.label + ' · ' + status.label,
          size: 'wide',
          body:
            (doc.proofId ? '<div style="text-align:center;margin-bottom:14px"><img src="' + S.proofUrl(doc.proofId) + '" style="max-width:100%;max-height:50vh;border-radius:10px" /></div>' : '') +
            '<div class="doc-view-meta">' +
              '<div class="dvm"><div class="dvm-k">النوع</div><div class="dvm-v">' + type.label + '</div></div>' +
              '<div class="dvm"><div class="dvm-k">الرقم</div><div class="dvm-v ltr">' + U.esc(doc.number || '—') + '</div></div>' +
              '<div class="dvm"><div class="dvm-k">الإصدار</div><div class="dvm-v">' + (doc.issueDate ? U.shortDate(doc.issueDate) : '—') + '</div></div>' +
              '<div class="dvm"><div class="dvm-k">الانتهاء</div><div class="dvm-v">' + (doc.expiryDate ? U.shortDate(doc.expiryDate) : '—') + '</div></div>' +
              (doc.note ? '<div class="dvm" style="grid-column:1/-1"><div class="dvm-k">ملاحظة</div><div class="dvm-v">' + U.esc(doc.note) + '</div></div>' : '') +
            '</div>',
          foot:
            '<button class="btn" data-close-modal>إغلاق</button>' +
            '<button class="btn" type="button" data-doc-edit>' + UI.icon('edit', 14) + ' تعديل</button>' +
            '<button class="btn danger" type="button" data-doc-del>' + UI.icon('trash', 14) + ' حذف</button>',
          onMount: function (ov) {
            ov.querySelector('[data-doc-edit]').addEventListener('click', function () {
              if (!global.App.canMutate()) return;
              UI.closeModal();
              setTimeout(function () { global.Forms.openDocument(emp.id, docId); }, 220);
            });
            ov.querySelector('[data-doc-del]').addEventListener('click', function () {
              if (!global.App.canMutate()) return;
              UI.closeModal();
              setTimeout(function () {
                UI.confirmAction({
                  title: 'حذف المستند', headline: 'حذف "' + doc.title + '"؟',
                  onConfirm: function () {
                    return U.withSaveFeedback('تم الحذف', async function () {
                      emp.documents = emp.documents.filter(function (d) { return d.id !== docId; });
                      await S.persist();
                      App.refresh();
                    });
                  }
                });
              }, 240);
            });
          }
        });
        return;
      }

      if (btn.hasAttribute('data-add-note')) {
        if (!global.App.canMutate()) return;
        UI.modal({
          title: 'ملاحظة جديدة', size: 'narrow',
          body: '<div class="field"><label>الملاحظة</label><textarea class="input" id="note_text" rows="4" placeholder="اكتب الملاحظة…"></textarea></div>',
          foot: '<button class="btn" data-close-modal>إلغاء</button><button class="btn primary" type="button" data-save-note>حفظ</button>',
          onMount: function (ov) {
            ov.querySelector('[data-save-note]').addEventListener('click', function () {
              var text = ov.querySelector('#note_text').value.trim();
              if (!text) { U.toast('اكتب الملاحظة أولاً', 'err'); return; }
              if (!global.App.canMutate()) return;
              U.withSaveFeedback('تم الحفظ', async function () {
                emp.notes = emp.notes || [];
                emp.notes.push({ id: U.uid(), text: text, at: U.today(), by: S.currentUsername() });
                await S.persist();
                UI.closeModal();
                App.refresh();
              });
            });
          }
        });
        return;
      }

      var delNote = btn.getAttribute('data-del-note');
      if (delNote) {
        if (!global.App.canMutate()) return;
        UI.confirmAction({
          title: 'حذف الملاحظة', headline: 'حذف هذه الملاحظة؟', seconds: 3,
          onConfirm: function () {
            return U.withSaveFeedback('تم الحذف', async function () {
              emp.notes = (emp.notes || []).filter(function (n) { return n.id !== delNote; });
              await S.persist();
              App.refresh();
            });
          }
        });
        return;
      }
    };
  }

  global.Profile = { render: render };
})(window);