/* i18n.js — Arabic language constants & labels. */
(function (global) {
  'use strict';

  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  var MONTHS_SHORT = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون',
    'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'];

  var DOWS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var DOWS_SHORT = ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];

  var DOC_TYPES = {
    id: { label: 'هوية / إقامة', icon: 'id-card', tone: 'brand' },
    passport: { label: 'جواز سفر', icon: 'book', tone: 'info' },
    contract: { label: 'عقد عمل', icon: 'file-text', tone: 'adv' },
    certificate: { label: 'شهادة', icon: 'award', tone: 'paid' },
    health: { label: 'شهادة صحية', icon: 'heart-pulse', tone: 'due' },
    insurance: { label: 'تأمين', icon: 'shield', tone: 'info' },
    other: { label: 'أخرى', icon: 'file', tone: 'neutral' }
  };

  var DOC_STATUS = {
    valid: { label: 'ساري', cls: 'valid' },
    expiring: { label: 'ينتهي قريباً', cls: 'expiring' },
    expired: { label: 'منتهي', cls: 'expired' },
    none: { label: 'بدون انتهاء', cls: 'none' }
  };

  var KIND = {
    checkin: { label: 'تأخير دخول', short: 'دخول', icon: 'clock' },
    checkout: { label: 'تأخير خروج', short: 'خروج', icon: 'clock' },
    absent: { label: 'غياب', short: 'غياب', icon: 'user-x' }
  };

  function monthName(m) { return MONTHS[m - 1] || ''; }
  function monthShort(m) { return MONTHS_SHORT[m - 1] || ''; }
  function dowName(d) { return DOWS[d] || ''; }
  function docType(t) { return DOC_TYPES[t] || DOC_TYPES.other; }
  function docTypeList() {
    return Object.keys(DOC_TYPES).map(function (k) { return { value: k, label: DOC_TYPES[k].label, icon: DOC_TYPES[k].icon }; });
  }
  function roleLabel(role) {
    return role === 'viewer' ? 'مشاهدة فقط' : role === 'admin' ? 'مدير النظام' : 'مستخدم';
  }
  function methodLabel(m) { return m === 'bank' ? 'تحويل بنكي' : 'نقدي'; }
  function methodIcon(m) { return m === 'bank' ? 'bank' : 'cash'; }
  function greeting(date) {
    var h = (date || new Date()).getHours();
    if (h < 5) return 'سهرة طيبة';
    if (h < 12) return 'صباح الخير';
    if (h < 17) return 'نهارك سعيد';
    return 'مساء الخير';
  }

  function plural(n, one, two, few, many) {
    n = Math.abs(Number(n) || 0);
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return many;
  }

  /* ---------- stop/resume labels ---------- */
  function statusLabel(active) {
    return active === false ? 'موقوف عن العمل' : 'على رأس العمل';
  }
  function stopActionLabel(action) {
    return action === 'stop' ? 'إيقاف عن العمل' : 'إعادة للعمل';
  }

  global.I18n = {
    months: MONTHS, monthsShort: MONTHS_SHORT, dows: DOWS, dowsShort: DOWS_SHORT,
    monthName: monthName, monthShort: monthShort, dowName: dowName,
    docTypes: DOC_TYPES, docType: docType, docTypeList: docTypeList, docStatus: DOC_STATUS,
    kinds: KIND, kind: function (k) { return KIND[k] || KIND.checkin; },
    roleLabel: roleLabel, methodLabel: methodLabel, methodIcon: methodIcon,
    greeting: greeting, plural: plural,
    statusLabel: statusLabel, stopActionLabel: stopActionLabel
  };
})(window);