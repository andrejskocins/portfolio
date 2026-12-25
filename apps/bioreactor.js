/* Bioreactor: the dashboard from our Design Build 4 group project, running on a simulator,
   and an animated diagram of how the two tanks work together. */
(function () {
  window.AK = window.AK || {}; AK.apps = AK.apps || {};

  var REPO = 'https://github.com/andrejskocins/db4-bioreactor';
  var P = 'ak-bioreactor-';

  // Resolve the dashboard from this script's own address so it works from any page
  var me = document.currentScript && document.currentScript.src;
  var DASH = me ? new URL('bioreactor/dashboard.html', me).href : 'apps/bioreactor/dashboard.html';

  /* ".B-x" becomes ".ak-bioreactor-x" */
  var CSS = [
    '.B-root{display:flex;flex-direction:column;gap:4px;height:100%;min-height:260px;padding:4px;font:13px/1.45 Tahoma,Verdana,sans-serif;color:#000}',
    '.B-top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:4px 8px}',
    '.B-tabs{display:flex;padding-left:2px}',
    '.B-tab{min-height:34px;padding:4px 14px;margin:2px 0 -2px;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 transparent #fff;font:13px Tahoma,Verdana,sans-serif;cursor:pointer}',
    '.B-tab[aria-selected=true]{margin:0 -1px -2px;min-height:36px;font-weight:700;position:relative;z-index:1}',
    '.B-tab:focus-visible{outline:1px dotted #000;outline-offset:-6px}',
    '.B-top .btn{margin-bottom:4px;min-height:32px}',
    '.B-panel{flex:1;min-height:0;border:2px solid;border-color:#fff #404040 #404040 #fff;padding:4px}',
    '.B-panel[hidden]{display:none}',
    '.B-dash iframe{display:block;width:100%;height:100%;border:0;background:#0a0e0b}',
    '.B-how{overflow:auto;padding:8px}',
    '.B-how>*{max-width:900px;margin-left:auto;margin-right:auto}',
    '.B-pic{line-height:0;padding:0;overflow:hidden;background:linear-gradient(#d8e4e4 69.1%,#8a7b60 69.1% 70.2%,#b9a98c 70.2%)}',
    '.B-pic svg{display:block;width:100%;height:auto;max-height:52vh}',
    '.B-pic text{font:13px VT323,"Lucida Console",monospace;fill:#101820}',
    '.B-pic .B-inv{fill:#5cff9d}',
    '.B-part{cursor:pointer}',
    '.B-ring{fill:none;stroke:none}',
    '.B-part:hover .B-ring{stroke:#606060;stroke-width:1;stroke-dasharray:2 2}',
    '.B-part.B-on .B-ring{stroke:#000080;stroke-width:2;stroke-dasharray:none}',
    '.B-btns{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}',
    '.B-btns .btn{min-height:32px;padding:2px 10px}',
    '.B-btns .btn[aria-pressed=true]{border-color:#404040 #fff #fff #404040;box-shadow:inset 1px 1px 0 #808080;background:#e3e3e3;font-weight:700}',
    '.B-info{margin-top:6px;padding:8px 12px;min-height:86px;font-size:14px}',
    '.B-info h3{margin:0 0 2px;font-size:14px}',
    '.B-info p{margin:0;max-width:70ch}',
    '.B-note{margin:0;font-size:12px}',
    // Animation: whole-pixel steps to keep the pixel-art look
    '.B-flow{stroke-dasharray:4 8;animation:B-flow 1.2s steps(12) infinite}',
    '.B-slow{animation-duration:2.4s}',
    '.B-wire{stroke-dasharray:3 3;animation:B-wire 1s steps(6) infinite}',
    '.B-spin{transform-box:fill-box;transform-origin:center;animation:B-spin 1s steps(4) infinite}',
    '.B-up{animation:B-up 3s steps(24) infinite}',
    '.B-bob{animation:B-bob 2.4s steps(1) infinite}',
    '.B-blink{animation:B-blink 1.4s steps(1) infinite}',
    '@keyframes B-flow{to{stroke-dashoffset:-12}}',
    '@keyframes B-wire{to{stroke-dashoffset:-6}}',
    '@keyframes B-spin{to{transform:rotate(360deg)}}',
    '@keyframes B-up{from{transform:none}to{transform:translateY(-72px)}}',
    '@keyframes B-bob{50%{transform:translateY(-2px)}}',
    '@keyframes B-blink{50%{opacity:.25}}',
    '.B-still *{animation-play-state:paused!important}',
    '@media (prefers-reduced-motion:reduce){.B-pic *{animation:none!important}}'
  ].join('\n').replace(/B-/g, P);

  // [id, button label, explanation]
  var PARTS = [
    ['algae', 'Algae tank', 'Algae grow here and are the food supply for the mussels. They also use up what the mussels excrete, so each tank gives the other something it needs.'],
    ['feed', 'Feed pump', 'Pumps algae into the mussel tank. In AUTO the controller works out the dose from how far the density is below its target, then runs the pump for that long. After a dose it waits at least 10 minutes.'],
    ['mussel', 'Mussel tank', 'The mussels filter algae out of the water, so the density keeps falling until the next dose. The settings in the code assume four mussels in four litres of water.'],
    ['cool', 'Cooling', 'A coolant pump keeps the mussel water near 17.5 °C. A PID controller looks at the temperature and where it is heading, then sets what share of each 30 seconds the pump runs.'],
    ['back', 'Return flow', 'Water from the mussel tank goes back to the algae, carrying what the mussels excrete. The algae take it up on their own, with nothing to control.'],
    ['esp', 'ESP32', 'The microcontroller runs everything in a loop of about two seconds: read the sensors, decide on feeding and cooling, switch the pumps, publish the results.'],
    ['sensor', 'Sensors', 'A thermistor measures the water temperature. A light sensor facing an LED measures how much light gets through the water, which the code converts to algae cells per millilitre.'],
    ['mqtt', 'MQTT and dashboard', 'The ESP32 publishes every reading as an MQTT message. A small Flask server collects them for the dashboard and sends button presses back the same way.']
  ];

  function r(x, y, w, h, f, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"' + (more || '') + '/>'; }
  function c(name) { return ' class="' + name.replace(/B-/g, P) + '"'; }
  function pipe(d, liquid, cls) {
    return '<path d="' + d + '" fill="none" stroke="#404040" stroke-width="10"/><path d="' + d + '" fill="none" stroke="' + liquid[0] + '" stroke-width="6"/>' +
      '<path d="' + d + '" fill="none" stroke="' + liquid[1] + '" stroke-width="2"' + c(cls) + '/>';
  }
  function text(x, y, s, more) { return '<text x="' + x + '" y="' + y + '"' + (more || '') + '>' + s + '</text>'; }
  function part(id, ring, inner) {
    return '<g' + c('B-part') + ' data-part="' + id + '">' + inner + r(ring[0], ring[1], ring[2], ring[3], 'none', c('B-ring') + ' pointer-events="all"') + '</g>';
  }
  function tank(x, water, top) {
    return r(x, 84, 116, 104, '#404040') + r(x + 3, 84, 110, 101, '#e8f4f4') + r(x + 3, 96, 110, 89, water) + r(x + 3, 96, 110, 2, top) + r(x + 6, 100, 3, 78, '#fff', ' opacity=".35"');
  }
  function mussel(x, y, late) {
    return '<g' + c('B-bob') + (late ? ' style="animation-delay:-' + late + 's"' : '') + '>' +
      r(x + 4, y, 12, 2, '#1c2340') + r(x + 2, y + 2, 18, 3, '#2b3566') + r(x, y + 5, 22, 3, '#39467f') + r(x + 2, y + 8, 18, 2, '#1c2340') + r(x + 5, y + 3, 7, 1, '#8c9ad6') + r(x + 20, y + 5, 3, 2, '#f0b48c') + '</g>';
  }
  function picture() {
    var i, bubbles = '', cells = '', GREEN = ['#3f9e4d', '#c8f7a0'], BLUE = ['#4f9ec4', '#e0f6ff'], COLD = ['#6fd0f0', '#ffffff'];
    for (i = 0; i < 6; i++) bubbles += r(30 + i * 16, 178, 3, 3, '#dfffd0', c('B-up') + ' style="animation-delay:-' + (i * 1.1 % 3).toFixed(1) + 's"');
    [[32, 112], [50, 130], [70, 108], [88, 142], [108, 118], [40, 156], [62, 166], [98, 164], [116, 146], [78, 124]].forEach(function (p, n) {
      cells += '<g' + c('B-bob') + ' style="animation-delay:-' + (n * .37).toFixed(2) + 's">' + r(p[0], p[1], 5, 5, '#1f6b2c') + r(p[0] + 1, p[1] + 1, 2, 2, '#9be86f') + '</g>';
    });
    var flakes = '';
    [[372, 116], [404, 128], [440, 112], [388, 142], [424, 146]].forEach(function (p) { flakes += r(p[0], p[1], 3, 3, '#2f7d3a'); });
    // Wires go first so the parts sit on top of them
    var wires = '<g fill="none" stroke="#a02020" stroke-width="1.5">' +
      '<path' + c('B-wire') + ' d="M248 116V64"/><path' + c('B-wire') + ' d="M268 134H318V62"/><path' + c('B-wire') + ' d="M268 144H372"/>' +
      '<path' + c('B-wire') + ' d="M262 152V166H338V236H372"/></g>' +
      '<path' + c('B-wire') + ' d="M232 154V206" fill="none" stroke="#000080" stroke-width="2"/>';
    return '<svg viewBox="0 0 500 272" shape-rendering="crispEdges" role="img" aria-label="Diagram: algae are pumped from the algae tank to the mussel tank, water flows back, a coolant loop cools the mussel tank, and an ESP32 reads the sensors and sends data to the dashboard over MQTT.">' +
      r(0, 0, 500, 272, '#d8e4e4') + r(0, 188, 500, 84, '#b9a98c') + r(0, 188, 500, 3, '#8a7b60') + wires +
      part('back', [140, 162, 216, 28], pipe('M358 176H136', BLUE, 'B-flow B-slow') + text(150, 167, 'Return flow')) +
      part('algae', [14, 64, 124, 128], tank(18, '#7cc66a', '#b6ec94') + cells + bubbles + text(48, 78, 'Algae tank')) +
      part('mussel', [354, 64, 124, 128], tank(358, '#8cc8dc', '#d8f2fa') + flakes + mussel(368, 172, 0) + mussel(396, 174, .8) + mussel(424, 171, 1.5) + mussel(446, 175, .4) + text(396, 78, 'Mussel tank')) +
      part('feed', [140, 14, 160, 52], pipe('M112 106V44H384V106', GREEN, 'B-flow') +
        r(224, 28, 32, 34, '#404040') + r(226, 30, 28, 30, '#d0d0d0') + '<g' + c('B-spin') + '>' + r(230, 43, 20, 4, '#2f7d3a') + r(238, 35, 4, 20, '#2f7d3a') + '</g>' + r(238, 43, 4, 4, '#fff') + text(145, 32, 'Feed pump')) +
      part('sensor', [302, 14, 88, 52], r(306, 34, 24, 4, '#202020') + r(306, 50, 24, 12, '#202020') + r(314, 38, 8, 3, '#4aa8ff', c('B-blink')) + r(312, 53, 12, 5, '#e8d890') + text(304, 28, 'Light sensor')) +
      part('sensor', [366, 110, 14, 50], r(371, 86, 4, 58, '#f4f4f4') + r(372, 112, 2, 34, '#d02020') + r(369, 142, 8, 8, '#d02020')) +
      part('cool', [360, 194, 118, 66], pipe('M384 190V236H456V190', COLD, 'B-flow') +
        r(400, 218, 40, 36, '#404040') + r(402, 220, 36, 32, '#e4f4fc') + '<g' + c('B-spin') + '>' + r(412, 234, 16, 4, '#2080b0') + r(418, 228, 4, 16, '#2080b0') + '</g>' + text(400, 212, 'Cooling')) +
      part('esp', [206, 98, 66, 58], r(212, 116, 56, 38, '#1d1d1d') + r(212, 116, 56, 38, 'none', ' stroke="#606060"') + r(218, 122, 26, 24, '#b8b8b8') + r(222, 126, 18, 3, '#808080') +
        [0, 1, 2, 3, 4, 5, 6].map(function (n) { return r(215 + n * 8, 112, 3, 4, '#d8b040') + r(215 + n * 8, 154, 3, 4, '#d8b040'); }).join('') + r(254, 124, 5, 5, '#5cff9d', c('B-blink')) + text(212, 109, 'ESP32')) +
      part('mqtt', [150, 196, 180, 68], r(192, 206, 80, 46, '#404040') + r(195, 209, 74, 38, '#0a0e0b') + '<path d="M199 236h8v-5h7v-6h7v8h8v-10h8v5h8v-3h8v6h8" fill="none" stroke="#5cff9d" stroke-width="2"/>' + r(222, 252, 20, 5, '#404040') + r(210, 257, 44, 4, '#606060') +
        r(199, 213, 12, 3, '#36e7d0') + r(214, 213, 8, 3, '#36e7d0') + text(154, 218, 'MQTT') + text(276, 246, 'Dashboard')) +
      '</svg>';
  }

  function make(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls.replace(/B-/g, P);
    if (txt) n.textContent = txt;
    return n;
  }

  function mount(el, sys) {
    sys = sys || {};
    if (!document.getElementById('ak-bioreactor-css')) {
      var st = document.createElement('style');
      st.id = 'ak-bioreactor-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    var uid = P + Math.random().toString(36).slice(2, 7), shown = true, tab = 0, moves = 0;

    var root = make('div', 'B-root'), top = make('div', 'B-top'), tabs = make('div', 'B-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Bioreactor');
    var tabEls = ['Dashboard', 'How it works'].map(function (name, i) {
      var b = make('button', 'B-tab', name);
      b.type = 'button';
      b.id = uid + '-t' + i;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', uid + '-p' + i);
      b.onclick = function () { select(i); };
      b.onkeydown = function (e) {
        if (!/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) return;
        e.preventDefault();
        select(e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - i);
        tabEls[tab].focus();
      };
      tabs.appendChild(b);
      return b;
    });
    var code = make('button', 'btn', 'View code on GitHub');
    code.type = 'button';
    code.onclick = function () { if (sys.url) sys.url(REPO); else window.open(REPO, '_blank', 'noopener'); };
    top.append(tabs, code);

    var dash = make('div', 'B-panel B-dash'), how = make('div', 'B-panel B-how'), panels = [dash, how];
    panels.forEach(function (p, i) {
      p.id = uid + '-p' + i;
      p.setAttribute('role', 'tabpanel');
      p.setAttribute('aria-labelledby', tabEls[i].id);
    });
    var frame = document.createElement('iframe');
    frame.title = 'Bioreactor dashboard on simulated data';
    frame.src = DASH;
    frame.onload = sync;
    dash.appendChild(frame);

    var pic = make('div', 'sunken B-pic'), btns = make('div', 'B-btns'), info = make('div', 'sunken B-info'), infoH = make('h3'), infoP = make('p');
    pic.innerHTML = picture();
    btns.setAttribute('role', 'group');
    btns.setAttribute('aria-label', 'Parts of the bioreactor');
    info.setAttribute('aria-live', 'polite');
    info.append(infoH, infoP);
    var partBtns = PARTS.map(function (p) {
      var b = make('button', 'btn', p[1]);
      b.type = 'button';
      b.onclick = function () { pick(p[0]); };
      btns.appendChild(b);
      return b;
    });
    pic.onclick = function (e) {
      var g = e.target.closest('[data-part]');
      if (g) pick(g.getAttribute('data-part'));
    };
    how.append(pic, btns, info);

    var note = make('p', 'thin B-note', 'The real dashboard from our Design Build 4 group project, running on simulated data.');
    root.append(top, dash, how, note);
    el.appendChild(root);

    function pick(id) {
      PARTS.forEach(function (p, i) {
        partBtns[i].setAttribute('aria-pressed', p[0] === id);
        if (p[0] === id) { infoH.textContent = p[1]; infoP.textContent = p[2]; }
      });
      pic.querySelectorAll('[data-part]').forEach(function (g) { g.classList.toggle(P + 'on', g.getAttribute('data-part') === id); });
    }
    function select(i) {
      tab = i;
      tabEls.forEach(function (b, n) {
        b.setAttribute('aria-selected', n === i);
        b.tabIndex = n === i ? 0 : -1;
        panels[n].hidden = n !== i;
      });
      sync();
    }
    function sync() {
      root.classList.toggle(P + 'still', !shown);
      if (frame.contentWindow) frame.contentWindow.postMessage({ db4run: shown && tab === 0 }, '*');
    }
    // The desktop cannot see pointer events inside the frame: repeat them here so a click
    // brings the window to the front and the screen saver knows someone is using it.
    function onMessage(e) {
      if (e.source !== frame.contentWindow || !e.data || !e.data.db4 || !window.PointerEvent) return;
      var type = e.data.db4 === 'down' ? 'pointerdown' : 'pointermove';
      frame.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: -1, clientX: ++moves % 2, clientY: 0 }));
    }
    window.addEventListener('message', onMessage);

    pick('algae');
    select(0);

    return {
      destroy: function () { window.removeEventListener('message', onMessage); frame.onload = null; root.remove(); },
      visible: function (v) { shown = !!v; sync(); },
      focus: function () { if (!root.contains(document.activeElement)) tabEls[tab].focus({ preventScroll: true }); }
    };
  }

  AK.apps.bioreactor = {
    id: 'bioreactor', title: 'Bioreactor_DB4.exe', short: 'Bioreactor',
    // Two tanks, green and blue, joined by a pipe
    icon: '<rect x="3" y="2" width="10" height="2" fill="#404040"/><rect x="3" y="2" width="2" height="5" fill="#404040"/><rect x="11" y="2" width="2" height="5" fill="#404040"/>' +
      '<rect x="0" y="5" width="7" height="10" fill="#202020"/><rect x="1" y="5" width="5" height="9" fill="#e8f4f4"/><rect x="1" y="7" width="5" height="7" fill="#3fae4d"/><rect x="2" y="9" width="1" height="1" fill="#c8f7a0"/><rect x="4" y="11" width="1" height="1" fill="#c8f7a0"/>' +
      '<rect x="9" y="5" width="7" height="10" fill="#202020"/><rect x="10" y="5" width="5" height="9" fill="#e8f4f4"/><rect x="10" y="7" width="5" height="7" fill="#4fb0d8"/><rect x="11" y="11" width="3" height="2" fill="#1c2340"/>',
    width: 1000, height: 680,
    mount: mount
  };
})();
