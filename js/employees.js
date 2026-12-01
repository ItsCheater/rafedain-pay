/* employees.js — employee list + add/edit/delete emp + add/edit/delete/info due. */
(function(global){
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;
  var MONTHS = I.months;

  /* ---------- calc ---------- */
  function advSum(d){ if(!d.advances) return 0; var s=0; for(var i=0;i<d.advances.length;i++) s+=d.advances[i].amount; return s; }
  function rebateSum(d){ if(!d.attendance) return 0; var s=0; for(var k in d.attendance){ if(d.attendance[k]&&d.attendance[k].rebate) s+=d.attendance[k].rebate; } return s; }
  function mealSum(d){ if(!d.meals) return 0; var s=0; for(var i=0;i<d.meals.length;i++) s+=d.meals[i].amount; return s; }
  function dueRem(d){ return Math.max(0, d.amount - (d.paidAmount||0) - advSum(d) - rebateSum(d) - mealSum(d)); }

  function empTotals(emp){
    var dues=0, paid=0, adv=0, advCount=0, rebate=0, hasPartial=false;
    for(var i=0;i<emp.dues.length;i++){
      var d = emp.dues[i];
      dues += d.amount;
      paid += (d.paidAmount||0);
      if(d.advances){ for(var j=0;j<d.advances.length;j++){ adv += d.advances[j].amount; advCount++; } }
      rebate += rebateSum(d) + mealSum(d);
      var rem = dueRem(d);
      if((d.paidAmount||0) > 0 && rem > 0) hasPartial = true;
    }
    return { totalDues: dues, totalPaid: paid, totalAdv: adv, totalRebate: rebate,
             advCount: advCount, hasPartial: hasPartial,
             remaining: Math.max(0, dues - paid - adv - rebate) };
  }

  function proratedAmount(salary, startDay, month, year){
    var sd = Number(startDay) || 1;
    if (sd <= 1) return salary;
    var dim = new Date(year, month, 0).getDate();
    if (sd > dim) sd = dim;
    var worked = dim - sd + 1;
    return Math.round((salary * worked / dim) * 100) / 100;
  }

  global.Calc = { advSum: advSum, rebateSum: rebateSum, mealSum: mealSum,
                  dueRem: dueRem, empTotals: empTotals, proratedAmount: proratedAmount };

  var empEditId = null;
  var dueCtx = null; // { empId, editDueId|null }

  /* ---------- render ---------- */
  function render(){
    var DB = S.getDB();
    var search = (U.$('searchInput').value||'').toLowerCase().trim();
    var filter = U.$('filterSelect').value || 'all';

    var sumDue=0, sumPaid=0, sumAdv=0;
    for(var i=0;i<DB.employees.length;i++){
      var tt = empTotals(DB.employees[i]);
      sumDue += tt.remaining; sumPaid += tt.totalPaid; sumAdv += tt.totalAdv;
    }
    U.countUp(U.$('statEmps'), DB.employees.length);
    U.countUp(U.$('statDue'), sumDue);
    U.countUp(U.$('statPaid'), sumPaid);
    U.countUp(U.$('statAdv'), sumAdv);

    var list = DB.employees.filter(function(e){ return e.name.toLowerCase().indexOf(search) >= 0; });
    list.sort(function(a,b){ return (Number(b.salary)||0) - (Number(a.salary)||0); });
    list = list.filter(function(e){
      var tt = empTotals(e);
      if(filter === 'due') return tt.remaining > 0;
      if(filter === 'cleared') return tt.remaining === 0 && e.dues.length > 0;
      if(filter === 'adv') return tt.advCount > 0;
      if(filter === 'partial') return tt.hasPartial;
      return true;
    });

    var container = U.$('employeeList');
    if(list.length === 0){
      container.innerHTML = '<div class="empty"><span class="icon">👥</span>' +
        '<div style="font-weight:600;color:var(--ink-2);margin-bottom:4px">لا يوجد موظفون</div>' +
        '<div style="font-size:12px">اضغط "+ موظف" للبدء</div></div>';
      return;
    }

    var checkSvg = '<svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m2 6 3 3 5-6"/></svg>';
    var html = '';

    for(var x=0;x<list.length;x++){
      var emp = list[x];
      var tt = empTotals(emp);
      var cleared = tt.remaining === 0 && emp.dues.length > 0;
      var noDues = emp.dues.length === 0;

      var statusBadge = '';
      if(noDues) statusBadge = '<span class="badge" style="background:var(--surface-3);color:var(--ink-3)">—</span>';
      else if(cleared) statusBadge = '<span class="badge paid">مسدد</span> <span class="badge check">' + checkSvg + ' مكتمل</span>';
      else {
        statusBadge = '<span class="badge due">مستحق</span>';
        if(tt.hasPartial) statusBadge += ' <span class="badge partial">دفع جزئي</span>';
      }
      var sponsorBadge = emp.sponsor === 'non'
        ? '<span class="badge sponsor-u">غير مكفول</span>'
        : '<span class="badge sponsor-k">مكفول</span>';

      var dues = emp.dues.slice().sort(function(a,b){
        if(b.year !== a.year) return b.year - a.year;
        return b.month - a.month;
      });

      var rowsHtml = '';
      for(var di=0; di<dues.length; di++){
        var d = dues[di];
        var rem = dueRem(d);
        var fullyPaid = rem === 0 && d.amount > 0;
        var advs = d.advances || [];
        var proofs = d.proofs || [];
        var rebates = [];
        if(d.attendance){
          for(var k in d.attendance){
            if(d.attendance[k] && d.attendance[k].rebate > 0) rebates.push({day:Number(k), v:d.attendance[k]});
          }
        }

        var startTag = '';
        if (d.startDay && Number(d.startDay) > 1){
          startTag = ' <small style="color:var(--amber);font-weight:700">(من يوم ' + d.startDay + ')</small>';
        }

        var advChips = '';
        if(advs.length){
          var inner = '';
          for(var ai=0; ai<advs.length; ai++){
            var a = advs[ai];
            inner += '<span class="adv-chip">سلفة <b>' + U.fmt(a.amount) + ' ر.س</b> — ' +
              U.esc(a.date) +
              ' <span class="chip-method">' + U.methodLabel(a.method) + '</span>' +
              ' <button data-view-adv="' + emp.id + '|' + d.id + '|' + a.id + '" title="عرض">👁</button>' +
              ' <button data-del-adv="' + emp.id + '|' + d.id + '|' + a.id + '" title="حذف">×</button>' +
              '</span> ';
          }
          advChips = '<div class="chips-row adv-chips"><span class="chips-label">سلف</span>' + inner + '</div>';
        }

        var payChips = '';
        if(proofs.length){
          var pinner = '';
          for(var pi=0; pi<proofs.length; pi++){
            var p = proofs[pi];
            pinner += '<span class="pay-chip">دفع <b>' + U.fmt(p.amount) + ' ر.س</b> — ' +
              U.esc(p.date) +
              ' <span class="chip-method">' + U.methodLabel(p.method) + '</span>' +
              ' <button data-view-pay="' + emp.id + '|' + d.id + '|' + pi + '" title="عرض">👁</button>' +
              ' <button data-del-pay="' + emp.id + '|' + d.id + '|' + pi + '" title="حذف">×</button>' +
              '</span> ';
          }
          payChips = '<div class="chips-row pay-chips"><span class="chips-label">دفعات</span>' + pinner + '</div>';
        }

        var rebateChips = '';
        if(rebates.length){
          var rinner = '';
          for(var ri=0; ri<rebates.length; ri++){
            var r = rebates[ri];
            var kind = r.v.kind === 'checkout' ? 'خروج' : r.v.kind === 'absent' ? 'غياب' : 'دخول';
            rinner += '<span class="rebate-chip">خصم بصمة يوم ' + r.day + ' (' + kind + ') <b>' +
              U.fmt(r.v.rebate) + ' ر.س</b></span> ';
          }
          rebateChips = '<div class="chips-row rebate-chips"><span class="chips-label">خصومات</span>' + rinner + '</div>';
        }

        var meals = d.meals || [];
        var mealChips = '';
        if(meals.length){
          var minner = '';
          for(var mi2=0; mi2<meals.length; mi2++){
            var m = meals[mi2];
            minner += '<span class="rebate-chip">وجبة' +
              (m.note ? ' (' + U.esc(m.note) + ')' : '') +
              ' <b>' + U.fmt(m.amount) + ' ر.س</b> — ' + U.esc(m.date) +
              ' <button data-view-meal="' + emp.id + '|' + d.id + '|' + m.id + '" title="عرض">👁</button>' +
              ' <button data-del-meal="' + emp.id + '|' + d.id + '|' + m.id + '" title="حذف">×</button>' +
              '</span> ';
          }
          mealChips = '<div class="chips-row rebate-chips"><span class="chips-label">وجبات</span>' + minner + '</div>';
        }

        rowsHtml += '<div class="month-row">' +
          '<div class="mname">' + U.esc(MONTHS[d.month-1]) + ' <small>' + d.year + '</small>' + startTag +
            (fullyPaid ? '<span class="paid-tick">✓</span>' : '') + '</div>' +
          '<div class="amt">' + U.fmt(d.amount) + ' ر.س</div>' +
          '<div class="paid-c">' + U.fmt(d.paidAmount||0) + ' ر.س</div>' +
          '<div class="rem ' + (rem===0?'zero':'') + '">' + U.fmt(rem) + ' ر.س</div>' +
          '<div class="acts">' +
            (rem > 0 ? '<button class="btn sm" data-pay="' + emp.id + '|' + d.id + '">تسجيل دفع</button>' : '') +
            '<button class="btn sm" data-add-meal="' + emp.id + '|' + d.id + '">خصم وجبة</button>' +
            '<button class="icon-btn" data-info-due="' + emp.id + '|' + d.id + '" title="معلومات">ℹ</button>' +
            '<button class="icon-btn" data-edit-due="' + emp.id + '|' + d.id + '" title="تعديل">✎</button>' +
            '<button class="icon-btn danger" data-del-due="' + emp.id + '|' + d.id + '" title="حذف">🗑</button>' +
          '</div></div>' +
          advChips + payChips + rebateChips + mealChips;
      }

      var fpViolations = 0;
      for(var mi=0; mi<emp.dues.length; mi++){
        var dd = emp.dues[mi];
        if(dd.attendance){ for(var kk in dd.attendance){ if(dd.attendance[kk] && dd.attendance[kk].rebate > 0) fpViolations++; } }
      }

      var advBanner = tt.advCount > 0
        ? '<div class="adv-banner"><span>⚠️ ' + (tt.advCount>1?'سلف مسجّلة':'سلفة مسجّلة') + '</span>' +
          '<span class="chip">' + tt.advCount + '</span>' +
          '<span>· السلف: <span class="chip">' + U.fmt(tt.totalAdv) + ' ر.س</span></span>' +
          '<span>· المتبقي: <span class="chip">' + U.fmt(tt.remaining) + ' ر.س</span></span></div>'
        : '';

      html += '<div class="emp-card" data-emp="' + emp.id + '">' +
        '<div class="emp-head">' +
          '<div class="emp-id">' +
            '<div class="emp-name">' + U.esc(emp.name) + ' ' + statusBadge + ' ' + sponsorBadge + '</div>' +
            '<div class="emp-meta">' +
              '<span>الراتب: <b>' + U.fmt(emp.salary) + ' ر.س</b></span>' +
              '<span>المستحقات: <b>' + U.fmt(tt.totalDues) + ' ر.س</b></span>' +
              '<span>المدفوع: <b>' + U.fmt(tt.totalPaid) + ' ر.س</b></span>' +
              (tt.totalRebate ? '<span>خصومات: <b style="color:var(--red)">' + U.fmt(tt.totalRebate) + ' ر.س</b></span>' : '') +
            '</div>' +
          '</div>' +
          '<div class="emp-balance">' +
            '<div class="lbl">المتبقي</div>' +
            '<div class="amt ' + (cleared||noDues?'zero':'') + '">' + U.fmt(tt.remaining) +
              '<span class="unit">ر.س</span></div>' +
          '</div>' +
        '</div>' +
        advBanner +
        (dues.length ?
          '<div class="months"><div class="months-head">' +
            '<div>الشهر</div><div>الراتب</div><div>المدفوع</div><div>المتبقي</div><div></div>' +
          '</div>' + rowsHtml + '</div>' : '') +
        '<div class="fp-wrap">' +
          '<div class="fp-info">👆 البصمة: ' +
            (fpViolations > 0
              ? '<span class="fp-warn">' + fpViolations + ' مخالفة</span>'
              : '<span style="color:var(--green);font-weight:700">لا مخالفات</span>') +
          '</div>' +
          '<button class="btn sm" data-fp="' + emp.id + '">تقرير البصمة</button>' +
        '</div>' +
        '<div class="emp-foot">' +
          '<div class="actions">' +
            '<button class="btn sm" data-add-due="' + emp.id + '">+ شهر</button>' +
            '<button class="btn sm" data-add-adv="' + emp.id + '">سلفة</button>' +
            '<button class="btn sm" data-edit-emp="' + emp.id + '">✎ تعديل</button>' +
          '</div>' +
          '<button class="btn sm danger" data-del-emp="' + emp.id + '">حذف</button>' +
        '</div>' +
        '</div>';
    }
    container.innerHTML = html;
  }

  /* ---------- employee add/edit ---------- */
  function openAddEmployee(){
    empEditId = null;
    U.$('empModalTitle').textContent = 'موظف جديد';
    U.$('newEmpName').value = '';
    U.$('newEmpSalary').value = '';
    U.$('newEmpSponsor').value = 'kafeel';
    U.openModal('addEmpModal');
    setTimeout(function(){ U.$('newEmpName').focus(); }, 60);
  }
  function openEditEmployee(id){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === id; });
    if(!emp) return;
    empEditId = id;
    U.$('empModalTitle').textContent = 'تعديل الموظف';
    U.$('newEmpName').value = emp.name;
    U.$('newEmpSalary').value = emp.salary;
    U.$('newEmpSponsor').value = emp.sponsor || 'kafeel';
    U.openModal('addEmpModal');
  }
  function saveEmployee(){
    var name = U.$('newEmpName').value.trim();
    var salary = Number(U.$('newEmpSalary').value);
    var sponsor = U.$('newEmpSponsor').value;
    if(!name || !(salary>0)){ U.toast('يرجى تعبئة الحقول', true); return; }
    var DB = S.getDB();
    var editing = !!empEditId;
    U.withSaveFeedback(editing ? 'تم تحديث الموظف' : 'تمت إضافة الموظف', function(){
      if(editing){
        var emp = DB.employees.find(function(x){ return x.id === empEditId; });
        if(!emp) return;
        emp.name = name; emp.salary = salary; emp.sponsor = sponsor;
      } else {
        DB.employees.push({ id: U.uid(), name: name, salary: salary, sponsor: sponsor, dues: [] });
      }
      return S.persist().then(function(){
        U.closeModal('addEmpModal');
        render();
      });
    });
    empEditId = null;
  }

  /* ---------- due add/edit/delete/info ---------- */
  function fillMonthSelect(selected){
    var sel = U.$('dueMonth');
    sel.innerHTML = MONTHS.map(function(m,i){
      return '<option value="' + (i+1) + '">' + U.esc(m) + '</option>';
    }).join('');
    if (selected) sel.value = selected;
  }

  /* Strong recalc: reads values, sets amount, updates hint. Called on every input. */
  function recalcDueAmount(){
    if (!dueCtx) return;
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === dueCtx.empId; });
    if (!emp) return;
    var m = Number(U.$('dueMonth').value) || 1;
    var y = Number(U.$('dueYear').value) || new Date().getFullYear();
    var sdRaw = U.$('dueStartDay').value;
    var sd = parseInt(sdRaw, 10);
    if (!sd || sd < 1) sd = 1;
    var dim = new Date(y, m, 0).getDate();
    if (sd > dim) sd = dim;

    var hint = U.$('dueProrateHint');
    var salary = Number(emp.salary) || 0;

    if (sd <= 1){
      hint.classList.add('hidden');
      U.$('dueAmount').value = salary;
      return;
    }
    var worked = dim - sd + 1;
    var amt = Math.round((salary * worked / dim) * 100) / 100;
    hint.classList.remove('hidden');
    hint.innerHTML = '👋 بدأ في يوم ' + sd + ' → أيام العمل ' + worked + '/' + dim +
      ' → الراتب المحتسب: <b>' + U.fmt(amt) + ' ر.س</b>';
    U.$('dueAmount').value = amt;
  }

  function openAddDue(empId){
    dueCtx = {empId: empId, editDueId: null};
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    var now = new Date();
    U.$('dueModalTitle').textContent = 'إضافة مستحق شهري';
    fillMonthSelect(now.getMonth()+1);
    U.$('dueYear').value = now.getFullYear();
    U.$('dueStartDay').value = 1;
    U.$('dueAmount').value = emp.salary;
    U.$('dueAdvance').value = '';
    U.$('dueAdvanceField').classList.remove('hidden');
    U.$('dueProrateHint').classList.add('hidden');
    U.openModal('addDueModal');
    setTimeout(function(){ U.$('dueStartDay').focus(); U.$('dueStartDay').select(); }, 80);
  }

  function openEditDue(empId, dueId){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due) return;
    dueCtx = {empId: empId, editDueId: dueId};
    U.$('dueModalTitle').textContent = 'تعديل المستحق الشهري';
    fillMonthSelect(due.month);
    U.$('dueYear').value = due.year;
    U.$('dueStartDay').value = due.startDay || 1;
    U.$('dueAmount').value = due.amount;
    U.$('dueAdvance').value = '';
    U.$('dueAdvanceField').classList.add('hidden');
    U.$('dueProrateHint').classList.add('hidden');
    U.openModal('addDueModal');
  }

  function saveDue(){
    var month = Number(U.$('dueMonth').value);
    var year = Number(U.$('dueYear').value);
    var startDay = parseInt(U.$('dueStartDay').value, 10) || 1;
    var amount = Number(U.$('dueAmount').value);
    var adv = Number(U.$('dueAdvance').value) || 0;
    if(!(amount>0) || !(year>2000)){ U.toast('يرجى تعبئة الحقول', true); return; }
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === dueCtx.empId; });
    if(!emp) return;

    var editing = !!dueCtx.editDueId;

    if(!editing && emp.dues.some(function(d){ return d.month===month && d.year===year; })){
      U.toast('هذا الشهر مضاف مسبقاً', true); return;
    }

    U.withSaveFeedback(editing ? 'تم تعديل الشهر' : 'تمت إضافة المستحق', function(){
      if (editing){
        var due = emp.dues.find(function(x){ return x.id === dueCtx.editDueId; });
        if (due){
          due.month = month; due.year = year; due.amount = amount;
          due.startDay = startDay > 1 ? startDay : null;
        }
      } else {
        var nd = {
          id: U.uid(), month: month, year: year, amount: amount,
          startDay: startDay > 1 ? startDay : null,
          paidAmount: 0, proofs: [], advances: [], attendance: {}, meals: []
        };
        if(adv>0){
          nd.advances.push({ id: U.uid(), amount: adv, date: U.today(), method: 'cash',
                             proofId: null, recordedBy: DB.currentUser });
        }
        emp.dues.push(nd);
      }
      return S.persist().then(function(){
        U.closeModal('addDueModal');
        render();
      });
    });
  }

  function deleteDue(empId, dueId){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due) return;

    U.$('delTitle').textContent = 'تأكيد حذف الشهر';
    U.$('delHeadline').textContent = 'حذف شهر ' + MONTHS[due.month-1] + ' ' + due.year + '؟';
    U.$('delDetail').innerHTML =
      '<div>الراتب: <b>' + U.fmt(due.amount) + ' ر.س</b></div>' +
      '<div>المدفوع: <b>' + U.fmt(due.paidAmount||0) + ' ر.س</b></div>' +
      '<div>السلف: <b>' + U.fmt(advSum(due)) + ' ر.س</b></div>' +
      '<div>دفعات: <b>' + (due.proofs||[]).length + '</b> · سلف: <b>' + (due.advances||[]).length + '</b></div>';

    var btn = U.$('delConfirmBtn');
    var remaining = 3;
    btn.disabled = true;
    if(window.__dueDelTimer) clearInterval(window.__dueDelTimer);
    btn.textContent = 'انتظر ' + remaining + ' ثانية…';
    window.__dueDelTimer = setInterval(function(){
      remaining--;
      if(remaining <= 0){
        clearInterval(window.__dueDelTimer); window.__dueDelTimer = null;
        btn.disabled = false; btn.textContent = 'تأكيد الحذف';
      } else btn.textContent = 'انتظر ' + remaining + ' ثانية…';
    }, 1000);

    window.__dueDelCb = function(){
      U.withSaveFeedback('تم حذف الشهر', function(){
        emp.dues = emp.dues.filter(function(x){ return x.id !== dueId; });
        return S.persist().then(function(){
          U.closeModal('deleteModal');
          render();
        });
      });
    };
    U.openModal('deleteModal');
  }

  function openDueInfo(empId, dueId){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due) return;

    var m = due.month, y = due.year, sd = due.startDay || 1;
    var dim = new Date(y, m, 0).getDate();
    var worked = (sd > 1) ? (dim - sd + 1) : dim;
    var salary = emp.salary;
    var prorated = due.amount;
    var adv = advSum(due);
    var paid = due.paidAmount || 0;
    var reb = rebateSum(due);
    var meal = mealSum(due);
    var rem = dueRem(due);

    var formula = (sd > 1)
      ? salary + ' × ' + worked + ' / ' + dim + ' = ' + U.fmt(prorated)
      : salary + ' (شهر كامل)';

    U.$('dueInfoTitle').textContent = 'معلومات — ' + MONTHS[m-1] + ' ' + y;
    U.$('dueInfoContent').innerHTML =
      '<div class="info-card">' +
        '<div class="row"><span class="k">الراتب الأصلي</span><span class="v">' + U.fmt(salary) + ' ر.س</span></div>' +
        '<div class="row"><span class="k">بداية الشهر (يوم)</span><span class="v">' + sd + '</span></div>' +
        '<div class="row"><span class="k">أيام العمل</span><span class="v">' + worked + ' / ' + dim + '</span></div>' +
        '<div class="formula">' + U.esc(formula) + '</div>' +
        '<div class="row"><span class="k">الراتب المحتسب</span><span class="v">' + U.fmt(prorated) + ' ر.س</span></div>' +
        '<div class="row"><span class="k">السلف</span><span class="v" style="color:var(--amber)">−' + U.fmt(adv) + ' ر.س</span></div>' +
        '<div class="row"><span class="k">خصومات بصمة</span><span class="v" style="color:var(--red)">−' + U.fmt(reb) + ' ر.س</span></div>' +
        '<div class="row"><span class="k">وجبات</span><span class="v" style="color:var(--red)">−' + U.fmt(meal) + ' ر.س</span></div>' +
        '<div class="row"><span class="k">المدفوع</span><span class="v" style="color:var(--green)">' + U.fmt(paid) + ' ر.س</span></div>' +
        '<div class="row total"><span class="k">المتبقي</span><span class="v">' + U.fmt(rem) + ' ر.س</span></div>' +
      '</div>';

    U.openModal('dueInfoModal');
  }

  /* ---------- delete employee ---------- */
  function deleteEmployee(id){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === id; });
    if(!emp) return;
    var typed = prompt('لحذف الموظف "' + emp.name + '"، اكتب اسمه بالكامل:');
    if(typed !== emp.name){ U.toast('الاسم غير مطابق', true); return; }
    U.withSaveFeedback('تم حذف الموظف', function(){
      DB.employees = DB.employees.filter(function(x){ return x.id !== id; });
      return S.persist().then(function(){ render(); });
    });
  }

  /* ---------- wire ---------- */
  function wire(){
    U.$('addEmpBtn').addEventListener('click', openAddEmployee);
    U.$('saveEmpBtn').addEventListener('click', saveEmployee);
    U.$('saveDueBtn').addEventListener('click', saveDue);

    // recalc on every input on those three fields (input+change+keyup for safety)
    ['dueStartDay','dueMonth','dueYear'].forEach(function(id){
      var el = U.$(id);
      if (!el) return;
      el.addEventListener('input', recalcDueAmount);
      el.addEventListener('change', recalcDueAmount);
      el.addEventListener('keyup', recalcDueAmount);
    });

    U.$('searchInput').addEventListener('input', render);
    U.$('filterSelect').addEventListener('change', render);

    // delete-confirm global callback
    U.$('delConfirmBtn').addEventListener('click', function(){
      if (window.__dueDelCb){ window.__dueDelCb(); window.__dueDelCb = null; }
    });

    U.$('employeeList').addEventListener('click', function(e){
      var btn = e.target.closest('button');
      if(!btn) return;
      var ds = btn.dataset;
      if(ds.addDue){ openAddDue(ds.addDue); return; }
      if(ds.editDue){ var p1=ds.editDue.split('|'); openEditDue(p1[0], p1[1]); return; }
      if(ds.delDue){ var p2=ds.delDue.split('|'); deleteDue(p2[0], p2[1]); return; }
      if(ds.infoDue){ var p3=ds.infoDue.split('|'); openDueInfo(p3[0], p3[1]); return; }
      if(ds.editEmp){ openEditEmployee(ds.editEmp); return; }
      if(ds.delEmp){ deleteEmployee(ds.delEmp); return; }
      if(ds.addMeal){ if(global.Meals) global.Meals.openAdd(ds.addMeal); return; }
      if(ds.viewMeal){ if(global.Meals) global.Meals.viewProof(ds.viewMeal); return; }
      if(ds.delMeal){ if(global.Meals) global.Meals.requestDelete(ds.delMeal); return; }
      if(ds.pay){ if(global.Payments) global.Payments.openPay(ds.pay); return; }
      if(ds.addAdv){ if(global.Payments) global.Payments.openAdvance(ds.addAdv); return; }
      if(ds.viewAdv){ if(global.Payments) global.Payments.viewAdvProof(ds.viewAdv); return; }
      if(ds.delAdv){ if(global.Payments) global.Payments.requestDelete('adv', ds.delAdv); return; }
      if(ds.viewPay){ if(global.Payments) global.Payments.viewPayProof(ds.viewPay); return; }
      if(ds.delPay){ if(global.Payments) global.Payments.requestDelete('pay', ds.delPay); return; }
      if(ds.fp){ if(global.Attendance) global.Attendance.open(ds.fp); return; }
    });
  }

  global.Employees = {
    wire: wire, render: render,
    openAddEmployee: openAddEmployee, openEditEmployee: openEditEmployee,
    openAddDue: openAddDue, openEditDue: openEditDue
  };

})(window);