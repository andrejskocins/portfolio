/* MS-DOS Prompt: a small command line over the portfolio's own content. */
(function () {
  'use strict';
  window.AK = window.AK || {};
  AK.apps = AK.apps || {};

  var EMAIL = 'kocins.andrejs@gmail.com';
  var CV = './Andrejs-Kocins-CV.pdf';
  var GITHUB = 'https://github.com/andrejskocins';
  var LINKEDIN = 'https://linkedin.com/in/andrejs-kocins';

  /* ---------- content (used when the shell does not supply sys.data()) ---------- */
  var FALLBACK = {
    projects: {
      deloitte: { file: 'Consultant_Match.java', name: 'Consultant Matching', where: 'Deloitte Denmark', when: 'Mar 2026 – May 2026', tags: ['Java', 'NLP', 'Database design', 'APIs', 'AI'],
        blurb: 'A system for Deloitte Denmark that reads incoming client requests and finds the consultants who fit them best.',
        points: ['Uses NLP to understand what each client request is asking for.', 'Ranking algorithms score consultants against the request.', 'Produces explainable shortlists, so the resource manager can see why each person was suggested.', 'Designed to save the resource manager around 10 hours a week.'] },
      auction: { file: 'Auction_Site.py', name: 'eBay-style marketplace', where: 'Harvard CS50’s Web Programming', when: 'Sep 2025 – Dec 2025', tags: ['Python', 'Django', 'HTML', 'CSS'],
        blurb: 'An online auction marketplace where users list items and bid on each other’s listings.',
        points: ['Bidding on listings.', 'Personal watchlists to keep track of items.', 'Full-stack: Django back end with database models, server-rendered pages.'], hasLink: true },
      mail: { file: 'Mail_Client.js', name: 'Gmail-style email client', where: 'Harvard CS50’s Web Programming', when: 'Sep 2025 – Dec 2025', tags: ['JavaScript', 'Python', 'Django', 'HTML', 'CSS'],
        blurb: 'A single-page email client in the style of Gmail.',
        points: ['Asynchronous sending: mail goes out without reloading the page.', 'JavaScript front end talking to a Django API.'], hasLink: true },
      social: { file: 'Social_Network.py', name: 'Twitter-style social network', where: 'Harvard CS50’s Web Programming', when: 'Sep 2025 – Dec 2025', tags: ['Python', 'Django', 'JavaScript'],
        blurb: 'A small social network in the style of Twitter.',
        points: ['Follow other users.', 'Like posts.', 'Django back end with JavaScript on the front end.'], hasLink: true },
      buoy: { file: 'Solar_Buoy.ino', name: 'Solar-powered buoy', where: 'Technical University of Denmark', when: 'DTU coursework', tags: ['Arduino', 'Embedded', 'Data analysis'],
        blurb: 'Designed an energy-efficient buoy that runs on solar power.',
        points: ['Analysed solar data to size the energy budget.', 'Arduino-based electronics.', 'Designed for energy efficiency end to end.'] },
      esp32: { file: 'ESP32_Server.py', name: 'ESP32 web server', where: 'Technical University of Denmark', when: 'DTU coursework', tags: ['ESP32', 'MicroPython', 'Embedded', 'Web'],
        blurb: 'A web server running on an ESP32 microcontroller.',
        points: ['See live pin and sensor readings in a browser.', 'Bridges embedded hardware and the web.'] },
      fsmd: { file: 'FSMD_Sim.py', name: 'FSMD simulator', where: 'Technical University of Denmark', when: 'DTU coursework', tags: ['Python', 'XML'],
        blurb: 'A simulator for FSMDs (finite state machines with datapath), the model behind a lot of digital hardware design.',
        points: ['Written in Python.', 'Machines are described in XML configuration files.'] }
    },
    folders: [
      { id: 'deloitte', name: 'Consultant_Matching', label: 'Consultant Matching', files: ['deloitte'] },
      { id: 'cs50', name: 'Harvard_CS50', label: 'Harvard CS50 Web', files: ['auction', 'mail', 'social'] },
      { id: 'dtu', name: 'University', label: 'University projects', files: ['buoy', 'esp32', 'fsmd'] }
    ],
    skills: [
      { name: 'Programming languages', items: ['Python', 'C++', 'C#', 'Java', 'JavaScript', 'PHP'] },
      { name: 'Frameworks', items: ['Magento', 'Django', 'Laravel', 'Svelte'] },
      { name: 'Tools', items: ['Git', 'Docker', 'Jira', 'REST APIs', 'Claude/MCP'] },
      { name: 'Hardware', items: ['ESP32', 'Arduino'] },
      { name: 'Concepts', items: ['OOP', 'Embedded Systems', 'Basic NLP'] },
      { name: 'Spoken languages', items: ['English', 'Latvian', 'Russian', 'French'] }
    ]
  };
  var CONTENT_WINDOWS = [['title', 'Portfolio'], ['welcome', 'Welcome'], ['projects', 'Projects'], ['work', 'Work'], ['about', 'About'],
    ['skills', 'Skills'], ['edu', 'Education'], ['fun', 'Interests'], ['contact', 'Contact']];
  var WINDOW_ALIAS = { home: 'title', hero: 'title', portfolio: 'title', education: 'edu', interests: 'fun', hobbies: 'fun', minesweeper: 'mines', dos: 'terminal', prompt: 'terminal' };
  // Project id -> the window that goes with it, offered only when the shell has that window.
  var RELATED = { deloitte: 'matcher', auction: 'gallery', mail: 'gallery', social: 'gallery', esp32: 'esp32', fsmd: 'fsmd' };

  // Output lines: 'text' | {h: heading} | {li: bullet} | {k, v, w} | {k, a: link text, href, w} | {err} | {dim}
  var ABOUT = [
    { h: 'Andrejs Kocins' },
    '3rd-year BSc @ DTU, General Engineering, Cyber Systems',
    'Copenhagen, DK (schooled in Riga, LV)',
    'Speaks English, Latvian, Russian and French.', '',
    'I like code that touches the real world: from web shops with real customers to ESP32 boards and a solar-powered buoy.', '',
    'Open to Software Engineer roles.'
  ];
  var MAGEBIT = [
    { h: 'Junior Web Developer, Magebit' }, { dim: 'Jun 2026 – Sep 2026' },
    'Magento, PHP, Git, Docker, Jira, Claude/MCP', '',
    { li: 'Worked across around ten live Magento stores, including The Body Shop, Eagle Leather and Belomax.' },
    { li: 'Resolved around 50 tickets, bug fixes and feature changes, each one owned end to end.' },
    { li: 'Switched between codebases daily inside a 15-person support team.' },
    { li: 'Kept watch over a client’s store during a major sale, and escalated issues to senior developers as they came up.' }
  ];
  var OTHER = [
    { h: 'Customer-facing jobs alongside my studies' }, { dim: '2023 – 2026' },
    { k: 'Denmark', v: 'Waiter, Eattoday', w: 9 },
    { k: 'Latvia', v: 'Sales Associate, Circle K', w: 9 },
    { k: 'Latvia', v: 'Customer Consultant Assistant, LMT', w: 9 }
  ];
  var EDUCATION = [
    { h: 'Technical University of Denmark (DTU)' }, { dim: 'Sep 2024 – present' },
    'BSc in General Engineering, Cyber Systems specialization', '',
    { h: 'HKUST, Hong Kong' }, { dim: 'Sep 2026 – Dec 2026' }, 'Exchange semester', '',
    { h: 'CS50’s Web Programming' }, { dim: 'Sep 2025 – Dec 2025' },
    'Python, Django, JavaScript, HTML, CSS. Three full-stack apps.', '',
    { h: 'Riga State Gymnasium No. 1' }, { dim: 'Sep 2021 – Jun 2024' },
    'Programming major: object-oriented programming in C#'
  ];
  var CONTACT = [
    { k: 'E-mail', a: EMAIL, href: 'mailto:' + EMAIL, w: 10 },
    { k: 'Phone', a: '+371 25633350', href: 'tel:+37125633350', w: 10 },
    { k: 'GitHub', a: 'github.com/andrejskocins', href: GITHUB, w: 10 },
    { k: 'LinkedIn', a: 'linkedin.com/in/andrejs-kocins', href: LINKEDIN, w: 10 }
  ];
  var INTERESTS = [
    { h: '[hobbies]' }, 'sport=Badminton', 'build=Video games', 'think=Mathematics, Physics',
    { h: '[code]' }, 'loves=OOP, embedded, basic NLP', 'hardware=ESP32, Arduino'
  ];

  var P = 'ak-terminal-';
  var CSS = [
    '.R{position:relative;display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden;container-type:inline-size;background:#000}',
    '.screen{position:relative;flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:8px 10px;background:#000;color:#c8c8c8;font:20px/1.15 VT323,"Lucida Console",monospace;font-variant-ligatures:none;cursor:text;user-select:text;-webkit-user-select:text;overflow-wrap:anywhere;scrollbar-color:#c0c0c0 #202020}',
    '.log{outline:none}',
    '.log:focus-visible{outline:1px dotted #808080;outline-offset:3px}',
    '.block{margin-bottom:.7em}',
    '.ln{min-height:1.15em;white-space:pre-wrap}',
    '.h{color:#ffd400}.dim{color:#9a9a9a}.err{color:#ff9a9a}.cmd{color:#fff}.p{color:#39ff14}',
    // Hanging indent instead of flex, so a copied row stays on one line
    '.row{padding-left:var(--in);text-indent:calc(var(--in) * -1)}',
    '.key{white-space:pre;color:#fff}',
    '.val{white-space:pre-wrap}',
    '.R a,.R a:visited{color:#6fd3ff}',
    '.R a:hover{color:#fff}',
    '.R a:focus-visible{outline:1px dotted #fff;outline-offset:2px}',
    '.line{display:flex;flex-wrap:wrap;align-items:baseline;margin:0}',
    '.prompt{flex:none;max-width:100%;color:#8fbf86;margin-right:.4em}',
    '.line:focus-within .prompt{color:#39ff14}',
    '.input{flex:1 1 9em;min-width:0;height:32px;margin:0;padding:0;border:0;border-radius:0;outline:none;background:transparent;color:#fff;font:inherit;caret-color:#39ff14;caret-shape:block}',
    '.chips{flex:none;display:flex;flex-wrap:wrap;gap:4px;padding:5px;background:#c0c0c0;border-top:1px solid #fff}',
    '.chips .btn{flex:none;padding:2px 10px;white-space:nowrap}',
    '.fx{position:absolute;inset:0;z-index:2;display:block;width:100%;height:100%;padding:0;border:0;background:#000;cursor:pointer;overflow:hidden}',
    '.fx canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}',
    '.fxnote{position:absolute;left:0;right:0;bottom:10px;text-align:center;font:20px VT323,"Lucida Console",monospace;color:#fff}',
    '.fxnote span{background:#000;padding:2px 10px}',
    '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}',
    // Phones: one row of commands that scrolls sideways, so the output keeps the space
    '@container (max-width:560px){.screen{font-size:18px;padding:8px}.chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}.chips .btn{min-height:40px;padding:2px 14px}.log a{display:inline-block;padding:7px 0;text-indent:0}}'
  ].join('\n').replace(/\.(R|screen|log|block|ln|h|dim|err|cmd|p|row|key|val|line|prompt|input|chips|fxnote|fx|sr)(?=[\s,{:.])/g, function (m, c) {
    return '.' + P + (c === 'R' ? 'root' : c);
  });

  function norm(s) { return String(s).toLowerCase().replace(/[^a-z0-9+#]/g, ''); }
  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls.split(' ').map(function (c) { return c === 'btn' ? c : P + c; }).join(' ');
    if (text != null) n.textContent = text;
    return n;
  }
  function distance(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      var c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  // Up to three names close to what was typed, best first.
  function nearest(word, names) {
    var w = norm(word), seen = {};
    if (!w || w.length > 40) return [];
    return names.map(function (n) {
      var t = norm(n), base = norm(n.replace(/\.[a-z0-9]+$/i, ''));
      var dist = Math.min(distance(w, t), distance(w, base));
      if (w.length > 2 && (t.indexOf(w) === 0 || (base.length > 2 && w.indexOf(base) === 0))) dist = Math.min(dist, 1);
      return { n: n, d: dist };
    }).filter(function (x) {
      if (x.d > (w.length < 3 ? 0 : w.length < 5 ? 1 : 2) || seen[x.n]) return false;
      return (seen[x.n] = true);
    }).sort(function (a, b) { return a.d - b.d; }).slice(0, 3).map(function (x) { return x.n; });
  }

  function mount(el, sys) {
    sys = sys || {};
    var dead = false, history = [], hpos = 0, draft = '', ask = null, fx = null, tabbed = null, shown = true;

    function call(name) {
      if (typeof sys[name] !== 'function') return undefined;
      try { return sys[name].apply(sys, [].slice.call(arguments, 1)); } catch (e) { return undefined; }
    }
    function has(name) { return typeof sys[name] === 'function'; }
    function reduced() {
      if (has('reduced')) return !!call('reduced');
      try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
    }
    // Focusing the input on a touch device pops up the keyboard, so only do it there when asked.
    function touch() {
      try { if (matchMedia('(pointer: coarse)').matches) return true; } catch (e) {}
      return has('phone') ? !!call('phone') : window.innerWidth < 700;
    }
    function visit(href) {
      if (/^mailto:/.test(href)) { // an anchor click opens the mail program without leaving an empty tab
        var a = document.createElement('a');
        a.href = href; a.hidden = true;
        root.appendChild(a); a.click(); a.remove();
      } else if (has('url')) call('url', href);
      else window.open(href, '_blank', 'noopener');
    }

    /* ---------- data ---------- */
    function data() {
      var d = call('data') || {}, projects = {}, src = d.projects;
      if (Array.isArray(src)) src.forEach(function (p) { if (p && p.id) projects[p.id] = p; });
      else if (src) projects = src;
      var folders = (Array.isArray(d.folders) ? d.folders : []).filter(function (f) { return f && f.ready !== false && Array.isArray(f.files); });
      // Only folders the site shows count; anything else in projects is unfinished.
      var listed = folders.some(function (f) { return f.files.some(function (id) { return projects[id]; }); });
      if (!listed) { projects = FALLBACK.projects; folders = FALLBACK.folders; }
      var list = [];
      folders.forEach(function (f) {
        f.files.forEach(function (id) { if (projects[id]) list.push({ id: id, folder: f, p: projects[id] }); });
      });
      return { list: list, folders: folders, skills: Array.isArray(d.skills) && d.skills.length ? d.skills : FALLBACK.skills };
    }
    var D = data();

    function windows() {
      var w = call('windows');
      return Array.isArray(w) && w.length ? w : CONTENT_WINDOWS.map(function (x) { return { id: x[0], short: x[1], title: x[1] }; });
    }
    function findWindow(q) {
      var n = norm(q), all = windows();
      if (!n) return null;
      var by = function (test) { var m = all.filter(test); return m.length === 1 ? m[0] : null; };
      var is = function (x) { return function (w) { return norm(w.id) === x; }; };
      return by(is(n)) || by(function (w) { return norm(w.short || '') === n; }) || by(function (w) { return norm(w.title || '') === n; }) ||
        by(is(WINDOW_ALIAS[n])) || (n.length > 2 ? by(function (w) { return norm(w.id).indexOf(n) === 0 || norm(w.short || '').indexOf(n) === 0; }) : null);
    }
    function windowNames() {
      return windows().map(function (w) { return w.id; }).concat(Object.keys(WINDOW_ALIAS).filter(function (a) {
        return a.length > 4 && findWindow(a);
      }));
    }
    function findProject(q) {
      var n = norm(q);
      if (/^\d+$/.test(n)) return D.list[+n - 1] || null;
      var keys = function (x) { return [x.id, x.p.file, String(x.p.file).replace(/\.\w+$/, ''), x.p.name].map(norm); };
      var exact = D.list.filter(function (x) { return keys(x).indexOf(n) >= 0; });
      if (exact.length) return exact[0];
      var part = n.length > 2 ? D.list.filter(function (x) { return keys(x).concat(norm(x.p.where || '')).some(function (k) { return k.indexOf(n) >= 0; }); }) : [];
      return part.length === 1 ? part[0] : null;
    }

    /* ---------- pages shared by commands and files ---------- */
    function projectPage(x) {
      var p = x.p, out = [{ h: p.name }, { dim: [p.where, p.when].filter(Boolean).join(', ') }];
      if (p.tags && p.tags.length) out.push(p.tags.join(', '));
      out.push('', p.blurb || '');
      (p.points || []).forEach(function (t) { out.push({ li: t }); });
      var link = [p.link, p.href, p.url, p.repo, p.github].filter(function (u) { return typeof u === 'string' && /^https:\/\//.test(u); })[0] || (p.hasLink ? GITHUB : null);
      if (link) out.push({ k: 'Code', a: link.replace(/^https:\/\//, ''), href: link, w: 6 });
      return out;
    }
    function skillsPage() {
      var out = [];
      D.skills.forEach(function (g) { out.push({ h: g.name }, (g.items || []).join(', ')); });
      return out;
    }

    /* ---------- virtual file system ---------- */
    function dir(name, kids) {
      var n = { name: name, kids: kids };
      kids.forEach(function (k) { k.up = n; });
      return n;
    }
    function file(name, page) { return { name: name, page: page }; }
    var home = dir('Andrejs', [
      dir('Projects', D.folders.map(function (f) {
        return dir(f.name, D.list.filter(function (x) { return x.folder === f; }).map(function (x) {
          var n = file(x.p.file, function () { return projectPage(x); });
          n.project = x;
          return n;
        }));
      })),
      dir('Work', [file('Magebit.doc', function () { return MAGEBIT; }), file('Other_Jobs.txt', function () { return OTHER; })]),
      file('About_Me.txt', function () { return ABOUT; }),
      file('Education.txt', function () { return EDUCATION; }),
      file('Skills.txt', skillsPage),
      file('Interests.ini', function () { return INTERESTS; }),
      file('Contact.txt', function () { return CONTACT; }),
      { name: 'Andrejs-Kocins-CV.pdf', pdf: true }
    ]);
    var drive = dir('C:', [home, file('AUTOEXEC.BAT', function () { return ['@ECHO OFF', 'run portfolio_final_v2_FINAL.exe']; })]);
    var cwd = home;

    function pathOf(n) {
      if (!n.up) return 'C:\\';
      var parts = [];
      for (; n.up; n = n.up) parts.unshift(n.name);
      return 'C:\\' + parts.join('\\');
    }
    function clean(s) { return s.trim().replace(/^"(.*)"$/, '$1'); }
    function resolve(path) {
      var s = clean(path).replace(/\//g, '\\'), node = cwd;
      if (/^c:/i.test(s)) { s = s.slice(2); node = drive; }
      if (s[0] === '\\') node = drive;
      var parts = s.split('\\').filter(Boolean);
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i].toLowerCase();
        if (part === '.') continue;
        if (part === '..') { node = node.up || node; continue; }
        if (!node.kids) return null;
        var hit = node.kids.filter(function (k) { return k.name.toLowerCase() === part; })[0] ||
          node.kids.filter(function (k) { return !k.kids && k.name.toLowerCase().replace(/\.\w+$/, '') === part; })[0];
        if (!hit) return null;
        node = hit;
      }
      return node;
    }
    function allFiles(n, out) {
      n = n || drive; out = out || [];
      n.kids.forEach(function (k) { if (k.kids) allFiles(k, out); else out.push(k); });
      return out;
    }
    // A bare file name also works from another folder, so nobody has to cd first.
    function findFile(s) {
      var n = resolve(s);
      if (n) return n;
      s = clean(s).toLowerCase();
      return allFiles().filter(function (f) { var n = f.name.toLowerCase(); return n === s || n.replace(/\.\w+$/, '') === s; })[0] || null;
    }

    /* ---------- screen ---------- */
    if (!document.getElementById('ak-terminal-css')) {
      var st = document.createElement('style');
      st.id = 'ak-terminal-css'; st.textContent = CSS;
      document.head.appendChild(st);
    }
    var root = h('div', 'root'), screen = h('div', 'screen'), log = h('div', 'log'), line = h('form', 'line');
    var prompt = h('label', 'prompt'), input = h('input', 'input'), hint = h('span', 'sr', 'Tab completes a name, Escape clears the line, up and down arrows recall earlier commands.');
    var chips = h('div', 'chips');
    var uid = P + Math.random().toString(36).slice(2, 8);
    log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite'); log.setAttribute('aria-label', 'Command output'); log.tabIndex = 0;
    input.type = 'text'; input.id = uid; input.maxLength = 200; input.spellcheck = false;
    [['autocomplete', 'off'], ['autocapitalize', 'off'], ['autocorrect', 'off'], ['enterkeyhint', 'go'], ['aria-label', 'Command'], ['aria-describedby', uid + 'h']].forEach(function (a) { input.setAttribute(a[0], a[1]); });
    prompt.htmlFor = uid; hint.id = uid + 'h';
    chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Suggested commands');
    line.append(prompt, input, hint); screen.append(log, line); root.append(screen, chips); el.appendChild(root);

    function render(item) {
      if (typeof item === 'string') return h('div', 'ln', item);
      if (item.h != null) return h('div', 'ln h', item.h);
      if (item.dim != null) return h('div', 'ln dim', item.dim);
      if (item.err != null) return h('div', 'ln err', item.err);
      var row = h('div', 'row ln'), val;
      row.style.setProperty('--in', (item.li != null ? 2 : (item.w || 0) + 1) + 'ch');
      if (item.li != null) { row.append(h('span', 'key', '- '), h('span', 'val', item.li)); return row; }
      val = h('span', 'val', item.a ? null : item.v);
      if (item.a) {
        var a = h('a', '', item.a);
        a.href = item.href;
        if (/^https?:|\.pdf$/.test(item.href)) { a.target = '_blank'; a.rel = 'noopener'; }
        val.appendChild(a);
      }
      row.append(h('span', 'key', (item.k || '').padEnd(item.w || 0) + ' '), val);
      return row;
    }
    function print(items, echo) {
      if (dead) return;
      var b = h('div', 'block');
      if (echo) {
        var e = h('div', 'ln');
        e.append(h('span', 'p', echo[0] + ' '), h('span', 'cmd', echo[1]));
        b.appendChild(e);
      }
      items.forEach(function (i) { b.appendChild(render(i)); });
      if (!b.firstChild) return;
      log.appendChild(b);
      while (log.childNodes.length > 200) log.firstChild.remove();
      // Long answers start at their first line; short ones keep the prompt in view.
      if (b.offsetHeight + line.offsetHeight > screen.clientHeight) screen.scrollTop += b.getBoundingClientRect().top - screen.getBoundingClientRect().top - 8;
      else screen.scrollTop = screen.scrollHeight;
    }
    function promptText() { return ask ? ask.prompt : pathOf(cwd) + '>'; }
    function showPrompt() { prompt.textContent = promptText(); }
    var HOME_CHIPS = ['help', 'about', 'projects', 'skills', 'work', 'education', 'contact', 'cv', 'hire', 'windows', 'starfield'];
    function setChips(list) {
      chips.textContent = '';
      (list || HOME_CHIPS).forEach(function (c) {
        var b = h('button', 'btn', c);
        b.type = 'button';
        b.addEventListener('click', function () {
          // Move focus first: the command may open a window that wants it.
          (touch() ? log : input).focus({ preventScroll: true });
          input.value = ''; submit(c);
        });
        chips.appendChild(b);
      });
      chips.scrollLeft = 0;
    }

    /* ---------- commands ---------- */
    var C = {}, ALIAS = {}, ORDER = [];
    function cmd(names, desc, run, opt) {
      names = names.split(' ');
      C[names[0]] = Object.assign({ name: names[0], desc: desc, run: run }, opt || {});
      ORDER.push(names[0]);
      names.slice(1).forEach(function (a) { ALIAS[a] = names[0]; });
    }
    function lookup(w) { w = w.toLowerCase(); return Object.prototype.hasOwnProperty.call(C, w) ? C[w] : Object.prototype.hasOwnProperty.call(ALIAS, w) ? C[ALIAS[w]] : null; }
    function commandNames() { return ORDER.filter(function (n) { return !C[n].egg; }).concat(Object.keys(ALIAS).filter(function (a) { return !C[ALIAS[a]].egg; })); }
    // A command returns its lines, or {out, chips, after}. "after" runs once the lines are on screen.
    function miss(text, word, names, prefix) {
      var near = nearest(word, names), out = [{ err: text }];
      call('play', 'error');
      if (near.length) out.push('Did you mean ' + near.join(' or ') + '?');
      return { out: out, chips: near.length ? near.map(function (n) { return (prefix || '') + n; }).concat('help') : null };
    }
    function link(label, href, say) {
      return { out: [say, { k: label, a: href.replace(/^(https:\/\/|mailto:)/, ''), href: href, w: label.length }], after: function () { visit(href); } };
    }
    function projectChips() { return D.list.map(function (x) { return 'project ' + x.id; }).concat('help'); }

    cmd('help ?', 'List the commands', function (a) {
      if (a) {
        var c = lookup(a);
        if (!c || c.egg) return miss('No help for "' + a + '".', a, commandNames(), 'help ');
        var also = Object.keys(ALIAS).filter(function (k) { return ALIAS[k] === c.name; });
        return [{ k: c.name + (c.arg ? ' ' + c.arg : ''), v: c.desc, w: 0 }].concat(also.length ? [{ dim: 'Also: ' + also.join(', ') }] : []);
      }
      return ORDER.filter(function (n) { return !C[n].egg; }).map(function (n) {
        return { k: n + (C[n].arg ? ' ' + C[n].arg : ''), v: C[n].desc, w: 16 };
      }).concat({ dim: 'A few more are not listed.' });
    }, { arg: '[command]', comp: commandNames });
    cmd('about whoami', 'Who I am', function () { return ABOUT; });
    cmd('projects', 'What I have built', function () {
      var out = [], i = 0;
      D.folders.forEach(function (f) {
        out.push({ h: f.label || f.name });
        D.list.forEach(function (x) { if (x.folder === f) out.push({ k: ' ' + (++i), v: x.p.name + ' (project ' + x.id + ')', w: 3 }); });
      });
      return { out: out, chips: projectChips() };
    });
    cmd('project', 'One project in detail', function (a) {
      if (!a) return C.projects.run('');
      var x = findProject(a);
      if (!x) return Object.assign(miss('No project called "' + a + '".', a, D.list.reduce(function (o, y) { return o.concat(y.id, y.p.file); }, []), 'project '), nearest(a, D.list.map(function (y) { return y.id; })).length ? {} : { chips: projectChips() });
      var out = projectPage(x), rel = windows().filter(function (w) { return w.id === RELATED[x.id]; })[0], more = [];
      if (rel) { out.push({ dim: 'There is a window for this one: open ' + rel.id }); more.push('open ' + rel.id); }
      return { out: out, chips: more.concat('projects', projectChips().filter(function (c) { return c !== 'project ' + x.id; })) };
    }, { arg: '<name>', comp: function () { return D.list.map(function (x) { return x.id; }).concat(D.list.map(function (x) { return x.p.file; })); } });
    cmd('skills', 'Languages, frameworks and tools', skillsPage);
    cmd('work', 'Where I have worked', function () { return MAGEBIT.concat('', OTHER); });
    cmd('education edu', 'Where I have studied', function () { return EDUCATION; });
    cmd('interests', 'Outside of work', function () { return INTERESTS; });
    cmd('contact', 'How to reach me', function () { return { out: CONTACT, chips: ['hire', 'cv', 'github', 'linkedin', 'help'] }; });
    cmd('cv resume', 'Open my CV (PDF)', function () {
      return { out: ['Opening my CV in a new tab.', { k: 'CV', a: 'Andrejs-Kocins-CV.pdf', href: CV }], after: function () { visit(CV); } };
    });
    cmd('hire', 'Write me an e-mail', function () { return link('E-mail', 'mailto:' + EMAIL, 'Opening your e-mail program.'); });
    cmd('github', 'My code', function () { return link('GitHub', GITHUB, 'Opening GitHub in a new tab.'); });
    cmd('linkedin', 'My LinkedIn profile', function () { return link('LinkedIn', LINKEDIN, 'Opening LinkedIn in a new tab.'); });

    cmd('open start', 'Open a window', function (a) {
      if (!a) return { out: ['Open which window? Type windows for the list.'], chips: ['windows', 'open projects', 'open work', 'open contact', 'help'] };
      var w = findWindow(a);
      if (w) {
        if (!has('open')) return [{ err: 'Windows cannot be opened from here.' }];
        return { out: ['Opening ' + (w.short || w.title || w.id) + '.'], after: function () { call('open', w.id); } };
      }
      var c = lookup(a);
      if (c && /^(cv|github|linkedin|hire)$/.test(c.name)) return c.run('');
      var f = findFile(a);
      if (f) return f.kids ? C.dir.run(a) : C.type.run(a);
      return miss('No window called "' + a + '".', a, windowNames(), 'open ');
    }, { arg: '<window>', comp: windowNames });
    cmd('close', 'Close a window', function (a) {
      if (!a) return ['Close which window? Type windows to see what is open.'];
      var w = findWindow(a);
      if (!w) return miss('No window called "' + a + '".', a, windowNames(), 'close ');
      if (w.id === 'terminal') return C.exit.run('');
      if (!has('close')) return [{ err: 'Windows cannot be closed from here.' }];
      if (w.open === false) return [(w.short || w.id) + ' is not open.'];
      return { out: ['Closed ' + (w.short || w.title || w.id) + '.'], after: function () { call('close', w.id); } };
    }, { arg: '<window>', comp: function () {
      var open = windows().filter(function (w) { return w.open; }).map(function (w) { return w.id; });
      return open.length ? open : windowNames();
    } });
    cmd('windows', 'List the windows', function () {
      var ws = windows();
      return { out: ws.map(function (w) {
        return { k: w.id, v: (w.short || w.title || '') + (w.minimised ? ' (minimised)' : w.open ? ' (open)' : ''), w: 10 };
      }), chips: ws.filter(function (w) { return w.id !== 'terminal'; }).map(function (w) { return 'open ' + w.id; }).concat('help') };
    });

    cmd('dir ls', 'List files', function (a) {
      a = a.split(/\s+/).filter(function (x) { return !/^(\/[a-z]|-[a-z]+)$/i.test(x); }).join(' ');
      var n = a ? resolve(a) : cwd;
      if (!n) return miss('Path not found: ' + a, a, cwd.kids.map(function (k) { return k.name; }), 'dir ');
      var list = n.kids || [n], files = list.filter(function (k) { return !k.kids; }).length;
      var out = [{ dim: 'Directory of ' + pathOf(n.kids ? n : n.up) }].concat(list.map(function (k) {
        return { k: k.name, v: k.kids ? '<DIR>' : k.pdf ? 'PDF' : 'Text', w: 23 };
      }), { dim: files + ' file(s), ' + (list.length - files) + ' folder(s)' });
      if (n !== cwd) return out;
      return { out: out, chips: (cwd.up ? ['cd ..'] : []).concat(list.map(function (k) { return (k.kids ? 'cd ' : 'type ') + k.name; }), 'help') };
    }, { arg: '[folder]', path: true });
    cmd('cd chdir', 'Change folder', function (a) {
      if (!a) return [pathOf(cwd)];
      var n = clean(a) === '~' ? home : resolve(a);
      if (!n) return miss('Path not found: ' + a, a, cwd.kids.filter(function (k) { return k.kids; }).map(function (k) { return k.name; }), 'cd ');
      if (!n.kids) return [{ err: n.name + ' is a file.' }, 'Read it with: type ' + n.name];
      cwd = n;
      return { out: [], chips: ['dir'].concat(n.up ? ['cd ..'] : [], n.kids.map(function (k) { return (k.kids ? 'cd ' : 'type ') + k.name; }), 'help') };
    }, { arg: '<folder>', path: 'dirs' });
    cmd('type cat more', 'Read a file', function (a) {
      if (!a) return ['Read which file? Type dir to see them.'];
      var n = findFile(a);
      if (!n) return miss('File not found: ' + a, a, allFiles().map(function (f) { return f.name; }), 'type ');
      if (n.kids) return [{ err: n.name + ' is a folder.' }, 'List it with: dir ' + clean(a)];
      if (n.pdf) return C.cv.run('');
      return n.page();
    }, { arg: '<file>', path: true });

    cmd('theme color', 'Change the desktop colours', function (a) {
      var t = call('themes');
      if (!Array.isArray(t) || !t.length || !has('setTheme')) return [{ err: 'Themes are not available here.' }];
      var ids = t.map(function (x) { return x.id; }), pick = ids.map(function (i) { return 'theme ' + i; }).concat('help');
      if (!a) {
        var cur = call('theme');
        return { out: t.map(function (x) { return { k: x.id, v: x.name + (x.id === cur ? ' (current)' : ''), w: 10 }; }), chips: pick };
      }
      var n = norm(a), hit = t.filter(function (x) { return norm(x.id) === n || norm(x.name) === n; })[0];
      if (!hit) { var m = miss('No theme called "' + a + '".', a, ids, 'theme '); m.chips = m.chips || pick; return m; }
      return { out: ['Desktop colours: ' + hit.name + '.'], chips: pick, after: function () { call('setTheme', hit.id); } };
    }, { arg: '<name>', comp: function () { return (call('themes') || []).map(function (x) { return x.id; }); } });
    cmd('date time', 'Date and time', function () {
      var d = new Date();
      return [d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + d.toTimeString().slice(0, 5)];
    });
    cmd('echo', 'Repeat some text', function (a) { return [a || 'ECHO is on.']; }, { arg: '<text>' });
    cmd('cls clear', 'Clear the screen', function () { return { out: [], after: clear }; });
    cmd('ver', 'Version', function () { return VER; });
    cmd('history', 'Commands you have typed', function () {
      return history.map(function (x, i) { return { k: String(i + 1).padStart(3), v: x, w: 4 }; });
    });
    cmd('restart reboot', 'Replay the intro', function () {
      return has('restart') ? { out: ['Restarting.'], after: function () { call('restart'); } } : [{ err: 'Restart is not available here.' }];
    });
    cmd('shutdown', 'Shut down', function () {
      return has('shutDown') ? { out: ['Shutting down.'], after: function () { call('shutDown'); } } : [{ err: 'Shut down is not available here.' }];
    });
    cmd('exit quit', 'Close this window', function () {
      return has('close') ? { out: [], after: function () { call('close', 'terminal'); } } : [{ err: 'This window cannot be closed from here.' }];
    });

    cmd('sudo su', '', function () { return { out: ['This is DOS. Everyone is already the administrator.', 'If you want more power, try hire.'], chips: ['hire', 'help'] }; }, { egg: true });
    cmd('format', '', function (a) {
      if (!/^c:/i.test(a)) return [{ err: 'Required parameter missing: format c:' }];
      ask = { prompt: 'Proceed with format (Y/N)?', answer: function (v) {
        return /^y/i.test(v) ? ['Formatting... no, not really. Nothing was deleted.', 'The projects took too long to build.'] : ['Good choice. Nothing was deleted.'];
      } };
      return { out: [{ err: 'WARNING: all data on drive C: will be lost!' }], chips: ['Y', 'N'] };
    }, { egg: true });
    cmd('del rm erase deltree', '', function () { return [{ err: 'Access denied.' }, 'The files here are read-only.']; }, { egg: true });
    cmd('win', '', function () { return ['Windows is already running. Look around you.']; }, { egg: true });
    cmd('run', '', function (a) {
      if (/^portfolio/i.test(a)) return ['It is already running. You are in it.'];
      return a ? C.open.run(a) : ['Run what?'];
    }, { egg: true });
    cmd('hello hi', '', function () { return ['Hi! I’m Andrejs.', 'Type about to read more.']; }, { egg: true });
    cmd('starfield stars', '', function () { return effect('stars'); }, { egg: true });
    cmd('matrix', '', function () { return effect('matrix'); }, { egg: true });

    var VER = ['Andrejs-DOS Version 2.0', '(C) Copyright Andrejs Kocins 2004-2026.'];
    function clear() { log.textContent = ''; screen.scrollTop = 0; }

    function execute(text) {
      var s = text.trim();
      // DOS allows no space before a path or switch: cd.., cd\, dir/w
      var m = /^(cd|chdir|dir)([.\\/].*)$/i.exec(s) || /^(\S+)\s*([\s\S]*)$/.exec(s);
      var word = m[1], arg = m[2].trim(), c = lookup(word);
      if (c) return c.run(arg);
      if (/^c:\\?$/i.test(s)) return [];
      if (/^[a-z]:\\?$/i.test(s)) return ['Not ready reading drive ' + s[0].toUpperCase() + '.'];
      if (!arg || /\s/.test(clean(s))) { // a file or program name on its own runs it
        var f = findFile(s);
        if (f && !f.kids) return C.type.run(s);
        if (f) return C.cd.run(s);
        if (findWindow(s)) return C.open.run(s);
      }
      return miss('Bad command or file name: ' + word, word, commandNames().concat(windowNames()));
    }
    function submit(text) {
      if (dead) return;
      var echo = [promptText(), text], res, q = ask;
      tabbed = null; draft = '';
      if (q) { ask = null; res = q.answer(text.trim()); }
      else if (!text.trim()) res = [];
      else {
        if (history[history.length - 1] !== text.trim()) history.push(text.trim());
        if (history.length > 100) history.shift();
        res = execute(text);
      }
      hpos = history.length;
      if (Array.isArray(res)) res = { out: res };
      showPrompt();
      if (text.trim() || q) setChips(res.chips);
      print(res.out, echo);
      if (res.after) res.after();
    }

    /* ---------- Tab completion ---------- */
    function candidates(value) {
      var m = /^\s*(\S+)\s+(.*)$/.exec(value);
      if (!m) return { head: '', part: value.trim(), list: commandNames() };
      var c = lookup(m[1]), head = value.slice(0, value.length - m[2].length), part = m[2];
      if (!c) return { head: head, part: part, list: [] };
      if (c.path) {
        part = part.replace(/^"/, '');
        var cut = Math.max(part.lastIndexOf('\\'), part.lastIndexOf('/')) + 1, base = cut ? resolve(part.slice(0, cut)) : cwd;
        var kids = (base && base.kids || []).filter(function (k) { return c.path !== 'dirs' || k.kids; });
        return { head: head + part.slice(0, cut), part: part.slice(cut), list: kids.map(function (k) { return k.name; }) };
      }
      return { head: head, part: part, list: c.comp ? c.comp() : [] };
    }
    // Returns true when Tab was used up; otherwise focus moves on, so the keyboard is never trapped here.
    function complete() {
      if (!input.value.trim() || ask || tabbed === input.value) return false;
      var c = candidates(input.value), p = c.part.toLowerCase();
      var hits = c.list.filter(function (n, i) { return n.toLowerCase().indexOf(p) === 0 && c.list.indexOf(n) === i; });
      if (!hits.length) return false;
      var common = hits[0];
      hits.forEach(function (n) { while (n.toLowerCase().indexOf(common.toLowerCase()) !== 0) common = common.slice(0, -1); });
      var next = c.head + common, one = hits.length === 1;
      if (one && !c.head && lookup(common) && lookup(common).arg) next += ' ';
      var grew = next.toLowerCase() !== input.value.toLowerCase();
      if (one && !grew) return false;
      input.value = next;
      if (!grew) { print([hits.join('  ')], [promptText(), input.value]); tabbed = input.value; }
      return true;
    }

    /* ---------- starfield and matrix ---------- */
    function effect(kind) {
      var still = reduced();
      return { out: [still ? 'Reduced motion is on, so this one holds still.' : 'Press any key to come back.'], after: function () { startFx(kind, still); } };
    }
    function startFx(kind, still) {
      stopFx();
      var box = h('button', 'fx'), cv = document.createElement('canvas'), note = h('span', 'fxnote'), g = cv.getContext('2d');
      if (!g) return;
      box.type = 'button'; box.setAttribute('aria-label', (kind === 'stars' ? 'Starfield' : 'Falling code') + '. Press any key to stop.');
      note.appendChild(h('span', '', 'Press any key or tap to stop'));
      box.append(cv, note); root.appendChild(box);
      var W, H, items = [], raf = 0, last = 0, GLYPHS = '01<>{}[]()=+-*/;:$#ABCDEF';
      function size() {
        W = cv.width = Math.max(1, root.clientWidth); H = cv.height = Math.max(1, root.clientHeight);
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        items = [];
        var i, n = kind === 'stars' ? 220 : Math.ceil(W / 14);
        for (i = 0; i < n; i++) items.push(kind === 'stars' ? { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * .95 + .05 } : { y: Math.random() * H, v: 7 + Math.random() * 9 });
        if (still) { if (kind === 'stars') draw(0); else for (i = 0; i < 60; i++) draw(1); }
      }
      function draw(dt) {
        g.fillStyle = kind === 'stars' ? '#000' : 'rgba(0,0,0,.09)';
        g.fillRect(0, 0, W, H);
        g.font = '18px VT323,monospace';
        items.forEach(function (s, i) {
          if (kind === 'stars') {
            s.z -= .006 * dt;
            var x = W / 2 + s.x / s.z * W / 2, y = H / 2 + s.y / s.z * H / 2;
            if (s.z < .03 || (!still && (x < 0 || x > W || y < 0 || y > H))) { s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; s.z = 1; return; }
            var r = s.z < .3 ? 3 : s.z < .6 ? 2 : 1;
            g.fillStyle = s.z < .5 ? '#fff' : i % 5 ? '#9a9ab0' : '#9fd8ff';
            g.fillRect(x | 0, y | 0, r, r);
          } else {
            g.fillStyle = '#39ff14';
            g.fillText(GLYPHS[Math.random() * GLYPHS.length | 0], i * 14, s.y);
            s.y += s.v * dt;
            if (s.y > H + 20) { s.y = -Math.random() * 120; }
          }
        });
      }
      function frame(t) {
        raf = requestAnimationFrame(frame);
        if (t - last < 40) return;
        draw(Math.min(2, (t - last) / 40)); last = t;
      }
      fx = {
        size: size,
        run: function (on) { cancelAnimationFrame(raf); raf = 0; if (on && !still) raf = requestAnimationFrame(frame); },
        end: function () { cancelAnimationFrame(raf); box.remove(); }
      };
      box.addEventListener('click', function () { stopFx(true); });
      size(); fx.run(shown); box.focus({ preventScroll: true });
    }
    function stopFx(refocus) {
      if (!fx) return;
      fx.end(); fx = null;
      if (refocus) (touch() ? log : input).focus({ preventScroll: true });
    }

    /* ---------- events (all on nodes inside el, so they go away with it) ---------- */
    line.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = input.value;
      input.value = '';
      submit(v);
    });
    input.addEventListener('input', function () { tabbed = null; });
    root.addEventListener('keydown', function (e) {
      if (e.isComposing) return;
      var k = e.key, ctrl = e.ctrlKey && !e.altKey && !e.metaKey;
      if (fx) {
        if (/^(Shift|Control|Alt|Meta|AltGraph)$/.test(k)) return;
        e.preventDefault(); e.stopPropagation(); stopFx(true); return;
      }
      if (ctrl && k.toLowerCase() === 'l') { e.preventDefault(); clear(); return; }
      if (ctrl && !e.shiftKey && k.toLowerCase() === 'c') {
        var sel = window.getSelection();
        if ((sel && String(sel)) || input.selectionStart !== input.selectionEnd) return; // let the browser copy
        e.preventDefault();
        print([], [promptText(), input.value + '^C']);
        input.value = ''; hpos = history.length; draft = '';
        if (ask) { ask = null; setChips(); }
        showPrompt(); screen.scrollTop = screen.scrollHeight;
        return;
      }
      if (e.target !== input) {
        // Typing while the output has focus goes to the prompt.
        if (e.target === log && k.length === 1 && k !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) input.focus();
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (k === 'Tab' && !e.shiftKey) { if (complete()) e.preventDefault(); }
      else if (k === 'Escape' && input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; hpos = history.length; }
      else if ((k === 'ArrowUp' || k === 'ArrowDown') && !e.shiftKey) {
        e.preventDefault();
        if (ask) return;
        var to = hpos + (k === 'ArrowUp' ? -1 : 1);
        if (to < 0 || to > history.length) return;
        if (hpos === history.length) draft = input.value;
        hpos = to;
        input.value = hpos === history.length ? draft : history[hpos];
        input.setSelectionRange(input.value.length, input.value.length);
      }
    });
    screen.addEventListener('click', function (e) {
      if (e.target.closest('a,button,input,label')) return;
      var sel = window.getSelection();
      if (sel && String(sel)) return;
      input.focus({ preventScroll: true });
    });

    function resized() { if (fx) fx.size(); }

    print(VER.concat('', 'Type help and press Enter, or pick a command below.'));
    setChips(); showPrompt();
    if (!touch()) input.focus({ preventScroll: true });

    return {
      destroy: function () { stopFx(); dead = true; root.remove(); },
      resize: resized,
      visible: function (v) { shown = !!v; if (fx) fx.run(shown); },
      focus: function () { if (fx) return; (touch() ? log : input).focus({ preventScroll: true }); }
    };
  }

  AK.apps.terminal = {
    id: 'terminal', title: 'MS-DOS Prompt', short: 'MS-DOS',
    icon: '<rect x="1" y="2" width="14" height="12" fill="#c0c0c0"/><rect x="1" y="2" width="14" height="2" fill="#000080"/><rect x="2" y="5" width="12" height="8" fill="#000"/>' +
      '<rect x="3" y="6" width="1" height="1" fill="#39ff14"/><rect x="4" y="7" width="1" height="1" fill="#39ff14"/><rect x="5" y="8" width="1" height="1" fill="#39ff14"/><rect x="4" y="9" width="1" height="1" fill="#39ff14"/><rect x="3" y="10" width="1" height="1" fill="#39ff14"/><rect x="7" y="10" width="4" height="1" fill="#fff"/>',
    width: 700, height: 500,
    mount: mount
  };
})();
