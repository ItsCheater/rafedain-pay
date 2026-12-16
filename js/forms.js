/* forms.js — all create/edit modals for the new design. */
(function (global) {
  'use strict';

  var U = global.Utils;
  var S = global.Storage;
  var D = global.Domain;
  var UI = global.UI;
  var I = global.I18n;
  var OD = global.OrgData;

  function field(id, label, inner, opts) {
    opts = opts || {};
    return '<div class="field"' + (opts.span ? ' style="grid-column:1/-1"' : '') + '>' +
      '<label for="' + id + '">' + U.esc(label) + (opts.required ? ' <span style="color:var(--due)">*</span>' : '') + '</label>' +
      inner + '</div>';
  }
  function input(id, attrs) {
    attrs = attrs || {};
    var a = '';
    Object.keys(attrs).forEach(function (k) { a += ' ' + k + '="' + U.esc(String(attrs[k])) + '"'; });
    return '<input class="input" id="' + id + '"' + a + ' />';
  }
  function select(id, options, selected) {
    return '<select class="input" id="' + id + '">' +
      options.map(function (o) {
        return '<option value="' + U.esc(o.value) + '"' + (String(o.value) === String(selected) ? ' selected' : '') + '>' + U.esc(o.label) + '</option>';
      }).join('') + '</select>';
  }
  function fileDrop(id, hint) {
    return '<label class="file-drop" id="' + id + '_drop" for="' + id + '">' +
      '<div class="fd-ic">' + UI.icon('image', 18) + '</div>' +
      '<div class="ft">اختر صورة</div>' +
      '<div class="fs">' + U.esc(hint || 'اختياري — يمكن إضافتها لاحقاً') + '</div>' +
      '<input id="' + id + '" type="file" accept="image/*" />' +
      '<img class="preview-img hidden" id="' + id + '_preview" alt="" />' +
    '</label>';
  }
  function wireFileDrop(id) {
    var inputEl = U.$(id);
    var dropEl = U.$(id + '_drop');
    var prevEl = U.$(id + '_preview');
    var state = {
      blob: null, dataUrl: null,
      clear: function () {
        state.blob = null; state.dataUrl = null;
        if (inputEl) inputEl.value = '';
        if (prevEl) { prevEl.src = ''; prevEl.classList.add('hidden'); }
        if (dropEl) dropEl.classList.remove('has-file');
      }
    };
    if (!inputEl) return state;
    inputEl.addEventListener('change', async function () {
      var f = inputEl.files && inputEl.files[0];
      if (!f) return;
      try {
        var out = await global.ImageUtil.compressImage(f, { maxDim: 1280, quality: 0.78 });
        state.blob = out.blob; state.dataUrl = out.dataUrl;
        if (prevEl) { prevEl.src = out.dataUrl; prevEl.classList.remove('hidden'); }
        if (dropEl) dropEl.classList.add('has-file');
      } catch (e) { U.toast('تعذّر قراءة الصورة', 'err'); }
    });
    return state;
  }
  function runSave(overlay, label, fn) {
    var btn = overlay.querySelector('[data-save]');
    var cancel = overlay.querySelector('[data-cancel]');
    if (btn) btn.disabled = true;
    if (cancel) cancel.disabled = true;
    U.withSaveFeedback(label || 'تم الحفظ', async function () {
      await fn();
      UI.closeModal();
    }).catch(function () {
      if (btn) btn.disabled = false;
      if (cancel) cancel.disabled = false;
    });
  }
  function footer(saveLabel) {
    return '<button class="btn" type="button" data-cancel>إلغاء</button>' +
           '<button class="btn primary" type="button" data-save>' + U.esc(saveLabel || 'حفظ') + '</button>';
  }
  function openModalWithFooter(opts) {
    var overlay = UI.modal({
      title: opts.title, sub: opts.sub, size: opts.size || 'wide',
      body: opts.body, foot: footer(opts.saveLabel)
    });
    overlay.querySelector('[data-cancel]').addEventListener('click', function () { UI.closeModal(); });
    if (opts.onMount) opts.onMount(overlay);
    return overlay;
  }

  /* ============================================================
   * 1. EMPLOYEE
   * ============================================================ */
  function openEmployee(empId) {
    if (!global.App.canMutate()) return;
    var emp = empId ? S.getDB().employees.find(function (e) { return e.id === empId; }) : null;
    var editing = !!emp;

    var base = emp ? (emp.salaryBase != null ? emp.salaryBase : emp.salary) : '';
    var allow = emp && emp.salaryAllowances != null ? emp.salaryAllowances : '';
    var sponsor = emp ? (emp.sponsor || 'kafeel') : 'kafeel';
    var sp = emp && emp.sponsorData ? emp.sponsorData : {};
    var bank = emp && emp.bankAccount ? emp.bankAccount : {};

    var orgOpts = [{ value: '', label: '— بدون دور —' }].concat(
      OD.listRoleKeys().map(function (k) {
        var r = OD.roleInfo(k);
        return { value: k, label: r.ar + ' · ' + r.en };
      })
    );

    var body =
      '<div class="form-section"><div class="form-section-title">' + UI.icon('user', 14) + ' البيانات الأساسية</div>' +
        '<div class="form-grid">' +
          field('fe_name', 'الاسم الكامل', input('fe_name', { type: 'text', placeholder: 'مثال: محمد علي', value: emp ? emp.name : '', autofocus: 'autofocus' }), { span: true, required: true }) +
          field('fe_job', 'المسمى الوظيفي', input('fe_job', { type: 'text', placeholder: 'مثال: شيف', value: emp && emp.jobTitle ? emp.jobTitle : '' })) +
          field('fe_org', 'الدور في الهيكل التنظيمي', select('fe_org', orgOpts, emp && emp.orgRole ? emp.orgRole : '')) +
        '</div>' +
      '</div>' +

      '<div class="form-section"><div class="form-section-title">' + UI.icon('coins', 14) + ' الراتب والبدلات</div>' +
        '<div class="form-grid">' +
          field('fe_salary_base', 'الراتب الأساسي (ر.س)', input('fe_salary_base', { type: 'number', min: 0, placeholder: '3000', value: base }), { required: true }) +
          field('fe_salary_allow', 'البدلات (ر.س)', input('fe_salary_allow', { type: 'number', min: 0, placeholder: '0', value: allow })) +
        '</div>' +
        '<div class="calc-box" style="margin-top:10px">' +
          '<div class="calc-row"><span class="ck">الإجمالي</span><span class="cv" id="fe_total">—</span></div>' +
          '<div class="calc-row"><span class="ck">التأمين</span><span class="cv" id="fe_insured">—</span></div>' +
        '</div>' +
      '</div>' +

      '<div class="form-section"><div class="form-section-title">' + UI.icon('shield', 14) + ' الكفالة</div>' +
        '<div class="form-grid">' +
          field('fe_sponsor', 'نوع الكفالة', select('fe_sponsor', [
            { value: 'kafeel', label: 'مكفول على المطعم' },
            { value: 'non', label: 'غير مكفول' }
          ], sponsor)) +
        '</div>' +
        '<div id="fe_sponsor_data" class="form-grid" style="margin-top:6px">' +
          field('fe_sp_name', 'اسم الكفيل', input('fe_sp_name', { type: 'text', value: sp.name || '' })) +
          field('fe_sp_id', 'رقم هوية الكفيل', input('fe_sp_id', { type: 'text', value: sp.idNumber || '' })) +
          field('fe_sp_phone', 'جوال الكفيل', input('fe_sp_phone', { type: 'tel', value: sp.phone || '' })) +
          field('fe_sp_rel', 'صلة القرابة', input('fe_sp_rel', { type: 'text', placeholder: 'مثال: أخ', value: sp.relation || '' })) +
          field('fe_sp_note', 'ملاحظة', input('fe_sp_note', { type: 'text', value: sp.note || '' }), { span: true }) +
        '</div>' +
      '</div>' +

      '<div class="form-section"><div class="form-section-title">' + UI.icon('phone', 14) + ' التواصل</div>' +
        '<div class="form-grid">' +
          field('fe_phone', 'رقم الجوال', input('fe_phone', { type: 'tel', placeholder: '05xxxxxxxx', value: emp && emp.phone ? emp.phone : '' })) +
          field('fe_email', 'البريد الإلكتروني', input('fe_email', { type: 'email', placeholder: 'name@example.com', value: emp && emp.email ? emp.email : '' })) +
          field('fe_national_id', 'رقم الهوية / الإقامة', input('fe_national_id', { type: 'text', value: emp && emp.nationalId ? emp.nationalId : '' })) +
          field('fe_id_expiry', 'انتهاء الهوية', input('fe_id_expiry', { type: 'date', value: emp && emp.idExpiry ? emp.idExpiry : '' })) +
          field('fe_hire_date', 'تاريخ المباشرة', input('fe_hire_date', { type: 'date', value: emp && emp.hireDate ? emp.hireDate : '' })) +
        '</div>' +
      '</div>' +

      '<div class="form-section"><div class="form-section-title">' + UI.icon('bank', 14) + ' الحساب البنكي</div>' +
        '<div class="form-grid">' +
          field('fe_bank_name', 'اسم البنك', input('fe_bank_name', { type: 'text', value: bank.bankName || '' })) +
          field('fe_bank_benef', 'اسم المستفيد', input('fe_bank_benef', { type: 'text', value: bank.beneficiary || '' })) +
          field('fe_bank_iban', 'رقم الآيبان (IBAN)', input('fe_bank_iban', { type: 'text', placeholder: 'SA00 0000 0000 0000', value: bank.iban || '' }), { span: true }) +
          field('fe_bank_acc', 'رقم الحساب', input('fe_bank_acc', { type: 'text', value: bank.accountNumber || '' }), { span: true }) +
          field('fe_bank_note', 'ملاحظات الحساب', input('fe_bank_note', { type: 'text', value: bank.note || '' }), { span: true }) +
        '</div>' +
      '</div>' +

      '<div class="form-section"><div class="form-section-title">' + UI.icon('camera', 14) + ' صورة الموظف</div>' +
        fileDrop('fe_photo', 'اختياري — تظهر في بطاقته وملفه') +
      '</div>' +
      '';

    openModalWithFooter({
      title: editing ? 'تعديل بيانات الموظف' : 'موظف جديد',
      sub: editing ? 'سيتم تحديث بياناته مباشرة' : 'أضف موظفاً — سيظهر في الفريق فوراً',
      body: body, saveLabel: editing ? 'حفظ التعديلات' : 'إضافة الموظف',
      onMount: function (ov) {
        var photo = wireFileDrop('fe_photo');
        var sponsorDataEl = U.$('fe_sponsor_data');

        function toggleSponsor() {
          var v = U.$('fe_sponsor').value;
          sponsorDataEl.style.display = v === 'non' ? '' : 'none';
        }
        U.$('fe_sponsor').addEventListener('change', toggleSponsor);
        toggleSponsor();

        function recalc() {
          var b = Number(U.$('fe_salary_base').value) || 0;
          var a = Number(U.$('fe_salary_allow').value) || 0;
          var total = b + a;
          U.$('fe_total').textContent = U.fmt(total) + ' ر.س';
          var insured = a === 0;
          U.$('fe_insured').textContent = insured ? 'مؤمن بالكامل ✓' : 'غير مؤمن (يوجد بدلات)';
          U.$('fe_insured').style.color = insured ? 'var(--paid)' : 'var(--adv)';
        }
        U.$('fe_salary_base').addEventListener('input', recalc);
        U.$('fe_salary_allow').addEventListener('input', recalc);
        recalc();

        ov.querySelector('[data-save]').addEventListener('click', function () {
          var name = U.$('fe_name').value.trim();
          var base = Number(U.$('fe_salary_base').value);
          var allow = Number(U.$('fe_salary_allow').value) || 0;
          var sponsor = U.$('fe_sponsor').value;
          var job = U.$('fe_job').value.trim();
          var orgRole = U.$('fe_org').value || null;
          var phone = U.$('fe_phone').value.trim();
          var email = U.$('fe_email').value.trim();
          var nationalId = U.$('fe_national_id').value.trim();
          var idExpiry = U.$('fe_id_expiry').value;
          var hireDate = U.$('fe_hire_date').value;
          var bankData = {
            bankName: U.$('fe_bank_name').value.trim(),
            beneficiary: U.$('fe_bank_benef').value.trim(),
            iban: U.$('fe_bank_iban').value.trim(),
            accountNumber: U.$('fe_bank_acc').value.trim(),
            note: U.$('fe_bank_note').value.trim()
          };
          var sponsorData = sponsor === 'non' ? {
            name: U.$('fe_sp_name').value.trim(),
            idNumber: U.$('fe_sp_id').value.trim(),
            phone: U.$('fe_sp_phone').value.trim(),
            relation: U.$('fe_sp_rel').value.trim(),
            note: U.$('fe_sp_note').value.trim()
          } : null;

          if (!name || !(base > 0)) { U.toast('يرجى تعبئة الاسم والراتب الأساسي', 'err'); return; }
          if (!global.App.canMutate()) return;

          runSave(ov, editing ? 'تم تحديث الموظف' : 'تمت إضافة الموظف', async function () {
            var db = S.getDB();
            var target = editing ? db.employees.find(function (e) { return e.id === empId; }) : null;
            var photoId = target && target.photoId ? target.photoId : null;
            if (photo.blob) {
              try { photoId = await S.uploadProof(photo.blob); }
              catch (e) { throw new Error('فشل رفع الصورة'); }
            }
            var total = base + allow;
            var payload = {
              name: name,
              salary: total,
              salaryBase: base,
              salaryAllowances: allow,
              insured: allow === 0,
              sponsor: sponsor,
              sponsorData: sponsorData,
              jobTitle: job || null,
              orgRole: orgRole,
              phone: phone || null,
              email: email || null,
              nationalId: nationalId || null,
              idExpiry: idExpiry || null,
              hireDate: hireDate || null,
              bankAccount: bankData,
              photoId: photoId || null
            };
            if (editing) {
              Object.keys(payload).forEach(function (k) { target[k] = payload[k]; });
              if (photo.dataUrl && !photoId) target.photoUrl = photo.dataUrl;
            } else {
              payload.id = U.uid();
              payload.dues = [];
              payload.documents = [];
              payload.notes = [];
              payload.stopHistory = [];
              payload.active = true;
              payload.photoUrl = photo.dataUrl || null;
              db.employees.push(payload);
            }
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 2. DUE
   * ============================================================ */
  function openDue(empId, dueId) {
    if (!global.App.canMutate()) return;
    var db = S.getDB();
    var emp = empId ? db.employees.find(function (e) { return e.id === empId; }) : db.employees[0];
    if (!emp) { U.toast('لا يوجد موظفون', 'err'); return; }
    var due = dueId && emp.dues.find(function (d) { return d.id === dueId; });
    var editing = !!due;
    var now = new Date();
    var body =
      '<div class="form-grid">' +
        field('fd_emp', 'الموظف', select('fd_emp', db.employees.map(function (e) { return { value: e.id, label: e.name + ' — ' + U.fmt(e.salary) + ' ر.س' }; }), emp.id), { required: true }) +
        field('fd_month', 'الشهر', select('fd_month', I.months.map(function (m, i) { return { value: i + 1, label: m }; }), due ? due.month : (now.getMonth() + 1)), { required: true }) +
        field('fd_year', 'السنة', input('fd_year', { type: 'number', min: 2000, value: due ? due.year : now.getFullYear() }), { required: true }) +
        field('fd_start', 'بدأ من يوم (1 = راتب كامل)', input('fd_start', { type: 'number', min: 1, max: 31, value: due && due.startDay ? due.startDay : 1 })) +
      '</div>' +
      '<div class="calc-box">' +
        '<div class="calc-row"><span class="ck">الراتب الأصلي</span><span class="cv" id="fd_v_salary">—</span></div>' +
        '<div class="calc-row"><span class="ck">الأيام المحتسبة</span><span class="cv" id="fd_v_days">—</span></div>' +
        '<div class="calc-div"></div>' +
        '<div class="calc-row"><span class="ck">المبلغ المحتسب</span><span class="cv" id="fd_v_amount">—</span></div>' +
      '</div>' +
      field('fd_amount', 'المبلغ النهائي (ر.س)', input('fd_amount', { type: 'number', min: 0, value: due ? due.amount : emp.salary }), { required: true }) +
      (!editing ? field('fd_adv', 'سلفة مخصومة عند الإنشاء (اختياري)', input('fd_adv', { type: 'number', min: 0, placeholder: '0' })) : '');
    openModalWithFooter({
      title: editing ? 'تعديل الشهر' : 'إضافة مستحق شهري',
      sub: 'يُحتسب الراتب حسب يوم البداية إذا كان الموظف بدأ في منتصف الشهر',
      body: body, saveLabel: editing ? 'حفظ التعديلات' : 'إضافة الشهر',
      onMount: function (ov) {
        function recalc() {
          var sel = U.$('fd_emp');
          var e = db.employees.find(function (x) { return x.id === sel.value; });
          if (!e) return;
          var m = Number(U.$('fd_month').value) || 1;
          var y = Number(U.$('fd_year').value) || now.getFullYear();
          var sd = Number(U.$('fd_start').value) || 1;
          var dim = new Date(y, m, 0).getDate();
          if (sd > dim) sd = dim;
          var worked = dim - sd + 1;
          var amt = sd <= 1 ? e.salary : Math.round((e.salary * worked / dim) * 100) / 100;
          U.$('fd_v_salary').textContent = U.fmt(e.salary) + ' ر.س';
          U.$('fd_v_days').textContent = worked + ' / ' + dim;
          U.$('fd_v_amount').textContent = U.fmt(amt) + ' ر.س';
          U.$('fd_amount').value = amt;
        }
        ['fd_emp', 'fd_month', 'fd_year', 'fd_start'].forEach(function (id) {
          var el = U.$(id);
          if (el) { el.addEventListener('input', recalc); el.addEventListener('change', recalc); }
        });
        recalc();
        ov.querySelector('[data-save]').addEventListener('click', function () {
          var selEmp = U.$('fd_emp').value;
          var m = Number(U.$('fd_month').value);
          var y = Number(U.$('fd_year').value);
          var sd = Number(U.$('fd_start').value) || 1;
          var amt = Number(U.$('fd_amount').value);
          var adv = Number(U.$('fd_adv') ? U.$('fd_adv').value : 0) || 0;
          if (!(amt > 0) || !m || !y) { U.toast('يرجى تعبئة الحقول', 'err'); return; }
          if (!global.App.canMutate()) return;
          runSave(ov, editing ? 'تم تعديل الشهر' : 'تمت إضافة الشهر', async function () {
            var e = S.getDB().employees.find(function (x) { return x.id === selEmp; });
            if (!e) throw new Error('موظف غير موجود');
            if (editing) {
              var d = e.dues.find(function (x) { return x.id === dueId; });
              d.month = m; d.year = y; d.amount = amt; d.startDay = sd > 1 ? sd : null;
            } else {
              if (e.dues.some(function (x) { return x.month === m && x.year === y; })) throw new Error('هذا الشهر مضاف مسبقاً لهذا الموظف');
              var nd = { id: U.uid(), month: m, year: y, amount: amt, startDay: sd > 1 ? sd : null, paidAmount: 0, proofs: [], advances: [], attendance: {}, meals: [], penalties: [], bonuses: [] };
              if (adv > 0) nd.advances.push({ id: U.uid(), amount: adv, date: U.today(), method: 'cash', proofId: null, recordedBy: S.currentUsername() });
              e.dues.push(nd);
            }
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 3. ADVANCE
   * ============================================================ */
  function openAdvance(empId, dueId) {
    if (!global.App.canMutate()) return;
    var db = S.getDB();
    var emp = empId ? db.employees.find(function (e) { return e.id === empId; }) : db.employees[0];
    if (!emp) { U.toast('لا يوجد موظفون', 'err'); return; }
    if (!emp.dues.length) {
      UI.modal({ title: 'لا يوجد مستحق', size: 'narrow',
        body: '<div class="warn-box">' + UI.icon('alert', 15) + '<div>لا يوجد أي شهر مسجّل لهذا الموظف. أضف شهراً أولاً.</div></div>',
        foot: '<button class="btn primary" data-close-modal>حسناً</button>' });
      return;
    }
    var dues = D.duesSorted(emp);
    var selectedDueId = dueId || dues[0].id;
    var body =
      '<div class="form-grid">' +
        field('fa_emp', 'الموظف', select('fa_emp', db.employees.map(function (e) { return { value: e.id, label: e.name }; }), emp.id)) +
        field('fa_due', 'الشهر', select('fa_due', dues.map(function (d) { return { value: d.id, label: I.monthName(d.month) + ' ' + d.year + ' — متبقٍ ' + U.fmt(D.dueRem(d)) + ' ر.س' }; }), selectedDueId)) +
      '</div>' +
      '<div class="calc-box">' +
        '<div class="calc-row"><span class="ck">الراتب</span><span class="cv" id="fa_v_amount">—</span></div>' +
        '<div class="calc-row"><span class="ck">السلف الحالية</span><span class="cv" id="fa_v_adv">—</span></div>' +
        '<div class="calc-row"><span class="ck">المدفوع</span><span class="cv" id="fa_v_paid">—</span></div>' +
        '<div class="calc-row"><span class="ck">خصومات</span><span class="cv neg" id="fa_v_ded">—</span></div>' +
        '<div class="calc-div"></div>' +
        '<div class="calc-row"><span class="ck">المتبقي</span><span class="cv" id="fa_v_rem">—</span></div>' +
      '</div>' +
      '<div class="form-grid">' +
        field('fa_amount', 'مبلغ السلفة', input('fa_amount', { type: 'number', min: 1, placeholder: '0', autofocus: 'autofocus' }), { required: true }) +
        field('fa_date', 'التاريخ', input('fa_date', { type: 'date', value: U.today() })) +
      '</div>' +
      '<div class="form-grid">' +
        field('fa_method', 'طريقة الدفع', select('fa_method', [
          { value: 'cash', label: '💵 نقدي' }, { value: 'bank', label: '🏦 تحويل بنكي' }
        ], 'cash')) +
      '</div>' +
      field('fa_proof', 'صورة الإثبات', fileDrop('fa_proof', 'اختياري — يمكن إضافتها لاحقاً'));
    openModalWithFooter({
      title: 'إضافة سلفة', sub: 'تُخصم من متبقي الشهر المحدد', body: body, saveLabel: 'حفظ السلفة',
      onMount: function (ov) {
        var proof = wireFileDrop('fa_proof');
        var advState = { empId: emp.id, dueId: selectedDueId };
        function rebuildDues() {
          var e = db.employees.find(function (x) { return x.id === U.$('fa_emp').value; });
          if (!e || !e.dues.length) return;
          var s = U.$('fa_due');
          s.innerHTML = D.duesSorted(e).map(function (d) { return '<option value="' + d.id + '">' + I.monthName(d.month) + ' ' + d.year + ' — متبقٍ ' + U.fmt(D.dueRem(d)) + ' ر.س</option>'; }).join('');
          advState.empId = e.id; advState.dueId = s.value; recalc();
        }
        function recalc() {
          var e = db.employees.find(function (x) { return x.id === advState.empId; });
          if (!e) return;
          var d = e.dues.find(function (x) { return x.id === advState.dueId; });
          if (!d) return;
          U.$('fa_v_amount').textContent = U.fmt(d.amount) + ' ر.س';
          U.$('fa_v_adv').textContent = U.fmt(D.advSum(d)) + ' ر.س';
          U.$('fa_v_paid').textContent = U.fmt(Number(d.paidAmount) || 0) + ' ر.س';
          U.$('fa_v_ded').textContent = '−' + U.fmt(D.rebateSum(d) + D.mealSum(d) + D.penaltySum(d)) + ' ر.س';
          U.$('fa_v_rem').textContent = U.fmt(D.dueRem(d)) + ' ر.س';
        }
        U.$('fa_emp').addEventListener('change', rebuildDues);
        U.$('fa_due').addEventListener('change', function () { advState.dueId = U.$('fa_due').value; recalc(); });
        recalc();
        ov.querySelector('[data-save]').addEventListener('click', function () {
          var amt = Number(U.$('fa_amount').value);
          var date = U.$('fa_date').value;
          var method = U.$('fa_method').value;
          if (!(amt > 0) || !date) { U.toast('يرجى إدخال المبلغ والتاريخ', 'err'); return; }
          if (!global.App.canMutate()) return;
          var e = S.getDB().employees.find(function (x) { return x.id === advState.empId; });
          var d = e.dues.find(function (x) { return x.id === advState.dueId; });
          if (!d) { U.toast('الشهر غير موجود', 'err'); return; }
          var rem = D.dueRem(d);
          if (amt > rem + 0.001) { U.toast('المبلغ أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)', 'err'); return; }
          runSave(ov, 'تمت إضافة السلفة', async function () {
            var proofId = null;
            if (proof.blob) proofId = await S.uploadProof(proof.blob);
            d.advances = d.advances || [];
            d.advances.push({ id: U.uid(), amount: amt, date: date, method: method, proofId: proofId, recordedBy: S.currentUsername() });
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 4. PAY
   * ============================================================ */
  function openPay(empId, dueId) {
    if (!global.App.canMutate()) return;
    var db = S.getDB();
    var emp = empId ? db.employees.find(function (e) { return e.id === empId; }) : db.employees[0];
    if (!emp) { U.toast('لا يوجد موظفون', 'err'); return; }
    if (!emp.dues.length) {
      UI.modal({ title: 'لا يوجد مستحق', size: 'narrow',
        body: '<div class="warn-box">' + UI.icon('alert', 15) + '<div>لا يوجد أي شهر مسجّل. أضف شهراً أولاً.</div></div>',
        foot: '<button class="btn primary" data-close-modal>حسناً</button>' });
      return;
    }
    var dues = D.duesSorted(emp);
    var selectedDueId = dueId || dues[0].id;
    var body =
      '<div class="form-grid">' +
        field('fp_emp', 'الموظف', select('fp_emp', db.employees.map(function (e) { return { value: e.id, label: e.name }; }), emp.id)) +
        field('fp_due', 'الشهر', select('fp_due', dues.map(function (d) { return { value: d.id, label: I.monthName(d.month) + ' ' + d.year + ' — متبقٍ ' + U.fmt(D.dueRem(d)) + ' ر.س' }; }), selectedDueId)) +
      '</div>' +
      '<div class="calc-box">' +
        '<div class="calc-row"><span class="ck">الراتب</span><span class="cv" id="fp_v_amount">—</span></div>' +
        '<div class="calc-row"><span class="ck">السلف</span><span class="cv" id="fp_v_adv">—</span></div>' +
        '<div class="calc-row"><span class="ck">المدفوع</span><span class="cv" id="fp_v_paid">—</span></div>' +
        '<div class="calc-row"><span class="ck">خصومات</span><span class="cv neg" id="fp_v_ded">—</span></div>' +
        '<div class="calc-div"></div>' +
        '<div class="calc-row"><span class="ck">المتبقي</span><span class="cv" id="fp_v_rem">—</span></div>' +
      '</div>' +
      '<div class="form-grid">' +
        field('fp_amt', 'المبلغ المدفوع', input('fp_amt', { type: 'number', min: 1, autofocus: 'autofocus' }), { required: true }) +
        field('fp_date', 'تاريخ الدفع', input('fp_date', { type: 'date', value: U.today() })) +
      '</div>' +
      '<div class="form-grid">' +
        field('fp_method', 'طريقة الدفع', select('fp_method', [
          { value: 'cash', label: '💵 نقدي' }, { value: 'bank', label: '🏦 تحويل بنكي' }
        ], 'cash')) +
      '</div>' +
      field('fp_proof', 'صورة الإثبات', fileDrop('fp_proof', 'اختياري — يمكن إضافتها لاحقاً'));
    openModalWithFooter({
      title: 'تسجيل دفعة', sub: 'تُخصم من متبقي الشهر المحدد', body: body, saveLabel: 'تأكيد الدفع',
      onMount: function (ov) {
        var proof = wireFileDrop('fp_proof');
        var pay = { empId: emp.id, dueId: selectedDueId };
        function rebuildDues() {
          var e = db.employees.find(function (x) { return x.id === U.$('fp_emp').value; });
          if (!e) return;
          var s = U.$('fp_due');
          s.innerHTML = D.duesSorted(e).map(function (d) { return '<option value="' + d.id + '">' + I.monthName(d.month) + ' ' + d.year + ' — متبقٍ ' + U.fmt(D.dueRem(d)) + ' ر.س</option>'; }).join('');
          pay.empId = e.id; pay.dueId = s.value; recalc();
        }
        function recalc() {
          var e = db.employees.find(function (x) { return x.id === pay.empId; });
          var d = e && e.dues.find(function (x) { return x.id === pay.dueId; });
          if (!d) return;
          var rem = D.dueRem(d);
          U.$('fp_v_amount').textContent = U.fmt(d.amount) + ' ر.س';
          U.$('fp_v_adv').textContent = U.fmt(D.advSum(d)) + ' ر.س';
          U.$('fp_v_paid').textContent = U.fmt(Number(d.paidAmount) || 0) + ' ر.س';
          U.$('fp_v_ded').textContent = '−' + U.fmt(D.rebateSum(d) + D.mealSum(d) + D.penaltySum(d)) + ' ر.س';
          U.$('fp_v_rem').textContent = U.fmt(rem) + ' ر.س';
          U.$('fp_amt').value = rem;
        }
        U.$('fp_emp').addEventListener('change', rebuildDues);
        U.$('fp_due').addEventListener('change', function () { pay.dueId = U.$('fp_due').value; recalc(); });
        recalc();
        ov.querySelector('[data-save]').addEventListener('click', function () {
          var amt = Number(U.$('fp_amt').value);
          var date = U.$('fp_date').value;
          var method = U.$('fp_method').value;
          if (!(amt > 0) || !date) { U.toast('يرجى تعبئة المبلغ والتاريخ', 'err'); return; }
          if (!global.App.canMutate()) return;
          var e = S.getDB().employees.find(function (x) { return x.id === pay.empId; });
          var d = e.dues.find(function (x) { return x.id === pay.dueId; });
          var rem = D.dueRem(d);
          if (amt > rem + 0.001) { U.toast('المبلغ أكبر من المتبقي', 'err'); return; }
          runSave(ov, 'تم تسجيل الدفعة', async function () {
            var proofId = null;
            if (proof.blob) proofId = await S.uploadProof(proof.blob);
            d.paidAmount = (Number(d.paidAmount) || 0) + amt;
            d.proofs = d.proofs || [];
            d.proofs.push({ id: U.uid(), proofId: proofId, amount: amt, date: date, method: method, recordedBy: S.currentUsername() });
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 5. MEAL
   * ============================================================ */
  function openMeal(empId, dueId) {
    if (!global.App.canMutate()) return;
    var db = S.getDB();
    var emp = empId ? db.employees.find(function (e) { return e.id === empId; }) : db.employees[0];
    if (!emp) { U.toast('لا يوجد موظفون', 'err'); return; }
    if (!emp.dues.length) {
      UI.modal({ title: 'لا يوجد مستحق', size: 'narrow',
        body: '<div class="warn-box">' + UI.icon('alert', 15) + '<div>لا يوجد أي شهر مسجل. أضف شهراً أولاً.</div></div>',
        foot: '<button class="btn primary" data-close-modal>حسناً</button>' });
      return;
    }
    var dues = D.duesSorted(emp);
    var selectedDueId = dueId || dues[0].id;
    var body =
      '<div class="form-grid">' +
        field('fm_emp', 'الموظف', select('fm_emp', db.employees.map(function (e) { return { value: e.id, label: e.name }; }), emp.id)) +
        field('fm_due', 'الشهر', select('fm_due', dues.map(function (d) { return { value: d.id, label: I.monthName(d.month) + ' ' + d.year + ' — متبقٍ ' + U.fmt(D.dueRem(d)) + ' ر.س' }; }), selectedDueId)) +
      '</div>' +
      '<div class="form-grid">' +
        field('fm_amount', 'المبلغ الإجمالي', input('fm_amount', { type: 'number', min: 1, placeholder: '0', autofocus: 'autofocus' }), { required: true }) +
        field('fm_pct', 'خصم الموظف (%)', input('fm_pct', { type: 'number', min: 0, max: 100, value: 30 })) +
      '</div>' +
      '<div class="calc-box">' +
        '<div class="calc-row"><span class="ck">المبلغ الإجمالي</span><span class="cv" id="fm_v_base">—</span></div>' +
        '<div class="calc-row"><span class="ck">خصم الموظف</span><span class="cv neg" id="fm_v_disc">—</span></div>' +
        '<div class="calc-div"></div>' +
        '<div class="calc-row"><span class="ck">يُخصم من الراتب</span><span class="cv" id="fm_v_pay">—</span></div>' +
        '<div class="err-msg hidden" id="fm_v_err" style="color:var(--due);font-size:10px;font-weight:600;margin-top:6px"></div>' +
      '</div>' +
      '<div class="form-grid">' +
        field('fm_date', 'التاريخ', input('fm_date', { type: 'date', value: U.today() })) +
        field('fm_note', 'ملاحظة (اختياري)', input('fm_note', { type: 'text', placeholder: 'مثال: غداء' })) +
      '</div>' +
      field('fm_proof', 'صورة الإثبات', fileDrop('fm_proof', 'اختياري — يمكن إضافتها لاحقاً'));
    openModalWithFooter({
      title: 'خصم وجبة', sub: 'يُحتسب بعد خصم الموظف', body: body, saveLabel: 'حفظ الخصم',
      onMount: function (ov) {
        var proof = wireFileDrop('fm_proof');
        var state = { empId: emp.id, dueId: selectedDueId, paid: 0 };
        function recalc() {
          var e = db.employees.find(function (x) { return x.id === state.empId; });
          var d = e && e.dues.find(function (x) { return x.id === state.dueId; });
          if (!d) return;
          var base = Number(U.$('fm_amount').value) || 0;
          var pct = Number(U.$('fm_pct').value);
          if (isNaN(pct)) pct = 0;
          if (pct < 0) pct = 0; if (pct > 100) pct = 100;
          var disc = Math.round(base * pct) / 100;
          var paid = Math.round((base - disc) * 100) / 100;
          state.paid = paid;
          U.$('fm_v_base').textContent = U.fmt(base) + ' ر.س';
          U.$('fm_v_disc').textContent = '−' + U.fmt(disc) + ' ر.س (' + pct + '%)';
          U.$('fm_v_pay').textContent = U.fmt(paid) + ' ر.س';
          var rem = D.dueRem(d);
          var err = U.$('fm_v_err');
          if (paid > rem + 0.001) {
            err.classList.remove('hidden');
            err.textContent = '⚠️ أكبر من المتبقي (' + U.fmt(rem) + ' ر.س)';
            ov.querySelector('[data-save]').disabled = true;
          } else {
            err.classList.add('hidden');
            ov.querySelector('[data-save]').disabled = false;
          }
        }
        function rebuildDues() {
          var e = db.employees.find(function (x) { return x.id === U.$('fm_emp').value; });
          if (!e) return;
          U.$('fm_due').innerHTML = D.duesSorted(e).map(function (d) { return '<option value="' + d.id + '">' + I.monthName(d.month) + ' ' + d.year + ' — متبقٍ ' + U.fmt(D.dueRem(d)) + ' ر.س</option>'; }).join('');
          state.empId = e.id; state.dueId = U.$('fm_due').value; recalc();
        }
        U.$('fm_emp').addEventListener('change', rebuildDues);
        U.$('fm_due').addEventListener('change', function () { state.dueId = U.$('fm_due').value; recalc(); });
        U.$('fm_amount').addEventListener('input', recalc);
        U.$('fm_pct').addEventListener('input', recalc);
        recalc();
        ov.querySelector('[data-save]').addEventListener('click', function () {
          var base = Number(U.$('fm_amount').value);
          var pct = Number(U.$('fm_pct').value);
          var date = U.$('fm_date').value;
          var note = U.$('fm_note').value.trim();
          if (!(base > 0) || !date) { U.toast('يرجى تعبئة المبلغ والتاريخ', 'err'); return; }
          if (!global.App.canMutate()) return;
          var e = S.getDB().employees.find(function (x) { return x.id === state.empId; });
          var d = e.dues.find(function (x) { return x.id === state.dueId; });
          if (state.paid > D.dueRem(d) + 0.001) { U.toast('المبلغ أكبر من المتبقي', 'err'); return; }
          runSave(ov, 'تم حفظ خصم الوجبة', async function () {
            var proofId = null;
            if (proof.blob) proofId = await S.uploadProof(proof.blob);
            d.meals = d.meals || [];
            d.meals.push({ id: U.uid(), amount: base, discountPct: pct, paidAmount: state.paid, date: date, note: note, proofId: proofId, recordedBy: S.currentUsername() });
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 6. VIOLATION
   * ============================================================ */
  function openViolation(empId, dueId) {
    if (!global.App.canMutate()) return;
    var db = S.getDB();
    var emp = empId ? db.employees.find(function (e) { return e.id === empId; }) : db.employees[0];
    if (!emp) { U.toast('لا يوجد موظفون', 'err'); return; }
    if (!emp.dues.length) {
      UI.modal({ title: 'لا يوجد مستحق', size: 'narrow',
        body: '<div class="warn-box">' + UI.icon('alert', 15) + '<div>أضف شهراً أولاً.</div></div>',
        foot: '<button class="btn primary" data-close-modal>حسناً</button>' });
      return;
    }
    var dues = D.duesSorted(emp);
    var selectedDueId = dueId || dues[0].id;
    var body =
      '<div class="form-grid">' +
        field('fv_emp', 'الموظف', select('fv_emp', db.employees.map(function (e) { return { value: e.id, label: e.name }; }), emp.id)) +
        field('fv_due', 'الشهر', select('fv_due', dues.map(function (d) { return { value: d.id, label: I.monthName(d.month) + ' ' + d.year }; }), selectedDueId)) +
      '</div>' +
      '<div class="form-grid">' +
        field('fv_day', 'اليوم', input('fv_day', { type: 'number', min: 1, max: 31, placeholder: '1', autofocus: 'autofocus' }), { required: true }) +
        field('fv_kind', 'نوع المخالفة', select('fv_kind', [
          { value: 'checkin', label: 'تأخير دخول' }, { value: 'checkout', label: 'تأخير خروج' }, { value: 'absent', label: 'غياب' }
        ], 'checkin')) +
      '</div>' +
      '<div class="form-grid">' +
        field('fv_amount', 'مبلغ الخصم', input('fv_amount', { type: 'number', min: 1, placeholder: '0' }), { required: true }) +
        field('fv_date', 'التاريخ المُسجَّل', input('fv_date', { type: 'date', value: U.today() })) +
      '</div>' +
      field('fv_proof', 'صورة الإثبات', fileDrop('fv_proof', 'اختياري'));
    openModalWithFooter({
      title: 'مخالفة بصمة', sub: 'تُخصم من الشهر المحدد', body: body, saveLabel: 'حفظ المخالفة',
      onMount: function (ov) {
        var proof = wireFileDrop('fv_proof');
        var state = { empId: emp.id, dueId: selectedDueId };
        function rebuildDues() {
          var e = db.employees.find(function (x) { return x.id === U.$('fv_emp').value; });
          if (!e) return;
          U.$('fv_due').innerHTML = D.duesSorted(e).map(function (d) { return '<option value="' + d.id + '">' + I.monthName(d.month) + ' ' + d.year + '</option>'; }).join('');
          state.empId = e.id; state.dueId = U.$('fv_due').value;
        }
        U.$('fv_emp').addEventListener('change', rebuildDues);
        U.$('fv_due').addEventListener('change', function () { state.dueId = U.$('fv_due').value; });
        ov.querySelector('[data-save]').addEventListener('click', function () {
          var day = Number(U.$('fv_day').value);
          var amt = Number(U.$('fv_amount').value);
          var kind = U.$('fv_kind').value;
          var date = U.$('fv_date').value;
          if (!day || !amt) { U.toast('يرجى إدخال اليوم والمبلغ', 'err'); return; }
          if (!global.App.canMutate()) return;
          var e = S.getDB().employees.find(function (x) { return x.id === state.empId; });
          var d = e.dues.find(function (x) { return x.id === state.dueId; });
          var dim = new Date(d.year, d.month, 0).getDate();
          if (day > dim) { U.toast('اليوم خارج نطاق الشهر', 'err'); return; }
          if (amt > D.dueRem(d) + 0.001) { U.toast('المبلغ أكبر من المتبقي', 'err'); return; }
          runSave(ov, 'تم حفظ المخالفة', async function () {
            var proofId = null;
            if (proof.blob) proofId = await S.uploadProof(proof.blob);
            d.attendance = d.attendance || {};
            d.attendance[day] = { kind: kind, rebate: amt, proofId: proofId, recordedBy: S.currentUsername(), recordedAt: date };
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 7. DOCUMENT
   * ============================================================ */
  function openDocument(empId, docId) {
    if (!global.App.canMutate()) return;
    var db = S.getDB();
    var emp = empId ? db.employees.find(function (e) { return e.id === empId; }) : db.employees[0];
    if (!emp) { U.toast('لا يوجد موظفون', 'err'); return; }
    var doc = docId && (emp.documents || []).find(function (d) { return d.id === docId; });
    var editing = !!doc;
    var body =
      '<div class="form-grid">' +
        field('fdoc_emp', 'الموظف', select('fdoc_emp', db.employees.map(function (e) { return { value: e.id, label: e.name }; }), emp.id)) +
        field('fdoc_type', 'نوع المستند', select('fdoc_type', I.docTypeList().map(function (t) { return { value: t.value, label: t.label }; }), doc ? doc.type : 'id')) +
        field('fdoc_title', 'العنوان', input('fdoc_title', { type: 'text', placeholder: 'مثال: هوية وطنية', value: doc ? doc.title : '', autofocus: 'autofocus' }), { span: true, required: true }) +
        field('fdoc_number', 'الرقم', input('fdoc_number', { type: 'text', value: doc && doc.number ? doc.number : '' })) +
        field('fdoc_issue', 'تاريخ الإصدار', input('fdoc_issue', { type: 'date', value: doc && doc.issueDate ? doc.issueDate : '' })) +
        field('fdoc_expiry', 'تاريخ الانتهاء', input('fdoc_expiry', { type: 'date', value: doc && doc.expiryDate ? doc.expiryDate : '' })) +
        field('fdoc_note', 'ملاحظة', input('fdoc_note', { type: 'text', value: doc && doc.note ? doc.note : '' }), { span: true }) +
      '</div>' +
      field('fdoc_proof', 'صورة المستند', fileDrop('fdoc_proof', editing && doc.proofId ? 'إثبات موجود — يمكن استبداله' : 'اختياري'));
    openModalWithFooter({
      title: editing ? 'تعديل المستند' : 'إضافة مستند',
      sub: 'هويات، عقود، شهادات — تُحفظ مع ملف الموظف', body: body,
      saveLabel: editing ? 'حفظ التعديلات' : 'إضافة المستند',
      onMount: function (ov) {
        var proof = wireFileDrop('fdoc_proof');
        ov.querySelector('[data-save]').addEventListener('click', function () {
          var selEmp = U.$('fdoc_emp').value;
          var type = U.$('fdoc_type').value;
          var title = U.$('fdoc_title').value.trim();
          var number = U.$('fdoc_number').value.trim();
          var issue = U.$('fdoc_issue').value;
          var expiry = U.$('fdoc_expiry').value;
          var note = U.$('fdoc_note').value.trim();
          if (!title) { U.toast('يرجى إدخال العنوان', 'err'); return; }
          if (!global.App.canMutate()) return;
          runSave(ov, editing ? 'تم تحديث المستند' : 'تمت إضافة المستند', async function () {
            var e = S.getDB().employees.find(function (x) { return x.id === selEmp; });
            e.documents = e.documents || [];
            var proofId = editing && doc.proofId ? doc.proofId : null;
            if (proof.blob) proofId = await S.uploadProof(proof.blob);
            if (editing) {
              var target = e.documents.find(function (d) { return d.id === docId; });
              target.type = type; target.title = title;
              target.number = number || null; target.issueDate = issue || null;
              target.expiryDate = expiry || null; target.note = note || null;
              if (proofId) target.proofId = proofId;
            } else {
              e.documents.push({
                id: U.uid(), type: type, title: title,
                number: number || null, issueDate: issue || null, expiryDate: expiry || null,
                note: note || null, proofId: proofId,
                addedBy: S.currentUsername(), addedAt: U.today()
              });
            }
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 8. PHOTO
   * ============================================================ */
  function openPhoto(empId) {
    if (!global.App.canMutate()) return;
    var emp = S.getDB().employees.find(function (e) { return e.id === empId; });
    if (!emp) return;
    var body =
      '<div style="text-align:center;margin-bottom:16px">' + UI.avatar(emp, { size: 'xl' }) + '</div>' +
      fileDrop('fp2_photo', 'اختر صورة جديدة');
    openModalWithFooter({
      title: 'صورة الموظف', sub: 'ستظهر في بطاقته وملفه', size: 'narrow', body: body, saveLabel: 'حفظ الصورة',
      onMount: function (ov) {
        var photo = wireFileDrop('fp2_photo');
        ov.querySelector('[data-save]').addEventListener('click', function () {
          if (!photo.blob) { U.toast('اختر صورة أولاً', 'err'); return; }
          if (!global.App.canMutate()) return;
          runSave(ov, 'تم حفظ الصورة', async function () {
            var proofId = await S.uploadProof(photo.blob);
            var e = S.getDB().employees.find(function (x) { return x.id === empId; });
            e.photoId = proofId;
            delete e.photoUrl;
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 9. PENALTY
   * ============================================================ */
  function openPenalty(empId, dueId) {
    if (!global.App.canMutate()) return;
    var db = S.getDB();
    var emp = empId ? db.employees.find(function (e) { return e.id === empId; }) : db.employees[0];
    if (!emp) { U.toast('لا يوجد موظفون', 'err'); return; }
    if (!emp.dues.length) {
      UI.modal({ title: 'لا يوجد مستحق', size: 'narrow',
        body: '<div class="warn-box">' + UI.icon('alert', 15) + '<div>لا يوجد أي شهر مسجل. أضف شهراً أولاً.</div></div>',
        foot: '<button class="btn primary" data-close-modal>حسناً</button>' });
      return;
    }
    var dues = D.duesSorted(emp);
    var selectedDueId = dueId || dues[0].id;
    var body =
      '<div class="form-grid">' +
        field('fpn_emp', 'الموظف', select('fpn_emp', db.employees.map(function (e) { return { value: e.id, label: e.name }; }), emp.id)) +
        field('fpn_due', 'الشهر', select('fpn_due', dues.map(function (d) { return { value: d.id, label: I.monthName(d.month) + ' ' + d.year + ' — متبقٍ ' + U.fmt(D.dueRem(d)) + ' ر.س' }; }), selectedDueId)) +
      '</div>' +
      '<div class="calc-box">' +
        '<div class="calc-row"><span class="ck">الراتب</span><span class="cv" id="fpn_v_amount">—</span></div>' +
        '<div class="calc-row"><span class="ck">الجزاءات الحالية</span><span class="cv neg" id="fpn_v_pen">—</span></div>' +
        '<div class="calc-div"></div>' +
        '<div class="calc-row"><span class="ck">المتبقي</span><span class="cv" id="fpn_v_rem">—</span></div>' +
      '</div>' +
      '<div class="form-grid">' +
        field('fpn_amount', 'مبلغ الجزاء', input('fpn_amount', { type: 'number', min: 1, placeholder: '0', autofocus: 'autofocus' }), { required: true }) +
        field('fpn_date', 'التاريخ', input('fpn_date', { type: 'date', value: U.today() })) +
      '</div>' +
      field('fpn_note', 'سبب الجزاء', input('fpn_note', { type: 'text', placeholder: 'مثال: تأخير متكرر' }), { span: true });
    openModalWithFooter({
      title: 'جزاء على الموظف', sub: 'يُخصم من متبقي الشهر المحدد', body: body, saveLabel: 'تسجيل الجزاء',
      onMount: function (ov) {
        var state = { empId: emp.id, dueId: selectedDueId };
        function rebuildDues() {
          var e = db.employees.find(function (x) { return x.id === U.$('fpn_emp').value; });
          if (!e) return;
          U.$('fpn_due').innerHTML = D.duesSorted(e).map(function (d) { return '<option value="' + d.id + '">' + I.monthName(d.month) + ' ' + d.year + ' — متبقٍ ' + U.fmt(D.dueRem(d)) + ' ر.س</option>'; }).join('');
          state.empId = e.id; state.dueId = U.$('fpn_due').value; recalc();
        }
        function recalc() {
          var e = db.employees.find(function (x) { return x.id === state.empId; });
          var d = e && e.dues.find(function (x) { return x.id === state.dueId; });
          if (!d) return;
          U.$('fpn_v_amount').textContent = U.fmt(d.amount) + ' ر.س';
          U.$('fpn_v_pen').textContent = '−' + U.fmt(D.penaltySum(d)) + ' ر.س';
          U.$('fpn_v_rem').textContent = U.fmt(D.dueRem(d)) + ' ر.س';
        }
        U.$('fpn_emp').addEventListener('change', rebuildDues);
        U.$('fpn_due').addEventListener('change', function () { state.dueId = U.$('fpn_due').value; recalc(); });
        recalc();
        ov.querySelector('[data-save]').addEventListener('click', function () {
          var amt = Number(U.$('fpn_amount').value);
          var date = U.$('fpn_date').value;
          var note = U.$('fpn_note').value.trim();
          if (!(amt > 0) || !date) { U.toast('يرجى إدخال المبلغ والتاريخ', 'err'); return; }
          if (!global.App.canMutate()) return;
          var e = S.getDB().employees.find(function (x) { return x.id === state.empId; });
          var d = e.dues.find(function (x) { return x.id === state.dueId; });
          if (amt > D.dueRem(d) + 0.001) { U.toast('المبلغ أكبر من المتبقي', 'err'); return; }
          runSave(ov, 'تم تسجيل الجزاء', async function () {
            d.penalties = d.penalties || [];
            d.penalties.push({ id: U.uid(), amount: amt, date: date, note: note, recordedBy: S.currentUsername() });
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 10. BONUS
   * ============================================================ */
  function openBonus(empId, dueId) {
    if (!global.App.canMutate()) return;
    var db = S.getDB();
    var emp = empId ? db.employees.find(function (e) { return e.id === empId; }) : db.employees[0];
    if (!emp) { U.toast('لا يوجد موظفون', 'err'); return; }
    if (!emp.dues.length) {
      UI.modal({ title: 'لا يوجد مستحق', size: 'narrow',
        body: '<div class="warn-box">' + UI.icon('alert', 15) + '<div>لا يوجد أي شهر مسجل. أضف شهراً أولاً.</div></div>',
        foot: '<button class="btn primary" data-close-modal>حسناً</button>' });
      return;
    }
    var dues = D.duesSorted(emp);
    var selectedDueId = dueId || dues[0].id;
    var body =
      '<div class="form-grid">' +
        field('fbn_emp', 'الموظف', select('fbn_emp', db.employees.map(function (e) { return { value: e.id, label: e.name }; }), emp.id)) +
        field('fbn_due', 'الشهر', select('fbn_due', dues.map(function (d) { return { value: d.id, label: I.monthName(d.month) + ' ' + d.year + ' — متبقٍ ' + U.fmt(D.dueRem(d)) + ' ر.س' }; }), selectedDueId)) +
      '</div>' +
      '<div class="calc-box">' +
        '<div class="calc-row"><span class="ck">الراتب</span><span class="cv" id="fbn_v_amount">—</span></div>' +
        '<div class="calc-row"><span class="ck">المكافآت الحالية</span><span class="cv pos" id="fbn_v_bonus">—</span></div>' +
        '<div class="calc-div"></div>' +
        '<div class="calc-row"><span class="ck">المتبقي</span><span class="cv" id="fbn_v_rem">—</span></div>' +
      '</div>' +
      '<div class="form-grid">' +
        field('fbn_amount', 'مبلغ المكافأة', input('fbn_amount', { type: 'number', min: 1, placeholder: '0', autofocus: 'autofocus' }), { required: true }) +
        field('fbn_date', 'التاريخ', input('fbn_date', { type: 'date', value: U.today() })) +
      '</div>' +
      field('fbn_note', 'سبب المكافأة', input('fbn_note', { type: 'text', placeholder: 'مثال: أداء ممتاز' }), { span: true });
    openModalWithFooter({
      title: 'مكافأة عمل', sub: 'تُضاف لتغطية مستحقات الشهر', body: body, saveLabel: 'تسجيل المكافأة',
      onMount: function (ov) {
        var state = { empId: emp.id, dueId: selectedDueId };
        function rebuildDues() {
          var e = db.employees.find(function (x) { return x.id === U.$('fbn_emp').value; });
          if (!e) return;
          U.$('fbn_due').innerHTML = D.duesSorted(e).map(function (d) { return '<option value="' + d.id + '">' + I.monthName(d.month) + ' ' + d.year + ' — متبقٍ ' + U.fmt(D.dueRem(d)) + ' ر.س</option>'; }).join('');
          state.empId = e.id; state.dueId = U.$('fbn_due').value; recalc();
        }
        function recalc() {
          var e = db.employees.find(function (x) { return x.id === state.empId; });
          var d = e && e.dues.find(function (x) { return x.id === state.dueId; });
          if (!d) return;
          U.$('fbn_v_amount').textContent = U.fmt(d.amount) + ' ر.س';
          U.$('fbn_v_bonus').textContent = '+' + U.fmt(D.bonusSum(d)) + ' ر.س';
          U.$('fbn_v_rem').textContent = U.fmt(D.dueRem(d)) + ' ر.س';
        }
        U.$('fbn_emp').addEventListener('change', rebuildDues);
        U.$('fbn_due').addEventListener('change', function () { state.dueId = U.$('fbn_due').value; recalc(); });
        recalc();
        ov.querySelector('[data-save]').addEventListener('click', function () {
          var amt = Number(U.$('fbn_amount').value);
          var date = U.$('fbn_date').value;
          var note = U.$('fbn_note').value.trim();
          if (!(amt > 0) || !date) { U.toast('يرجى إدخال المبلغ والتاريخ', 'err'); return; }
          if (!global.App.canMutate()) return;
          var e = S.getDB().employees.find(function (x) { return x.id === state.empId; });
          var d = e.dues.find(function (x) { return x.id === state.dueId; });
          if (amt > D.dueRem(d) + 0.001) { U.toast('المبلغ أكبر من المتبقي', 'err'); return; }
          runSave(ov, 'تم تسجيل المكافأة', async function () {
            d.bonuses = d.bonuses || [];
            d.bonuses.push({ id: U.uid(), amount: amt, date: date, note: note, recordedBy: S.currentUsername() });
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 11. STOP EMPLOYEE (إيقاف عن العمل)
   * ============================================================ */
  function openStop(empId) {
    if (!global.App.canMutate()) return;
    var emp = S.getDB().employees.find(function (e) { return e.id === empId; });
    if (!emp) return;
    if (emp.active === false) { U.toast('الموظف موقوف بالفعل', 'err'); return; }

    var body =
      '<div class="warn-box">' + UI.icon('alert', 15) + '<div>سيتم إخفاء الموظف من كشوف الطباعة وإيقاف إضافة أشهر جديدة له. البيانات الحالية والمستحقات تبقى محفوظة وتُحتسب.</div></div>' +
      '<div class="form-grid">' +
        field('fs_date', 'تاريخ الإيقاف', input('fs_date', { type: 'date', value: U.today() }), { required: true }) +
      '</div>' +
      field('fs_reason', 'السبب', select('fs_reason', [
        { value: 'استقالة', label: 'استقالة' },
        { value: 'إنهاء عقد', label: 'إنهاء عقد' },
        { value: 'إجازة طويلة', label: 'إجازة طويلة' },
        { value: 'غياب متكرر', label: 'غياب متكرر' },
        { value: 'أخرى', label: 'أخرى' }
      ], 'استقالة'), { required: true }) +
      field('fs_note', 'ملاحظة (اختياري)', input('fs_note', { type: 'text', placeholder: 'تفاصيل إضافية…' }), { span: true });

    openModalWithFooter({
      title: 'إيقاف عن العمل — ' + emp.name,
      sub: 'يمكن إعادة الموظف للعمل لاحقاً في أي وقت',
      body: body, saveLabel: 'إيقاف الموظف',
      onMount: function (ov) {
        ov.querySelector('[data-save]').addEventListener('click', function () {
          var date = U.$('fs_date').value;
          var reason = U.$('fs_reason').value;
          var note = U.$('fs_note').value.trim();
          if (!date) { U.toast('يرجى تحديد التاريخ', 'err'); return; }
          if (!global.App.canMutate()) return;

          runSave(ov, 'تم إيقاف الموظف', async function () {
            var e = S.getDB().employees.find(function (x) { return x.id === empId; });
            e.active = false;
            e.stopHistory = e.stopHistory || [];
            e.stopHistory.push({
              id: U.uid(), action: 'stop', date: date, reason: reason,
              note: note || '', by: S.currentUsername(), at: U.today()
            });
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 12. RESUME EMPLOYEE (إعادة للعمل)
   * ============================================================ */
  function openResume(empId) {
    if (!global.App.canMutate()) return;
    var emp = S.getDB().employees.find(function (e) { return e.id === empId; });
    if (!emp) return;
    if (emp.active !== false) { U.toast('الموظف على رأس العمل بالفعل', 'err'); return; }

    var info = D.stoppedInfo(emp);
    var infoHtml = info
      ? '<div class="day-detail">' +
          '<div class="dd-row"><span class="k">تاريخ الإيقاف</span><b>' + U.shortDate(info.date) + '</b></div>' +
          '<div class="dd-row"><span class="k">السبب</span><b>' + U.esc(info.reason || '—') + '</b></div>' +
          (info.note ? '<div class="dd-row"><span class="k">ملاحظة</span><b>' + U.esc(info.note) + '</b></div>' : '') +
        '</div>'
      : '';

    var body =
      infoHtml +
      '<div class="form-grid">' +
        field('fr_date', 'تاريخ العودة', input('fr_date', { type: 'date', value: U.today() }), { required: true }) +
      '</div>' +
      field('fr_reason', 'سبب العودة', select('fr_reason', [
        { value: 'عودة للعمل', label: 'عودة للعمل' },
        { value: 'تجديد عقد', label: 'تجديد عقد' },
        { value: 'انتهاء إجازة', label: 'انتهاء إجازة' },
        { value: 'أخرى', label: 'أخرى' }
      ], 'عودة للعمل'), { required: true }) +
      field('fr_note', 'ملاحظة (اختياري)', input('fr_note', { type: 'text', placeholder: 'تفاصيل إضافية…' }), { span: true }) +
      '<div class="success-inline" style="margin-top:8px">' + UI.icon('info', 14) + ' سيتم إنشاء مستحق شهر العودة تلقائياً براتب الموظف.</div>';

    openModalWithFooter({
      title: 'إعادة للعمل — ' + emp.name,
      sub: 'سيعود الموظف للنظام كالمعتاد',
      body: body, saveLabel: 'إعادة للعمل',
      onMount: function (ov) {
        ov.querySelector('[data-save]').addEventListener('click', function () {
          var date = U.$('fr_date').value;
          var reason = U.$('fr_reason').value;
          var note = U.$('fr_note').value.trim();
          if (!date) { U.toast('يرجى تحديد التاريخ', 'err'); return; }
          if (!global.App.canMutate()) return;

          runSave(ov, 'تم إعادة الموظف للعمل', async function () {
            var e = S.getDB().employees.find(function (x) { return x.id === empId; });
            e.active = true;
            e.stopHistory = e.stopHistory || [];
            e.stopHistory.push({
              id: U.uid(), action: 'resume', date: date, reason: reason,
              note: note || '', by: S.currentUsername(), at: U.today()
            });
            /* Auto-create due for the resume month */
            var dateObj = U.parseDay(date);
            var rm = dateObj ? dateObj.getMonth() + 1 : (new Date().getMonth() + 1);
            var ry = dateObj ? dateObj.getFullYear() : new Date().getFullYear();
            e.dues = e.dues || [];
            var exists = e.dues.some(function (d) { return d.month === rm && d.year === ry; });
            if (!exists) {
              e.dues.push({
                id: U.uid(), month: rm, year: ry,
                amount: Number(e.salary) || 0, startDay: null,
                paidAmount: 0, proofs: [], advances: [],
                attendance: {}, meals: [], penalties: [], bonuses: []
              });
            }
            await S.persist();
            App.refresh();
          });
        });
      }
    });
  }

  /* ============================================================
   * 13. BULK DUE — add month to all employees
   * ============================================================ */
  function openBulkDue() {
    if (!global.App.canMutate()) return;
    var db = S.getDB();
    if (!db.employees.length) { U.toast('لا يوجد موظفون', 'err'); return; }

    /* Default: next month after latest period, or current month */
    var periods = D.listPeriods(db);
    var def = null;
    if (periods.length) {
      var latest = periods[0];
      var nm = D.nextMonth(latest.month, latest.year);
      def = { month: nm.month, year: nm.year };
    } else {
      var now = new Date();
      def = { month: now.getMonth() + 1, year: now.getFullYear() };
    }

    var body =
      '<div class="form-grid">' +
        field('fb_month', 'الشهر', select('fb_month', I.months.map(function (m, i) { return { value: i + 1, label: m }; }), def.month), { required: true }) +
        field('fb_year', 'السنة', input('fb_year', { type: 'number', min: 2000, value: def.year }), { required: true }) +
      '</div>' +
      '<div class="form-section"><div class="form-section-title">الموظفون (<span id="fb_count">0</span> محدد)</div>' +
        '<div style="display:flex;gap:6px;margin-bottom:10px">' +
          '<button type="button" class="btn xs" id="fb_all">تحديد الكل</button>' +
          '<button type="button" class="btn xs" id="fb_none">إلغاء الكل</button>' +
        '</div>' +
        '<div id="fb_list" style="max-height:280px;overflow-y:auto;border:1px solid var(--line);border-radius:10px;padding:6px"></div>' +
      '</div>';

    openModalWithFooter({
      title: 'إضافة شهر للجميع',
      sub: 'سيتم إضافة المستحق لجميع الموظفين المحددين براتبهم الكامل',
      body: body, saveLabel: 'إضافة الشهر',
      onMount: function (ov) {
        function refreshList() {
          var m = Number(U.$('fb_month').value);
          var y = Number(U.$('fb_year').value) || def.year;
          var list = U.$('fb_list');
          var sorted = db.employees.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); });
          var html = '';
          sorted.forEach(function (e) {
            var exists = (e.dues || []).some(function (d) { return d.month === m && d.year === y; });
            var stopped = D.isActive(e) ? '' : ' <span class="pill due" style="height:18px;font-size:9px">موقوف</span>';
            var status = exists ? '<span style="color:var(--ink-3);font-size:10px">موجود مسبقاً</span>' : '';
            var disabled = exists ? ' disabled' : '';
            html += '<label style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;cursor:pointer' + (exists ? ';opacity:.55;cursor:not-allowed' : '') + '" data-row="' + e.id + '">' +
              '<input type="checkbox" data-emp="' + e.id + '"' + disabled + (exists ? '' : ' checked') + ' style="width:16px;height:16px;accent-color:var(--brand)" />' +
              UI.avatar(e, { size: 'xs' }) +
              '<span style="flex:1;font-size:11.5px;font-weight:600">' + U.esc(e.name) + stopped + '</span>' +
              '<span style="font-size:10px;color:var(--ink-3);font-variant-numeric:tabular-nums;direction:ltr">' + U.fmt(e.salary) + ' ر.س</span>' +
              status +
            '</label>';
          });
          list.innerHTML = html || '<div style="padding:14px;text-align:center;color:var(--ink-3);font-size:11px">لا موظفين</div>';
          updateCount();
          list.querySelectorAll('input[type=checkbox]').forEach(function (cb) {
            cb.addEventListener('change', updateCount);
          });
        }
        function updateCount() {
          var checked = 0;
          U.$('fb_list').querySelectorAll('input[type=checkbox]:checked:not([disabled])').forEach(function (cb) { checked++; });
          U.$('fb_count').textContent = checked;
        }

        U.$('fb_month').addEventListener('change', refreshList);
        U.$('fb_year').addEventListener('input', refreshList);
        U.$('fb_all').addEventListener('click', function () {
          U.$('fb_list').querySelectorAll('input[type=checkbox]:not([disabled])').forEach(function (cb) { cb.checked = true; });
          updateCount();
        });
        U.$('fb_none').addEventListener('click', function () {
          U.$('fb_list').querySelectorAll('input[type=checkbox]:not([disabled])').forEach(function (cb) { cb.checked = false; });
          updateCount();
        });
        refreshList();

        ov.querySelector('[data-save]').addEventListener('click', function () {
          var m = Number(U.$('fb_month').value);
          var y = Number(U.$('fb_year').value);
          if (!m || !y) { U.toast('يرجى تحديد الشهر والسنة', 'err'); return; }
          var ids = [];
          U.$('fb_list').querySelectorAll('input[type=checkbox]:checked:not([disabled])').forEach(function (cb) {
            ids.push(cb.getAttribute('data-emp'));
          });
          if (!ids.length) { U.toast('لم تحدد أي موظف', 'err'); return; }
          if (!global.App.canMutate()) return;

          runSave(ov, 'تمت إضافة الشهر لـ ' + ids.length + ' موظف', async function () {
            var db2 = S.getDB();
            var added = 0, skipped = 0;
            ids.forEach(function (id) {
              var e = db2.employees.find(function (x) { return x.id === id; });
              if (!e) return;
              if ((e.dues || []).some(function (d) { return d.month === m && d.year === y; })) { skipped++; return; }
              e.dues = e.dues || [];
              e.dues.push({
                id: U.uid(), month: m, year: y,
                amount: Number(e.salary) || 0, startDay: null,
                paidAmount: 0, proofs: [], advances: [],
                attendance: {}, meals: [], penalties: [], bonuses: []
              });
              added++;
            });
            await S.persist();
            App.refresh();
            U.toast('تمت إضافة ' + added + ' · تم تخطي ' + skipped, 'ok');
          });
        });
      }
    });
  }

  global.Forms = {
    openEmployee: openEmployee, openDue: openDue, openAdvance: openAdvance,
    openPay: openPay, openMeal: openMeal, openViolation: openViolation,
    openDocument: openDocument, openPhoto: openPhoto,
    openPenalty: openPenalty, openBonus: openBonus,
    openStop: openStop, openResume: openResume,
    openBulkDue: openBulkDue
  };
})(window);