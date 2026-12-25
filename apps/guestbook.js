(function () {
  // Address of the deployed worker, no slash at the end (see guestbook-server/README.md).
  // Empty: the form opens the visitor's email program instead.
  const ENDPOINT = '';

  const EMAIL = 'kocins.andrejs@gmail.com';
  // Keep these in step with guestbook-server/worker.js (its tests check this).
  const MAX_NAME = 40;
  const MAX_MESSAGE = 500;
  const MIN_FILL_MS = 3000;
  const PAGE_SIZE = 10;
  const TIMEOUT_MS = 15000;
  const ANON = 'Anonymous surfer';

  const COLOURS = { k: '#000000', w: '#ffffff', g: '#808080', l: '#c0c0c0', r: '#d10000', y: '#ffd400', o: '#f08000', b: '#2a5bd7', n: '#000080', t: '#008080', e: '#3cb043', p: '#ff8ac0', s: '#ffe0b0' };
  const AVATARS = [
    { id: 'cat', label: 'Cat', art: ['............', '..k......k..', '..kk....kk..', '..kokkkkok..', '..kooooook..', '.kokkookkok.', '.kokkookkok.', '.kooooooook.', '.koowppwook.', '.koowwwwook.', '..kkkkkkkk..', '............'] },
    { id: 'robot', label: 'Robot', art: ['.....rr.....', '.....kk.....', '..kkkkkkkk..', '..kllllllk..', '.kklyllylkk.', '.kklyllylkk.', '..kllllllk..', '..klkkkklk..', '..kllllllk..', '..kkkkkkkk..', '....kggk....', '...kkkkkk...'] },
    { id: 'ghost', label: 'Ghost', art: ['............', '....kkkk....', '..kkwwwwkk..', '..kwwwwwwk..', '.kwkkwwkkwk.', '.kwkkwwkkwk.', '.kwwwwwwwwk.', '.kwwwkkwwwk.', '.kwwwwwwwwk.', '.kwwwwwwwwk.', '.kwkkwwkkwk.', '.kk..kk..kk.'] },
    { id: 'alien', label: 'Alien', art: ['..k......k..', '...k....k...', '...kkkkkk...', '..keeeeeek..', '.keeeeeeeek.', '.kekkeekkek.', '.kekkeekkek.', '.keeeeeeeek.', '..keeeeeek..', '..keekkeek..', '...keeeek...', '....kkkk....'] },
    { id: 'computer', label: 'Computer', art: ['.kkkkkkkkkk.', '.kllllllllk.', '.klttttttlk.', '.kltwttwtlk.', '.klttttttlk.', '.kltwwwwtlk.', '.klttttttlk.', '.kllllllelk.', '.kkkkkkkkkk.', '....kggk....', '..kkkkkkkk..', '............'] },
    { id: 'floppy', label: 'Floppy disk', art: ['............', '.kkkkkkkkkk.', '.kbllllkgbk.', '.kbllllkgbk.', '.kbllllllbk.', '.kbbbbbbbbk.', '.kbwwwwwwbk.', '.kbwrrrrwbk.', '.kbwwwwwwbk.', '.kbwrrrwwbk.', '.kkkkkkkkkk.', '............'] },
    { id: 'mushroom', label: 'Mushroom', art: ['............', '....kkkk....', '..kkrrrrkk..', '.krwwrrrrrk.', '.krwwrrwwrk.', 'krrrrrrwwrrk', 'krrwwrrrrrrk', 'kkkkkkkkkkkk', '..kskssksk..', '..kssssssk..', '...kkkkkk...', '............'] },
    { id: 'duck', label: 'Rubber duck', art: ['............', '....kkkk....', '...kyyyyk...', '...kykyyk...', '.kkkyyyyk...', '.kooyyyyk..k', '..kkyyyykkyk', '...kyyyyyyyk', '..kyyyooyyyk', '..kyyyyyyyyk', '...kyyyyyyk.', '....kkkkkk..'] }
  ];

  const CSS = `
.ak-guestbook-root{container-type:inline-size;min-height:100%;padding:10px;display:flex;flex-direction:column}
.ak-guestbook-root [hidden]{display:none!important}
.ak-guestbook-cols{display:flex;flex-direction:column;gap:14px;flex:1;min-height:0}
.ak-guestbook-list,.ak-guestbook-form{min-width:0;display:flex;flex-direction:column;gap:8px}
.ak-guestbook-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px;min-height:32px}
.ak-guestbook-h{margin:0;font-family:VT323,"Lucida Console",monospace;font-weight:400;font-size:26px;line-height:1}
.ak-guestbook-scroll{padding:8px;display:flex;flex-direction:column;gap:8px;min-height:120px}
.ak-guestbook-cards{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.ak-guestbook-card{display:flex;gap:10px;align-items:flex-start;padding:8px;background:#ffffe1;border:1px solid #808080;box-shadow:2px 2px 0 #c0c0c0}
.ak-guestbook-pic{flex:none;width:48px;height:48px;padding:2px;background:#fff;border:1px solid #808080;display:grid;place-items:center}
.ak-guestbook-pic svg,.ak-guestbook-opt svg{display:block;width:100%;height:100%}
.ak-guestbook-text{flex:1;min-width:0}
.ak-guestbook-meta{display:flex;flex-wrap:wrap;gap:0 10px;justify-content:space-between;align-items:baseline}
.ak-guestbook-name{font-weight:700;overflow-wrap:anywhere;min-width:0}
.ak-guestbook-date{font-size:12px;color:#404040}
.ak-guestbook-msg{margin:3px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}
.ak-guestbook-state{margin:auto;padding:16px 8px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px}
.ak-guestbook-state p{margin:0;max-width:38ch}
.ak-guestbook-bar{width:160px;height:18px;padding:2px;overflow:hidden}
.ak-guestbook-bar i{display:block;width:40%;height:100%;background:repeating-linear-gradient(90deg,var(--title,#000080) 0 10px,transparent 10px 12px);animation:ak-guestbook-slide 1.4s steps(12) infinite}
@keyframes ak-guestbook-slide{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
.ak-guestbook-more{align-self:center}
.ak-guestbook-fields{display:flex;flex-direction:column;gap:6px}
.ak-guestbook-fields>label{margin-top:4px}
.ak-guestbook-in{width:100%;padding:6px;font:13px Tahoma,Verdana,sans-serif;color:#000;min-height:34px;border-radius:0}
textarea.ak-guestbook-in{resize:vertical;min-height:84px;display:block}
.ak-guestbook-in:focus-visible{outline:2px solid var(--title,#000080);outline-offset:0}
.ak-guestbook-in[aria-invalid=true]{outline:2px solid #b00000}
.ak-guestbook-row{display:flex;flex-wrap:wrap;gap:2px 10px;justify-content:space-between;font-size:12px}
.ak-guestbook-err{color:#8b0000;font-weight:700}
.ak-guestbook-pics{border:0;padding:0;margin:4px 0 0;min-width:0}
.ak-guestbook-pics legend{padding:0;margin-bottom:4px}
.ak-guestbook-grid{display:grid;grid-template-columns:repeat(8,minmax(32px,1fr));gap:4px;max-width:380px}
.ak-guestbook-opt{position:relative;display:block;height:42px;padding:3px;background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;cursor:pointer}
.ak-guestbook-opt input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.ak-guestbook-opt:has(input:checked){background:#fff;border-color:#404040 #fff #fff #404040;box-shadow:0 0 0 2px var(--title,#000080)}
.ak-guestbook-opt:has(input:focus-visible){outline:2px dotted #000;outline-offset:2px}
.ak-guestbook-trap{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.ak-guestbook-note{margin:0;font-size:12px;color:#303030}
.ak-guestbook-alert{padding:8px;background:#ffffe1;border:1px solid #8b0000}
.ak-guestbook-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.ak-guestbook-actions .btn,.ak-guestbook-strong{font-weight:700}
.ak-guestbook-root .btn[aria-disabled=true]{color:#505050;cursor:default}
.ak-guestbook-done{padding:16px;display:flex;flex-direction:column;align-items:flex-start;gap:10px}
.ak-guestbook-done:focus{outline:none}
.ak-guestbook-done p{margin:0}
.ak-guestbook-mail{max-width:560px;width:100%;margin:0 auto}
@container (min-width:620px){
.ak-guestbook-cols{flex-direction:row}
.ak-guestbook-list{flex:1 1 0}
.ak-guestbook-form{flex:0 0 min(46%,360px)}
.ak-guestbook-scroll{flex:1 1 0;overflow:auto;min-height:260px}
.ak-guestbook-jump{display:none}
}
@media (prefers-reduced-motion:reduce){.ak-guestbook-bar i{animation:none;width:100%}}
`;

  const h = (tag, props, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    el.append(...kids.filter(Boolean));
    return el;
  };

  function drawAvatar(id) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 12 12');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('aria-hidden', 'true');
    const rect = (x, y, w, fill) => {
      const r = document.createElementNS(ns, 'rect');
      for (const [k, v] of Object.entries({ x, y, width: w, height: 1, fill })) r.setAttribute(k, v);
      svg.append(r);
    };
    const a = AVATARS.find((x) => x.id === id);
    if (!a) return svg;
    a.art.forEach((row, y) => {
      for (let x = 0; x < 12;) {
        let end = x + 1;
        while (end < 12 && row[end] === row[x]) end++;
        if (COLOURS[row[x]]) rect(x, y, end - x, COLOURS[row[x]]);
        x = end;
      }
    });
    return svg;
  }

  function dateEl(ms) {
    const d = new Date(ms);
    const t = h('time', { class: 'ak-guestbook-date' });
    if (isNaN(d)) return t;
    t.dateTime = d.toISOString();
    t.textContent = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return t;
  }

  // Visitors' words only ever reach the page through textContent.
  function card(tag, e) {
    const pic = h('div', { class: 'ak-guestbook-pic' });
    if (e.avatar) pic.append(drawAvatar(e.avatar));
    return h(tag, { class: 'ak-guestbook-card' }, pic,
      h('div', { class: 'ak-guestbook-text' },
        h('div', { class: 'ak-guestbook-meta' }, h('span', { class: 'ak-guestbook-name', text: String(e.name) }), dateEl(e.created_at)),
        h('p', { class: 'ak-guestbook-msg', text: String(e.message) })));
  }

  let uid = 0;

  /* ---------- no backend: write an email ---------- */

  function mountMail(root) {
    const n = ++uid;
    const name = h('input', { class: 'sunken ak-guestbook-in', id: `ak-gb-name-${n}`, maxlength: MAX_NAME, placeholder: ANON, autocomplete: 'nickname' });
    const msg = h('textarea', { class: 'sunken ak-guestbook-in', id: `ak-gb-msg-${n}`, rows: 6, placeholder: 'Cool site!!1' });
    const send = h('a', { class: 'btn ak-guestbook-strong', text: 'Write the email' });
    const sync = () => {
      send.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Guestbook entry from ' + (name.value.trim() || 'a visitor'))}&body=${encodeURIComponent(msg.value.replace(/\n/g, '\r\n'))}`;
    };
    name.addEventListener('input', sync);
    msg.addEventListener('input', sync);
    sync();
    root.append(h('div', { class: 'ak-guestbook-form ak-guestbook-mail' },
      h('h3', { class: 'ak-guestbook-h', text: 'Sign my guestbook' }),
      h('p', { class: 'ak-guestbook-note', text: 'There is no public list of entries yet, so this reaches me by email.' }),
      h('div', { class: 'ak-guestbook-fields' },
        h('label', { for: name.id, text: 'Your name' }), name,
        h('label', { for: msg.id, text: 'Message' }), msg),
      h('div', { class: 'ak-guestbook-actions' }, send),
      h('p', { class: 'ak-guestbook-note' }, 'The button opens your email program with this message filled in. Nothing is sent until you send it there. No email program? Write to ',
        h('a', { href: 'mailto:' + EMAIL, text: EMAIL }), '.')));
    return { destroy() {}, focus() { name.focus({ preventScroll: true }); } };
  }

  /* ---------- with a backend ---------- */

  function mountLive(root, sys) {
    const n = ++uid;
    const play = (s) => { try { sys.play(s); } catch (e) { /* sound is optional */ } };
    const calls = new Set();
    let dead = false;
    let next = null;
    let token = null;
    let tokenAt = 0;
    let loading = false;
    let sending = false;
    let waitTimer = 0;
    let wake = null;

    async function api(path, options) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
      calls.add(ctl);
      try {
        const res = await fetch(ENDPOINT + path, { ...options, signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        const data = await res.json();
        if (!res.ok) throw Object.assign(new Error('api'), { info: (data && data.error) || {} });
        return data;
      } finally {
        clearTimeout(timer);
        calls.delete(ctl);
      }
    }

    async function fetchPage(before, limit) {
      const data = await api(`/entries?limit=${limit}${before ? '&before=' + before : ''}`);
      if (!Array.isArray(data.entries)) throw new Error('bad reply');
      token = data.token;
      tokenAt = Date.now();
      return data;
    }

    /* entries */
    const cards = h('ul', { class: 'ak-guestbook-cards', 'aria-label': 'Guestbook entries' });
    const state = h('div', { class: 'ak-guestbook-state', role: 'status' });
    const more = h('button', { class: 'btn ak-guestbook-more', type: 'button', text: 'Show older entries', hidden: true });
    const refresh = h('button', { class: 'btn', type: 'button', text: 'Refresh' });
    const jump = h('button', { class: 'btn ak-guestbook-jump ak-guestbook-strong', type: 'button', text: 'Sign it' });
    const scroll = h('div', { class: 'sunken ak-guestbook-scroll', tabindex: 0, role: 'region', 'aria-label': 'Entries' }, cards, state, more);

    function showState(kind, retry) {
      state.replaceChildren();
      state.hidden = !kind;
      if (kind === 'loading') {
        state.append(h('div', { class: 'sunken ak-guestbook-bar', 'aria-hidden': 'true' }, h('i')), h('p', { text: 'Loading entries...' }));
      } else if (kind === 'empty') {
        state.append(h('p', { text: 'No entries yet. Yours could be the first.' }));
      } else if (kind === 'error') {
        const b = h('button', { class: 'btn', type: 'button', text: 'Try again' });
        b.addEventListener('click', () => { retry(); scroll.focus({ preventScroll: true }); });
        state.append(h('p', { text: 'The entries could not be loaded. The guestbook may be offline, or your connection dropped.' }), b);
      }
    }

    async function load(older) {
      if (loading) return;
      loading = true;
      more.hidden = true;
      if (!older) cards.replaceChildren();
      showState('loading');
      try {
        const data = await fetchPage(older ? next : null, PAGE_SIZE);
        if (dead) return;
        const added = data.entries.map((e) => card('li', e));
        cards.append(...added);
        next = data.next;
        more.hidden = !next;
        showState(cards.children.length ? null : 'empty');
        if (older && added[0]) { added[0].tabIndex = -1; added[0].focus(); }
      } catch (e) {
        if (dead) return;
        showState('error', () => load(older));
      } finally {
        loading = false;
      }
    }
    more.addEventListener('click', () => load(true));
    refresh.addEventListener('click', () => load(false));

    /* form */
    const name = h('input', { class: 'sunken ak-guestbook-in', id: `ak-gb-name-${n}`, maxlength: MAX_NAME, placeholder: ANON, autocomplete: 'nickname' });
    const msg = h('textarea', { class: 'sunken ak-guestbook-in', id: `ak-gb-msg-${n}`, rows: 4, maxlength: MAX_MESSAGE, required: true, placeholder: 'Cool site!!1', 'aria-describedby': `ak-gb-err-${n} ak-gb-count-${n}` });
    const err = h('span', { class: 'ak-guestbook-err', id: `ak-gb-err-${n}`, role: 'alert' });
    const count = h('span', { id: `ak-gb-count-${n}` });
    const trap = h('input', { id: `ak-gb-trap-${n}`, tabindex: -1, autocomplete: 'off' });
    const alertBox = h('div', { class: 'ak-guestbook-alert', role: 'alert', hidden: true });
    const send = h('button', { class: 'btn', type: 'submit', text: 'Sign the guestbook' });
    const preview = h('div');
    const grid = h('div', { class: 'ak-guestbook-grid' });
    AVATARS.forEach((a, i) => {
      const input = h('input', { type: 'radio', name: `ak-gb-pic-${n}`, value: a.id, 'aria-label': a.label, checked: i === 0 });
      grid.append(h('label', { class: 'ak-guestbook-opt', title: a.label }, input, drawAvatar(a.id)));
    });
    const form = h('form', { class: 'ak-guestbook-fields', novalidate: true },
      h('label', { for: name.id, text: 'Your name (optional)' }), name,
      h('label', { for: msg.id, text: 'Message' }), msg,
      h('div', { class: 'ak-guestbook-row' }, err, count),
      h('fieldset', { class: 'ak-guestbook-pics' }, h('legend', { text: 'Your picture' }), grid),
      h('div', { class: 'ak-guestbook-trap', 'aria-hidden': 'true' }, h('label', { for: trap.id, text: 'Leave this empty' }), trap),
      h('span', { text: 'Preview' }), preview,
      alertBox,
      h('div', { class: 'ak-guestbook-actions' }, send),
      h('p', { class: 'ak-guestbook-note', text: 'Your name, message and picture become public once approved; a scrambled form of your IP address is kept for up to two hours to stop spam.' }));
    const done = h('div', { class: 'sunken ak-guestbook-done', tabindex: -1, hidden: true });

    const picked = () => (grid.querySelector('input:checked') || {}).value || null;
    function sync() {
      count.textContent = `${msg.value.length} of ${MAX_MESSAGE} characters`;
      preview.replaceChildren(card('div', { name: name.value.trim() || ANON, message: msg.value.trim() || 'Your message shows up here.', avatar: picked(), created_at: Date.now() }));
    }
    function fieldError(field, text) {
      (field === 'name' ? name : msg).setAttribute('aria-invalid', 'true');
      err.textContent = text;
      (field === 'name' ? name : msg).focus();
    }
    function clearErrors() {
      name.removeAttribute('aria-invalid');
      msg.removeAttribute('aria-invalid');
      err.textContent = '';
      alertBox.hidden = true;
      alertBox.textContent = '';
    }
    form.addEventListener('input', () => { clearErrors(); sync(); });

    function setSending(on) {
      sending = on;
      send.setAttribute('aria-disabled', String(on));
      send.textContent = on ? 'Sending...' : 'Sign the guestbook';
    }

    function explain(info) {
      switch (info && info.code) {
        case 'links': return info.field === 'name' ? 'Names cannot contain links.' : 'Please use one link at most.';
        case 'rate_limited': return `You have signed a few times already. Try again in about ${Number(info.retryMinutes) || 60} minutes.`;
        case 'spam': return 'The spam check stopped this entry. If your browser fills in forms by itself, turn that off here and try again.';
        case 'queue_full': return 'Too many entries are waiting for approval right now. Please try again another day.';
        case 'invalid': return info.field === 'message' ? 'Please check your message.' : 'Please check your entry.';
        default: return 'Your entry was not saved. Check your connection and try again. Your text is still here.';
      }
    }

    // The server refuses forms sent within three seconds of the token being issued.
    async function readyToken() {
      if (!token) await fetchPage(null, 1);
      const wait = tokenAt + MIN_FILL_MS + 300 - Date.now();
      if (wait > 0) await new Promise((ok) => { wake = ok; waitTimer = setTimeout(ok, wait); });
    }

    async function submit() {
      const body = { name: name.value.trim(), message: msg.value.trim(), avatar: picked(), trap: trap.value };
      for (let attempt = 0; ; attempt++) {
        await readyToken();
        if (dead) return null;
        try {
          return await api('/entries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, token }) });
        } catch (e) {
          const code = e.info && e.info.code;
          if (attempt || (code !== 'form_expired' && code !== 'too_fast')) throw e;
          token = null; // the window was open for a day: get a fresh token and try once more
        }
      }
    }

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (sending) return;
      clearErrors();
      if (!msg.value.trim()) { fieldError('message', 'Write a message first.'); play('error'); return; }
      setSending(true);
      try {
        const res = await submit();
        if (dead) return;
        const held = res.status !== 'approved';
        const again = h('button', { class: 'btn', type: 'button', text: 'Write another' });
        again.addEventListener('click', () => { done.hidden = true; form.hidden = false; msg.focus(); });
        done.replaceChildren(
          h('p', { class: 'ak-guestbook-strong', text: held ? 'Thanks! Your entry is held for approval.' : 'Thanks! Your entry is in the guestbook.' }),
          held && h('p', { text: 'I read each entry before it goes public, so it will not show in the list yet.' }),
          again);
        msg.value = '';
        sync();
        form.hidden = true;
        done.hidden = false;
        done.focus();
        play('ding');
        if (!held) load(false);
      } catch (e) {
        if (dead) return;
        play('error');
        const info = e.info;
        if (info && (info.field === 'name' || info.field === 'message')) fieldError(info.field, explain(info));
        else { alertBox.textContent = explain(info); alertBox.hidden = false; }
      } finally {
        if (!dead) setSending(false);
      }
    });

    const formBox = h('div', { class: 'ak-guestbook-form' }, h('h3', { class: 'ak-guestbook-h', text: 'Sign my guestbook' }), form, done);
    jump.addEventListener('click', () => {
      const body = root.parentElement; // scroll the window only, never the desktop behind it
      body.scrollTop += formBox.getBoundingClientRect().top - body.getBoundingClientRect().top - 10;
      (form.hidden ? done : name).focus({ preventScroll: true });
    });
    root.append(h('div', { class: 'ak-guestbook-cols' },
      h('div', { class: 'ak-guestbook-list' },
        h('div', { class: 'ak-guestbook-head' }, h('h3', { class: 'ak-guestbook-h', text: 'Entries' }), h('div', { class: 'ak-guestbook-actions' }, jump, refresh)), scroll),
      formBox));
    sync();
    load(false);

    return {
      destroy() {
        dead = true;
        clearTimeout(waitTimer);
        if (wake) wake();
        calls.forEach((c) => c.abort());
      },
      focus() { scroll.focus({ preventScroll: true }); }
    };
  }

  window.AK = window.AK || {};
  AK.apps = AK.apps || {};
  AK.apps.guestbook = {
    id: 'guestbook',
    title: 'Guestbook.exe',
    short: 'Guestbook',
    icon: '<rect x="2" y="2" width="12" height="12" fill="#800000"/><rect x="4" y="2" width="10" height="11" fill="#fff"/><rect x="2" y="2" width="1" height="12" fill="#400000"/><rect x="6" y="5" width="6" height="1" fill="#000080"/><rect x="6" y="7" width="6" height="1" fill="#000080"/><rect x="6" y="9" width="3" height="1" fill="#000080"/><rect x="12" y="8" width="2" height="2" fill="#ffd400"/><rect x="11" y="9" width="2" height="2" fill="#ffd400"/><rect x="10" y="10" width="2" height="2" fill="#ffd400"/><rect x="9" y="12" width="1" height="1" fill="#000"/>',
    width: ENDPOINT ? 780 : 460,
    height: ENDPOINT ? 640 : 430,
    mount(el, sys) {
      if (!document.getElementById('ak-guestbook-css')) document.head.append(h('style', { id: 'ak-guestbook-css', text: CSS }));
      const root = h('div', { class: 'ak-guestbook-root' });
      el.append(root);
      const app = ENDPOINT ? mountLive(root, sys || {}) : mountMail(root);
      return { focus: app.focus, destroy() { app.destroy(); root.remove(); } };
    }
  };
})();
