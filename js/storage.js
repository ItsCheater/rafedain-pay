/* storage.js — Cloudflare Worker API client. */
(function(global){
  'use strict';

  var API_BASE = 'https://rafedain-api.malkyousaf29.workers.dev';
  var SESSION_KEY = 'rafedain_session_user';

  var DB = { users: [], employees: [] };
  var ready = false;

  function getSessionUsername(){
    try { return localStorage.getItem(SESSION_KEY) || null; } catch(e){ return null; }
  }
  function setSessionUsername(username){
    try {
      if(username) localStorage.setItem(SESSION_KEY, username);
      else localStorage.removeItem(SESSION_KEY);
    } catch(e){}
  }

  async function loadFromServer(){
    var res = await fetch(API_BASE + '/api/read', { cache: 'no-store' });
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

  /* ---------- persist with dedupe + awaitable promise ---------- */
  var pendingTimer = null;
  var pendingResolvers = [];
  var pendingPromise = null;
  var inFlight = false;

  function persist(){
    if (pendingTimer) clearTimeout(pendingTimer);
    if (!pendingPromise){
      pendingPromise = new Promise(function(resolve){ pendingResolvers.push(resolve); });
    } else {
      pendingPromise = pendingPromise.then(function(){ return new Promise(function(resolve){
        pendingResolvers.push(resolve);
      }); });
    }
    var myPromise = pendingPromise;

    pendingTimer = setTimeout(async function(){
      pendingTimer = null;
      // if a write is already in-flight, wait then try again
      while (inFlight){
        await new Promise(function(r){ setTimeout(r, 50); });
      }
      inFlight = true;
      try {
        await saveToServer();
      } catch(err) {
        console.error('persist failed:', err);
        if (global.Utils && global.Utils.toast){
          global.Utils.toast('فشل حفظ البيانات — تحقق من الاتصال', true);
        }
      } finally {
        inFlight = false;
        var resolvers = pendingResolvers;
        pendingResolvers = [];
        pendingPromise = null;
        resolvers.forEach(function(r){ r(); });
      }
    }, 120);

    return myPromise;
  }

  async function persistNow(){
    while (inFlight){
      await new Promise(function(r){ setTimeout(r, 50); });
    }
    inFlight = true;
    try { await saveToServer(); }
    finally { inFlight = false; }
  }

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
    try {
      await loadFromServer();
      return true;
    } catch(e) {
      console.error('Storage init failed:', e);
      if(global.Utils && global.Utils.toast){
        global.Utils.toast('فشل الاتصال بالخادم — تحقق من الشبكة', true);
      }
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

  /* ---------- proof upload ---------- */
  async function uploadProof(blobOrDataUrl){
    var proofId = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,8);

    if (blobOrDataUrl instanceof Blob){
      var fd = new FormData();
      fd.append('proofId', proofId);
      fd.append('file', blobOrDataUrl, proofId + '.jpg');
      var res = await fetch(API_BASE + '/api/upload', { method: 'POST', body: fd });
      if(!res.ok){
        var msg = '';
        try { var j = await res.json(); msg = j.error || JSON.stringify(j); } catch(e){}
        throw new Error('Upload failed: ' + res.status + ' ' + msg);
      }
      return proofId;
    }

    // legacy dataURL fallback
    var res2 = await fetch(API_BASE + '/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proofId: proofId, data: blobOrDataUrl })
    });
    if(!res2.ok) throw new Error('Upload failed: ' + res2.status);
    return proofId;
  }
  function proofUrl(proofId){
    return API_BASE + '/api/proof/' + proofId;
  }

  global.Storage = {
    uploadProof: uploadProof,
    proofUrl: proofUrl,
    init: init,
    getDB: getDB,
    setDB: setDB,
    persist: persist,
    persistNow: persistNow,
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