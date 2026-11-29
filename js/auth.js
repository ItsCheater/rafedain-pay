/* auth.js — login and logout. Depends on: Utils, Storage. */
(function(global){
  'use strict';

  var U = global.Utils;
  var S = global.Storage;

  function doLogin(){
    try{
      var u = U.$('loginUser').value.trim();
      var p = U.$('loginPass').value;
      var DB = S.getDB();
      var found = null;
      for(var i=0;i<DB.users.length;i++){
        if(DB.users[i].username === u && DB.users[i].password === p){
          found = DB.users[i];
          break;
        }
      }
      if(!found){
        U.$('loginError').textContent = 'بيانات الدخول غير صحيحة';
        return;
      }
      DB.currentUser = u;
      S.persist();
      U.$('hdrUserName').textContent = S.currentUserDisplay();
      U.$('loginScreen').classList.add('hidden');
      U.$('app').classList.remove('hidden');
      // ask the app to render
      if(global.App && global.App.render) global.App.render();
    }catch(e){
      U.$('loginError').textContent = 'خطأ: ' + e.message;
      console.error(e);
    }
  }

  function logout(){
    var DB = S.getDB();
    DB.currentUser = null;
    S.persist();
    U.$('app').classList.add('hidden');
    U.$('loginScreen').classList.remove('hidden');
    U.$('loginUser').value = '';
    U.$('loginPass').value = '';
    U.$('loginError').textContent = '';
  }

  function autoLoginIfSessionExists(){
    var DB = S.getDB();
    if(!DB.currentUser) return false;
    for(var i=0;i<DB.users.length;i++){
      if(DB.users[i].username === DB.currentUser){
        U.$('hdrUserName').textContent = S.currentUserDisplay();
        U.$('loginScreen').classList.add('hidden');
        U.$('app').classList.remove('hidden');
        return true;
      }
    }
    return false;
  }

  function wire(){
    U.$('loginBtn').addEventListener('click', doLogin);
    U.$('loginPass').addEventListener('keydown', function(e){
      if(e.key === 'Enter') doLogin();
    });
    U.$('loginUser').addEventListener('keydown', function(e){
      if(e.key === 'Enter') U.$('loginPass').focus();
    });
    U.$('logoutBtn').addEventListener('click', logout);
  }

  global.Auth = {
    wire: wire,
    doLogin: doLogin,
    logout: logout,
    autoLoginIfSessionExists: autoLoginIfSessionExists
  };

})(window);