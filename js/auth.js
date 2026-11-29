/* auth.js — login and logout. Depends on: Utils, Storage.
 * Session is per-device (localStorage). The DB no longer stores who is logged in. */
(function(global){
  'use strict';

  var U = global.Utils;
  var S = global.Storage;

  function showApp(){
    U.$('hdrUserName').textContent = S.currentUserDisplay();
    U.$('loginScreen').classList.add('hidden');
    U.$('app').classList.remove('hidden');
    if(global.App && global.App.render) global.App.render();
  }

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
      S.setSession(found.username);
      U.$('loginError').textContent = '';
      showApp();
    }catch(e){
      U.$('loginError').textContent = 'خطأ: ' + e.message;
      console.error(e);
    }
  }

  function logout(){
    S.setSession(null);
    U.$('app').classList.add('hidden');
    U.$('loginScreen').classList.remove('hidden');
    U.$('loginUser').value = '';
    U.$('loginPass').value = '';
    U.$('loginError').textContent = '';
  }

  function autoLoginIfSessionExists(){
    var u = S.currentUser();
    if(!u) return false;
    showApp();
    return true;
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