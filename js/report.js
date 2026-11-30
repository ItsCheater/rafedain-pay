/* report.js — employee statement modal. */
(function(global){
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;

  function openReport(){
    var DB = S.getDB();
    var sel = U.$('reportEmpSelect');

    sel.innerHTML = DB.employees.map(function(e){
      return '<option value="' + e.id + '">' + U.esc(e.name) + '</option>';
    }).join('');

    if(!DB.employees.length){
      U.$('reportContent').innerHTML = '<div class="empty">لا يوجد موظفون</div>';
    } else {
      sel.value = DB.employees[0].id;
      renderReport(DB.employees[0].id);
    }
    U.openModal('reportModal');
  }

  function renderReport(empId){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp){ U.$('reportContent').innerHTML = ''; return; }

    var tt = Calc.empTotals(emp);

    var html = '<div class="rep-totals">' +
      '<div class="box"><div class="k">المستحقات</div><div class="v">' + U.fmt(tt.totalDues) + '</div></div>' +
      '<div class="box"><div class="k">المدفوع</div><div class="v">' + U.fmt(tt.totalPaid) + '</div></div>' +
      '<div class="box"><div class="k">السلف</div><div class="v">' + U.fmt(tt.totalAdv) + '</div></div>' +
      '<div class="box"><div class="k">المتبقي</div><div class="v" style="color:var(--accent)">' +
        U.fmt(tt.remaining) + '</div></div>' +
      '</div>';

    html += '<div class="rep-section"><h3>الأشهر</h3><table class="rep-table">' +
      '<thead><tr>' +
        '<th>الشهر</th><th class="r">الراتب</th><th class="r">المدفوع</th>' +
        '<th class="r">السلف</th><th class="r">بصمة</th><th class="r">وجبات</th><th class="r">المتبقي</th>' +
      '</tr></thead><tbody>';

    var sorted = emp.dues.slice().sort(function(a,b){
      if(b.year !== a.year) return b.year - a.year;
      return b.month - a.month;
    });

    for(var i=0; i<sorted.length; i++){
      var d = sorted[i];
      html += '<tr>' +
        '<td>' + U.esc(I.monthName(d.month)) + ' ' + d.year + '</td>' +
        '<td class="r">' + U.fmt(d.amount) + '</td>' +
        '<td class="r">' + U.fmt(d.paidAmount||0) + '</td>' +
        '<td class="r">' + U.fmt(Calc.advSum(d)) + '</td>' +
        '<td class="r" style="color:var(--red)">' + U.fmt(Calc.rebateSum(d)) + '</td>' +
        '<td class="r" style="color:var(--red)">' + U.fmt(Calc.mealSum(d)) + '</td>' +
        '<td class="r"><b>' + U.fmt(Calc.dueRem(d)) + '</b></td>' +
        '</tr>';
    }
    html += '</tbody></table></div>';

    U.$('reportContent').innerHTML = html;
  }

  function wire(){
    U.$('reportBtn').addEventListener('click', openReport);
    U.$('reportEmpSelect').addEventListener('change', function(){
      renderReport(this.value);
    });
  }

  global.Report = {
    wire: wire,
    openReport: openReport
  };

})(window);

/* report.js — employee statement modal. */
(function(global){
  'use strict';

  var U = global.Utils;
  var I = global.I18n;
  var S = global.Storage;

  function openReport(){
    var DB = S.getDB();
    var sel = U.$('reportEmpSelect');
    sel.innerHTML = DB.employees.map(function(e){
      return '<option value="' + e.id + '">' + U.esc(e.name) + '</option>';
    }).join('');
    if(!DB.employees.length){
      U.$('reportContent').innerHTML = '<div class="empty">لا يوجد موظفون</div>';
    } else {
      sel.value = DB.employees[0].id;
      renderReport(DB.employees[0].id);
    }
    U.openModal('reportModal');
  }

  function renderReport(empId){
    var DB = S.getDB();
    var emp = DB.employees.find(function(x){ return x.id === empId; });
    if(!emp){ U.$('reportContent').innerHTML = ''; return; }
    var tt = Calc.empTotals(emp);

    var html = '<div class="rep-totals">' +
      '<div class="box"><div class="k">المستحقات</div><div class="v">' + U.fmt(tt.totalDues) + '</div></div>' +
      '<div class="box"><div class="k">المدفوع</div><div class="v">' + U.fmt(tt.totalPaid) + '</div></div>' +
      '<div class="box"><div class="k">السلف</div><div class="v">' + U.fmt(tt.totalAdv) + '</div></div>' +
      '<div class="box"><div class="k">المتبقي</div><div class="v" style="color:var(--accent)">' +
        U.fmt(tt.remaining) + '</div></div>' +
      '</div>';

    html += '<div class="rep-section"><h3>الأشهر</h3><table class="rep-table">' +
      '<thead><tr>' +
        '<th>الشهر</th><th class="r">الراتب</th><th class="r">المدفوع</th>' +
        '<th class="r">السلف</th><th class="r">بصمة</th><th class="r">وجبات</th>' +
        '<th class="r">خصومات</th><th class="r">المتبقي</th>' +
      '</tr></thead><tbody>';

    var sorted = emp.dues.slice().sort(function(a,b){
      if(b.year !== a.year) return b.year - a.year;
      return b.month - a.month;
    });

    for(var i=0; i<sorted.length; i++){
      var d = sorted[i];
      html += '<tr>' +
        '<td>' + U.esc(I.monthName(d.month)) + ' ' + d.year + '</td>' +
        '<td class="r">' + U.fmt(d.amount) + '</td>' +
        '<td class="r">' + U.fmt(d.paidAmount||0) + '</td>' +
        '<td class="r">' + U.fmt(Calc.advSum(d)) + '</td>' +
        '<td class="r" style="color:var(--red)">' + U.fmt(Calc.rebateSum(d)) + '</td>' +
        '<td class="r" style="color:var(--red)">' + U.fmt(Calc.mealSum(d)) + '</td>' +
        '<td class="r" style="color:var(--red)">' + U.fmt(Calc.deductionSum(d)) + '</td>' +
        '<td class="r"><b>' + U.fmt(Calc.dueRem(d)) + '</b></td>' +
        '</tr>';
    }
    html += '</tbody></table></div>';

    U.$('reportContent').innerHTML = html;
  }

  function wire(){
    U.$('reportBtn').addEventListener('click', openReport);
    U.$('reportEmpSelect').addEventListener('change', function(){
      renderReport(this.value);
    });
  }

  global.Report = { wire: wire, openReport: openReport };

})(window);