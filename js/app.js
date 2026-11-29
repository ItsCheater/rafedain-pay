/* app.js — boot file. Wires everything together.
 * Depends on: ALL previous modules.
 * Exposes: App.render() (used by Auth after login). */
(function(global){
  'use strict';

  var U = global.Utils;

  /* ---------- shared render entry point ---------- */
  function render(){
    if(global.Employees && global.Employees.render) global.Employees.render();
  }

  /* ---------- global error trap (shows the red overlay) ---------- */
  function installErrorCatcher(){
    window.onerror = function(msg, url, line, col, err){
      var box = document.getElementById('jsError');
      var txt = document.getElementById('jsErrorText');
      if(box && txt){
        box.style.display = 'block';
        txt.textContent = 'Message: ' + msg + '\nLine: ' + line + ':' + col +
          (err && err.stack ? '\n\nStack:\n' + err.stack : '');
      }
      console.error('APP ERROR:', msg, 'at', line + ':' + col, err);
      return false;
    };
  }

  /* ---------- backdrop + Escape close for all modals ---------- */
  function wireModalDismiss(){
    document.querySelectorAll('[data-close]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var id = btn.getAttribute('data-close');
        if(id === 'deleteModal'){
          if(global.Payments) global.Payments.closeDelConfirm();
        } else {
          U.closeModal(id);
        }
      });
    });

    document.querySelectorAll('.overlay').forEach(function(ov){
      ov.addEventListener('click', function(e){
        if(e.target === ov && ov.id !== 'deleteModal') ov.classList.add('hidden');
      });
    });

    document.addEventListener('keydown', function(e){
      if(e.key === 'Escape'){
        document.querySelectorAll('.overlay:not(.hidden)').forEach(function(ov){
          if(ov.id === 'deleteModal'){
            if(global.Payments) global.Payments.closeDelConfirm();
          } else {
            ov.classList.add('hidden');
          }
        });
      }
    });
  }

  /* ---------- boot ---------- */
  function boot(){
    installErrorCatcher();
    wireModalDismiss();

    // Wire each module
    global.Auth.wire();
    global.Employees.wire();
    global.Payments.wire();
    global.Attendance.wire();
    global.Report.wire();

    // If a session already exists, skip the login screen
    var hadSession = global.Auth.autoLoginIfSessionExists();
    if(hadSession) render();

    console.log('✓ App booted. Modules:', Object.keys({
      Utils: !!global.Utils,
      I18n: !!global.I18n,
      Storage: !!global.Storage,
      Calc: !!global.Calc,
      Auth: !!global.Auth,
      Employees: !!global.Employees,
      Payments: !!global.Payments,
      Attendance: !!global.Attendance,
      Report: !!global.Report
    }).join(', '));
  }

  // Wait for DOM to be ready (scripts at end of body, but be safe)
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  global.App = { render: render };

})(window);