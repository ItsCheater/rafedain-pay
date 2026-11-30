/* attendance.js — fingerprint/attendance calendar per employee. */
(function(global){
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;

  var fpCtx = null;
  var fpProofData = null;

  function open(empId){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;
    if(!emp.dues.length){
      U.toast('أضف شهراً أولاً لتسجيل البصمة', true);
      return;
    }
    var sorted = emp.dues.slice().sort(function(a,b){
      if(b.year !== a.year) return b.year - a.year;
      return b.month - a.month;
    });
    var due = sorted[0];

    fpCtx = {
      empId: empId, dueId: due.id, month: due.month, year: due.year,
      editing: false, selectedDay: null
    };

    U.$('fpTitle').textContent = 'تقرير البصمة — ' + emp.name + ' — ' +
      I.monthName(due.month) + ' ' + due.year;
    U.$('fpDayPanel').classList.add('hidden');
    renderCalendar();
    U.openModal('fpModal');
  }

  function renderCalendar(){
    if(!fpCtx) return;
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === fpCtx.empId; });
    if(!emp) return;
    var due = emp.dues.find(function(x){ return x.id === fpCtx.dueId; });
    if(!due) return;

    var daysInMonth = new Date(due.year, due.month, 0).getDate();
    var att = due.attendance || {};
    var violations = 0, totalRebate = 0;
    for(var k in att){
      if(att[k] && att[k].rebate > 0){ violations++; totalRebate += att[k].rebate; }
    }

    U.$('fpSummary').innerHTML =
      '<span><span class="k">الشهر:</span> <span class="v">' +
        I.monthName(due.month) + ' ' + due.year + '</span></span>' +
      '<span><span class="k">المخالفات:</span> <span class="v ' +
        (violations ? 'rem' : '') + '">' + violations + '</span></span>' +
      '<span><span class="k">مجموع الخصم:</span> <span class="v rem">' +
        U.fmt(totalRebate) + ' ر.س</span></span>';

    var html = '<div class="cal-grid">';
    for(var dw=0; dw<I.dows.length; dw++){
      html += '<div class="cal-dow">' + U.esc(I.dows[dw]) + '</div>';
    }
    var firstDow = new Date(due.year, due.month-1, 1).getDay();
    for(var b=0; b<firstDow; b++){ html += '<div class="cal-cell blank"></div>'; }

    for(var day=1; day<=daysInMonth; day++){
      var v = att[day];
      var cls = 'ok', tag = '✓';
      if(v && v.rebate > 0){ cls = 'late'; tag = U.fmt(v.rebate); }
      var clickable = fpCtx.editing ? ' clickable' : '';
      html += '<div class="cal-cell ' + cls + clickable + '" data-fp-day="' + day + '">' +
        '<span class="daynum">' + day + '</span>' +
        (cls === 'late' ? '<span class="tag">خصم ' + tag + '</span>'
                        : '<span class="tag">' + tag + '</span>') +
        '</div>';
    }
    html += '</div>';
    html += '<div style="margin-top:14px;display:flex;gap:6px;flex-wrap:wrap">' +
      (fpCtx.editing
        ? '<button class="btn sm primary" id="fpDoneEdit">تم التعديل</button>'
        : '<button class="btn sm primary" id="fpStartEdit">تعديل الأيام</button>') +
      '</div>';
    U.$('fpCalWrap').innerHTML = html;

    var startBtn = U.$('fpStartEdit');
    if(startBtn) startBtn.addEventListener('click', function(){ fpCtx.editing = true; renderCalendar(); });
    var doneBtn = U.$('fpDoneEdit');
    if(doneBtn) doneBtn.addEventListener('click', function(){ fpCtx.editing = false; renderCalendar(); });

    U.$('fpCalWrap').querySelectorAll('[data-fp-day]').forEach(function(cell){
      cell.addEventListener('click', function(){
        if(!fpCtx.editing) return;
        openDayPanel(Number(cell.dataset.fpDay));
      });
    });
  }

  function openDayPanel(day){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === fpCtx.empId; });
    var due = emp.dues.find(function(x){ return x.id === fpCtx.dueId; });
    var att = due.attendance || {};
    var v = att[day];

    fpCtx.selectedDay = day;
    // proofId -> URL, legacy base64 -> keep as-is
    if(v && v.proofId) fpProofData = S.proofUrl(v.proofId);
    else if(v && v.proof) fpProofData = v.proof;
    else fpProofData = null;

    var info = v
      ? '<div class="row"><span class="k">النوع:</span><b>' +
          (v.kind === 'checkin' ? 'تأخير دخول'
            : v.kind === 'checkout' ? 'تأخير خروج' : 'غياب') + '</b></div>' +
        '<div class="row"><span class="k">الخصم:</span><b>' + U.fmt(v.rebate) + ' ر.س</b></div>' +
        '<div class="row"><span class="k">سجّلها:</span><b>' +
          U.esc(S.userDisplay(v.recordedBy || DB.currentUser)) + '</b></div>'
      : '<div class="row"><span class="k">اليوم:</span><b>' + day + ' — حاضر</b></div>';

    U.$('fpDayDetail').innerHTML =
      '<div style="font-weight:700;margin-bottom:4px">اليوم ' + day + '</div>' + info;

    U.$('fpRebateAmt').value = v ? v.rebate : '';
    U.$('fpKind').value = v ? v.kind : 'checkin';
    U.$('fpProof').value = '';

    var prev = U.$('fpProofPreview');
    if(fpProofData){
      prev.src = fpProofData; prev.classList.remove('hidden');
      U.$('fpProofT').textContent = 'إثبات موجود';
    } else {
      prev.src = ''; prev.classList.add('hidden');
      U.$('fpProofT').textContent = 'اختر صورة';
    }
    U.$('fpProofDrop').classList.toggle('has-file', !!fpProofData);
    U.$('fpRemoveViolation').classList.toggle('hidden', !v);
    U.$('fpDayPanel').classList.remove('hidden');
  }

  function onFpProofChange(e){
    var f = e.target.files[0]; if(!f) return;
    var r = new FileReader();
    r.onload = function(ev){
      fpProofData = ev.target.result;
      var img = U.$('fpProofPreview');
      img.src = fpProofData; img.classList.remove('hidden');
      U.$('fpProofDrop').classList.add('has-file');
      U.$('fpProofT').textContent = f.name;
    };
    r.readAsDataURL(f);
  }

async function saveViolation(){
  if(!fpCtx || !fpCtx.selectedDay) return;
  var amt = Number(U.$('fpRebateAmt').value);
  if(!(amt>0)){ U.toast('أدخل مبلغ الخصم', true); return; }
  if(!fpProofData){ U.toast('صورة الإثبات مطلوبة', true); return; }

  var kind = U.$('fpKind').value;
  var day = fpCtx.selectedDay;
  var empId = fpCtx.empId;
  var dueId = fpCtx.dueId;

  var proofId;
  if(fpProofData.indexOf('http') === 0){
    var parts = fpProofData.split('/api/proof/');
    proofId = parts[1] || null;
    if(!proofId){ U.toast('خطأ في الإثبات', true); return; }
  } else {
    proofId = fpProofData; // will upload after closing
  }

  var dataUrl = (proofId && proofId.indexOf('data:') === 0) ? proofId : null;
  if(dataUrl){
    U.$('fpDayPanel').classList.add('hidden');
    U.toast('جاري رفع الصورة…');
    try {
      proofId = await S.uploadProof(dataUrl);
    } catch(err) {
      U.toast('فشل رفع الصورة', true);
      console.error(err);
      return;
    }
  }

  var DB = S.getDB();
  var emp = DB.employees.find(function(x){ return x.id === empId; });
  var due = emp.dues.find(function(x){ return x.id === dueId; });
  due.attendance = due.attendance || {};
  due.attendance[day] = {
    kind: kind, rebate: amt, proofId: proofId,
    recordedBy: DB.currentUser, recordedAt: U.today()
  };
  S.persist();
  renderCalendar();
  Employees.render();
  U.toast('تم حفظ المخالفة ✓');
}

  function removeViolation(){
    if(!fpCtx || !fpCtx.selectedDay) return;
    if(!confirm('حذف هذه المخالفة؟')) return;
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === fpCtx.empId; });
    var due = emp.dues.find(function(x){ return x.id === fpCtx.dueId; });
    if(due.attendance){ delete due.attendance[fpCtx.selectedDay]; }
    S.persist();
    U.$('fpDayPanel').classList.add('hidden');
    renderCalendar();
    Employees.render();
    U.toast('تم حذف المخالفة');
  }

  function wire(){
    U.$('fpProof').addEventListener('change', onFpProofChange);
    U.$('fpSaveViolation').addEventListener('click', saveViolation);
    U.$('fpRemoveViolation').addEventListener('click', removeViolation);
    U.$('fpCloseDay').addEventListener('click', function(){
      U.$('fpDayPanel').classList.add('hidden');
    });
  }

  global.Attendance = { wire: wire, open: open };

})(window);