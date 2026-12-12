/* theme.js — light/dark, system-aware, remembers the choice. */
(function (global) {
  'use strict';

  var KEY = 'rafedain_theme';
  var MEDIA = global.matchMedia ? global.matchMedia('(prefers-color-scheme: dark)') : null;

  var SUN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/></svg>';

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function store(v) {
    try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { }
  }
  function system() {
    return MEDIA && MEDIA.matches ? 'dark' : 'light';
  }
  function current() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }
  function apply(theme) {
    var dark = theme === 'dark';
    if (dark) document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    var meta = document.getElementById('themeColorMeta');
    if (meta) meta.setAttribute('content', dark ? '#11100d' : '#f2efe8');
    var icons = document.querySelectorAll('[data-theme-icon]');
    for (var i = 0; i < icons.length; i++) {
      icons[i].innerHTML = dark ? SUN : MOON;
    }
    var btns = document.querySelectorAll('#themeBtn, #loginThemeBtn');
    for (var j = 0; j < btns.length; j++) {
      btns[j].setAttribute('aria-label', dark ? 'التبديل إلى المظهر الفاتح' : 'التبديل إلى المظهر الداكن');
      btns[j].setAttribute('aria-pressed', dark ? 'true' : 'false');
    }
    document.dispatchEvent(new CustomEvent('theme:changed', { detail: { theme: theme } }));
  }
  function set(theme, remember) {
    apply(theme);
    if (remember) store(theme);
  }
  function toggle() {
    var next = current() === 'dark' ? 'light' : 'dark';
    set(next, true);
  }
  function init() {
    var saved = stored();
    apply(saved || system());
    var btn = document.getElementById('themeBtn');
    var loginBtn = document.getElementById('loginThemeBtn');
    if (btn) btn.addEventListener('click', toggle);
    if (loginBtn) loginBtn.addEventListener('click', toggle);
    if (MEDIA) {
      var onChange = function (e) {
        if (!stored()) apply(e.matches ? 'dark' : 'light');
      };
      if (MEDIA.addEventListener) MEDIA.addEventListener('change', onChange);
      else if (MEDIA.addListener) MEDIA.addListener(onChange);
    }
  }

  global.Theme = { init: init, toggle: toggle, set: set, current: current, apply: apply };
})(window);
