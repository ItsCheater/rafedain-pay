/* auth.js — session, login and the hand-off into the app shell. */
(function (global) {
  'use strict';

  var U = global.Utils;
  var S = global.Storage;
  var I = global.I18n;

  function paintAvatar(el, user) {
    if (!el) return;
    if (!user) { el.textContent = '—'; return; }
    var html = UI.avatar(user, { size: 'sm' });
    var tmp = document.createElement('div');
    tmp.innerHTML = html;
    var fresh = tmp.firstChild;
    el.className = fresh.className;
    el.innerHTML = fresh.innerHTML;
  }

  function showLogin(message) {
    var app = U.$('app');
    var login = U.$('loginScreen');
    if (app) app.classList.add('hidden');
    if (login) login.classList.remove('hidden');
    if (message) {
      var err = U.$('loginError');
      if (err) err.textContent = message;
    }
    global.UI.hydrateIcons(login);
    var userInput = U.$('loginUser');
    if (userInput && window.matchMedia && window.matchMedia('(min-width: 900px)').matches) {
      setTimeout(function () { try { userInput.focus({ preventScroll: true }); } catch (e) { } }, 200);
    }
  }

  function showApp() {
    var user = S.currentUser();
    if (!user) return showLogin('انتهت الجلسة — سجّل الدخول من جديد.');

    U.$('loginScreen').classList.add('hidden');
    U.$('app').classList.remove('hidden');

    U.$('hdrUserName').textContent = user.display || user.username;
    U.$('hdrUserRole').textContent = I.roleLabel(user.role);
    paintAvatar(U.$('hdrAvatar'), user);

    var chip = U.$('viewerChip');
    if (chip) chip.classList.toggle('hidden', user.role !== 'viewer');

    if (global.App && global.App.enter) global.App.enter();
  }

  function fail(message, fields) {
    var err = U.$('loginError');
    if (err) {
      err.textContent = message;
      err.animate(
        [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }],
        { duration: 260, easing: 'ease' }
      );
    }
    (fields || []).forEach(function (el) {
      if (!el) return;
      var shell = el.closest('.input-shell');
      if (shell) {
        shell.classList.add('error');
        setTimeout(function () { shell.classList.remove('error'); }, 1600);
      }
    });
  }

  function doLogin(e) {
    if (e) e.preventDefault();
    var uEl = U.$('loginUser');
    var pEl = U.$('loginPass');
    var username = (uEl.value || '').trim();
    var password = pEl.value || '';

    if (!username || !password) {
      fail('أدخل اسم المستخدم وكلمة المرور.', [!username ? uEl : null, !password ? pEl : null].filter(Boolean));
      return;
    }
    if (!S.isReady()) {
      fail('جارٍ الاتصال بالخادم… حاول بعد لحظة.');
      return;
    }

    var DB = S.getDB();
    var found = null;
    for (var i = 0; i < DB.users.length; i++) {
      if (DB.users[i].username === username && DB.users[i].password === password) {
        found = DB.users[i];
        break;
      }
    }
    if (!found) {
      fail('بيانات الدخول غير صحيحة.', [uEl, pEl]);
      return;
    }

    S.setSession(found.username);
    U.$('loginError').textContent = '';
    pEl.value = '';
    showApp();
  }

  function logout() {
    S.setSession(null);
    if (global.UI) global.UI.closeModal(true);
    U.$('app').classList.add('hidden');
    U.$('loginScreen').classList.remove('hidden');
    U.$('loginUser').value = '';
    U.$('loginPass').value = '';
    U.$('loginError').textContent = '';
    if (location.hash && location.hash !== '#/overview') {
      history.replaceState(null, '', location.pathname + location.search + '#/overview');
    }
    showLogin();
  }

  function autoLoginIfSessionExists() {
    var user = S.currentUser();
    if (!user) return false;
    showApp();
    return true;
  }

  function togglePassword() {
    var p = U.$('loginPass');
    var btn = U.$('togglePass');
    if (!p) return;
    var show = p.type === 'password';
    p.type = show ? 'text' : 'password';
    if (btn) {
      btn.innerHTML = UI.icon(show ? 'eye-off' : 'eye');
      btn.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
    }
  }

  function setLoginDate() {
    var el = U.$('loginDate');
    if (!el) return;
    var d = new Date();
    el.textContent = I.dowName(d.getDay()) + '، ' + U.dateLabel(U.today());
  }

  function wire() {
    var form = U.$('loginForm');
    if (form) form.addEventListener('submit', doLogin);
    var toggle = U.$('togglePass');
    if (toggle) toggle.addEventListener('click', togglePassword);
    var logoutBtn = U.$('logoutBtn');
    if (logoutBtn) logoutBtn.addEventListener('click', logout);
    ['loginUser', 'loginPass'].forEach(function (id) {
      var el = U.$(id);
      if (!el) return;
      el.addEventListener('input', function () {
        U.$('loginError').textContent = '';
      });
    });
    setLoginDate();
    global.UI.hydrateIcons(U.$('loginScreen'));
  }

  global.Auth = {
    wire: wire,
    showLogin: showLogin,
    showApp: showApp,
    logout: logout,
    autoLoginIfSessionExists: autoLoginIfSessionExists,
    doLogin: doLogin
  };
})(window);
