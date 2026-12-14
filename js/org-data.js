/* org-data.js — organizational structure definition (tree) + helper accessors. */
(function (global) {
  'use strict';

  /* Role structure:
   *   group   = a container (like "Senior Management")
   *   role    = a position that employees can be assigned to
   *   station = a kitchen station (has supervisor + workers)
   *
   * Each node:
   *   id        — stable string ID
   *   ar        — Arabic title
   *   en        — English title
   *   icon      — icon name from UI.ICONS
   *   type      — 'group' | 'role' | 'station'
   *   slots     — for 'station' or 'role' that has sub-slots: 'supervisor' + 'worker'
   *   children  — nested nodes
   */
  var TREE = [
    {
      id: 'senior',
      type: 'group',
      ar: 'الإدارة العليا',
      en: 'Senior Management',
      icon: 'award',
      children: [
        { id: 'accountant',   type: 'role', ar: 'المحاسب',           en: 'Accountant',         icon: 'receipt'   },
        { id: 'ops_manager',  type: 'role', ar: 'مدير التشغيل',      en: 'Operations Manager', icon: 'activity'  },
        { id: 'rest_manager', type: 'role', ar: 'مدير المطعم',       en: 'Restaurant Manager', icon: 'building'  }
      ]
    },
    {
      id: 'departments',
      type: 'group',
      ar: 'الأقسام',
      en: 'Departments',
      icon: 'layers',
      children: [
        { id: 'head_chef',   type: 'role', ar: 'رئيس الطهاة',                 en: 'Head Chef',                     icon: 'utensils'      },
        { id: 'hall_sup',    type: 'role', ar: 'مشرف الصالة',                 en: 'Hall Supervisor',               icon: 'users'         },
        { id: 'cashier_sup', type: 'role', ar: 'مشرف الكاشير والتوصيل',       en: 'Cashier & Delivery Supervisor', icon: 'cash'          },
        { id: 'storekeeper', type: 'role', ar: 'أمين المستودع',               en: 'Storekeeper',                   icon: 'folder'        },
        { id: 'maintenance', type: 'role', ar: 'مسؤول الصيانة',               en: 'Maintenance Officer',           icon: 'shield'        },
        { id: 'cleaners',    type: 'role', ar: 'العمالة والخدمات',            en: 'Cleaners & Support',            icon: 'users-plus'    }
      ]
    },
    {
      id: 'kitchen',
      type: 'group',
      ar: 'محطات المطبخ',
      en: 'Kitchen Stations',
      icon: 'utensils',
      children: [
        {
          id: 'station_grill',
          type: 'station',
          ar: 'الشواية',
          en: 'Grill',
          icon: 'utensils',
          slots: [
            { id: 'supervisor', ar: 'مشرف الشواية',  en: 'Grill Supervisor',  icon: 'award' },
            { id: 'worker',     ar: 'عمال الشواية',  en: 'Grill Workers',     icon: 'users' }
          ]
        },
        {
          id: 'station_butchery',
          type: 'station',
          ar: 'الجزارة',
          en: 'Butchery',
          icon: 'utensils',
          slots: [
            { id: 'supervisor', ar: 'مشرف الجزارة',  en: 'Butchery Supervisor', icon: 'award' },
            { id: 'worker',     ar: 'عمال الجزارة',  en: 'Butchery Workers',    icon: 'users' }
          ]
        },
        {
          id: 'station_appetizers',
          type: 'station',
          ar: 'المقبلات',
          en: 'Appetizers',
          icon: 'utensils',
          slots: [
            { id: 'supervisor', ar: 'مشرف المقبلات', en: 'Appetizers Supervisor', icon: 'award' },
            { id: 'worker',     ar: 'عمال المقبلات', en: 'Appetizers Workers',    icon: 'users' }
          ]
        },
        {
          id: 'station_oven',
          type: 'station',
          ar: 'الفرن',
          en: 'Oven',
          icon: 'utensils',
          slots: [
            { id: 'supervisor', ar: 'مشرف الفرن',  en: 'Oven Supervisor',  icon: 'award' },
            { id: 'worker',     ar: 'عمال الفرن',   en: 'Oven Workers',     icon: 'users' }
          ]
        }
      ]
    }
  ];

  /* Flat map: role key → { ar, en, icon, group, station, slot }
   * role key = roleId  (for 'role' type)
   *          = stationId + ':' + slotId  (for 'station' type)
   * Example: 'accountant', 'station_grill:supervisor', 'station_grill:worker'
   */
  var FLAT = {};

  function walk(node, groupId, stationId) {
    var g = node.type === 'group' ? node.id : groupId;
    var s = node.type === 'station' ? node.id : stationId;

    if (node.type === 'role') {
      FLAT[node.id] = {
        key: node.id,
        ar: node.ar,
        en: node.en,
        icon: node.icon,
        group: g,
        station: null,
        slot: null
      };
    }
    if (node.type === 'station' && Array.isArray(node.slots)) {
      node.slots.forEach(function (sl) {
        var k = node.id + ':' + sl.id;
        FLAT[k] = {
          key: k,
          ar: sl.ar,
          en: sl.en,
          icon: sl.icon,
          group: g,
          station: node.id,
          stationAr: node.ar,
          stationEn: node.en,
          slot: sl.id
        };
      });
    }
    if (Array.isArray(node.children)) {
      node.children.forEach(function (c) { walk(c, g, s); });
    }
  }
  TREE.forEach(function (n) { walk(n, null, null); });

  function listRoleKeys() {
    return Object.keys(FLAT);
  }

  function roleInfo(key) {
    return FLAT[key] || null;
  }

  function roleLabel(key, lang) {
    var r = FLAT[key];
    if (!r) return '';
    return lang === 'en' ? r.en : r.ar;
  }

  function roleLabelDual(key) {
    var r = FLAT[key];
    if (!r) return '';
    return r.ar + ' · ' + r.en;
  }

  function groupLabel(groupId) {
    for (var i = 0; i < TREE.length; i++) {
      if (TREE[i].id === groupId) {
        return { ar: TREE[i].ar, en: TREE[i].en, icon: TREE[i].icon };
      }
    }
    return null;
  }

  global.OrgData = {
    tree: TREE,
    flat: FLAT,
    roleInfo: roleInfo,
    roleLabel: roleLabel,
    roleLabelDual: roleLabelDual,
    groupLabel: groupLabel,
    listRoleKeys: listRoleKeys
  };
})(window);