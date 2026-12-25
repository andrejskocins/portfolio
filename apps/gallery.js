/* Picture viewer: real screenshots of the three CS50 Django apps, run locally with demo data */
(function () {
  window.AK = window.AK || {}; AK.apps = AK.apps || {};

  // Resolve images from this script's own address so it works from any page
  var me = document.currentScript && document.currentScript.src;
  var BASE = me ? new URL('img/', me).href : 'apps/img/';
  var GH = 'https://github.com/andrejskocins/';

  // [file, height at 1200 wide, name, caption, alt]
  var SETS = [
    { id: 'auction', tab: 'Auction', repo: 'cs50-project2-commerce', shots: [
      ['auction-listings', 900, 'Active listings', 'The home page lists every auction that is still open, with its picture, current price and date.',
        'Auctions page titled Active Listings with three cards: a teapot at $15, a table radio at $35 and a toy sailing boat at $9.'],
      ['auction-bids', 1200, 'Bids and comments', 'The lower half of a listing. A new bid must beat the highest one so far, and the price moves up to match it. Signed-in users can also comment.',
        'Listing for a demo radio at $35 with three bids so far, a Place Bid button, listing details and two comments.'],
      ['auction-watchlist', 900, 'Watchlist', 'Listings the signed-in user has saved. They are added and removed with a button on each listing page.',
        'Page titled Your watchlist showing two saved listings, a teapot and a table radio.'],
      ['auction-closed', 900, 'Closed auction', 'Only the person who made a listing gets to close it. The highest bidder then sees that they won.',
        'Listing for a demo desk lamp with a banner saying the auction is closed and you won.']
    ] },
    { id: 'mail', tab: 'Mail', repo: 'cs50-project3-mail', shots: [
      ['mail-inbox', 900, 'Inbox', 'Emails load from a JSON API without a page refresh. Unread ones are white, read ones are grey, and the icon on each row archives it.',
        'Inbox with five demo emails, two unread on white and three read on grey, each with a time and an archive button.'],
      ['mail-open', 900, 'Open email', 'Clicking a row shows the full message and marks it as read. The arrow at the top right starts a reply.',
        'Open email about a book club moving to Thursday, with sender, recipients, time, message and a reply button.'],
      ['mail-reply', 900, 'Reply', 'A reply fills in the recipient, adds "Re:" to the subject and quotes the original message.',
        'New Email form with the recipient, a subject starting with Re: and the quoted original message already filled in.'],
      ['mail-compose', 900, 'Compose', 'A new message can go to several people, separated by commas. Mail stays inside the app, so each address must belong to a registered user.',
        'New Email form addressed to two demo users, with a subject and a short message typed in.']
    ] },
    { id: 'social', tab: 'Social', repo: 'cs50-project4-network', shots: [
      ['social-feed', 900, 'All posts', 'Everyone\'s posts, newest first, ten to a page. The box at the top adds a new post.',
        'Network page titled All Posts with a New Post box above posts by demo users.'],
      ['social-profile', 900, 'Profile and follow', 'A profile shows follower and following counts, a follow or unfollow button and that person\'s posts.',
        'Profile of demo_ben with 3 followers, 2 following, an Unfollow button and three posts.'],
      ['social-likes', 900, 'Likes', 'The Following page, which only has posts from people you follow. Clicking a heart likes or unlikes a post and updates the count without a reload.',
        'Posts by demo_ben and demo_cora. Three have a red heart and 3 likes, and one has a pale heart and 1 like.'],
      ['social-edit', 900, 'Edit a post', 'You can edit your own posts in place. The server checks that you are the author before it saves.',
        'Profile of demo_anna with one post open in a text box and a save button in the corner.']
    ] }
  ];

  var CSS = '' +
    '.ak-gallery-root{display:flex;flex-direction:column;height:100%;min-height:430px;padding:8px;font:13px/1.45 Tahoma,Verdana,sans-serif;color:#000}' +
    '.ak-gallery-tabs{display:flex;padding:2px 0 0 4px;flex:none}' +
    '.ak-gallery-tab{min-height:34px;padding:4px 16px;margin:2px 0 0;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 transparent #fff;border-bottom:0;border-radius:3px 3px 0 0;font:inherit;cursor:pointer}' +
    '.ak-gallery-tab[aria-selected=true]{margin:0 -2px -2px;padding-bottom:8px;position:relative;z-index:1;font-weight:700}' +
    '.ak-gallery-tab:focus-visible{outline:1px dotted #000;outline-offset:-6px}' +
    '.ak-gallery-panel{flex:1;min-height:0;display:flex;flex-direction:column;gap:8px;padding:10px;border:2px solid;border-color:#fff #404040 #404040 #fff}' +
    '.ak-gallery-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;flex:none}' +
    '.ak-gallery-bar .btn{padding:4px 12px}' +
    '.ak-gallery-bar .btn[aria-pressed=true]{border-color:#404040 #fff #fff #404040;box-shadow:inset 1px 1px 0 #808080;background:#dcdcdc}' +
    '.ak-gallery-count{padding:0 6px;white-space:nowrap}' +
    '.ak-gallery-git{margin-left:auto}' +
    '.ak-gallery-stage{flex:1;min-height:170px;overflow:hidden;display:flex;background:#808080}' +
    '.ak-gallery-stage:focus-visible{outline:2px solid #000;outline-offset:1px}' +
    '.ak-gallery-stage img{display:block;margin:auto;width:auto;height:auto;max-width:100%;max-height:100%;background:#fff}' +
    '.ak-gallery-stage.ak-gallery-full{overflow:auto}' +
    '.ak-gallery-stage.ak-gallery-full img{max-width:none;max-height:none;flex:none}' +
    '.ak-gallery-err{margin:auto;padding:12px;background:#fff;text-align:center}' +
    '.ak-gallery-cap{flex:none;min-height:3em;margin:0;max-width:75ch}' +
    '.ak-gallery-thumbs{display:flex;gap:6px;flex:none}' +
    '.ak-gallery-thumb{flex:0 1 112px;min-width:0;padding:3px;background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;cursor:pointer}' +
    '.ak-gallery-thumb img{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:cover;object-position:top;background:#fff}' +
    '.ak-gallery-thumb[aria-current=true]{border-color:#404040 #fff #fff #404040;background:var(--title,#000080)}' +
    '.ak-gallery-thumb:focus-visible{outline:2px solid #000;outline-offset:1px}' +
    '.ak-gallery-note{flex:none;margin:0;font-size:12px}' +
    '@media (max-width:480px){.ak-gallery-tab{padding-left:12px;padding-right:12px}.ak-gallery-cap{min-height:6em}.ak-gallery-git{margin-left:0}}';

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (tag === 'button') e.type = 'button';
    return e;
  }

  AK.apps.gallery = {
    id: 'gallery', title: 'CS50_Gallery.exe', short: 'CS50 Gallery',
    icon: '<rect x="1" y="2" width="14" height="12" fill="#000"/><rect x="2" y="3" width="12" height="10" fill="#fff"/><rect x="3" y="4" width="10" height="8" fill="#00a8a8"/><rect x="10" y="5" width="2" height="2" fill="#ffd400"/><path d="M3 12V10h1V9h1V8h2v1h1v1h1V9h2v1h1v1h1v1z" fill="#008000"/>',
    width: 760, height: 640,
    mount: function (el, sys, args) {
      sys = sys || {};
      if (!document.getElementById('ak-gallery-css')) {
        var st = h('style'); st.id = 'ak-gallery-css'; st.textContent = CSS; document.head.append(st);
      }
      var set = SETS[0], at = 0, full = false;

      var root = h('div', 'ak-gallery-root');
      var tabs = h('div', 'ak-gallery-tabs');
      tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'CS50 project');
      var panel = h('div', 'ak-gallery-panel');
      panel.id = 'ak-gallery-panel'; panel.setAttribute('role', 'tabpanel');

      var tabEls = SETS.map(function (s) {
        var b = h('button', 'ak-gallery-tab', s.tab);
        b.id = 'ak-gallery-tab-' + s.id;
        b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', panel.id);
        b.onclick = function () { pick(s, 0); };
        tabs.append(b); return b;
      });

      var bar = h('div', 'ak-gallery-bar');
      var prev = h('button', 'btn', '◄ Previous'), next = h('button', 'btn', 'Next ►');
      var count = h('span', 'ak-gallery-count');
      var zoom = h('button', 'btn', 'Actual size');
      var git = h('button', 'btn ak-gallery-git', 'View code on GitHub');
      bar.append(prev, next, count, zoom, git);

      var stage = h('div', 'sunken ak-gallery-stage');
      stage.tabIndex = 0; stage.setAttribute('role', 'group'); stage.setAttribute('aria-label', 'Screenshot');
      var cap = h('p', 'ak-gallery-cap'); cap.setAttribute('aria-live', 'polite');
      var thumbs = h('div', 'ak-gallery-thumbs');
      thumbs.setAttribute('role', 'group'); thumbs.setAttribute('aria-label', 'All screenshots of this app');
      var note = h('p', 'ak-gallery-note', 'Real screenshots of the apps running locally. The people, items, emails and posts in them are made-up demo data.');
      panel.append(bar, stage, cap, thumbs, note);
      root.append(tabs, panel);
      el.replaceChildren(root);

      function picture(shot, alt, lazy) {
        var i = h('img');
        if (lazy) i.loading = 'lazy';
        i.decoding = 'async'; i.width = 1200; i.height = shot[1]; i.alt = alt;
        i.src = BASE + shot[0] + '.webp';
        return i;
      }

      function show(i) {
        var n = set.shots.length; at = (i + n) % n;
        var s = set.shots[at], img = picture(s, s[4]);
        img.onerror = function () { stage.replaceChildren(h('p', 'ak-gallery-err', 'This picture did not load. ' + s[4])); };
        stage.replaceChildren(img); stage.scrollTop = stage.scrollLeft = 0;
        cap.replaceChildren(h('strong', '', s[2] + '. '), s[3]);
        count.textContent = (at + 1) + ' of ' + n;
        [].forEach.call(thumbs.children, function (t, k) { t.setAttribute('aria-current', k === at ? 'true' : 'false'); });
      }

      function pick(s, i) {
        set = s;
        SETS.forEach(function (x, k) {
          tabEls[k].setAttribute('aria-selected', x === s ? 'true' : 'false');
          tabEls[k].tabIndex = x === s ? 0 : -1;
        });
        panel.setAttribute('aria-labelledby', 'ak-gallery-tab-' + s.id);
        thumbs.replaceChildren.apply(thumbs, s.shots.map(function (shot, k) {
          var b = h('button', 'ak-gallery-thumb');
          b.title = shot[2]; b.setAttribute('aria-label', shot[2]);
          b.append(picture(shot, '', true));
          b.onclick = function () { show(k); };
          return b;
        }));
        show(i);
      }

      function choose(a) {
        var s = a && SETS.filter(function (x) { return x.id === a.project; })[0];
        if (s) pick(s, 0);
        return !!s;
      }

      prev.onclick = function () { show(at - 1); };
      next.onclick = function () { show(at + 1); };
      zoom.onclick = function () {
        full = !full;
        zoom.setAttribute('aria-pressed', String(full));
        stage.classList.toggle('ak-gallery-full', full);
      };
      zoom.setAttribute('aria-pressed', 'false');
      git.onclick = function () {
        var u = GH + set.repo;
        if (typeof sys.url === 'function') sys.url(u); else window.open(u, '_blank', 'noopener');
      };

      root.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        var k = tabEls.indexOf(e.target);
        if (k >= 0) {
          k = (k + d + SETS.length) % SETS.length;
          pick(SETS[k], 0); tabEls[k].focus();
        } else {
          if (full && e.target === stage && stage.scrollWidth > stage.clientWidth) return; // arrows scroll the enlarged picture
          show(at + d);
          if (thumbs.contains(e.target)) thumbs.children[at].focus();
        }
        e.preventDefault();
      });

      if (!choose(args)) pick(SETS[0], 0);

      return {
        destroy: function () { el.replaceChildren(); },
        focus: function () { if (!root.contains(document.activeElement)) stage.focus({ preventScroll: true }); },
        args: function (a) { choose(a); }
      };
    }
  };
})();
