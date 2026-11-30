/* attendance.js — fingerprint/attendance calendar per employee. */
(function(global){
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;

  var fpCtx = null;
  var fpProofBlob = null;
  var fpProofPreview = null;

  function open(empId){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp) return;

    // silently auto-create the current-month due if none exists
    if(!emp.dues.length){
      var now = new Date();
      var month = now.getMonth() + 1;
      var year = now.getFullYear();
      var amount = Calc.proratedAmount(emp.salary, emp.startDate, month, year);
      emp.dues.push({
        id: U.uid(), month: month, year: year, amount: amount,
        paidAmount: 0, proofs: [], advances: [], attendance: {}, meals: []
      });
      S.persist();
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
    fpProofBlob = null;
    fpProofPreview = v && v.proofId ? S.proofUrl(v.proofId) : null;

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
    if(fpProofPreview){
      prev.src = fpProofPreview; prev.classList.remove('hidden');
      U.$('fpProofT').textContent = 'إثبات موجود';
    } else {
      prev.src = ''; prev.classList.add('hidden');
      U.$('fpProofT').textContent = 'اختر صورة';
    }
    U.$('fpProofDrop').classList.toggle('has-file', !!fpProofPreview);
    U.$('fpRemoveViolation').classList.toggle('hidden', !v);
    U.$('fpDayPanel').classList.remove('hidden');
    setTimeout(function(){ var el = U.$('fpRebateAmt'); if (el) el.focus(); }, 60);
  }

  async function onFpProofChange(e){
    var f = e.target.files[0]; if(!f) return;
    var out = await global.ImageUtil.compressImage(f, { maxDim: 1280, quality: 0.75 });
    fpProofBlob = out.blob;
    fpProofPreview = out.dataUrl;
    var img = U.$('fpProofPreview');
    img.src = fpProofPreview; img.classList.remove('hidden');
    U.$('fpProofDrop').classList.add('has-file');
    U.$('fpProofT').textContent = f.name;
  }

  async function saveViolation(){
    if(!fpCtx || !fpCtx.selectedDay) return;
    var amt = Number(U.$('fpRebateAmt').value);
    if(!(amt>0)){ U.toast('أدخل مبلغ الخصم', true); return; }

    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === fpCtx.empId; });
    var due = emp.dues.find(function(x){ return x.id === fpCtx.dueId; });
    due.attendance = due.attendance || {};

    var btn = U.$('fpSaveViolation');
    U.withBusy(btn, 'جارٍ الحفظ…', async function(){
      var proofId = null;
      if (fpProofBlob){
        try { proofId = await S.uploadProof(fpProofBlob); }
        catch(err) {
          U.toast('فشل رفع صورة الإثبات', true);
          console.error(err);
          return;
        }
      }

      due.attendance[fpCtx.selectedDay] = {
        kind: U.$('fpKind').value,
        rebate: amt,
        proofId: proofId,
        recordedBy: DB.currentUser,
        recordedAt: U.today()
      };

      fpProofBlob = null; fpProofPreview = null;
      await S.persist();
      U.$('fpDayPanel').classList.add('hidden');
      renderCalendar();
      Employees.render();
      U.successPopup('تم حفظ المخالفة');
    });
  }

  function removeViolation(){
    if(!fpCtx || !fpCtx.selectedDay) return;
    if(!confirm('حذف هذه المخالفة؟')) return;
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === fpCtx.empId; });
    var due = emp.dues.find(function(x){ return x.id === fpCtx.dueId; });
    if(due.attendance){ delete due.attendance[fpCtx.selectedDay]; }
    var btn = U.$('fpRemoveViolation');
    U.withBusy(btn, 'جارٍ الحذف…', function(){
      return S.persist().then(function(){
        U.$('fpDayPanel').classList.add('hidden');
        renderCalendar();
        Employees.render();
        U.successPopup('تم حذف المخالفة');
      });
    });
  }

  function wire(){
    U.$('fpProof').addEventListener('change', onFpProofChange);
    U.$('fpSaveViolation').addEventListener('click', saveViolation);
    U.$('fpRemoveViolation').addEventListener('click', removeViolation);
    U.$('fpCloseDay').addEventListener('click', function(){
      U.$('fpDayPanel').classList.add('hidden');
    });
    U.$('fpRebateAmt').addEventListener('keydown', function(e){
      if (e.key === 'Enter') saveViolation();
    });
  }

  global.Attendance = { wire: wire, open: open };

})(window);