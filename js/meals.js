/* meals.js — meal deductions (وجبة بدون فاتورة) per month. */
(function(global){
  'use strict';

  var U = global.Utils;
  var S = global.Storage;

  var ctx = null;
  var proofData = null;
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
    proofData = null;

    var rem = Calc.dueRem(due);
    U.$('mealSummary').innerHTML =
      '<span><span class="k">المتبقي:</span> <span class="v rem">' + U.fmt(rem) + ' ر.س</span></span>';

    U.$('mealAmount').value = '';
    U.$('mealDate').value = U.today();
    U.$('mealNote').value = '';
    U.$('mealProof').value = '';

    var prev = U.$('mealPreview');
    prev.src = ''; prev.classList.add('hidden');
    U.$('mealDrop').classList.remove('has-file');
    U.$('mealDropT').textContent = 'اختر صورة';

    U.openModal('mealModal');
  }

  function onProofChange(e){
    var f = e.target.files[0]; if(!f) return;
    var r = new FileReader();
    r.onload = function(ev){
      proofData = ev.target.result;
      var img = U.$('mealPreview');
      img.src = proofData; img.classList.remove('hidden');
      U.$('mealDrop').classList.add('has-file');
      U.$('mealDropT').textContent = f.name;
    };
    r.readAsDataURL(f);
  }

  async function confirm(){
    if(!proofData){ U.toast('يجب إرفاق صورة الإثبات', true); return; }
    var amount = Number(U.$('mealAmount').value);
    var date = U.$('mealDate').value;
    var note = U.$('mealNote').value.trim();
    if(!(amount>0) || !date){ U.toast('يرجى تعبئة الحقول', true); return; }

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === ctx.empId; });
    var due = emp.dues.find(function(x){ return x.id === ctx.dueId; });
    var rem = Calc.dueRem(due);
    if(amount > rem + 0.001){
      U.toast('المبلغ أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)', true);
      return;
    }

    var proofId;
    try {
      proofId = await S.uploadProof(proofData);
    } catch(err) {
      U.toast('فشل رفع صورة الإثبات', true);
      console.error(err);
      return;
    }

    due.meals = due.meals || [];
    due.meals.push({
      id: U.uid(), amount: amount, date: date, note: note,
      proofId: proofId, recordedBy: DB.currentUser
    });

    proofData = null;
    S.persist();
    U.closeModal('mealModal');
    Employees.render();
    U.toast('تم حفظ خصم الوجبة');
  }

  function viewProof(dataStr){
    var parts = dataStr.split('|');
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === parts[0]; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === parts[1]; });
    if(!due) return;
    var m = (due.meals||[]).find(function(x){ return x.id === parts[2]; });
    if(!m) return;

    var img = U.$('proofViewImg');
    var src = m.proofId ? S.proofUrl(m.proofId) : null;
    if(src){ img.src = src; img.style.display = 'block'; }
    else { img.removeAttribute('src'); img.style.display = 'none'; }
    U.$('proofMeta').innerHTML =
      '<div><b>خصم وجبة</b> · ' + U.fmt(m.amount) + ' ر.س</div>' +
      '<div>التاريخ: ' + U.esc(m.date) + '</div>' +
      (m.note ? '<div>ملاحظة: ' + U.esc(m.note) + '</div>' : '') +
      (m.recordedBy ? '<div>سجّلها: <b>' + U.esc(S.userDisplay(m.recordedBy)) + '</b></div>' : '');
    U.openModal('proofModal');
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
    U.$('delDetail').innerHTML =
      '<div>المبلغ: <b>' + U.fmt(m.amount) + ' ر.س</b></div>' +
      '<div>التاريخ: ' + U.esc(m.date) + '</div>' +
      (m.note ? '<div>ملاحظة: ' + U.esc(m.note) + '</div>' : '') +
      (m.recordedBy ? '<div>سجّلها: <b>' + U.esc(S.userDisplay(m.recordedBy)) + '</b></div>' : '');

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
    U.$('mealProof').addEventListener('change', onProofChange);
    U.$('confirmMealBtn').addEventListener('click', confirm);
    U.$('delConfirmBtn').addEventListener('click', function(){
      if(delCtx) executeDelete();
    });
  }

  global.Meals = {
    wire: wire,
    openAdd: openAdd,
    viewProof: viewProof,
    requestDelete: requestDelete
  };

})(window);

/* meals.js — meal deductions (وجبة بدون فاتورة) per month. NO proof required. */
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
    U.$('mealSummary').innerHTML =
      '<span><span class="k">المتبقي:</span> <span class="v rem">' + U.fmt(rem) + ' ر.س</span></span>';

    U.$('mealAmount').value = '';
    U.$('mealDate').value = U.today();
    U.$('mealNote').value = '';

    U.openModal('mealModal');
  }

  function confirm(){
    var amount = Number(U.$('mealAmount').value);
    var date = U.$('mealDate').value;
    var note = U.$('mealNote').value.trim();
    if(!(amount>0) || !date){ U.toast('يرجى تعبئة الحقول', true); return; }

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === ctx.empId; });
    var due = emp.dues.find(function(x){ return x.id === ctx.dueId; });
    var rem = Calc.dueRem(due);
    if(amount > rem + 0.001){
      U.toast('المبلغ أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)', true);
      return;
    }

    due.meals = due.meals || [];
    due.meals.push({
      id: U.uid(), amount: amount, date: date, note: note,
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
    U.$('delDetail').innerHTML =
      '<div>المبلغ: <b>' + U.fmt(m.amount) + ' ر.س</b></div>' +
      '<div>التاريخ: ' + U.esc(m.date) + '</div>' +
      (m.note ? '<div>ملاحظة: ' + U.esc(m.note) + '</div>' : '') +
      (m.recordedBy ? '<div>سجّلها: <b>' + U.esc(S.userDisplay(m.recordedBy)) + '</b></div>' : '');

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
    U.$('confirmMealBtn').addEventListener('click', confirm);
    U.$('delConfirmBtn').addEventListener('click', function(){
      if(delCtx) executeDelete();
    });
  }

  global.Meals = { wire: wire, openAdd: openAdd, requestDelete: requestDelete };

})(window);