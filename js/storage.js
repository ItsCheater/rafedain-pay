/* storage.js — the ONLY file that touches localStorage.
 * Later, to move to Cloudflare Worker or Supabase, replace the body of
 * load() and persist() with fetch() calls. Nothing else in the app changes.
 * Depends on: Utils (uid only). */
(function(global){
  'use strict';

  var LS_KEY = 'rr_data_v9';

  function seedData(){
    return {
      users: [
        {username:'malek',        password:'202250', display:'مالك'},
        {username:'AbuAlhasan',   password:'815604', display:'أبو الحسن'},
        {username:'AmeerAlbatal', password:'437092', display:'أمير البطال'}
      ],
      employees: [],
      currentUser: null
    };
  }

  function load(){
    try{
      var raw = localStorage.getItem(LS_KEY);
      if(raw){
        var d = JSON.parse(raw);
        if(d && Array.isArray(d.users) && d.users.length && Array.isArray(d.employees)){
          return d;
        }
      }
    }catch(e){ console.warn('load failed, reseeding:', e); }

    var seeded = seedData();
    try{ localStorage.setItem(LS_KEY, JSON.stringify(seeded)); }catch(e){}
    return seeded;
  }

  var DB = load();

  function persist(){
    try{
      localStorage.setItem(LS_KEY, JSON.stringify(DB));
      return true;
    }catch(e){
      console.warn('persist failed:', e);
      return false;
    }
  }

  function getDB(){ return DB; }
  function setDB(newDB){ DB = newDB; persist(); }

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
    DB = seedData();
    persist();
    return DB;
  }

  global.Storage = {
    getDB: getDB,
    setDB: setDB,
    persist: persist,
    currentUser: currentUser,
    currentUserDisplay: currentUserDisplay,
    userDisplay: userDisplay,
    reset: reset
  };

})(window);