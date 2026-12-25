/* ESP32 web server demo: a simulated board, a simulated browser and the traffic between them.
   Nothing here touches the network. */
(function () {
  window.AK = window.AK || {}; AK.apps = AK.apps || {};

  var HOST = '192.168.4.1', LOG_MAX = 200, TIMEOUT = 3000;
  var P = 'ak-esp32-';

  /* ".E-x" becomes ".ak-esp32-x" */
  var CSS = [
    '.E-root{position:relative;display:flex;flex-direction:column;gap:6px;min-height:100%;padding:6px;font:13px/1.4 Tahoma,Verdana,sans-serif;color:#000}',
    '.E-wide{height:100%;min-height:520px}',
    '.E-note{margin:0;padding:4px 8px;background:#ffffe1;border:1px solid #808080}',
    '.E-stage{display:flex;flex-direction:column;gap:6px;min-width:0}',
    '.E-wide .E-stage{flex:1;min-height:0;display:grid;grid-template-columns:minmax(290px,5fr) minmax(330px,6fr)}',
    '.E-left{display:contents}',
    '.E-wide .E-left{display:flex;flex-direction:column;gap:6px;min-width:0;min-height:0}',
    '.E-fig{margin:0;background:#33473f;line-height:0}',
    '.E-wide .E-fig{flex:1;min-height:0;display:flex}',
    '.E-fig svg{display:block;width:100%;height:auto;max-height:200px}',
    '.E-wide .E-fig svg{height:100%;max-height:none}',
    '.E-stick .E-fig{position:sticky;top:0;z-index:2}',
    '.E-stick .E-browser :is(button,input),.E-stick .E-mon :is(button,.E-log){scroll-margin-top:212px}', // keep focus clear of the pinned board
    '.E-fig text{font:14px VT323,"Lucida Console",monospace;fill:#222}',
    '.E-lbl{paint-order:stroke;stroke:#e8e4d4;stroke-width:4px}',
    '.E-fig .E-inv{fill:#fff}',
    '.E-hit{cursor:pointer;touch-action:manipulation}',
    '.E-horn{transform-box:view-box;transform-origin:278px 62px;transition:transform .25s linear}',
    '.E-waves{opacity:0}.E-rx .E-waves{opacity:1}',
    '.E-ctl{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
    '.E-ctl .btn{padding:4px 10px;touch-action:manipulation;user-select:none}',
    '.E-ctl .btn.E-down{border-color:#404040 #fff #fff #404040;box-shadow:inset 1px 1px 0 #808080}',
    '.E-light{display:flex;align-items:center;gap:8px;flex:1 1 220px;min-height:36px}',
    '.E-light input{flex:1;min-width:80px;height:32px;margin:0}',
    '.E-browser{display:flex;flex-direction:column;min-width:0;min-height:0;border:2px solid;border-color:#fff #404040 #404040 #fff;padding:3px}',
    '.E-bar{display:flex;gap:4px;align-items:center;margin-bottom:4px}',
    '.E-bar .btn{min-height:32px;padding:2px 10px}',
    '.E-bar .btn[disabled]{color:#606060;cursor:default}',
    '.E-loc{display:flex;gap:4px;align-items:center;margin:0 0 4px}',
    '.E-loc input{flex:1;min-width:0;height:32px;padding:2px 6px;font:13px "Lucida Console","Courier New",monospace;color:#000;border-radius:0}',
    '.E-loc .btn{min-height:32px;padding:2px 12px}',
    '.E-throb{margin-left:auto;width:32px;height:32px;background:#000;flex:none;border:2px solid;border-color:#808080 #fff #fff #808080}',
    '.E-throb i{display:block;width:4px;height:4px;margin:12px;background:#7fd4ff}',
    '.E-busy .E-throb i{animation:E-ping .6s steps(4) infinite}',
    '@keyframes E-ping{0%{box-shadow:0 0 0 0 #7fd4ff}100%{box-shadow:0 0 0 12px rgba(127,212,255,.1)}}',
    '.E-page{flex:1;overflow:auto;padding:8px 12px;min-height:300px;font:15px/1.4 "Times New Roman",Times,serif}',
    '.E-wide .E-page{min-height:0}',
    '.E-page h3{margin:0 0 4px;font-size:21px;line-height:1.2}',
    '.E-page p{margin:6px 0}',
    '.E-page hr{border:0;border-top:1px solid #808080;border-bottom:1px solid #dfdfdf;margin:6px 0}',
    '.E-page pre{margin:6px 0;font:13px/1.45 "Lucida Console","Courier New",monospace;white-space:pre-wrap;overflow-wrap:anywhere}',
    '.E-row{display:grid;grid-template-columns:92px minmax(0,1fr);gap:8px;align-items:center;min-height:36px}',
    '.E-row>div{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}',
    '.E-row input[type=range]{flex:1;min-width:80px;height:32px;margin:0}',
    '.E-row input[type=color]{width:48px;height:32px;padding:2px;border-radius:0}',
    '.E-row output{min-width:38px;text-align:right}',
    '.E-row .btn{min-height:32px;padding:2px 10px}',
    '.E-sw{width:32px;height:32px;padding:0;border:2px solid;border-color:#fff #404040 #404040 #fff;cursor:pointer}',
    '.E-meter{flex:1;min-width:60px;height:14px;border:1px solid #606060;background:#fff}',
    '.E-meter i{display:block;height:100%;width:0;background:#000080}',
    '.E-links{display:flex;flex-wrap:wrap;gap:0 14px}',
    '.E-link{min-height:32px;padding:0 2px;background:none;border:0;color:#0000ee;text-decoration:underline;font:inherit;text-align:left;cursor:pointer}',
    '.E-warn{color:#a00000;font-weight:bold}',
    '.E-root :focus-visible{outline:2px solid #000080;outline-offset:1px}',
    '.E-root .btn:focus-visible{outline:1px dotted #000;outline-offset:-6px}',
    '.E-stat{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-height:24px;font-size:12px}',
    '.E-mon{display:flex;flex-direction:column;gap:3px}',
    '.E-monhead{display:flex;align-items:center;justify-content:space-between;gap:8px}',
    '.E-monhead .btn{min-height:32px;padding:2px 12px}',
    '.E-log{height:140px;overflow:auto;padding:4px 8px;background:#000;color:#d0d0d0;font:12px/1.45 "Lucida Console","Courier New",monospace}',
    '.E-log div{white-space:pre-wrap;overflow-wrap:anywhere}',
    '.E-log .E-req{color:#ffe066}.E-log .E-ok{color:#7dff8a}.E-log .E-err{color:#ff9a9a}.E-log .E-ev{color:#8fd8ff}.E-log .E-sys{color:#a8a8a8}',
    '.E-air{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:5}',
    '.E-pkt{position:absolute;left:-22px;top:-10px;width:44px;height:20px;border:2px solid #000;background:#ffd400;color:#000;font:16px/16px VT323,"Lucida Console",monospace;text-align:center}',
    '.E-pkt.E-ok{background:#7dff8a}.E-pkt.E-err{background:#ff9a9a}.E-pkt.E-ev{background:#8fd8ff}',
    '@media (prefers-reduced-motion:reduce){.E-horn{transition:none}.E-busy .E-throb i{animation:none;box-shadow:0 0 0 6px #7fd4ff}}'
  ].join('\n').replace(/\bE-/g, P);

  function r(x, y, w, h, fill, extra) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '" ' + (extra || '') + '/>';
  }
  function wire(d, col) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2"/>'; }
  function text(x, y, s, cls, attrs) { return '<text x="' + x + '" y="' + y + '" class="' + P + (cls || 'lbl') + '" ' + (attrs || '') + '>' + s + '</text>'; }

  function boardSvg(uid) {
    var s = '<svg viewBox="0 0 320 208" shape-rendering="crispEdges" aria-hidden="true" focusable="false">';
    s += '<defs><pattern id="' + uid + '" width="8" height="8" patternUnits="userSpaceOnUse">' + r(3, 3, 2, 2, '#b3ad99') + '</pattern></defs>';
    // breadboard
    s += r(8, 8, 224, 194, '#1f2d27') + r(6, 6, 224, 194, '#e8e4d4') + r(8, 24, 220, 160, 'url(#' + uid + ')');
    s += r(10, 12, 216, 2, '#c22') + r(10, 18, 216, 2, '#22c') + r(10, 188, 216, 2, '#c22') + r(10, 194, 216, 2, '#22c');
    // jumper wires
    s += wire('M84 70V54H188', '#d02020') + wire('M92 70V48H188', '#18a030') + wire('M100 70V42H188', '#2050e0');
    s += wire('M116 70V30H270V46', '#f08000') + wire('M44 136V160', '#a040c0') + wire('M140 136V162', '#e0b000');
    // dev board
    var i;
    s += r(0, 96, 8, 12, '#222') + r(14, 68, 156, 72, '#111') + r(12, 66, 156, 72, '#23272e');
    for (i = 0; i < 18; i++) s += r(19 + i * 8, 68, 4, 4, '#d8b040') + r(19 + i * 8, 132, 4, 4, '#d8b040');
    s += r(6, 92, 20, 20, '#b8bcc2') + r(6, 92, 20, 2, '#e6e8ea');
    s += r(30, 94, 14, 14, '#0c0e11') + r(32, 96, 2, 2, '#777');
    s += r(28, 78, 12, 10, '#9aa0a6') + r(31, 80, 6, 6, '#222', 'data-r="encap"');
    s += r(28, 116, 12, 10, '#9aa0a6') + r(31, 118, 6, 6, '#222');
    s += text(43, 87, 'EN', 'inv') + text(43, 125, 'BOOT', 'inv');
    // power and GPIO 2 LEDs
    s += r(56, 94, 6, 6, '#4a1010') + r(56, 94, 6, 6, '#ff3030', 'data-r="pwr"');
    s += '<g data-r="glow">' + r(58, 78, 26, 26, '#3aa0ff', 'opacity=".25"') + r(62, 82, 18, 18, '#3aa0ff', 'opacity=".4"') + '</g>';
    s += r(67, 87, 8, 8, '#1a3050') + r(67, 87, 8, 8, '#8fd0ff', 'data-r="led"') + text(66, 113, 'IO2', 'inv');
    // radio module
    s += r(90, 76, 76, 52, '#15181c') + r(92, 78, 50, 48, '#c4c8cc') + r(92, 78, 50, 2, '#f2f4f5') + r(92, 124, 50, 2, '#888d92') + r(140, 78, 2, 48, '#888d92');
    s += text(100, 106, 'ESP32', '');
    s += '<path data-r="ant" d="M146 122V82H150V118H154V82H158V118H162V82" fill="none" stroke="#d8b040" stroke-width="2"/>';
    s += '<g class="' + P + 'waves" fill="#0060c0">' + [[174, 94, 14], [180, 88, 26], [186, 82, 38]].map(function (w) { return '<rect x="' + w[0] + '" y="' + w[1] + '" width="3" height="' + w[2] + '"/>'; }).join('') + '</g>';
    // RGB LED
    s += '<g data-r="rgbglow">' + r(174, 26, 48, 44, 'currentColor', 'opacity=".3"') + r(180, 32, 36, 32, 'currentColor', 'opacity=".45"') + '</g>';
    s += r(190, 36, 16, 4, '#d4d4d4', 'data-r="rgb"') + r(188, 40, 20, 18, '#d4d4d4', 'data-r="rgb"') + r(191, 41, 4, 4, '#fff') + r(186, 58, 24, 3, '#888');
    s += text(189, 76, 'RGB');
    // servo
    s += r(252, 46, 52, 64, '#142a66') + r(254, 48, 48, 60, '#2a50b8') + r(246, 72, 6, 12, '#142a66') + r(304, 72, 6, 12, '#142a66') + r(266, 50, 24, 24, '#1c3a8c');
    s += '<g class="' + P + 'horn" data-r="horn">' + r(275, 34, 6, 32, '#fff') + r(272, 56, 12, 12, '#fff') + r(276, 60, 4, 4, '#777') + r(277, 37, 2, 2, '#777') + '</g>';
    s += text(278, 98, '90°', 'inv', 'text-anchor="middle" data-r="ang"') + text(278, 124, 'Servo', 'inv', 'text-anchor="middle"');
    // push button
    s += r(34, 156, 20, 20, '#444') + r(36, 158, 16, 16, '#aeb4ba') + r(39, 161, 10, 10, '#c02020', 'data-r="cap"') + text(60, 171, 'Button IO4');
    // lamp and light sensor
    s += '<g data-r="beam" fill="#ffe34d">' + r(150, 162, 112, 14, '#ffe34d', 'opacity=".55"') + r(150, 156, 112, 26, '#ffe34d', 'opacity=".3"') + '</g>';
    s += r(132, 160, 18, 18, '#7a3d20') + r(134, 162, 14, 14, '#f0c8a0') + '<path d="M136 165H146V169H136V173H146" fill="none" stroke="#a02810" stroke-width="2"/>';
    s += text(154, 173, 'Light IO34');
    s += r(262, 160, 6, 18, '#ddd') + r(262, 160, 6, 18, '#fff3a0', 'data-r="bulb"') + r(268, 156, 22, 26, '#8a8f94') + r(290, 164, 14, 10, '#5a5f64') + text(278, 198, 'Lamp', 'inv', 'text-anchor="middle"');
    // pointer-only hit areas; the labelled buttons below do the same job
    s += r(22, 70, 40, 22, 'transparent', 'data-r="hitEn" class="' + P + 'hit"') + r(24, 146, 104, 38, 'transparent', 'data-r="hitBtn" class="' + P + 'hit"');
    return s + '</svg>';
  }

  /* h('div.foo.btn', {attr}, children...) ; ".~x" classes get the prefix */
  function h(tag, attrs) {
    var parts = tag.split('.'), n = document.createElement(parts[0]), i, k;
    n.className = parts.slice(1).map(function (c) { return c[0] === '~' ? P + c.slice(1) : c; }).join(' ');
    for (k in attrs || {}) {
      if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (k === 'value') n.value = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    if (n.tagName === 'BUTTON' && !n.hasAttribute('type')) n.type = 'button';
    for (i = 2; i < arguments.length; i++) if (arguments[i] != null) n.append(arguments[i]);
    return n;
  }
  function hex(c) { return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  function pct(v) { return Math.round(v / 4095 * 100); }

  var uidN = 0;

  function mount(el, sys) {
    sys = sys || {};
    if (!document.getElementById('ak-esp32-css')) {
      var st = document.createElement('style'); st.id = 'ak-esp32-css'; st.textContent = CSS; document.head.append(st);
    }
    var dead = false, hidden = false, timers = new Set(), anims = new Set();
    function later(fn, ms) {
      var t = setTimeout(function () { timers.delete(t); if (!dead) fn(); }, ms);
      timers.add(t); return t;
    }
    function cancel(t) { clearTimeout(t); timers.delete(t); }
    function reduced() { try { return sys.reduced ? sys.reduced() : matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
    function play(n) { try { if (sys.play) sys.play(n); } catch (e) { /* sound is optional */ } }

    /* ---------- layout ---------- */
    var fig = h('div.sunken.~fig'); fig.innerHTML = boardSvg(P + 'holes' + (++uidN));
    var parts = {}; fig.querySelectorAll('[data-r]').forEach(function (n) { (parts[n.dataset.r] = parts[n.dataset.r] || []).push(n); });
    function part(n) { return parts[n][0]; }

    var pushBtn = h('button.btn', { title: 'Hold it down, or hold Space' }, 'Push button');
    var enBtn = h('button.btn', { onclick: function () { reset(); } }, 'EN (reset)');
    var pwrBtn = h('button.btn', { 'aria-pressed': 'true', onclick: function () { setPower(!B.power); } }, 'Power: on');
    var lightIn = h('input', { type: 'range', min: 0, max: 100, value: 40, 'aria-label': 'Light on the sensor, percent' });
    var ctl = h('div.~ctl', { role: 'group', 'aria-label': 'Board controls' }, pushBtn, enBtn, pwrBtn,
      h('label.~light', {}, 'Lamp', lightIn));

    var back = h('button.btn', { disabled: '', onclick: function () { if (hist.length > 1) { hist.pop(); go(hist.pop(), back); } } }, 'Back');
    var reload = h('button.btn', { onclick: function () { go(hist[hist.length - 1], reload, hist.length > 0); } }, 'Reload');
    var home = h('button.btn', { onclick: function () { go('/', home); } }, 'Home');
    var addr = h('input', { type: 'text', 'aria-label': 'Address', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', maxlength: 200, value: 'http://' + HOST + '/' });
    addr.addEventListener('focus', function () { addr.select(); });
    var loc = h('form.~loc', { onsubmit: function (e) { e.preventDefault(); typed(addr.value); } }, h('span', {}, 'Location:'), addr, h('button.btn', { type: 'submit' }, 'Go'));
    var page = h('div.sunken.~page', { tabindex: '-1', role: 'region', 'aria-label': 'Web page' });
    var stat = h('div.thin.~stat', { role: 'status' });
    var browser = h('div.~browser', { role: 'group', 'aria-label': 'Simulated browser' },
      h('div.~bar', {}, back, reload, home, h('div.~throb', { 'aria-hidden': 'true' }, h('i'))), loc, page, h('div.statusbar', {}, stat));

    var log = h('div.sunken.~log', { role: 'log', 'aria-live': 'off', 'aria-label': 'Serial Monitor output', tabindex: '0' });
    var mon = h('div.~mon', {}, h('div.~monhead', {}, h('b', {}, 'Serial Monitor (115200 baud)'), h('button.btn', { onclick: function () { log.textContent = ''; } }, 'Clear')), log);
    var air = h('div.~air', { 'aria-hidden': 'true' });
    var root = h('div.~root', {},
      h('p.~note', {}, h('b', {}, 'Simulation. '), 'It illustrates my DTU coursework: a web server on an ESP32 that controls the device from a browser. This is not the original firmware; the wiring, page and log were made for this demo.'),
      h('div.~stage', {}, h('div.~left', {}, fig, ctl), browser), mon, air);
    el.append(root);

    function layout() {
      var w = el.clientWidth, ht = el.clientHeight;
      root.classList.toggle(P + 'wide', w >= 680);
      root.classList.toggle(P + 'stick', w < 680 && ht >= 480);
    }
    var ro = window.ResizeObserver ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el);
    layout();

    /* ---------- serial monitor ---------- */
    function print(msg, cls) {
      var stick = log.scrollHeight - log.scrollTop - log.clientHeight < 24, d = new Date();
      var ts = [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (v) { return ('0' + v).slice(-2); }).join(':') + '.' + ('00' + d.getMilliseconds()).slice(-3);
      log.append(h('div' + (cls ? '.~' + cls : ''), {}, ts + ' ' + msg));
      while (log.childNodes.length > LOG_MAX) log.firstChild.remove();
      if (stick) log.scrollTop = log.scrollHeight;
    }

    /* ---------- the board ---------- */
    var B = { power: true, up: false, led: false, bright: 255, rgb: [0, 0, 0], servo: 90, button: false, presses: 0, light: 1638 };
    var seq = 0, bootTimers = [], bootAt = 0;

    function snap() { return { seq: ++seq, led: B.led, bright: B.bright, rgb: B.rgb.slice(), servo: B.servo, button: B.button, presses: B.presses, light: B.light }; }
    function draw() {
      var lit = B.up && B.led ? B.bright / 255 : 0, max = Math.max.apply(null, B.rgb), on = B.up && max > 0;
      part('pwr').style.opacity = B.power ? 1 : 0;
      part('led').style.opacity = lit ? .25 + .75 * lit : 0;
      part('glow').style.opacity = lit;
      // the lens shows the hue at full strength; the glow carries the level
      var hue = on ? hex(B.rgb.map(function (v) { return Math.round(v / max * 255); })) : '#d4d4d4';
      parts.rgb.forEach(function (n) { n.setAttribute('fill', hue); });
      part('rgbglow').style.color = hue; part('rgbglow').style.opacity = on ? .25 + .75 * max / 255 : 0;
      part('horn').style.transform = 'rotate(' + (B.servo - 90) + 'deg)';
      part('ang').textContent = B.servo + '°';
      part('cap').setAttribute('fill', B.button ? '#701010' : '#c02020');
      part('beam').style.opacity = part('bulb').style.opacity = B.light / 4095;
      pushBtn.classList.toggle(P + 'down', B.button);
    }
    function halt() { B.up = false; bootTimers.forEach(cancel); bootTimers = []; dropStream(); }
    function boot() {
      halt();
      B.led = false; B.bright = 255; B.rgb = [0, 0, 0]; B.presses = 0; draw();
      var lines = [
        ['rst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)', 'sys'],
        ['mode:DIO, clock div:1', 'sys'],
        ['Demo firmware starting'],
        ['Pins: LED 2, button 4, servo 13, RGB 25/26/27, light 34'],
        ['Starting access point ESP32-DEMO'],
        ['AP IP address: ' + HOST],
        ['HTTP server listening on port 80', 'ok']
      ];
      lines.forEach(function (l, i) {
        bootTimers.push(later(function () {
          print(l[0], l[1]);
          if (i === 3) { B.servo = 90; draw(); }
          if (i === lines.length - 1) { B.up = true; bootAt = Date.now(); draw(); if (!navId) go('/', page); else if (panel && !panel.live) later(connectStream, 300); }
        }, 120 + i * 170));
      });
    }
    function reset() {
      if (!B.power) { print('EN pressed, but the board has no power', 'err'); return; }
      play('click'); part('encap').setAttribute('fill', '#888');
      later(function () { part('encap').setAttribute('fill', '#222'); }, 200);
      print('EN pressed: restarting', 'sys'); boot();
    }
    function setPower(on) {
      play('click'); B.power = on;
      pwrBtn.textContent = 'Power: ' + (on ? 'on' : 'off'); pwrBtn.setAttribute('aria-pressed', String(on));
      if (on) { print('USB power on', 'sys'); boot(); } else { halt(); print('USB power off: serial port closed', 'err'); draw(); }
    }
    function setButton(down) {
      if (B.button === down) return;
      B.button = down;
      if (B.up) {
        if (down) B.presses++;
        print('Button ' + (down ? 'pressed (' + B.presses + ')' : 'released'), 'ev');
        push();
      }
      draw();
    }
    var lightT = 0;
    function setLight(p) {
      B.light = Math.round(p / 100 * 4095); draw();
      if (!lightT) lightT = later(function () {
        lightT = 0;
        if (B.up) { print('Light sensor: ' + B.light + ' (' + pct(B.light) + '%)', 'ev'); push(); }
      }, 250);
    }

    function num(q, k, max) {
      var v = q.get(k); return v != null && /^\d{1,3}$/.test(v) && +v <= max ? +v : null;
    }
    /* The device's request handler */
    function serve(path) {
      var i = path.indexOf('?'), route = i < 0 ? path : path.slice(0, i), q = new URLSearchParams(i < 0 ? '' : path.slice(i + 1));
      var res = { code: 200, type: 'text', text: '' }, v, c;
      function bad(t) { res.code = 400; res.text = t; }
      switch (route) {
        case '/': res.type = 'panel'; res.text = 'control panel'; break;
        case '/led/on': case '/led/off': case '/led/toggle':
          B.led = route === '/led/toggle' ? !B.led : route === '/led/on'; res.text = 'LED is ' + (B.led ? 'on' : 'off'); break;
        case '/brightness':
          v = num(q, 'value', 255);
          if (v == null) bad('Use /brightness?value=0 to 255'); else { B.bright = v; res.text = 'Brightness is ' + v + (B.led ? '' : ' (LED is off)'); }
          break;
        case '/rgb':
          c = ['r', 'g', 'b'].map(function (k) { return num(q, k, 255); });
          if (c.indexOf(null) >= 0) bad('Use /rgb?r=255&g=128&b=0, each from 0 to 255'); else { B.rgb = c; res.text = 'RGB is ' + c.join(', '); }
          break;
        case '/servo':
          v = num(q, 'angle', 180);
          if (v == null) bad('Use /servo?angle=0 to 180'); else { B.servo = v; res.text = 'Servo is at ' + v + ' degrees'; }
          break;
        case '/status': case '/events':
          res.type = 'json';
          res.text = JSON.stringify({ led: B.led, brightness: B.bright, rgb: { r: B.rgb[0], g: B.rgb[1], b: B.rgb[2] }, servo: B.servo, button: { pressed: B.button, presses: B.presses }, light: { raw: B.light, percent: pct(B.light) }, uptime_ms: Date.now() - bootAt }, null, 2);
          break;
        default: res.code = 404; res.text = 'No handler for ' + route;
      }
      print('GET ' + path, 'req');
      print(res.code + ' ' + REASON[res.code] + ': ' + (res.type === 'json' ? 'state as JSON' : res.text), res.code === 200 ? 'ok' : 'err');
      draw();
      res.snap = snap();
      return res;
    }
    var REASON = { 200: 'OK', 400: 'Bad Request', 404: 'Not Found' };

    /* ---------- the air between them ---------- */
    function point(n) {
      var a = n.getBoundingClientRect(), b = root.getBoundingClientRect();
      return [a.left + a.width / 2 - b.left, a.top + a.height / 2 - b.top];
    }
    function packet(from, to, label, cls, ms) {
      if (hidden || document.hidden || reduced() || !air.animate) return;
      if (!from.isConnected) from = page;
      if (!to.isConnected) to = page;
      var a = point(from), b = point(to), n = h('div.~pkt' + (cls ? '.~' + cls : ''), {}, label);
      air.append(n);
      var an = n.animate([{ transform: 'translate(' + a[0] + 'px,' + a[1] + 'px)' }, { transform: 'translate(' + b[0] + 'px,' + b[1] + 'px)' }], { duration: ms, easing: 'linear', fill: 'forwards' });
      anims.add(an);
      an.onfinish = an.oncancel = function () { anims.delete(an); n.remove(); };
      later(function () { an.cancel(); n.remove(); }, ms + 50); // a throttled tab delivers onfinish late
    }
    var waveT = 0;
    function waves() {
      fig.classList.add(P + 'rx'); cancel(waveT);
      waveT = later(function () { fig.classList.remove(P + 'rx'); }, 260);
    }
    function leg() { return 90 + Math.random() * 55; }

    var open = 0;
    /* One GET. Unanswered packets are resent each second until the timeout, so a request made during a reboot still lands. */
    function request(path, origin, done) {
      var t0 = performance.now(), finished = false, waits = [];
      open++; root.classList.add(P + 'busy');
      stat.textContent = 'Connecting to ' + HOST + '...';
      function finish(res) {
        if (finished) return;
        finished = true; waits.forEach(cancel);
        if (!--open) root.classList.remove(P + 'busy');
        if (res) stat.textContent = 'GET ' + path + ': ' + res.code + ' ' + REASON[res.code] + ', ' + Math.round(performance.now() - t0) + ' ms';
        else { stat.textContent = 'GET ' + path + ': timed out after ' + TIMEOUT / 1000 + ' s'; print('[browser] GET ' + path + ' timed out', 'err'); play('error'); }
        done(res);
      }
      function attempt() {
        var up = leg();
        packet(origin, part('ant'), 'GET', '', up);
        waits.push(later(function () {
          if (!B.up) return;
          waits.forEach(cancel);
          var res = serve(path), down = leg();
          waves(); packet(part('ant'), origin, String(res.code), res.code === 200 ? 'ok' : 'err', down);
          later(function () { finish(res); }, down);
        }, up));
      }
      attempt();
      waits.push(later(attempt, 1000), later(attempt, 2000), later(function () { finish(null); }, TIMEOUT));
    }

    /* Live updates: the board pushes changes over a stream the page keeps open */
    function push() {
      if (!panel || !panel.live) return;
      var s = snap(), ms = leg(), p = panel;
      waves(); packet(part('ant'), page, 'DATA', 'ev', ms);
      later(function () { if (panel === p && p.live) { learn(s); refresh(); } }, ms);
    }
    function connectStream() {
      if (!panel || panel.live || panel.connecting || !B.up) return;
      var p = panel; p.connecting = true;
      request('/events', p.liveEl, function (res) {
        p.connecting = false;
        if (panel !== p) return;
        if (res && B.up) { p.live = true; learn(res.snap); note(''); }
        refresh();
      });
    }
    function dropStream() { if (panel && panel.live) { panel.live = false; refresh(); } }

    /* ---------- the browser ---------- */
    var hist = [], navId = 0, panel = null, known = null, busy = {}, next = {};
    function learn(s) { if (!known || s.seq > known.seq) known = s; }
    function note(t) { if (panel) panel.msg.textContent = t; }

    function typed(raw) {
      var s = raw.trim(), m = /^(https?):\/\/([^\/?#]*)(.*)$/i.exec(s), host = '', rest = s;
      if (m) { host = m[2]; rest = m[3]; } else if (s && !/^[\/?]/.test(s)) {
        var cut = s.search(/[\/?#]/), first = cut < 0 ? s : s.slice(0, cut);
        if (/[.:]/.test(first)) { host = first; rest = cut < 0 ? '' : s.slice(cut); }
      }
      rest = rest.replace(/#.*$/, ''); if (rest[0] !== '/') rest = '/' + rest;
      host = host.replace(/:80$/, '');
      if ((host && host !== HOST) || (m && m[1].toLowerCase() === 'https')) {
        navId++;
        stat.textContent = 'Not sent';
        show([h('h3', {}, 'Cannot open this address'),
          h('p', {}, 'This demo browser is only connected to the simulated board, at http://' + HOST + '/. No request was sent.'), homeLink()]);
        return;
      }
      go(rest.replace(/\s/g, '%20'), addr);
    }
    function go(path, origin, again) {
      var id = ++navId;
      path = path || '/';
      if (!again && hist[hist.length - 1] !== path) hist.push(path);
      if (hist.length > 30) hist.shift();
      back.disabled = hist.length < 2;
      addr.value = 'http://' + HOST + path;
      request(path, origin || page, function (res) {
        if (id !== navId) return;
        if (!res) {
          show([h('h3', {}, 'The connection timed out'), h('p', {}, HOST + ' did not answer. Check that the board has power.'),
            h('button.btn', { onclick: function () { go(path, page, true); } }, 'Try again')]);
        } else if (res.type === 'panel') { learn(res.snap); showPanel(); }
        else if (res.code !== 200) show([h('h3', {}, res.code + ' ' + REASON[res.code]), h('p', {}, res.text), h('hr'), h('p', {}, 'Routes on this board:'), routes()]);
        else show([h('pre', {}, res.text), homeLink()]);
      });
    }
    function show(nodes) {
      var had = page.contains(document.activeElement) && document.activeElement !== page;
      panel = null; page.replaceChildren.apply(page, nodes); page.scrollTop = 0;
      if (had) page.focus({ preventScroll: true });
    }
    function link(path, label) { var a = h('button.~link', { onclick: function () { go(path, a); } }, label || path); return a; }
    function homeLink() { return link('/', 'Open the control panel'); }
    function routes() {
      return h('div.~links', {}, link('/led/on'), link('/led/off'), link('/brightness?value=80'), link('/rgb?r=255&g=80&b=0'), link('/servo?angle=45'), link('/status'), link('/coffee'));
    }

    /* Send a control change. While one is in flight only the newest value waits, so dragging a slider does not flood the board. */
    function send(k, path, origin) {
      if (busy[k]) { next[k] = path; return; }
      busy[k] = path;
      request(path, origin, function (res) {
        var n = next[k]; busy[k] = next[k] = null;
        if (res) { learn(res.snap); note(''); if (n) send(k, n, origin); }
        else note('No answer from the board. The last change was not applied.');
        refresh();
      });
    }

    function showPanel() {
      var p = {};
      p.led = h('button.btn', { onclick: function () {
        var cur = next.led || busy.led, on = cur ? cur === '/led/on' : known.led;
        send('led', on ? '/led/off' : '/led/on', p.led);
      } });
      p.ledState = h('span');
      function slider(max, label, fn) { return h('input', { type: 'range', min: 0, max: max, 'aria-label': label, oninput: fn }); }
      p.bright = slider(255, 'LED brightness', function () { p.brightOut.textContent = p.bright.value; send('bright', '/brightness?value=' + p.bright.value, p.bright); });
      p.brightOut = h('output');
      p.servo = slider(180, 'Servo angle in degrees', function () { p.servoOut.textContent = p.servo.value + '°'; send('servo', '/servo?angle=' + p.servo.value, p.servo); });
      p.servoOut = h('output');
      function colour(c, origin) { p.rgb.value = hex(c); send('rgb', '/rgb?r=' + c[0] + '&g=' + c[1] + '&b=' + c[2], origin); }
      p.rgb = h('input', { type: 'color', 'aria-label': 'RGB LED colour', oninput: function () {
        var n = parseInt(p.rgb.value.slice(1), 16); colour([n >> 16, n >> 8 & 255, n & 255], p.rgb);
      } });
      var sw = [['Red', [255, 0, 0]], ['Green', [0, 255, 0]], ['Blue', [0, 0, 255]], ['White', [255, 255, 255]]].map(function (s) {
        var b = h('button.~sw', { 'aria-label': 'RGB LED: ' + s[0].toLowerCase(), title: s[0], style: 'background:' + hex(s[1]), onclick: function () { colour(s[1], b); } }); return b;
      });
      var off = h('button.btn', { 'aria-label': 'RGB LED: off', onclick: function () { colour([0, 0, 0], off); } }, 'Off');
      p.bar = h('i'); p.light = h('span'); p.btn = h('span'); p.liveEl = h('span'); p.msg = h('p.~warn', { role: 'status' });
      function row(name) { var d = h('div'); d.append.apply(d, [].slice.call(arguments, 1)); return h('div.~row', {}, h('span', {}, name), d); }
      show([h('h3', {}, 'ESP32 control panel'), p.msg,
        row('LED', p.led, p.ledState), row('Brightness', p.bright, p.brightOut), row.apply(null, ['RGB LED', p.rgb].concat(sw, off)), row('Servo', p.servo, p.servoOut),
        h('hr'), row('Light sensor', h('div.~meter', { 'aria-hidden': 'true' }, p.bar), p.light), row('Push button', p.btn), row('Live updates', p.liveEl),
        h('hr'), h('p', {}, 'You can also type these in the address bar:'), routes()]);
      panel = p; p.live = B.up; refresh();
    }
    function refresh() {
      var p = panel, k = known; if (!p || !k) return;
      if (!busy.led) { p.led.textContent = k.led ? 'Turn off' : 'Turn on'; p.ledState.textContent = k.led ? 'LED is on' : 'LED is off'; }
      if (!busy.bright) { p.bright.value = k.bright; p.brightOut.textContent = k.bright; }
      if (!busy.rgb) p.rgb.value = hex(k.rgb);
      if (!busy.servo) { p.servo.value = k.servo; p.servoOut.textContent = k.servo + '°'; }
      p.bar.style.width = pct(k.light) + '%'; p.light.textContent = k.light + ' (' + pct(k.light) + '%)';
      p.btn.textContent = (k.button ? 'Pressed' : 'Released') + ', ' + k.presses + (k.presses === 1 ? ' press' : ' presses') + ' since boot';
      p.liveEl.textContent = p.live ? 'Connected' : 'Connection lost, waiting for the board';
      p.liveEl.className = p.live ? '' : P + 'warn';
    }

    /* ---------- board input ---------- */
    var held = false; // a real press happened, so the click that follows it is not a separate one
    function down(e) {
      if (e.button) return;
      held = true; setButton(true);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* capture is a nicety */ }
    }
    function up() { setButton(false); }
    [pushBtn, part('hitBtn')].forEach(function (n) {
      n.addEventListener('pointerdown', down);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { n.addEventListener(t, up); });
    });
    pushBtn.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { held = true; setButton(true); } });
    pushBtn.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') up(); });
    pushBtn.addEventListener('blur', up);
    pushBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    pushBtn.addEventListener('click', function () { // assistive tech sends a bare click
      if (!held) { setButton(true); later(up, 200); }
      held = false;
    });
    part('hitEn').addEventListener('click', reset);
    lightIn.addEventListener('input', function () { setLight(+lightIn.value); });

    show([h('p', {}, 'Waiting for the board to start...')]); stat.textContent = 'Ready';
    draw(); boot();

    return {
      destroy: function () {
        dead = true; timers.forEach(clearTimeout); timers.clear();
        Array.from(anims).forEach(function (a) { a.cancel(); });
        if (ro) ro.disconnect();
        root.remove();
      },
      resize: layout,
      // nothing repeats while idle; only stop what would run unseen
      visible: function (v) {
        hidden = !v;
        if (hidden) { up(); Array.from(anims).forEach(function (a) { a.cancel(); }); }
      }
    };
  }

  AK.apps.esp32 = {
    id: 'esp32', title: 'ESP32_Server.exe', short: 'ESP32 Server',
    icon: '<rect x="3" y="1" width="10" height="14" fill="#23272e"/><rect x="4" y="2" width="8" height="1" fill="#d8b040"/><rect x="4" y="4" width="8" height="6" fill="#c4c8cc"/><rect x="6" y="6" width="4" height="2" fill="#808890"/><rect x="5" y="12" width="2" height="1" fill="#3aa0ff"/><rect x="7" y="13" width="3" height="2" fill="#b8bcc2"/><path d="M1 2h2v1H1zM1 5h2v1H1zM1 8h2v1H1zM1 11h2v1H1zM13 2h2v1h-2zM13 5h2v1h-2zM13 8h2v1h-2zM13 11h2v1h-2z" fill="#d8b040"/>',
    width: 900, height: 700,
    mount: mount
  };
})();
