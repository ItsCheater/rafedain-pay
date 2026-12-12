/* utils.js — shared primitives, formatting, feedback & motion helpers. */
(function (global) {
  'use strict';

  var reducedQuery = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function $(sel, root) {
    if (typeof sel === 'string' && /^[A-Za-z_][\w:-]*$/.test(sel)) sel = '#' + sel;
    return (root || document).querySelector(sel);
  }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmt(n) {
    return (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function fmtInt(n) {
    return (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
  }

  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function pct(part, whole) { return whole ? clamp((part / whole) * 100, 0, 100) : 0; }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function parseDay(value) {
    if (!value) return null;
    if (value instanceof Date) return value;
    var m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    var d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }

  function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function daysBetween(a, b) {
    var A = startOfDay(a).getTime();
    var B = startOfDay(b).getTime();
    return Math.round((A - B) / 86400000);
  }

  function monthLabel(month, year) {
    var name = (global.I18n && global.I18n.monthName(month)) || '';
    return name + ' ' + year;
  }

  function dateLabel(value, opts) {
    opts = opts || {};
    var d = parseDay(value);
    if (!d) return '—';
    var months = (global.I18n && global.I18n.months) || [];
    var txt = d.getDate() + ' ' + (months[d.getMonth()] || '') + ' ' + d.getFullYear();
    return txt;
  }

  function shortDate(value) {
    var d = parseDay(value);
    if (!d) return '—';
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  function timeLabel(d) {
    d = d || new Date();
    var h = d.getHours();
    var m = d.getMinutes();
    var ampm = h < 12 ? 'ص' : 'م';
    var hh = h % 12 || 12;
    return hh + ':' + pad(m) + ' ' + ampm;
  }

  function relTime(value) {
    var d = parseDay(value);
    if (!d) return '';
    var diff = daysBetween(new Date(), d);
    if (diff === 0) return 'اليوم';
    if (diff === 1) return 'أمس';
    if (diff === -1) return 'غداً';
    if (diff < 0) {
      var ahead = Math.abs(diff);
      if (ahead < 7) return 'بعد ' + ahead + ' أيام';
      if (ahead < 30) return 'بعد ' + Math.round(ahead / 7) + ' أسابيع';
      return 'بعد ' + Math.round(ahead / 30) + ' أشهر';
    }
    if (diff < 7) return 'قبل ' + diff + ' أيام';
    if (diff < 14) return 'قبل أسبوع';
    if (diff < 30) return 'قبل ' + Math.round(diff / 7) + ' أسابيع';
    if (diff < 45) return 'قبل شهر';
    if (diff < 60) return 'قبل شهرين';
    if (diff < 365) return 'قبل ' + Math.round(diff / 30) + ' أشهر';
    if (diff < 730) return 'قبل سنة';
    return 'قبل ' + Math.round(diff / 365) + ' سنوات';
  }

  function debounce(fn, wait) {
    var t = null;
    return function () {
      var args = arguments, self = this;
      if (t) clearTimeout(t);
      t = setTimeout(function () { t = null; fn.apply(self, args); }, wait || 150);
    };
  }

  function prefersReduced() {
    return !!(reducedQuery && reducedQuery.matches);
  }

  function nextFrame(fn) {
    if (global.requestAnimationFrame) global.requestAnimationFrame(fn);
    else setTimeout(fn, 16);
  }

  /* ---------- toasts ---------- */
  function toast(msg, type) {
    var root = $('#toastRoot');
    if (!root) return;
    while (root.children.length >= 3) root.removeChild(root.firstChild);
    var el = document.createElement('div');
    el.className = 'toast' + (type === 'err' ? ' err' : type === 'ok' ? ' ok' : '');
    var iconName = type === 'err' ? 'alert' : type === 'ok' ? 'check-circle' : 'info';
    var ic = global.UI && global.UI.icon ? global.UI.icon(iconName) : '';
    el.innerHTML = ic + '<span>' + esc(msg) + '</span>';
    root.appendChild(el);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 280);
    }, type === 'err' ? 3800 : 3000);
  }

  /* ---------- count up ---------- */
  function countTo(el, to, opts) {
    if (!el) return;
    opts = opts || {};
    var target = Number(to) || 0;
    var decimals = opts.decimals != null ? opts.decimals : (Math.abs(target % 1) > 0.001 ? 2 : 0);
    var duration = opts.duration != null ? opts.duration : 760;
    var prev = el.dataset.cv != null ? Number(el.dataset.cv) : (Number(el.textContent.replace(/,/g, '')) || 0);
    el.dataset.cv = String(target);
    function paint(n) {
      el.textContent = Number(n).toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });
    }
    if (prefersReduced() || !duration) { paint(target); return; }
    if (prev === target) { paint(target); return; }
    var start = null;
    function step(t) {
      if (start == null) start = t;
      var k = Math.min(1, (t - start) / duration);
      var eased = 1 - Math.pow(1 - k, 3);
      paint(prev + (target - prev) * eased);
      if (k < 1) global.requestAnimationFrame(step);
      else paint(target);
    }
    global.requestAnimationFrame(step);
  }

  /* ---------- save feedback ---------- */
  var popEl = null;

  function getPopup() {
    if (popEl && document.body.contains(popEl)) return popEl;
    popEl = document.createElement('div');
    popEl.className = 'save-pop';
    popEl.innerHTML =
      '<div class="sp-card" role="status" aria-live="polite">' +
        '<div class="sp-stage loading">' +
          '<div class="sp-ring"></div>' +
          '<div class="sp-label">جارٍ الحفظ…</div>' +
        '</div>' +
        '<div class="sp-stage done">' +
          '<div class="sp-circle">' +
            '<svg viewBox="0 0 52 52" class="sp-check" aria-hidden="true">' +
              '<circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" stroke-width="2.4"/>' +
              '<path fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" d="M14 27 L23 36 L39 18"/>' +
            '</svg>' +
          '</div>' +
          '<div class="sp-label-done">تم الحفظ</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(popEl);
    return popEl;
  }

  function showLoading(msg) {
    var el = getPopup();
    el.classList.remove('done');
    el.classList.add('show');
    var lbl = el.querySelector('.sp-label-done');
    if (lbl && msg) lbl.textContent = msg;
    return el;
  }

  function showDone(msg) {
    var el = getPopup();
    var lbl = el.querySelector('.sp-label-done');
    if (lbl) lbl.textContent = msg || 'تم الحفظ بنجاح';
    el.classList.add('done');
    return new Promise(function (resolve) {
      setTimeout(function () {
        el.classList.remove('show');
        setTimeout(function () { el.classList.remove('done'); resolve(); }, 260);
      }, 1050);
    });
  }

  async function withSaveFeedback(msg, fn) {
    showLoading();
    try {
      var r = await fn();
      await showDone(msg || 'تم الحفظ بنجاح');
      return r;
    } catch (e) {
      var el = getPopup();
      el.classList.remove('show');
      el.classList.remove('done');
      toast('فشل الحفظ: ' + (e && e.message ? e.message : 'خطأ غير متوقع'), 'err');
      throw e;
    }
  }

  function successPopup(msg) {
    showLoading();
    setTimeout(function () { showDone(msg || 'تم الحفظ بنجاح'); }, 80);
  }

  /* ---------- blocked popup (viewer) ---------- */
  var blockedEl = null;
  function getBlocked() {
    if (blockedEl && document.body.contains(blockedEl)) return blockedEl;
    blockedEl = document.createElement('div');
    blockedEl.className = 'blocked-pop';
    blockedEl.innerHTML =
      '<div class="bp-card" role="alert">' +
        '<div class="bp-circle">' +
          '<svg viewBox="0 0 52 52" class="bp-x" aria-hidden="true">' +
            '<circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" stroke-width="2.4"/>' +
            '<path fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" d="M17 17 L35 35 M35 17 L17 35"/>' +
          '</svg>' +
        '</div>' +
        '<div class="bp-label">هذه الصفحة للعرض فقط</div>' +
        '<div class="bp-sub">حسابك لا يملك صلاحية التعديل</div>' +
      '</div>';
    document.body.appendChild(blockedEl);
    return blockedEl;
  }

  function blockedPopup() {
    var el = getBlocked();
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    var card = el.querySelector('.bp-card');
    if (card) {
      card.classList.remove('shake');
      void card.offsetWidth;
      card.classList.add('shake');
    }
    clearTimeout(el.__timer);
    el.__timer = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }

  /* ---------- busy buttons ---------- */
  function withBusy(btn, label, fn) {
    if (!btn) return fn();
    var prev = btn.innerHTML;
    var wasDisabled = btn.disabled;
    btn.disabled = true;
    btn.classList.add('is-busy');
    btn.innerHTML = '<span class="sp-ring" style="width:14px;height:14px;border-width:2px"></span>' + (label || 'جارٍ…');
    var finish = function () {
      btn.disabled = wasDisabled;
      btn.classList.remove('is-busy');
      btn.innerHTML = prev;
    };
    var p;
    try { p = fn(); }
    catch (e) { finish(); throw e; }
    if (p && typeof p.then === 'function') {
      return p.then(function (r) { finish(); return r; }, function (e) { finish(); throw e; });
    }
    finish();
    return p;
  }

  function flash(el) {
    if (!el) return;
    el.classList.remove('pulse', 'flash');
    void el.offsetWidth;
    el.classList.add('pulse');
    setTimeout(function () { el.classList.remove('pulse'); }, 1200);
  }

  function downloadFile(filename, mime, content) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function getParam(name) {
    try {
      return new URLSearchParams(global.location.search).get(name);
    } catch (e) { return null; }
  }

  global.Utils = {
    $: $, $$: $$, esc: esc, fmt: fmt, fmtInt: fmtInt, round2: round2,
    clamp: clamp, pct: pct, uid: uid, today: today, pad: pad,
    parseDay: parseDay, daysBetween: daysBetween, monthLabel: monthLabel,
    dateLabel: dateLabel, shortDate: shortDate, timeLabel: timeLabel, relTime: relTime,
    debounce: debounce, prefersReduced: prefersReduced, nextFrame: nextFrame,
    toast: toast, countTo: countTo,
    showLoading: showLoading, showDone: showDone, withSaveFeedback: withSaveFeedback,
    successPopup: successPopup, blockedPopup: blockedPopup,
    withBusy: withBusy, flash: flash, downloadFile: downloadFile, getParam: getParam
  };
})(window);
