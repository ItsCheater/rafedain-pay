/* meals.js — meal deductions with price + discount %. */
(function(global){
  'use strict';

  var U = global.Utils;
  var S = global.Storage;

  var ctx = null;
  var delCtx = null;
  var delTimer = null;

  function openAdd(dataStr){
    var required = ['mealModal','mealSummary','mealPrice','mealDiscount',
                    'mealFinal','mealDate','mealNote'];
    for(var i=0;i<required.length;i++){
      if(!U.$(required[i])){
        console.error('Meals: missing DOM element #' + required[i]);
        U.toast('خطأ: عنصر النموذج مفقود (' + required[i] + ')', true);
        return;
      }
    }

    var parts = dataStr.split('|');
    var empId = parts[0], dueId = parts[1];
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due) return;

    ctx = {empId: empId, dueId: dueId};

    var rem = Calc.dueRem(due);
    U.$('mealSummary').innerHTML =
      '<span><span class="k">المتبقي:</span> <span class="v rem">' + U.fmt(rem) + ' ر.س</span></span>';

    U.$('mealPrice').value = '';
    U.$('mealDiscount').value = '';
    U.$('mealFinal').value = '';
    U.$('mealDate').value = U.today();
    U.$('mealNote').value = '';

    U.openModal('mealModal');
  }

  function recalcMeal(){
    var price = Number(U.$('mealPrice').value) || 0;
    var disc = Number(U.$('mealDiscount').value) || 0;
    if(disc < 0) disc = 0;
    if(disc > 100) disc = 100;
    var final = price - (price * disc / 100);
    U.$('mealFinal').value = final ? final.toFixed(2) : '';
  }

  function confirm(){
    var price = Number(U.$('mealPrice').value) || 0;
    var disc = Number(U.$('mealDiscount').value) || 0;
    var finalAmount = Number(U.$('mealFinal').value) || 0;
    var date = U.$('mealDate').value;
    var note = U.$('mealNote').value.trim();

    if(!(price>0)){ U.toast('أدخل سعر الوجبة', true); return; }
    if(disc < 0 || disc > 100){ U.toast('نسبة الخصم يجب أن تكون بين 0 و 100', true); return; }
    if(!(finalAmount>0)){ U.toast('المبلغ بعد الخصم غير صالح', true); return; }
    if(!date){ U.toast('أدخل التاريخ', true); return; }

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === ctx.empId; });
    var due = emp.dues.find(function(x){ return x.id === ctx.dueId; });
    var rem = Calc.dueRem(due);
    if(finalAmount > rem + 0.001){
      U.toast('المبلغ بعد الخصم أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)', true);
      return;
    }

    due.meals = due.meals || [];
    due.meals.push({
      id: U.uid(), price: price, discountPct: disc,
      amount: finalAmount, date: date, note: note,
      recordedBy: DB.currentUser
    });

    S.persist();
    U.closeModal('mealModal');
    Employees.render();
    U.toast('✅ تم حفظ خصم الوجبة');
  }

  function requestDelete(dataStr){
    var parts = dataStr.split('|');
    var empId = parts[0], dueId = parts[1], mealId = parts[2];
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    var m = (due.meals||[]).find(function(x){ return x.id === mealId; });
    if(!m) return;

    delCtx = {empId: empId, dueId: dueId, mealId: mealId};

    U.$('delTitle').textContent = 'تأكيد حذف خصم الوجبة';
    U.$('delHeadline').textContent = 'هل أنت متأكد من حذف هذا الخصم؟';
    var detail = '';
    if(m.price && m.discountPct != null){
      detail += '<div>السعر: <b>' + U.fmt(m.price) + ' ر.س</b></div>';
      detail += '<div>الخصم: <b>' + m.discountPct + '%</b></div>';
    }
    detail += '<div>المبلغ المطبّق: <b>' + U.fmt(m.amount) + ' ر.س</b></div>';
    detail += '<div>التاريخ: ' + U.esc(m.date) + '</div>';
    if(m.note) detail += '<div>ملاحظة: ' + U.esc(m.note) + '</div>';
    if(m.recordedBy) detail += '<div>سجّلها: <b>' + U.esc(S.userDisplay(m.recordedBy)) + '</b></div>';
    U.$('delDetail').innerHTML = detail;

    var btn = U.$('delConfirmBtn');
    btn.disabled = true;
    var remaining = 10;
    if(delTimer) clearInterval(delTimer);
    btn.textContent = 'انتظر ' + remaining + ' ثانية…';
    delTimer = setInterval(function(){
      remaining--;
      if(remaining <= 0){
        clearInterval(delTimer); delTimer = null;
        btn.disabled = false;
        btn.textContent = 'تأكيد الحذف';
      } else {
        btn.textContent = 'انتظر ' + remaining + ' ثانية…';
      }
    }, 1000);

    U.openModal('deleteModal');
  }

  function executeDelete(){
    if(!delCtx) return;
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === delCtx.empId; });
    var due = emp.dues.find(function(x){ return x.id === delCtx.dueId; });
    due.meals = (due.meals||[]).filter(function(m){ return m.id !== delCtx.mealId; });
    delCtx = null;
    if(delTimer){ clearInterval(delTimer); delTimer = null; }
    U.closeModal('deleteModal');
    S.persist();
    Employees.render();
    U.toast('تم حذف خصم الوجبة');
  }

  function wire(){
    U.$('mealPrice').addEventListener('input', recalcMeal);
    U.$('mealDiscount').addEventListener('input', recalcMeal);
    U.$('confirmMealBtn').addEventListener('click', confirm);
    U.$('delConfirmBtn').addEventListener('click', function(){
      if(delCtx) executeDelete();
    });
  }

  global.Meals = { wire: wire, openAdd: openAdd, requestDelete: requestDelete };

})(window);