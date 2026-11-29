/* storage.js — talks to the Cloudflare Worker API instead of localStorage.
 * Depends on: Utils. Exposes: Storage.getDB/setDB/persist/currentUser/... 
 * The rest of the app calls the SAME methods as before — no other file changes. */
(function(global){
  'use strict';

  var API_BASE = 'https://rafedain-api.malkyousaf29.workers.dev';

  // in-memory cache of the DB. Loaded once at boot, updated on every write.
  var DB = { users: [], employees: [], currentUser: null };
  var ready = false;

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
  pendingPromise = new Promise(function(resolve, reject){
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
    for(var i=0;i<DB.users.length;i++){
      if(DB.users[i].username === DB.currentUser) return DB.users[i];
    }
    return null;
  }
  function currentUserDisplay(){
    var u = currentUser();
    return u ? u.display : (DB.currentUser || '');
  }
  function userDisplay(username){
    for(var i=0;i<DB.users.length;i++){
      if(DB.users[i].username === username) return DB.users[i].display;
    }
    return username;
  }
  function reset(){
    // not really needed with server storage, but kept for compatibility
    DB = { users: [], employees: [], currentUser: null };
    return persist();
  }

  // ---- init: called once before the app boots ----
  async function init(){
    try {
      await loadFromServer();
      return true;
    } catch(e) {
      console.error('Storage init failed:', e);
      // show a toast so the user knows something is wrong
      if(global.Utils && global.Utils.toast){
        global.Utils.toast('فشل الاتصال بالخادم — تحقق من الشبكة', true);
      }
      return false;
    }
  }

  // flush on page unload so we don't lose the last write
  window.addEventListener('beforeunload', function(){
    if(pendingTimer && saveToServer){
      // best-effort sync flush (browsers may not await this)
      try { navigator.sendBeacon(API_BASE + '/api/write', JSON.stringify(DB)); } catch(e){}
    }
  });

  global.Storage = {
    uploadProof: uploadProof,
    proofUrl: proofUrl,
    init: init,
    getDB: getDB,
    setDB: setDB,
    persist: persist,
    currentUser: currentUser,
    currentUserDisplay: currentUserDisplay,
    userDisplay: userDisplay,
    reset: reset,
    isReady: function(){ return ready; }
  };

})(window);

  // Upload a base64 image, return a short proofId.
  // Then store that proofId in the DB instead of the raw base64.
  async function uploadProof(base64DataUrl){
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

  // Build a URL that returns the base64 image for a given proofId
  function proofUrl(proofId){
    return API_BASE + '/api/proof/' + proofId;
  }