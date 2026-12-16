/* domain.js — payroll math & derived analytics. All rules preserved. */
(function (global) {
  'use strict';

  var U = global.Utils;

  /* ---------- core payroll math ---------- */
  function advSum(d) {
    if (!d || !d.advances) return 0;
    var s = 0;
    for (var i = 0; i < d.advances.length; i++) s += Number(d.advances[i].amount) || 0;
    return s;
  }
  function rebateSum(d) {
    if (!d || !d.attendance) return 0;
    var s = 0;
    for (var k in d.attendance) {
      if (d.attendance[k] && d.attendance[k].rebate) s += Number(d.attendance[k].rebate) || 0;
    }
    return s;
  }
  function mealSum(d) {
    if (!d || !d.meals) return 0;
    var s = 0;
    for (var i = 0; i < d.meals.length; i++) {
      var m = d.meals[i];
      s += (m && m.paidAmount != null) ? Number(m.paidAmount) : (Number(m.amount) || 0);
    }
    return s;
  }
  function penaltySum(d) {
    if (!d || !d.penalties) return 0;
    var s = 0;
    for (var i = 0; i < d.penalties.length; i++) s += Number(d.penalties[i].amount) || 0;
    return s;
  }
  function bonusSum(d) {
    if (!d || !d.bonuses) return 0;
    var s = 0;
    for (var i = 0; i < d.bonuses.length; i++) s += Number(d.bonuses[i].amount) || 0;
    return s;
  }
  function dueRem(d) {
    if (!d) return 0;
    return Math.max(0,
      (Number(d.amount) || 0)
      - (Number(d.paidAmount) || 0)
      - advSum(d)
      - rebateSum(d)
      - mealSum(d)
      - penaltySum(d)
      + bonusSum(d)
    );
  }
  function covered(d) {
    if (!d) return 0;
    return Math.max(0, (Number(d.amount) || 0) - dueRem(d));
  }

  function proratedAmount(salary, startDay, month, year) {
    var sd = Number(startDay) || 1;
    if (sd <= 1) return salary;
    var dim = new Date(year, month, 0).getDate();
    if (sd > dim) sd = dim;
    var worked = dim - sd + 1;
    return Math.round((salary * worked / dim) * 100) / 100;
  }

  function empTotals(emp) {
    var dues = 0, paid = 0, adv = 0, advCount = 0, rebate = 0, penalties = 0, bonuses = 0, hasPartial = false;
    for (var i = 0; i < emp.dues.length; i++) {
      var d = emp.dues[i];
      dues += Number(d.amount) || 0;
      paid += Number(d.paidAmount) || 0;
      if (d.advances) {
        for (var j = 0; j < d.advances.length; j++) {
          adv += Number(d.advances[j].amount) || 0;
          advCount++;
        }
      }
      rebate += rebateSum(d) + mealSum(d);
      penalties += penaltySum(d);
      bonuses += bonusSum(d);
      var rem = dueRem(d);
      if ((Number(d.paidAmount) || 0) > 0 && rem > 0) hasPartial = true;
    }
    return {
      totalDues: dues, totalPaid: paid, totalAdv: adv, totalRebate: rebate,
      totalPenalties: penalties, totalBonuses: bonuses,
      advCount: advCount, hasPartial: hasPartial,
      months: emp.dues.length,
      remaining: Math.max(0, dues - paid - adv - rebate - penalties + bonuses)
    };
  }

  /* ---------- active / stopped status ---------- */
  function isActive(emp) {
    if (!emp) return false;
    return emp.active !== false;
  }
  function stoppedInfo(emp) {
    if (!emp || !Array.isArray(emp.stopHistory)) return null;
    for (var i = emp.stopHistory.length - 1; i >= 0; i--) {
      if (emp.stopHistory[i].action === 'stop') return emp.stopHistory[i];
    }
    return null;
  }
  function stopHistory(emp) {
    if (!emp || !Array.isArray(emp.stopHistory)) return [];
    return emp.stopHistory.slice().sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
  }

  /* ---------- periods ---------- */
  function key(month, year) { return year + '-' + (month < 10 ? '0' : '') + month; }
  function label(month, year) { return U.monthLabel(month, year); }

  function listPeriods(db) {
    var map = {};
    (db.employees || []).forEach(function (emp) {
      (emp.dues || []).forEach(function (d) {
        var k = key(d.month, d.year);
        if (!map[k]) {
          map[k] = {
            key: k, month: d.month, year: d.year, label: label(d.month, d.year),
            amount: 0, paid: 0, adv: 0, ded: 0, remaining: 0, count: 0
          };
        }
        var p = map[k];
        p.amount += Number(d.amount) || 0;
        p.paid += Number(d.paidAmount) || 0;
        p.adv += advSum(d);
        p.ded += rebateSum(d) + mealSum(d) + penaltySum(d);
        p.remaining += dueRem(d);
        p.count++;
      });
    });
    var arr = Object.keys(map).map(function (k) { return map[k]; });
    arr.sort(function (a, b) { return (b.year * 12 + b.month) - (a.year * 12 + a.month); });
    return arr;
  }

  function defaultPeriod(periods) {
    if (!periods || !periods.length) {
      var now = new Date();
      return { month: now.getMonth() + 1, year: now.getFullYear(), key: key(now.getMonth() + 1, now.getFullYear()), label: label(now.getMonth() + 1, now.getFullYear()) };
    }
    var best = periods[0];
    for (var i = 1; i < periods.length; i++) {
      if (periods[i].amount > best.amount + 0.001) best = periods[i];
    }
    return best;
  }

  function previousPeriod(periods, period) {
    if (!period) return null;
    var score = period.year * 12 + period.month;
    var best = null;
    for (var i = 0; i < periods.length; i++) {
      var s = periods[i].year * 12 + periods[i].month;
      if (s < score && (!best || s > (best.year * 12 + best.month))) best = periods[i];
    }
    return best;
  }

  function nextMonth(month, year) {
    var m = month + 1, y = year;
    if (m > 12) { m = 1; y++; }
    return { month: m, year: y };
  }

  function findDue(emp, period) {
    if (!emp || !period) return null;
    for (var i = 0; i < emp.dues.length; i++) {
      if (emp.dues[i].month === period.month && emp.dues[i].year === period.year) return emp.dues[i];
    }
    return null;
  }

  function duesSorted(emp, asc) {
    return emp.dues.slice().sort(function (a, b) {
      var av = a.year * 12 + a.month, bv = b.year * 12 + b.month;
      return asc ? av - bv : bv - av;
    });
  }

  function statsFor(db, period) {
    var s = { amount: 0, paid: 0, adv: 0, rebate: 0, meals: 0, penalties: 0, bonuses: 0, ded: 0, remaining: 0, count: 0, settled: 0, dueCount: 0, partial: 0, coverage: 0 };
    (db.employees || []).forEach(function (emp) {
      var d = findDue(emp, period);
      if (!d) return;
      var rem = dueRem(d);
      s.amount += Number(d.amount) || 0;
      s.paid += Number(d.paidAmount) || 0;
      s.adv += advSum(d);
      s.rebate += rebateSum(d);
      s.meals += mealSum(d);
      s.penalties += penaltySum(d);
      s.bonuses += bonusSum(d);
      s.remaining += rem;
      s.count++;
      if (rem <= 0.004 && Number(d.amount) > 0) s.settled++;
      else {
        s.dueCount++;
        if ((Number(d.paidAmount) || 0) > 0) s.partial++;
      }
    });
    s.ded = s.rebate + s.meals + s.penalties;
    s.coverage = s.amount ? Math.min(100, Math.max(0, ((s.amount - s.remaining) / s.amount) * 100)) : 0;
    return s;
  }

  function dueComposition(d) {
    var amount = Number(d.amount) || 0;
    var paid = Number(d.paidAmount) || 0;
    var adv = advSum(d);
    var rebate = rebateSum(d);
    var meals = mealSum(d);
    var penalties = penaltySum(d);
    var bonuses = bonusSum(d);
    var rem = dueRem(d);
    return {
      amount: amount, paid: paid, adv: adv, rebate: rebate, meals: meals,
      penalties: penalties, bonuses: bonuses,
      ded: rebate + meals + penalties,
      remaining: rem,
      covered: Math.max(0, amount - rem)
    };
  }

  function statusOf(emp, period) {
    var d = findDue(emp, period);
    if (!d || !emp.dues.length) return 'none';
    var rem = dueRem(d);
    if (rem <= 0.004 && Number(d.amount) > 0) return 'paid';
    if ((Number(d.paidAmount) || 0) > 0) return 'partial';
    return 'due';
  }

  function coverageOf(d) {
    if (!d) return 0;
    var amount = Number(d.amount) || 0;
    if (!amount) return 0;
    return Math.min(100, Math.max(0, ((amount - dueRem(d)) / amount) * 100));
  }

  /* ---------- history ---------- */
  function history(emp, limit) {
    var arr = duesSorted(emp, true).map(function (d) {
      return {
        due: d, month: d.month, year: d.year, label: U.monthLabel(d.month, d.year),
        amount: Number(d.amount) || 0, remaining: dueRem(d),
        paid: Number(d.paidAmount) || 0, coverage: coverageOf(d)
      };
    });
    if (limit) arr = arr.slice(-limit);
    return arr;
  }

  function yearStats(emp, year) {
    var months = {};
    for (var m = 1; m <= 12; m++) months[m] = { violations: 0, rebate: 0, meals: 0, month: m };
    (emp.dues || []).forEach(function (d) {
      if (d.year !== year) return;
      var ms = months[d.month];
      if (!ms) return;
      ms.meals += mealSum(d);
      if (d.attendance) {
        for (var k in d.attendance) {
          if (d.attendance[k] && d.attendance[k].rebate > 0) {
            ms.violations++;
            ms.rebate += Number(d.attendance[k].rebate) || 0;
          }
        }
      }
    });
    var total = { violations: 0, rebate: 0, meals: 0 };
    for (var i = 1; i <= 12; i++) {
      total.violations += months[i].violations;
      total.rebate += months[i].rebate;
      total.meals += months[i].meals;
    }
    return { months: months, total: total };
  }

  function yearsOf(emp) {
    var set = {};
    (emp.dues || []).forEach(function (d) { set[d.year] = true; });
    (emp.documents || []).forEach(function (doc) {
      if (doc.issueDate) set[Number(String(doc.issueDate).slice(0, 4))] = true;
    });
    var arr = Object.keys(set).map(Number).filter(function (y) { return y > 1900; });
    arr.sort(function (a, b) { return b - a; });
    if (!arr.length) arr.push(new Date().getFullYear());
    return arr;
  }

  /* ---------- attendance ---------- */
  function monthViolations(due) {
    var n = 0, sum = 0;
    if (due && due.attendance) {
      for (var k in due.attendance) {
        if (due.attendance[k] && due.attendance[k].rebate > 0) { n++; sum += Number(due.attendance[k].rebate) || 0; }
      }
    }
    return { count: n, total: sum };
  }

  function attendanceSummary(db, period) {
    var s = { violations: 0, total: 0, employees: 0, worstDay: null, byDay: {}, byKind: { checkin: 0, checkout: 0, absent: 0 }, rows: [] };
    (db.employees || []).forEach(function (emp) {
      var d = findDue(emp, period);
      if (!d) return;
      var v = monthViolations(d);
      if (!v.count) return;
      s.employees++;
      s.violations += v.count;
      s.total += v.total;
      s.rows.push({ emp: emp, due: d, count: v.count, total: v.total });
      for (var k in d.attendance) {
        var rec = d.attendance[k];
        if (!rec || !(rec.rebate > 0)) continue;
        var day = Number(k);
        s.byDay[day] = (s.byDay[day] || 0) + (Number(rec.rebate) || 0);
        s.byKind[rec.kind || 'checkin'] = (s.byKind[rec.kind || 'checkin'] || 0) + 1;
      }
    });
    s.rows.sort(function (a, b) { return b.total - a.total; });
    var worst = null;
    Object.keys(s.byDay).forEach(function (day) {
      if (!worst || s.byDay[day] > worst.total) worst = { day: Number(day), total: s.byDay[day] };
    });
    s.worstDay = worst;
    return s;
  }

  function severity(rebate) {
    var n = Number(rebate) || 0;
    if (n <= 0) return 0;
    if (n <= 2) return 1;
    if (n <= 5) return 2;
    if (n <= 9) return 3;
    return 4;
  }

  /* ---------- documents ---------- */
  function docStatus(doc) {
    if (!doc || !doc.expiryDate) return { key: 'none', label: 'بدون انتهاء', cls: 'none', days: null };
    var exp = U.parseDay(doc.expiryDate);
    if (!exp) return { key: 'none', label: 'بدون انتهاء', cls: 'none', days: null };
    var days = U.daysBetween(exp, new Date());
    if (days < 0) return { key: 'expired', label: 'منتهي', cls: 'expired', days: days };
    if (days <= 60) return { key: 'expiring', label: 'ينتهي خلال ' + days + ' يوم', cls: 'expiring', days: days };
    return { key: 'valid', label: 'ساري', cls: 'valid', days: days };
  }

  function flattenDocs(db) {
    var out = [];
    (db.employees || []).forEach(function (emp) {
      (emp.documents || []).forEach(function (doc) {
        out.push({ emp: emp, doc: doc, status: docStatus(doc) });
      });
    });
    out.sort(function (a, b) {
      var order = { expired: 0, expiring: 1, valid: 2, none: 3 };
      var oa = order[a.status.key], ob = order[b.status.key];
      if (oa !== ob) return oa - ob;
      return String(b.doc.addedAt || '').localeCompare(String(a.doc.addedAt || ''));
    });
    return out;
  }

  function docSummary(db) {
    var s = { total: 0, valid: 0, expiring: 0, expired: 0, none: 0, employees: 0 };
    var seen = {};
    flattenDocs(db).forEach(function (item) {
      s.total++;
      var k = item.status.key;
      if (s[k] != null) s[k]++;
      seen[item.emp.id] = true;
    });
    s.employees = Object.keys(seen).length;
    return s;
  }

  /* ---------- activity ---------- */
  function flattenEvents(db, limit) {
    var ev = [];
    function push(date, kind, emp, amount, label, extra) {
      if (!date) return;
      ev.push({ date: date, kind: kind, emp: emp, amount: amount, label: label, extra: extra || '' });
    }
    (db.employees || []).forEach(function (emp) {
      (emp.dues || []).forEach(function (d) {
        (d.proofs || []).forEach(function (p) { push(p.date, 'pay', emp, p.amount, 'دفعة', I18nMethod(p.method)); });
        (d.advances || []).forEach(function (a) { push(a.date, 'adv', emp, a.amount, 'سلفة', I18nMethod(a.method)); });
        (d.meals || []).forEach(function (m) { push(m.date, 'meal', emp, (m.paidAmount != null ? m.paidAmount : m.amount), 'خصم وجبة', m.note || ''); });
        (d.penalties || []).forEach(function (p) { push(p.date, 'penalty', emp, p.amount, 'جزاء', p.note || ''); });
        (d.bonuses || []).forEach(function (b) { push(b.date, 'bonus', emp, b.amount, 'مكافأة', b.note || ''); });
        if (d.attendance) {
          Object.keys(d.attendance).forEach(function (day) {
            var r = d.attendance[day];
            if (!r) return;
            var iso = d.year + '-' + U.pad(d.month) + '-' + U.pad(Number(day));
            push(iso, 'fp', emp, r.rebate, 'مخالفة بصمة', I18n && I18n.kind ? I18n.kind(r.kind).label : '');
          });
        }
        (emp.documents || []).forEach(function (doc) { push(doc.addedAt, 'doc', emp, null, 'مستند جديد', doc.title || ''); });
      });
    });
    ev.sort(function (a, b) {
      var da = U.parseDay(a.date), db2 = U.parseDay(b.date);
      var ta = da ? da.getTime() : 0, tb = db2 ? db2.getTime() : 0;
      return tb - ta;
    });
    if (limit) ev = ev.slice(0, limit);
    return ev;
  }
  function I18nMethod(m) {
    return global.I18n ? global.I18n.methodLabel(m) : (m === 'bank' ? 'تحويل بنكي' : 'نقدي');
  }

  function topOutstanding(db, period, limit) {
    var list = [];
    (db.employees || []).forEach(function (emp) {
      var d = findDue(emp, period);
      if (!d) return;
      var rem = dueRem(d);
      if (rem > 0.004) list.push({ emp: emp, due: d, remaining: rem, amount: Number(d.amount) || 0 });
    });
    list.sort(function (a, b) { return b.remaining - a.remaining; });
    return limit ? list.slice(0, limit) : list;
  }

  function teamRows(db, period) {
    var rows = [];
    (db.employees || []).forEach(function (emp) {
      var d = findDue(emp, period);
      rows.push({ emp: emp, due: d, status: statusOf(emp, period), remaining: d ? dueRem(d) : 0 });
    });
    return rows;
  }

  function compareToPrevious(periods, period) {
    var prev = previousPeriod(periods, period);
    if (!prev) return null;
    return prev;
  }

  function employeesByRole(db, roleKey) {
    return (db.employees || []).filter(function (e) { return e.orgRole === roleKey; });
  }

  global.Calc = {
    advSum: advSum, rebateSum: rebateSum, mealSum: mealSum,
    penaltySum: penaltySum, bonusSum: bonusSum,
    dueRem: dueRem, covered: covered,
    empTotals: empTotals, proratedAmount: proratedAmount
  };
  global.Domain = {
    advSum: advSum, rebateSum: rebateSum, mealSum: mealSum,
    penaltySum: penaltySum, bonusSum: bonusSum,
    dueRem: dueRem, covered: covered,
    empTotals: empTotals, proratedAmount: proratedAmount,
    isActive: isActive, stoppedInfo: stoppedInfo, stopHistory: stopHistory,
    key: key, label: label, listPeriods: listPeriods, defaultPeriod: defaultPeriod,
    previousPeriod: previousPeriod, nextMonth: nextMonth,
    findDue: findDue, duesSorted: duesSorted,
    statsFor: statsFor, dueComposition: dueComposition, statusOf: statusOf, coverageOf: coverageOf,
    history: history, yearStats: yearStats, yearsOf: yearsOf, monthViolations: monthViolations,
    attendanceSummary: attendanceSummary, severity: severity,
    docStatus: docStatus, flattenDocs: flattenDocs, docSummary: docSummary,
    flattenEvents: flattenEvents, topOutstanding: topOutstanding, teamRows: teamRows,
    compareToPrevious: compareToPrevious,
    employeesByRole: employeesByRole
  };
})(window);