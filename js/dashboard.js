/* dashboard.js — the pulse of the month. */
(function (global) {
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;
  var D = global.Domain;
  var UI = global.UI;
  var C = global.Charts;

  function eventIcon(kind) {
    return kind === 'pay' ? 'cash' : kind === 'adv' ? 'wallet' : kind === 'meal' ? 'utensils' : kind === 'fp' ? 'fingerprint' : 'file-text';
  }

  function render(view, ctx) {
    var db = ctx.db;
    var period = ctx.period;
    var stats = D.statsFor(db, period);
    var prev = D.previousPeriod(ctx.periods, period);
    var prevStats = prev ? D.statsFor(db, prev) : null;
    var comp = {
      amount: stats.amount, paid: stats.paid, adv: stats.adv, ded: stats.ded,
      remaining: stats.remaining
    };
    var covered = Math.max(0, comp.amount - comp.remaining);
    var pctPaid = comp.amount ? (comp.paid / comp.amount) * 100 : 0;
    var pctAdv = comp.amount ? (comp.adv / comp.amount) * 100 : 0;
    var pctDed = comp.amount ? (comp.ded / comp.amount) * 100 : 0;
    var pctRem = comp.amount ? (comp.remaining / comp.amount) * 100 : 0;

    var att = D.attendanceSummary(db, period);
    var docs = D.docSummary(db);
    var docAttention = docs.expiring + docs.expired;
    var top = D.topOutstanding(db, period, 5);
    var maxTop = top.length ? top[0].remaining : 1;
    var events = D.flattenEvents(db, 7);

    var user = S.currentUserDisplay() || 'زميلنا';
    var firstName = String(user).split(' ')[0];
    var greeted = I.greeting() + '، ' + firstName + '.';

    var deltaHtml = '';
    if (prevStats) {
      var diff = stats.remaining - prevStats.remaining;
      if (Math.abs(diff) < 1) {
        deltaHtml = '<span class="delta">' + UI.icon('minus', 11) + ' مطابق لـ ' + U.esc(prev.label) + '</span>';
      } else if (diff < 0) {
        deltaHtml = '<span class="delta good">' + UI.icon('arrow-down', 11) + ' أقل بـ ' + U.fmt(Math.abs(diff)) + ' ر.س عن ' + U.esc(prev.label) + '</span>';
      } else {
        deltaHtml = '<span class="delta bad">' + UI.icon('arrow-up', 11) + ' أعلى بـ ' + U.fmt(diff) + ' ر.س عن ' + U.esc(prev.label) + '</span>';
      }
    } else {
      deltaHtml = '<span class="delta">' + UI.icon('sparkles', 11) + ' أول دورة مسجّلة</span>';
    }

    var html = '<div class="dash">';

    html += '<div class="dash-greeting stagger" style="--i:0">' +
      '<span class="eyebrow"><span class="eyebrow-dot"></span> ' + U.esc(period.label) + ' · نبض الفريق</span>' +
      '<h2>' + U.esc(greeted) + ' هذه صورة الشهر كما هي الآن.</h2>' +
    '</div>';

    /* hero */
    html += '<section class="dash-hero stagger" style="--i:1">' +
      '<div class="hero-orbits" aria-hidden="true"><i></i><i></i><i></i></div>' +
      '<div class="hero-copy">' +
        '<div class="hero-topline">' +
          '<span class="hero-period">' + U.esc(period.label) + ' · ' + stats.count + ' ' + I.plural(stats.count, 'موظف', 'موظفان', 'موظفين', 'موظفاً') + '</span>' +
          deltaHtml +
        '</div>' +
        '<div class="hero-title">المتبقي على الفريق</div>' +
        '<div class="hero-figure">' +
          '<span class="fig" data-count="' + comp.remaining + '">0</span>' +
          '<span class="cur">ر.س</span>' +
        '</div>' +
        '<div class="hero-under">' +
          '<span class="hint">من أصل <b>' + U.fmt(comp.amount) + '</b> ر.س مستحقات هذا الشهر</span>' +
        '</div>' +
        '<div class="hero-actions">' +
          '<button class="btn accent" type="button" data-act="pay" data-mutate>' + UI.icon('cash', 16) + ' تسجيل دفعة</button>' +
          '<button class="btn soft" type="button" data-goto="roster">' + UI.icon('users', 16) + ' كشف الفريق</button>' +
          '<button class="btn ghost" type="button" data-goto="reports">' + UI.icon('chart', 16) + ' التقارير</button>' +
        '</div>' +
      '</div>' +
      '<div class="hero-side">' +
        '<div class="hero-ring">' +
          '<div class="ring-wrap">' + C.ring(stats.coverage, { size: 188, stroke: 11, from: 'var(--paid)', to: 'var(--paid-2)' }) + '</div>' +
          '<div class="hero-ring-center">' +
            '<div class="hrc-num"><span data-count="' + stats.coverage + '" data-decimals="0">0</span><small>%</small></div>' +
            '<div class="hrc-lbl">من الراتب مُغطّى</div>' +
          '</div>' +
        '</div>' +
        '<div class="hero-legend">' +
          '<div class="legend-row"><span class="lg-dot" style="background:var(--paid)"></span><span class="lg-lbl">مغطّى</span><span class="lg-val">' + U.fmt(covered) + '</span></div>' +
          '<div class="legend-row"><span class="lg-dot" style="background:var(--surface-4);border:1px solid var(--line-2)"></span><span class="lg-lbl">متبقٍ</span><span class="lg-val">' + U.fmt(comp.remaining) + '</span></div>' +
          '<div class="legend-note">يشمل المغطّى: المدفوع، السلف، خصومات البصمة والوجبات.</div>' +
        '</div>' +
      '</div>' +
    '</section>';

    /* metrics */
    html += '<div class="metric-row">' +
      '<article class="metric neutral stagger" style="--i:2">' +
        '<div class="metric-top"><span class="metric-label">الفريق</span><span class="metric-ic">' + UI.icon('users', 14) + '</span></div>' +
        '<div class="metric-val"><span class="v" data-count="' + db.employees.length + '" data-decimals="0">0</span><span class="u">موظف</span></div>' +
        '<div class="metric-foot">' + (stats.dueCount ? stats.dueCount + ' ' + I.plural(stats.dueCount, 'عليه', 'عليهما', 'عليهم', 'عليهم') + ' مستحقات' : 'الجميع مسدّد') + '</div>' +
      '</article>' +
      '<article class="metric brand stagger" style="--i:3">' +
        '<div class="metric-top"><span class="metric-label">المستحقات</span><span class="metric-ic">' + UI.icon('receipt', 14) + '</span></div>' +
        '<div class="metric-val"><span class="v" data-count="' + comp.amount + '">0</span><span class="u">ر.س</span></div>' +
        '<div class="metric-foot">' + stats.settled + ' مسدّد · ' + stats.dueCount + ' بانتظار التسوية</div>' +
      '</article>' +
      '<article class="metric paid stagger" style="--i:4">' +
        '<div class="metric-top"><span class="metric-label">المدفوع</span><span class="metric-ic">' + UI.icon('cash', 14) + '</span></div>' +
        '<div class="metric-val"><span class="v" data-count="' + comp.paid + '">0</span><span class="u">ر.س</span></div>' +
        '<div class="metric-foot">' + Math.round(pctPaid) + '% من مستحقات الشهر</div>' +
      '</article>' +
      '<article class="metric adv stagger" style="--i:5">' +
        '<div class="metric-top"><span class="metric-label">السلف</span><span class="metric-ic">' + UI.icon('wallet', 14) + '</span></div>' +
        '<div class="metric-val"><span class="v" data-count="' + comp.adv + '">0</span><span class="u">ر.س</span></div>' +
        '<div class="metric-foot">' + (comp.ded ? 'خصومات إضافية ' + U.fmt(comp.ded) + ' ر.س' : 'لا خصومات إضافية') + '</div>' +
      '</article>' +
    '</div>';

    /* grid */
    html += '<div class="dash-grid">';

    /* composition */
    html += '<div class="dash-col">' +
      '<section class="card comp-card stagger" style="--i:6">' +
        '<div class="comp-head">' +
          '<div><div class="card-title">تركيبة المستحقات</div><div class="card-sub">كيف توزّع مبلغ ' + U.esc(period.label) + '</div></div>' +
          '<div class="comp-total"><div class="ct-num">' + U.fmt(comp.amount) + '</div><div class="ct-lbl">إجمالي ر.س</div></div>' +
        '</div>' +
        '<div class="stack-bar" role="img" aria-label="توزيع المستحقات">' +
          '<span class="sb-seg paid" style="width:' + pctPaid + '%"></span>' +
          '<span class="sb-seg adv" style="width:' + pctAdv + '%"></span>' +
          '<span class="sb-seg ded" style="width:' + pctDed + '%"></span>' +
          '<span class="sb-seg rem" style="width:' + pctRem + '%"></span>' +
        '</div>' +
        '<div class="comp-legend">' +
          '<div class="comp-item"><span class="ci-dot" style="background:var(--paid)"></span><span class="ci-lbl">مدفوع</span><span class="ci-val">' + U.fmt(comp.paid) + '</span><span class="ci-pct">' + Math.round(pctPaid) + '%</span></div>' +
          '<div class="comp-item"><span class="ci-dot" style="background:var(--adv)"></span><span class="ci-lbl">سلف</span><span class="ci-val">' + U.fmt(comp.adv) + '</span><span class="ci-pct">' + Math.round(pctAdv) + '%</span></div>' +
          '<div class="comp-item"><span class="ci-dot" style="background:var(--due)"></span><span class="ci-lbl">خصومات</span><span class="ci-val">' + U.fmt(comp.ded) + '</span><span class="ci-pct">' + Math.round(pctDed) + '%</span></div>' +
          '<div class="comp-item"><span class="ci-dot" style="background:var(--surface-4);border:1px solid var(--line-2)"></span><span class="ci-lbl">متبقٍ</span><span class="ci-val">' + U.fmt(comp.remaining) + '</span><span class="ci-pct">' + Math.round(pctRem) + '%</span></div>' +
        '</div>' +
        '<div class="comp-note">' + UI.icon(comp.remaining > 0 ? 'info' : 'check-circle', 13) +
          (comp.remaining > 0
            ? 'المتبقي يمثل ' + Math.round(pctRem) + '% من مستحقات الشهر — أي ' + U.fmt(comp.remaining) + ' ر.س.'
            : 'تمت تغطية مستحقات الشهر بالكامل.') +
        '</div>' +
      '</section>' +
      activityCard(events) +
    '</div>';

    html += '<div class="dash-col">' +
      pulseCard(att, docs, docAttention, stats) +
      topCard(top, maxTop) +
    '</div>';

    html += '</div></div>';

    view.innerHTML = html;
    wire(view);
  }

  function activityCard(events) {
    var html = '<section class="card activity-card stagger" style="--i:8">' +
      '<div class="card-head"><div><div class="card-title">آخر الحركات</div><div class="card-sub">ما جرى على الرواتب والمستندات مؤخراً</div></div>' +
      '<span class="card-link" data-goto="reports">التقارير ' + UI.icon('chevron-left', 13) + '</span></div>';
    if (!events.length) {
      html += '<div style="padding:18px 4px;text-align:center;color:var(--ink-3);font-size:11px">لا حركات مسجّلة بعد.</div>';
    } else {
      html += '<div class="activity-list">';
      events.forEach(function (ev) {
        var amt = '';
        if (ev.kind === 'pay') amt = '<span class="act-amt pos">+' + U.fmt(ev.amount) + '</span>';
        else if (ev.kind === 'adv') amt = '<span class="act-amt neg">−' + U.fmt(ev.amount) + '</span>';
        else if (ev.kind === 'meal' || ev.kind === 'fp') amt = '<span class="act-amt neg">−' + U.fmt(ev.amount) + '</span>';
        else amt = '<span class="act-amt neutral">' + UI.icon('file-text', 12) + '</span>';
        var main = '';
        if (ev.kind === 'pay') main = '<b>' + U.esc(ev.emp.name) + '</b> — دفعة' + (ev.extra ? ' <span style="color:var(--ink-3)">' + U.esc(ev.extra) + '</span>' : '');
        else if (ev.kind === 'adv') main = '<b>' + U.esc(ev.emp.name) + '</b> — سلفة' + (ev.extra ? ' <span style="color:var(--ink-3)">' + U.esc(ev.extra) + '</span>' : '');
        else if (ev.kind === 'meal') main = '<b>' + U.esc(ev.emp.name) + '</b> — خصم وجبة' + (ev.extra ? ' <span style="color:var(--ink-3)">' + U.esc(ev.extra) + '</span>' : '');
        else if (ev.kind === 'fp') main = '<b>' + U.esc(ev.emp.name) + '</b> — مخالفة بصمة' + (ev.extra ? ' · ' + U.esc(ev.extra) : '');
        else main = '<b>' + U.esc(ev.emp.name) + '</b> — مستند جديد' + (ev.extra ? ' <span style="color:var(--ink-3)">' + U.esc(ev.extra) + '</span>' : '');
        html += '<div class="act-row" data-emp-open="' + U.esc(ev.emp.id) + '">' +
          '<div class="act-ic ' + ev.kind + '">' + UI.icon(eventIcon(ev.kind), 14) + '</div>' +
          '<div class="act-body"><div class="act-main">' + main + '</div><div class="act-time">' + U.esc(U.relTime(ev.date)) + '</div></div>' +
          amt +
        '</div>';
      });
      html += '</div>';
    }
    html += '</section>';
    return html;
  }

  function pulseCard(att, docs, docAttention, stats) {
    var rows = '';
    rows += '<div class="pulse-item ' + (att.violations ? 'warn' : 'good') + '" data-goto="attendance">' +
      '<div class="pi-ic">' + UI.icon('fingerprint', 15) + '</div>' +
      '<div class="pi-body"><div class="pi-title">مخالفات البصمة</div><div class="pi-sub">' + (att.employees ? att.employees + ' ' + I.plural(att.employees, 'موظف', 'موظفان', 'موظفين', 'موظفاً') + ' متأثر' : 'لا مخالفات هذا الشهر') + '</div></div>' +
      '<div class="pi-val">' + att.violations + '</div>' +
    '</div>';
    rows += '<div class="pulse-item ' + (stats.ded ? 'amber' : '') + '" data-goto="attendance">' +
      '<div class="pi-ic">' + UI.icon('utensils', 15) + '</div>' +
      '<div class="pi-body"><div class="pi-title">خصومات الوجبات</div><div class="pi-sub">مسجّلة على مستحقات الشهر</div></div>' +
      '<div class="pi-val">' + U.fmt(stats.meals || 0) + '</div>' +
    '</div>';
    rows += '<div class="pulse-item ' + (docAttention ? (docs.expired ? 'warn' : 'amber') : 'good') + '" data-goto="documents">' +
      '<div class="pi-ic">' + UI.icon('file-text', 15) + '</div>' +
      '<div class="pi-body"><div class="pi-title">مستندات تحتاج انتباهاً</div><div class="pi-sub">' + (docAttention ? (docs.expired ? docs.expired + ' منتهية · ' : '') + docs.expiring + ' تنتهي قريباً' : 'كل المستندات سارية') + '</div></div>' +
      '<div class="pi-val">' + docAttention + '</div>' +
    '</div>';
    rows += '<div class="pulse-item ' + (stats.dueCount ? 'amber' : 'good') + '" data-goto="roster" data-filter="due">' +
      '<div class="pi-ic">' + UI.icon('users', 15) + '</div>' +
      '<div class="pi-body"><div class="pi-title">بانتظار التسوية</div><div class="pi-sub">موظفون عليهم متبقٍ</div></div>' +
      '<div class="pi-val">' + stats.dueCount + '</div>' +
    '</div>';

    return '<section class="card pulse-card stagger" style="--i:7">' +
      '<div class="card-head"><div><div class="card-title">نبض الشهر</div><div class="card-sub">ثلاثة أماكن تستحق نظرة</div></div></div>' +
      '<div class="pulse-list">' + rows + '</div>' +
    '</section>';
  }

  function topCard(top, maxTop) {
    var html = '<section class="card top-card stagger" style="--i:9">' +
      '<div class="card-head"><div><div class="card-title">أعلى المتبقي</div><div class="card-sub">أين تتركّز المستحقات</div></div>' +
      '<span class="card-link" data-goto="roster">الفريق ' + UI.icon('chevron-left', 13) + '</span></div>';
    if (!top.length) {
      html += '<div style="padding:14px 4px;text-align:center;color:var(--paid);font-size:11px;font-weight:600">' +
        UI.icon('check-circle', 18) + '<div style="margin-top:6px">لا متبقيات — الفريق مسدّد بالكامل</div></div>';
    } else {
      html += '<div class="top-list">';
      top.forEach(function (t) {
        var w = maxTop ? (t.remaining / maxTop) * 100 : 0;
        html += '<div class="top-row" data-emp-open="' + U.esc(t.emp.id) + '">' +
          UI.avatar(t.emp, { size: 'xs' }) +
          '<div class="tr-body"><div class="tr-name">' + U.esc(t.emp.name) + '</div>' +
          '<div class="tr-bar"><i style="width:' + w + '%"></i></div></div>' +
          '<div class="tr-val">' + U.fmt(t.remaining) + '</div>' +
        '</div>';
      });
      html += '</div>';
    }
    html += '</section>';
    return html;
  }

  function wire(view) {
    view.onclick = function (e) {
      var pay = e.target.closest('[data-act="pay"]');
      if (pay) {
        if (!App.canMutate()) return;
        if (global.Forms) global.Forms.openPay();
        return;
      }
      var goto = e.target.closest('[data-goto]');
      if (goto) {
        var route = goto.getAttribute('data-goto');
        var filter = goto.getAttribute('data-filter');
        if (filter && global.App) global.App.state.roster.filter = filter;
        if (global.App) global.App.go('#/' + route);
        return;
      }
      var emp = e.target.closest('[data-emp-open]');
      if (emp) {
        if (global.App) global.App.go('#/employee/' + encodeURIComponent(emp.getAttribute('data-emp-open')) + '/overview');
      }
    };
  }

  global.Dashboard = { render: render };
})(window);
