/* utils.js — shared helpers. No dependencies. */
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
    const el = document.createElement('div');
    el.className = 'toast' + (isErr ? ' err' : '');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function(){ el.remove(); }, 2800);
  }

  function openModal(id){ $(id).classList.remove('hidden'); }
  function closeModal(id){ $(id).classList.add('hidden'); }

  // Expose on window.Utils so other files can use them
  global.Utils = {
    fmt: fmt,
    uid: uid,
    esc: esc,
    $: $,
    today: today,
    methodLabel: methodLabel,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal
  };

})(window);

/* utils.js — shared helpers. */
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

  var toastTimer = null;
  function toast(msg, isErr, duration){
    document.querySelectorAll('.toast').forEach(function(x){ x.remove(); });
    var el = document.createElement('div');
    el.className = 'toast' + (isErr ? ' err' : '');
    el.textContent = msg;
    document.body.appendChild(el);
    if(toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ el.remove(); }, duration || 2800);
  }

  function openModal(id){ $(id).classList.remove('hidden'); }
  function closeModal(id){ $(id).classList.add('hidden'); }

  // Load a proof image into an <img> with a loading indicator
  function loadProofImage(url, imgEl, loadingEl){
    if(!url){
      if(imgEl) imgEl.style.display = 'none';
      if(loadingEl){ loadingEl.textContent = 'لا توجد صورة'; loadingEl.style.display = 'block'; }
      return;
    }
    if(loadingEl){ loadingEl.textContent = '⏳ جاري تحميل الصورة…'; loadingEl.style.display = 'block'; }
    if(imgEl){ imgEl.style.display = 'none'; }
    var img = new Image();
    img.onload = function(){
      if(imgEl){ imgEl.src = url; imgEl.style.display = 'block'; }
      if(loadingEl) loadingEl.style.display = 'none';
    };
    img.onerror = function(){
      if(imgEl) imgEl.style.display = 'none';
      if(loadingEl){ loadingEl.textContent = '⚠️ فشل تحميل الصورة'; loadingEl.style.display = 'block'; }
    };
    img.src = url;
  }

  global.Utils = {
    fmt: fmt, uid: uid, esc: esc, $: $, today: today,
    methodLabel: methodLabel, toast: toast,
    openModal: openModal, closeModal: closeModal,
    loadProofImage: loadProofImage
  };

})(window);