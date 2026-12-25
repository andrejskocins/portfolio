/* Solar buoy: an illustrative animation of a small solar-powered buoy.
   One simulation state drives the picture, the readouts, the gyroscope and the charts. Nothing here is recorded data. */
(function () {
  window.AK = window.AK || {}; AK.apps = AK.apps || {};

  var RAD = Math.PI / 180, DAY_S = 10, HPS = 24 / DAY_S;   // one simulated day lasts 10 real seconds
  var STEP = 1 / 120, FRAME = 1000 / 30;

  function clamp(a, v, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { v = clamp(0, (v - a) / (b - a), 1); return v * v * (3 - 2 * v); }
  function mod(a, n) { return ((a % n) + n) % n; }

  /* ================= simulation (no DOM) ================= */

  /* Sea surface. World units: hull radius = 1, x right, y up, z towards the viewer.
     The drawing code and the buoy's motion both call this. fade: optional weight per wave (far rows). */
  var WAVES = [ // amplitude, kx, kz, angular speed, phase, |k|
    [0.150, 0.80, 0.30, 1.55, 0.0],
    [0.085, -0.55, 1.15, 2.05, 1.7],
    [0.040, 1.70, -1.00, 2.90, 4.1],
    [0.014, 3.10, 2.60, 4.30, 2.6]
  ];
  WAVES.forEach(function (w) { w.push(Math.hypot(w[1], w[2])); });
  var SEA = { h: 0, sx: 0, sz: 0 };
  // Sine table: the sea is evaluated tens of thousands of times a frame
  var TN = 8192, TK = TN / (2 * Math.PI), TAB = new Float32Array(TN);
  for (var ti = 0; ti < TN; ti++) TAB[ti] = Math.sin(ti / TK);
  function fsin(a) { return TAB[Math.floor(a * TK) & (TN - 1)]; }
  function wave(x, z, t, amp, fade) {
    var h = 0, sx = 0, sz = 0;
    for (var i = 0; i < 4; i++) {
      var w = WAVES[i], a = fade ? w[0] * fade[i] : w[0];
      if (a === 0) continue;
      var p = Math.floor((w[1] * x + w[2] * z - w[3] * t + w[4]) * TK), c = a * TAB[(p + TN / 4) & (TN - 1)];
      h += a * TAB[p & (TN - 1)]; sx += c * w[1]; sz += c * w[2];
    }
    SEA.sx = sx * amp; SEA.sz = sz * amp;
    return (SEA.h = h * amp);
  }

  var SEAS = { calm: 0.3, choppy: 0.8, storm: 1.5 };
  var YAW = 11 * RAD, TILT = 14 * RAD;       // fixed heading; the panel's front edge sits lower
  var PEAK_W = 20, CAP_WH = 160;

  /* Body to world, row major. Roll + = right side down. Pitch + = front up. */
  function matrix(roll, pitch) {
    var cy = Math.cos(YAW), sy = Math.sin(YAW), cp = Math.cos(pitch), sp = -Math.sin(pitch), cr = Math.cos(roll), sr = -Math.sin(roll);
    return [
      cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp,
      cp * sr, cp * cr, -sp,
      -sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp
    ];
  }
  function panelNormal(m) {
    var y = Math.cos(TILT), z = Math.sin(TILT);
    return [m[1] * y + m[2] * z, m[4] * y + m[5] * z, m[7] * y + m[8] * z];
  }

  /* Sun up from 06:00 to 18:00. u, v: place in the drawn sky, 0..1 */
  function sun(h) {
    var a = (h - 6) / 12 * Math.PI, x = -Math.cos(a), y = Math.sin(a), z = -0.3, l = Math.hypot(x, y, z);
    return { x: x / l, y: y / l, z: z / l, u: 0.06 + 0.88 * (h - 6) / 12, v: Math.sin(a) };
  }

  /* Clouds cross the drawn sky once a day; one in front of the drawn sun is what makes the power dip */
  var CLOUDS = [
    { p: 0.205, v: 0.84, w: 0.20, s: 1 }, { p: 0.755, v: 0.80, w: 0.17, s: 2 },
    { p: 0.420, v: 1.02, w: 0.13, s: 3 }, { p: 0.560, v: 0.42, w: 0.15, s: 4 }, { p: 0.980, v: 0.55, w: 0.19, s: 5 }
  ];
  function cloudX(c, h) { return 1.15 - 1.3 * mod(c.p + h / 24, 1); }
  function cover(h) {
    var s = sun(h), m = 0;
    if (s.v <= 0) return 0;
    CLOUDS.forEach(function (c) {
      m = Math.max(m, 1 - smooth(0.55, 1.15, Math.hypot((cloudX(c, h) - s.u) / (c.w / 2), (c.v - s.v) / 0.22)));
    });
    return m;
  }

  function solarW(h, normal, clouds) {
    var s = sun(h);
    if (s.y <= 0) return 0;
    var facing = Math.max(0, s.x * normal[0] + s.y * normal[1] + s.z * normal[2]);
    var air = Math.exp(-0.12 / Math.max(s.y, 0.01)) / Math.exp(-0.12);   // more air to cross when the sun is low
    return PEAK_W * facing * air * (1 - 0.72 * clouds * cover(h));
  }
  function nightness(h) { return 1 - smooth(-0.12, 0.2, Math.sin((h - 6) / 12 * Math.PI)); }
  /* The load works harder when the battery is fuller, which is what keeps the daily cycle stable */
  function loadW(h, soc) { return 1.5 + 10 * Math.max(0, soc - 0.3) + 0.6 * nightness(h); }

  /* The daily battery cycle on a level sea, used when jumping to an hour */
  var orbits = {}, LEVEL = panelNormal(matrix(0, 0)), ON = 480;
  function orbit(clouds) {
    var k = clouds ? 1 : 0;
    if (orbits[k]) return orbits[k];
    var soc = 0.6, out = new Float64Array(ON), dt = 24 / ON;
    for (var d = 0; d < 40; d++) for (var i = 0; i < ON; i++) {
      out[i] = soc;
      soc = clamp(0, soc + (solarW((i + 0.5) * dt, LEVEL, k) - loadW((i + 0.5) * dt, soc)) * dt / CAP_WH, 1);
    }
    return (orbits[k] = out);
  }
  function orbitAt(h, clouds) {
    var o = orbit(clouds), f = mod(h, 24) / 24 * ON, i = Math.floor(f);
    return o[i % ON] + (o[(i + 1) % ON] - o[i % ON]) * (f - i);
  }

  var HIST_H = 72, HIST_DT = 0.25;
  function createSim(hour) {
    var S = {
      t: 0, hour: hour, soc: 0, sea: 'calm', amp: SEAS.calm, clouds: true, cloudAmt: 1,
      roll: 0, pitch: 0, rollRate: 0, pitchRate: 0, heave: 0, heaveRate: 0,   // radians, radians/s
      solar: 0, load: 0, net: 0, volts: 12, amps: 0, m: null, hist: [], since: 0
    };
    function readings() {
      S.m = matrix(S.roll, S.pitch);
      S.solar = solarW(S.hour, panelNormal(S.m), S.cloudAmt);
      S.load = loadW(S.hour, S.soc);
      S.net = S.solar - S.load;
      S.volts = 11.6 + 1.3 * S.soc;
      S.amps = S.net / S.volts;
    }
    /* Water height and slopes under the hull, along the buoy's own axes */
    function drive() {
      var r = 0.65, c = Math.cos(YAW), s = Math.sin(YAW), t = S.t, a = S.amp;
      var R = wave(c * r, -s * r, t, a), L = wave(-c * r, s * r, t, a), F = wave(s * r, c * r, t, a), B = wave(-s * r, -c * r, t, a);
      return { roll: -Math.atan((R - L) / (2 * r)), pitch: Math.atan((F - B) / (2 * r)), h: (R + L + F + B) / 4 };
    }
    function spring(x, v, target, w0, z, stiff) {
      var d = x - target;
      return -w0 * w0 * d * (1 + stiff * x * x) - 2 * z * w0 * v;
    }
    function tick(dt, clockOn) {
      S.t += dt;
      S.amp += (SEAS[S.sea] - S.amp) * dt * 1.2;
      S.cloudAmt += ((S.clouds ? 1 : 0) - S.cloudAmt) * dt * 3;
      var f = drive();
      S.rollRate += spring(S.roll, S.rollRate, f.roll, 4.6, 0.2, 5) * dt;
      S.pitchRate += spring(S.pitch, S.pitchRate, f.pitch, 5.0, 0.22, 5) * dt;
      S.heaveRate += spring(S.heave, S.heaveRate, f.h, 7, 0.5, 0) * dt;
      S.roll += S.rollRate * dt; S.pitch += S.pitchRate * dt; S.heave += S.heaveRate * dt;
      readings();
      if (!clockOn) return;
      var dh = dt * HPS;
      S.soc = clamp(0, S.soc + S.net * dh / CAP_WH, 1);
      S.hour = mod(S.hour + dh, 24);
      S.since += dh;
      if (S.since >= HIST_DT) { S.since -= HIST_DT; record(S.hour, S.solar, S.soc); }
    }
    function record(h, w, soc) {
      S.hist.push([h, w, soc]);
      if (S.hist.length > HIST_H / HIST_DT + 1) S.hist.shift();
    }
    S.step = function (dt, clockOn) { for (var n = Math.round(dt / STEP); n > 0; n--) tick(STEP, clockOn !== false); };
    /* Jump to an hour: battery and history come from the settled daily cycle for the same weather */
    S.setHour = function (h) {
      S.hour = mod(h, 24); S.soc = orbitAt(S.hour, S.clouds); S.hist = []; S.since = 0;
      for (var i = HIST_H / HIST_DT; i >= 0; i--) {
        var k = mod(S.hour - i * HIST_DT, 24);
        record(k, solarW(k, LEVEL, S.clouds ? 1 : 0), orbitAt(k, S.clouds));
      }
      readings();
    };
    S.push = function (rx, rz) { // side that gets pushed down: rx right, rz front
      var lim = 130 * RAD;
      S.rollRate = clamp(-lim, S.rollRate + rx * 85 * RAD, lim);
      S.pitchRate = clamp(-lim, S.pitchRate - rz * 75 * RAD, lim);
      S.heaveRate -= 0.7;
    };
    S.settle = function () { for (var i = 0; i < 960; i++) tick(STEP, false); S.amp = SEAS[S.sea]; S.cloudAmt = S.clouds ? 1 : 0; readings(); };
    S.setHour(hour);
    S.settle();
    return S;
  }

  /* ================= picture ================= */

  function rgb(s) { var n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  // hour: sky top, sky at the horizon, deep water, lit water, light falling on things
  var KEYS = [
    [0, '#05061c', '#121a44', '#060b26', '#203468', '#4a5a9c'],
    [4.6, '#080a28', '#1f2456', '#080e2c', '#263a70', '#5060a0'],
    [6, '#3b4488', '#f39a78', '#1c2a5a', '#b8809a', '#c08c98'],
    [7.4, '#5c9ad8', '#ffdcae', '#17508a', '#86bcd4', '#ffe2c0'],
    [9.5, '#3a8ae0', '#b4e2f8', '#0f5a9c', '#5cb8dc', '#ffffff'],
    [14.5, '#3a8ae0', '#b4e2f8', '#0f5a9c', '#5cb8dc', '#ffffff'],
    [16.6, '#5a8ccc', '#ffd696', '#1a4c86', '#8cb0c4', '#ffe0b0'],
    [18, '#46307a', '#f8784c', '#2a2456', '#c86c70', '#d08878'],
    [19.4, '#14143e', '#5a3468', '#0c1030', '#44406e', '#6a62a0'],
    [21, '#05061c', '#121a44', '#060b26', '#203468', '#4a5a9c'],
    [24, '#05061c', '#121a44', '#060b26', '#203468', '#4a5a9c']
  ].map(function (k) { return [k[0]].concat(k.slice(1).map(rgb)); });
  function palette(h) {
    var i = 0;
    while (KEYS[i + 1][0] < h) i++;
    var a = KEYS[i], b = KEYS[i + 1], k = (h - a[0]) / (b[0] - a[0]);
    return { top: mix(a[1], b[1], k), low: mix(a[2], b[2], k), deep: mix(a[3], b[3], k), lit: mix(a[4], b[4], k), light: mix(a[5], b[5], k) };
  }

  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return (v + 0.5) / 16 - 0.5; });
  var HULL = 1, DECK = 2, ALU = 3, PANEL = 4, PORT = 5, LAMP = 6;
  var RAMP = {
    1: ['#7c1a08', '#b82c0a', '#ea420e', '#ff5a1e', '#ff8248'],
    2: ['#4c4410', '#766a18', '#a09222', '#c2b32e', '#dccf58'],
    3: ['#5c6068', '#8c929a', '#b8bec6', '#e0e4e8', '#ffffff'],
    4: ['#0a1030', '#121c4a', '#1c2c68', '#2c4488', '#5a80bc'],
    5: ['#050508', '#0c0c12', '#16161e', '#22222c', '#34343e'],
    6: ['#8c8c80', '#b0b0a0', '#d4d4c0', '#f0f0dc', '#ffffff']
  };
  Object.keys(RAMP).forEach(function (k) { RAMP[k] = RAMP[k].map(rgb); });

  /* The buoy as a distance field in its own frame, origin at the middle of the hull */
  var HULL_H = 0.23, PANEL_Y = 0.72, PW = 0.98, PD = 0.76, CT = Math.cos(TILT), ST = Math.sin(TILT), MAT = 0;
  var FLOAT_Y = 0.1;                         // hull middle above the water line
  function box(x, y, z, a, b, c) {
    x = Math.abs(x) - a; y = Math.abs(y) - b; z = Math.abs(z) - c;
    var i = Math.max(x, y, z);
    x = x > 0 ? x : 0; y = y > 0 ? y : 0; z = z > 0 ? z : 0;
    return Math.sqrt(x * x + y * y + z * z) + (i < 0 ? i : 0);
  }
  function slab(q, y) { // rounds off a flat outline into a disc or plate
    var i = Math.max(q, y); q = q > 0 ? q : 0; y = y > 0 ? y : 0;
    return Math.sqrt(q * q + y * y) + (i < 0 ? i : 0);
  }
  function field(x, y, z) {
    var d = slab(Math.sqrt(x * x + z * z) - 0.86, Math.abs(y) - (HULL_H - 0.14)) - 0.14, e;
    MAT = HULL;
    var qx = Math.abs(x) - 0.56, qz = Math.abs(z - 0.02) - 0.46;
    e = Math.sqrt((qx > 0 ? qx * qx : 0) + (qz > 0 ? qz * qz : 0)) + Math.min(Math.max(qx, qz), 0) - 0.22;
    e = slab(e, Math.abs(y - HULL_H - 0.02) - 0.03);
    if (e < d) { d = e; MAT = DECK; }
    // posts reach from the deck to the underside of the panel
    var pz = z > 0 ? 0.56 : -0.5, top = PANEL_Y - pz * ST / CT - 0.02, mid = (top + HULL_H) / 2;
    e = box(Math.abs(x) - 0.54, y - mid, z - pz, 0.045, (top - HULL_H) / 2, 0.045);
    if (e < d) { d = e; MAT = ALU; }
    e = slab(Math.sqrt((x - 0.06) * (x - 0.06) + (z - 0.76) * (z - 0.76)) - 0.1, Math.abs(y - HULL_H) - 0.03);
    if (e < d) { d = e; MAT = PORT; }
    var v = y - PANEL_Y, ly = v * CT + z * ST, lz = -v * ST + z * CT;
    e = box(x, ly, lz, PW, 0.032, PD);
    if (e < d) { d = e; MAT = PANEL; }
    e = Math.min(box(x + 0.9, ly - 0.07, lz + 0.7, 0.02, 0.07, 0.02), Math.hypot(x + 0.9, ly - 0.17, lz + 0.7) - 0.055);
    if (e < d) { d = e; MAT = LAMP; }
    return d;
  }

  function hash(n) { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; }

  var ELEV = 28 * RAD, SE = Math.sin(ELEV), CE = Math.cos(ELEV), DIST = 6.5;

  function createScene(canvas) {
    var ctx = canvas.getContext('2d'), W = 0, H = 0, img = null, px = 0, cx = 0, cy = 0, hz = 0, stars = [], sprites = [];
    var over = false; // true while drawing on top of the buoy
    var hit = null; // which part of the buoy each pixel shows; 0 = none

    function size(w, h) {
      if (w === W && h === H) return;
      W = canvas.width = w; H = canvas.height = h;
      img = ctx.createImageData(W, H); hit = new Uint8Array(W * H);
      hz = Math.round(H * 0.4);
      px = Math.min(W * 0.25, H * 0.33);
      cx = Math.round(W / 2); cy = Math.round(H * 0.7);
      stars = [];
      for (var i = 0; i < W * hz / 130; i++) stars.push([Math.floor(hash(i * 3 + 1) * W), Math.floor(hash(i * 3 + 2) * (hz - 5)), 0.35 + 0.65 * hash(i * 3 + 3)]);
      sprites = CLOUDS.map(function (c) { return cloudSprite(c, Math.round(c.w * W)); });
    }
    function skyY(v) { return hz - 4 - v * (hz - 15); }

    // A cloud is a few overlapping discs on a flat base, stored as light/shade flags
    function cloudSprite(c, w) {
      w = Math.max(16, w);
      var h = Math.max(7, Math.round(w * 0.36)), a = new Uint8Array(w * h), n = 5;
      for (var i = 0; i < n; i++) {
        var r = h * (0.34 + 0.2 * hash(c.s * 31 + i) + (i === 1 || i === 2 ? 0.14 : 0)), x0 = w * (0.17 + 0.165 * i), y0 = h - r * 0.75;
        for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
          var dx = x - x0, dy = y - y0;
          if (dx * dx + dy * dy < r * r) a[y * w + x] = Math.max(a[y * w + x], y > h * 0.72 ? 1 : 2);
        }
      }
      return { w: w, h: h, a: a };
    }

    function put(d, x, y, c, k) {
      if (x < 0 || y < 0 || x >= W || y >= H || (!over && hit[y * W + x])) return;
      var o = (y * W + x) * 4;
      d[o] += (c[0] - d[o]) * k; d[o + 1] += (c[1] - d[o + 1]) * k; d[o + 2] += (c[2] - d[o + 2]) * k;
    }
    function disc(d, x0, y0, r, c, k, bottom) {
      for (var y = Math.floor(y0 - r); y <= y0 + r; y++) for (var x = Math.floor(x0 - r); x <= x0 + r; x++) {
        var dx = x - x0, dy = y - y0;
        if (dx * dx + dy * dy <= r * r && y < bottom) put(d, x, y, c, k);
      }
    }

    function draw(S) {
      if (!W) return;
      var d = img.data, P = palette(S.hour), night = nightness(S.hour), s = sun(S.hour), cov = S.cloudAmt * cover(S.hour);
      var x, y, o, i, c, k;
      var light = mix(P.light, [P.light[0] * 0.74, P.light[1] * 0.78, P.light[2] * 0.84], cov);

      drawBuoy(S, d, s, mix(light, [176, 150, 176], 0.5 * night), night, cov);   // first, so the sea can skip what it covers

      /* sky: dithered bands */
      for (y = 0; y < hz; y++) for (x = 0; x < W; x++) {
        if (hit[y * W + x]) continue;
        k = Math.pow(y / hz, 1.3) * 9 + BAYER[(y & 3) * 4 + (x & 3)];
        k = clamp(0, Math.round(k) / 9, 1); o = (y * W + x) * 4;
        d[o] = P.top[0] + (P.low[0] - P.top[0]) * k; d[o + 1] = P.top[1] + (P.low[1] - P.top[1]) * k; d[o + 2] = P.top[2] + (P.low[2] - P.top[2]) * k; d[o + 3] = 255;
      }
      var starK = 1 - smooth(-0.34, -0.08, s.v);
      if (starK > 0) for (i = 0; i < stars.length; i++) put(d, stars[i][0], stars[i][1], [255, 250, 235], stars[i][2] * starK);

      /* sun and moon */
      var body = null, sx, sy;
      if (s.v > -0.25) {
        sx = Math.round(s.u * W); sy = Math.round(skyY(s.v));
        var low = 1 - smooth(0, 0.55, s.v), sc = mix([255, 244, 170], [255, 150, 70], low);
        disc(d, sx, sy, 11, sc, 0.18, hz); disc(d, sx, sy, 8.5, sc, 0.3, hz); disc(d, sx, sy, 6.2, sc, 1, hz); disc(d, sx - 1, sy - 1, 3.6, [255, 255, 226], 0.7, hz);
        body = { x: sx, c: sc, k: smooth(-0.1, 0.12, s.v) * (1 - 0.7 * cov) };
      }
      var mh = mod(S.hour - 18, 24), mv = Math.sin(mh / 12 * Math.PI);
      if (mh < 12.6) {
        var mx = Math.round((0.06 + 0.88 * mh / 12) * W), my = Math.round(skyY(mv * 0.92)), mk = smooth(0.35, 0.95, night);
        disc(d, mx, my, 5.4, [232, 236, 250], mk, hz);
        disc(d, mx + 2, my - 1, 1.4, [186, 194, 220], mk, hz); disc(d, mx - 2, my + 2, 1, [186, 194, 220], mk, hz);
        if (mk > 0.05 && (!body || body.k < 0.05)) body = { x: mx, c: [214, 224, 255], k: mk * 0.6 };
      }

      /* clouds */
      if (S.cloudAmt > 0.01) CLOUDS.forEach(function (cl, n) {
        var sp = sprites[n], x0 = Math.round(cloudX(cl, S.hour) * W - sp.w / 2), y0 = Math.round(skyY(cl.v) - sp.h / 2);
        var hi = mix(P.low, mix(light, [255, 255, 255], 0.55 * (1 - night)), 0.75), lo = mix(P.low, P.top, 0.3);
        for (var yy = 0; yy < sp.h; yy++) for (var xx = 0; xx < sp.w; xx++) {
          var v = sp.a[yy * sp.w + xx];
          if (v && y0 + yy < hz) put(d, x0 + xx, y0 + yy, v === 2 ? hi : lo, S.cloudAmt * (night > 0.5 ? 0.75 : 0.93));
        }
      });

      /* sea: every pixel looks up the wave function. Rows are laid out so the water around
         the buoy lines up with the camera the buoy is drawn with, and recede to the horizon */
      var d0 = cy - hz, C = d0 * d0 / (px * SE), fade = [1, 1, 1, 1], amp = S.amp, t = S.t, lift;
      var spread = 3 + W * 0.02;
      function zAt(dy) { // distance from the buoy for a row; in front of it, exactly what the buoy's camera sees
        if (dy <= d0) return C * (1 / d0 - 1 / Math.max(1, dy));
        var v = (dy - d0) / px;
        return v * DIST / (SE * DIST + v * CE);
      }
      for (y = hz; y < H; y++) {
        var dy = y - hz + 0.5, z0 = zAt(dy), near = dy > d0 ? DIST / (DIST - z0 * CE) : dy / d0, dz = zAt(dy + 0.5) - zAt(dy - 0.5), sxu = 1 / (px * near);
        lift = px * CE * near;
        for (i = 0; i < 4; i++) fade[i] = clamp(0, 1.25 - WAVES[i][5] * dz * 0.45, 1);
        var haze = Math.pow(clamp(0, 1 - dy / (d0 * 0.55), 1), 2) * 0.55;
        for (x = 0; x < W; x++) {
          if (hit[y * W + x]) continue;
          var b = BAYER[(y & 3) * 4 + (x & 3)], wx = (x - cx) * sxu, db = dy, wz = 0, h = 0;
          for (i = 0; i < 2; i++) { wz = zAt(db); h = wave(wx, wz, t, amp, fade); db = dy + h * lift; }
          // small ripples ride on the swell
          var rip = fsin(wx * 5.3 + wz * 2.1 + t * 2.2 + 3 * h) * fsin(wz * 7.7 - wx * 1.3 - t * 1.7) * fade[3];
          k = 0.36 + h * 0.8 - SEA.sz * 0.75 - SEA.sx * 0.35 * (s.v > 0 ? s.x : -0.3) + rip * 0.17;
          k = clamp(0, Math.round(k * 6 + b * 0.55) / 6, 1);
          var r = P.deep[0] + (P.lit[0] - P.deep[0]) * k, g = P.deep[1] + (P.lit[1] - P.deep[1]) * k, bl = P.deep[2] + (P.lit[2] - P.deep[2]) * k;
          if (haze) { r += (P.low[0] - r) * haze; g += (P.low[1] - g) * haze; bl += (P.low[2] - bl) * haze; }
          // glitter path under the sun or moon
          if (body) {
            var off = Math.abs(x - body.x) / (spread + dy * 0.16);
            if (off < 1.6 && rip * 0.9 + SEA.sx * 0.6 + b * 0.55 > off * 0.6 - 0.12) { k = 0.62 * body.k * (1 - off / 1.8); r += (body.c[0] - r) * k; g += (body.c[1] - g) * k; bl += (body.c[2] - bl) * k; }
          }
          // foam: a ring where the hull meets the water, and crests in rough seas
          var rr = wx * wx + wz * wz, foam = 0;
          if (rr < 1.7) {
            var ring = Math.sqrt(rr) - 1;
            foam = ring < 0.05 ? 0.75 : clamp(0, 0.62 - ring * 3.2 + rip * 0.7 + b * 0.4, 0.6);
            if (foam < 0.12) foam = 0;
          }
          if (amp > 0.5 && h > 0.13 * amp && h / amp + rip * 0.13 + b * 0.05 > 0.235) foam = Math.max(foam, 0.55 * smooth(0.5, 1.3, amp));
          if (foam) { r += (light[0] - r) * foam; g += (light[1] - g) * foam; bl += (light[2] - bl) * foam; }
          o = (y * W + x) * 4; d[o] = r; d[o + 1] = g; d[o + 2] = bl; d[o + 3] = 255;
        }
      }
      drawLamp(S, d, night);
      ctx.putImageData(img, 0, 0);
    }

    function ray(X, Y, m, oy) { // camera ray through a pixel, in the buoy's frame
      var ox = 0, oyy = DIST * SE - oy, oz = DIST * CE;
      var a = (X - cx) / px, b = (cy - Y) / px, dx = a, dy = -SE * DIST + b * CE, dz = -CE * DIST - b * SE, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      dx /= l; dy /= l; dz /= l;
      return [m[0] * ox + m[3] * oyy + m[6] * oz, m[1] * ox + m[4] * oyy + m[7] * oz, m[2] * ox + m[5] * oyy + m[8] * oz,
        m[0] * dx + m[3] * dy + m[6] * dz, m[1] * dx + m[4] * dy + m[7] * dz, m[2] * dx + m[5] * dy + m[8] * dz];
    }

    function drawBuoy(S, d, s, light, night, cov) {
      var m = S.m, oy = S.heave + FLOAT_Y, x, y, i, k;
      var up = s.v > 0 ? s : { x: 0.35, y: 0.85, z: 0.2 };                     // moonlight comes from above
      var key = s.v > 0 ? smooth(0, 0.3, s.v) * (1 - 0.6 * cov) : 0;
      var lx = m[0] * up.x + m[3] * up.y + m[6] * up.z, ly = m[1] * up.x + m[4] * up.y + m[7] * up.z, lz = m[2] * up.x + m[5] * up.y + m[8] * up.z;
      var x0 = Math.max(0, Math.floor(cx - px * 1.45)), x1 = Math.min(W - 1, Math.ceil(cx + px * 1.45));
      var y0 = Math.max(0, Math.floor(cy - px * 1.95)), y1 = Math.min(H - 1, Math.ceil(cy + px * 1.3)), eps = 0.35 / px;
      var pn = panelNormal(m), tip = Math.max(0.2, pn[1] * SE + pn[2] * CE);   // how squashed the panel looks from here
      hit.fill(0);
      for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
        var q = ray(x + 0.5, y + 0.5, m, oy), ax = q[0], ay = q[1] - 0.3, az = q[2], bb = ax * q[3] + ay * q[4] + az * q[5], disc2 = bb * bb - (ax * ax + ay * ay + az * az - 1.96);
        if (disc2 < 0) continue;
        var far = -bb + Math.sqrt(disc2), u = Math.max(0, -bb - Math.sqrt(disc2)), hitIt = false, e, X, Y, Z;
        for (i = 0; i < 48 && u < far; i++) {
          X = q[0] + q[3] * u; Y = q[1] + q[4] * u; Z = q[2] + q[5] * u;
          e = field(X, Y, Z);
          if (e < eps) { hitIt = true; break; }
          u += e;
        }
        if (!hitIt) continue;
        var mat = MAT;
        // below the surface: leave the water pixel
        var wy = m[3] * X + m[4] * Y + m[5] * Z + oy, wx = m[0] * X + m[1] * Y + m[2] * Z, wz = m[6] * X + m[7] * Y + m[8] * Z, wh = wave(wx, wz, S.t, S.amp);
        if (wy < wh) continue;
        var n = 0.01, f0 = field(X, Y, Z), nx = field(X + n, Y, Z) - f0, ny = field(X, Y + n, Z) - f0, nz = field(X, Y, Z + n) - f0, nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        // the panel shades what is under it
        var lit = Math.max(0, nx * lx + ny * ly + nz * lz) * (0.3 + 0.7 * key);
        if (mat !== PANEL && mat !== LAMP) {
          var den = ly * CT + lz * ST, tt = -((Y - PANEL_Y) * CT + Z * ST) / den;
          if (den > 0.02 && tt > 0 && Math.abs(X + lx * tt) < PW && Math.abs((Z + lz * tt) * CT - (Y + ly * tt - PANEL_Y) * ST) < PD) lit *= 0.35;
        }
        var shade = 0.2 + 0.34 * Math.max(0, ny) + 0.13 * Math.max(0, nz) + 0.42 * lit, ramp = RAMP[mat];
        if (mat === HULL) shade = Math.max(shade, 0.36) + 0.06;
        if (mat === ALU) shade += nz > 0.5 ? 0.3 : 0.05;
        if (mat === LAMP) shade += 0.3;
        if (mat === PANEL) {
          var v = Y - PANEL_Y, py = v * CT + Z * ST, pz = -v * ST + Z * CT, ex = PW - Math.abs(X), ez = PD - Math.abs(pz);
          if (py < 0.02 || ex < 0.055 || ez < 0.06) { ramp = RAMP[ALU]; shade = py < 0.02 && nz > 0.4 ? 0.5 : 0.92 - 0.15 * (1 - key); }
          else {
            // cells, a wider gap across the middle, and light sliding over the glass as the sun and the buoy move
            var gw = 0.52 / px, cu = (X / (PW - 0.055) + 1) * 6, cv = (pz / (PD - 0.06) + 1) * 4, pitchX = (PW - 0.055) / 6, pitchZ = (PD - 0.06) / 4;
            var gu = Math.abs(cu - Math.round(cu)) * pitchX, gv = Math.abs(cv - Math.round(cv)) * pitchZ * tip;
            var grid = gu < gw || gv < gw * 1.02;
            var glide = (s.u - 0.5) * 1.7 + S.roll * 2.2, streak = Math.exp(-Math.pow((X - glide - pz * 0.12) / 0.17, 2)), spot = Math.exp(-Math.pow((X - glide - 0.05) / 0.1, 2) - Math.pow((pz - 0.38 - S.pitch * 1.5) / 0.15, 2));
            shade = 0.2 + 0.16 * (PD - pz) / (2 * PD) + key * (0.42 * streak * (0.55 + 0.45 * (PD - pz) / PD) + 0.9 * spot);
            if (grid) { ramp = RAMP[ALU]; shade = 0.18 + shade * 0.6; }
            else if (shade > 0.95) { ramp = RAMP[LAMP]; shade = 0.85; }
          }
        }
        k = clamp(0, Math.round(shade * 4 + BAYER[(y & 3) * 4 + (x & 3)] * (mat === HULL || mat === DECK ? 0.5 : 0.4)), 4);
        var col = ramp[k], o = (y * W + x) * 4, wet = wy < wh + 0.06 ? 0.72 : 1;
        d[o] = col[0] * light[0] / 255 * wet; d[o + 1] = col[1] * light[1] / 255 * wet; d[o + 2] = col[2] * light[2] / 255 * wet; d[o + 3] = 255;
        hit[y * W + x] = mat;
      }
      // one-pixel dark outline where the buoy meets sky or sea, except along the water line
      for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
        var at = y * W + x, me = hit[at];
        if (!me) continue;
        var edge = (x > 0 && !hit[at - 1]) || (x < W - 1 && !hit[at + 1]) || (y > 0 && !hit[at - W]);
        if (edge && me !== LAMP) { d[at * 4] *= 0.5; d[at * 4 + 1] *= 0.5; d[at * 4 + 2] *= 0.55; }
      }
    }

    /* Lamp: steady at night, fades in and out with the light */
    function drawLamp(S, d, night) {
      var m = S.m, oy = S.heave + FLOAT_Y, on = smooth(0.35, 0.9, night);
      if (on > 0) {
        over = true;
        var bx = -0.9, by = PANEL_Y + 0.17 * CT + 0.7 * ST, bz = 0.17 * ST - 0.7 * CT;
        var gx = m[0] * bx + m[1] * by + m[2] * bz, gy = m[3] * bx + m[4] * by + m[5] * bz + oy, gz = m[6] * bx + m[7] * by + m[8] * bz;
        var depth = DIST - gy * SE - gz * CE, lampX = Math.round(cx + gx * px * DIST / depth), lampY = Math.round(cy - (gy * CE - gz * SE) * px * DIST / depth);
        disc(d, lampX, lampY, 9, [255, 214, 120], 0.12 * on, H); disc(d, lampX, lampY, 5.5, [255, 214, 120], 0.22 * on, H); disc(d, lampX, lampY, 3, [255, 226, 150], 0.45 * on, H); disc(d, lampX, lampY, 1.5, [255, 252, 224], on, H);
        over = false;
      }
    }

    /* Where on the buoy a point of the picture lands: { x: right -1..1, z: front -1..1 } or null */
    function pick(fx, fy, S) {
      var x = Math.floor(fx * W), y = Math.floor(fy * H), near = false;
      for (var j = -3; j <= 3; j++) for (var i = -3; i <= 3; i++) if (x + i >= 0 && x + i < W && y + j >= 0 && y + j < H && hit[(y + j) * W + x + i]) near = true;
      if (!near) return null;
      var q = ray(x + 0.5, y + 0.5, S.m, S.heave + FLOAT_Y), u = (0.45 - q[1]) / q[4];
      return { x: clamp(-1, q[0] + q[3] * u, 1), z: clamp(-1, q[2] + q[5] * u, 1) };
    }
    return { size: size, draw: draw, pick: pick };
  }

  /* Attitude dial: the horizon stays level and the buoy symbol tilts the same way as in the picture */
  function drawDial(ctx, S) {
    var N = 56, c = 27.5, im = ctx.createImageData(N, N), d = im.data, x, y;
    var cr = Math.cos(S.roll), sr = Math.sin(S.roll), off = clamp(-19, S.pitch / RAD * 0.7, 19);
    function set(X, Y, r, g, b) { X = Math.round(X); Y = Math.round(Y); var o = (Y * N + X) * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255; }
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      var dx = x - c, dy = y - c, r = Math.sqrt(dx * dx + dy * dy);
      if (r > 27.5) continue;
      if (r > 25.5) set(x, y, 64, 64, 64);
      else if (y === 27 || y === 28) set(x, y, 255, 255, 255);
      else if (y < 28) set(x, y, 58, 138, 208); else set(x, y, 16, 58, 104);
    }
    for (var p = -30; p <= 30; p += 10) if (p) for (x = -3; x <= 3; x++) set(c + x, c - p * 0.7, 190, 220, 240);
    for (var a = -60; a <= 60; a += 15) { var s = Math.sin(a * RAD), k = Math.cos(a * RAD); set(c + s * 24, c - k * 24, 255, 255, 255); if (a % 30 === 0) set(c + s * 23, c - k * 23, 255, 255, 255); }
    function part(x0, x1, y0, y1, col) { // rectangle in the buoy's frame, y up
      for (var v = y0; v <= y1; v += 0.5) for (var u = x0; u <= x1; u += 0.5) {
        var X = c + u * cr + v * sr, Y = c - off + u * sr - v * cr;
        if (Math.hypot(X - c, Y - c) < 24.5) set(X, Y, col[0], col[1], col[2]);
      }
    }
    part(-15, 15, -4, 1, [255, 90, 30]); part(-9, -8, 1, 5, [224, 228, 232]); part(8, 9, 1, 5, [224, 228, 232]); part(-14, 14, 5, 7, [255, 255, 255]);
    var tipX = c + sr * 21, tipY = c - cr * 21;
    set(tipX, tipY, 255, 212, 0); set(tipX + 1, tipY, 255, 212, 0); set(tipX, tipY + 1, 255, 212, 0); set(tipX - 1, tipY, 255, 212, 0);
    ctx.putImageData(im, 0, 0);
  }

  function drawStrip(cv, S, idx, max, color) {
    var ctx = cv.getContext('2d'), W = cv.width, H = cv.height, n = HIST_H / HIST_DT, hs = S.hist, x, y, last = null;
    ctx.fillStyle = '#04201c'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0c3a34';
    for (y = 1; y < 4; y++) ctx.fillRect(0, Math.round(H * y / 4), W, 1);
    for (x = 0; x < W; x++) {
      var age = (W - 1 - x) / (W - 1) * HIST_H, h = mod(S.hour - age, 24);
      if (h < 6 || h >= 18) { ctx.fillStyle = 'rgba(60,70,150,.42)'; ctx.fillRect(x, 0, 1, H); }
      var j = hs.length - 1 - Math.max(0, age - S.since) / HIST_DT, i = Math.floor(j);
      if (i < 0) continue;
      var a = hs[i][idx], b = age < S.since ? (idx === 1 ? S.solar : S.soc) : hs[Math.min(i + 1, hs.length - 1)][idx], f = age < S.since ? 1 - age / S.since : j - i;
      y = Math.round((H - 3) * (1 - clamp(0, (a + (b - a) * f) / max, 1))) + 1;
      var p = last === null ? y : last;
      ctx.fillStyle = color; ctx.globalAlpha = 0.25; ctx.fillRect(x, y, 1, H - y);
      ctx.globalAlpha = 1; ctx.fillRect(x, Math.min(p, y), 1, Math.max(1, Math.abs(p - y)));
      last = y;
    }
  }

  /* ================= window ================= */
  var P = 'ak-buoy-';
  var CSS = [
    '.B-root{display:flex;flex-direction:column;gap:6px;min-height:100%;padding:6px;font:13px/1.35 Tahoma,Verdana,sans-serif;color:#000}',
    '.B-note{margin:0;padding:4px 8px;background:#ffffe1;border:1px solid #808080;font-size:12px}',
    '.B-main{display:flex;flex-direction:column;gap:6px;min-width:0}',
    '.B-left{display:contents}',
    '.B-right,.B-wide .B-left{display:flex;flex-direction:column;gap:6px;min-width:0}',
    '.B-scene{position:relative;height:250px;overflow:hidden;background:#0f5a9c;padding:0}',
    '.B-scene canvas{position:absolute;left:0;top:0;image-rendering:pixelated;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '.B-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
    '.B-row .btn{min-height:32px;padding:2px 10px;touch-action:manipulation}',
    '.B-play{min-width:76px}',
    '.B-scrub{flex:1 1 180px;display:flex;align-items:center;gap:8px;min-width:0}',
    '.B-scrub input{flex:1;min-width:60px;height:32px;margin:0;touch-action:pan-y}',
    '.B-root .B-sea{display:flex;border:0;padding:0;margin:0;gap:0;align-items:center}',
    '.B-sea legend{float:left;padding:0 6px 0 0}',
    '.B-sea label,.B-check{position:relative;display:inline-flex;align-items:center;gap:4px;min-height:32px;padding:0 8px 0 2px;cursor:pointer}',
    '.B-sea input,.B-check input{width:16px;height:16px;margin:0 2px}',
    '.B-root fieldset{min-width:0;padding:4px 8px 8px}',
    '.B-tab{width:100%;border-collapse:collapse}',
    '.B-tab th{font-weight:400;text-align:left;padding:1px 4px 1px 0;white-space:nowrap}',
    '.B-tab td{text-align:right;font:20px/1.1 VT323,"Lucida Console",monospace;white-space:nowrap;padding:0}',
    '.B-tab thead th{text-align:right;font-size:12px;padding:0}',
    '.B-bar{height:16px;margin-top:4px;padding:2px}',
    '.B-bar i{display:block;height:100%;width:100%;background:repeating-linear-gradient(90deg,var(--title,#000080) 0 8px,transparent 8px 10px);transform-origin:0 0}',
    '.B-gyro{display:flex;gap:10px;align-items:center}',
    '.B-gyro canvas{flex:none;width:112px;height:112px;image-rendering:pixelated}',
    '.B-gyro .B-tab{flex:1}',
    '.B-hint{margin:4px 0 0;font-size:12px}',
    '.B-charts{display:grid;gap:4px 8px;order:1}',
    '.B-charts p{display:flex;justify-content:space-between;gap:8px;margin:0 0 1px;font-size:12px}',
    '.B-charts canvas{display:block;width:100%;height:56px;image-rendering:pixelated;border:1px solid;border-color:#808080 #fff #fff #808080}',
    '.B-root :focus-visible{outline:2px solid #000080;outline-offset:1px}',
    '.B-root .btn:focus-visible{outline:1px dotted #000;outline-offset:-6px}',
    '.B-wide .B-main{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 262px}',
    '.B-wide .B-scene{flex:1 1 260px;height:auto;min-height:220px}',
    '.B-wide .B-charts{grid-template-columns:1fr 1fr}'
  ].join('\n').replace(/\bB-/g, P);

  function h(tag, attrs) { // h('div.~name.btn', attrs, ...children); "~" adds the prefix
    var a = tag.split('.'), n = document.createElement(a[0]), i, k;
    n.className = a.slice(1).map(function (c) { return c[0] === '~' ? P + c.slice(1) : c; }).join(' ');
    for (k in attrs || {}) n.setAttribute(k, attrs[k]);
    for (i = 2; i < arguments.length; i++) if (arguments[i]) n.append(arguments[i]);
    return n;
  }
  function clock(hr) { var m = Math.floor(mod(hr, 24) * 60 + 1e-6); return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
  function signed(v, dp) { var s = Math.abs(v).toFixed(dp); return (Number(s) === 0 ? ' ' : v < 0 ? '−' : '+') + s; }
  function phase(hr) { return hr < 5 || hr >= 19 ? 'night' : hr < 7 ? 'dawn' : hr < 17 ? 'day' : 'dusk'; }

  var uid = 0;
  function mount(el, sys) {
    sys = sys || {};
    if (!document.getElementById('ak-buoy-css')) {
      var st = document.createElement('style'); st.id = 'ak-buoy-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    function isReduced() {
      try { if (sys.reduced) return !!sys.reduced(); } catch (e) { /* fall through */ }
      return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
    var id = P + (++uid), playing = !isReduced(), shown = true, dead = false, raf = 0, last = 0, bank = 0, cost = 0, hold = 0, dragging = false, textAt = 0;
    var S = createSim(playing ? 8 : 13), side = 1;

    /* ---------- build ---------- */
    var cv = h('canvas', { role: 'img', 'aria-label': 'Pixel-art animation of a round orange buoy with a tilted solar panel, floating on the sea' });
    var sceneBox = h('div.~scene.sunken', null, cv);
    var play = h('button.btn.~play', { type: 'button' }), pushB = h('button.btn', { type: 'button' }, 'Push buoy');
    var range = h('input', { type: 'range', min: '0', max: '23.9', step: '0.1', id: id + 't' });
    var scrub = h('div.~scrub', null, h('label', { 'for': id + 't' }, 'Time of day'), range);
    var seas = h('fieldset.~sea', null, h('legend', null, 'Sea'));
    ['calm', 'choppy', 'storm'].forEach(function (k) {
      var r = h('input', { type: 'radio', name: id + 's', value: k });
      r.checked = k === S.sea;
      seas.append(h('label', null, r, k[0].toUpperCase() + k.slice(1)));
    });
    var cloudBox = h('input', { type: 'checkbox' }); cloudBox.checked = true;

    function row(body, name) { var td = h('td'); body.append(h('tr', null, h('th', { scope: 'row' }, name), td)); return td; }
    var tb = h('tbody'), oTime = row(tb, 'Time'), oSolar = row(tb, 'Solar power'), oLoad = row(tb, 'Load'), oAmps = row(tb, 'Battery current'), oDir = row(tb, 'Battery is'), oSoc = row(tb, 'Battery level');
    var fill = h('i'), bar = h('div.~bar.sunken', { 'aria-hidden': 'true' }, fill);
    var dial = h('canvas', { width: '56', height: '56', 'aria-hidden': 'true' }), gb = h('tbody'), g = {};
    function axis(name) { var a = h('td'), r = h('td'); gb.append(h('tr', null, h('th', { scope: 'row' }, name), a)); gb.append(h('tr', null, h('th', { scope: 'row' }, name + ' rate'), r)); return [a, r]; }
    g.roll = axis('Roll'); g.pitch = axis('Pitch');
    var c1 = h('canvas', { role: 'img', 'aria-label': 'Chart of solar power over the last three simulated days' }), c2 = h('canvas', { role: 'img', 'aria-label': 'Chart of battery level over the last three simulated days' });

    var root = h('div.~root', null,
      h('p.~note', null, 'Illustrative animation with simulated values, based on my DTU coursework buoy. Not recorded data.'),
      h('div.~main', null,
        h('div.~left', null,
          sceneBox,
          h('div.~row', null, play, scrub),
          h('div.~row', null, seas, h('label.~check', null, cloudBox, 'Clouds'), pushB),
          h('div.~charts', null,
            h('div', null, h('p', null, h('span', null, 'Solar power, last 3 days'), h('span', null, '0 to 20 W')), c1),
            h('div', null, h('p', null, h('span', null, 'Battery, last 3 days'), h('span', null, '0 to 100%')), c2))),
        h('div.~right', null,
          h('fieldset', null, h('legend', null, 'Power'), h('table.~tab', null, tb), bar),
          h('fieldset', null, h('legend', null, 'Gyroscope'), h('div.~gyro', null, dial, h('table.~tab', null, gb)),
            h('p.~hint', null, 'Roll + is right side down, pitch + is front up. Click the buoy to push it.')),
          h('p.~hint', null, 'A day passes in 10 seconds. The waves and the gyroscope run in real time.'))));
    el.append(root);
    var scene = createScene(cv), dctx = dial.getContext('2d');

    /* ---------- drawing ---------- */
    function layout() {
      var w = el.clientWidth;
      if (!w) return;
      root.classList.toggle(P + 'wide', w >= 640);
      if (w >= 640) root.style.minHeight = '100%';
      var sw = sceneBox.clientWidth, sh = sceneBox.clientHeight;
      if (!sw || !sh) return;
      var z = Math.max(2, Math.round(Math.min(sw / 230, sh / 140)));      // whole-number pixel size
      scene.size(Math.ceil(sw / z), Math.ceil(sh / z));
      cv.style.width = cv.width * z + 'px'; cv.style.height = cv.height * z + 'px';
      [c1, c2].forEach(function (c) {
        var cw = Math.max(40, Math.round(c.clientWidth / 2)), ch = Math.round(c.clientHeight / 2);
        if (c.width !== cw) c.width = cw;
        if (c.height !== ch) c.height = ch;
      });
      paint(true);
    }
    function set(n, s) { if (n.textContent !== s) n.textContent = s; }
    function paint(force) {
      scene.draw(S); drawDial(dctx, S);
      drawStrip(c1, S, 1, PEAK_W, '#ffd400'); drawStrip(c2, S, 2, 1, '#7dff8a');
      fill.style.clipPath = 'inset(0 ' + (100 - S.soc * 100).toFixed(1) + '% 0 0)';
      if (!dragging && Math.abs(range.value - S.hour) > 0.05) range.value = S.hour;
      var now = performance.now();
      if (!force && now - textAt < 95) return;      // numbers at about 10 Hz so they can be read
      textAt = now;
      set(oTime, clock(S.hour) + ' ' + phase(S.hour));
      set(oSolar, S.solar.toFixed(1) + ' W'); set(oLoad, S.load.toFixed(1) + ' W');
      set(oAmps, signed(S.amps, 2) + ' A'); set(oDir, S.net >= 0 ? 'charging' : 'discharging');
      set(oSoc, (S.soc * 100).toFixed(0) + '%');
      ['roll', 'pitch'].forEach(function (k) {
        set(g[k][0], signed(S[k] / RAD, 1) + '°'); set(g[k][1], signed(S[k + 'Rate'] / RAD, 1) + '°/s');
      });
    }

    function frame(now) {
      raf = 0;
      if (dead || !playing || !shown) return;
      raf = requestAnimationFrame(frame);
      var dt = now - last;
      if (dt < (cost > 20 ? 1.6 : 1) * FRAME - 4) return;   // slow device: fewer frames, same speed
      last = now;
      bank += Math.min(dt, 100) / 1000;
      var use = Math.floor(bank / STEP + 1e-6) * STEP;
      bank -= use;
      S.step(use, !dragging && now > hold);
      var began = performance.now();
      paint();
      cost += (performance.now() - began - cost) * 0.1;
    }
    function wake() {
      if (dead || raf || !playing || !shown) return;
      last = performance.now(); raf = requestAnimationFrame(frame);
    }
    function setPlaying(v) {
      playing = v;
      play.textContent = v ? 'Pause' : 'Play';
      if (v) wake(); else { cancelAnimationFrame(raf); raf = 0; paint(true); }
    }

    /* ---------- input ---------- */
    function shove(x, z) {
      S.push(x, z);
      try { if (sys.play) sys.play('click'); } catch (e) { /* sound is optional */ }
      if (!playing) { S.step(0.15, false); paint(true); }   // paused: show the tilt as a still
    }
    play.addEventListener('click', function () { setPlaying(!playing); });
    pushB.addEventListener('click', function () { shove(0.8 * side, 0.5); side = -side; });
    cv.addEventListener('click', function (e) {
      var r = cv.getBoundingClientRect(), p = scene.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, S);
      if (p) shove(p.x, p.z);
    });
    cv.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = cv.getBoundingClientRect();
      cv.style.cursor = scene.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, S) ? 'pointer' : '';
    });
    range.addEventListener('input', function () {
      S.setHour(+range.value);
      range.setAttribute('aria-valuetext', clock(S.hour));
      hold = performance.now() + 1500;             // stay on the chosen hour for a moment
      if (!playing) paint(true);
    });
    range.addEventListener('pointerdown', function () { dragging = true; });
    function drop() { if (dragging) { dragging = false; hold = performance.now() + 1500; } }
    ['pointerup', 'pointercancel', 'change', 'blur'].forEach(function (t) { range.addEventListener(t, drop); });
    seas.addEventListener('change', function (e) {
      S.sea = e.target.value;
      if (!playing) { S.settle(); paint(true); }
    });
    cloudBox.addEventListener('change', function () {
      S.clouds = cloudBox.checked;
      if (!playing) { S.cloudAmt = S.clouds ? 1 : 0; S.setHour(S.hour); paint(true); }
    });

    var ro = window.ResizeObserver ? new ResizeObserver(layout) : null;
    if (ro) { ro.observe(el); ro.observe(sceneBox); }
    var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    function motion() { if (isReduced()) setPlaying(false); }
    if (mq && mq.addEventListener) mq.addEventListener('change', motion);

    range.setAttribute('aria-valuetext', clock(S.hour));
    layout();
    setPlaying(playing);

    return {
      destroy: function () {
        if (dead) return;
        dead = true;
        cancelAnimationFrame(raf);
        if (ro) ro.disconnect();
        if (mq && mq.removeEventListener) mq.removeEventListener('change', motion);
        root.remove();
      },
      resize: layout,
      visible: function (v) { shown = !!v; if (shown) { layout(); wake(); } else { cancelAnimationFrame(raf); raf = 0; } },
      focus: function () { play.focus({ preventScroll: true }); }
    };
  }

  AK.apps.buoy = {
    id: 'buoy', title: 'Solar_Buoy.exe', short: 'Solar buoy',
    icon: '<rect x="0" y="11" width="16" height="5" fill="#1a6cb0"/><rect x="2" y="9" width="12" height="4" fill="#ff5a1e"/><rect x="3" y="13" width="10" height="1" fill="#b82c0a"/>' +
      '<rect x="4" y="8" width="8" height="1" fill="#c2b32e"/><rect x="4" y="6" width="1" height="2" fill="#606060"/><rect x="11" y="6" width="1" height="2" fill="#606060"/>' +
      '<rect x="2" y="1" width="12" height="6" fill="#fff"/><rect x="3" y="2" width="10" height="4" fill="#1c2c68"/><rect x="6" y="2" width="1" height="4" fill="#8c929a"/><rect x="9" y="2" width="1" height="4" fill="#8c929a"/>' +
      '<rect x="3" y="4" width="10" height="1" fill="#8c929a"/><rect x="0" y="12" width="2" height="1" fill="#bfe6f8"/><rect x="14" y="13" width="2" height="1" fill="#bfe6f8"/>',
    width: 780, height: 580,
    mount: mount,
    _sim: { create: createSim, wave: wave, matrix: matrix, orbit: orbit, STEP: STEP }
  };
})();
