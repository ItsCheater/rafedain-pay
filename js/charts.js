/* charts.js — hand-built SVG visuals: rings, sparklines, attendance ribbons. */
(function (global) {
  'use strict';

  var U = global.Utils;
  var counter = 0;
  function nextId() { counter++; return 'rf' + counter; }

  function ring(value, opts) {
    opts = opts || {};
    var size = opts.size || 64;
    var stroke = opts.stroke || 6;
    var pctVal = U.clamp(Number(value) || 0, 0, 100);
    var r = (size - stroke) / 2;
    var c = 2 * Math.PI * r;
    var off = c * (1 - pctVal / 100);
    var from = opts.from || 'var(--paid)';
    var to = opts.to || 'var(--paid-2)';
    var id = nextId();
    var track = opts.track || 'var(--line)';
    var cls = opts.cls || '';
    return '<svg class="ring-svg ' + cls + '" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="' + from + '"/><stop offset="1" stop-color="' + to + '"/>' +
      '</linearGradient></defs>' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + track + '" stroke-width="' + stroke + '"/>' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="url(#' + id + ')" stroke-width="' + stroke + '" stroke-linecap="round" ' +
        'stroke-dasharray="' + c + '" stroke-dashoffset="' + c + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')" ' +
        'style="--rd-full:' + c + ';--rd-off:' + off + ';animation:ringDraw .95s var(--ease-out) .08s both"/>' +
    '</svg>';
  }

  function smoothPath(pts) {
    if (!pts.length) return '';
    if (pts.length === 1) return 'M' + pts[0].x + ' ' + pts[0].y;
    var d = 'M' + pts[0].x + ' ' + pts[0].y;
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i];
      var p1 = pts[i];
      var p2 = pts[i + 1];
      var p3 = pts[i + 2] || p2;
      var c1x = p1.x + (p2.x - p0.x) / 6;
      var c1y = p1.y + (p2.y - p0.y) / 6;
      var c2x = p2.x - (p3.x - p1.x) / 6;
      var c2y = p2.y - (p3.y - p1.y) / 6;
      d += ' C' + c1x.toFixed(2) + ' ' + c1y.toFixed(2) + ',' + c2x.toFixed(2) + ' ' + c2y.toFixed(2) + ',' + p2.x.toFixed(2) + ' ' + p2.y.toFixed(2);
    }
    return d;
  }

  function sparkline(values, opts) {
    opts = opts || {};
    var w = opts.width || 120;
    var h = opts.height || 34;
    var pad = 4;
    var color = opts.color || 'var(--paid)';
    var id = nextId();
    var vals = (values || []).map(Number).filter(function (v) { return !isNaN(v); });
    if (!vals.length) vals = [0, 0];
    if (vals.length === 1) vals = [vals[0], vals[0]];
    var min = Math.min.apply(null, vals);
    var max = Math.max.apply(null, vals);
    var range = max - min || 1;
    var pts = vals.map(function (v, i) {
      var x = pad + (i / (vals.length - 1)) * (w - pad * 2);
      var y = h - pad - ((v - min) / range) * (h - pad * 2);
      return { x: x, y: y };
    });
    var line = smoothPath(pts);
    var area = line + ' L' + (w - pad) + ' ' + (h - pad) + ' L' + pad + ' ' + (h - pad) + ' Z';
    var last = pts[pts.length - 1];
    return '<svg class="spark" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + color + '" stop-opacity=".22"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#' + id + ')" opacity=".75"/>' +
      '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + last.x + '" cy="' + last.y + '" r="2.4" fill="' + color + '"/>' +
    '</svg>';
  }

  function ribbon(due, opts) {
    opts = opts || {};
    var month = due.month, year = due.year;
    var dim = new Date(year, month, 0).getDate();
    var att = due.attendance || {};
    var now = new Date();
    var isFutureMonth = (year * 12 + month) > (now.getFullYear() * 12 + now.getMonth() + 1);
    var cells = '';
    var violations = 0;
    for (var day = 1; day <= 31; day++) {
      var cls = 's0';
      var tip = 'اليوم ' + day + ' — حاضر';
      if (day > dim) {
        cls = 'future';
        tip = '';
      } else {
        var rec = att[day];
        if (rec && rec.rebate > 0) {
          violations++;
          cls = 's' + Domain.severity(rec.rebate);
          tip = 'اليوم ' + day + ' — خصم ' + U.fmt(rec.rebate) + ' ر.س';
        } else if (isFutureMonth) {
          cls = 'future';
          tip = '';
        } else {
          var d = new Date(year, month - 1, day);
          if (d > now && year * 12 + month === now.getFullYear() * 12 + now.getMonth() + 1) {
            cls = 'future';
            tip = '';
          }
        }
      }
      cells += '<i class="' + cls + '"' + (tip ? ' data-tip="' + U.esc(tip) + '"' : '') + '></i>';
    }
    return '<div class="ribbon" aria-hidden="true">' + cells + '</div>';
  }

  function miniBars(series, opts) {
    opts = opts || {};
    var max = 0;
    series.forEach(function (s) { if (s.amount > max) max = s.amount; });
    if (!max) max = 1;
    return series.map(function (s) {
      var h = Math.max(2, Math.round((s.amount / max) * (opts.height || 88)));
      var paidH = Math.round(h * (s.coverage / 100));
      return '<div class="hc-col' + (s.amount ? '' : ' empty') + '">' +
        '<div class="hc-bar-wrap"><div class="hc-bar" style="height:' + h + 'px"><i style="height:' + paidH + 'px"></i></div></div>' +
        '<div class="hc-val" title="' + U.esc(U.fmt(s.remaining)) + '">' + U.fmt(s.remaining) + '</div>' +
        '<div class="hc-lbl">' + U.esc(I18n.monthShort(s.month)) + '</div>' +
      '</div>';
    }).join('');
  }

  global.Charts = { ring: ring, sparkline: sparkline, ribbon: ribbon, miniBars: miniBars };
})(window);
