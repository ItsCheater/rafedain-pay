/* documents.js — company-wide documents index: grid, search, filter, preview. */
(function (global) {
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;
  var D = global.Domain;
  var UI = global.UI;

  function render(view, ctx) {
    var db = ctx.db;
    var state = global.App.state.documents || { q: '', type: 'all', status: 'all', emp: 'all' };
    global.App.state.documents = state;

    var all = D.flattenDocs(db);
    var stats = D.docSummary(db);

    var rows = all.filter(function (item) {
      if (state.q) {
        var q = state.q.toLowerCase();
        var hay = (item.doc.title + ' ' + item.emp.name + ' ' + (item.doc.number || '')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      if (state.type !== 'all' && item.doc.type !== state.type) return false;
      if (state.status !== 'all' && item.status.key !== state.status) return false;
      if (state.emp !== 'all' && item.emp.id !== state.emp) return false;
      return true;
    });

    var html = '<div class="doc-stats">' +
      '<div class="kpi"><div class="k-lbl">' + UI.icon('folder', 11) + ' إجمالي</div><div class="k-val"><span class="v">' + stats.total + '</span></div><div class="k-note">' + stats.employees + ' موظف</div></div>' +
      '<div class="kpi paid"><div class="k-lbl">' + UI.icon('check-circle', 11) + ' سارية</div><div class="k-val"><span class="v">' + stats.valid + '</span></div></div>' +
      '<div class="kpi adv"><div class="k-lbl">' + UI.icon('clock', 11) + ' تنتهي قريباً</div><div class="k-val"><span class="v">' + stats.expiring + '</span></div></div>' +
      '<div class="kpi due"><div class="k-lbl">' + UI.icon('alert', 11) + ' منتهية</div><div class="k-val"><span class="v">' + stats.expired + '</span></div></div>' +
    '</div>';

    html += '<div class="doc-toolbar">' +
      '<div class="rt-search">' + UI.icon('search', 15) +
        '<input id="docSearch" type="search" placeholder="ابحث بعنوان المستند أو اسم الموظف…" value="' + U.esc(state.q) + '" />' +
      '</div>' +
      '<select class="input" id="docType" style="max-width:160px"><option value="all">كل الأنواع</option>' +
        I.docTypeList().map(function (t) {
          return '<option value="' + t.value + '"' + (state.type === t.value ? ' selected' : '') + '>' + t.label + '</option>';
        }).join('') +
      '</select>' +
      '<select class="input" id="docStatus" style="max-width:160px"><option value="all">كل الحالات</option>' +
        '<option value="valid"' + (state.status === 'valid' ? ' selected' : '') + '>سارية</option>' +
        '<option value="expiring"' + (state.status === 'expiring' ? ' selected' : '') + '>تنتهي قريباً</option>' +
        '<option value="expired"' + (state.status === 'expired' ? ' selected' : '') + '>منتهية</option>' +
      '</select>' +
      '<select class="input" id="docEmp" style="max-width:200px"><option value="all">كل الموظفين</option>' +
        db.employees.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); }).map(function (e) {
          return '<option value="' + e.id + '"' + (state.emp === e.id ? ' selected' : '') + '>' + U.esc(e.name) + '</option>';
        }).join('') +
      '</select>' +
      '<button class="btn primary" type="button" data-add-doc data-mutate>' + UI.icon('file-plus', 15) + ' مستند جديد</button>' +
    '</div>';

    if (!all.length) {
      html += UI.emptyState('folder', 'لا مستندات بعد', 'ابدأ بإضافة هويات وعقود لكل موظف من ملفه أو من هنا.',
        '<button class="btn primary" type="button" data-add-doc data-mutate>' + UI.icon('file-plus', 16) + ' إضافة أول مستند</button>');
    } else if (!rows.length) {
      html += UI.emptyState('search', 'لا نتائج', 'جرّب تغيير الفلاتر أو البحث بكلمة أخرى.');
    } else {
      html += '<div class="doc-grid">' + rows.map(function (item, i) {
        var doc = item.doc;
        var emp = item.emp;
        var status = item.status;
        var type = I.docType(doc.type);
        var preview = doc.proofId ? S.proofUrl(doc.proofId) : null;

        return '<button class="doc-card" type="button" data-doc="' + doc.id + '" data-emp="' + emp.id + '" style="--i:' + i + '">' +
          '<div class="doc-thumb">' +
            (preview ? '<img src="' + U.esc(preview) + '" alt="" loading="lazy" />'
                     : '<div class="dt-ic">' + UI.icon(type.icon, 21) + '</div>') +
            '<span class="doc-status">' + UI.docFlag(status) + '</span>' +
            '<span class="doc-type">' + type.label + '</span>' +
          '</div>' +
          '<div class="doc-body">' +
            '<div class="doc-title">' + U.esc(doc.title) + '</div>' +
            '<div class="doc-emp">' + U.esc(emp.name) + '</div>' +
            '<div class="doc-meta">' +
              '<span class="dm-date">' + (doc.issueDate ? U.shortDate(doc.issueDate) : '—') + '</span>' +
              (doc.expiryDate
                ? '<span class="' + (status.key === 'expired' ? 'dm-exp' : status.key === 'expiring' ? 'dm-warn' : '') + '">' +
                    (status.key === 'expired' ? 'منتهي' : status.key === 'expiring' ? 'قريب' : 'حتى ' + U.shortDate(doc.expiryDate)) + '</span>'
                : '') +
            '</div>' +
          '</div>' +
        '</button>';
      }).join('') + '</div>';
    }

    view.innerHTML = html;
    wire(view, db);
  }

  function wire(view, db) {
    var state = global.App.state.documents;

    var search = U.$('docSearch', view);
    if (search) {
      search.addEventListener('input', U.debounce(function () {
        state.q = search.value;
        global.App.refresh({ scroll: false });
        setTimeout(function () {
          var s = U.$('docSearch');
          if (s) { s.focus(); try { s.setSelectionRange(s.value.length, s.value.length); } catch (e) {} }
        }, 30);
      }, 220));
    }
    ['docType', 'docStatus', 'docEmp'].forEach(function (id) {
      var el = U.$(id, view);
      if (el) el.addEventListener('change', function () {
        if (id === 'docType') state.type = el.value;
        else if (id === 'docStatus') state.status = el.value;
        else if (id === 'docEmp') state.emp = el.value;
        global.App.refresh({ scroll: false });
      });
    });

    view.onclick = function (e) {
      var add = e.target.closest('[data-add-doc]');
      if (add) {
        if (global.App.canMutate()) global.Forms.openDocument();
        return;
      }
      var card = e.target.closest('[data-doc]');
      if (!card) return;
      var docId = card.getAttribute('data-doc');
      var empId = card.getAttribute('data-emp');
      var emp = db.employees.find(function (x) { return x.id === empId; });
      if (!emp) return;
      var doc = (emp.documents || []).find(function (d) { return d.id === docId; });
      if (!doc) return;
      openPreview(emp, doc);
    };
  }

  function openPreview(emp, doc) {
    var status = D.docStatus(doc);
    var type = I.docType(doc.type);

    UI.modal({
      title: doc.title,
      sub: type.label + ' · ' + emp.name + ' · ' + status.label,
      size: 'wide',
      body:
        (doc.proofId ? '<div style="text-align:center;margin-bottom:14px"><img src="' + S.proofUrl(doc.proofId) + '" style="max-width:100%;max-height:50vh;border-radius:10px" /></div>' : '') +
        '<div class="doc-view-meta">' +
          '<div class="dvm"><div class="dvm-k">الموظف</div><div class="dvm-v">' + U.esc(emp.name) + '</div></div>' +
          '<div class="dvm"><div class="dvm-k">النوع</div><div class="dvm-v">' + type.label + '</div></div>' +
          '<div class="dvm"><div class="dvm-k">الرقم</div><div class="dvm-v ltr">' + U.esc(doc.number || '—') + '</div></div>' +
          '<div class="dvm"><div class="dvm-k">الإصدار</div><div class="dvm-v">' + (doc.issueDate ? U.shortDate(doc.issueDate) : '—') + '</div></div>' +
          '<div class="dvm"><div class="dvm-k">الانتهاء</div><div class="dvm-v">' + (doc.expiryDate ? U.shortDate(doc.expiryDate) : '—') + '</div></div>' +
          '<div class="dvm"><div class="dvm-k">الحالة</div><div class="dvm-v">' + status.label + '</div></div>' +
          (doc.note ? '<div class="dvm" style="grid-column:1/-1"><div class="dvm-k">ملاحظة</div><div class="dvm-v">' + U.esc(doc.note) + '</div></div>' : '') +
        '</div>',
      foot:
        '<button class="btn" data-close-modal>إغلاق</button>' +
        '<button class="btn" type="button" data-open-emp>' + UI.icon('user', 14) + ' ملف الموظف</button>' +
        '<button class="btn" type="button" data-edit>' + UI.icon('edit', 14) + ' تعديل</button>' +
        '<button class="btn danger" type="button" data-del>' + UI.icon('trash', 14) + ' حذف</button>',
      onMount: function (ov) {
        ov.querySelector('[data-open-emp]').addEventListener('click', function () {
          UI.closeModal();
          setTimeout(function () { global.App.go('#/employee/' + encodeURIComponent(emp.id) + '/documents'); }, 220);
        });
        ov.querySelector('[data-edit]').addEventListener('click', function () {
          if (!global.App.canMutate()) return;
          UI.closeModal();
          setTimeout(function () { global.Forms.openDocument(emp.id, doc.id); }, 220);
        });
        ov.querySelector('[data-del]').addEventListener('click', function () {
          if (!global.App.canMutate()) return;
          UI.closeModal();
          setTimeout(function () {
            UI.confirmAction({
              title: 'حذف المستند',
              headline: 'حذف "' + doc.title + '"؟',
              details: 'سيُحذف من ملف ' + emp.name,
              onConfirm: function () {
                return U.withSaveFeedback('تم الحذف', async function () {
                  emp.documents = (emp.documents || []).filter(function (d) { return d.id !== doc.id; });
                  await S.persist();
                  global.App.refresh();
                });
              }
            });
          }, 240);
        });
      }
    });
  }

  global.Documents = { render: render };
})(window);