/* payments.js — pay, advance, proof viewer, 10s delete confirm.
 * Depends on: Utils, Storage, Calc, Employees. */
(function(global){
  'use strict';

  var U = global.Utils;
  var S = global.Storage;

  var payCtx = null;
  var payProofData = null;

  var advCtx = null;
  var advProofData = null;

  var delCtx = null;
  var delTimer = null;

  function resetMethod(grpId, val){
    var grp = U.$(grpId);
    grp.querySelectorAll('label').forEach(function(l){
      l.classList.toggle('checked', l.querySelector('input').value === val);
    });
  }
  function getMethod(grpId){
    var checked = U.$(grpId).querySelector('input:checked');
    return checked ? checked.value : 'cash';
  }
  function wireMethodRadios(){
    document.querySelectorAll('.method-radio input').forEach(function(inp){
      inp.addEventListener('change', function(){
        var grp = inp.closest('.method-radio');
        grp.querySelectorAll('label').forEach(function(l){
          l.classList.toggle('checked', l.querySelector('input').checked);
        });
      });
    });
  }

  /* ---------- PAY ---------- */
  function openPay(dataStr){
    var parts = dataStr.split('|');
    var empId = parts[0], dueId = parts[1];
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due) return;

    payCtx = {empId: empId, dueId: dueId};
    payProofData = null;

    var paid = due.paidAmount||0;
    var adv = Calc.advSum(due);
    var reb = Calc.rebateSum(due);
    var rem = Calc.dueRem(due);

    U.$('paySummary').innerHTML =
      '<span><span class="k">الراتب:</span> <span class="v">' + U.fmt(due.amount) + '</span></span>' +
      '<span><span class="k">المدفوع:</span> <span class="v">' + U.fmt(paid) + '</span></span>' +
      (adv ? '<span><span class="k">السلف:</span> <span class="v">' + U.fmt(adv) + '</span></span>' : '') +
      (reb ? '<span><span class="k">خصومات:</span> <span class="v">' + U.fmt(reb) + '</span></span>' : '') +
      '<span><span class="k">المتبقي:</span> <span class="v rem">' + U.fmt(rem) + ' ر.س</span></span>';

    U.$('payAmount').value = rem;
    U.$('payDate').value = U.today();
    U.$('payProof').value = '';
    resetMethod('payMethodGrp', 'cash');

    var prev = U.$('proofPreview');
    prev.src = ''; prev.classList.add('hidden');
    U.$('payDrop').classList.remove('has-file');
    U.$('payDropT').textContent = 'اختر صورة';

    U.openModal('payModal');
  }

  function onPayProofChange(e){
    var f = e.target.files[0]; if(!f) return;
    var r = new FileReader();
    r.onload = function(ev){
      payProofData = ev.target.result;
      var img = U.$('proofPreview');
      img.src = payProofData; img.classList.remove('hidden');
      U.$('payDrop').classList.add('has-file');
      U.$('payDropT').textContent = f.name;
    };
    r.readAsDataURL(f);
  }

  async function confirmPay(){
    if(!payProofData){ U.toast('يجب إرفاق صورة الإثبات', true); return; }
    var amount = Number(U.$('payAmount').value);
    var date = U.$('payDate').value;
    var method = getMethod('payMethodGrp');
    if(!(amount>0) || !date){ U.toast('يرجى تعبئة الحقول', true); return; }

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === payCtx.empId; });
    var due = emp.dues.find(function(x){ return x.id === payCtx.dueId; });
    var rem = Calc.dueRem(due);

    if(amount > rem + 0.001){
      U.toast('المبلغ أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)', true);
      return;
    }

    var proofId;
    try {
      proofId = await S.uploadProof(payProofData);
    } catch(err) {
      U.toast('فشل رفع صورة الإثبات — تحقق من الاتصال', true);
      console.error(err);
      return;
    }

    due.paidAmount = (due.paidAmount||0) + amount;
    due.proofs = due.proofs || [];
    due.proofs.push({
      id: U.uid(), proofId: proofId, amount: amount, date: date,
      method: method, recordedBy: DB.currentUser
    });

    payProofData = null;
    S.persist();
    U.closeModal('payModal');
    Employees.render();
    U.toast('تم تسجيل الدفع');
  }

  /* ---------- ADVANCE ---------- */
  function openAdvance(empId){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;

    advCtx = {empId: empId};
    advProofData = null;

    if(!emp.dues.length){
      U.$('advNoMonthBox').classList.remove('hidden');
      U.$('advForm').classList.add('hidden');
      U.$('confirmAdvBtn').disabled = true;
      U.openModal('advanceModal');
      return;
    }
    U.$('advNoMonthBox').classList.add('hidden');
    U.$('advForm').classList.remove('hidden');
    U.$('confirmAdvBtn').disabled = false;

    var sel = U.$('advMonth');
    var sorted = emp.dues.slice().sort(function(a,b){
      if(b.year !== a.year) return b.year - a.year;
      return b.month - a.month;
    });
    sel.innerHTML = sorted.map(function(d){
      return '<option value="' + d.id + '">' +
        U.esc(global.I18n.monthName(d.month)) + ' ' + d.year +
        ' — المتبقي: ' + U.fmt(Calc.dueRem(d)) + '</option>';
    }).join('');
    sel.value = sorted[0].id;

    U.$('advAmount').value = '';
    U.$('advDate').value = U.today();
    U.$('advProof').value = '';
    resetMethod('advMethodGrp', 'cash');

    var prev = U.$('advPreview');
    prev.src = ''; prev.classList.add('hidden');
    U.$('advDrop').classList.remove('has-file');
    U.$('advDropT').textContent = 'اختر صورة';

    updateAdvPreview();
    U.openModal('advanceModal');
  }

  function updateAdvPreview(){
    if(!advCtx) return;
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === advCtx.empId; });
    if(!emp) return;
    var dueId = U.$('advMonth').value;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due){ U.$('confirmAdvBtn').disabled = true; return; }

    var paid = due.paidAmount||0;
    var curAdv = Calc.advSum(due);
    var reb = Calc.rebateSum(due);
    var rem = Calc.dueRem(due);
    var amount = Number(U.$('advAmount').value) || 0;
    var after = Math.max(0, rem - amount);
    var tooBig = amount > rem + 0.001;

    U.$('pvSalaryV').textContent = U.fmt(due.amount) + ' ر.س';
    U.$('pvCurrentAdvV').textContent = U.fmt(curAdv) + ' ر.س';
    U.$('pvPaidV').textContent = U.fmt(paid) + ' ر.س';
    U.$('pvRebateV').textContent = U.fmt(reb) + ' ر.س';
    U.$('pvRemV').textContent = U.fmt(rem) + ' ر.س';
    U.$('pvAfterV').textContent = U.fmt(after) + ' ر.س';

    var box = U.$('advPreviewBox');
    if(tooBig){
      box.classList.add('err');
      U.$('pvErr').classList.remove('hidden');
      U.$('pvErr').innerHTML = '⚠️ المبلغ أكبر من المتبقي — ' + U.fmt(rem) + ' ر.س';
      U.$('confirmAdvBtn').disabled = true;
    } else {
      box.classList.remove('err');
      U.$('pvErr').classList.add('hidden');
      U.$('confirmAdvBtn').disabled = false;
    }
  }

  function onAdvProofChange(e){
    var f = e.target.files[0]; if(!f) return;
    var r = new FileReader();
    r.onload = function(ev){
      advProofData = ev.target.result;
      var img = U.$('advPreview');
      img.src = advProofData; img.classList.remove('hidden');
      U.$('advDrop').classList.add('has-file');
      U.$('advDropT').textContent = f.name;
    };
    r.readAsDataURL(f);
  }

  async function confirmAdvance(){
    if(!advProofData){ U.toast('يجب إرفاق صورة الإثبات', true); return; }
    var amount = Number(U.$('advAmount').value);
    var date = U.$('advDate').value;
    var method = getMethod('advMethodGrp');
    if(!(amount>0) || !date){ U.toast('يرجى تعبئة الحقول', true); return; }

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === advCtx.empId; });
    var dueId = U.$('advMonth').value;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due){ U.toast('لا يوجد شهر', true); return; }

    var rem = Calc.dueRem(due);
    if(amount > rem + 0.001){
      U.toast('المبلغ أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)', true);
      return;
    }

    var proofId;
    try {
      proofId = await S.uploadProof(advProofData);
    } catch(err) {
      U.toast('فشل رفع صورة الإثبات', true);
      console.error(err);
      return;
    }

    due.advances = due.advances || [];
    due.advances.push({
      id: U.uid(), amount: amount, date: date, method: method,
      proofId: proofId, recordedBy: DB.currentUser
    });

    advProofData = null;
    S.persist();
    U.closeModal('advanceModal');
    Employees.render();
    U.toast('تمت إضافة السلفة');
  }

  /* ---------- DELETE CONFIRM ---------- */
  function requestDelete(kind, dataStr){
    var parts = dataStr.split('|');
    var empId = parts[0], dueId = parts[1], itemId = parts[2];

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due) return;

    var item, title, label;
    if(kind === 'adv'){
      item = due.advances.find(function(x){ return x.id === itemId; });
      title = 'تأكيد حذف السلفة';
      label = 'السلفة';
    } else {
      item = (due.proofs||[])[Number(itemId)];
      title = 'تأكيد حذف الدفعة';
      label = 'الدفعة';
    }
    if(!item) return;

    delCtx = {kind: kind, empId: empId, dueId: dueId, itemId: (kind === 'pay' ? Number(itemId) : itemId)};

    U.$('delTitle').textContent = title;
    U.$('delHeadline').textContent = 'هل أنت متأكد من حذف هذه ' + label + '؟';
    U.$('delDetail').innerHTML =
      '<div>المبلغ: <b>' + U.fmt(item.amount) + ' ر.س</b></div>' +
      '<div>التاريخ: ' + U.esc(item.date) + '</div>' +
      (item.recordedBy ? '<div>سجّلها: <b>' + U.esc(S.userDisplay(item.recordedBy)) + '</b></div>' : '');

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

  function closeDelConfirm(){
    if(delTimer){ clearInterval(delTimer); delTimer = null; }
    delCtx = null;
    U.closeModal('deleteModal');
  }

  function executeDelete(){
    if(!delCtx) return;
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === delCtx.empId; });
    var due = emp.dues.find(function(x){ return x.id === delCtx.dueId; });

    if(delCtx.kind === 'adv'){
      due.advances = due.advances.filter(function(a){ return a.id !== delCtx.itemId; });
    } else {
      var p = due.proofs[delCtx.itemId];
      if(p){
        due.paidAmount = Math.max(0, (due.paidAmount||0) - p.amount);
        due.proofs.splice(delCtx.itemId, 1);
      }
    }
    closeDelConfirm();
    S.persist();
    Employees.render();
    U.toast('تم الحذف');
  }

  /* ---------- PROOF VIEWERS ---------- */
  function viewPayProof(dataStr){
    var parts = dataStr.split('|');
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === parts[0]; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === parts[1]; });
    if(!due) return;
    var p = (due.proofs||[])[Number(parts[2])];
    if(!p) return;
    showProof(p, 'دفعة');
  }

  function viewAdvProof(dataStr){
    var parts = dataStr.split('|');
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === parts[0]; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === parts[1]; });
    if(!due) return;
    var adv = due.advances.find(function(x){ return x.id === parts[2]; });
    if(!adv) return;
    showProof(adv, 'سلفة');
  }

  function showProof(p, label){
    var img = U.$('proofViewImg');
    var src = null;
    if(p.proofId) src = S.proofUrl(p.proofId);
    else if(p.proof) src = p.proof;
    else if(p.data) src = p.data;
    if(src){ img.src = src; img.style.display = 'block'; }
    else { img.removeAttribute('src'); img.style.display = 'none'; }
    U.$('proofMeta').innerHTML =
      '<div><b>' + label + '</b> · ' + U.fmt(p.amount) + ' ر.س · ' + U.methodLabel(p.method||'cash') + '</div>' +
      '<div>التاريخ: ' + U.esc(p.date) + '</div>' +
      (p.recordedBy ? '<div>سجّلها: <b>' + U.esc(S.userDisplay(p.recordedBy)) + '</b></div>' : '');
    U.openModal('proofModal');
  }

  function wire(){
    wireMethodRadios();
    U.$('payProof').addEventListener('change', onPayProofChange);
    U.$('confirmPayBtn').addEventListener('click', confirmPay);
    U.$('advProof').addEventListener('change', onAdvProofChange);
    U.$('confirmAdvBtn').addEventListener('click', confirmAdvance);
    U.$('advMonth').addEventListener('change', updateAdvPreview);
    U.$('advAmount').addEventListener('input', updateAdvPreview);
    U.$('delCancelBtn').addEventListener('click', closeDelConfirm);
    U.$('delConfirmBtn').addEventListener('click', executeDelete);
  }

  global.Payments = {
    wire: wire,
    openPay: openPay,
    openAdvance: openAdvance,
    viewPayProof: viewPayProof,
    viewAdvProof: viewAdvProof,
    requestDelete: requestDelete,
    closeDelConfirm: closeDelConfirm
  };

})(window);

/* payments.js — pay, advance, proof viewer, 10s delete confirm. */
(function(global){
  'use strict';

  var U = global.Utils;
  var S = global.Storage;

  var payCtx = null;
  var payProofData = null;
  var advCtx = null;
  var advProofData = null;
  var delCtx = null;
  var delTimer = null;

  function resetMethod(grpId, val){
    var grp = U.$(grpId);
    grp.querySelectorAll('label').forEach(function(l){
      l.classList.toggle('checked', l.querySelector('input').value === val);
    });
  }
  function getMethod(grpId){
    var checked = U.$(grpId).querySelector('input:checked');
    return checked ? checked.value : 'cash';
  }
  function wireMethodRadios(){
    document.querySelectorAll('.method-radio input').forEach(function(inp){
      inp.addEventListener('change', function(){
        var grp = inp.closest('.method-radio');
        grp.querySelectorAll('label').forEach(function(l){
          l.classList.toggle('checked', l.querySelector('input').checked);
        });
      });
    });
  }

  /* ---------- PAY ---------- */
  function openPay(dataStr){
    var parts = dataStr.split('|');
    var empId = parts[0], dueId = parts[1];
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due) return;

    payCtx = {empId: empId, dueId: dueId};
    payProofData = null;

    var paid = due.paidAmount||0;
    var adv = Calc.advSum(due);
    var reb = Calc.rebateSum(due) + Calc.mealSum(due) + Calc.deductionSum(due);
    var rem = Calc.dueRem(due);

    U.$('paySummary').innerHTML =
      '<span><span class="k">الراتب:</span> <span class="v">' + U.fmt(due.amount) + '</span></span>' +
      '<span><span class="k">المدفوع:</span> <span class="v">' + U.fmt(paid) + '</span></span>' +
      (adv ? '<span><span class="k">السلف:</span> <span class="v">' + U.fmt(adv) + '</span></span>' : '') +
      (reb ? '<span><span class="k">خصومات:</span> <span class="v">' + U.fmt(reb) + '</span></span>' : '') +
      '<span><span class="k">المتبقي:</span> <span class="v rem">' + U.fmt(rem) + ' ر.س</span></span>';

    U.$('payAmount').value = rem;
    U.$('payDate').value = U.today();
    U.$('payProof').value = '';
    resetMethod('payMethodGrp', 'cash');

    var prev = U.$('proofPreview');
    prev.src = ''; prev.classList.add('hidden');
    U.$('payDrop').classList.remove('has-file');
    U.$('payDropT').textContent = 'اختر صورة';

    U.openModal('payModal');
  }

  function onPayProofChange(e){
    var f = e.target.files[0]; if(!f) return;
    var r = new FileReader();
    r.onload = function(ev){
      payProofData = ev.target.result;
      var img = U.$('proofPreview');
      img.src = payProofData; img.classList.remove('hidden');
      U.$('payDrop').classList.add('has-file');
      U.$('payDropT').textContent = f.name;
    };
    r.readAsDataURL(f);
  }

  async function confirmPay(){
    if(!payProofData){ U.toast('يجب إرفاق صورة الإثبات', true); return; }
    var amount = Number(U.$('payAmount').value);
    var date = U.$('payDate').value;
    var method = getMethod('payMethodGrp');
    if(!(amount>0) || !date){ U.toast('يرجى تعبئة الحقول', true); return; }

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === payCtx.empId; });
    var due = emp.dues.find(function(x){ return x.id === payCtx.dueId; });
    var rem = Calc.dueRem(due);
    if(amount > rem + 0.001){
      U.toast('المبلغ أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)', true);
      return;
    }

    // Close the modal IMMEDIATELY + show upload toast
    var capturedProof = payProofData;
    payProofData = null;
    U.closeModal('payModal');
    U.toast('⏳ جاري رفع الصورة…', false, 30000);

    var proofId;
    try {
      proofId = await S.uploadProof(capturedProof);
    } catch(err) {
      U.toast('فشل رفع الصورة — حاول مجدداً', true);
      console.error(err);
      return;
    }

    due.paidAmount = (due.paidAmount||0) + amount;
    due.proofs = due.proofs || [];
    due.proofs.push({
      id: U.uid(), proofId: proofId, amount: amount, date: date,
      method: method, recordedBy: DB.currentUser
    });

    S.persist();
    Employees.render();
    U.toast('✅ تم تسجيل الدفع');
  }

  /* ---------- ADVANCE ---------- */
  function openAdvance(empId){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;

    advCtx = {empId: empId};
    advProofData = null;

    if(!emp.dues.length){
      U.$('advNoMonthBox').classList.remove('hidden');
      U.$('advForm').classList.add('hidden');
      U.$('confirmAdvBtn').disabled = true;
      U.openModal('advanceModal');
      return;
    }
    U.$('advNoMonthBox').classList.add('hidden');
    U.$('advForm').classList.remove('hidden');
    U.$('confirmAdvBtn').disabled = false;

    var sel = U.$('advMonth');
    var sorted = emp.dues.slice().sort(function(a,b){
      if(b.year !== a.year) return b.year - a.year;
      return b.month - a.month;
    });
    sel.innerHTML = sorted.map(function(d){
      return '<option value="' + d.id + '">' +
        U.esc(global.I18n.monthName(d.month)) + ' ' + d.year +
        ' — المتبقي: ' + U.fmt(Calc.dueRem(d)) + '</option>';
    }).join('');
    sel.value = sorted[0].id;

    U.$('advAmount').value = '';
    U.$('advDate').value = U.today();
    U.$('advProof').value = '';
    resetMethod('advMethodGrp', 'cash');

    var prev = U.$('advPreview');
    prev.src = ''; prev.classList.add('hidden');
    U.$('advDrop').classList.remove('has-file');
    U.$('advDropT').textContent = 'اختر صورة';

    updateAdvPreview();
    U.openModal('advanceModal');
  }

  function updateAdvPreview(){
    if(!advCtx) return;
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === advCtx.empId; });
    if(!emp) return;
    var dueId = U.$('advMonth').value;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due){ U.$('confirmAdvBtn').disabled = true; return; }

    var paid = due.paidAmount||0;
    var curAdv = Calc.advSum(due);
    var reb = Calc.rebateSum(due) + Calc.mealSum(due) + Calc.deductionSum(due);
    var rem = Calc.dueRem(due);
    var amount = Number(U.$('advAmount').value) || 0;
    var after = Math.max(0, rem - amount);
    var tooBig = amount > rem + 0.001;

    U.$('pvSalaryV').textContent = U.fmt(due.amount) + ' ر.س';
    U.$('pvCurrentAdvV').textContent = U.fmt(curAdv) + ' ر.س';
    U.$('pvPaidV').textContent = U.fmt(paid) + ' ر.س';
    U.$('pvRebateV').textContent = U.fmt(reb) + ' ر.س';
    U.$('pvRemV').textContent = U.fmt(rem) + ' ر.س';
    U.$('pvAfterV').textContent = U.fmt(after) + ' ر.س';

    var box = U.$('advPreviewBox');
    if(tooBig){
      box.classList.add('err');
      U.$('pvErr').classList.remove('hidden');
      U.$('pvErr').innerHTML = '⚠️ المبلغ أكبر من المتبقي — ' + U.fmt(rem) + ' ر.س';
      U.$('confirmAdvBtn').disabled = true;
    } else {
      box.classList.remove('err');
      U.$('pvErr').classList.add('hidden');
      U.$('confirmAdvBtn').disabled = false;
    }
  }

  function onAdvProofChange(e){
    var f = e.target.files[0]; if(!f) return;
    var r = new FileReader();
    r.onload = function(ev){
      advProofData = ev.target.result;
      var img = U.$('advPreview');
      img.src = advProofData; img.classList.remove('hidden');
      U.$('advDrop').classList.add('has-file');
      U.$('advDropT').textContent = f.name;
    };
    r.readAsDataURL(f);
  }

  async function confirmAdvance(){
    if(!advProofData){ U.toast('يجب إرفاق صورة الإثبات', true); return; }
    var amount = Number(U.$('advAmount').value);
    var date = U.$('advDate').value;
    var method = getMethod('advMethodGrp');
    if(!(amount>0) || !date){ U.toast('يرجى تعبئة الحقول', true); return; }

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === advCtx.empId; });
    var dueId = U.$('advMonth').value;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due){ U.toast('لا يوجد شهر', true); return; }

    var rem = Calc.dueRem(due);
    if(amount > rem + 0.001){
      U.toast('المبلغ أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)', true);
      return;
    }

    var capturedProof = advProofData;
    advProofData = null;
    U.closeModal('advanceModal');
    U.toast('⏳ جاري رفع الصورة…', false, 30000);

    var proofId;
    try {
      proofId = await S.uploadProof(capturedProof);
    } catch(err) {
      U.toast('فشل رفع الصورة — حاول مجدداً', true);
      console.error(err);
      return;
    }

    due.advances = due.advances || [];
    due.advances.push({
      id: U.uid(), amount: amount, date: date, method: method,
      proofId: proofId, recordedBy: DB.currentUser
    });

    S.persist();
    Employees.render();
    U.toast('✅ تمت إضافة السلفة');
  }

  /* ---------- DELETE CONFIRM ---------- */
  function requestDelete(kind, dataStr){
    var parts = dataStr.split('|');
    var empId = parts[0], dueId = parts[1], itemId = parts[2];

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === dueId; });
    if(!due) return;

    var item, title, label;
    if(kind === 'adv'){
      item = due.advances.find(function(x){ return x.id === itemId; });
      title = 'تأكيد حذف السلفة';
      label = 'السلفة';
    } else {
      item = (due.proofs||[])[Number(itemId)];
      title = 'تأكيد حذف الدفعة';
      label = 'الدفعة';
    }
    if(!item) return;

    delCtx = {kind: kind, empId: empId, dueId: dueId, itemId: (kind === 'pay' ? Number(itemId) : itemId)};

    U.$('delTitle').textContent = title;
    U.$('delHeadline').textContent = 'هل أنت متأكد من حذف هذه ' + label + '؟';
    U.$('delDetail').innerHTML =
      '<div>المبلغ: <b>' + U.fmt(item.amount) + ' ر.س</b></div>' +
      '<div>التاريخ: ' + U.esc(item.date) + '</div>' +
      (item.recordedBy ? '<div>سجّلها: <b>' + U.esc(S.userDisplay(item.recordedBy)) + '</b></div>' : '');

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

  function closeDelConfirm(){
    if(delTimer){ clearInterval(delTimer); delTimer = null; }
    delCtx = null;
    U.closeModal('deleteModal');
  }

  function executeDelete(){
    if(!delCtx) return;
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === delCtx.empId; });
    var due = emp.dues.find(function(x){ return x.id === delCtx.dueId; });

    if(delCtx.kind === 'adv'){
      due.advances = due.advances.filter(function(a){ return a.id !== delCtx.itemId; });
    } else {
      var p = due.proofs[delCtx.itemId];
      if(p){
        due.paidAmount = Math.max(0, (due.paidAmount||0) - p.amount);
        due.proofs.splice(delCtx.itemId, 1);
      }
    }
    closeDelConfirm();
    S.persist();
    Employees.render();
    U.toast('تم الحذف');
  }

  /* ---------- PROOF VIEWERS with loading state + who uploaded ---------- */
  function viewPayProof(dataStr){
    var parts = dataStr.split('|');
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === parts[0]; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === parts[1]; });
    if(!due) return;
    var p = (due.proofs||[])[Number(parts[2])];
    if(!p) return;
    showProof(p, 'دفعة');
  }

  function viewAdvProof(dataStr){
    var parts = dataStr.split('|');
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === parts[0]; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === parts[1]; });
    if(!due) return;
    var adv = due.advances.find(function(x){ return x.id === parts[2]; });
    if(!adv) return;
    showProof(adv, 'سلفة');
  }

  function showProof(p, label){
    var img = U.$('proofViewImg');
    var loading = U.$('proofLoading');
    var url = null;
    if(p.proofId) url = S.proofUrl(p.proofId);
    else if(p.proof) url = p.proof;
    else if(p.data) url = p.data;

    U.$('proofMeta').innerHTML =
      '<div><b>' + label + '</b> · ' + U.fmt(p.amount) + ' ر.س · ' + U.methodLabel(p.method||'cash') + '</div>' +
      '<div>التاريخ: ' + U.esc(p.date) + '</div>' +
      (p.recordedBy ? '<div>سجّلها: <b style="color:var(--accent)">' + U.esc(S.userDisplay(p.recordedBy)) + '</b></div>' : '');

    U.openModal('proofModal');
    U.loadProofImage(url, img, loading);
  }

  function wire(){
    wireMethodRadios();
    U.$('payProof').addEventListener('change', onPayProofChange);
    U.$('confirmPayBtn').addEventListener('click', confirmPay);
    U.$('advProof').addEventListener('change', onAdvProofChange);
    U.$('confirmAdvBtn').addEventListener('click', confirmAdvance);
    U.$('advMonth').addEventListener('change', updateAdvPreview);
    U.$('advAmount').addEventListener('input', updateAdvPreview);
    U.$('delCancelBtn').addEventListener('click', closeDelConfirm);
    U.$('delConfirmBtn').addEventListener('click', executeDelete);
  }

  global.Payments = {
    wire: wire, openPay: openPay, openAdvance: openAdvance,
    viewPayProof: viewPayProof, viewAdvProof: viewAdvProof,
    requestDelete: requestDelete, closeDelConfirm: closeDelConfirm
  };

})(window);