/* utils.js — shared helpers. */
(function(global){
  'use strict';

  function fmt(n){
    return (Number(n)||0).toLocaleString('en-US',{maximumFractionDigits:2});
  }

  function uid(){
    return Date.now().toString(36) + Math.random().toString(36).slice(2,8);
  }

  function esc(s){
    return String(s==null?'':s).replace(/[&<>"']/g,function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }

  function $(id){ return document.getElementById(id); }

  function today(){
    return new Date().toISOString().slice(0,10);
  }

  function methodLabel(m){
    return m === 'bank' ? '🏦 تحويل بنكي' : '💵 نقدي';
  }

  function toast(msg, isErr){
    document.querySelectorAll('.toast').forEach(function(x){ x.remove(); });
    var el = document.createElement('div');
    el.className = 'toast' + (isErr ? ' err' : '');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function(){ el.remove(); }, 2800);
  }

  /* ---------- success popup (animated check) ---------- */
  function successPopup(msg){
    var existing = document.querySelector('.success-pop');
    if (existing) existing.remove();

    var el = document.createElement('div');
    el.className = 'success-pop';
    el.innerHTML =
      '<div class="sp-circle">' +
        '<svg viewBox="0 0 52 52" class="sp-check" aria-hidden="true">' +
          '<circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" stroke-width="2.5"/>' +
          '<path fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" d="M14 27 L23 36 L39 18"/>' +
        '</svg>' +
      '</div>' +
      '<div class="sp-msg">' + esc(msg || 'تم الحفظ') + '</div>';

    document.body.appendChild(el);
    // trigger animation next frame
    requestAnimationFrame(function(){ el.classList.add('show'); });
    setTimeout(function(){
      el.classList.remove('show');
      setTimeout(function(){ el.remove(); }, 320);
    }, 1500);
  }

  /* ---------- save indicator on buttons ---------- */
  function withBusy(btn, label, fn){
    if (!btn) return fn();
    var prev = btn.innerHTML;
    var dis = btn.disabled;
    btn.disabled = true;
    btn.classList.add('is-busy');
    btn.innerHTML = '<span class="spinner"></span>' + (label || 'جارٍ الحفظ…');
    var finish = function(){
      btn.disabled = dis;
      btn.classList.remove('is-busy');
      btn.innerHTML = prev;
    };
    var p;
    try { p = fn(); } catch(e){ finish(); throw e; }
    if (p && typeof p.then === 'function'){
      return p.then(function(r){ finish(); return r; },
                    function(e){ finish(); throw e; });
    }
    finish();
    return p;
  }

  /* ---------- count-up for stat numbers ---------- */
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
      var v = fromNum + (toNum - fromNum) * eased;
      el.textContent = fmt(Math.round(v));
      if (k < 1) requestAnimationFrame(step);
      else el.textContent = fmt(toNum);
    }
    requestAnimationFrame(step);
  }

  function flash(el){
    if (!el) return;
    el.classList.remove('flash');
    // force reflow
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

  global.Utils = {
    fmt: fmt,
    uid: uid,
    esc: esc,
    $: $,
    today: today,
    methodLabel: methodLabel,
    toast: toast,
    successPopup: successPopup,
    withBusy: withBusy,
    countUp: countUp,
    flash: flash,
    openModal: openModal,
    closeModal: closeModal
  };

})(window);