/* Interactive pixel night sky behind the hero name. AK.sky.mount(el, sys) -> {destroy()} */
(function () {
  window.AK = window.AK || {};

  var CELL = 128;            // field stars are generated per cell from a hash, so a resize never reshuffles them
  var FRAME = 1000 / 30;
  var COLORS = ['#ffffff', '#ffffff', '#cfe6ff', '#9fd8ff', '#fff1c4'];
  // far, mid, near: average stars per cell, parallax reach in CSS px, block size in CSS px
  var LAYERS = [
    { n: 5.5, reach: 2, block: 1.25 },
    { n: 3.4, reach: 5, block: 2 },
    { n: 0.75, reach: 10, block: 2 }
  ];

  // Same coordinates as the original SVG (viewBox "-2 2 160 60"). arm: cross arm length in blocks
  var DIPPER = [
    { name: 'Alkaid', x: 4, y: 30, arm: 4, c: '#ffffff', at: 'below' },
    { name: 'Mizar', x: 40, y: 13, arm: 3, c: '#e6f2ff', at: 'below' },
    { name: 'Alcor', x: 44, y: 8, arm: 0, c: '#cfe6ff', at: 'aboveLeft' },
    { name: 'Alioth', x: 68, y: 9, arm: 4, c: '#ffffff', at: 'above' },
    { name: 'Megrez', x: 96, y: 17, arm: -1, c: '#fff1c4', at: 'inside' },
    { name: 'Phecda', x: 106, y: 52, arm: 3, c: '#e6f2ff', at: 'below' },
    { name: 'Merak', x: 152, y: 55, arm: 3, c: '#e6f2ff', at: 'below' },
    { name: 'Dubhe', x: 150, y: 12, arm: 4, c: '#ffffff', at: 'above' }
  ];
  var PATH = [0, 1, 3, 4, 7, 6, 5, 4]; // handle, then round the bowl

  var CSS =
    '.ak-sky-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;image-rendering:pixelated}' +
    '.ak-sky-dipper{position:absolute;margin:0;padding:0;background:transparent;border:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
    '.ak-sky-dipper:focus{outline:none}' +
    '.ak-sky-dipper:focus-visible{outline:2px dotted #ffd400;outline-offset:0}';

  function clamp(a, v, b) { return Math.max(a, Math.min(v, b)); }

  function rng(a, b, c) { // small seeded generator
    var s = (Math.imul(a + 977, 73856093) ^ Math.imul(b + 331, 19349663) ^ Math.imul(c + 7, 83492791)) >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCell(l, cx, cy) {
    var r = rng(cx, cy, l), n = Math.floor(LAYERS[l].n + r()), out = [];
    for (var i = 0; i < n; i++) {
      var bright = r() < 0.45;
      out.push({
        l: l,
        x: (cx + r()) * CELL, y: (cy + r()) * CELL,
        c: COLORS[Math.floor(r() * COLORS.length)],
        a: l === 0 ? 0.3 + r() * 0.35 : l === 1 ? (bright ? 1 : 0.4 + r() * 0.3) : 1,
        join: l === 2 || (l === 1 && bright),
        tw: r() < (l === 0 ? 0.25 : 0.5) ? 0.0012 + r() * 0.0022 : 0,
        ph: r() * 6.283,
        dim: 1
      });
    }
    return out;
  }

  function mount(el, sys) {
    sys = sys || {};
    if (!document.getElementById('ak-sky-css')) {
      var st = document.createElement('style');
      st.id = 'ak-sky-css'; st.textContent = CSS; document.head.appendChild(st);
    }

    var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.className = 'ak-sky-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ak-sky-dipper';
    btn.setAttribute('aria-label', 'Big Dipper: show constellation lines and star names');
    btn.setAttribute('aria-pressed', 'false');
    var old = { bg: el.style.background, sel: el.style.userSelect, wsel: el.style.webkitUserSelect, cur: el.style.cursor };
    el.style.background = 'linear-gradient(#03031a,#0a0c2e)';
    el.style.userSelect = el.style.webkitUserSelect = 'none';
    el.append(canvas, btn);

    var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    function isReduced() {
      try { if (sys.reduced) return !!sys.reduced(); } catch (e) { /* fall through */ }
      return !!(mq && mq.matches);
    }

    var W = 0, H = 0, dpr = 1, cells = new Map(), field = [], D = null;
    var reduced = isReduced(), onScreen = true, dead = false, raf = 0, last = 0;
    var target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
    var hover = false, focus = false, pinned = false, muted = false, prog = 0;
    var hot = null;                       // joinable star under the pointer
    var links = [], tail = null;          // visitor's constellation: [starA, starB] pairs, and the open end
    var shots = [], nextShot = performance.now() + 5000 + Math.random() * 6000;

    /* ---------- layout ---------- */
    function layout(pw, ph) {
      var w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      W = w; H = h; dpr = window.devicePixelRatio || 1;
      pw = pw || Math.round(w * dpr); ph = ph || Math.round(h * dpr);
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;

      // Dipper: the original size and place, with a little headroom for the names
      var phone = w < 600;
      var dw = phone ? Math.min(140, w * 0.45) : clamp(150, w * 0.24, 320);
      var right = phone ? 12 : clamp(12, w * 0.03, 40), top = phone ? 20 : clamp(20, w * 0.03, 36);
      var s = dw / 160, left = w - right - dw;
      D = { s: s, u: Math.max(1, Math.round(s * dpr)), font: phone ? 14 : 16, stars: DIPPER.map(function (d) {
        return { x: left + (d.x + 2) * s, y: top + (d.y - 2) * s };
      }) };
      var dub = D.stars[7];
      D.polaris = dub.y >= 40 && w - dub.x >= 46;
      btn.style.left = Math.round(left - 6) + 'px';
      btn.style.top = Math.round(top - 8) + 'px';
      btn.style.width = Math.round(dw + 12) + 'px';
      btn.style.height = Math.round(60 * s + 16) + 'px';
      buildPath();

      field = [];
      for (var l = 0; l < LAYERS.length; l++) {
        for (var cy = -1; cy <= Math.floor(h / CELL) + 1; cy++) {
          for (var cx = -1; cx <= Math.floor(w / CELL) + 1; cx++) {
            var k = l + ':' + cx + ':' + cy, c = cells.get(k);
            if (!c) cells.set(k, c = makeCell(l, cx, cy));
            for (var i = 0; i < c.length; i++) if (!nearDipper(c[i], left, top, dw)) {
              // Quieter on the left, where the name and facts sit
              var t = clamp(0, (c[i].x / w - 0.35) / 0.35, 1);
              c[i].dim = w < 700 ? 0.75 : 0.6 + 0.4 * t * t * (3 - 2 * t);
              field.push(c[i]);
            }
          }
        }
      }
    }

    function nearDipper(s, left, top, dw) {
      if (s.join && s.x > left - 12 && s.x < left + dw + 12 && s.y > top - 12 && s.y < top + dw * 0.375 + 12) return true;
      return D.stars.some(function (d) { return Math.abs(d.x - s.x) < 11 && Math.abs(d.y - s.y) < 11; });
    }

    // Pixel staircase between two points given in block units
    function line(x0, y0, x1, y1, put) {
      var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
      for (;;) {
        put(x0, y0);
        if (x0 === x1 && y0 === y1) return;
        var e2 = 2 * e;
        if (e2 >= dy) { e += dy; x0 += sx; }
        if (e2 <= dx) { e += dx; y0 += sy; }
      }
    }

    // Dipper lines as a flat list of blocks, so they can be drawn on progressively
    function buildPath() {
      var u = D.u, pts = [], reach = [];
      D.at = D.stars.map(function (p) { return { x: Math.round(p.x * dpr / u), y: Math.round(p.y * dpr / u) }; });
      reach[PATH[0]] = 0;
      for (var i = 1; i < PATH.length; i++) {
        var a = D.at[PATH[i - 1]], b = D.at[PATH[i]];
        line(a.x, a.y, b.x, b.y, function (x, y) { pts.push(x * u, y * u); });
        if (reach[PATH[i]] === undefined) reach[PATH[i]] = pts.length;
      }
      reach[2] = reach[1];
      D.pts = pts; D.reach = reach;
    }

    /* ---------- drawing ---------- */
    function pos(s) {
      var r = LAYERS[s.l].reach;
      return { x: Math.round((s.x - cur.x * r) * dpr), y: Math.round((s.y - cur.y * r) * dpr) };
    }

    function draw(now) {
      if (!W || !D) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var blocks = LAYERS.map(function (l) { return Math.max(1, Math.round(l.block * dpr)); });
      var ox = LAYERS.map(function (l) { return cur.x * l.reach; }), oy = LAYERS.map(function (l) { return cur.y * l.reach; });
      var u = blocks[1], i, s, x, y, a;

      drawLinks(u);
      for (i = 0; i < field.length; i++) {
        s = field[i];
        var b = blocks[s.l];
        x = Math.round((s.x - ox[s.l]) * dpr); y = Math.round((s.y - oy[s.l]) * dpr);
        a = s.a * s.dim;
        // Twinkle in three hard steps, like a palette swap
        var dip = 0;
        if (s.tw && !reduced) { var v = Math.sin(now * s.tw + s.ph); dip = v > 0.9 ? 2 : v > 0.6 ? 1 : 0; }
        ctx.fillStyle = s.c;
        if (s.l === 2) {
          ctx.globalAlpha = a * (0.55 - dip * 0.18);
          ctx.fillRect(x - b, y, b * 3, b);
          ctx.fillRect(x, y - b, b, b * 3);
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = a;
        } else ctx.globalAlpha = a * (1 - dip * 0.25);
        ctx.fillRect(x, y, b, b);
      }
      if (hot) drawBrackets(hot, u);
      drawDipper(now);
      drawShots(now, u);
      ctx.globalAlpha = 1;
    }

    function drawLinks(u) {
      if (!links.length && !tail) return;
      ctx.fillStyle = '#ff8fd0';
      ctx.globalAlpha = 0.6;
      for (var i = 0; i < links.length; i++) {
        var a = pos(links[i][0]), b = pos(links[i][1]);
        line(0, 0, Math.round((b.x - a.x) / u), Math.round((b.y - a.y) / u), function (x, y) {
          ctx.fillRect(a.x + x * u, a.y + y * u, u, u);
        });
      }
      if (tail) drawBrackets(tail, u);
    }

    function drawBrackets(s, u) {
      var p = pos(s), r = 4 * u;
      ctx.fillStyle = '#ff8fd0';
      ctx.globalAlpha = 0.8;
      for (var i = -1; i <= 1; i += 2) for (var j = -1; j <= 1; j += 2) {
        ctx.fillRect(p.x + i * r, p.y + j * r, u, u);
        ctx.fillRect(p.x + i * (r - u), p.y + j * r, u, u);
        ctx.fillRect(p.x + i * r, p.y + j * (r - u), u, u);
      }
    }

    function drawDipper(now) {
      var u = D.u, shown = Math.floor(D.pts.length / 2 * prog) * 2, i, p;
      if (shown) {
        ctx.fillStyle = '#7fb4ee';
        ctx.globalAlpha = 0.6;
        for (i = 0; i < shown; i += 2) ctx.fillRect(D.pts[i], D.pts[i + 1], u, u);
      }
      for (i = 0; i < DIPPER.length; i++) {
        var d = DIPPER[i], x = D.at[i].x * u, y = D.at[i].y * u;
        ctx.fillStyle = d.c;
        if (d.arm > 0) {
          ctx.globalAlpha = reduced ? 0.6 : Math.sin(now * 0.0013 + i * 1.9) > 0.75 ? 0.42 : 0.6;
          ctx.fillRect(x - d.arm * u, y, (d.arm * 2 + 1) * u, u);
          ctx.fillRect(x, y - d.arm * u, u, (d.arm * 2 + 1) * u);
          ctx.globalAlpha = 1;
          ctx.fillRect(x - u, y - u, 3 * u, 3 * u);
        } else {
          ctx.globalAlpha = d.arm ? 1 : 0.8;
          ctx.fillRect(x, y, d.arm ? 2 * u : u, d.arm ? 2 * u : u);
        }
      }
      if (!prog) return;

      ctx.font = Math.round(D.font * dpr) + 'px VT323, "Lucida Console", monospace';
      ctx.textBaseline = 'middle';
      for (i = 0; i < DIPPER.length; i++) if (D.reach[i] <= shown) label(DIPPER[i], D.stars[i]);

      if (D.polaris && prog === 1) {
        // Merak through Dubhe points at Polaris, which is far above the window
        var m = D.stars[6]; p = D.stars[7];
        var slope = (p.x - m.x) / (p.y - m.y);
        ctx.fillStyle = '#fff1c4';
        ctx.globalAlpha = 0.45;
        for (y = p.y - 14; y > 8; y -= 6) ctx.fillRect(Math.round((p.x + (y - p.y) * slope) * dpr), Math.round(y * dpr), u, u);
        ctx.globalAlpha = 0.8;
        ctx.textAlign = 'right';
        ctx.fillText('to Polaris', Math.round((p.x - 10) * dpr), Math.round(12 * dpr));
      }
    }

    function label(d, p) {
      var x = p.x, y = p.y, w = ctx.measureText(d.name).width / dpr, gap = Math.max(12, d.arm * D.s + 9);
      if (d.at === 'below') { x -= w / 2; y += gap; }
      else if (d.at === 'above' && !(d.name === 'Dubhe' && D.polaris)) { x -= w / 2; y -= gap; }
      else if (d.at === 'above') { x += 12; }
      else if (d.at === 'aboveLeft') { x -= w + 3; y -= 7; }
      else { x += D.s > 1.2 ? 11 : 7; y += D.s > 1.2 ? 14 : 12; }
      x = clamp(3, x, W - w - 3);
      ctx.fillStyle = '#dcebff';
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
      ctx.fillText(d.name, Math.round(x * dpr), Math.round(y * dpr));
    }

    function shoot(x, y, now) {
      if (shots.length >= 6) return;
      var dir = x > W * 0.45 ? -1 : 1, ang = 0.35 + Math.random() * 0.35;
      shots.push({ x: x, y: y, dx: Math.cos(ang) * dir, dy: Math.sin(ang), len: 240 + Math.random() * 180, t: now, ms: 750 + Math.random() * 250 });
    }

    function drawShots(now, u) {
      for (var i = shots.length - 1; i >= 0; i--) {
        var s = shots[i], k = (now - s.t) / s.ms;
        if (k >= 1) { shots.splice(i, 1); continue; }
        k = Math.max(0, k);
        var head = s.len * k, fade = k > 0.6 ? (1 - k) / 0.4 : 1, step = u / dpr;
        for (var j = 0; j < 26; j++) {
          var d = head - j * step * 1.4;
          if (d < 0) break;
          var x = Math.round((s.x + s.dx * d) * dpr / u) * u, y = Math.round((s.y + s.dy * d) * dpr / u) * u;
          ctx.fillStyle = j < 2 ? '#ffffff' : j < 9 ? '#cfe6ff' : '#9fd8ff';
          ctx.globalAlpha = fade * (1 - j / 26);
          ctx.fillRect(x, y, u, u);
          if (j === 0) { ctx.fillRect(x - u, y, 3 * u, u); ctx.fillRect(x, y - u, u, 3 * u); }
        }
      }
    }

    /* ---------- loop: 30 fps while visible; reduced motion draws only on change ---------- */
    function active() { return pinned || (!muted && (hover || focus)); }

    function step(now) {
      raf = 0;
      if (dead || reduced || !onScreen || document.hidden) return;
      raf = requestAnimationFrame(step);
      var dt = now - last;
      if (dt < FRAME - 4) return;
      last = now;
      dt = Math.min(dt, 100);
      var e = 1 - Math.pow(0.92, dt / FRAME);
      cur.x += (target.x - cur.x) * e;
      cur.y += (target.y - cur.y) * e;
      prog = clamp(0, prog + (active() ? dt / 650 : -dt / 220), 1);
      if (now > nextShot) {
        nextShot = now + 9000 + Math.random() * 12000;
        shoot(W * (0.5 + Math.random() * 0.45), H * Math.random() * 0.35, now);
      }
      draw(now);
    }

    function wake() {
      if (dead) return;
      if (reduced) {
        cur.x = cur.y = target.x = target.y = 0;
        shots.length = 0;
        prog = active() ? 1 : 0;
        draw(0);
      } else if (!raf && onScreen && !document.hidden) {
        last = performance.now();
        nextShot = Math.max(nextShot, last + 3000);
        raf = requestAnimationFrame(step);
      }
    }

    /* ---------- input ---------- */
    var off = [];
    function on(t, type, fn, opt) { t.addEventListener(type, fn, opt); off.push(function () { t.removeEventListener(type, fn, opt); }); }

    function local(e) { var r = el.getBoundingClientRect(); return { x: e.clientX - r.left - el.clientLeft, y: e.clientY - r.top - el.clientTop }; }

    function starAt(p, radius) {
      var best = null, bd = radius * radius;
      for (var i = 0; i < field.length; i++) if (field[i].join) {
        var s = field[i], r = LAYERS[s.l].reach, dx = s.x - cur.x * r - p.x, dy = s.y - cur.y * r - p.y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = s; }
      }
      return best;
    }

    function setHot(s) {
      if (s === hot) return;
      hot = s;
      el.style.cursor = s ? 'pointer' : old.cur;
      if (reduced) wake();
    }

    function clearLinks() {
      if (!links.length && !tail) return;
      links = []; tail = null;
      if (reduced) wake();
    }

    function join(s) {
      if (tail === s) tail = null;        // clicking the open end finishes the chain
      else {
        if (tail && !links.some(function (l) { return (l[0] === tail && l[1] === s) || (l[1] === tail && l[0] === s); })) links.push([tail, s]);
        if (links.length > 40) links.shift();
        tail = s;
      }
      if (reduced) wake();
    }

    on(document, 'pointermove', function (e) {
      if (e.pointerType !== 'mouse' || reduced || !onScreen) return;
      target.x = clamp(-1, e.clientX / innerWidth * 2 - 1, 1);
      target.y = clamp(-1, e.clientY / innerHeight * 2 - 1, 1);
    }, { passive: true });
    on(el, 'pointermove', function (e) {
      if (e.pointerType === 'mouse') setHot(btn.contains(e.target) ? null : starAt(local(e), 14));
    }, { passive: true });
    on(el, 'pointerleave', function () { setHot(null); });
    on(el, 'mousedown', function (e) { if (e.detail > 1) e.preventDefault(); }); // no stray text selection
    var touch = false;
    on(el, 'pointerdown', function (e) { touch = e.pointerType !== 'mouse'; }, { passive: true });
    on(el, 'click', function (e) {
      if (btn.contains(e.target)) return;
      var p = local(e), s = starAt(p, touch ? 22 : 14);
      if (s) join(s);
      else if (!reduced) shoot(p.x, p.y, performance.now());
    });
    on(el, 'dblclick', function (e) { if (!btn.contains(e.target)) clearLinks(); });
    on(document, 'keydown', function (e) {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      clearLinks();
      if (document.activeElement === btn) { pin(false); }
    });

    function pin(v) {
      pinned = v;
      muted = !v;                         // switching it off hides it even while hovered or focused
      btn.setAttribute('aria-pressed', String(v));
      if (reduced) wake();
    }
    on(btn, 'click', function () { pin(!pinned); });
    on(btn, 'pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = true; muted = false; if (reduced) wake(); } });
    on(btn, 'pointerleave', function () { hover = false; muted = false; if (reduced) wake(); });
    on(btn, 'focus', function () {
      focus = true;
      try { focus = btn.matches(':focus-visible'); } catch (e) { /* old browser: treat as visible */ }
      if (focus) muted = false;
      if (reduced) wake();
    });
    on(btn, 'blur', function () { focus = false; if (reduced) wake(); });

    /* ---------- observers ---------- */
    function relayout(pw, ph) { layout(pw, ph); if (!dead) { if (reduced || !raf) draw(reduced ? 0 : performance.now()); else draw(last); } }
    var ro = new ResizeObserver(function (es) {
      var b = es[es.length - 1].devicePixelContentBoxSize;
      if (b && b[0]) relayout(b[0].inlineSize, b[0].blockSize); else relayout();
    });
    try { ro.observe(canvas, { box: 'device-pixel-content-box' }); } catch (e) { ro.observe(canvas); }
    var io = window.IntersectionObserver ? new IntersectionObserver(function (es) {
      onScreen = es[es.length - 1].isIntersecting;
      if (onScreen) wake();
    }) : null;
    if (io) io.observe(el);
    on(document, 'visibilitychange', wake);
    if (mq && mq.addEventListener) on(mq, 'change', function () { reduced = isReduced(); wake(); });
    if (document.fonts && document.fonts.load) document.fonts.load('16px VT323').then(function () { if (reduced) wake(); }, function () {});

    layout();
    wake();

    return {
      destroy: function () {
        if (dead) return;
        dead = true;
        cancelAnimationFrame(raf);
        ro.disconnect();
        if (io) io.disconnect();
        off.forEach(function (f) { f(); });
        canvas.remove(); btn.remove();
        el.style.background = old.bg; el.style.userSelect = old.sel; el.style.webkitUserSelect = old.wsel; el.style.cursor = old.cur;
      }
    };
  }

  AK.sky = { mount: mount };
})();
