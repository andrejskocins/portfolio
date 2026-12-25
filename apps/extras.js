/* Desktop extras: right-click menu, screen savers and sound effects.
   All drawings and sounds are generated here; there are no image or audio files. */
(function () {
  'use strict';
  window.AK = window.AK || {};

  var SOURCE_URL = 'https://github.com/andrejskocins/portfolio';
  var IDLE_MS = 90000;            // override for testing: localStorage 'akSaverIdleMs'
  var WAKE_PX = 8;                // pointer travel that counts as a real movement
  var LONG_PRESS_MS = 550;
  var SAVERS = [
    { id: 'stars', name: 'Starfield' },
    { id: 'name', name: 'Bouncing name' },
    { id: 'pipes', name: 'Pipes' },
    { id: 'off', name: 'Off' }
  ];
  var KEY_WINDOWS = ['projects', 'work', 'about', 'contact', 'fsmd', 'esp32', 'terminal', 'tickets', 'mines', 'guestbook'];

  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }

  /* ---------- Sound ---------- */

  // Each note: [start s, length s, from Hz, to Hz, wave, level]
  var SOUNDS = {
    click: [[0, 0.03, 950, 620, 'triangle', 0.5]],
    open: [[0, 0.06, 392, 440, 'triangle', 0.7], [0.055, 0.09, 587, 659, 'triangle', 0.7]],
    close: [[0, 0.06, 587, 523, 'triangle', 0.7], [0.055, 0.09, 392, 330, 'triangle', 0.7]],
    error: [[0, 0.12, 208, 196, 'square', 0.3], [0.15, 0.2, 156, 147, 'square', 0.3]],
    ding: [[0, 0.55, 1047, 1047, 'sine', 0.7], [0, 0.3, 2637, 2637, 'sine', 0.18]],
    win: [[0, 0.1, 440, 440, 'square', 0.25], [0.1, 0.1, 554, 554, 'square', 0.25], [0.2, 0.1, 740, 740, 'square', 0.25], [0.32, 0.34, 880, 880, 'triangle', 0.8]],
    lose: [[0, 0.16, 370, 349, 'triangle', 0.8], [0.17, 0.16, 294, 277, 'triangle', 0.8], [0.34, 0.4, 220, 165, 'triangle', 0.8]],
    boot: [[0, 0.09, 988, 988, 'square', 0.22], [0.2, 0.07, 330, 330, 'triangle', 0.7], [0.28, 0.07, 494, 494, 'triangle', 0.7], [0.36, 0.22, 415, 415, 'triangle', 0.7]]
  };
  var soundOn = null, audio = null, master = null, gestured = false, lastAny = -1e9, lastPlayed = {};

  function hadGesture() {
    var ua = navigator.userActivation;
    return ua ? ua.hasBeenActive : gestured;
  }
  function closeAudio() {
    var a = audio;
    audio = master = null;
    if (a) { try { var p = a.close(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  }
  function schedule(notes) {
    var t0 = audio.currentTime + 0.005;
    notes.forEach(function (n) {
      var osc = audio.createOscillator(), gain = audio.createGain();
      var start = t0 + n[0], end = start + n[1];
      osc.type = n[4];
      osc.frequency.setValueAtTime(n[2], start);
      if (n[3] !== n[2]) osc.frequency.exponentialRampToValueAtTime(n[3], end);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(n[5], start + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain);
      gain.connect(master);
      osc.onended = function () { osc.disconnect(); gain.disconnect(); };
      osc.start(start);
      osc.stop(end + 0.02);
    });
  }
  AK.sound = {
    on: function () {
      if (soundOn === null) soundOn = read('akSound') === '1';
      return soundOn;
    },
    set: function (value) {
      var next = !!value, changed = next !== AK.sound.on();
      soundOn = next;
      write('akSound', next ? '1' : '0');
      if (!next) closeAudio();
      else if (changed) AK.sound.play('ding');
      // Lets any other sound switch on the page stay in step.
      if (changed) { try { window.dispatchEvent(new CustomEvent('ak-sound', { detail: { on: next } })); } catch (e) {} }
    },
    play: function (name) {
      try {
        if (!Object.prototype.hasOwnProperty.call(SOUNDS, name) || !AK.sound.on() || !hadGesture()) return;
        var now = performance.now();
        if (now - lastAny < 40 || now - (lastPlayed[name] || -1e9) < 120) return;
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        lastAny = lastPlayed[name] = now;
        if (!audio) {
          audio = new Ctx();
          master = audio.createGain();
          master.gain.value = 0.09;
          master.connect(audio.destination);
        }
        var a = audio;
        if (a.state === 'running') { schedule(SOUNDS[name]); return; }
        a.resume().then(function () {
          // Drop it if the browser took so long that the sound no longer fits the action.
          if (a === audio && performance.now() - now < 500) schedule(SOUNDS[name]);
        }).catch(function () {});
      } catch (e) {}
    }
  };

  /* ---------- Screen saver scenes: size(w, h), step(seconds), draw(ctx) ---------- */

  function rand(n) { return Math.floor(Math.random() * n); }

  function starScene() {
    var W, H, stars, DEPTH = 100, FOCAL = 60;
    function place(s, z) {
      s.x = (Math.random() - 0.5) * W * 1.4;
      s.y = (Math.random() - 0.5) * H * 1.4;
      s.z = z;
      s.c = Math.random() < 0.2 ? [255, 241, 196] : Math.random() < 0.3 ? [159, 216, 255] : [255, 255, 255];
      return s;
    }
    function outside(s) { var k = FOCAL / s.z; return s.z < 1.5 || Math.abs(s.x * k) > W / 2 + 3 || Math.abs(s.y * k) > H / 2 + 3; }
    return {
      scale: 3,
      size: function (w, h) {
        W = w; H = h; stars = [];
        var n = Math.max(90, Math.min(320, Math.round(w * h / 420)));
        for (var i = 0; i < n; i++) {
          var s = {}, tries = 0;
          do place(s, 2 + Math.random() * (DEPTH - 2)); while (outside(s) && ++tries < 30);
          stars.push(s);
        }
      },
      step: function (dt) {
        stars.forEach(function (s) {
          s.z -= dt * 11;
          if (outside(s)) place(s, DEPTH);
        });
      },
      draw: function (g) {
        g.fillStyle = '#03031a';
        g.fillRect(0, 0, W, H);
        stars.forEach(function (s) {
          var k = FOCAL / s.z, x = Math.round(W / 2 + s.x * k), y = Math.round(H / 2 + s.y * k);
          var size = s.z < 24 ? 3 : s.z < 55 ? 2 : 1;
          // New stars fade in from the distance instead of popping up.
          g.fillStyle = 'rgba(' + s.c.join(',') + ',' + Math.min(1, (DEPTH - s.z) / 45 + 0.04).toFixed(2) + ')';
          if (size === 3) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
          else g.fillRect(x, y, size, size);
        });
      }
    };
  }

  function nameScene() {
    var COLOURS = [[255, 212, 0], [255, 79, 184], [58, 160, 255], [57, 220, 90], [255, 140, 26]];
    var W, H, x, y, vx, vy, lines, font, tw, th, from = 0, to = 0, mix = 1, since = 9;
    return {
      scale: 1,
      size: function (w, h) {
        W = w; H = h;
        lines = w < 600 ? ['Andrejs', 'Kocins'] : ['Andrejs Kocins'];
        font = Math.round(Math.min(h * 0.2, w * (lines.length > 1 ? 0.17 : 0.09)));
        tw = 0.4 * font * Math.max(lines[0].length, 7); th = font * 0.8 * lines.length;
        x = Math.random() * Math.max(1, w - tw); y = Math.random() * Math.max(1, h - th);
        var v = Math.max(50, Math.min(110, w * 0.08));
        vx = Math.random() < 0.5 ? v : -v; vy = v * 0.72;
      },
      step: function (dt) {
        var hit = false;
        x += vx * dt; y += vy * dt;
        if (x < 0) { x = 0; vx = Math.abs(vx); hit = true; }
        if (x > W - tw) { x = Math.max(0, W - tw); vx = -Math.abs(vx); hit = true; }
        if (y < 0) { y = 0; vy = Math.abs(vy); hit = true; }
        if (y > H - th) { y = Math.max(0, H - th); vy = -Math.abs(vy); hit = true; }
        since += dt;
        mix = Math.min(1, mix + dt / 0.8);
        // The colour blends slowly and at most every two seconds, so corners never flash.
        if (hit && since > 2) { from = to; to = (to + 1) % COLOURS.length; mix = 0; since = 0; }
      },
      draw: function (g) {
        g.fillStyle = '#000';
        g.fillRect(0, 0, W, H);
        g.font = font + 'px VT323,"Lucida Console",monospace';
        g.textBaseline = 'alphabetic';
        tw = Math.max.apply(null, lines.map(function (l) { return g.measureText(l).width; }));
        var a = COLOURS[from], b = COLOURS[to];
        g.fillStyle = 'rgb(' + a.map(function (c, i) { return Math.round(c + (b[i] - c) * mix); }).join(',') + ')';
        lines.forEach(function (l, i) { g.fillText(l, Math.round(x), Math.round(y + font * (0.64 + 0.8 * i))); });
      }
    };
  }

  function pipeScene() {
    var C = 8; // cell size in canvas pixels
    var DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    var COLOURS = [ // body, light, dark
      ['#d8a800', '#ffe680', '#7a5c00'], ['#d63c98', '#ff9fd8', '#7a1450'], ['#2f86d8', '#9fd8ff', '#124a80'],
      ['#2fa848', '#9cf0ac', '#145c24'], ['#d87418', '#ffc48c', '#7c3c04'], ['#a8a8a8', '#f0f0f0', '#585858']
    ];
    var W, H, cols, rows, used, filled, pipes, queue, wait, wipe, hue = rand(6);
    function free(x, y) { return x >= 0 && y >= 0 && x < cols && y < rows && !used[y * cols + x]; }
    function take(x, y) { used[y * cols + x] = 1; filled++; }
    function reset() { used = new Uint8Array(cols * rows); filled = 0; pipes = []; wait = 0; wipe = null; }
    function spawn() {
      for (var i = 0; i < 60; i++) {
        var x = rand(cols), y = rand(rows);
        if (free(x, y)) {
          take(x, y);
          hue = (hue + 1) % COLOURS.length;
          queue.push(['joint', x, y, hue]);
          return { x: x, y: y, d: rand(4), c: hue, left: 30 + rand(50) };
        }
      }
      return null;
    }
    // Moves a pipe one cell on; returns false when it is finished or boxed in.
    function grow(p) {
      var turn = Math.random() < 0.22, options = [p.d, (p.d + 1) % 4, (p.d + 3) % 4];
      if (Math.random() < 0.5) options = [options[0], options[2], options[1]];
      if (turn) options.push(options.shift());
      for (var i = 0; i < 3 && p.left > 0; i++) {
        var d = options[i], nx = p.x + DIRS[d][0], ny = p.y + DIRS[d][1];
        if (!free(nx, ny)) continue;
        take(nx, ny);
        queue.push(['link', p.x, p.y, p.c, d]);
        if (d !== p.d) queue.push(['joint', p.x, p.y, p.c]);
        p.x = nx; p.y = ny; p.d = d; p.left--;
        return true;
      }
      queue.push(['joint', p.x, p.y, p.c]);
      return false;
    }
    function tick() {
      if (wipe) {
        for (var i = Math.ceil(cols * rows / 26); i > 0 && wipe.length; i--) queue.push(['clear', wipe.pop()]);
        if (!wipe.length) reset();
        return;
      }
      pipes = pipes.filter(grow);
      if (filled > cols * rows * 0.55) {
        // Clear the picture cell by cell in random order, then start again.
        wipe = [];
        for (var c = 0; c < cols * rows; c++) wipe.push(c);
        for (var j = wipe.length - 1; j > 0; j--) { var k = rand(j + 1), t = wipe[j]; wipe[j] = wipe[k]; wipe[k] = t; }
        return;
      }
      while (pipes.length < 2) { var p = spawn(); if (!p) break; pipes.push(p); }
    }
    return {
      scale: 3,
      warm: 14,
      size: function (w, h) {
        W = w; H = h; cols = Math.ceil(w / C); rows = Math.ceil(h / C);
        queue = [['all']];
        reset();
      },
      step: function (dt) {
        wait += dt;
        while (wait > 0.07) { wait -= 0.07; tick(); }
      },
      draw: function (g) {
        queue.forEach(function (q) {
          if (q[0] === 'all') { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); return; }
          if (q[0] === 'clear') { g.fillStyle = '#000'; g.fillRect(q[1] % cols * C, Math.floor(q[1] / cols) * C, C, C); return; }
          var x = q[1] * C, y = q[2] * C, col = COLOURS[q[3]];
          if (q[0] === 'joint') {
            g.fillStyle = col[2]; g.fillRect(x + 1, y, 6, 8); g.fillRect(x, y + 1, 8, 6);
            g.fillStyle = col[0]; g.fillRect(x + 1, y + 1, 6, 5); g.fillRect(x + 1, y + 1, 5, 6);
            g.fillStyle = col[1]; g.fillRect(x + 2, y + 2, 2, 2);
            return;
          }
          var d = DIRS[q[4]], flat = d[0] !== 0;
          var bx = flat ? Math.min(x, x + d[0] * C) + 4 : x + 2, by = flat ? y + 2 : Math.min(y, y + d[1] * C) + 4;
          g.fillStyle = col[0]; g.fillRect(bx, by, flat ? C : 4, flat ? 4 : C);
          g.fillStyle = col[1]; g.fillRect(bx, by, flat ? C : 1, flat ? 1 : C);
          g.fillStyle = col[2]; g.fillRect(flat ? bx : bx + 3, flat ? by + 3 : by, flat ? C : 1, flat ? 1 : C);
        });
        queue = [];
      }
    };
  }
  var SCENES = { stars: starScene, name: nameScene, pipes: pipeScene };

  /* ---------- Styles ---------- */

  var CSS =
    '.ak-extras-menu{position:fixed;z-index:9000;width:210px;max-width:calc(100vw - 8px);max-height:calc(100vh - 8px);overflow-y:auto;padding:3px;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}' +
    '.ak-extras-item{display:flex;align-items:center;gap:6px;width:100%;min-height:32px;padding:2px 10px 2px 6px;background:transparent;border:0;color:#000;font:13px Tahoma,Verdana,sans-serif;text-align:left;cursor:pointer}' +
    '.ak-extras-item:focus,.ak-extras-item[aria-expanded=true]{background:var(--title);color:#fff;outline:none}' +
    '.ak-extras-item[aria-disabled=true]{color:#505050;cursor:default}' +
    '.ak-extras-item[aria-disabled=true]:focus{color:#fff}' +
    '.ak-extras-mark{width:14px;flex:none;text-align:center}' +
    '.ak-extras-arrow{margin-left:auto;font-size:10px}' +
    '.ak-extras-sep{border-top:1px solid #808080;border-bottom:1px solid #fff;margin:3px 4px}' +
    '.ak-extras-inline{margin:0 4px 4px 18px;padding:2px;border:1px solid;border-color:#808080 #fff #fff #808080}' +
    '.ak-extras-saver{position:fixed;inset:0;z-index:2147483000;background:#000;cursor:none;touch-action:none;overflow:hidden}' +
    '.ak-extras-saver canvas{display:block;width:100%;height:100%;image-rendering:pixelated}' +
    '.ak-extras-hint{position:absolute;left:0;right:0;bottom:24px;text-align:center}' +
    '.ak-extras-hint span{background:#000;color:#fff;padding:4px 10px;font:14px Tahoma,Verdana,sans-serif}' +
    '@media (forced-colors:active){.ak-extras-item:focus{outline:2px solid Highlight;outline-offset:-2px}}';

  function injectCss() {
    if (document.getElementById('ak-extras-css')) return;
    var s = document.createElement('style');
    s.id = 'ak-extras-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ---------- Desktop behaviour ---------- */

  var current = null;

  function init(opts) {
    if (current) current.destroy();
    var desktop = opts && opts.desktop, sys = (opts && opts.sys) || AK.sys || {};
    if (!desktop) return { destroy: function () {} };
    injectCss();

    var offs = [], dead = false;
    function listen(target, type, fn, options) {
      target.addEventListener(type, fn, options);
      var off = function () { target.removeEventListener(type, fn, options); };
      offs.push(off);
      return off;
    }
    function call(name) {
      try {
        if (typeof sys[name] === 'function') return sys[name].apply(sys, [].slice.call(arguments, 1));
      } catch (e) {}
      return undefined;
    }
    function reduced() {
      var r = call('reduced');
      if (r !== undefined) return !!r;
      try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
    }
    function desktopShown() {
      if (!desktop.isConnected || !desktop.getClientRects().length) return false;
      return getComputedStyle(desktop).visibility !== 'hidden' && !document.querySelector('.shutdown');
    }

    /* ----- Swallowing the input that wakes the screen ----- */

    var releaseSwallow = null;
    function eat(e) {
      e.stopImmediatePropagation();
      if (e.cancelable && !(e.type.indexOf('key') === 0 && (e.ctrlKey || e.metaKey || e.altKey))) e.preventDefault();
    }
    // Blocks the rest of a press, key or wheel gesture until it has ended.
    function swallow(kind, code) {
      if (releaseSwallow) releaseSwallow();
      var types = {
        pointer: ['pointerdown', 'mousedown', 'touchstart', 'touchmove', 'touchend', 'pointerup', 'pointercancel', 'mouseup', 'click', 'auxclick', 'dblclick', 'contextmenu'],
        key: ['keydown', 'keypress', 'keyup'],
        wheel: ['wheel']
      }[kind];
      var timer = 0, began = performance.now();
      function done() {
        clearTimeout(timer);
        types.forEach(function (t) { window.removeEventListener(t, on, { capture: true }); });
        if (releaseSwallow === done) releaseSwallow = null;
      }
      function endIn(ms) { clearTimeout(timer); timer = setTimeout(done, ms); }
      function on(e) {
        if (kind === 'key' && e.type !== 'keypress' && (e.code !== code || (e.type === 'keydown' && !e.repeat))) { done(); return; }
        eat(e);
        if (e.type === 'keyup') done();
        else if (kind === 'pointer' && /^(pointerup|pointercancel|touchend|mouseup|click|auxclick|contextmenu)$/.test(e.type)) endIn(350);
        else if (kind === 'wheel' && performance.now() - began < 1000) endIn(200);
      }
      types.forEach(function (t) { window.addEventListener(t, on, { capture: true, passive: false }); });
      releaseSwallow = done;
      endIn(kind === 'wheel' ? 200 : 4000);
    }

    /* ----- Screen saver ----- */

    var saver = null, idleTimer = 0, lastActive = performance.now(), px = null, py = null;

    function choice() {
      var id = read('akSaver');
      return SAVERS.some(function (s) { return s.id === id; }) ? id : (memChoice || 'stars');
    }
    var memChoice = null;
    function setChoice(id) { memChoice = id; write('akSaver', id); active(); }
    function idleMs() {
      var n = parseInt(read('akSaverIdleMs'), 10);
      return n >= 500 ? n : IDLE_MS;
    }
    function busy() {
      if (document.hidden || document.fullscreenElement || reduced() || !desktopShown()) return true;
      var a = document.activeElement;
      while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
      if (a && (a.isContentEditable || /^(TEXTAREA|SELECT|IFRAME)$/.test(a.tagName) || a.getAttribute('role') === 'textbox' ||
        (a.tagName === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|color|file|image)$/.test(a.type)))) return true;
      return [].some.call(document.querySelectorAll('video'), function (v) { return !v.paused && !v.ended; });
    }
    function arm(ms) { clearTimeout(idleTimer); if (!dead) idleTimer = setTimeout(checkIdle, ms); }
    function checkIdle() {
      if (saver || dead || document.hidden || choice() === 'off') return; // re-armed on stop, return or a new choice
      var left = idleMs() - (performance.now() - lastActive);
      if (left > 5) arm(left);
      else if (busy()) arm(Math.min(5000, idleMs()));
      else startSaver(choice(), false);
    }
    function active() { lastActive = performance.now(); if (!saver) arm(idleMs()); }
    var lastArm = 0;
    function onActivity(e) {
      gestured = gestured || e.type !== 'pointermove';
      if (e.type === 'pointermove') {
        // Browsers send move events when the page changes under a resting pointer; ignore those.
        if (e.clientX === px && e.clientY === py) return;
        px = e.clientX; py = e.clientY;
      }
      lastActive = performance.now();
      if (!saver && lastActive - lastArm > 1000) { lastArm = lastActive; checkIdleSoon(); }
    }
    function checkIdleSoon() { arm(idleMs()); }

    function startSaver(id, preview) {
      if (saver || !SCENES[id]) return;
      closeMenu(false);
      clearTimeout(idleTimer);
      var still = reduced(), scene = SCENES[id]();
      var box = document.createElement('div'), canvas = document.createElement('canvas'), g = canvas.getContext('2d');
      if (!g) return;
      box.className = 'ak-extras-saver';
      box.setAttribute('aria-hidden', 'true');
      box.appendChild(canvas);
      if (still) {
        var hint = document.createElement('div'), words = document.createElement('span');
        hint.className = 'ak-extras-hint';
        words.textContent = 'Press any key or tap to go back';
        hint.appendChild(words);
        box.appendChild(hint);
      }
      document.body.appendChild(box);

      var raf = 0, last = 0, began = performance.now(), ox = preview ? null : px, oy = preview ? null : py, mine = [];
      function on(target, type, fn) {
        target.addEventListener(type, fn, { capture: true, passive: false });
        mine.push(function () { target.removeEventListener(type, fn, { capture: true }); });
      }
      function fit() {
        var dpr = scene.scale === 1 ? Math.min(2, window.devicePixelRatio || 1) : 1 / scene.scale;
        var w = Math.max(1, Math.ceil(box.clientWidth * dpr)), h = Math.max(1, Math.ceil(box.clientHeight * dpr));
        canvas.width = w; canvas.height = h;
        scene.size(w, h);
        if (still) for (var t = scene.warm || 2; t > 0; t -= 0.05) scene.step(0.05);
        scene.draw(g);
      }
      function frame(t) {
        raf = requestAnimationFrame(frame);
        if (last) scene.step(Math.min(0.05, (t - last) / 1000));
        last = t;
        scene.draw(g);
      }
      saver = {
        stop: function () {
          cancelAnimationFrame(raf);
          mine.forEach(function (off) { off(); });
          box.remove();
          saver = null;
          active();
        }
      };
      on(window, 'pointermove', function (e) {
        e.stopImmediatePropagation();
        px = e.clientX; py = e.clientY;
        // After "Preview now" the hand is still settling, so wait a moment before measuring.
        if (ox === null || (preview && performance.now() - began < 500)) { ox = px; oy = py; return; }
        if (Math.abs(px - ox) + Math.abs(py - oy) > WAKE_PX) saver.stop();
      });
      on(window, 'pointerdown', function (e) { eat(e); saver.stop(); swallow('pointer'); });
      on(window, 'touchstart', function (e) { eat(e); saver.stop(); swallow('pointer'); });
      on(window, 'wheel', function (e) { eat(e); saver.stop(); swallow('wheel'); });
      on(window, 'keydown', function (e) {
        eat(e);
        if (e.repeat) return; // the key that started a preview may still be held
        saver.stop();
        swallow('key', e.code);
      });
      on(window, 'resize', fit);
      fit();
      if (!still) {
        if (box.animate) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
        raf = requestAnimationFrame(frame);
      }
      if (id === 'name' && document.fonts && document.fonts.load) {
        // A still picture has to be redrawn once the pixel font is ready.
        document.fonts.load('40px VT323').then(function () { if (still && saver && box.isConnected) scene.draw(g); }, function () {});
      }
    }

    /* ----- Right-click menu ----- */

    var menu = null; // { root, main, sub, subFor, inline, back, off, timer }

    // Wallpaper means: nothing between the pointer and the desktop is a window, a control or painted.
    function isWallpaper(node) {
      if (!node || !desktopShown()) return false;
      if (node === document.body || node === document.documentElement) return true;
      if (!desktop.contains(node)) return false;
      for (var n = node; n && n !== desktop; n = n.parentElement) {
        if (n.matches('.win,a,button,input,textarea,select,label,summary,img,video,canvas,svg,iframe,[contenteditable],[tabindex],[role=button],[role=dialog],[role=menu]')) return false;
        var cs = getComputedStyle(n);
        if (cs.backgroundImage !== 'none' || !/^(transparent|rgba\(.*, 0\))$/.test(cs.backgroundColor)) return false;
      }
      return true;
    }

    function entries() {
      var list = [], wins = call('windows') || [], themes = call('themes') || [], theme = call('theme'), saverId = choice();
      var open = KEY_WINDOWS.map(function (id) { return wins.filter(function (w) { return w.id === id; })[0]; }).filter(Boolean);
      if (open.length) list.push({ label: 'Open', sub: open.map(function (w) {
        return { label: w.short || w.title || w.id, run: function () { call('open', w.id); } };
      }) });
      if (themes.length) list.push({ label: 'Desktop colours', sub: themes.map(function (t) {
        return { label: t.name, role: 'menuitemradio', on: t.id === theme, run: function () { call('setTheme', t.id); } };
      }) });
      list.push({ label: 'Screen saver', sub: SAVERS.map(function (s) {
        return { label: s.name, role: 'menuitemradio', on: s.id === saverId, run: function () { setChoice(s.id); } };
      }).concat([null, { label: 'Preview now', disabled: saverId === 'off', run: function () { startSaver(saverId, true); } }]) });
      list.push(null);
      list.push({ label: 'Sound', role: 'menuitemcheckbox', on: AK.sound.on(), run: function () { AK.sound.set(!AK.sound.on()); } });
      list.push(null);
      list.push({ label: 'View source', run: function () {
        if (typeof sys.url === 'function') call('url', SOURCE_URL);
        else window.open(SOURCE_URL, '_blank', 'noopener');
      } });
      if (typeof sys.message === 'function') list.push({ label: 'About this desktop', run: function () {
        call('message', 'About this desktop', 'The portfolio of Andrejs Kocins, styled after a mid-1990s PC desktop. The screen savers and sounds are generated by code in your browser.');
      } });
      return list;
    }

    function fill(box, list) {
      list.forEach(function (it) {
        if (!it) {
          var sep = document.createElement('div');
          sep.className = 'ak-extras-sep';
          sep.setAttribute('role', 'separator');
          box.appendChild(sep);
          return;
        }
        var b = document.createElement('button'), mark = document.createElement('span'), label = document.createElement('span');
        b.type = 'button';
        b.tabIndex = -1;
        b.className = 'ak-extras-item';
        b.setAttribute('role', it.role || 'menuitem');
        if (it.role) b.setAttribute('aria-checked', it.on ? 'true' : 'false');
        if (it.disabled) b.setAttribute('aria-disabled', 'true');
        mark.className = 'ak-extras-mark';
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = it.on ? (it.role === 'menuitemradio' ? '●' : '✓') : '';
        label.textContent = it.label;
        b.append(mark, label);
        if (it.sub) {
          b.setAttribute('aria-haspopup', 'menu');
          b.setAttribute('aria-expanded', 'false');
          var arrow = document.createElement('span');
          arrow.className = 'ak-extras-arrow';
          arrow.setAttribute('aria-hidden', 'true');
          arrow.textContent = '▶';
          b.appendChild(arrow);
        }
        b.addEventListener('click', function () { choose(b, it); });
        b.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') hover(b, it); });
        b.akItem = it;
        box.appendChild(b);
      });
    }
    function itemsOf(box) {
      return [].filter.call(box.querySelectorAll('.ak-extras-item'), function (b) { return b.parentElement === box; });
    }
    function focusItem(b) { if (b) { b.focus({ preventScroll: true }); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); } }
    function clamp(v, size, max) { return Math.max(4, Math.min(v, max - size - 4)); }

    function choose(b, it) {
      if (it.disabled) return;
      if (it.sub) {
        if (menu.subFor === b && !menu.byHover) closeSub(); else openSub(b, it, true);
        if (menu) menu.byHover = false;
        return;
      }
      closeMenu(true);
      it.run();
    }
    function hover(b, it) {
      if (!menu || menu.hovered === b) return;
      menu.hovered = b;
      b.focus({ preventScroll: true });
      clearTimeout(menu.timer);
      if (menu.inline || (menu.sub && menu.sub.contains(b))) return;
      if (menu.subFor === b) return;
      // A short delay lets the pointer cut the corner on its way into an open submenu.
      menu.timer = setTimeout(function () {
        if (!menu || menu.hovered !== b) return;
        closeSub();
        if (it.sub) { openSub(b, it, false); menu.byHover = true; }
      }, 220);
    }
    function closeSub() {
      if (!menu || !menu.sub) return;
      var had = menu.sub.contains(document.activeElement);
      menu.sub.remove();
      menu.subFor.setAttribute('aria-expanded', 'false');
      if (had) focusItem(menu.subFor);
      menu.sub = menu.subFor = null;
      menu.byHover = false;
    }
    function openSub(b, it, focus) {
      clearTimeout(menu.timer);
      if (menu.subFor !== b) {
        closeSub();
        var sub = document.createElement('div');
        sub.setAttribute('role', 'menu');
        sub.setAttribute('aria-label', it.label);
        fill(sub, it.sub);
        menu.sub = sub;
        menu.subFor = b;
        b.setAttribute('aria-expanded', 'true');
        if (menu.inline) {
          sub.className = 'ak-extras-inline';
          b.after(sub);
          place(menu.main, menu.x, menu.y);
        } else {
          sub.className = 'win ak-extras-menu';
          menu.root.appendChild(sub);
          var r = b.getBoundingClientRect(), w = sub.offsetWidth;
          place(sub, r.right + w + 4 <= document.documentElement.clientWidth ? r.right - 2 : r.left - w + 2, r.top - 5);
        }
      }
      if (focus) {
        var all = itemsOf(menu.sub);
        focusItem(all.filter(function (x) { return x.getAttribute('aria-checked') === 'true'; })[0] || all[0]);
      }
    }
    function place(box, x, y) {
      box.style.left = clamp(x, box.offsetWidth, document.documentElement.clientWidth) + 'px';
      box.style.top = clamp(y, box.offsetHeight, document.documentElement.clientHeight || innerHeight) + 'px';
    }

    function openMenu(x, y) {
      closeMenu(true);
      var root = document.createElement('div'), main = document.createElement('div');
      root.className = 'y2k ak-extras-root';
      var title = getComputedStyle(desktop).getPropertyValue('--title').trim();
      root.style.setProperty('--title', title || '#000080');
      main.className = 'win ak-extras-menu';
      main.setAttribute('role', 'menu');
      main.setAttribute('aria-label', 'Desktop');
      fill(main, entries());
      root.appendChild(main);
      document.body.appendChild(root);
      menu = { root: root, main: main, sub: null, subFor: null, inline: innerWidth < 600, x: x, y: y, back: document.activeElement, timer: 0, hovered: null, byHover: false };
      place(main, x, y);
      root.addEventListener('keydown', onMenuKey);
      root.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); });
      focusItem(itemsOf(main)[0]);
      call('play', 'click');
    }
    function closeMenu(giveFocusBack) {
      if (!menu) return;
      var m = menu;
      menu = null;
      clearTimeout(m.timer);
      var had = m.root.contains(document.activeElement);
      m.root.remove();
      if (giveFocusBack !== false || had) {
        if (m.back && m.back !== document.body && m.back.isConnected && m.back.focus) m.back.focus({ preventScroll: true });
      }
    }
    function onMenuKey(e) {
      if (!menu) return;
      e.stopPropagation(); // the page has its own Escape and letter shortcuts
      var b = document.activeElement, box = menu.sub && menu.sub.contains(b) ? menu.sub : menu.main;
      var all = itemsOf(box), i = all.indexOf(b), it = b && b.akItem, k = e.key;
      if (k === 'ArrowDown') focusItem(all[(i + 1) % all.length]);
      else if (k === 'ArrowUp') focusItem(all[(i - 1 + all.length) % all.length]);
      else if (k === 'Home') focusItem(all[0]);
      else if (k === 'End') focusItem(all[all.length - 1]);
      else if (k === 'ArrowRight') { if (it && it.sub) openSub(b, it, true); }
      else if (k === 'ArrowLeft') { if (box === menu.sub) closeSub(); }
      else if (k === 'Escape') { if (menu.sub) closeSub(); else closeMenu(true); }
      else if (k === 'Tab') closeMenu(true);
      else if (k.length === 1 && k !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        for (var n = 1; n <= all.length; n++) {
          var c = all[(i + n) % all.length];
          if (c.akItem.label.toLowerCase().indexOf(k.toLowerCase()) === 0) { focusItem(c); break; }
        }
      } else return; // Enter and Space press the button as usual
      e.preventDefault();
    }

    /* ----- Long press on touch screens ----- */

    var press = null, pressedAt = -1e9;
    function cancelPress() { if (press) { clearTimeout(press.timer); press = null; } }

    listen(document, 'pointerdown', function (e) {
      if (menu && !menu.root.contains(e.target)) closeMenu(true);
      cancelPress();
      if (e.pointerType !== 'touch' || !e.isPrimary || menu || !isWallpaper(e.target)) return;
      press = { x: e.clientX, y: e.clientY, timer: setTimeout(function () {
        var p = press;
        press = null;
        if (!p || dead) return;
        pressedAt = performance.now();
        openMenu(p.x, p.y);
        swallow('pointer'); // lifting the finger must not press anything
      }, LONG_PRESS_MS) };
    }, true);
    listen(document, 'pointermove', function (e) {
      if (press && Math.abs(e.clientX - press.x) + Math.abs(e.clientY - press.y) > 10) cancelPress();
    }, { capture: true, passive: true });
    listen(document, 'pointerup', cancelPress, true);
    listen(document, 'pointercancel', cancelPress, true);

    listen(document, 'contextmenu', function (e) {
      if (e.defaultPrevented) return;
      if (performance.now() - pressedAt < 1500 && menu) { e.preventDefault(); return; }
      if (e.shiftKey && e.button === 2) return; // Shift + right-click keeps the browser's own menu
      if (!isWallpaper(e.target)) return;
      e.preventDefault();
      cancelPress();
      var keyboard = e.button !== 2 && e.pointerType !== 'touch' && e.pointerType !== 'pen' && !e.ctrlKey;
      openMenu(keyboard ? innerWidth / 2 - 105 : e.clientX, keyboard ? innerHeight / 3 : e.clientY);
    });
    listen(window, 'scroll', function (e) {
      cancelPress();
      if (menu && !(e.target instanceof Element && menu.root.contains(e.target))) closeMenu(true);
    }, { capture: true, passive: true });
    listen(window, 'resize', function () { cancelPress(); closeMenu(true); });
    listen(window, 'blur', function () { cancelPress(); closeMenu(true); });

    ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) {
      listen(window, t, onActivity, { capture: true, passive: true });
    });
    listen(document, 'visibilitychange', function () {
      if (document.hidden) { cancelPress(); closeMenu(true); clearTimeout(idleTimer); if (saver) saver.stop(); }
      else active();
    });
    active();

    current = {
      preview: function (id) { startSaver(id || choice(), true); },
      destroy: function () {
        if (dead) return;
        dead = true;
        cancelPress();
        closeMenu(true);
        if (saver) saver.stop();
        if (releaseSwallow) releaseSwallow();
        clearTimeout(idleTimer);
        offs.forEach(function (off) { off(); });
        closeAudio();
        var css = document.getElementById('ak-extras-css');
        if (css) css.remove();
        current = null;
      }
    };
    return current;
  }

  AK.extras = { init: init };
})();
