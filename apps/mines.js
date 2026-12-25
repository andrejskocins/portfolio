/* Minesweeper: rules in `logic` (no DOM), then the pixel art, then the window. */
(function () {
  'use strict';
  window.AK = window.AK || {};
  AK.apps = AK.apps || {};

  const LEVELS = {
    beginner: { name: 'Beginner', cols: 9, rows: 9, mines: 10 },
    intermediate: { name: 'Intermediate', cols: 16, rows: 16, mines: 40 },
    expert: { name: 'Expert', cols: 30, rows: 16, mines: 99 }
  };

  /* ---------- Rules ---------- */

  function createGame(cols, rows, mines, random) {
    const rnd = random || Math.random;
    const total = cols * rows;
    const g = {
      cols, rows, mines, total,
      state: 'ready', // ready | playing | won | lost
      mine: new Uint8Array(total),
      count: new Uint8Array(total),
      open: new Uint8Array(total),
      flag: new Uint8Array(total),
      opened: 0, flags: 0, hit: -1
    };

    g.neighbours = function (i) {
      const x = i % cols, y = (i - x) / cols, out = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((dx || dy) && nx >= 0 && ny >= 0 && nx < cols && ny < rows) out.push(ny * cols + nx);
      }
      return out;
    };

    // Mines go down after the first dig, clear of that square and (when there is room) the ones around it
    function place(first) {
      const keep = new Set([first]);
      const around = g.neighbours(first);
      if (total - 1 - around.length >= mines) around.forEach(n => keep.add(n));
      const pool = [];
      for (let i = 0; i < total; i++) if (!keep.has(i)) pool.push(i);
      for (let k = 0; k < mines && k < pool.length; k++) {
        const j = k + Math.floor(rnd() * (pool.length - k));
        const t = pool[k]; pool[k] = pool[j]; pool[j] = t;
        g.mine[pool[k]] = 1;
        g.neighbours(pool[k]).forEach(n => { g.count[n]++; });
      }
    }

    const live = () => g.state === 'ready' || g.state === 'playing';

    function flood(start) {
      const stack = [start], done = [];
      while (stack.length) {
        const i = stack.pop();
        if (g.open[i] || g.flag[i] || g.mine[i]) continue;
        g.open[i] = 1; g.opened++; done.push(i);
        if (!g.count[i]) g.neighbours(i).forEach(n => { if (!g.open[n]) stack.push(n); });
      }
      return done;
    }

    function checkWin() {
      if (g.state !== 'playing' || g.opened !== total - mines) return;
      g.state = 'won';
      for (let i = 0; i < total; i++) if (g.mine[i]) g.flag[i] = 1;
      g.flags = mines;
    }

    g.reveal = function (i) { // -> squares opened
      if (!live() || g.open[i] || g.flag[i]) return [];
      if (g.state === 'ready') { place(i); g.state = 'playing'; }
      if (g.mine[i]) { g.hit = i; g.state = 'lost'; return []; }
      const done = flood(i);
      checkWin();
      return done;
    };

    g.toggleFlag = function (i) {
      if (!live() || g.open[i]) return false;
      g.flag[i] ^= 1;
      g.flags += g.flag[i] ? 1 : -1;
      return true;
    };

    // Open everything around a number whose flags are all placed. A wrong flag costs the game.
    g.chord = function (i) {
      if (g.state !== 'playing' || !g.open[i] || !g.count[i]) return [];
      const around = g.neighbours(i);
      if (around.filter(n => g.flag[n]).length !== g.count[i]) return [];
      const todo = around.filter(n => !g.open[n] && !g.flag[n]);
      const bad = todo.find(n => g.mine[n]);
      if (bad !== undefined) { g.hit = bad; g.state = 'lost'; return []; }
      let done = [];
      todo.forEach(n => { done = done.concat(flood(n)); });
      checkWin();
      return done;
    };
    return g;
  }

  /* ---------- Pixel art: one letter per pixel ---------- */

  const INK = { K: '#000000', W: '#ffffff', R: '#d00000', D: '#7a0000', G: '#606060', Y: '#ffd400', O: '#b87800', P: '#ff4fb8', B: '#0050c8' };

  function rects(rows, ink) {
    let out = '';
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        const c = row[x];
        let n = 1;
        while (row[x + n] === c) n++;
        if (c !== '.') out += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${ink || INK[c]}"/>`;
        x += n;
      }
    });
    return out;
  }
  const uri = (rows, ink) => 'url("data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" shape-rendering="crispEdges">${rects(rows, ink)}</svg>`) + '")';

  const MINE = [
    '....KK....',
    '.KK.KK.KK.',
    '.KGKKKKKK.',
    '..KKRRKK..',
    'KKKRWRRKKK',
    'KKKRRRRKKK',
    '..KKRRKK..',
    '.KKKKKKKK.',
    '.KK.KK.KK.',
    '....KK....'];
  const FLAG = [
    '..K.......',
    '..KRR.....',
    '..KRRRRR..',
    '..KRRRRRR.',
    '..KRRRDD..',
    '..KDD.....',
    '..K.......',
    '..K.......',
    '.KKKKK....',
    'KKKKKKK...'];
  const WRONG = [
    'RR......RR',
    'RRR.KK.RRR',
    '.RRRKKRRR.',
    '..RRRRRR..',
    'KKKRRRRKKK',
    'KKKRRRRKKK',
    '..RRRRRR..',
    '.RRRKKRRR.',
    'RRR.KK.RRR',
    'RR......RR'];
  // Classic hues, darkened where needed so each reads at 4.5:1 or better on #c0c0c0
  const NUM_INK = [null, '#0000ff', '#005a00', '#a00000', '#000080', '#800000', '#005858', '#000000', '#404040'];
  const NUMS = [null,
    ['...##...', '..###...', '.####...', '...##...', '...##...', '...##...', '...##...', '.######.'],
    ['.#####..', '##...##.', '.....##.', '....##..', '..###...', '.##.....', '##......', '#######.'],
    ['######..', '.....##.', '.....##.', '..####..', '.....##.', '.....##.', '.....##.', '######..'],
    ['...###..', '..####..', '.##.##..', '##..##..', '#######.', '....##..', '....##..', '....##..'],
    ['#######.', '##......', '##......', '######..', '.....##.', '.....##.', '##...##.', '.#####..'],
    ['..####..', '.##.....', '##......', '######..', '##...##.', '##...##.', '##...##.', '.#####..'],
    ['#######.', '.....##.', '.....##.', '....##..', '....##..', '...##...', '...##...', '...##...'],
    ['.#####..', '##...##.', '##...##.', '.#####..', '##...##.', '##...##.', '##...##.', '.#####..']
  ].map(n => n && ['..........'].concat(n.map(r => '.' + r + '.'), ['..........']));

  const HEAD = [
    '......KKKKKK......',
    '....KKYYYYYYKK....',
    '...KYYYYYYYYYYK...',
    '..KYYYYYYYYYYYYK..',
    '.KYYYYYYYYYYYYYYK.',
    '.KYYYYYYYYYYYYYYK.',
    'KYYYYYYYYYYYYYYYYK',
    'KYYYYYYYYYYYYYYYYK',
    'KYYYYYYYYYYYYYYYYK',
    'KYYYYYYYYYYYYYYYYK',
    'KYYYYYYYYYYYYYYYYK',
    'KYYYYYYYYYYYYYYYYK',
    '.KYYYYYYYYYYYYYYK.',
    '.KYYYYYYYYYYYYYYK.',
    '..KOYYYYYYYYYYOK..',
    '...KOOYYYYYYOOK...',
    '....KKOOOOOOKK....',
    '......KKKKKK......'];
  // Features laid over the head from row 5 down
  const FEATURES = {
    idle: ['..................', '.....KK....KK.....', '.....KK....KK.....', '.....KK....KK.....', '..................', '....K........K....', '....KK......KK....', '.....KKKKKKKK.....', '.......KKKK.......'],
    press: ['.....KK....KK.....', '....KWWK..KWWK....', '....KWKK..KWKK....', '.....KK....KK.....', '..................', '.......KKKK.......', '.......KPPK.......', '.......KPPK.......', '.......KKKK.......'],
    won: ['.KKKKKKKKKKKKKKKK.', '...KBWKK..KBWKK...', '...KBBKK..KBBKK...', '....KKK....KKK....', '..................', '....KKKKKKKKKK....', '....KWWWWWWWWK....', '.....KWWWWWWK.....', '......KKKKKK......'],
    lost: ['....K.K....K.K....', '.....K......K.....', '....K.K....K.K....', '..................', '.......KKKK.......', '.....KKKKKKKK.....', '....KK......KK....', '....K....PP..K....', '.........PP.......']
  };
  const faceSvg = k => `<svg viewBox="0 0 18 18" width="36" height="36" shape-rendering="crispEdges" aria-hidden="true">${rects(HEAD)}<g transform="translate(0 5)">${rects(FEATURES[k])}</g></svg>`;

  // Seven-segment digit, 11 x 19: a b c d e f g
  const SEGS = ['M2 1h7v1H8v1H3V2H2z', 'M10 2v7H9V8H8V4h1V2z', 'M10 10v7H9v-2H8v-4h1v-1z', 'M3 16h5v1h1v1H2v-1h1z', 'M1 10h1v1h1v4H2v2H1z', 'M1 2h1v2h1v4H2v1H1z', 'M3 9h5v1H3z'];
  const LIT = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgecd', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
  const ledText = n => n < 0 ? '-' + String(Math.min(99, -n)).padStart(2, '0') : String(Math.min(999, n)).padStart(3, '0');
  const ledSvg = n => '<svg viewBox="0 0 33 19" width="66" height="38" shape-rendering="crispEdges" aria-hidden="true">' +
    ledText(n).split('').map((ch, k) => `<g transform="translate(${k * 11} 0)">` + SEGS.map((d, s) =>
      `<path d="${d}" fill="${LIT[ch].includes('abcdefg'[s]) ? '#ff2a1a' : '#4a0000'}"/>`).join('') + '</g>').join('') + '</svg>';

  /* ---------- Styles ---------- */

  function css() {
    if (document.getElementById('ak-mines-css')) return;
    const st = document.createElement('style');
    st.id = 'ak-mines-css';
    st.textContent = `
.ak-mines-root{position:relative;display:flex;flex-direction:column;gap:6px;height:100%;min-height:330px;padding:6px;background:#c0c0c0;box-sizing:border-box}
.ak-mines-bar{display:flex;flex-wrap:wrap;gap:6px;flex:none}
.ak-mines-bar .btn{padding:4px 10px}
.ak-mines-level{min-height:36px;padding:2px 6px;border-radius:0;font:13px Tahoma,Verdana,sans-serif;color:#000;background:#fff;border:2px solid;border-color:#808080 #fff #fff #808080}
.ak-mines-level:focus-visible{outline:2px solid #000;outline-offset:0}
.ak-mines-bar .btn[aria-pressed=true]{border-color:#404040 #fff #fff #404040;box-shadow:inset 1px 1px 0 #808080;background:#fff;font-weight:700}
.ak-mines-ico{width:20px;height:20px;flex:none;background:center/20px 20px no-repeat}
.ak-mines-mid{flex:1;min-height:0;display:flex}
.ak-mines-frame{margin:auto;max-width:100%;max-height:100%;display:flex;flex-direction:column;gap:6px;padding:6px;border:2px solid;border-color:#fff #808080 #808080 #fff}
/* 320px phones: drop the outer frame so nine 32px squares still fit */
.ak-mines-tight .ak-mines-frame{padding:0;border:0}
.ak-mines-top{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 6px;border:2px solid;border-color:#808080 #fff #fff #808080}
.ak-mines-led{display:block;line-height:0;padding:2px;background:#200000;border:1px solid;border-color:#808080 #fff #fff #808080}
.ak-mines-face.btn{width:46px;height:46px;min-height:0;padding:0;flex:none}
.ak-mines-face svg{display:block}
.ak-mines-scroll{min-height:0;border:3px solid;border-color:#808080 #fff #fff #808080;overscroll-behavior:contain}
.ak-mines-grid{width:max-content;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;touch-action:pan-x pan-y;cursor:default}
.ak-mines-row{display:flex}
.ak-mines-c{flex:none;width:var(--cell);height:var(--cell);background:#c0c0c0 center/var(--art) var(--art) no-repeat;border:2px solid;border-color:#fff #808080 #808080 #fff}
.ak-mines-c.ak-mines-o,.ak-mines-c.ak-mines-p{border:0 solid #808080;border-width:1px 0 0 1px}
.ak-mines-c.ak-mines-hit{background-color:#ff6a5a}
.ak-mines-c:focus-visible{outline:2px solid #000;outline-offset:-3px;box-shadow:inset 0 0 0 4px #ffd400}
.ak-mines-mine{background-image:${uri(MINE)}}
.ak-mines-flag{background-image:${uri(FLAG)}}
.ak-mines-wrong{background-image:${uri(WRONG)}}
${NUMS.map((n, k) => n ? `.ak-mines-n${k}{background-image:${uri(n, NUM_INK[k])}}` : '').join('\n')}
.ak-mines-status{flex:none;margin:0;font-size:13px}
.ak-mines-status .thin:first-child{flex:1;min-width:0}
.ak-mines-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ak-mines-best{position:absolute;z-index:2;left:50%;top:50%;transform:translate(-50%,-50%);width:min(280px,calc(100% - 24px))}
.ak-mines-best table{width:100%;border-collapse:collapse;font-size:13px}
.ak-mines-best th{text-align:left;font-weight:400;padding:4px 0}
.ak-mines-best td{text-align:right;padding:4px 0}
.ak-mines-best[hidden]{display:none}
.ak-mines-acts{display:flex;justify-content:flex-end;gap:6px;margin-top:10px}
`;
    document.head.appendChild(st);
  }

  /* ---------- Window ---------- */

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode: play on without saving */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* as above */ } }
  };
  function readBest() {
    const out = {};
    try {
      const raw = JSON.parse(store.get('akMinesBest')) || {};
      Object.keys(LEVELS).forEach(k => { if (Number.isFinite(raw[k]) && raw[k] >= 0) out[k] = raw[k]; });
    } catch (e) { /* unreadable: treat as empty */ }
    return out;
  }
  const secs = ms => (ms / 1000).toFixed(1) + ' s';
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  function mount(el, sys) {
    sys = sys || {};
    css();
    const play = n => { try { if (sys.play) sys.play(n); } catch (e) { /* sound is optional */ } };
    const mq = q => { try { return matchMedia(q).matches; } catch (e) { return false; } };
    let touch = mq('(pointer: coarse)');
    let level = LEVELS[store.get('akMinesLevel')] ? store.get('akMinesLevel') : 'beginner';
    let best = readBest();
    let game, cells = [], cur = 0, flagMode = false;
    let ms = 0, since = 0, tick = 0, shown = true;

    el.innerHTML = `
<div class="ak-mines-root">
  <div class="ak-mines-bar">
    <select class="ak-mines-level" aria-label="Level">${Object.keys(LEVELS).map(k => `<option value="${k}">${LEVELS[k].name}</option>`).join('')}</select>
    <button type="button" class="btn" data-r="mode" aria-pressed="false"><span class="ak-mines-ico ak-mines-flag" aria-hidden="true"></span>Flag mode</button>
    <button type="button" class="btn" data-r="times">Best times</button>
  </div>
  <div class="ak-mines-mid"><div class="ak-mines-frame">
    <div class="ak-mines-top">
      <span class="ak-mines-led" role="img" data-r="left"></span>
      <button type="button" class="btn ak-mines-face" data-r="face"></button>
      <span class="ak-mines-led" role="img" data-r="time"></span>
    </div>
    <div class="ak-mines-scroll"><div class="ak-mines-grid" role="grid"></div></div>
  </div></div>
  <div class="statusbar ak-mines-status"><span class="thin" role="status" data-r="msg"></span><span class="thin" data-r="rec"></span></div>
  <div class="ak-mines-sr" aria-live="polite" data-r="say"></div>
  <div class="win ak-mines-best" role="dialog" aria-label="Best times" hidden>
    <div class="titlebar"><h3 class="tb-title">Best times</h3></div>
    <div class="winbody"><table><tbody data-r="rows"></tbody></table>
      <div class="ak-mines-acts"><button type="button" class="btn" data-r="reset">Reset</button><button type="button" class="btn" data-r="ok">OK</button></div>
    </div>
  </div>
</div>`;
    const root = el.firstElementChild;
    const r = {};
    root.querySelectorAll('[data-r]').forEach(n => { r[n.dataset.r] = n; });
    const pick = root.querySelector('.ak-mines-level');
    const mid = root.querySelector('.ak-mines-mid');
    const scroller = root.querySelector('.ak-mines-scroll');
    const grid = root.querySelector('.ak-mines-grid');
    const dlg = root.querySelector('.ak-mines-best');

    const live = () => game.state === 'ready' || game.state === 'playing';
    const elapsed = () => ms + (since ? performance.now() - since : 0);

    /* Drawing */
    const drawn = {};
    function led(node, n, label) {
      const key = node.dataset.r;
      if (drawn[key] === n) return;
      drawn[key] = n;
      node.innerHTML = ledSvg(n);
      node.setAttribute('aria-label', label);
    }
    function face(k) {
      if (drawn.face === k) return;
      drawn.face = k;
      r.face.innerHTML = faceSvg(k);
      r.face.setAttribute('aria-label', 'New game' + (k === 'won' ? ' (you won)' : k === 'lost' ? ' (you lost)' : ''));
    }
    const restFace = () => face(game.state === 'won' ? 'won' : game.state === 'lost' ? 'lost' : 'idle');
    function drawTime() { const s = Math.min(999, Math.floor(elapsed() / 1000)); led(r.time, s, 'Time: ' + plural(s, 'second')); }

    function drawCell(i) {
      const lost = game.state === 'lost';
      let cls = '', word = 'covered';
      if (game.open[i]) {
        const n = game.count[i];
        cls = ' ak-mines-o' + (n ? ' ak-mines-n' + n : '');
        word = n ? plural(n, 'mine') + ' nearby' : 'clear';
      } else if (lost && game.flag[i] && !game.mine[i]) { cls = ' ak-mines-o ak-mines-wrong'; word = 'wrong flag, no mine here'; }
      else if (game.flag[i]) { cls = ' ak-mines-flag'; word = 'flagged'; }
      else if (lost && game.mine[i]) {
        cls = ' ak-mines-o ak-mines-mine' + (i === game.hit ? ' ak-mines-hit' : '');
        word = i === game.hit ? 'the mine you hit' : 'mine';
      }
      const x = i % game.cols, y = (i - x) / game.cols;
      cells[i].className = 'ak-mines-c' + cls;
      cells[i].setAttribute('aria-label', `Row ${y + 1}, column ${x + 1}, ${word}`);
    }
    function drawAll() { for (let i = 0; i < game.total; i++) drawCell(i); }
    function drawLeft() { const n = game.mines - game.flags; led(r.left, n, 'Mines left: ' + n); }
    function drawBest() { r.rec.textContent = 'Best: ' + (level in best ? secs(best[level]) : 'none yet'); }
    const hint = () => touch ? 'Tap to dig, hold to flag.' : 'Left-click to dig, right-click to flag.';

    /* Timer */
    function run() { // start or stop the clock to match the game and the window
      const go = shown && game.state === 'playing';
      if (go && !since) { since = performance.now(); tick = setInterval(drawTime, 200); }
      if (!go && since) { ms += performance.now() - since; since = 0; clearInterval(tick); tick = 0; }
      drawTime();
    }

    /* Board */
    function build() {
      const L = LEVELS[level];
      grid.textContent = '';
      cells = [];
      grid.setAttribute('aria-label', `Minefield, ${L.rows} rows by ${L.cols} columns. Arrow keys move, Enter digs, F flags.`);
      for (let y = 0; y < L.rows; y++) {
        const row = document.createElement('div');
        row.className = 'ak-mines-row';
        row.setAttribute('role', 'row');
        for (let x = 0; x < L.cols; x++) {
          const c = document.createElement('div');
          c.setAttribute('role', 'gridcell');
          c.tabIndex = -1;
          c.dataset.i = cells.length;
          cells.push(c);
          row.appendChild(c);
        }
        grid.appendChild(row);
      }
      cur = 0;
      cells[0].tabIndex = 0;
    }
    function layout() {
      const L = LEVELS[level];
      const tight = el.clientWidth < 340, edge = tight ? 6 : 22; // borders and padding around the board
      root.classList.toggle('ak-mines-tight', tight);
      const W = mid.clientWidth - edge, H = mid.clientHeight - edge - 68; // 68: header and gap
      if (W <= 0) return;
      const big = touch || el.clientWidth < 480;
      const fits = s => L.cols * s <= W && L.rows * s <= H;
      const cell = fits(36) ? 36 : big ? 32 : 24;
      grid.style.setProperty('--cell', cell + 'px');
      grid.style.setProperty('--art', (cell === 36 ? 30 : 20) + 'px'); // whole multiples of the 10px art
      // `auto` bars are not counted in the frame's width, so decide which bars are needed here
      const gw = L.cols * cell, gh = L.rows * cell, bar = 17;
      let sx = gw > W;
      const sy = gh + (sx ? bar : 0) > H;
      if (sy && gw + bar > W) sx = true;
      scroller.style.overflowX = sx ? 'scroll' : 'hidden';
      scroller.style.overflowY = sy ? 'scroll' : 'hidden';
    }
    function newGame() {
      endPress();
      const L = LEVELS[level];
      if (since) { clearInterval(tick); since = 0; tick = 0; }
      ms = 0;
      game = createGame(L.cols, L.rows, L.mines);
      if (cells.length !== game.total) { build(); layout(); }
      drawAll(); drawLeft(); drawTime(); drawBest(); restFace();
      r.msg.textContent = hint();
      r.say.textContent = '';
    }
    function setLevel(k) {
      level = k;
      pick.value = k;
      store.set('akMinesLevel', k);
      newGame();
      scroller.scrollTo(0, 0);
    }

    /* Moves */
    function settle(before, opened) {
      if (game.state === before && !opened.length) return;
      if (game.state === 'won' || game.state === 'lost') {
        run();
        drawAll();
        if (game.state === 'won') {
          const t = Math.round(elapsed() / 100) * 100;
          const record = !(level in best) || t < best[level];
          if (record) { best = readBest(); best[level] = t; store.set('akMinesBest', JSON.stringify(best)); drawBest(); }
          r.msg.textContent = `Cleared in ${secs(t)}.` + (record ? ' New best time!' : '');
          play('win');
        } else {
          r.msg.textContent = 'Boom. Press the face to try again.';
          play('lose');
        }
      } else {
        opened.forEach(drawCell);
        if (before === 'ready') { r.msg.textContent = 'Good luck.'; run(); }
        r.say.textContent = opened.length === 1
          ? cells[opened[0]].getAttribute('aria-label') : `Opened ${opened.length} squares.`;
      }
      drawLeft(); restFace();
    }
    function dig(i) { const b = game.state; settle(b, game.reveal(i)); }
    function chord(i) { const b = game.state; settle(b, game.chord(i)); }
    function flag(i) {
      if (!game.toggleFlag(i)) return false;
      drawCell(i); drawLeft();
      r.say.textContent = game.flag[i] ? 'Flagged.' : 'Flag removed.';
      return true;
    }
    function primary(i, chords) {
      if (game.open[i]) { if (chords) chord(i); } else if (flagMode) flag(i); else dig(i);
    }
    function setCur(i, focus) {
      cells[cur].tabIndex = -1;
      cur = i;
      cells[i].tabIndex = 0;
      if (focus) { cells[i].focus({ preventScroll: true }); cells[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }

    /* Pointer. press = the button or finger currently down on the board */
    let press = null, lit = [], handled = -1e9;
    const at = e => {
      const n = document.elementFromPoint(e.clientX, e.clientY);
      const c = n && n.closest && n.closest('.ak-mines-c');
      return c && grid.contains(c) ? +c.dataset.i : -1;
    };
    function light(i) {
      lit.forEach(n => cells[n] && cells[n].classList.remove('ak-mines-p'));
      lit = [];
      if (i < 0 || !press) return;
      const set = press.chord ? game.neighbours(i).concat(i) : [i];
      lit = set.filter(n => !game.open[n] && !game.flag[n]);
      lit.forEach(n => cells[n].classList.add('ak-mines-p'));
    }
    function endPress() {
      if (!press) return;
      clearTimeout(press.timer);
      light(-1);
      press = null;
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onCancel);
    }
    function onDown(e) {
      const i = at(e);
      if (i < 0 || !live()) return;
      if (press) { if (e.pointerId !== press.id) { endPress(); restFace(); } return; } // second finger: not a tap
      setCur(i);
      const finger = e.pointerType === 'touch';
      if (!finger && (e.button === 2 || (e.button === 0 && e.ctrlKey))) { handled = performance.now(); flag(i); }
      else if (e.button > 1 && !finger) return;
      const flagging = !finger && (e.button === 2 || e.ctrlKey);
      press = { id: e.pointerId, i, x: e.clientX, y: e.clientY, finger, chord: e.button === 1, idle: flagging, timer: 0 };
      if (finger) press.timer = setTimeout(() => {
        const p = press;
        if (!p) return;
        light(-1);
        p.idle = true;
        restFace();
        if (flag(p.i)) { try { if (navigator.vibrate) navigator.vibrate(20); } catch (x) { /* optional */ } }
      }, 420);
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
      document.addEventListener('pointercancel', onCancel);
      if (!press.idle) { light(i); face('press'); }
    }
    function onMove(e) {
      if (!press || e.pointerId !== press.id) return;
      if (press.finger) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) { endPress(); restFace(); }
        return;
      }
      // Left and right together chord, as in the original. Extra buttons arrive as pointermove.
      if (e.buttons === 3) { press.chord = true; press.idle = false; face('press'); }
      else if (press.chord && e.button >= 0 && !press.idle) { const i = at(e); light(-1); press.idle = true; restFace(); if (i >= 0) chord(i); return; }
      if (!press.idle) light(at(e));
    }
    function onUp(e) {
      if (!press || e.pointerId !== press.id) return;
      const p = press, i = p.finger ? p.i : at(e);
      endPress();
      restFace();
      handled = performance.now();
      if (!p.idle && i >= 0 && live()) { if (p.chord) chord(i); else primary(i, p.finger); }
      if (p.finger && !touch) { touch = true; layout(); } // a touch screen after all: larger squares from now on
    }
    function onCancel(e) { if (press && e.pointerId === press.id) { endPress(); restFace(); } }

    grid.addEventListener('pointerdown', onDown);
    grid.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); }); // no autoscroll
    grid.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); });
    grid.addEventListener('dblclick', e => { const i = at(e); if (i >= 0 && !flagMode && !e.ctrlKey) chord(i); });
    // Screen readers send a bare click with no pointer events before it
    grid.addEventListener('click', e => {
      const c = e.target.closest('.ak-mines-c');
      if (c && live() && performance.now() - handled > 700) { setCur(+c.dataset.i); primary(cur, true); }
    });

    /* Keyboard */
    grid.addEventListener('keydown', e => {
      if (e.altKey || e.metaKey) return;
      const { cols, total } = game, x = cur % cols;
      let to = -1;
      switch (e.key) {
        case 'ArrowLeft': to = x ? cur - 1 : cur; break;
        case 'ArrowRight': to = x < cols - 1 ? cur + 1 : cur; break;
        case 'ArrowUp': to = cur >= cols ? cur - cols : cur; break;
        case 'ArrowDown': to = cur + cols < total ? cur + cols : cur; break;
        case 'Home': to = e.ctrlKey ? 0 : cur - x; break;
        case 'End': to = e.ctrlKey ? total - 1 : cur - x + cols - 1; break;
        case 'Enter': case ' ':
          e.preventDefault();
          if (!e.repeat) { if (game.open[cur]) chord(cur); else dig(cur); }
          return;
        case 'f': case 'F':
          if (e.ctrlKey) return;
          e.preventDefault();
          if (!e.repeat) flag(cur);
          return;
        default: return;
      }
      e.preventDefault();
      setCur(to, true);
    });
    root.addEventListener('keydown', e => {
      if (e.key === 'F2') { e.preventDefault(); newGame(); }
      if (e.key === 'Escape' && !dlg.hidden) { e.stopPropagation(); closeBest(); }
    });

    /* Controls */
    function drawRows() {
      r.rows.innerHTML = Object.keys(LEVELS).map(k => `<tr><th scope="row">${LEVELS[k].name}</th><td>${k in best ? secs(best[k]) : 'none yet'}</td></tr>`).join('');
    }
    function closeBest() { dlg.hidden = true; r.times.focus(); }
    pick.addEventListener('change', () => setLevel(pick.value));
    r.face.addEventListener('click', newGame);
    r.mode.addEventListener('click', () => { flagMode = !flagMode; r.mode.setAttribute('aria-pressed', String(flagMode)); });
    r.times.addEventListener('click', () => { best = readBest(); drawRows(); dlg.hidden = false; r.ok.focus(); });
    r.ok.addEventListener('click', closeBest);
    r.reset.addEventListener('click', () => { best = {}; store.del('akMinesBest'); drawRows(); drawBest(); });

    setLevel(level);

    return {
      destroy() { endPress(); clearInterval(tick); tick = 0; since = 0; el.textContent = ''; },
      resize: layout,
      visible(v) { shown = !!v; if (!shown) { endPress(); restFace(); } run(); if (shown) layout(); },
      focus() { if (!root.contains(document.activeElement)) cells[cur].focus({ preventScroll: true }); }
    };
  }

  AK.apps.mines = {
    id: 'mines', title: 'Minesweeper', short: 'Minesweeper',
    icon: '<rect x="1" y="1" width="14" height="14" fill="#c0c0c0"/><path d="M1 1h14v1H2v13H1z" fill="#fff"/><path d="M15 2v13H2v-1h12V2z" fill="#808080"/><g transform="translate(3 3)">' + rects(MINE) + '</g>',
    width: 768, height: 620,
    logic: { LEVELS, createGame, art: { MINE, FLAG, WRONG, NUMS, HEAD, FEATURES } },
    mount
  };
})();
