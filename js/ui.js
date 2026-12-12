/* ui.js — icons, avatars, modals, confirmations, tooltips, FLIP. */
(function (global) {
  'use strict';

  var U = global.Utils;

  /* ---------- icons ---------- */
  var ICONS = {
    grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    'users-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
    'calendar-check': '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 15 2 2 4-4"/>',
    calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    'calendar-plus': '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M12 14v4M10 16h4"/>',
    folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7l-2-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z"/>',
    chart: '<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6" rx="1"/><rect x="12" y="8" width="3" height="10" rx="1"/><rect x="17" y="5" width="3" height="13" rx="1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.4-3.4"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'arrow-left': '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    'arrow-up': '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
    'arrow-down': '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    'arrow-up-right': '<path d="M7 17 17 7"/><path d="M7 7h10v10"/>',
    check: '<path d="m20 6-11 11-5-5"/>',
    'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    'user-x': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m17 8 5 5M22 8l-5 5"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    eye: '<path d="M2.2 12S5.5 5.5 12 5.5 21.8 12 21.8 12 18.5 18.5 12 18.5 2.2 12 2.2 12Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="m3 3 18 18"/><path d="M10.6 6.1A10.9 10.9 0 0 1 12 6c6.5 0 9.8 6 9.8 6a17 17 0 0 1-2.6 3.4"/><path d="M6.1 6.1A17 17 0 0 0 2.2 12S5.5 18 12 18a10.9 10.9 0 0 0 4.4-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.2-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2Z"/>',
    'id-card': '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="11" r="2"/><path d="M5 16a3 3 0 0 1 6 0"/><path d="M14 9h5M14 13h4"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M2 12h20"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M16 12h3"/><path d="M3 7V6a2 2 0 0 1 2-2h12"/>',
    receipt: '<path d="M4 3h16v18l-2.5-1.5L15 21l-3-1.5L9 21l-2.5-1.5L4 21Z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    fingerprint: '<path d="M12 10a2 2 0 0 0-2 2c0 3-1 5-1 5"/><path d="M12 6a6 6 0 0 0-6 6c0 2-.5 4-1.5 5"/><path d="M12 2a10 10 0 0 0-10 10c0 2 0 4-1 5"/><path d="M12 14a6 6 0 0 0 6-6"/><path d="M12 18a10 10 0 0 0 10-10"/><path d="M16 14c0 2 1 4 2 5"/><path d="M18 10a6 6 0 0 0-6-6"/>',
    utensils: '<path d="M3 2v7a3 3 0 0 0 6 0V2"/><path d="M6 2v20"/><path d="M18 2c-2 0-3 3-3 6s1 4 3 4v10"/><path d="M18 2v10"/>',
    'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/>',
    'file-plus': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 12v6M9 15h6"/>',
    'doc-check': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="m9 15 2 2 4-4"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 8 5-5 5 5"/><path d="M12 3v12"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="m19 6-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    sparkles: '<path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>',
    sort: '<path d="M3 6h11M3 12h7M3 18h4"/><path d="m17 8 3-3 3 3"/><path d="M20 5v14"/>',
    more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    camera: '<path d="M14.5 4h-5L8 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-4Z"/><circle cx="12" cy="13" r="3.5"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L6 21"/>',
    shield: '<path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    bank: '<path d="M3 10h18L12 3Z"/><path d="M5 10v9M9 10v9M15 10v9M19 10v9"/><path d="M3 21h18"/>',
    cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
    'credit-card': '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    external: '<path d="M15 3h6v6"/><path d="m10 14 11-11"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 22V12h6v10"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="1"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
    'map-pin': '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    percent: '<path d="m19 5-14 14"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    'heart-pulse': '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/><path d="M3.5 12h4l2-3 3 6 2-3h4"/>',
    award: '<circle cx="12" cy="8" r="5"/><path d="M8.2 12.3 7 22l5-3 5 3-1.2-9.7"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
    'calendar-x': '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M10 14l4 4M14 14l-4 4"/>',
    'circle-dot': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/>',
    coins: '<circle cx="8" cy="8" r="5"/><path d="M18.1 5.5a5 5 0 0 1 0 9"/><path d="M18.1 10.5a5 5 0 0 1 0 9"/><path d="M13 12.5a5 5 0 0 1-5 4.5"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>'
  };

  function icon(name, size) {
    var body = ICONS[name] || ICONS.info;
    var s = size || 18;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" ' +
      'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  function hydrateIcons(root) {
    U.$$('[data-icon]', root || document).forEach(function (el) {
      var name = el.getAttribute('data-icon');
      if (!name) return;
      el.innerHTML = icon(name);
    });
  }

  /* ---------- avatars ---------- */
  function hash(str) {
    var h = 0;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function firstChar(name) {
    var s = String(name || '').trim();
    return s ? Array.from(s)[0] : '؟';
  }

  function avatar(entity, opts) {
    opts = opts || {};
    var name = typeof entity === 'string' ? entity : (entity && (entity.name || entity.display || entity.username)) || '';
    var size = opts.size || '';
    var cls = opts.cls || '';
    var tone = hash(name) % 6;
    var src = '';
    if (entity && typeof entity === 'object') {
      if (entity.photoUrl) src = entity.photoUrl;
      else if (entity.photoId && global.Storage) src = global.Storage.proofUrl(entity.photoId);
    }
    var style = opts.style ? ' style="' + opts.style + '"' : '';
    if (src) {
      return '<span class="avatar ' + size + ' tone-' + tone + ' ' + cls + '"' + style + '><img src="' + U.esc(src) + '" alt="' + U.esc(name) + '" loading="lazy" /></span>';
    }
    return '<span class="avatar ' + size + ' tone-' + tone + ' ' + cls + '"' + style + ' aria-hidden="true">' + U.esc(firstChar(name)) + '</span>';
  }

  /* ---------- pills ---------- */
  function statusPill(status, opts) {
    opts = opts || {};
    if (status === 'paid') return '<span class="pill paid">' + icon('check-circle', 11) + ' مسدد</span>';
    if (status === 'partial') return '<span class="pill partial">' + icon('circle-dot', 11) + ' دفع جزئي</span>';
    if (status === 'none') return '<span class="pill neutral">لا مستحقات</span>';
    return '<span class="pill due">' + icon('clock', 11) + ' مستحق</span>';
  }

  function sponsor(emp) {
    return emp.sponsor === 'non'
      ? '<span class="sponsor">' + icon('user', 10) + ' غير مكفول</span>'
      : '<span class="sponsor">' + icon('shield', 10) + ' مكفول</span>';
  }

  function docFlag(status) {
    return '<span class="doc-flag ' + status.cls + '">' + U.esc(status.label) + '</span>';
  }

  function emptyState(iconName, title, sub, action) {
    return '<div class="empty"><div class="empty-ic">' + icon(iconName || 'sparkles', 24) + '</div>' +
      '<b>' + U.esc(title || 'لا يوجد شيء بعد') + '</b>' +
      '<span>' + U.esc(sub || '') + '</span>' +
      (action || '') + '</div>';
  }

  /* ---------- modal ---------- */
  var active = null;
  var lastFocus = null;

  function modal(opts) {
    opts = opts || {};
    if (active) closeModal(true);

    var overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'modalTitle');

    var sizeCls = opts.size === 'wide' ? ' wide' : opts.size === 'narrow' ? ' narrow' : '';
    var bodyCls = opts.flush ? ' modal-flush' : '';
    var closeBtn = opts.noClose ? '' :
      '<button class="modal-close" type="button" data-close-modal aria-label="إغلاق">' + icon('x') + '</button>';

    overlay.innerHTML =
      '<div class="modal' + sizeCls + bodyCls + '">' +
        '<div class="sheet-grip"></div>' +
        '<div class="modal-head">' +
          '<div class="modal-title-wrap">' +
            '<div class="modal-title" id="modalTitle">' + U.esc(opts.title || '') + '</div>' +
            (opts.sub ? '<div class="modal-sub">' + U.esc(opts.sub) + '</div>' : '') +
          '</div>' + closeBtn +
        '</div>' +
        '<div class="modal-body"></div>' +
        (opts.foot != null ? '<div class="modal-foot"></div>' : '') +
      '</div>';

    var body = overlay.querySelector('.modal-body');
    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body) body.appendChild(opts.body);

    var foot = overlay.querySelector('.modal-foot');
    if (foot && opts.foot != null) {
      if (typeof opts.foot === 'string') foot.innerHTML = opts.foot;
      else foot.appendChild(opts.foot);
    }

    lastFocus = document.activeElement;
    document.getElementById('modalRoot').appendChild(overlay);
    document.documentElement.classList.add('modal-open');

    active = { overlay: overlay, opts: opts, onClose: opts.onClose };
    overlay.__cleanup = [];

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay && opts.closeOnBackdrop !== false) closeModal();
    });
    overlay.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () { closeModal(); });
    });
    overlay.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !opts.noEsc) { e.preventDefault(); closeModal(); }
      if (e.key === 'Tab') trapFocus(overlay, e);
    });

    U.nextFrame(function () {
      overlay.classList.add('open');
      var focusable = overlay.querySelector('[autofocus]') || overlay.querySelector('input:not([type=hidden]),select,textarea,button');
      if (focusable) { try { focusable.focus({ preventScroll: true }); } catch (e) { focusable.focus(); } }
    });

    if (typeof opts.onMount === 'function') opts.onMount(overlay);
    return overlay;
  }

  function trapFocus(root, e) {
    var focusables = U.$$('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])', root)
      .filter(function (el) { return el.offsetParent !== null; });
    if (!focusables.length) return;
    var first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function closeModal(immediate) {
    if (!active) return;
    var current = active;
    active = null;
    (current.overlay.__cleanup || []).forEach(function (fn) { try { fn(); } catch (e) { } });
    if (typeof current.onClose === 'function') { try { current.onClose(); } catch (e) { } }
    var overlay = current.overlay;
    overlay.classList.remove('open');
    var done = function () {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      if (!document.querySelector('.overlay')) document.documentElement.classList.remove('modal-open');
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { } }
    };
    if (immediate) done();
    else setTimeout(done, 240);
  }

  function registerCleanup(fn) {
    if (active) active.overlay.__cleanup.push(fn);
  }

  /* ---------- confirmation with countdown ---------- */
  function confirmAction(opts) {
    opts = opts || {};
    var seconds = opts.seconds != null ? opts.seconds : 10;
    var remaining = seconds;
    var details = opts.details ? '<div class="db-detail">' + opts.details + '</div>' : '';
    var overlay = modal({
      title: opts.title || 'تأكيد الحذف',
      size: 'narrow',
      closeOnBackdrop: false,
      body:
        '<div class="danger-box">' +
          '<div class="db-ic">' + icon(opts.icon || 'alert', 17) + '</div>' +
          '<div class="db-body">' +
            '<div class="db-title">' + U.esc(opts.headline || 'هل أنت متأكد؟') + '</div>' +
            details +
            '<div class="db-warn">' + U.esc(opts.warning || 'لا يمكن التراجع عن هذا الإجراء.') + '</div>' +
          '</div>' +
        '</div>',
      foot:
        '<button class="btn" type="button" data-cancel>إلغاء</button>' +
        '<button class="btn danger" type="button" data-confirm disabled>' +
          (seconds > 0 ? 'انتظر ' + seconds + ' ثانية…' : (opts.confirmLabel || 'تأكيد الحذف')) +
        '</button>'
    });

    var confirmBtn = overlay.querySelector('[data-confirm]');
    var cancelBtn = overlay.querySelector('[data-cancel]');
    var timer = null;

    if (cancelBtn) cancelBtn.addEventListener('click', function () { closeModal(); });

    if (seconds > 0) {
      timer = setInterval(function () {
        remaining--;
        if (remaining <= 0) {
          clearInterval(timer); timer = null;
          confirmBtn.disabled = false;
          confirmBtn.textContent = opts.confirmLabel || 'تأكيد الحذف';
        } else {
          confirmBtn.textContent = 'انتظر ' + remaining + ' ثانية…';
        }
      }, 1000);
      registerCleanup(function () { if (timer) clearInterval(timer); });
    } else {
      confirmBtn.disabled = false;
      confirmBtn.textContent = opts.confirmLabel || 'تأكيد';
    }

    confirmBtn.addEventListener('click', function () {
      if (confirmBtn.disabled) return;
      confirmBtn.disabled = true;
      var result;
      try { result = opts.onConfirm ? opts.onConfirm() : null; }
      catch (e) { confirmBtn.disabled = false; throw e; }
      if (result && typeof result.then === 'function') {
        result.then(function () { closeModal(); }).catch(function () {
          confirmBtn.disabled = false;
          confirmBtn.textContent = opts.confirmLabel || 'تأكيد';
        });
      } else if (opts.closeOnConfirm !== false) {
        closeModal();
      }
    });

    return overlay;
  }

  /* ---------- tooltip ---------- */
  var tipEl = null;
  function initTooltip() {
    tipEl = document.getElementById('tooltip');
    if (!tipEl) return;
    document.addEventListener('mouseover', function (e) {
      var target = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (!target) return;
      var text = target.getAttribute('data-tip');
      if (!text) return;
      tipEl.textContent = text;
      var r = target.getBoundingClientRect();
      tipEl.classList.add('show');
      var tw = tipEl.offsetWidth;
      var th = tipEl.offsetHeight;
      var left = r.left + r.width / 2 - tw / 2;
      var top = r.top - th - 7;
      if (top < 6) top = r.bottom + 7;
      left = Math.max(8, Math.min(left, window.innerWidth - tw - 8));
      tipEl.style.left = left + 'px';
      tipEl.style.top = top + 'px';
    });
    document.addEventListener('mouseout', function (e) {
      var target = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (target) tipEl.classList.remove('show');
    });
    document.addEventListener('focusin', function (e) {
      var target = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (!target) return;
      tipEl.textContent = target.getAttribute('data-tip');
      var r = target.getBoundingClientRect();
      tipEl.classList.add('show');
      tipEl.style.left = Math.max(8, r.left + r.width / 2 - tipEl.offsetWidth / 2) + 'px';
      tipEl.style.top = Math.max(6, r.top - tipEl.offsetHeight - 7) + 'px';
    });
    document.addEventListener('focusout', function () { tipEl.classList.remove('show'); });
    window.addEventListener('scroll', function () { tipEl.classList.remove('show'); }, true);
  }

  /* ---------- FLIP ---------- */
  function flip(container, selector, mutate) {
    if (!container) { if (mutate) mutate(); return; }
    if (U.prefersReduced() || !global.Element.prototype.animate) { mutate(); return; }
    var nodes = U.$$(selector, container);
    var first = new Map();
    nodes.forEach(function (n) { first.set(n, n.getBoundingClientRect()); });
    mutate();
    U.$$(selector, container).forEach(function (n) {
      var f = first.get(n);
      if (!f) return;
      var last = n.getBoundingClientRect();
      var dx = f.left - last.left;
      var dy = f.top - last.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        n.animate(
          [{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'translate(0,0)' }],
          { duration: 420, easing: 'cubic-bezier(.22,.8,.28,1)' }
        );
      }
    });
  }

  /* ---------- counts ---------- */
  function countAll(root) {
    U.$$('[data-count]', root || document).forEach(function (el) {
      var to = Number(el.getAttribute('data-count'));
      var dec = el.getAttribute('data-decimals');
      U.countTo(el, to, {
        decimals: dec != null ? Number(dec) : undefined,
        duration: el.getAttribute('data-duration') ? Number(el.getAttribute('data-duration')) : 780
      });
    });
  }

  global.UI = {
    ICONS: ICONS, icon: icon, hydrateIcons: hydrateIcons,
    avatar: avatar, firstChar: firstChar, statusPill: statusPill, sponsor: sponsor,
    docFlag: docFlag, emptyState: emptyState,
    modal: modal, closeModal: closeModal, confirmAction: confirmAction, registerCleanup: registerCleanup,
    initTooltip: initTooltip, flip: flip, countAll: countAll
  };
})(window);
