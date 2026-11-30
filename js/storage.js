/* storage.js — talks to the Cloudflare Worker API.
 * Per-device session in localStorage. Compresses images before upload. */
(function(global){
  'use strict';

  var API_BASE = 'https://rafedain-api.malkyousaf29.workers.dev';
  var SESSION_KEY = 'rafedain_session_user';

  var DB = { users: [], employees: [] };
  var ready = false;

  // ---- session ----
  function getSessionUsername(){
    try { return localStorage.getItem(SESSION_KEY) || null; } catch(e){ return null; }
  }
  function setSessionUsername(username){
    try {
      if(username) localStorage.setItem(SESSION_KEY, username);
      else localStorage.removeItem(SESSION_KEY);
    } catch(e){}
  }

  // ---- load / save ----
  async function loadFromServer(){
    var res = await fetch(API_BASE + '/api/read');
    if(!res.ok) throw new Error('API read failed: ' + res.status);
    var data = await res.json();
    if(!data || !Array.isArray(data.users)) throw new Error('API returned invalid data');
    DB = data;
    if('currentUser' in DB) delete DB.currentUser;
    ready = true;
    return DB;
  }

  async function saveToServer(){
    var res = await fetch(API_BASE + '/api/write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(DB)
    });
    if(!res.ok){
      var msg = '';
      try { var j = await res.json(); msg = j.error || ''; } catch(e){}
      throw new Error('API write failed: ' + res.status + ' ' + msg);
    }
  }

  var pendingTimer = null;
  var pendingPromise = null;
  function persist(){
    if(pendingTimer) clearTimeout(pendingTimer);
    pendingPromise = new Promise(function(resolve){
      pendingTimer = setTimeout(function(){
        saveToServer().then(resolve).catch(function(err){
          console.error('persist failed:', err);
          if(global.Utils) global.Utils.toast('فشل حفظ البيانات — تحقق من الاتصال', true);
          resolve();
        });
      }, 250);
    });
    return pendingPromise;
  }

  // ---- getters ----
  function getDB(){ return DB; }
  function setDB(newDB){ DB = newDB; return persist(); }
  function currentUser(){
    var name = getSessionUsername();
    if(!name) return null;
    for(var i=0;i<DB.users.length;i++){
      if(DB.users[i].username === name) return DB.users[i];
    }
    return null;
  }
  function currentUsername(){ return getSessionUsername(); }
  function currentUserDisplay(){
    var u = currentUser();
    return u ? u.display : (getSessionUsername() || '');
  }
  function userDisplay(username){
    for(var i=0;i<DB.users.length;i++){
      if(DB.users[i].username === username) return DB.users[i].display;
    }
    return username;
  }
  function reset(){
    DB = { users: [], employees: [] };
    return persist();
  }

  async function init(){
    try { await loadFromServer(); return true; }
    catch(e){
      console.error('Storage init failed:', e);
      if(global.Utils) global.Utils.toast('فشل الاتصال بالخادم — تحقق من الشبكة', true);
      return false;
    }
  }

  window.addEventListener('beforeunload', function(){
    if(pendingTimer && saveToServer){
      try {
        var payload = JSON.stringify(DB);
        if(navigator.sendBeacon){
          navigator.sendBeacon(API_BASE + '/api/write',
            new Blob([payload], { type: 'application/json' }));
        }
      } catch(e){}
    }
  });

  // ---- image compression ----
  // maxWidth: longest side in px. quality: 0-1 JPEG quality.
  function compressImage(dataUrl, maxWidth, quality){
    maxWidth = maxWidth || 1400;
    quality = quality || 0.78;
    return new Promise(function(resolve){
      // already small? skip
      if(dataUrl.length < 400 * 1024) return resolve(dataUrl);

      var img = new Image();
      img.onload = function(){
        try {
          var scale = Math.min(1, maxWidth / img.width, maxWidth / img.height);
          var w = Math.round(img.width * scale);
          var h = Math.round(img.height * scale);
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          // white background (in case source has transparency)
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch(e) {
          console.warn('compress failed, using original:', e);
          resolve(dataUrl);
        }
      };
      img.onerror = function(){ resolve(dataUrl); };
      img.src = dataUrl;
    });
  }

  // ---- proof upload / fetch ----
  async function uploadProof(base64DataUrl){
    // compress first
    try {
      base64DataUrl = await compressImage(base64DataUrl);
    } catch(e){
      console.warn('compression failed, uploading original');
    }

    var proofId = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,8);
    var res = await fetch(API_BASE + '/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proofId: proofId, data: base64DataUrl })
    });
    if(!res.ok){
      var msg = '';
      try { var j = await res.json(); msg = j.error || JSON.stringify(j); } catch(e){}
      throw new Error('Upload failed: ' + res.status + ' ' + msg);
    }
    return proofId;
  }

  function proofUrl(proofId){
    return API_BASE + '/api/proof/' + proofId;
  }

  global.Storage = {
    uploadProof: uploadProof,
    proofUrl: proofUrl,
    compressImage: compressImage,
    init: init,
    getDB: getDB,
    setDB: setDB,
    persist: persist,
    currentUser: currentUser,
    currentUsername: currentUsername,
    currentUserDisplay: currentUserDisplay,
    userDisplay: userDisplay,
    setSession: setSessionUsername,
    getSession: getSessionUsername,
    reset: reset,
    isReady: function(){ return ready; }
  };

})(window);