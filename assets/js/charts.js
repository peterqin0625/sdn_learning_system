/* ==========================================================================
 * charts.js —— 轻量 SVG 图表（无第三方依赖，离线可用）
 * ========================================================================== */
(function (global) {
  'use strict';

  var PALETTE = ['#4f7dfb', '#34c07a', '#f0a92e', '#e11d48', '#8b5cf6', '#06b6d4'];

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /** 环形进度：pct 0~100 */
  function ring(pct, opt) {
    opt = opt || {};
    var size = opt.size || 150, sw = opt.stroke || 12;
    var r = (size - sw) / 2, c = size / 2;
    var circ = 2 * Math.PI * r;
    var p = Math.max(0, Math.min(1, pct / 100));
    var color = opt.color || '#4f7dfb';
    var track = opt.track || 'rgba(120,140,180,.18)';
    return '' +
      '<svg class="chart" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">' +
        '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + track + '" stroke-width="' + sw + '"/>' +
        '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + sw + '"' +
          ' stroke-linecap="round" stroke-dasharray="' + (circ * p).toFixed(2) + ' ' + circ.toFixed(2) + '"' +
          ' transform="rotate(-90 ' + c + ' ' + c + ')"/>' +
        '<text x="' + c + '" y="' + (c + 2) + '" text-anchor="middle" dominant-baseline="middle"' +
          ' fill="currentColor" style="font-size:' + (size * 0.2) + 'px;font-weight:600">' + Math.round(pct) + '%</text>' +
        '<text x="' + c + '" y="' + (c + size * 0.17) + '" text-anchor="middle"' +
          ' fill="currentColor" opacity=".5" style="font-size:' + (size * 0.085) + 'px">' + esc(opt.label || '完成度') + '</text>' +
      '</svg>';
  }

  /** 双环：正确 / 错误占比 */
  function donut(parts, opt) {
    opt = opt || {};
    var size = opt.size || 190, sw = opt.stroke || 20;
    var r = (size - sw) / 2, c = size / 2, circ = 2 * Math.PI * r;
    var total = parts.reduce(function (a, b) { return a + b.value; }, 0) || 1;
    var offset = 0, segs = '';
    parts.forEach(function (p, i) {
      var len = circ * (p.value / total);
      segs += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none"' +
        ' stroke="' + (p.color || PALETTE[i % PALETTE.length]) + '" stroke-width="' + sw + '"' +
        ' stroke-dasharray="' + len.toFixed(2) + ' ' + (circ - len).toFixed(2) + '"' +
        ' stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 ' + c + ' ' + c + ')"' +
        ' stroke-linecap="butt"></circle>';
      offset += len;
    });
    return '<svg class="chart" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">' +
      '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="rgba(120,140,180,.14)" stroke-width="' + sw + '"/>' +
      segs +
      '<text x="' + c + '" y="' + (c - 4) + '" text-anchor="middle" fill="currentColor" style="font-size:' + (size * 0.19) + 'px;font-weight:600">' +
        esc(opt.centerValue || '') + '</text>' +
      '<text x="' + c + '" y="' + (c + size * 0.12) + '" text-anchor="middle" fill="currentColor" opacity=".5" style="font-size:' + (size * 0.075) + 'px">' +
        esc(opt.centerLabel || '') + '</text>' +
      '</svg>';
  }

  /** 折线 / 面积趋势图 */
  function trend(data, opt) {
    opt = opt || {};
    var w = opt.width || 640, h = opt.height || 210;
    var padL = 34, padR = 14, padT = 16, padB = 26;
    var iw = w - padL - padR, ih = h - padT - padB;
    var max = Math.max(4, Math.max.apply(null, data.map(function (d) { return d.n; })));
    var stepX = data.length > 1 ? iw / (data.length - 1) : 0;
    var pts = data.map(function (d, i) {
      return [padL + i * stepX, padT + ih - (d.n / max) * ih];
    });
    var ptsOk = data.map(function (d, i) {
      return [padL + i * stepX, padT + ih - (d.ok / max) * ih];
    });

    function path(p) {
      return p.map(function (pt, i) { return (i ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1); }).join(' ');
    }
    var area = path(pts) + ' L' + (padL + iw) + ' ' + (padT + ih) + ' L' + padL + ' ' + (padT + ih) + ' Z';

    var grid = '', labels = '';
    for (var g = 0; g <= 3; g++) {
      var y = padT + ih * (g / 3);
      var val = Math.round(max * (1 - g / 3));
      grid += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + y.toFixed(1) + '" stroke="rgba(120,140,180,.16)" stroke-dasharray="3 4"/>';
      labels += '<text x="' + (padL - 8) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" fill="currentColor" opacity=".45" style="font-size:10px">' + val + '</text>';
    }
    data.forEach(function (d, i) {
      labels += '<text x="' + (padL + i * stepX) + '" y="' + (h - 7) + '" text-anchor="middle" fill="currentColor" opacity=".45" style="font-size:10px">' + esc(d.label) + '</text>';
    });

    var dots = pts.map(function (p) {
      return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.2" fill="#fff" stroke="#4f7dfb" stroke-width="2"/>';
    }).join('');

    return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:auto">' +
      '<defs><linearGradient id="gTrend" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="#4f7dfb" stop-opacity=".26"/>' +
        '<stop offset="100%" stop-color="#4f7dfb" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      grid + labels +
      '<path d="' + area + '" fill="url(#gTrend)" stroke="none"/>' +
      '<path d="' + path(pts) + '" fill="none" stroke="#4f7dfb" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="' + path(ptsOk) + '" fill="none" stroke="#34c07a" stroke-width="1.8" stroke-dasharray="5 4" stroke-linejoin="round"/>' +
      dots +
      '</svg>';
  }

  /** 横向条：分类掌握度（正确/错误堆叠） */
  function barRows(rows, opt) {
    opt = opt || {};
    var html = '<div class="bars">';
    rows.forEach(function (r) {
      var total = r.total || 1;
      var okW = (r.correct / total) * 100;
      var badW = (r.wrong / total) * 100;
      html += '<div class="brow">' +
        '<span title="' + esc(r.name) + '">' + esc(r.name) + '</span>' +
        '<span class="track">' +
          '<i style="width:' + okW.toFixed(1) + '%;background:#34c07a"></i>' +
          '<i style="width:' + badW.toFixed(1) + '%;background:#f08398"></i>' +
        '</span>' +
        '<span class="v">' + Math.round(r.correct / total * 100) + '%</span>' +
      '</div>';
    });
    html += '</div>';
    return html;
  }

  global.Charts = { ring: ring, donut: donut, trend: trend, barRows: barRows, PALETTE: PALETTE };
})(window);
