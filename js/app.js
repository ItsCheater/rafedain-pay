/* app.js — boot file. */
(function(global){
  'use strict';

  var U = global.Utils;

  function render(){
    if(global.Employees && global.Employees.render) global.Employees.render();
  }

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

  async function boot(){
    installErrorCatcher();
    wireModalDismiss();

    global.Auth.wire();
    global.Employees.wire();
    global.Payments.wire();
    global.Attendance.wire();
    if (global.Meals) global.Meals.wire();
    global.Report.wire();

    var ok = await global.Storage.init();
    if(!ok) return;

    // Install viewer guard AFTER Storage is ready so isViewer() works
    U.installViewerGuard();

    var hadSession = global.Auth.autoLoginIfSessionExists();
    if(hadSession) render();

    console.log('✓ App booted from API. Employees:', global.Storage.getDB().employees.length);
  }

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  global.App = { render: render };

})(window);