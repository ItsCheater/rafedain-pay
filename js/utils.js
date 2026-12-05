/* utils.js — shared helpers, save popup, viewer guard. */
(function(global){
  'use strict';

  function fmt(n){ return (Number(n)||0).toLocaleString('en-US',{maximumFractionDigits:2}); }
  function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
  function esc(s){
    return String(s==null?'':s).replace(/[&<>"']/g,function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function $(id){ return document.getElementById(id); }
  function today(){ return new Date().toISOString().slice(0,10); }
  function methodLabel(m){ return m === 'bank' ? '🏦 تحويل بنكي' : '💵 نقدي'; }

  function toast(msg, isErr){
    document.querySelectorAll('.toast').forEach(function(x){ x.remove(); });
    var el = document.createElement('div');
    el.className = 'toast' + (isErr ? ' err' : '');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function(){ el.remove(); }, 2800);
  }

  /* ---------- SAVE POPUP ---------- */
  var savePopupEl = null;
  function getSavePopup(){
    if (savePopupEl) return savePopupEl;
    savePopupEl = document.createElement('div');
    savePopupEl.className = 'save-pop';
    savePopupEl.innerHTML =
      '<div class="sp-card">' +
        '<div class="sp-stage-loading">' +
          '<div class="sp-ring"></div>' +
          '<div class="sp-label">جارٍ الحفظ…</div>' +
        '</div>' +
        '<div class="sp-stage-done">' +
          '<div class="sp-circle">' +
            '<svg viewBox="0 0 52 52" class="sp-check" aria-hidden="true">' +
              '<circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" stroke-width="2.5"/>' +
              '<path fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" d="M14 27 L23 36 L39 18"/>' +
            '</svg>' +
          '</div>' +
          '<div class="sp-label sp-label-done">تم الحفظ بنجاح</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(savePopupEl);
    return savePopupEl;
  }

  function showLoading(){
    var el = getSavePopup();
    el.classList.remove('done');
    el.classList.add('show');
    el.querySelector('.sp-label-done').textContent = 'تم الحفظ بنجاح';
    return el;
  }
  function showDone(msg){
    var el = getSavePopup();
    if (msg) el.querySelector('.sp-label-done').textContent = msg;
    el.classList.add('done');
    return new Promise(function(resolve){
      setTimeout(function(){
        el.classList.remove('show');
        setTimeout(function(){ el.classList.remove('done'); resolve(); }, 260);
      }, 1200);
    });
  }

  async function withSaveFeedback(msg, fn){
    showLoading();
    try {
      var r = await fn();
      await showDone(msg || 'تم الحفظ بنجاح');
      return r;
    } catch (e) {
      var el = getSavePopup();
      el.classList.remove('show');
      el.classList.remove('done');
      toast('فشل الحفظ: ' + (e && e.message ? e.message : 'خطأ'), true);
      throw e;
    }
  }

  /* ---------- BLOCKED POPUP (viewer) ---------- */
  var blockedEl = null;
  function getBlockedPopup(){
    if (blockedEl) return blockedEl;
    blockedEl = document.createElement('div');
    blockedEl.className = 'blocked-pop';
    blockedEl.innerHTML =
      '<div class="bp-card">' +
        '<div class="bp-circle">' +
          '<svg viewBox="0 0 52 52" class="bp-x" aria-hidden="true">' +
            '<circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" stroke-width="2.5"/>' +
            '<path fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" d="M16 16 L36 36 M36 16 L16 36"/>' +
          '</svg>' +
        '</div>' +
        '<div class="bp-label">لا يمكنك تعديل هذه الصفحة</div>' +
      '</div>';
    document.body.appendChild(blockedEl);
    return blockedEl;
  }
  function blockedPopup(){
    var el = getBlockedPopup();
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    // shake card
    var card = el.querySelector('.bp-card');
    if (card) {
      card.classList.remove('shake');
      void card.offsetWidth;
      card.classList.add('shake');
    }
    setTimeout(function(){ el.classList.remove('show'); }, 1600);
  }

  function withBusy(btn, label, fn){
    if (!btn) return fn();
    var prev = btn.innerHTML;
    var dis = btn.disabled;
    btn.disabled = true;
    btn.classList.add('is-busy');
    btn.innerHTML = '<span class="spinner"></span>' + (label || 'جارٍ…');
    var finish = function(){
      btn.disabled = dis;
      btn.classList.remove('is-busy');
      btn.innerHTML = prev;
    };
    var p;
    try { p = fn(); } catch(e){ finish(); throw e; }
    if (p && typeof p.then === 'function'){
      return p.then(function(r){ finish(); return r; }, function(e){ finish(); throw e; });
    }
    finish();
    return p;
  }

  function countUp(el, to){
    if (!el) return;
    var toNum = Number(to) || 0;
    var fromNum = Number(String(el.textContent).replace(/,/g,'')) || 0;
    if (fromNum === toNum){ el.textContent = fmt(toNum); return; }
    var start = performance.now();
    var dur = 480;
    function step(t){
      var k = Math.min(1, (t - start) / dur);
      var eased = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(fromNum + (toNum - fromNum) * eased));
      if (k < 1) requestAnimationFrame(step);
      else el.textContent = fmt(toNum);
    }
    requestAnimationFrame(step);
  }

  function flash(el){
    if (!el) return;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    setTimeout(function(){ el.classList.remove('flash'); }, 1200);
  }

  function openModal(id){
    var m = $(id);
    if (!m) return;
    m.classList.remove('hidden');
    requestAnimationFrame(function(){ m.classList.add('open'); });
  }
  function closeModal(id){
    var m = $(id);
    if (!m) return;
    m.classList.remove('open');
    setTimeout(function(){ m.classList.add('hidden'); }, 180);
  }

  function successPopup(msg){
    showLoading();
    setTimeout(function(){ showDone(msg || 'تم الحفظ بنجاح'); }, 100);
  }

  /* ---------- viewer guard: intercept clicks globally ----------
   * Any element (button) with data-* mutation attributes, or that is inside an
   * action area, gets blocked when the current user is a viewer.
   * We check at click time so it works with dynamically rendered buttons. */
  var MUTATION_ATTRS = [
    'data-add-due','data-edit-due','data-del-due','data-edit-emp','data-del-emp',
    'data-add-meal','data-del-meal','data-add-adv','data-del-adv','data-del-pay',
    'data-pay','data-add-emp-btn','data-save-emp-btn','data-save-due-btn',
    'data-confirm-pay-btn','data-confirm-adv-btn','data-confirm-meal-btn',
    'data-fp-save-violation','data-fp-remove-violation','data-del-confirm-btn',
    'data-save-violation','data-remove-violation'
  ];
  var MUTATION_IDS = [
    'addEmpBtn','saveEmpBtn','saveDueBtn','confirmPayBtn','confirmAdvBtn',
    'confirmMealBtn','fpSaveViolation','fpRemoveViolation','delConfirmBtn',
    'delCancelBtn'
  ];

  function isMutationTarget(el){
    if (!el) return false;
    // walk up to find button
    var node = el;
    for (var i=0; i<5 && node; i++){
      if (node.tagName === 'BUTTON'){
        if (node.id && MUTATION_IDS.indexOf(node.id) >= 0) return true;
        for (var j=0; j<MUTATION_ATTRS.length; j++){
          if (node.hasAttribute(MUTATION_ATTRS[j])) return true;
        }
        // buttons inside .emp-foot .actions, .month-row .acts, .modal-foot are all mutations
        if (node.closest && (
          node.closest('.emp-foot .actions') ||
          node.closest('.month-row .acts') ||
          node.closest('.modal-foot') ||
          node.closest('.fp-wrap')
        )) return true;
      }
      node = node.parentElement;
    }
    return false;
  }

  function installViewerGuard(){
    if (!global.Storage || typeof global.Storage.isViewer !== 'function') return;
    document.addEventListener('click', function(e){
      if (!global.Storage.isViewer()) return;
      var el = e.target;
      if (!el) return;
      if (isMutationTarget(el)){
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        blockedPopup();
      }
    }, true); // capture phase so it blocks before handlers
  }

  global.Utils = {
    fmt: fmt, uid: uid, esc: esc, $: $, today: today,
    methodLabel: methodLabel, toast: toast,
    successPopup: successPopup,
    blockedPopup: blockedPopup,
    withSaveFeedback: withSaveFeedback,
    withBusy: withBusy,
    countUp: countUp, flash: flash,
    openModal: openModal, closeModal: closeModal,
    installViewerGuard: installViewerGuard
  };

})(window);