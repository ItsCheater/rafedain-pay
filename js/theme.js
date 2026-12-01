/* theme.js — dark mode toggle with localStorage persistence. */
(function(global){
  'use strict';

  var KEY = 'rafedain_theme';

  function getStored(){
    try { return localStorage.getItem(KEY); } catch(e){ return null; }
  }
  function setStored(v){
    try { if(v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch(e){}
  }
  function apply(theme){
    if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    var btn = document.getElementById('themeToggle');
    if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  }
  function current(){
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }
  function toggle(){
    var next = current() === 'dark' ? 'light' : 'dark';
    setStored(next);
    apply(next);
  }
  function init(){
    var saved = getStored();
    var theme = saved || 'light';
    apply(theme);
    var btn = document.getElementById('themeToggle');
    if (btn) btn.addEventListener('click', toggle);
  }

  global.Theme = { init: init, toggle: toggle };

})(window);