/* i18n.js — month names and small labels. Depends on: none. */
(function(global){
  'use strict';

  var MONTHS_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو',
                   'يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

  var DOWS_AR = ['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];

  function monthName(m){
    return MONTHS_AR[m-1] || '';
  }

  global.I18n = {
    months: MONTHS_AR,
    dows: DOWS_AR,
    monthName: monthName
  };

})(window);