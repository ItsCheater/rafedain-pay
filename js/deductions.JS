/* deductions.js — general خصم (reason + amount, no proof). */
(function(global){
  'use strict';

  var U = global.Utils;
  var S = global.Storage;

  var ctx = null;
  var delCtx = null;
  var delTimer = null;

  function openAdd(dataStr){
    var parts = dataStr.split('|');
    var empId = parts[0], dueId = parts[1];
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due) return;

    ctx = {empId: empId, dueId: dueId};

    var rem = Calc.dueRem(due);
    U.$('dedSummary').innerHTML =
      '<span><span class="k">المتبقي:</span> <span class="v rem">' + U.fmt(rem) + ' ر.س</span></span>';

    U.$('dedReason').value = '';
    U.$('dedAmount').value = '';
    U.$('dedDate').value = U.today();

    U.openModal('deductionModal');
  }

  function confirm(){
    var reason = U.$('dedReason').value.trim();
    var amount = Number(U.$('dedAmount').value);
    var date = U.$('dedDate').value;
    if(!reason){ U.toast('يجب إدخال السبب', true); return; }
    if(!(amount>0) || !date){ U.toast('يرجى تعبئة الحقول', true); return; }

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === ctx.empId; });
    var due = emp.dues.find(function(x){ return x.id === ctx.dueId; });
    var rem = Calc.dueRem(due);
    if(amount > rem + 0.001){
      U.toast('المبلغ أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)', true);
      return;
    }

    due.deductions = due.deductions || [];
    due.deductions.push({
      id: U.uid(), reason: reason, amount: amount, date: date,
      recordedBy: DB.currentUser
    });

    S.persist();
    U.closeModal('deductionModal');
    Employees.render();
    U.toast('✅ تم حفظ الخصم');
  }

  function requestDelete(dataStr){
    var parts = dataStr.split('|');
    var empId = parts[0], dueId = parts[1], dedId = parts[2];
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    var dx = (due.deductions||[]).find(function(x){ return x.id === dedId; });
    if(!dx) return;

    delCtx = {empId: empId, dueId: dueId, dedId: dedId};

    U.$('delTitle').textContent = 'تأكيد حذف الخصم';
    U.$('delHeadline').textContent = 'هل أنت متأكد من حذف هذا الخصم؟';
    U.$('delDetail').innerHTML =
      '<div>السبب: <b>' + U.esc(dx.reason) + '</b></div>' +
      '<div>المبلغ: <b>' + U.fmt(dx.amount) + ' ر.س</b></div>' +
      '<div>التاريخ: ' + U.esc(dx.date) + '</div>' +
      (dx.recordedBy ? '<div>سجّلها: <b>' + U.esc(S.userDisplay(dx.recordedBy)) + '</b></div>' : '');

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
    due.deductions = (due.deductions||[]).filter(function(x){ return x.id !== delCtx.dedId; });
    delCtx = null;
    if(delTimer){ clearInterval(delTimer); delTimer = null; }
    U.closeModal('deleteModal');
    S.persist();
    Employees.render();
    U.toast('تم حذف الخصم');
  }

  function wire(){
    U.$('confirmDedBtn').addEventListener('click', confirm);
    U.$('delConfirmBtn').addEventListener('click', function(){
      if(delCtx) executeDelete();
    });
  }

  global.Deductions = { wire: wire, openAdd: openAdd, requestDelete: requestDelete };

})(window);