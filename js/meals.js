/* meals.js — meal deductions with employee discount %. */
(function(global){
  'use strict';

  var U = global.Utils;
  var S = global.Storage;

  var ctx = null;
  var proofBlob = null;
  var proofPreview = null;
  var delCtx = null;
  var delTimer = null;

  function mealPaid(m){
    if (m == null) return 0;
    if (m.paidAmount != null) return Number(m.paidAmount);
    return Number(m.amount) || 0;
  }
  global.MealPaid = mealPaid;

  function recalcPreview(){
    if (!ctx) return;
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === ctx.empId; });
    var due = emp.dues.find(function(x){ return x.id === ctx.dueId; });
    var rem = Calc.dueRem(due);

    var base = Number(U.$('mealAmount').value) || 0;
    var pct  = Number(U.$('mealDiscount').value);
    if (isNaN(pct)) pct = 30;
    if (pct < 0) pct = 0;
    if (pct > 100) pct = 100;

    var disc = Math.round(base * pct) / 100;
    var paid = Math.round((base - disc) * 100) / 100;

    U.$('mealBaseV').textContent = U.fmt(base) + ' ر.س';
    U.$('mealDiscV').textContent = '−' + U.fmt(disc) + ' ر.س (' + pct + '%)';
    U.$('mealPayV').textContent = U.fmt(paid) + ' ر.س';

    var errEl = U.$('mealErr');
    if (paid > rem + 0.001){
      U.$('mealCalcBox').classList.add('err');
      errEl.classList.remove('hidden');
      errEl.textContent = '⚠️ المبلغ أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)';
      U.$('confirmMealBtn').disabled = true;
    } else {
      U.$('mealCalcBox').classList.remove('err');
      errEl.classList.add('hidden');
      U.$('confirmMealBtn').disabled = false;
    }
  }

  function openAdd(dataStr){
    var parts = dataStr.split('|');
    var empId = parts[0], dueId = parts[1];
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due) return;

    ctx = {empId: empId, dueId: dueId};
    proofBlob = null;
    proofPreview = null;

    var rem = Calc.dueRem(due);
    U.$('mealSummary').innerHTML =
      '<span><span class="k">المتبقي:</span> <span class="v rem">' + U.fmt(rem) + ' ر.س</span></span>';

    U.$('mealAmount').value = '';
    U.$('mealDiscount').value = 30;
    U.$('mealDate').value = U.today();
    U.$('mealNote').value = '';
    U.$('mealProof').value = '';

    var prev = U.$('mealPreview');
    prev.src = ''; prev.classList.add('hidden');
    U.$('mealDrop').classList.remove('has-file');
    U.$('mealDropT').textContent = 'اختر صورة';

    recalcPreview();
    U.openModal('mealModal');
    setTimeout(function(){ var el = U.$('mealAmount'); if (el) el.focus(); }, 80);
  }

  async function onProofChange(e){
    var f = e.target.files[0]; if(!f) return;
    var out = await global.ImageUtil.compressImage(f, { maxDim: 1280, quality: 0.75 });
    proofBlob = out.blob;
    proofPreview = out.dataUrl;
    var img = U.$('mealPreview');
    img.src = proofPreview; img.classList.remove('hidden');
    U.$('mealDrop').classList.add('has-file');
    U.$('mealDropT').textContent = f.name;
  }

  async function confirm(){
    var base = Number(U.$('mealAmount').value);
    var pct  = Number(U.$('mealDiscount').value);
    if (isNaN(pct)) pct = 0;
    if (pct < 0) pct = 0; if (pct > 100) pct = 100;
    var date = U.$('mealDate').value;
    var note = U.$('mealNote').value.trim();
    if(!(base>0) || !date){ U.toast('يرجى تعبئة الحقول', true); return; }

    var disc = Math.round(base * pct) / 100;
    var paid = Math.round((base - disc) * 100) / 100;

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === ctx.empId; });
    var due = emp.dues.find(function(x){ return x.id === ctx.dueId; });
    var rem = Calc.dueRem(due);
    if(paid > rem + 0.001){
      U.toast('المبلغ أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)', true);
      return;
    }

    U.withSaveFeedback('تم حفظ خصم الوجبة', async function(){
      var proofId = null;
      if (proofBlob){
        try { proofId = await S.uploadProof(proofBlob); }
        catch(err){
          U.toast('فشل رفع صورة الإثبات', true);
          console.error(err);
          throw err;
        }
      }

      due.meals = due.meals || [];
      due.meals.push({
        id: U.uid(),
        amount: base,
        discountPct: pct,
        paidAmount: paid,
        date: date,
        note: note,
        proofId: proofId,
        recordedBy: DB.currentUser
      });

      proofBlob = null; proofPreview = null;
      await S.persist();
      U.closeModal('mealModal');
      Employees.render();
      var card = document.querySelector('.emp-card[data-emp="' + emp.id + '"]');
      if (card) U.flash(card);
    });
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
    var src = m.proofId ? S.proofUrl(m.proofId) : (m.proof || null);
    if(src){ img.src = src; img.style.display = 'block'; }
    else { img.removeAttribute('src'); img.style.display = 'none'; }

    var base = Number(m.amount) || 0;
    var pct = m.discountPct != null ? Number(m.discountPct) : 0;
    var paid = mealPaid(m);
    var disc = Math.round((base - paid) * 100) / 100;

    U.$('proofMeta').innerHTML =
      '<div><b>خصم وجبة</b></div>' +
      '<div>المبلغ: <b>' + U.fmt(base) + ' ر.س</b></div>' +
      (pct > 0 ? '<div>خصم الموظف: <b>' + pct + '% (−' + U.fmt(disc) + ' ر.س)</b></div>' : '') +
      '<div style="color:var(--red)">يُخصم من الراتب: <b>' + U.fmt(paid) + ' ر.س</b></div>' +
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
    var paid = mealPaid(m);
    var pct = m.discountPct != null ? Number(m.discountPct) : 0;

    U.$('delTitle').textContent = 'تأكيد حذف خصم الوجبة';
    U.$('delHeadline').textContent = 'هل أنت متأكد من حذف هذا الخصم؟';
    U.$('delDetail').innerHTML =
      '<div>المبلغ: <b>' + U.fmt(m.amount) + ' ر.س</b></div>' +
      (pct > 0 ? '<div>الخصم: <b>' + pct + '%</b></div>' : '') +
      '<div>يُخصم من الراتب: <b>' + U.fmt(paid) + ' ر.س</b></div>' +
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
      } else btn.textContent = 'انتظر ' + remaining + ' ثانية…';
    }, 1000);

    U.openModal('deleteModal');
  }

  function executeDelete(){
    if(!delCtx) return;
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === delCtx.empId; });
    var due = emp.dues.find(function(x){ return x.id === delCtx.dueId; });
    due.meals = (due.meals||[]).filter(function(m){ return m.id !== delCtx.mealId; });

    U.withSaveFeedback('تم حذف خصم الوجبة', function(){
      return S.persist().then(function(){
        delCtx = null;
        if(delTimer){ clearInterval(delTimer); delTimer = null; }
        U.closeModal('deleteModal');
        Employees.render();
      });
    });
  }

  function wire(){
    U.$('mealProof').addEventListener('change', onProofChange);
    U.$('confirmMealBtn').addEventListener('click', confirm);
    U.$('delConfirmBtn').addEventListener('click', function(){
      if(delCtx) executeDelete();
    });
    U.$('mealAmount').addEventListener('input', recalcPreview);
    U.$('mealDiscount').addEventListener('input', recalcPreview);
    U.$('mealAmount').addEventListener('keydown', function(e){ if (e.key === 'Enter') confirm(); });
  }

  global.Meals = {
    wire: wire,
    openAdd: openAdd,
    viewProof: viewProof,
    requestDelete: requestDelete
  };

})(window);