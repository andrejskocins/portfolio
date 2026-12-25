/* FSMD simulator: a finite state machine with datapath, described in XML and run one clock tick at a time.
   Browser version of the idea behind Andrejs' DTU coursework (the original is a Python program). */
(function () {
  'use strict';
  window.AK = window.AK || {}; AK.apps = AK.apps || {};

  /* ---------- Built-in machines ---------- */
  var MACHINES = {
    gcd: `<fsmd name="Greatest common divisor" start="LOAD" bits="16"
      answer="gcd({a}, {b}) = {x}">

  <input name="a" value="48" max="999"/>
  <input name="b" value="18" max="999"/>

  <register name="x"/>
  <register name="y"/>

  <state name="LOAD" at="0,0">
    <set register="x" to="a"/>
    <set register="y" to="b"/>
    <go to="TEST"/>
  </state>

  <state name="TEST" at="0,1">
    <go to="DONE" if="y == 0"/>
    <go to="SWAP" if="y > x"/>
    <go to="SUB"/>
  </state>

  <!-- Both lines happen on the same tick, so no temporary is needed -->
  <state name="SWAP" at="1,0.4">
    <set register="x" to="y"/>
    <set register="y" to="x"/>
    <go to="TEST"/>
  </state>

  <state name="SUB" at="1,1.6">
    <set register="x" to="x - y"/>
    <go to="TEST"/>
  </state>

  <state name="DONE" at="0,2" end="yes"/>
</fsmd>
`,
    counter: `<fsmd name="Counter" start="LOAD" bits="8"
      answer="Counted to {count}">

  <input name="limit" value="5" max="100"/>
  <input name="step" value="1" max="100"/>

  <register name="count"/>

  <state name="LOAD" at="0,0">
    <set register="count" to="0"/>
    <go to="TEST"/>
  </state>

  <state name="TEST" at="0,1">
    <go to="DONE" if="count >= limit"/>
    <go to="ADD"/>
  </state>

  <state name="ADD" at="1,1">
    <set register="count" to="count + step"/>
    <go to="TEST"/>
  </state>

  <state name="DONE" at="0,2" end="yes"/>
</fsmd>
`,
    multiply: `<fsmd name="Multiply by shift and add" start="LOAD" bits="16"
      answer="{a} x {b} = {sum}">

  <input name="a" value="13" max="255"/>
  <input name="b" value="11" max="255"/>

  <register name="m"/>
  <register name="q"/>
  <register name="sum"/>

  <state name="LOAD" at="0,0">
    <set register="m" to="a"/>
    <set register="q" to="b"/>
    <set register="sum" to="0"/>
    <go to="TEST"/>
  </state>

  <!-- Look at the lowest bit of q: a 1 means m belongs in the sum -->
  <state name="TEST" at="0,1">
    <go to="DONE" if="q == 0"/>
    <go to="ADD" if="q % 2 == 1"/>
    <go to="SHIFT"/>
  </state>

  <state name="ADD" at="1,0.4">
    <set register="sum" to="sum + m"/>
    <go to="SHIFT"/>
  </state>

  <!-- Double m, halve q -->
  <state name="SHIFT" at="1,1.6">
    <set register="m" to="m * 2"/>
    <set register="q" to="q / 2"/>
    <go to="TEST"/>
  </state>

  <state name="DONE" at="0,2" end="yes"/>
</fsmd>
`
  };
  var NAMES = { gcd: 'Greatest common divisor', counter: 'Counter', multiply: 'Multiply (shift and add)' };
  var MAX_CYCLES = 5000, TRACE_ROWS = 200;

  /* ---------- Expressions: tokeniser, precedence parser, evaluator (no eval) ---------- */
  function Friendly(msg) { this.message = msg; this.friendly = true; }
  function fail(msg) { throw new Friendly(msg); }
  var NAME = /^[A-Za-z_][A-Za-z0-9_]*$/, WORDS = Object.assign(Object.create(null), { and: '&&', or: '||', not: '!' });
  // Lowest first. Bit operators bind tighter than comparisons (as in Python), so q & 1 == 1 does what it looks like.
  var LEVELS = [['||'], ['&&'], ['==', '!=', '<', '<=', '>', '>='], ['|'], ['^'], ['&'], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];

  function tokenise(src) {
    var re = /\s*(?:(0[xX][0-9a-fA-F]+|0[bB][01]+|\d+)|([A-Za-z_]\w*)|(&&|\|\||==|!=|<=|>=|<<|>>|[-+*\/%&|^~!<>()])|(\S))/g, out = [], m;
    if (src.length > 200) fail('is longer than 200 characters');
    while ((m = re.exec(src))) {
      if (m[1]) { if (/\w/.test(src.charAt(re.lastIndex))) fail('has a name that starts with a digit'); out.push({ n: BigInt(m[1]) }); }
      else if (m[2]) out.push(WORDS[m[2]] ? { op: WORDS[m[2]] } : { v: m[2] });
      else if (m[3]) out.push({ op: m[3] });
      else fail(m[4] === '=' ? 'uses a single =. Use == to compare' : 'has a character I do not know: ' + m[4]);
    }
    return out;
  }
  function parseExpr(src, known) {
    var toks = tokenise(src), i = 0;
    if (!toks.length) fail('is empty');
    function isOp(o) { return toks[i] && toks[i].op === o; }
    function level(l) {
      if (l === LEVELS.length) return unary();
      var a = level(l + 1), first = true;
      while (toks[i] && LEVELS[l].indexOf(toks[i].op) >= 0) {
        if (l === 2 && !first) fail('compares three things at once. Join two comparisons with "and"');
        first = false;
        var op = toks[i++].op; a = { op: op, a: a, b: level(l + 1) };
      }
      return a;
    }
    function unary() {
      // "not x == 1" negates the whole comparison, as in Python
      var t = toks[i];
      if (!t) fail('stops too early');
      if (t.op === '-' || t.op === '~') { i++; return { op: 'u' + t.op, a: unary() }; }
      if (t.op === '!') { i++; return { op: 'u!', a: level(2) }; }
      if (isOp('(')) { i++; var e = level(0); if (!isOp(')')) fail('has a ( without a matching )'); i++; return e; }
      i++;
      if ('n' in t) return t;
      if ('v' in t) { if (!known.has(t.v)) fail('uses "' + t.v + '", which is not an input or register'); return t; }
      fail('has "' + t.op + '" in an unexpected place');
    }
    var tree = level(0);
    if (i < toks.length) fail('has something extra after a complete expression');
    return tree;
  }
  function evaluate(e, env, bits) {
    if ('n' in e) return e.n;
    if ('v' in e) return env.get(e.v);
    var a = evaluate(e.a, env, bits);
    if (e.op === '&&') return a && evaluate(e.b, env, bits) ? 1n : 0n;
    if (e.op === '||') return a || evaluate(e.b, env, bits) ? 1n : 0n;
    if (e.op === 'u-') return -a;
    if (e.op === 'u~') return BigInt.asUintN(bits, ~a);
    if (e.op === 'u!') return a ? 0n : 1n;
    var b = evaluate(e.b, env, bits), t = function (x) { return x ? 1n : 0n; };
    switch (e.op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': if (!b) fail('divides by zero'); return a / b;
      case '%': if (!b) fail('divides by zero'); return a % b;
      case '<<': case '>>':
        if (b < 0n || b > 64n) fail('shifts by ' + b + '. Shifts must be 0 to 64');
        return e.op === '<<' ? a << b : a >> b;
      case '&': return a & b;
      case '|': return a | b;
      case '^': return a ^ b;
      case '==': return t(a === b);
      case '!=': return t(a !== b);
      case '<': return t(a < b);
      case '<=': return t(a <= b);
      case '>': return t(a > b);
      default: return t(a >= b);
    }
  }

  /* ---------- XML to machine ---------- */
  // Visitors will type if="x < y", which strict XML forbids. Escape < and & inside quoted values for them.
  function tolerant(src) {
    var out = '', i = 0, quote = '', inTag = false, line = 1, qLine = 0;
    while (i < src.length) {
      var c = src[i];
      if (c === '\n') line++;
      if (!inTag && src.startsWith('<!--', i)) {
        var end = src.indexOf('-->', i);
        if (end < 0) fail('The comment that starts on line ' + line + ' is never closed. End it with -->');
        var com = src.slice(i, end + 3); line += com.split('\n').length - 1; out += com; i = end + 3; continue;
      }
      if (quote) {
        if (c === quote) quote = '';
        else if (c === '<') c = '&lt;';
        else if (c === '&' && !/^&(#\d+|#x[0-9a-fA-F]+|lt|gt|amp|quot|apos);/.test(src.slice(i, i + 12))) c = '&amp;';
      } else if (inTag) {
        if (c === '"' || c === "'") { quote = c; qLine = line; } else if (c === '>') inTag = false;
      } else if (c === '<') inTag = true;
      out += c; i++;
    }
    if (quote) fail('The quote that opens on line ' + qLine + ' is never closed.');
    return out;
  }
  function parseMachine(src) {
    if (!src.trim()) fail('There is no XML here yet. Press Restore original to get the example back.');
    if (src.length > 20000) fail('That is over 20,000 characters, which is more than this simulator accepts.');
    if (/<!(DOCTYPE|ENTITY)/i.test(src)) fail('DOCTYPE and ENTITY lines are not supported. Remove them and try again.');
    var doc = new DOMParser().parseFromString(tolerant(src).trim(), 'application/xml');
    var bad = doc.getElementsByTagName('parsererror')[0];
    if (bad) {
      var ln = /line(?: number)?\s*(\d+)/i.exec(bad.textContent);
      fail('The XML is broken' + (ln ? ' near line ' + (+ln[1] + src.slice(0, src.length - src.trimStart().length).split('\n').length - 1) : '') +
        '. Check that every tag is closed (<go ... /> or </state>) and every value is in quotes.');
    }
    return build(doc.documentElement);
  }
  function build(root) {
    if (root.tagName !== 'fsmd') fail('The outer tag should be <fsmd>, not <' + root.tagName + '>.');
    function attrs(n, where, required, optional) {
      var o = {}, all = required.concat(optional);
      Array.from(n.attributes).forEach(function (a) {
        if (all.indexOf(a.name) < 0) fail(where + ' has an unknown attribute "' + a.name + '". It can have: ' + all.join(', ') + '.');
        o[a.name] = a.value.trim();
      });
      required.forEach(function (r) { if (!o[r]) fail(where + ' needs ' + r + '="...".'); });
      return o;
    }
    function int(v, where, lo, hi, dflt) {
      if (v === undefined) return dflt;
      if (!/^\d{1,10}$/.test(v) || +v < lo || +v > hi) fail(where + ' must be a whole number from ' + lo + ' to ' + hi + '.');
      return +v;
    }
    function newName(n, what, set) {
      if (!NAME.test(n) || n.length > 16 || (what !== 'state' && Object.prototype.hasOwnProperty.call(WORDS, n)))
        fail('"' + n + '" cannot be a ' + what + ' name. Use up to 16 letters, digits or _, starting with a letter.');
      if (set.has(n)) fail('The name "' + n + '" is used twice.');
    }
    function expr(s, where) {
      try { return parseExpr(s, vars); } catch (e) { if (e.friendly) fail(where + ': "' + s + '" ' + e.message + '.'); throw e; }
    }
    var r = attrs(root, '<fsmd>', ['start'], ['name', 'bits', 'answer']);
    var bits = int(r.bits, 'bits', 1, 32, 16), top = Math.pow(2, bits) - 1;
    var m = { name: r.name || 'Untitled machine', start: r.start, bits: bits, max: top, answer: r.answer || '', inputs: [], registers: [], states: new Map() };
    var vars = new Set(), kids = Array.from(root.children);
    kids.forEach(function (n) {
      if (['input', 'register', 'state'].indexOf(n.tagName) < 0) fail('<' + n.tagName + '> is not something I know. Use <input>, <register> and <state>.');
      if (n.tagName === 'state') return;
      var isIn = n.tagName === 'input', a = attrs(n, 'An <' + n.tagName + '>', ['name'], isIn ? ['value', 'max'] : ['value']);
      newName(a.name, n.tagName, vars); vars.add(a.name);
      var hi = isIn ? int(a.max, 'max of ' + a.name, 0, top, top) : top;
      (isIn ? m.inputs : m.registers).push({ name: a.name, max: hi, value: int(a.value, 'value of ' + a.name, 0, hi, 0) });
    });
    if (!m.registers.length) fail('The machine needs at least one <register>.');
    if (m.registers.length > 8 || m.inputs.length > 6) fail('This simulator takes up to 6 inputs and 8 registers.');
    kids.filter(function (n) { return n.tagName === 'state'; }).forEach(function (n) {
      var a = attrs(n, 'A <state>', ['name'], ['at', 'end']), w = 'State ' + a.name;
      newName(a.name, 'state', m.states);
      if (a.end !== undefined && a.end !== 'yes' && a.end !== 'no') fail(w + ': end should be "yes" or "no".');
      var at = null;
      if (a.at !== undefined) {
        var p = /^(\d(?:\.\d+)?)\s*,\s*(\d{1,2}(?:\.\d+)?)$/.exec(a.at);
        if (!p) fail(w + ': at should be a column and row, like at="0,1".');
        at = [+p[1], +p[2]];
      }
      var s = { name: a.name, end: a.end === 'yes', at: at, ops: [], go: [] };
      Array.from(n.children).forEach(function (c) {
        if (s.end) fail(w + ' is an end state, so it should be empty.');
        if (c.tagName === 'set') {
          var o = attrs(c, w + ': <set>', ['register', 'to'], []);
          if (!m.registers.some(function (x) { return x.name === o.register; })) fail(w + ' sets "' + o.register + '", which is not a register.');
          if (s.ops.some(function (x) { return x.reg === o.register; })) fail(w + ' sets ' + o.register + ' twice. A register can take only one value per tick.');
          s.ops.push({ reg: o.register, text: o.to, expr: expr(o.to, w) });
        } else if (c.tagName === 'go') {
          var g = attrs(c, w + ': <go>', ['to'], ['if']);
          if (g.if === '') fail(w + ': if="" is empty. Remove it or add a condition.');
          if (s.go.length && !s.go[s.go.length - 1].cond) fail(w + ' has a <go> after one with no condition, so it could never be used.');
          if (s.go.length >= 8) fail(w + ' has more than 8 <go> lines.');
          s.go.push({ to: g.to, text: g.if || '', cond: g.if ? expr(g.if, w) : null });
        } else fail(w + ' contains <' + c.tagName + '>. Use <set> and <go> inside a state.');
      });
      if (!s.end && !s.go.length) fail(w + ' has no way out. Add <go to="..."/>, or mark it end="yes".');
      m.states.set(a.name, s);
    });
    if (!m.states.size) fail('The machine needs at least one <state>.');
    if (m.states.size > 16) fail('This simulator draws up to 16 states.');
    if (!m.states.has(m.start)) fail('start="' + m.start + '" does not match any state.');
    m.states.forEach(function (s) {
      s.go.forEach(function (g) { if (!m.states.has(g.to)) fail('State ' + s.name + ' goes to "' + g.to + '", but there is no state with that name.'); });
    });
    (m.answer.match(/\{[^}]*\}/g) || []).forEach(function (k) {
      if (!vars.has(k.slice(1, -1))) fail('The answer text uses ' + k + ', which is not an input or register.');
    });
    return m;
  }

  /* ---------- Simulation ---------- */
  function Sim(machine, inputs) {
    var self = this;
    this.m = machine; this.state = machine.start; this.cycle = 0; this.last = null; this.error = '';
    this.inputs = new Map(); this.regs = new Map();
    machine.inputs.forEach(function (i) { self.inputs.set(i.name, BigInt(inputs && inputs[i.name] !== undefined ? inputs[i.name] : i.value)); });
    machine.registers.forEach(function (r) { self.regs.set(r.name, BigInt(r.value)); });
    this.status = machine.states.get(this.state).end ? 'done' : 'ready';
  }
  Sim.prototype.live = function () { return this.status === 'ready' || this.status === 'running'; };
  // One clock tick. Everything is worked out from the old values first; registers and state change together at the end.
  Sim.prototype.step = function () {
    if (!this.live()) return null;
    var s = this.m.states.get(this.state), bits = this.m.bits, env = new Map(this.inputs), writes = [], pick = -1, at = '';
    this.regs.forEach(function (v, k) { env.set(k, v); });
    try {
      s.ops.forEach(function (o) {
        at = o.reg + ' = ' + o.text;
        var raw = evaluate(o.expr, env, bits), val = BigInt.asUintN(bits, raw);
        writes.push({ reg: o.reg, text: o.text, old: env.get(o.reg), raw: raw, val: val, wrapped: raw !== val });
      });
      for (var i = 0; i < s.go.length && pick < 0; i++) {
        at = s.go[i].text;
        if (!s.go[i].cond || evaluate(s.go[i].cond, env, bits)) pick = i;
      }
      if (pick < 0) { at = ''; fail('no condition is true, so there is no next state'); }
    } catch (e) {
      if (!e.friendly) throw e;
      this.status = 'error'; this.error = 'Stopped in ' + s.name + ': ' + (at ? '"' + at + '" ' : '') + e.message + '.';
      return null;
    }
    var regs = this.regs;
    writes.forEach(function (w) { regs.set(w.reg, w.val); });
    this.cycle++; this.state = s.go[pick].to;
    this.last = { cycle: this.cycle, from: s.name, to: this.state, pick: pick, writes: writes, regs: new Map(regs) };
    this.status = this.m.states.get(this.state).end ? 'done' : 'running';
    if (this.status !== 'done' && this.cycle >= MAX_CYCLES) {
      this.status = 'limit';
      this.error = 'Stopped after ' + MAX_CYCLES + ' ticks without reaching an end state. This machine may loop forever with these inputs.';
    }
    return this.last;
  };
  Sim.prototype.answer = function () {
    var self = this;
    return this.m.answer.replace(/\{([^}]*)\}/g, function (_, k) { return String(self.regs.has(k) ? self.regs.get(k) : self.inputs.get(k)); });
  };
  function explain(sim) {
    var l = sim.last, s = sim.m.states.get(l.from), parts = [];
    l.writes.forEach(function (w) {
      parts.push(w.reg + (w.old === w.val ? ' stays ' + w.val : ' becomes ' + w.val) +
        (w.wrapped ? ' (' + w.raw + ' does not fit in ' + sim.m.bits + ' bits, so it wraps)' : ''));
    });
    var g = s.go[l.pick], why = g.cond ? ' because ' + g.text : s.go.length === 1 ? '' :
      ' because ' + s.go.slice(0, -1).map(function (x) { return x.text; }).join(' and ') + (s.go.length === 2 ? ' is' : ' are') + ' false';
    return 'Tick ' + l.cycle + ', ' + l.from + ': ' + (parts.length ? parts.join(', ') + '. Next' : 'next') + ' is ' + l.to + why + '.';
  }

  /* ---------- Diagram ---------- */
  var NW = 122, COLW = 196, ROWH = 112;
  function clip(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function svg(tag, a, parent, text) {
    var n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in a) n.setAttribute(k, a[k]);
    if (text !== undefined) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function layout(m) {
    var pos = new Map(), list = Array.from(m.states.values()), placed = list.filter(function (s) { return s.at; });
    if (!placed.length) {
      // No positions given: one row per step away from the start state
      var rank = new Map([[m.start, 0]]), queue = [m.start], rows = [];
      while (queue.length) {
        var n = queue.shift();
        m.states.get(n).go.forEach(function (g) { if (!rank.has(g.to)) { rank.set(g.to, rank.get(n) + 1); queue.push(g.to); } });
      }
      var deep = Math.max.apply(null, Array.from(rank.values()));
      list.forEach(function (s) { var r = rank.has(s.name) ? rank.get(s.name) : deep + 1; (rows[r] = rows[r] || []).push(s.name); });
      rows.forEach(function (row, r) { row.forEach(function (name, c) { pos.set(name, [c, r]); }); });
    } else {
      placed.forEach(function (s) { pos.set(s.name, s.at); });
      list.forEach(function (s) {
        if (s.at) return;
        for (var i = 0; ; i++) {
          var c = i % 2, r = Math.floor(i / 2), free = true;
          pos.forEach(function (p) { if (Math.abs(p[0] - c) < .8 && Math.abs(p[1] - r) < .8) free = false; });
          if (free) { pos.set(s.name, [c, r]); return; }
        }
      });
    }
    var boxes = new Map();
    list.forEach(function (s) {
      var p = pos.get(s.name), h = 28 + s.ops.length * 14 + (s.ops.length ? 4 : 0);
      boxes.set(s.name, { x: p[0] * COLW, y: p[1] * ROWH, w: NW, h: h });
    });
    return boxes;
  }
  function edgeOf(b, c) { // where the line from the centre of box b towards c leaves the box
    var dx = c[0] - b.x, dy = c[1] - b.y;
    var k = Math.min(dx ? (b.w / 2 + 1) / Math.abs(dx) : Infinity, dy ? (b.h / 2 + 1) / Math.abs(dy) : Infinity);
    return [b.x + dx * k, b.y + dy * k];
  }
  function drawDiagram(holder, m) {
    holder.textContent = '';
    var root = svg('svg', { role: 'img', 'class': 'ak-fsmd-svg' }, holder), boxes = layout(m);
    var gEdges = svg('g', {}, root), gNodes = svg('g', {}, root), gLabels = svg('g', {}, root);
    var min = [Infinity, Infinity], max = [-Infinity, -Infinity], edges = new Map(), nodes = new Map();
    function grow(x, y) { min = [Math.min(min[0], x), Math.min(min[1], y)]; max = [Math.max(max[0], x), Math.max(max[1], y)]; }
    m.states.forEach(function (s) {
      s.go.forEach(function (g) {
        var key = s.name + '>' + g.to, lab = g.cond ? g.text : s.go.length > 1 ? 'else' : '';
        if (edges.has(key)) edges.get(key).labels.push(lab); else edges.set(key, { from: s.name, to: g.to, labels: [lab] });
      });
    });
    edges.forEach(function (e) {
      var A = boxes.get(e.from), B = boxes.get(e.to), d, tip, ang, mid;
      if (e.from === e.to) {
        var rx = A.x + A.w / 2;
        tip = [rx + 1, A.y + 7]; ang = Math.PI; mid = [rx + 38 + Math.min(16, e.labels.filter(Boolean).join(' or ').length) * 3.35, A.y - 4];
        d = 'M' + rx + ' ' + (A.y - 7) + 'C' + (rx + 40) + ' ' + (A.y - 26) + ' ' + (rx + 40) + ' ' + (A.y + 16) + ' ' + (tip[0] + 7) + ' ' + tip[1];
        grow(rx + 34, A.y);
      } else {
        var dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1, two = edges.has(e.to + '>' + e.from);
        var tries = two ? [34, 70, 110, 160] : [0, 40, -40, 90, -90, 150, -150, 210, -210], best = null;
        tries.some(function (bow, i) {
          var c = [(A.x + B.x) / 2 - dy / len * bow, (A.y + B.y) / 2 + dx / len * bow], p = edgeOf(A, c), q = edgeOf(B, c), clear = true, pts = [];
          for (var t = 0; t <= 1.001; t += .05) {
            var u = 1 - t, x = u * u * p[0] + 2 * u * t * c[0] + t * t * q[0], y = u * u * p[1] + 2 * u * t * c[1] + t * t * q[1];
            pts.push([x, y]);
            boxes.forEach(function (b, n) { if (n !== e.from && n !== e.to && Math.abs(x - b.x) < b.w / 2 + 6 && Math.abs(y - b.y) < b.h / 2 + 6) clear = false; });
          }
          if (clear || !best) best = { p: p, q: q, c: c, pts: pts };
          return clear;
        });
        best.pts.forEach(function (p) { grow(p[0], p[1]); });
        tip = best.q; ang = Math.atan2(tip[1] - best.c[1], tip[0] - best.c[0]); mid = best.pts[10];
        d = 'M' + best.p + 'Q' + best.c + ' ' + (tip[0] - Math.cos(ang) * 7) + ',' + (tip[1] - Math.sin(ang) * 7);
      }
      e.g = svg('g', { 'class': 'ak-fsmd-edge' }, gEdges);
      svg('path', { d: d, fill: 'none' }, e.g);
      var back = function (s) { return (tip[0] - Math.cos(ang + s) * 11) + ',' + (tip[1] - Math.sin(ang + s) * 11); };
      svg('path', { d: 'M' + tip + 'L' + back(.42) + 'L' + back(-.42) + 'Z', 'class': 'ak-fsmd-tip' }, e.g);
      var full = e.labels.filter(Boolean).join(' or ');
      if (full) {
        var txt = clip(full, 16), w = txt.length * 6.7 + 8;
        e.l = svg('g', { 'class': 'ak-fsmd-lab' }, gLabels);
        svg('rect', { x: mid[0] - w / 2, y: mid[1] - 8, width: w, height: 16 }, e.l);
        svg('text', { x: mid[0], y: mid[1] + 4, 'text-anchor': 'middle' }, e.l, txt);
        svg('title', {}, e.l, full);
        grow(mid[0] - w / 2, mid[1] - 8); grow(mid[0] + w / 2, mid[1] + 8);
      }
    });
    m.states.forEach(function (s) {
      var b = boxes.get(s.name), x = b.x - b.w / 2, y = b.y - b.h / 2, g = svg('g', { 'class': 'ak-fsmd-node' }, gNodes);
      grow(x, y); grow(x + b.w, y + b.h);
      svg('rect', { x: x, y: y, width: b.w, height: b.h }, g);
      if (s.end) svg('rect', { x: x + 3, y: y + 3, width: b.w - 6, height: b.h - 6, 'class': 'ak-fsmd-inner' }, g);
      svg('text', { x: b.x, y: y + 18, 'text-anchor': 'middle', 'class': 'ak-fsmd-name' }, g, clip(s.name, 14));
      s.ops.forEach(function (o, i) { svg('text', { x: b.x, y: y + 34 + i * 14, 'text-anchor': 'middle', 'class': 'ak-fsmd-op' }, g, clip(o.reg + ' = ' + o.text, 17)); });
      svg('title', {}, g, s.name + (s.end ? ' (end state)' : '') + s.ops.map(function (o) { return '\n' + o.reg + ' = ' + o.text; }).join(''));
      if (s.name === m.start) {
        svg('circle', { cx: b.x, cy: y - 17, r: 4 }, g);
        svg('path', { d: 'M' + b.x + ' ' + (y - 17) + 'V' + (y - 7) + 'M' + (b.x - 5) + ' ' + (y - 8) + 'h10l-5 7z', 'class': 'ak-fsmd-start' }, g);
        grow(b.x, y - 22);
      }
      nodes.set(s.name, g);
    });
    var W = max[0] - min[0] + 12, H = max[1] - min[1] + 12;
    root.setAttribute('viewBox', [min[0] - 6, min[1] - 6, W, H].join(' '));
    root.style.maxWidth = Math.round(W * 1.35) + 'px';
    root.style.setProperty('--h', Math.round(H) + 'px');
    return function update(sim) {
      nodes.forEach(function (g, n) { g.classList.toggle('ak-fsmd-now', n === sim.state); });
      edges.forEach(function (e) {
        var hot = !!sim.last && sim.last.from === e.from && sim.last.to === e.to;
        e.g.classList.toggle('ak-fsmd-hot', hot); if (e.l) e.l.classList.toggle('ak-fsmd-hot', hot);
        if (hot && gEdges.lastChild !== e.g) gEdges.appendChild(e.g);
      });
      root.setAttribute('aria-label', 'State diagram of ' + m.name + '. Current state: ' + sim.state + (sim.last ? ', reached from ' + sim.last.from : '') + '.');
    };
  }

  /* ---------- Styles ---------- */
  var CSS = `
.ak-fsmd-root{container-type:inline-size;min-height:100%;height:100%}
.ak-fsmd-wrap{display:flex;flex-direction:column;gap:8px;padding:8px 10px;min-height:100%}
.ak-fsmd-wrap p{margin:0}
.ak-fsmd-wrap [hidden]{display:none!important}
.ak-fsmd-lead{font-size:14px}
.ak-fsmd-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.ak-fsmd-row label{display:inline-flex;align-items:center;gap:6px;font-size:13px}
.ak-fsmd-wrap select,.ak-fsmd-wrap input{min-height:34px;padding:2px 6px;font:13px Tahoma,Verdana,sans-serif;color:#000;border-radius:0;max-width:100%}
.ak-fsmd-wrap input{width:78px;font-size:14px}
.ak-fsmd-wrap input[aria-invalid=true]{background:#ffe0e0}
.ak-fsmd-wrap :is(select,input,textarea,.ak-fsmd-scroll):focus-visible{outline:2px solid var(--title,#000080);outline-offset:1px}
.ak-fsmd-step.btn{background:var(--title,#000080);color:#fff;font-weight:700;min-width:96px}
.ak-fsmd-step.btn:focus-visible{outline-color:#fff}
.ak-fsmd-step[aria-disabled=true]{background:#c0c0c0;color:#505050;cursor:default}
.ak-fsmd-run{min-width:84px}
.ak-fsmd-tabs{display:flex;gap:2px}
.ak-fsmd-bar{align-items:flex-end;justify-content:space-between;border-bottom:2px solid #fff}
.ak-fsmd-bar label{padding-bottom:3px}
.ak-fsmd-ctl{gap:8px 20px}
.ak-fsmd-tab{min-height:34px;padding:4px 14px;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 transparent #fff;font:13px Tahoma,Verdana,sans-serif;cursor:pointer}
.ak-fsmd-tab[aria-selected=true]{font-weight:700;background:#dcdcdc}
.ak-fsmd-tab:focus-visible{outline:1px dotted #000;outline-offset:-6px}
.ak-fsmd-panel{display:flex;flex-direction:column;gap:8px;flex:1;min-height:0}
.ak-fsmd-msg{padding:6px 10px;min-height:46px;background:#ffffe1;font-size:14px;display:flex;align-items:center;overflow-wrap:anywhere}
.ak-fsmd-msg.ak-fsmd-done{font-weight:700;background:#d5f5d0}
.ak-fsmd-msg.ak-fsmd-bad,.ak-fsmd-err{background:#ffe0e0}
.ak-fsmd-err{padding:8px 10px;overflow-wrap:anywhere}
.ak-fsmd-main{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
.ak-fsmd-dia{display:flex;align-items:center;justify-content:center;padding:4px;min-width:0}
.ak-fsmd-svg{display:block;width:100%;height:auto}
.ak-fsmd-scroll{overflow:auto;max-height:230px}
.ak-fsmd-side{display:contents}
.ak-fsmd-regs{order:-1}
.ak-fsmd-tbl{border-collapse:collapse;width:100%;font-size:13px}
.ak-fsmd-tbl caption{text-align:left;padding:3px 8px;font-size:12px;color:#404040}
.ak-fsmd-tbl th,.ak-fsmd-tbl td{padding:2px 8px;text-align:right;border-bottom:1px solid #d8d8d8;white-space:nowrap}
.ak-fsmd-tbl thead th{background:#dcdcdc;font-weight:400;border-bottom:1px solid #808080}
.ak-fsmd-scroll thead th{position:sticky;top:0}
.ak-fsmd-tbl .ak-fsmd-l{text-align:left}
.ak-fsmd-regs .ak-fsmd-val{font:700 17px/1.5 "Lucida Console","Courier New",monospace}
.ak-fsmd-tbl .ak-fsmd-chg{background:#ffe95c;font-weight:700}
.ak-fsmd-regs .ak-fsmd-chg{animation:ak-fsmd-flash .5s steps(4)}
@keyframes ak-fsmd-flash{from{background:#d10000;color:#fff}}
.ak-fsmd-calm *{animation:none!important}
.ak-fsmd-node rect{fill:#e8e8e8;stroke:#404040;stroke-width:1.5}
.ak-fsmd-node .ak-fsmd-inner{fill:none;stroke-width:1}
.ak-fsmd-node text{fill:#000}
.ak-fsmd-name{font:700 13px Tahoma,Verdana,sans-serif}
.ak-fsmd-op,.ak-fsmd-lab text{font:11px "Lucida Console","Courier New",monospace}
.ak-fsmd-start{stroke:#000}
.ak-fsmd-now rect{fill:#ffd400;stroke:#000;stroke-width:3}
.ak-fsmd-now .ak-fsmd-inner{fill:none;stroke-width:1}
.ak-fsmd-edge path{stroke:#606060;stroke-width:1.5}
.ak-fsmd-edge .ak-fsmd-tip{fill:#606060;stroke:none}
.ak-fsmd-edge.ak-fsmd-hot path{stroke:#c00000;stroke-width:3.5}
.ak-fsmd-edge.ak-fsmd-hot .ak-fsmd-tip{fill:#c00000;stroke:#c00000;stroke-width:2}
.ak-fsmd-lab rect{fill:#fff}
.ak-fsmd-lab.ak-fsmd-hot text{fill:#b00000;font-weight:700}
.ak-fsmd-note{font-size:12px;color:#303030}
.ak-fsmd-xml{width:100%;flex:1;min-height:240px;resize:vertical;padding:8px;font:13px/1.45 "Lucida Console","Courier New",monospace;color:#000;white-space:pre;overflow:auto;tab-size:2;border-radius:0}
.ak-fsmd-help{font-size:13px}
.ak-fsmd-help summary{cursor:pointer;min-height:32px;padding:6px 0}
.ak-fsmd-help ul{margin:0;padding-left:20px}
.ak-fsmd-help code{font:12px "Lucida Console","Courier New",monospace}
@container (min-width:600px){
.ak-fsmd-main{flex:1;min-height:300px;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr)}
.ak-fsmd-dia{position:relative}
.ak-fsmd-svg{position:absolute;inset:4px;margin:auto;height:calc(100% - 8px);width:calc(100% - 8px)}
.ak-fsmd-side{display:flex;flex-direction:column;gap:8px;min-height:0;min-width:0}
.ak-fsmd-scroll{flex:1;max-height:none;min-height:90px;height:0}
.ak-fsmd-regs{flex:none}
}
@container (max-width:599px){
.ak-fsmd-step.btn{flex:1}
.ak-fsmd-wrap .btn{min-height:40px}
.ak-fsmd-bar{flex-direction:column-reverse;align-items:flex-start}
.ak-fsmd-ctl>*{width:100%}
.ak-fsmd-msg{min-height:58px}
}
@media (prefers-reduced-motion:reduce){.ak-fsmd-regs .ak-fsmd-chg{animation:none}}
`;
  function el(tag, props, kids) {
    var n = document.createElement(tag);
    for (var k in props || {}) {
      if (k === 'class') n.className = props[k]; else if (k === 'text') n.textContent = props[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), props[k]);
      else n.setAttribute(k, props[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.append(c); });
    return n;
  }

  /* ---------- Window ---------- */
  var uid = 0;
  function mount(host, sys, args) {
    sys = sys || {};
    if (!document.getElementById('ak-fsmd-css')) document.head.append(el('style', { id: 'ak-fsmd-css', text: CSS }));
    var id = 'ak-fsmd-' + (++uid), key = 'gcd', custom = null, drafts = {}, machine, sim, trace, redraw, timer = 0, inputError = '', inputEls = [];
    function call(n, a) { try { return sys[n] ? sys[n](a) : undefined; } catch (e) { return undefined; } }

    /* controls */
    var pickSel = el('select', { onchange: function () { choose(pickSel.value); } });
    Object.keys(NAMES).forEach(function (k) { pickSel.append(el('option', { value: k, text: NAMES[k] })); });
    var inputsBox = el('div', { 'class': 'ak-fsmd-row', role: 'group', 'aria-label': 'Inputs' });
    var stepBtn = el('button', { type: 'button', 'class': 'btn ak-fsmd-step', text: 'Step', onclick: function () { stop(); step(); } });
    var runBtn = el('button', { type: 'button', 'class': 'btn ak-fsmd-run', text: 'Run', onclick: toggleRun });
    var resetBtn = el('button', { type: 'button', 'class': 'btn', text: 'Reset', onclick: function () { reset(); } });
    var speed = el('select');
    [['900', 'Slow'], ['450', 'Normal'], ['120', 'Fast'], ['0', 'Instant']].forEach(function (o) { speed.append(el('option', { value: o[0], text: o[1] })); });
    speed.value = '450';
    speed.addEventListener('change', function () { if (timer) { clearTimeout(timer); timer = 0; run(); } });

    /* simulator panel */
    var msg = el('div', { 'class': 'sunken ak-fsmd-msg', role: 'status' });
    var dia = el('div', { 'class': 'sunken ak-fsmd-dia' });
    var regBody = el('tbody'), traceHead = el('thead'), traceBody = el('tbody'), traceCap = el('caption');
    var regs = el('div', { 'class': 'sunken ak-fsmd-regs' }, [el('table', { 'class': 'ak-fsmd-tbl' }, [
      el('thead', {}, [el('tr', {}, [el('th', { scope: 'col', 'class': 'ak-fsmd-l', text: 'Register' }), el('th', { scope: 'col', text: 'Before' }), el('th', { scope: 'col', text: 'Now' })])]), regBody])]);
    var scroll = el('div', { 'class': 'sunken ak-fsmd-scroll', tabindex: '0', role: 'region', 'aria-label': 'Trace of every tick' }, [el('table', { 'class': 'ak-fsmd-tbl' }, [traceCap, traceHead, traceBody])]);
    var simPanel = el('div', { 'class': 'ak-fsmd-panel', role: 'tabpanel', id: id + '-p0', 'aria-labelledby': id + '-t0' }, [
      el('div', { 'class': 'ak-fsmd-row ak-fsmd-ctl' }, [inputsBox, el('div', { 'class': 'ak-fsmd-row' }, [stepBtn, runBtn, resetBtn, el('label', {}, ['Speed', speed])])]),
      msg, el('div', { 'class': 'ak-fsmd-main' }, [dia, el('div', { 'class': 'ak-fsmd-side' }, [regs, scroll])])]);

    /* XML panel */
    var err = el('div', { 'class': 'sunken ak-fsmd-err', role: 'alert', hidden: '' });
    var area = el('textarea', { 'class': 'sunken ak-fsmd-xml', id: id + '-xml', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off', oninput: function () { drafts[key] = area.value; } });
    var help = el('details', { 'class': 'ak-fsmd-help' }, [el('summary', { text: 'What the tags mean' })]);
    var ul = el('ul'); help.append(ul);
    [['<input>', 'a number the visitor can change. max is optional.'], ['<register>', 'a value the machine remembers. It holds whole numbers from 0 up to the limit set by bits.'],
      ['<set register="x" to="x - y"/>', 'gives a register a new value. All the sets in a state happen at the same instant.'],
      ['<go to="DONE" if="y == 0"/>', 'picks the next state. The first condition that is true wins, using the values from before the tick.'],
      ['+ - * / % << >> & | ^ ~ == != < <= > >= and or not ( )', 'work in both. Division drops the remainder.'],
      ['at="1,0"', 'places a state at column 1, row 0 in the drawing. Leave it out and one is chosen.']].forEach(function (r) {
      ul.append(el('li', {}, [el('code', { text: r[0] }), ' ' + r[1]]));
    });
    var xmlPanel = el('div', { 'class': 'ak-fsmd-panel', role: 'tabpanel', id: id + '-p1', 'aria-labelledby': id + '-t1', hidden: '' }, [
      el('label', { 'for': id + '-xml', text: 'This text is the whole machine. Change it, then press Load to run your version.' }),
      area, err,
      el('div', { 'class': 'ak-fsmd-row' }, [
        el('button', { type: 'button', 'class': 'btn ak-fsmd-step', text: 'Load', onclick: loadXml }),
        el('button', { type: 'button', 'class': 'btn', text: 'Restore original', onclick: function () { delete drafts[key]; area.value = source(); err.hidden = true; } })]),
      help]);

    var panels = [simPanel, xmlPanel], tabs = ['Simulator', 'XML'].map(function (t, i) {
      return el('button', { type: 'button', role: 'tab', 'class': 'ak-fsmd-tab', id: id + '-t' + i, 'aria-controls': id + '-p' + i, text: t, onclick: function () { show(i); } });
    });
    var tablist = el('div', { 'class': 'ak-fsmd-tabs', role: 'tablist', 'aria-label': 'View', onkeydown: function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); var i = tabs[0].getAttribute('aria-selected') === 'true' ? 1 : 0; show(i); tabs[i].focus();
    } }, tabs);

    var root = el('div', { 'class': 'ak-fsmd-root' + (call('reduced') ? ' ak-fsmd-calm' : '') }, [el('div', { 'class': 'ak-fsmd-wrap' }, [
      el('p', { 'class': 'ak-fsmd-lead' }, [el('strong', { text: 'Watch a tiny chip solve a problem, one clock tick at a time.' }), ' Press Step: the yellow state runs, its registers change, and a red arrow leads to the next state.']),
      el('div', { 'class': 'ak-fsmd-row ak-fsmd-bar' }, [tablist, el('label', {}, ['Machine', pickSel])]), simPanel, xmlPanel,
      el('p', { 'class': 'ak-fsmd-note', text: 'A browser version of the idea behind my DTU coursework: a Python simulator for machines described in XML. This is not the original code.' })])]);
    host.append(root);

    /* behaviour */
    function source() { return key === 'custom' ? custom : MACHINES[key]; }
    function show(i) {
      if (i) stop();
      tabs.forEach(function (t, j) { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; panels[j].hidden = i !== j; });
    }
    function choose(k) {
      key = k; pickSel.value = k;
      area.value = drafts[k] !== undefined ? drafts[k] : source(); err.hidden = true;
      use(parseMachine(source()));
    }
    function use(m) {
      stop(); machine = m; redraw = drawDiagram(dia, m);
      inputsBox.textContent = ''; inputsBox.hidden = !m.inputs.length;
      inputEls = m.inputs.map(function (i) {
        var f = el('input', { type: 'number', inputmode: 'numeric', min: '0', max: String(i.max), step: '1', value: String(i.value), oninput: function () { reset('Inputs changed, so the machine is back at the start. Press Step.'); } });
        inputsBox.append(el('label', {}, ['Input ' + i.name, f]));
        return f;
      });
      traceHead.textContent = '';
      var tr = el('tr', {}, [el('th', { scope: 'col', text: 'Tick' }), el('th', { scope: 'col', 'class': 'ak-fsmd-l', text: 'State' })]);
      m.registers.forEach(function (r) { tr.append(el('th', { scope: 'col', text: r.name })); });
      tr.append(el('th', { scope: 'col', 'class': 'ak-fsmd-l', text: 'Next' })); traceHead.append(tr);
      reset();
    }
    function reset(note) {
      stop(); var values = {}; inputError = '';
      machine.inputs.forEach(function (i, n) {
        var f = inputEls[n], ok = /^\d{1,10}$/.test(f.value) && +f.value <= i.max;
        f.setAttribute('aria-invalid', String(!ok));
        if (ok) values[i.name] = +f.value;
        else if (!inputError) inputError = 'Input ' + i.name + ' must be a whole number from 0 to ' + i.max + '.';
      });
      sim = new Sim(machine, values); trace = []; traceBody.textContent = '';
      render(typeof note === 'string' ? note : 'Ready in ' + sim.state + '. Press Step to run the first tick, or Run to watch it go.');
    }
    function tick() { // advance the engine and remember the row; drawing is separate so Instant stays quick
      var r = sim.step();
      if (r) { trace.push(r); if (trace.length > TRACE_ROWS) trace.shift(); }
      return r;
    }
    function step() { if (inputError || !sim.live()) return; tick(); render(); ended(); }
    function ended() { if (!sim.live()) { stop(); call('play', sim.status === 'done' ? 'ding' : 'error'); } }
    function toggleRun() {
      if (timer) { stop(); return; }
      if (inputError) return;
      if (!sim.live()) reset();
      run();
    }
    function run() {
      var ms = +speed.value;
      if (!sim.live()) return;
      if (!ms) { while (sim.live()) tick(); render(); ended(); return; }
      runBtn.textContent = 'Pause';
      timer = setTimeout(function next() {
        step();
        if (timer && sim.live()) timer = setTimeout(next, +speed.value);
      }, Math.min(ms, 200));
    }
    function stop() { clearTimeout(timer); timer = 0; runBtn.textContent = sim && !sim.live() ? 'Run again' : 'Run'; }
    function traceRow(r) {
      var changed = {}; r.writes.forEach(function (w) { if (w.old !== w.val) changed['$' + w.reg] = 1; });
      var tr = el('tr', {}, [el('td', { text: String(r.cycle) }), el('td', { 'class': 'ak-fsmd-l', text: r.from })]);
      r.regs.forEach(function (v, k) { tr.append(el('td', { 'class': changed['$' + k] ? 'ak-fsmd-chg' : '', text: String(v) })); });
      tr.append(el('td', { 'class': 'ak-fsmd-l', text: r.to }));
      return tr;
    }
    function render(note) {
      redraw(sim);
      var writes = {}; if (sim.last) sim.last.writes.forEach(function (w) { writes['$' + w.reg] = w; });
      regBody.textContent = '';
      sim.regs.forEach(function (v, k) {
        var w = writes['$' + k], chg = w && w.old !== w.val;
        regBody.append(el('tr', {}, [el('th', { scope: 'row', 'class': 'ak-fsmd-l', text: k }), el('td', { text: String(w ? w.old : v) }), el('td', { 'class': 'ak-fsmd-val' + (chg ? ' ak-fsmd-chg' : ''), text: String(v) })]));
      });
      traceBody.textContent = ''; trace.forEach(function (r) { traceBody.append(traceRow(r)); });
      traceCap.textContent = !trace.length ? 'Trace: each tick adds a row here' : sim.cycle > trace.length ? 'Trace: last ' + trace.length + ' of ' + sim.cycle + ' ticks' : 'Trace: register values after each tick';
      scroll.scrollTop = scroll.scrollHeight;
      var bad = inputError || sim.error, done = !bad && sim.status === 'done', text = bad || note || '';
      if (done) text = (sim.answer() || 'Finished in ' + sim.state) + '. Done in ' + sim.cycle + (sim.cycle === 1 ? ' tick.' : ' ticks.');
      else if (!text) text = explain(sim);
      msg.textContent = text;
      msg.classList.toggle('ak-fsmd-bad', !!bad); msg.classList.toggle('ak-fsmd-done', done);
      stepBtn.setAttribute('aria-disabled', String(!!inputError || !sim.live()));
      if (!timer) runBtn.textContent = sim.live() ? 'Run' : 'Run again';
    }
    function loadXml() {
      try {
        var text = area.value, m = parseMachine(text);
        err.hidden = true;
        if (text !== source()) {
          delete drafts[key]; custom = text; key = 'custom';
          if (!pickSel.querySelector('[value=custom]')) pickSel.append(el('option', { value: 'custom', text: 'Your edited machine' }));
          pickSel.value = 'custom'; delete drafts.custom;
        }
        use(m); show(0); tabs[0].focus();
      } catch (e) {
        err.textContent = e.friendly ? e.message : 'Something in this XML could not be read. Restore original to start again.';
        err.hidden = false; err.scrollIntoView({ block: 'nearest' }); call('play', 'error');
      }
    }
    function takeArgs(a) { if (a && Object.prototype.hasOwnProperty.call(MACHINES, a.machine)) { choose(a.machine); show(0); return true; } }

    show(0);
    if (!takeArgs(args)) choose('gcd');
    return {
      destroy: function () { stop(); root.remove(); },
      visible: function (v) { if (!v) stop(); },
      args: takeArgs
    };
  }

  AK.apps.fsmd = {
    id: 'fsmd', title: 'FSMD_Sim.exe', short: 'FSMD Sim',
    icon: '<rect x="1" y="1" width="6" height="5" fill="#000"/><rect x="2" y="2" width="4" height="3" fill="#ffd400"/><rect x="9" y="10" width="6" height="5" fill="#000"/><rect x="10" y="11" width="4" height="3" fill="#fff"/><path d="M7 3h6v4h2v1h-1v1h-1v1h-1V9h-1V8h-1V7h2V4H7zM3 6h1v6h3v-2h1v1h1v3H8v1H7v-2H3z" fill="#c00000"/>',
    width: 760, height: 620,
    mount: mount,
    engine: { build: build, Sim: Sim, parseMachine: parseMachine, parseExpr: parseExpr, evaluate: evaluate, explain: explain, machines: MACHINES, MAX_CYCLES: MAX_CYCLES }
  };
})();
