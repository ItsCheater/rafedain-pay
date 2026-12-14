/* org.js — the org chart page: tree layout, role bubbles, assign employees. */
(function (global) {
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;
  var D = global.Domain;
  var UI = global.UI;
  var OD = global.OrgData;

  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
  }

  function employeesForRole(db, roleKey) {
    return (db.employees || []).filter(function (e) { return e.orgRole === roleKey; });
  }

  /* ============================================================
   * RENDER
   * ============================================================ */
  function render(view, ctx) {
    var db = ctx.db;

    var html = '<div class="org">';

    html += '<div class="org-head">' +
      '<div>' +
        '<h2>الهيكل التنظيمي</h2>' +
        '<p>اسحب الموظفين بين الأدوار، أو اضغط على أي دور لعرض الموظفين المعيّنين فيه.</p>' +
      '</div>' +
      '<div class="org-head-actions">' +
        '<button class="btn sm" type="button" data-org-expand-all>' + UI.icon('layers', 14) + ' توسيع الكل</button>' +
        '<button class="btn sm" type="button" data-org-collapse-all>' + UI.icon('filter', 14) + ' طيّ الكل</button>' +
      '</div>' +
    '</div>';

    OD.tree.forEach(function (group, gi) {
      html += renderGroup(group, db, gi);
    });

    html += '</div>';

    view.innerHTML = html;
    wire(view, db);
    UI.hydrateIcons(view);
  }

  function renderGroup(group, db, gi) {
    var total = group.children.reduce(function (n, c) {
      if (c.type === 'role') return n + employeesForRole(db, c.id).length;
      if (c.type === 'station') return n + stationCount(db, c);
      return n;
    }, 0);

    var html = '<section class="org-group" data-group="' + U.esc(group.id) + '">' +
      '<div class="org-group-head">' +
        '<div class="org-group-title">' +
          '<span class="org-group-ic">' + UI.icon(group.icon || 'layers', 16) + '</span>' +
          '<div class="org-group-txt">' +
            '<b>' + U.esc(group.ar) + '</b>' +
            '<small>' + U.esc(group.en) + '</small>' +
          '</div>' +
        '</div>' +
        '<span class="org-group-total">' + total + ' ' + I.plural(total, 'موظف', 'موظفان', 'موظفين', 'موظفاً') + '</span>' +
      '</div>';

    if (group.id === 'kitchen') {
      html += '<div class="org-stations">' +
        group.children.map(function (station) { return renderStation(station, db); }).join('') +
      '</div>';
    } else {
      html += '<div class="org-roles">' +
        group.children.map(function (role) { return renderRole(role, db); }).join('') +
      '</div>';
    }

    html += '</section>';
    return html;
  }

  function stationCount(db, station) {
    var n = 0;
    (station.slots || []).forEach(function (sl) {
      n += employeesForRole(db, station.id + ':' + sl.id).length;
    });
    return n;
  }

  function renderStation(station, db) {
    var total = stationCount(db, station);

    var slots = (station.slots || []).map(function (sl) {
      var key = station.id + ':' + sl.id;
      var emps = employeesForRole(db, key);
      return renderRole({
        id: key,
        ar: sl.ar,
        en: sl.en,
        icon: sl.icon,
        _slot: sl.id,
        _station: station.id
      }, db);
    }).join('');

    return '<div class="org-station" data-station="' + U.esc(station.id) + '">' +
      '<div class="org-station-head">' +
        '<div class="org-station-title">' +
          '<span class="org-station-ic">' + UI.icon(station.icon || 'utensils', 15) + '</span>' +
          '<div><b>' + U.esc(station.ar) + '</b><small>' + U.esc(station.en) + '</small></div>' +
        '</div>' +
        '<span class="org-station-count">' + total + '</span>' +
      '</div>' +
      '<div class="org-roles org-roles-station">' + slots + '</div>' +
    '</div>';
  }

  function renderRole(role, db) {
    var emps = employeesForRole(db, role.id);
    var isStationSlot = !!role._station;

    var empHtml = '';
    if (emps.length) {
      empHtml = '<div class="org-role-emps">' +
        emps.slice(0, 3).map(function (e) {
          return '<span class="org-emp-chip" title="' + U.esc(e.name) + '">' +
            UI.avatar(e, { size: 'xs' }) +
            '<span class="org-emp-name">' + U.esc(e.name) + '</span>' +
          '</span>';
        }).join('') +
        (emps.length > 3
          ? '<span class="org-emp-more">+' + (emps.length - 3) + '</span>'
          : '') +
      '</div>';
    } else {
      empHtml = '<div class="org-role-empty">لا موظفين معيّنين</div>';
    }

    return '<button type="button" class="org-role' + (emps.length ? ' has-emps' : '') + (isStationSlot ? ' org-role-slot' : '') + '" ' +
      'data-org-role="' + U.esc(role.id) + '">' +
      '<div class="org-role-top">' +
        '<span class="org-role-ic">' + UI.icon(role.icon || 'user', 14) + '</span>' +
        '<div class="org-role-txt">' +
          '<b>' + U.esc(role.ar) + '</b>' +
          '<small>' + U.esc(role.en) + '</small>' +
        '</div>' +
        (emps.length ? '<span class="org-role-count">' + emps.length + '</span>' : '') +
      '</div>' +
      empHtml +
    '</button>';
  }

  /* ============================================================
   * WIRE
   * ============================================================ */
  function wire(view, db) {
    view.onclick = function (e) {
      var expand = e.target.closest('[data-org-expand-all]');
      if (expand) {
        view.querySelectorAll('.org-group').forEach(function (g) { g.classList.remove('collapsed'); });
        return;
      }
      var collapse = e.target.closest('[data-org-collapse-all]');
      if (collapse) {
        view.querySelectorAll('.org-group').forEach(function (g) { g.classList.add('collapsed'); });
        return;
      }

      var roleBtn = e.target.closest('[data-org-role]');
      if (roleBtn) {
        var roleId = roleBtn.getAttribute('data-org-role');
        openRolePanel(roleId, db);
        return;
      }

      var chip = e.target.closest('[data-emp-open]');
      if (chip) {
        global.App.go('#/employee/' + encodeURIComponent(chip.getAttribute('data-emp-open')) + '/overview');
      }
    };
  }

  /* ============================================================
   * ROLE PANEL — assign/unassign employees
   * ============================================================ */
  function openRolePanel(roleId, db) {
    var role = OD.roleInfo(roleId);
    if (!role) return;

    var assigned = employeesForRole(db, roleId);
    var all = (db.employees || []).slice().sort(function (a, b) {
      return a.name.localeCompare(b.name, 'ar');
    });

    var assignedIds = {};
    assigned.forEach(function (e) { assignedIds[e.id] = true; });

    var candidates = all.filter(function (e) { return !assignedIds[e.id]; });

    var body =
      '<div class="org-panel-role-head">' +
        '<div class="org-panel-role-ic">' + UI.icon(role.icon || 'user', 18) + '</div>' +
        '<div>' +
          '<div class="org-panel-role-ar">' + U.esc(role.ar) + '</div>' +
          '<div class="org-panel-role-en">' + U.esc(role.en) + '</div>' +
        '</div>' +
      '</div>';

    body += '<div class="form-section">' +
      '<div class="form-section-title">الموظفون في هذا الدور (' + assigned.length + ')</div>' +
      (assigned.length
        ? '<div class="org-panel-list">' + assigned.map(function (e) { return assignedRow(e, roleId); }).join('') + '</div>'
        : '<div class="org-panel-empty">لا يوجد موظفون في هذا الدور بعد.</div>') +
    '</div>';

    body += '<div class="form-section">' +
      '<div class="form-section-title">إضافة موظف</div>' +
      (candidates.length
        ? '<div class="field"><label for="orgAssignSelect">اختر موظفاً</label>' +
            '<select class="input" id="orgAssignSelect">' +
              '<option value="">— اختر —</option>' +
              candidates.map(function (e) {
                var curRole = e.orgRole ? ' · حالياً في: ' + OD.roleLabel(e.orgRole) : '';
                return '<option value="' + U.esc(e.id) + '">' + U.esc(e.name) + curRole + '</option>';
              }).join('') +
            '</select></div>' +
          '<button class="btn primary block" type="button" data-org-assign>' + UI.icon('plus', 15) + ' تعيين في هذا الدور</button>'
        : '<div class="org-panel-empty">كل الموظفين معيّنون بالفعل في أدوار.</div>') +
    '</div>';

    UI.modal({
      title: role.ar,
      sub: role.en,
      size: 'wide',
      body: body,
      foot: '<button class="btn" data-close-modal>إغلاق</button>',
      onMount: function (ov) {
        /* remove buttons */
        ov.querySelectorAll('[data-org-unassign]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (!global.App.canMutate()) return;
            var empId = btn.getAttribute('data-org-unassign');
            UI.closeModal();
            setTimeout(function () {
              U.withSaveFeedback('تم إلغاء التعيين', async function () {
                var e = S.getDB().employees.find(function (x) { return x.id === empId; });
                if (e) delete e.orgRole;
                await S.persist();
                global.App.refresh();
              });
            }, 220);
          });
        });

        /* assign */
        var assignBtn = ov.querySelector('[data-org-assign]');
        if (assignBtn) assignBtn.addEventListener('click', function () {
          if (!global.App.canMutate()) return;
          var sel = ov.querySelector('#orgAssignSelect');
          var empId = sel && sel.value;
          if (!empId) { U.toast('اختر موظفاً أولاً', 'err'); return; }
          UI.closeModal();
          setTimeout(function () {
            U.withSaveFeedback('تم تعيين الموظف', async function () {
              var e = S.getDB().employees.find(function (x) { return x.id === empId; });
              if (e) e.orgRole = roleId;
              await S.persist();
              global.App.refresh();
            });
          }, 220);
        });

        /* open profile on employee name click */
        ov.querySelectorAll('[data-emp-profile]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var empId = btn.getAttribute('data-emp-profile');
            UI.closeModal();
            setTimeout(function () {
              global.App.go('#/employee/' + encodeURIComponent(empId) + '/overview');
            }, 220);
          });
        });
      }
    });
  }

  function assignedRow(e, roleId) {
    return '<div class="org-panel-item">' +
      '<button type="button" class="org-panel-emp" data-emp-profile="' + U.esc(e.id) + '">' +
        UI.avatar(e, { size: 'sm' }) +
        '<div class="org-panel-emp-txt">' +
          '<b>' + U.esc(e.name) + '</b>' +
          (e.jobTitle ? '<small>' + U.esc(e.jobTitle) + '</small>' : '') +
        '</div>' +
      '</button>' +
      '<button class="icon-btn sm danger" type="button" data-org-unassign="' + U.esc(e.id) + '" title="إلغاء التعيين" data-mutate>' +
        UI.icon('x', 14) +
      '</button>' +
    '</div>';
  }

  global.Org = { render: render };
})(window);