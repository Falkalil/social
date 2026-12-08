/* القلم الحرّ – الكتابة باليد على صفحات الكتاب (تصميم: أ. فهد الشيخي) */
(function () {
  'use strict';
  if (window.__penInit) return; window.__penInit = true;
  var $ = function (s) { return document.querySelector(s); };
  var KEY = 'pen:' + location.pathname.replace(/index\.html$/, '');
  var DATA = {};
  try { DATA = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { DATA = {}; }
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(DATA)); } catch (e) {} };
  var P = { on: false, color: '#1a4fd0', w: 'm', erase: false, hist: [] };
  var WID = { s: 0.0028, m: 0.0048, l: 0.0085 };

  var css = document.createElement('style');
  css.textContent =
    'canvas.penc{position:absolute;inset:0;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:6}' +
    'body.pen canvas.penc{pointer-events:auto;cursor:crosshair;touch-action:none}' +
    'body.pen canvas.hlc{pointer-events:none!important}' +
    'body.pen #hlBar{display:none!important}' +
    'body.pen #btnHL{background:rgba(255,255,255,.1);color:#fff}' +
    'body.pen .hot .badge,body.pen .hot .tapHint{display:none}' +
    'body.pen #btnPen{background:#5aa9ff;color:#0b2340}' +
    '#penBar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(72px + env(safe-area-inset-bottom,0px));z-index:40;display:none;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;background:rgba(255,253,246,.97);border-radius:16px;padding:8px 10px;box-shadow:0 8px 30px rgba(0,0,0,.45);max-width:calc(100vw - 16px);direction:rtl;font-family:Tajawal,sans-serif}' +
    'body.pen #penBar{display:flex}' +
    '#penBar .pw{width:32px;height:32px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px #cbb;cursor:pointer;flex:none}' +
    '#penBar .pw.on{box-shadow:0 0 0 3px #1f6f50}' +
    '#penBar .pb{border:0;border-radius:10px;height:36px;padding:0 10px;font-weight:800;background:#efe6d2;color:#3a2a1a;font-size:13px;font-family:inherit;cursor:pointer}' +
    '#penBar .pb.on{background:#2f8f6a;color:#fff}' +
    '#penBar .sep{width:1px;height:28px;background:#ddd}' +
    '@media (min-width:701px) and (max-width:860px){#bar{gap:4px;padding-left:4px;padding-right:4px}#bar .tb{padding:0 8px;min-width:40px}}' +
    '@media (max-width:700px){#penBar{left:8px;right:8px;transform:none;max-width:none;gap:6px}#penBar .pw{width:28px;height:28px}#penBar .pb{height:34px;padding:0 8px}#penBar .hint,#penBar .hint+.sep{display:none}}';
  document.head.appendChild(css);

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21c3-1 4-3 6-3s2 2 5 2 4-2 4-2"/><path d="M15 3l4 4-8 8H7v-4z"/></svg>';

  function ui() {
    var bar = $('#bar'), hl = $('#btnHL');
    if (!bar || !hl || $('#btnPen')) return false;
    var b = document.createElement('button');
    b.className = 'tb dsk'; b.id = 'btnPen'; b.title = 'القلم الحرّ للكتابة'; b.type = 'button';
    b.innerHTML = ICON + '<span class="lbl">قلم</span>';
    hl.parentNode.insertBefore(b, hl.nextSibling);
    b.addEventListener('click', function (e) { e.preventDefault(); setPen(!P.on); });
    var pop = $('#toolsPop'), ph = pop && pop.querySelector('[data-t="btnHL"]');
    if (pop) {
      var m = document.createElement('button'); m.type = 'button'; m.setAttribute('data-t', 'btnPen'); m.textContent = '✏️ قلم حرّ للكتابة';
      if (ph) pop.insertBefore(m, ph.nextSibling); else pop.insertBefore(m, pop.firstChild);
      m.addEventListener('click', function () { if (m.onclick) return; pop.classList.remove('open'); setPen(!P.on); });
    }
    var cols = ['#1a4fd0', '#111111', '#d32f2f', '#1b7a3a', '#ff7a00', '#8e24aa'];
    var h = '<span class="hint" style="font-weight:800;font-size:13px;color:#3a2a1a">✏️ اكتب بإصبعك أو بالقلم</span><span class="sep"></span>';
    cols.forEach(function (c, i) { h += '<span class="pw' + (i ? '' : ' on') + '" data-c="' + c + '" style="background:' + c + '"></span>'; });
    h += '<span class="sep"></span><button class="pb" data-w="s">رفيع</button><button class="pb on" data-w="m">متوسط</button><button class="pb" data-w="l">عريض</button>' +
      '<span class="sep"></span><button class="pb" id="penErase">ممحاة</button><button class="pb" id="penUndo">↶ تراجع</button><button class="pb" id="penClear">مسح الصفحة</button>' +
      '<button class="pb" id="penDone" style="background:#ff8a1e;color:#fff">تم ✓</button>';
    var pb = document.createElement('div'); pb.id = 'penBar'; pb.innerHTML = h; document.body.appendChild(pb);
    pb.querySelectorAll('.pw').forEach(function (s) {
      s.addEventListener('click', function () { pb.querySelectorAll('.pw').forEach(function (x) { x.classList.remove('on'); }); s.classList.add('on'); P.color = s.getAttribute('data-c'); P.erase = false; $('#penErase').classList.remove('on'); });
    });
    pb.querySelectorAll('[data-w]').forEach(function (s) {
      s.addEventListener('click', function () { pb.querySelectorAll('[data-w]').forEach(function (x) { x.classList.remove('on'); }); s.classList.add('on'); P.w = s.getAttribute('data-w'); });
    });
    $('#penErase').addEventListener('click', function () { P.erase = !P.erase; this.classList.toggle('on', P.erase); });
    $('#penUndo').addEventListener('click', function () { var k = P.hist.pop(); if (k != null && DATA[k] && DATA[k].length) { DATA[k].pop(); save(); redraw(); } });
    var arm = 0, clr = $('#penClear');
    clr.addEventListener('click', function () {
      if (!arm) { arm = 1; clr.textContent = 'اضغط للتأكيد'; clr.style.background = '#e8323a'; clr.style.color = '#fff'; setTimeout(function () { arm = 0; clr.textContent = 'مسح الصفحة'; clr.style.background = ''; clr.style.color = ''; }, 2500); return; }
      arm = 0; clr.textContent = 'مسح الصفحة'; clr.style.background = ''; clr.style.color = '';
      document.querySelectorAll('.slot canvas.penc').forEach(function (c) { delete DATA[c.getAttribute('data-p')]; });
      save(); redraw();
    });
    $('#penDone').addEventListener('click', function () { setPen(false); });
    // أدوات أخرى تُطفئ القلم
    document.addEventListener('click', function (e) {
      if (!P.on || !e.target.closest) return;
      if (e.target.closest('#btnHL')) { e.stopImmediatePropagation(); e.preventDefault(); setPen(false, true); }
      else if (e.target.closest('#btnNote')) setPen(false, true);
    }, true);
    return true;
  }

  function setPen(on, keepHL) {
    if (on === P.on) return;
    if (on) {
      if (document.body.classList.contains('nt')) { var nd = $('#noteDone'); if (nd) nd.click(); }
      if (!document.body.classList.contains('hl')) { var hb = $('#btnHL'); if (hb) hb.click(); }
      P.on = true; document.body.classList.add('pen');
      attachAll(); setTimeout(redraw, 60); setTimeout(redraw, 450);
    } else {
      P.on = false; document.body.classList.remove('pen'); stroke = null; cur = null;
      if (!keepHL && document.body.classList.contains('hl')) { var d = $('#hlDone'); if (d) d.click(); }
    }
  }

  /* ── اللوحات فوق الصفحات ── */
  var ro = window.ResizeObserver ? new ResizeObserver(function (es) { es.forEach(function (e) { draw(e.target); }); }) : null;
  function attach(hc) {
    var pg = hc.parentNode; if (!pg || pg.querySelector(':scope > canvas.penc')) return;
    var c = document.createElement('canvas'); c.className = 'penc'; c.setAttribute('data-p', hc.getAttribute('data-p'));
    if (hc.nextSibling) pg.insertBefore(c, hc.nextSibling); else pg.appendChild(c);
    if (ro) ro.observe(c);
    requestAnimationFrame(function () { draw(c); });
  }
  function attachAll() { document.querySelectorAll('canvas.hlc').forEach(attach); }
  function redraw() { document.querySelectorAll('canvas.penc').forEach(function (c) { draw(c); }); }

  function draw(c, live) {
    var w = c.offsetWidth, h = c.offsetHeight; if (!w || !h) return;
    var k = Math.min((window.devicePixelRatio || 1) * 2, 4, 2600 / w);
    var W = Math.round(w * k), H = Math.round(h * k);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    var g = c.getContext('2d'); g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
    var list = (DATA[c.getAttribute('data-p')] || []).slice(); if (live) list.push(live);
    list.forEach(function (s) { line(g, s, W, H); });
  }
  function line(g, s, W, H) {
    var p = s.p; if (!p || !p.length) return;
    g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = Math.max(1, s.w * H);
    if (p.length === 1) { g.beginPath(); g.arc(p[0][0] * W, p[0][1] * H, g.lineWidth / 2, 0, 7); g.fill(); return; }
    g.beginPath(); g.moveTo(p[0][0] * W, p[0][1] * H);
    for (var i = 1; i < p.length - 1; i++) {
      var mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
      g.quadraticCurveTo(p[i][0] * W, p[i][1] * H, mx * W, my * H);
    }
    var l = p[p.length - 1]; g.lineTo(l[0] * W, l[1] * H); g.stroke();
  }

  /* ── الرسم باللمس أو الفأرة أو القلم ── */
  var stroke = null, cur = null, pid = null;
  function pt(c, e) { var r = c.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1e4) / 1e4, Math.round((e.clientY - r.top) / r.height * 1e4) / 1e4]; }
  function eraseAt(c, q) {
    var k = c.getAttribute('data-p'), a = DATA[k]; if (!a || !a.length) return;
    var ar = c.offsetWidth / c.offsetHeight || 0.7, R = 0.018, n = a.length;
    DATA[k] = a.filter(function (s) { return !s.p.some(function (p) { var dx = (p[0] - q[0]) * ar, dy = p[1] - q[1]; return dx * dx + dy * dy < R * R; }); });
    if (DATA[k].length !== n) { save(); draw(c); }
  }
  function down(e) {
    if (!P.on) return; var c = e.target; if (!c.classList || !c.classList.contains('penc')) return;
    e.preventDefault(); e.stopPropagation();
    if (stroke) return; // إصبعٌ ثانٍ أثناء الكتابة
    try { c.setPointerCapture(e.pointerId); } catch (x) {}
    cur = c; pid = e.pointerId; var q = pt(c, e);
    if (P.erase) { stroke = { erase: true }; eraseAt(c, q); return; }
    stroke = { c: P.color, w: WID[P.w], p: [q] }; draw(c, stroke);
  }
  function move(e) {
    if (!stroke || !cur || e.pointerId !== pid) return; e.preventDefault(); e.stopPropagation();
    var evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || []; if (!evs.length) evs = [e];
    if (stroke.erase) { eraseAt(cur, pt(cur, e)); return; }
    evs.forEach(function (ev) {
      var q = pt(cur, ev), l = stroke.p[stroke.p.length - 1];
      if (Math.abs(q[0] - l[0]) + Math.abs(q[1] - l[1]) > 0.0012) stroke.p.push(q);
    });
    draw(cur, stroke);
  }
  function up(e) {
    if (!stroke || !cur || (e && e.pointerId !== pid)) return;
    if (e) e.stopPropagation();
    if (!stroke.erase) { var k = cur.getAttribute('data-p'); (DATA[k] = DATA[k] || []).push(stroke); P.hist.push(k); save(); }
    var c = cur; stroke = null; cur = null; pid = null; draw(c);
  }
  document.addEventListener('pointerdown', down, true);
  document.addEventListener('pointermove', move, true);
  document.addEventListener('pointerup', up, true);
  document.addEventListener('pointercancel', up, true);
  // منع التمرير والتكبير باللمس أثناء الكتابة على iOS القديم
  document.addEventListener('touchmove', function (e) { if (P.on && e.target.classList && e.target.classList.contains('penc')) e.preventDefault(); }, { passive: false });

  function init() {
    if (!ui()) return false;
    attachAll();
    var book = $('#book') || document.body;
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType !== 1) return; if (n.matches && n.matches('canvas.hlc')) attach(n); else if (n.querySelectorAll) n.querySelectorAll('canvas.hlc').forEach(attach); }); });
    }).observe(book, { childList: true, subtree: true });
    addEventListener('resize', function () { setTimeout(redraw, 120); });
    var fl = $('#btnFlat'); if (fl) fl.addEventListener('click', function () { setTimeout(redraw, 400); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && P.on) setPen(false); });
    return true;
  }
  var tries = 0;
  (function boot() { if (!init() && tries++ < 100) setTimeout(boot, 100); })();
})();
