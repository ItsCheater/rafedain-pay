/* storage.js — talks to the Cloudflare Worker API instead of localStorage.
 * Depends on: Utils. Exposes: Storage.getDB/setDB/persist/currentUser/...
 * Session ("who is logged in") is stored per-device in localStorage, NOT in the DB. */
(function(global){
  'use strict';

  var API_BASE = 'https://rafedain-api.malkyousaf29.workers.dev';
  var SESSION_KEY = 'rafedain_session_user';

  // in-memory cache of the DB. Loaded once at boot, updated on every write.
  var DB = { users: [], employees: [] };
  var ready = false;

  // ---- session (per-device) ----
  function getSessionUsername(){
    try { return localStorage.getItem(SESSION_KEY) || null; } catch(e){ return null; }
  }
  function setSessionUsername(username){
    try {
      if(username) localStorage.setItem(SESSION_KEY, username);
      else localStorage.removeItem(SESSION_KEY);
    } catch(e){}
  }

  // ---- core: load from server ----
  async function loadFromServer(){
    var res = await fetch(API_BASE + '/api/read');
    if(!res.ok){
      throw new Error('API read failed: ' + res.status);
    }
    var data = await res.json();
    if(!data || !Array.isArray(data.users)){
      throw new Error('API returned invalid data');
    }
    DB = data;
    // drop legacy shared currentUser from the DB if present
    if('currentUser' in DB) delete DB.currentUser;
    ready = true;
    return DB;
  }

  // ---- core: save to server ----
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

  // ---- sync persist that queues writes (debounced) ----
  var pendingTimer = null;
  var pendingPromise = null;
  function persist(){
    if(pendingTimer) clearTimeout(pendingTimer);
    pendingPromise = new Promise(function(resolve){
      pendingTimer = setTimeout(function(){
        saveToServer().then(resolve).catch(function(err){
          console.error('persist failed:', err);
          if(global.Utils && global.Utils.toast){
            global.Utils.toast('فشل حفظ البيانات — تحقق من الاتصال', true);
          }
          resolve();
        });
      }, 250);
    });
    return pendingPromise;
  }

  // ---- API-compatible getters (unchanged signature) ----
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
  function currentUsername(){
    return getSessionUsername();
  }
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

  // ---- init: called once before the app boots ----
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

  // flush on page unload so we don't lose the last write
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

  async function uploadProof(base64DataUrl){
    var proofId = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,8);

    var lastErr = null;
    for(var attempt = 1; attempt <= 3; attempt++){
      try {
        var res = await fetch(API_BASE + '/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ proofId: proofId, data: base64DataUrl })
        });

        if(res.ok){
          var j = await res.json();
          if(j.ok){
            // verify it landed
            try {
              var check = await fetch(API_BASE + '/api/proof/' + proofId);
              if(check.ok){
                console.log('✓ Upload verified:', proofId);
                return proofId;
              }
              throw new Error('verify status ' + check.status);
            } catch(ve){
              lastErr = ve;
            }
          } else {
            lastErr = new Error('server not ok');
          }
        } else {
          var txt = await res.text();
          lastErr = new Error(res.status + ' ' + txt.slice(0, 200));
          if(res.status >= 400 && res.status < 500) break;
        }
      } catch(err){
        lastErr = err;
      }
      if(attempt < 3) await new Promise(function(r){ setTimeout(r, 500 * attempt); });
    }
    throw new Error('Upload failed after 3 attempts: ' + (lastErr ? lastErr.message : 'unknown'));
  }

  global.Storage = {
    uploadProof: uploadProof,
    proofUrl: proofUrl,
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