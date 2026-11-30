/* employees.js — employee list rendering + add/edit/delete + add-due. */
(function(global){
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;

  var MONTHS = I.months;

  /* ---------- calc helpers ---------- */
  function advSum(d){
    if(!d.advances) return 0;
    var s = 0;
    for(var i=0;i<d.advances.length;i++) s += d.advances[i].amount;
    return s;
  }
  function rebateSum(d){
    if(!d.attendance) return 0;
    var s = 0;
    for(var k in d.attendance){
      var v = d.attendance[k];
      if(v && v.rebate) s += v.rebate;
    }
    return s;
  }
  function mealSum(d){
    if(!d.meals) return 0;
    var s = 0;
    for(var i=0;i<d.meals.length;i++) s += d.meals[i].amount;
    return s;
  }
  function dueRem(d){
    return Math.max(0, d.amount - (d.paidAmount||0) - advSum(d) - rebateSum(d) - mealSum(d));
  }
  function empTotals(emp){
    var dues=0, paid=0, adv=0, advCount=0, rebate=0, hasPartial=false;
    for(var i=0;i<emp.dues.length;i++){
      var d = emp.dues[i];
      dues += d.amount;
      paid += (d.paidAmount||0);
      if(d.advances){
        for(var j=0;j<d.advances.length;j++){ adv += d.advances[j].amount; advCount++; }
      }
      rebate += rebateSum(d) + mealSum(d);
      var rem = dueRem(d);
      if((d.paidAmount||0) > 0 && rem > 0) hasPartial = true;
    }
    return {
      totalDues: dues, totalPaid: paid, totalAdv: adv,
      totalRebate: rebate, advCount: advCount, hasPartial: hasPartial,
      remaining: Math.max(0, dues - paid - adv - rebate)
    };
  }

  global.Calc = {
    advSum: advSum,
    rebateSum: rebateSum,
    mealSum: mealSum,
    dueRem: dueRem,
    empTotals: empTotals
  };

  var empEditId = null;
  var dueCtx = null;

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
    U.$('statEmps').textContent = U.fmt(DB.employees.length);
    U.$('statDue').textContent = U.fmt(sumDue);
    U.$('statPaid').textContent = U.fmt(sumPaid);
    U.$('statAdv').textContent = U.fmt(sumAdv);

    var list = DB.employees.filter(function(e){
      return e.name.toLowerCase().indexOf(search) >= 0;
    });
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
      if(noDues){
        statusBadge = '<span class="badge" style="background:var(--surface-3);color:var(--ink-3)">—</span>';
      } else if(cleared){
        statusBadge = '<span class="badge paid">مسدد</span> <span class="badge check">' + checkSvg + ' مكتمل</span>';
      } else {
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
            if(d.attendance[k] && d.attendance[k].rebate > 0){
              rebates.push({day:Number(k), v:d.attendance[k]});
            }
          }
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
            var kind = r.v.kind === 'checkout' ? 'خروج'
              : r.v.kind === 'absent' ? 'غياب' : 'دخول';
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
            var priceTag = '';
            if(m.price && m.discountPct != null && m.discountPct > 0){
              priceTag = ' <small style="opacity:.7">(' + U.fmt(m.price) + ' − ' + m.discountPct + '%)</small>';
            }
            minner += '<span class="rebate-chip">وجبة' +
              (m.note ? ' (' + U.esc(m.note) + ')' : '') + priceTag +
              ' <b>' + U.fmt(m.amount) + ' ر.س</b> — ' + U.esc(m.date) +
              ' <button data-del-meal="' + emp.id + '|' + d.id + '|' + m.id + '" title="حذف">×</button>' +
              '</span> ';
          }
          mealChips = '<div class="chips-row rebate-chips"><span class="chips-label">وجبات</span>' + minner + '</div>';
        }

        rowsHtml += '<div class="month-row">' +
          '<div class="mname">' + U.esc(MONTHS[d.month-1]) + ' <small>' + d.year + '</small>' +
            (fullyPaid ? '<span class="paid-tick">✓</span>' : '') + '</div>' +
          '<div class="amt">' + U.fmt(d.amount) + ' ر.س</div>' +
          '<div class="paid-c">' + U.fmt(d.paidAmount||0) + ' ر.س</div>' +
          '<div class="rem ' + (rem===0?'zero':'') + '">' + U.fmt(rem) + ' ر.س</div>' +
          '<div class="acts">' +
            (rem > 0 ? '<button class="btn sm" data-pay="' + emp.id + '|' + d.id + '">تسجيل دفع</button>' : '') +
            '<button class="btn sm ghost" data-add-meal="' + emp.id + '|' + d.id + '">خصم وجبة</button>' +
          '</div></div>' +
          advChips + payChips + rebateChips + mealChips;
      }

      var fpViolations = 0;
      for(var mi=0; mi<emp.dues.length; mi++){
        var dd = emp.dues[mi];
        if(dd.attendance){
          for(var kk in dd.attendance){
            if(dd.attendance[kk] && dd.attendance[kk].rebate > 0) fpViolations++;
          }
        }
      }

      var advBanner = tt.advCount > 0
        ? '<div class="adv-banner"><span>⚠️ ' + (tt.advCount>1?'سلف مسجّلة':'سلفة مسجّلة') + '</span>' +
          '<span class="chip">' + tt.advCount + '</span>' +
          '<span>· السلف: <span class="chip">' + U.fmt(tt.totalAdv) + ' ر.س</span></span>' +
          '<span>· المتبقي: <span class="chip">' + U.fmt(tt.remaining) + ' ر.س</span></span></div>'
        : '';

      html += '<div class="emp-card">' +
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

  /* ---------- add / edit employee ---------- */
  function openAddEmployee(){
    empEditId = null;
    U.$('empModalTitle').textContent = 'موظف جديد';
    U.$('newEmpName').value = '';
    U.$('newEmpSalary').value = '';
    U.$('newEmpSponsor').value = 'kafeel';
    U.openModal('addEmpModal');
    setTimeout(function(){ U.$('newEmpName').focus(); }, 50);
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
    if(empEditId){
      var emp = DB.employees.find(function(x){ return x.id === empEditId; });
      if(!emp) return;
      emp.name = name; emp.salary = salary; emp.sponsor = sponsor;
      S.persist(); U.closeModal('addEmpModal'); render(); U.toast('تم تحديث الموظف');
    } else {
      DB.employees.push({
        id: U.uid(), name: name, salary: salary, sponsor: sponsor, dues: []
      });
      S.persist(); U.closeModal('addEmpModal'); render(); U.toast('تمت إضافة الموظف');
    }
    empEditId = null;
  }

  /* ---------- add due ---------- */
  function openAddDue(empId){
    dueCtx = {empId: empId};
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    var sel = U.$('dueMonth');
    sel.innerHTML = MONTHS.map(function(m,i){
      return '<option value="' + (i+1) + '">' + U.esc(m) + '</option>';
    }).join('');
    var now = new Date();
    sel.value = now.getMonth()+1;
    U.$('dueYear').value = now.getFullYear();
    U.$('dueAmount').value = emp.salary;
    U.$('dueAdvance').value = '';
    U.openModal('addDueModal');
  }
  function saveDue(){
    var month = Number(U.$('dueMonth').value);
    var year = Number(U.$('dueYear').value);
    var amount = Number(U.$('dueAmount').value);
    var adv = Number(U.$('dueAdvance').value) || 0;
    if(!(amount>0) || !(year>2000)){ U.toast('يرجى تعبئة الحقول', true); return; }
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === dueCtx.empId; });
    if(!emp) return;
    if(emp.dues.some(function(d){ return d.month===month && d.year===year; })){
      U.toast('هذا الشهر مضاف مسبقاً', true); return;
    }
    var due = {
      id: U.uid(), month: month, year: year, amount: amount,
      paidAmount: 0, proofs: [], advances: [], attendance: {}, meals: []
    };
    if(adv>0){
      due.advances.push({
        id: U.uid(), amount: adv, date: U.today(), method: 'cash',
        proofId: null, recordedBy: DB.currentUser
      });
    }
    emp.dues.push(due);
    S.persist(); U.closeModal('addDueModal'); render(); U.toast('تمت إضافة المستحق');
  }

  /* ---------- delete employee ---------- */
  function deleteEmployee(id){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === id; });
    if(!emp) return;
    var typed = prompt('لحذف الموظف "' + emp.name + '"، اكتب اسمه بالكامل:');
    if(typed !== emp.name){ U.toast('الاسم غير مطابق', true); return; }
    DB.employees = DB.employees.filter(function(x){ return x.id !== id; });
    S.persist(); render(); U.toast('تم حذف الموظف');
  }

  /* ---------- wire ---------- */
  function wire(){
    U.$('addEmpBtn').addEventListener('click', openAddEmployee);
    U.$('saveEmpBtn').addEventListener('click', saveEmployee);
    U.$('saveDueBtn').addEventListener('click', saveDue);
    U.$('searchInput').addEventListener('input', render);
    U.$('filterSelect').addEventListener('change', render);

    U.$('employeeList').addEventListener('click', function(e){
      var btn = e.target.closest('button');
      if(!btn) return;
      var ds = btn.dataset;

      if(ds.addDue)   { openAddDue(ds.addDue); return; }
      if(ds.editEmp)  { openEditEmployee(ds.editEmp); return; }
      if(ds.delEmp)   { deleteEmployee(ds.delEmp); return; }
      if(ds.addMeal)  { if(global.Meals) global.Meals.openAdd(ds.addMeal); return; }
      if(ds.viewMeal) { if(global.Meals) global.Meals.viewProof(ds.viewMeal); return; }
      if(ds.delMeal)  { if(global.Meals) global.Meals.requestDelete(ds.delMeal); return; }

      if(ds.pay)      { if(global.Payments)  global.Payments.openPay(ds.pay); return; }
      if(ds.addAdv)   { if(global.Payments)  global.Payments.openAdvance(ds.addAdv); return; }
      if(ds.viewAdv)  { if(global.Payments)  global.Payments.viewAdvProof(ds.viewAdv); return; }
      if(ds.delAdv)   { if(global.Payments)  global.Payments.requestDelete('adv', ds.delAdv); return; }
      if(ds.viewPay)  { if(global.Payments)  global.Payments.viewPayProof(ds.viewPay); return; }
      if(ds.delPay)   { if(global.Payments)  global.Payments.requestDelete('pay', ds.delPay); return; }
      if(ds.fp)       { if(global.Attendance) global.Attendance.open(ds.fp); return; }
    });
  }

  global.Employees = {
    wire: wire,
    render: render,
    openAddEmployee: openAddEmployee,
    openEditEmployee: openEditEmployee,
    openAddDue: openAddDue
  };

})(window);


/* employees.js — employee list rendering + add/edit/delete + add-due. */
(function(global){
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;

  var MONTHS = I.months;

  /* ---------- calc helpers ---------- */
  function advSum(d){
    if(!d.advances) return 0;
    var s = 0;
    for(var i=0;i<d.advances.length;i++) s += d.advances[i].amount;
    return s;
  }
  function rebateSum(d){
    if(!d.attendance) return 0;
    var s = 0;
    for(var k in d.attendance){
      var v = d.attendance[k];
      if(v && v.rebate) s += v.rebate;
    }
    return s;
  }
  function mealSum(d){
    if(!d.meals) return 0;
    var s = 0;
    for(var i=0;i<d.meals.length;i++) s += d.meals[i].amount;
    return s;
  }
  function deductionSum(d){
    if(!d.deductions) return 0;
    var s = 0;
    for(var i=0;i<d.deductions.length;i++) s += d.deductions[i].amount;
    return s;
  }
  function dueRem(d){
    return Math.max(0, d.amount - (d.paidAmount||0)
      - advSum(d) - rebateSum(d) - mealSum(d) - deductionSum(d));
  }
  function empTotals(emp){
    var dues=0, paid=0, adv=0, advCount=0, rebate=0, hasPartial=false;
    for(var i=0;i<emp.dues.length;i++){
      var d = emp.dues[i];
      dues += d.amount;
      paid += (d.paidAmount||0);
      if(d.advances){
        for(var j=0;j<d.advances.length;j++){ adv += d.advances[j].amount; advCount++; }
      }
      rebate += rebateSum(d) + mealSum(d) + deductionSum(d);
      var rem = dueRem(d);
      if((d.paidAmount||0) > 0 && rem > 0) hasPartial = true;
    }
    return {
      totalDues: dues, totalPaid: paid, totalAdv: adv,
      totalRebate: rebate, advCount: advCount, hasPartial: hasPartial,
      remaining: Math.max(0, dues - paid - adv - rebate)
    };
  }

  global.Calc = {
    advSum: advSum, rebateSum: rebateSum, mealSum: mealSum,
    deductionSum: deductionSum, dueRem: dueRem, empTotals: empTotals
  };

  var empEditId = null;
  var dueCtx = null;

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
    U.$('statEmps').textContent = U.fmt(DB.employees.length);
    U.$('statDue').textContent = U.fmt(sumDue);
    U.$('statPaid').textContent = U.fmt(sumPaid);
    U.$('statAdv').textContent = U.fmt(sumAdv);

    var list = DB.employees.filter(function(e){
      return e.name.toLowerCase().indexOf(search) >= 0;
    });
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
      if(noDues){
        statusBadge = '<span class="badge" style="background:var(--surface-3);color:var(--ink-3)">—</span>';
      } else if(cleared){
        statusBadge = '<span class="badge paid">مسدد</span> <span class="badge check">' + checkSvg + ' مكتمل</span>';
      } else {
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
        var meals = d.meals || [];
        var deds = d.deductions || [];
        var rebates = [];
        if(d.attendance){
          for(var k in d.attendance){
            if(d.attendance[k] && d.attendance[k].rebate > 0){
              rebates.push({day:Number(k), v:d.attendance[k]});
            }
          }
        }

        var advChips = '';
        if(advs.length){
          var inner = '';
          for(var ai=0; ai<advs.length; ai++){
            var a = advs[ai];
            inner += '<span class="adv-chip">سلفة <b>' + U.fmt(a.amount) + ' ر.س</b> — ' + U.esc(a.date) +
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
            pinner += '<span class="pay-chip">دفع <b>' + U.fmt(p.amount) + ' ر.س</b> — ' + U.esc(p.date) +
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
            var kind = r.v.kind === 'checkout' ? 'خروج'
              : r.v.kind === 'absent' ? 'غياب' : 'دخول';
            rinner += '<span class="rebate-chip">خصم بصمة يوم ' + r.day + ' (' + kind + ') <b>' +
              U.fmt(r.v.rebate) + ' ر.س</b></span> ';
          }
          rebateChips = '<div class="chips-row rebate-chips"><span class="chips-label">بصمة</span>' + rinner + '</div>';
        }

        var mealChips = '';
        if(meals.length){
          var minner = '';
          for(var mi2=0; mi2<meals.length; mi2++){
            var m = meals[mi2];
            minner += '<span class="rebate-chip">وجبة' +
              (m.note ? ' (' + U.esc(m.note) + ')' : '') +
              ' <b>' + U.fmt(m.amount) + ' ر.س</b> — ' + U.esc(m.date) +
              ' <button data-del-meal="' + emp.id + '|' + d.id + '|' + m.id + '" title="حذف">×</button>' +
              '</span> ';
          }
          mealChips = '<div class="chips-row rebate-chips"><span class="chips-label">وجبات</span>' + minner + '</div>';
        }

        var dedChips = '';
        if(deds.length){
          var dinner = '';
          for(var dxi=0; dxi<deds.length; dxi++){
            var dx = deds[dxi];
            dinner += '<span class="rebate-chip">خصم' +
              (dx.reason ? ' (' + U.esc(dx.reason) + ')' : '') +
              ' <b>' + U.fmt(dx.amount) + ' ر.س</b> — ' + U.esc(dx.date) +
              ' <button data-del-ded="' + emp.id + '|' + d.id + '|' + dx.id + '" title="حذف">×</button>' +
              '</span> ';
          }
          dedChips = '<div class="chips-row rebate-chips"><span class="chips-label">خصومات</span>' + dinner + '</div>';
        }

        rowsHtml += '<div class="month-row">' +
          '<div class="mname">' + U.esc(MONTHS[d.month-1]) + ' <small>' + d.year + '</small>' +
            (fullyPaid ? '<span class="paid-tick">✓</span>' : '') + '</div>' +
          '<div class="amt">' + U.fmt(d.amount) + ' ر.س</div>' +
          '<div class="paid-c">' + U.fmt(d.paidAmount||0) + ' ر.س</div>' +
          '<div class="rem ' + (rem===0?'zero':'') + '">' + U.fmt(rem) + ' ر.س</div>' +
          '<div class="acts">' +
            (rem > 0 ? '<button class="btn sm" data-pay="' + emp.id + '|' + d.id + '">تسجيل دفع</button>' : '') +
            '<button class="btn sm ghost" data-add-meal="' + emp.id + '|' + d.id + '">خصم وجبة</button>' +
            '<button class="btn sm ghost" data-add-ded="' + emp.id + '|' + d.id + '">خصم</button>' +
          '</div></div>' +
          advChips + payChips + rebateChips + mealChips + dedChips;
      }

      var fpViolations = 0;
      for(var mi=0; mi<emp.dues.length; mi++){
        var dd = emp.dues[mi];
        if(dd.attendance){
          for(var kk in dd.attendance){
            if(dd.attendance[kk] && dd.attendance[kk].rebate > 0) fpViolations++;
          }
        }
      }

      var advBanner = tt.advCount > 0
        ? '<div class="adv-banner"><span>⚠️ ' + (tt.advCount>1?'سلف مسجّلة':'سلفة مسجّلة') + '</span>' +
          '<span class="chip">' + tt.advCount + '</span>' +
          '<span>· السلف: <span class="chip">' + U.fmt(tt.totalAdv) + ' ر.س</span></span>' +
          '<span>· المتبقي: <span class="chip">' + U.fmt(tt.remaining) + ' ر.س</span></span></div>'
        : '';

      var infoLine = emp.info
        ? '<div class="emp-meta" style="margin-top:4px;color:var(--ink-3);font-size:11px">📝 ' + U.esc(emp.info) + '</div>'
        : '';

      html += '<div class="emp-card">' +
        '<div class="emp-head">' +
          '<div class="emp-id">' +
            '<div class="emp-name">' + U.esc(emp.name) + ' ' + statusBadge + ' ' + sponsorBadge + '</div>' +
            '<div class="emp-meta">' +
              '<span>الراتب: <b>' + U.fmt(emp.salary) + ' ر.س</b></span>' +
              '<span>المستحقات: <b>' + U.fmt(tt.totalDues) + ' ر.س</b></span>' +
              '<span>المدفوع: <b>' + U.fmt(tt.totalPaid) + ' ر.س</b></span>' +
              (tt.totalRebate ? '<span>خصومات: <b style="color:var(--red)">' + U.fmt(tt.totalRebate) + ' ر.س</b></span>' : '') +
            '</div>' +
            infoLine +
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

  function openAddEmployee(){
    empEditId = null;
    U.$('empModalTitle').textContent = 'موظف جديد';
    U.$('newEmpName').value = '';
    U.$('newEmpSalary').value = '';
    U.$('newEmpSponsor').value = 'kafeel';
    U.$('newEmpInfo').value = '';
    U.openModal('addEmpModal');
    setTimeout(function(){ U.$('newEmpName').focus(); }, 50);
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
    U.$('newEmpInfo').value = emp.info || '';
    U.openModal('addEmpModal');
  }
  function saveEmployee(){
    var name = U.$('newEmpName').value.trim();
    var salary = Number(U.$('newEmpSalary').value);
    var sponsor = U.$('newEmpSponsor').value;
    var info = U.$('newEmpInfo').value.trim();
    if(!name || !(salary>0)){ U.toast('يرجى تعبئة الحقول', true); return; }
    var DB = S.getDB();
    if(empEditId){
      var emp = DB.employees.find(function(x){ return x.id === empEditId; });
      if(!emp) return;
      emp.name = name; emp.salary = salary; emp.sponsor = sponsor; emp.info = info;
      S.persist(); U.closeModal('addEmpModal'); render(); U.toast('تم تحديث الموظف');
    } else {
      DB.employees.push({
        id: U.uid(), name: name, salary: salary, sponsor: sponsor, info: info, dues: []
      });
      S.persist(); U.closeModal('addEmpModal'); render(); U.toast('تمت إضافة الموظف');
    }
    empEditId = null;
  }

  function openAddDue(empId){
    dueCtx = {empId: empId};
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    var sel = U.$('dueMonth');
    sel.innerHTML = MONTHS.map(function(m,i){
      return '<option value="' + (i+1) + '">' + U.esc(m) + '</option>';
    }).join('');
    var now = new Date();
    sel.value = now.getMonth()+1;
    U.$('dueYear').value = now.getFullYear();
    U.$('dueAmount').value = emp.salary;
    U.$('dueAdvance').value = '';
    U.openModal('addDueModal');
  }
  function saveDue(){
    var month = Number(U.$('dueMonth').value);
    var year = Number(U.$('dueYear').value);
    var amount = Number(U.$('dueAmount').value);
    var adv = Number(U.$('dueAdvance').value) || 0;
    if(!(amount>0) || !(year>2000)){ U.toast('يرجى تعبئة الحقول', true); return; }
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === dueCtx.empId; });
    if(!emp) return;
    if(emp.dues.some(function(d){ return d.month===month && d.year===year; })){
      U.toast('هذا الشهر مضاف مسبقاً', true); return;
    }
    var due = {
      id: U.uid(), month: month, year: year, amount: amount,
      paidAmount: 0, proofs: [], advances: [], attendance: {},
      meals: [], deductions: []
    };
    if(adv>0){
      due.advances.push({
        id: U.uid(), amount: adv, date: U.today(), method: 'cash',
        proofId: null, recordedBy: DB.currentUser
      });
    }
    emp.dues.push(due);
    S.persist(); U.closeModal('addDueModal'); render(); U.toast('تمت إضافة المستحق');
  }

  function deleteEmployee(id){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === id; });
    if(!emp) return;
    var typed = prompt('لحذف الموظف "' + emp.name + '"، اكتب اسمه بالكامل:');
    if(typed !== emp.name){ U.toast('الاسم غير مطابق', true); return; }
    DB.employees = DB.employees.filter(function(x){ return x.id !== id; });
    S.persist(); render(); U.toast('تم حذف الموظف');
  }

  function wire(){
    U.$('addEmpBtn').addEventListener('click', openAddEmployee);
    U.$('saveEmpBtn').addEventListener('click', saveEmployee);
    U.$('saveDueBtn').addEventListener('click', saveDue);
    U.$('searchInput').addEventListener('input', render);
    U.$('filterSelect').addEventListener('change', render);

    U.$('employeeList').addEventListener('click', function(e){
      var btn = e.target.closest('button');
      if(!btn) return;
      var ds = btn.dataset;

      if(ds.addDue)   { openAddDue(ds.addDue); return; }
      if(ds.editEmp)  { openEditEmployee(ds.editEmp); return; }
      if(ds.delEmp)   { deleteEmployee(ds.delEmp); return; }
      if(ds.addMeal)  { if(global.Meals) global.Meals.openAdd(ds.addMeal); return; }
      if(ds.delMeal)  { if(global.Meals) global.Meals.requestDelete(ds.delMeal); return; }
      if(ds.addDed)   { if(global.Deductions) global.Deductions.openAdd(ds.addDed); return; }
      if(ds.delDed)   { if(global.Deductions) global.Deductions.requestDelete(ds.delDed); return; }

      if(ds.pay)      { if(global.Payments)  global.Payments.openPay(ds.pay); return; }
      if(ds.addAdv)   { if(global.Payments)  global.Payments.openAdvance(ds.addAdv); return; }
      if(ds.viewAdv)  { if(global.Payments)  global.Payments.viewAdvProof(ds.viewAdv); return; }
      if(ds.delAdv)   { if(global.Payments)  global.Payments.requestDelete('adv', ds.delAdv); return; }
      if(ds.viewPay)  { if(global.Payments)  global.Payments.viewPayProof(ds.viewPay); return; }
      if(ds.delPay)   { if(global.Payments)  global.Payments.requestDelete('pay', ds.delPay); return; }
      if(ds.fp)       { if(global.Attendance) global.Attendance.open(ds.fp); return; }
    });
  }

  global.Employees = {
    wire: wire,
    render: render,
    openAddEmployee: openAddEmployee,
    openEditEmployee: openEditEmployee,
    openAddDue: openAddDue
  };

})(window);