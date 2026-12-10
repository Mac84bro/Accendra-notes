/* Accendra Notes — notebook UI. Runs inside the Android WebView; the native side is window.Android. */
(function () {
  'use strict';

  // ---------- native bridge (with a browser fallback for testing) ----------
  var WEB = !window.Android && !!window.WebBridge;   // iPhone / web test edition
  var N = window.Android || window.WebBridge || (function () {
    var vk = null;
    return {
      load: function () { return localStorage.getItem('acc') || ''; },
      save: function (s) { localStorage.setItem('acc', s); return true; },
      version: function () { return '0.1.0|1'; },
      signatureInfo: function () { return JSON.stringify({ sha256: 'AA:BB (browser preview)', subject: 'CN=Accendra Health', validFrom: '-', validTo: '-', algorithm: '-' }); },
      readAsset: function () { return JSON.stringify({ alias: 'accendra', password: 'preview', privateKeyPem: '-----BEGIN PRIVATE KEY-----\n(preview)\n-----END PRIVATE KEY-----', certificatePem: '', keystoreP12Base64: '' }); },
      vaultCreate: function (p) { vk = p; return true; },
      vaultUnlock: function (p, b) { var o = JSON.parse(b); return o.pin === p ? o.ct : null; },
      vaultSeal: function (s) { return vk ? JSON.stringify({ pin: vk, ct: s }) : ''; },
      vaultLock: function () { vk = null; },
      open: function (u) { console.log('open', u); },
      share: function (t, x) { console.log('share', t, x); },
      copy: function () {},
      toast: function () {},
      secureScreen: function () {},
      scheduleAlarm: function (id, w, t) { console.log('schedule', id, new Date(+w).toString(), t); return 'ok'; },
      cancelAlarm: function (id) { console.log('cancel', id); },
      dismissAlarm: function () {},
      notifStatus: function () { return 'granted'; },
      requestNotifications: function () {}
    };
  })();

  // ---------- helpers ----------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function fmtDate(t) { var d = new Date(t); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); }
  function textOf(html) { var d = document.createElement('div'); d.innerHTML = (html || '').replace(/<br\s*\/?>|<\/div>|<\/li>/gi, ' $&'); return (d.textContent || '').replace(/\s+/g, ' ').trim(); }

  var ICONS = {
    book: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h11"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    contacts: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    caret: '<path d="m7 10 5 5 5-5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
    highlight: '<path d="m9 11-5 5v4h4l5-5"/><path d="m13 7 4 4"/><path d="M14.5 5.5 18.5 9.5 12 16 8 12z"/>',
    bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z"/><path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    check: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    msg: '<path d="M4 5h16v11H9l-5 4z"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
    page: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V10a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    tick: '<path d="m5 12 5 5 9-10"/>',
    alarm: '<circle cx="12" cy="13" r="7"/><path d="M12 10v3l2 1.5M5 4 2.5 6.5M19 4l2.5 2.5"/>',
    back: '<path d="m15 6-6 6 6 6"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    insert: '<path d="M12 5v10M7 10l5 5 5-5M5 20h14"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>',
    speaker: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'
  };
  function ic(n) { return '<svg viewBox="0 0 24 24">' + (ICONS[n] || '') + '</svg>'; }
  function hydrateIcons(root) { $$('[data-icon]', root).forEach(function (el) { el.insertAdjacentHTML('afterbegin', ic(el.getAttribute('data-icon'))); el.removeAttribute('data-icon'); }); }

  var toastT;
  window.__toast = function (m) { toast(m); };
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2000); }

  // ---------- data ----------
  var TAB_COLORS = ['#14285f', '#f06414', '#2e7d6b', '#7b3fa0', '#c62828', '#1565c0', '#8d6e00', '#455a64'];
  var DEFAULT_PROFILE = [
    ['Full name', ''], ['Date of birth', ''], ['Phone', ''], ['Email', ''], ['Address', ''],
    ['Insurance provider', ''], ['Member ID', ''], ['Primary doctor', ''], ['Emergency contact', ''], ['Allergies', '']
  ];
  var D, priv = null; // priv: array of private pages when unlocked
  var PRIVATE = 'private';

  function freshData() {
    var t = Date.now();
    return {
      schema: 1,
      tabs: [
        { id: 'notes', name: 'Notes', color: TAB_COLORS[0] },
        { id: 'todo', name: 'To-Do', color: TAB_COLORS[1], kind: 'todo' },
        { id: 'health', name: 'Health', color: TAB_COLORS[2] }
      ],
      pages: [{ id: uid(), tabId: 'notes', title: 'Welcome to Accendra Notes', html: 'Swipe up on the page to flip forward, swipe down to flip back.<br>Tap the margin (left of the red line) to stamp the time. Double-tap it to type your own stamp. Hold it for more stamps.<br>Hold a tab on the right to rename it, change it to a To-Do list, or delete it.<br>Tap a tab on the right to change sections.<br>Select words and tap the highlighter to mark them.<br>The ribbon at the top right bookmarks a page.', labels: ['Getting started'], bookmarked: false, created: t, updated: t }],
      contacts: [],
      profile: DEFAULT_PROFILE.map(function (p) { return { id: uid(), label: p[0], value: p[1] }; }),
      vault: '',           // encrypted private pages
      hiColor: '#fff176',
      lastTab: 'notes',
      lastIndex: {}
    };
  }
  function load() {
    var raw = N.load();
    try { D = raw ? JSON.parse(raw) : freshData(); } catch (e) { D = freshData(); }
    if (!D.tabs || !D.tabs.length) D = freshData();
    D.lastIndex = D.lastIndex || {};
    D.tabs.forEach(function (t) { if (!t.kind) t.kind = t.id === 'todo' ? 'todo' : 'notes'; });
    if (!D.categories) D.categories = [
      { id: 'branch', name: 'Branch', color: '#14285f' }, { id: 'hospital', name: 'Hospital', color: '#c62828' },
      { id: 'patients', name: 'Patients', color: '#2e7d6b' }, { id: 'coworkers', name: 'Co-workers', color: '#f06414' }];
    D.alarms = D.alarms || [];
  }
  var saveT;
  function save(now) {
    clearTimeout(saveT);
    if (!now) { saveT = setTimeout(function () { save(true); }, 500); return; }
    if (priv) { var sealed = N.vaultSeal(JSON.stringify(priv)); if (sealed) D.vault = sealed; }
    if (!N.save(JSON.stringify(D))) toast('Could not save!');
  }

  function tabById(id) { if (id === PRIVATE) return { id: PRIVATE, name: 'Private', color: '#3b3f4a' }; return D.tabs.filter(function (t) { return t.id === id; })[0]; }
  function pagesOf(tabId) { if (tabId === PRIVATE) return priv || []; return D.pages.filter(function (p) { return p.tabId === tabId; }); }
  function allPages() { return D.pages.concat(priv || []); }
  function findPage(id) { return allPages().filter(function (p) { return p.id === id; })[0]; }
  function isoDate(t) { var d = new Date(t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function parseIso(s) { var a = s.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function longDate(iso) { return parseIso(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }); }
  function addDays(iso, n) { var d = parseIso(iso); d.setDate(d.getDate() + n); return isoDate(d); }
  function tabKind(tabId) { var t = tabById(tabId); return t && t.kind === 'todo' ? 'todo' : 'notes'; }
  function newItem(html) { return { id: uid(), state: 0, html: html || '' }; }
  // make a page fit the style of its tab (a tab can be switched between Notes and To-Do)
  function shapePage(p) {
    if (tabKind(p.tabId) === 'todo') {
      if (!p.items || !p.items.length) { p.items = [newItem(textOf(p.html) ? p.html : '')]; p.html = ''; }
      if (!p.date) p.date = isoDate(p.created);
    } else if (p.items && p.items.length) {
      var txt = p.items.filter(function (i) { return textOf(i.html) || /<img/.test(i.html); })
        .map(function (i) { return (['☐ ', '☑ ', '☒ '][i.state] || '') + i.html; }).join('<br>');
      p.html = (p.html ? p.html + '<br>' : '') + txt; delete p.items;
    }
    return p;
  }
  function pageText(p) { return textOf(p.html) + ' ' + (p.items || []).map(function (i) { return textOf(i.html); }).join(' '); }
  function displayTitle(p) { return p.title || (p.items ? 'To-Do · ' + parseIso(p.date || isoDate(p.created)).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : 'Untitled page'); }
  function newPage(tabId) {
    var t = Date.now();
    var p = { id: uid(), tabId: tabId, title: '', html: '', labels: [], bookmarked: false, created: t, updated: t };
    if (tabKind(tabId) === 'todo') { p.items = [newItem()]; p.date = isoDate(t); }
    if (tabId === PRIVATE) priv.push(p); else D.pages.push(p);
    return p;
  }
  function isBlank(p) { return !p.title && !pageText(p).trim() && !/<img/.test(p.html || '') && !(p.items || []).some(function (i) { return i.state || /<img/.test(i.html); }) && !(p.labels || []).length && !(p.marks || []).length; }

  // ---------- state ----------
  var cur = { tab: 'notes', i: 0 };
  function curPages() { return pagesOf(cur.tab); }
  function curPage() { return curPages()[cur.i]; }

  // ---------- rendering ----------
  var stage, pageEl;
  function pageHTML(p, idx, total) {
    var tab = tabById(p.tabId) || {};
    var chips = (p.labels || []).map(function (l) { return '<span class="chip lab" data-label="' + esc(l) + '">' + esc(l) + '</span>'; }).join('');
    shapePage(p);
    if (p.items) {
      return '<div class="page-head todo-head"><div class="todo-date">' + esc(longDate(p.date)) + '<input type="date" class="date-in" value="' + p.date + '"></div>' +
        '<button class="ribbon' + (p.bookmarked ? ' on' : '') + '" aria-label="Bookmark">' + ic('bookmark') + '</button></div>' +
        '<div class="page-meta"><button class="repeat" data-repeat="1">' + ic('repeat') + 'Repeat tomorrow</button>' + chips + '<span class="chip add" data-addlabel="1">+ label</span></div>' +
        '<div class="scroller"><div class="paper"><div class="items">' + p.items.map(itemHTML).join('') + '</div>' +
        '<div class="todo-add"><button class="tplus" data-add="end" aria-label="New box">' + ic('plus') + '</button><span>New box</span></div></div></div>' +
        '<div class="page-foot">' + esc(tab.name || '') + ' · page ' + (idx + 1) + ' of ' + total + '</div><div class="shade"></div>';
    }
    return '<div class="page-head"><div class="title" contenteditable="plaintext-only" spellcheck="false">' + esc(p.title) + '</div>' +
      '<button class="ribbon' + (p.bookmarked ? ' on' : '') + '" aria-label="Bookmark">' + ic('bookmark') + '</button></div>' +
      '<div class="page-meta"><span>' + fmtDate(p.created) + '</span>' + chips + '<span class="chip add" data-addlabel="1">+ label</span></div>' +
      '<div class="scroller"><div class="paper"><div class="margin-col">' + marksHTML(p) + '</div>' +
      '<div class="body" contenteditable="true" data-ph="Start writing…">' + (p.html || '') + '</div></div></div>' +
      '<div class="page-foot">' + esc(tab.name || '') + ' · page ' + (idx + 1) + ' of ' + total + '</div><div class="shade"></div>';
  }
  // Shrink the title until it fits on one line; if it is still too long, let it wrap onto a second line.
  function fitTitle(el) {
    if (!el) return;
    el.classList.remove('wrap');
    var size = 20;
    el.style.fontSize = size + 'px';
    while (el.scrollWidth > el.clientWidth + 1 && size > 14) { size -= 1; el.style.fontSize = size + 'px'; }
    if (el.scrollWidth > el.clientWidth + 1) el.classList.add('wrap');
  }
  var TBOX = ['', 'tick', 'x'];
  function fmtTime(hm) { var a = hm.split(':'); var d = new Date(2000, 0, 1, +a[0], +a[1]); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
  function itemHTML(it) {
    return '<div class="ti s' + it.state + (it.time ? ' timed' : '') + '" data-id="' + it.id + '"' + (it.time ? ' data-time="' + it.time + '"' : '') + '><button class="tplus" data-add="after" aria-label="Insert a box below">' + ic('plus') + '</button>' +
      '<button class="tbox s' + it.state + '" aria-label="Check">' + (TBOX[it.state] ? ic(TBOX[it.state]) : '') + '</button>' +
      '<div class="ti-text" contenteditable="true">' + (it.html || '') + '</div>' +
      '<button class="ttime' + (it.time ? ' on' : '') + '" aria-label="Set a time">' + ic('alarm') + (it.time ? esc(fmtTime(it.time)) : '') + '</button></div>';
  }
  function marksHTML(p) {
    return (p.marks || []).map(function (m) {
      return '<div class="mark ' + (m.cls || '') + '" data-line="' + m.line + '" style="top:' + (m.line * 30 + 3) + 'px;font-size:' + (m.fs || 11) + 'px">' + esc(m.text) + '</div>';
    }).join('');
  }
  function makePageEl(p, idx, total) {
    var el = document.createElement('div');
    el.className = 'page' + (p.tabId === PRIVATE ? ' private' : '');
    el.dataset.id = p.id;
    el.innerHTML = pageHTML(p, idx, total);
    return el;
  }
  function renderPage() {
    var ps = curPages();
    if (!ps.length) newPage(cur.tab), ps = curPages();
    if (cur.i >= ps.length) cur.i = ps.length - 1;
    if (cur.i < 0) cur.i = 0;
    stage.innerHTML = '';
    pageEl = makePageEl(ps[cur.i], cur.i, ps.length);
    stage.appendChild(pageEl);
    refreshTags(pageEl);
    fitTitle($('.title', pageEl) || $('.todo-date', pageEl));
    D.lastTab = cur.tab; D.lastIndex[cur.tab] = cur.i;
    renderTopbar();
  }
  function renderTopbar() {
    var t = tabById(cur.tab);
    $('#tabTitle').textContent = t ? t.name : '';
    $('#btnLock').classList.toggle('show', cur.tab === PRIVATE && !!priv);
    $('#pad').style.background = t ? t.color : '';
  }
  function renderTabs() {
    var h = D.tabs.map(function (t) {
      return '<button class="tab' + (t.id === cur.tab ? ' on' : '') + '" data-tab="' + t.id + '" style="background:' + t.color + '">' + esc(t.name) + '</button>';
    }).join('');
    if (!D.privateHidden) h += '<button class="tab' + (cur.tab === PRIVATE ? ' on' : '') + '" data-tab="' + PRIVATE + '" style="background:#3b3f4a">' + ic(priv ? 'unlock' : 'lock') + 'Private</button>';
    h += '<button class="tab addtab" data-newtab="1" aria-label="Add tab">' + ic('plus') + '</button>';
    $('#tabs').innerHTML = h;
  }
  function goTo(tab, i) { commitEdits(); cur.tab = tab; cur.i = i == null ? (D.lastIndex[tab] || 0) : i; renderTabs(); renderPage(); setSecure(); }
  function setSecure() { N.secureScreen(cur.tab === PRIVATE); }

  // pull edits from the DOM into the page object
  function commitEdits() {
    if (!pageEl) return;
    var p = findPage(pageEl.dataset.id); if (!p) return;
    if ($('.items', pageEl)) {
      var items = $$('.ti', pageEl).map(function (el) {
        var h = $('.ti-text', el).innerHTML; if (h === '<br>') h = '';
        var it = { id: el.dataset.id, state: +(el.className.match(/\bs(\d)/) || [0, 0])[1], html: h };
        if (el.dataset.time) it.time = el.dataset.time;
        return it;
      });
      if (JSON.stringify(items) !== JSON.stringify(p.items)) { p.items = items; p.updated = Date.now(); save(); syncReminders(p); }
      return;
    }
    var title = $('.title', pageEl).textContent.replace(/\s+/g, ' ').trim(), html = $('.body', pageEl).innerHTML;
    if (html === '<br>') html = '';
    if (p.title !== title || p.html !== html) { p.title = title; p.html = html; p.updated = Date.now(); save(); }
  }

  // ---------- page flipping ----------
  var flipping = null;
  function canScroll(el, dir) { // dir>0 means content would move up (finger up)
    if (!el) return false;
    if (dir > 0) return el.scrollTop + el.clientHeight < el.scrollHeight - 2;
    return el.scrollTop > 2;
  }
  function setAngle(el, deg) { el.style.transform = 'rotateX(' + deg + 'deg)'; var sh = $('.shade', el); if (sh) sh.style.opacity = Math.min(.25, deg / 360); }

  function beginFlip(dir) { // dir 1 = forward (swipe up), -1 = back (swipe down)
    commitEdits();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    var ps = curPages();
    if (dir > 0) {
      var nextIdx = cur.i + 1, created = false;
      if (nextIdx >= ps.length) {
        if (isBlank(ps[cur.i])) return null;
        newPage(cur.tab); created = true; ps = curPages();
      }
      var under = makePageEl(ps[nextIdx], nextIdx, ps.length);
      stage.insertBefore(under, pageEl);
      pageEl.classList.add('flipper');
      return { dir: 1, top: pageEl, under: under, target: nextIdx, created: created };
    } else {
      if (cur.i === 0) return { dir: -1, toCover: true };
      var prevIdx = cur.i - 1;
      var top = makePageEl(ps[prevIdx], prevIdx, ps.length);
      top.classList.add('flipper');
      setAngle(top, 100);
      stage.appendChild(top);
      return { dir: -1, top: top, under: pageEl, target: prevIdx };
    }
  }
  function progressFlip(f, p) {
    if (f.toCover) { coverDrag(1 - p); return; }
    var deg = f.dir > 0 ? p * 100 : (1 - p) * 100;
    setAngle(f.top, deg);
  }
  function endFlip(f, done) {
    if (f.toCover) { if (done) closeBook(); else coverDrag(null, true); return; }
    f.top.classList.add('anim');
    var finalDeg = (f.dir > 0) === done ? 100 : 0;
    setAngle(f.top, finalDeg);
    setTimeout(function () {
      if (done) {
        cur.i = f.target;
        renderPage();
      } else {
        if (f.dir > 0) { f.under.remove(); f.top.classList.remove('flipper', 'anim'); f.top.style.transform = ''; if (f.created) { var ps = curPages(); var last = ps[ps.length - 1]; removePage(last); renderPage(); } }
        else { f.top.remove(); }
      }
      flipping = null;
    }, 290);
  }
  function removePage(p) {
    cancelReminders(p);
    if (p.tabId === PRIVATE) priv.splice(priv.indexOf(p), 1); else D.pages.splice(D.pages.indexOf(p), 1);
  }
  function flipBy(dir) { var f = beginFlip(dir); if (!f) { toast('Write something on this page first'); return; } flipping = f; progressFlip(f, 0); requestAnimationFrame(function () { endFlip(f, true); }); }

  function bindSwipe(el, handlers) {
    var sx, sy, st, active = false, decided = false, scrollEl;
    el.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
      active = true; decided = false;
      scrollEl = e.target.closest ? e.target.closest('.scroller') : null;
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (!active) return;
      var dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
      if (!decided) {
        if (Math.abs(dy) < 14 && Math.abs(dx) < 14) return;
        decided = true;
        if (Math.abs(dy) < Math.abs(dx) * 1.3 || canScroll(scrollEl, dy < 0 ? 1 : -1) || !handlers.start(dy < 0 ? 1 : -1)) { active = false; return; }
        handlers.dy0 = dy;
      }
      e.preventDefault();
      handlers.move(dy);
    }, { passive: false });
    el.addEventListener('touchend', function (e) {
      if (!active || !decided) { active = false; return; }
      active = false;
      var dy = e.changedTouches[0].clientY - sy, v = Math.abs(dy) / Math.max(1, Date.now() - st);
      handlers.end(dy, v);
    });
  }

  function initFlip() {
    var H = function () { return stage.clientHeight * 0.55; };
    bindSwipe(stage, {
      start: function (dir) {
        if (flipping) return false;
        var f = beginFlip(dir);
        if (!f) { toast('This is a blank page — write something to add another'); return false; }
        flipping = f; flipping.sign = dir; return true;
      },
      move: function (dy) { var p = Math.max(0, Math.min(1, (-dy * flipping.sign) / H())); flipping.p = p; progressFlip(flipping, p); },
      end: function (dy, v) { var p = flipping.p || 0; endFlip(flipping, p > 0.3 || (v > 0.6 && p > 0.08)); }
    });
  }

  // ---------- cover ----------
  var cover;
  function openBook() { cover.classList.remove('dragging'); cover.style.transform = ''; cover.style.opacity = ''; cover.classList.add('open'); renderTabs(); renderPage(); setSecure(); }
  function closeBook() { stopVoice(); stopReading(); commitEdits(); save(true); lockPrivate(true); cover.classList.remove('dragging'); cover.style.transform = ''; cover.style.opacity = ''; cover.classList.remove('open'); N.secureScreen(false); flipping = null; }
  function coverDrag(p, reset) { // p: 0 = closed, 1 = open
    if (reset) { cover.classList.remove('dragging'); cover.style.transform = ''; cover.style.opacity = ''; return; }
    cover.classList.add('dragging'); cover.classList.remove('open');
    cover.style.transform = 'rotateX(' + (p * 105) + 'deg)'; cover.style.opacity = String(1 - p * 0.6);
  }
  function initCover() {
    cover = $('#cover');
    var v = (N.version() || '?|0').split('|');
    $('#coverVersion').textContent = 'Version ' + v[0] + ' · build ' + v[1];
    var cf = null;
    bindSwipe(cover, {
      start: function (dir) { if (dir < 0 || $('#sheet').classList.contains('show')) return false; cf = true; return true; },
      move: function (dy) { coverDrag(Math.max(0, Math.min(1, -dy / (window.innerHeight * 0.5)))); },
      end: function (dy, v) { var p = -dy / (window.innerHeight * 0.5); if (p > 0.25 || v > 0.6) openBook(); else coverDrag(null, true); }
    });
    $('#coverBrand').addEventListener('click', openBook);
    $('#coverHint').addEventListener('click', openBook);
    $('#btnSettings').addEventListener('click', openSettings);
  }

  // ---------- sheet & dialogs ----------
  var sheetOnClose = null;
  function openSheet(html, opts) {
    opts = opts || {};
    $('#sheetBody').innerHTML = html; hydrateIcons($('#sheetBody'));
    $('#sheet').classList.toggle('tall', !!opts.tall);
    $('#sheet').classList.add('show'); $('#scrim').classList.add('show');
    $('#sheetBody').scrollTop = 0;
    sheetOnClose = opts.onClose || null;
  }
  function closeSheet() {
    $('#sheet').classList.remove('show'); $('#scrim').classList.remove('show');
    if (document.activeElement && document.activeElement.blur && $('#sheet').contains(document.activeElement)) document.activeElement.blur();
    var f = sheetOnClose; sheetOnClose = null; if (f) f();
  }
  function sheetOpen() { return $('#sheet').classList.contains('show'); }

  var dlgResolve = null;
  function dialog(o) { // {title, text, input, value, placeholder, type, ok, cancel, danger, html}
    return new Promise(function (res) {
      dlgResolve = res;
      var h = '<div class="dlg"><h3>' + esc(o.title) + '</h3>' + (o.text ? '<p>' + esc(o.text) + '</p>' : '') + (o.html || '');
      if (o.input) h += '<input class="fld' + (o.type === 'pin' ? ' pin' : '') + '" id="dlgIn" ' + (o.type === 'pin' ? 'type="password" inputmode="numeric" maxlength="8"' : 'type="text"') + ' placeholder="' + esc(o.placeholder || '') + '" value="' + esc(o.value || '') + '">';
      h += '<div class="btns">' + (o.cancel === false ? '' : '<button class="btn g" data-dlg="0">' + esc(o.cancel || 'Cancel') + '</button>') +
        '<button class="btn' + (o.danger ? ' r' : '') + '" data-dlg="1">' + esc(o.ok || 'OK') + '</button></div></div>';
      var d = $('#dialog'); d.innerHTML = h; d.classList.add('show');
      var inp = $('#dlgIn'); if (inp) { setTimeout(function () { inp.focus(); inp.select(); }, 50); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') finish(true); }); }
    });
  }
  function finish(ok) {
    var inp = $('#dlgIn'), v = inp ? inp.value : true;
    $('#dialog').classList.remove('show'); $('#dialog').innerHTML = '';
    var r = dlgResolve; dlgResolve = null; if (r) r(ok ? v : null);
  }

  // ---------- editing tools ----------
  var savedRange = null;
  function editableOf(node) { if (!node) return null; var el = node.nodeType === 1 ? node : node.parentElement; el = el && el.closest('.body,.ti-text'); return el && pageEl && pageEl.contains(el) ? el : null; }
  function activeBody() {
    if (!pageEl) return null;
    var a = editableOf(document.activeElement); if (a) return a;
    if (savedRange) { var e = editableOf(savedRange.startContainer); if (e) return e; }
    var all = $$('.body,.ti-text', pageEl); return all[all.length - 1] || null;
  }
  function saveSel() {
    var s = window.getSelection();
    if (s.rangeCount && editableOf(s.anchorNode)) savedRange = s.getRangeAt(0).cloneRange();
  }
  function restoreSel() {
    var b = activeBody(); if (!b) return;
    b.focus();
    var s = window.getSelection();
    if (savedRange && b.contains(savedRange.startContainer)) { s.removeAllRanges(); s.addRange(savedRange); }
    else { var r = document.createRange(); r.selectNodeContents(b); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
  }
  function insertText(t) { restoreSel(); document.execCommand('insertText', false, t); commitEdits(); }
  function insertHTML(h) { restoreSel(); document.execCommand('insertHTML', false, h); commitEdits(); }

  var HI = ['#fff176', '#a5f3a1', '#ffb3d1', '#ffc78a', '#9fd8ff', 'none'];
  function highlight(color) {
    restoreSel();
    var s = window.getSelection();
    if (!s.rangeCount || s.isCollapsed) { toast('Select some words first, then tap the highlighter'); return; }
    document.execCommand('styleWithCSS', false, true);
    document.execCommand('hiliteColor', false, color === 'none' ? 'transparent' : color);
    commitEdits();
  }
  function pickHighlight() {
    saveSel();
    openSheet('<div class="sh-title">Highlighter color</div><div class="colors">' + HI.map(function (c) {
      return '<button data-hi="' + c + '" class="' + (c === D.hiColor ? 'on' : '') + '" style="background:' + (c === 'none' ? '#fff' : c) + ';' + (c === 'none' ? 'border-color:#ccc' : '') + '">' + (c === 'none' ? ic('x') : '') + '</button>';
    }).join('') + '</div><p class="s" style="color:#6b7489">Pick a color, then it is applied to your selected words. The X removes highlighting.</p>');
  }

  function initFormatBar() {
    var bar = $('#fmtbar');
    // keep the text selection when tapping toolbar buttons
    bar.addEventListener('mousedown', function (e) { e.preventDefault(); });
    bar.addEventListener('touchstart', function () { saveSel(); }, { passive: true });
    document.addEventListener('selectionchange', saveSel);
    $('#fHi').addEventListener('click', function () { highlight(D.hiColor); });
    $('#fHiPick').addEventListener('click', pickHighlight);
    $('#fBold').addEventListener('click', function () { restoreSel(); document.execCommand('bold'); commitEdits(); });
    $('#fList').addEventListener('click', function () { restoreSel(); document.execCommand('insertUnorderedList'); commitEdits(); });
    $('#fCheck').addEventListener('click', function () { insertHTML('<span class="cb" contenteditable="false"></span>&nbsp;'); });
    $('#fDate').addEventListener('click', function () { var d = new Date(); insertText(d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) + ' '); });
    $('#fAuto').addEventListener('click', function () { saveSel(); openAutofill(); });
    $('#fImg').addEventListener('click', function () { saveSel(); pickImage(); });
    $('#fContact').addEventListener('click', function () { saveSel(); openContacts(true); });
    $('#fDone').addEventListener('click', function () { stopVoice(); if (document.activeElement) document.activeElement.blur(); bar.classList.remove('show'); });
    $('#hiSwatch').style.background = D.hiColor;
  }

  // ---------- page interactions ----------
  function initPageEvents() {
    stage.addEventListener('focusin', function (e) { if (e.target.classList.contains('body') || e.target.classList.contains('ti-text')) $('#fmtbar').classList.add('show'); });
    stage.addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (!a || !a.classList || !(a.classList.contains('body') || a.classList.contains('ti-text'))) { if (!sheetOpen()) $('#fmtbar').classList.remove('show'); } }, 150); commitEdits(); });
    stage.addEventListener('input', function (e) {
      if (e.target.classList && e.target.classList.contains('title')) fitTitle(e.target);
      if (e.inputType === 'insertText' && e.data === '@' && editableOf(e.target)) {
        if (!D.contacts.length) { toast('Add contacts first (person button at the top), then type @ to tag them'); }
        else { saveSel(); atPending = true; openContacts(true); sheetOnClose = function () { setTimeout(function () { atPending = false; }, 0); }; }
      }
      commitEdits();
    });
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('title')) { e.preventDefault(); e.target.blur(); }
      // Backspace in an empty box removes that box
      if (e.key === 'Backspace' && e.target.classList && e.target.classList.contains('ti-text') && !e.target.textContent && !e.target.querySelector('img')) {
        var ti = e.target.closest('.ti'), prev = ti.previousElementSibling;
        if (!prev) return;
        e.preventDefault(); ti.remove(); commitEdits();
        var pt = $('.ti-text', prev); pt.focus(); placeCaretEnd(pt);
      }
    });
    stage.addEventListener('change', function (e) {
      if (!e.target.classList.contains('date-in') || !e.target.value) return;
      commitEdits(); curPage().date = e.target.value; save(); renderPage();
    });
    stage.addEventListener('paste', function (e) { // paste as plain text only
      if (!e.target.closest || !e.target.closest('.body,.ti-text')) return;
      e.preventDefault();
      var t = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, t);
    });
    stage.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('.ribbon')) { var p = curPage(); p.bookmarked = !p.bookmarked; t.closest('.ribbon').classList.toggle('on', p.bookmarked); save(); toast(p.bookmarked ? 'Bookmarked' : 'Bookmark removed'); return; }
      if (t.closest('[data-addlabel]')) { addLabel(); return; }
      var lab = t.closest('[data-label]');
      if (lab) { labelMenu(lab.getAttribute('data-label')); return; }
      if (t.classList.contains('cb')) { t.classList.toggle('on'); commitEdits(); }
      var box = t.closest('.tbox');
      if (box) { // tap: blank -> check -> X -> blank
        var ti = box.closest('.ti'), st = (+(ti.className.match(/\bs(\d)/) || [0, 0])[1] + 1) % 3;
        ti.className = 'ti s' + st + (ti.dataset.time ? ' timed' : ''); box.className = 'tbox s' + st; box.innerHTML = TBOX[st] ? ic(TBOX[st]) : '';
        commitEdits(); return;
      }
      var tt = t.closest('.ttime');
      if (tt) { setItemTime(tt.closest('.ti')); return; }
      var plus = t.closest('.tplus');
      if (plus) { addBox(plus.dataset.add === 'after' ? plus.closest('.ti') : null); return; }
      if (t.closest('[data-repeat]')) { repeatTomorrow(); return; }
      var th = t.closest('.thumb');
      if (th) { openViewer(th); return; }
      var tg = t.closest('.ctag');
      if (tg) { commitEdits(); openContactCard(tg.dataset.cid); return; }
      if (t.classList.contains('body')) { writeOnTappedLine(t, e.clientY); return; }
      if ((t.classList.contains('paper') || t.classList.contains('scroller')) && $('.items', pageEl)) { addBox(null); return; }
    });
  }
  function placeCaretEnd(el) { var r = document.createRange(); r.selectNodeContents(el); r.collapse(false); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
  // Like paper: tapping an empty line below the writing moves the pen to that line.
  function writeOnTappedLine(body, clientY) {
    var top = body.getBoundingClientRect().top;
    var target = Math.floor((clientY - top) / LINE_H);
    var all = document.createRange(); all.selectNodeContents(body);
    var rects = all.getClientRects(), hasContent = rects.length && (textOf(body.innerHTML) || body.querySelector('img,.cb,.thumb'));
    var lastLine = hasContent ? Math.floor((rects[rects.length - 1].bottom - top - 1) / LINE_H) : 0;
    var n = target - lastLine;
    if (n <= 0) return;
    body.focus(); placeCaretEnd(body);
    for (var i = 0; i < n; i++) document.execCommand('insertLineBreak');
    commitEdits();
  }
  // ---------- to-do lists ----------
  function addBox(afterEl) {
    commitEdits();
    var it = newItem(), wrap = document.createElement('div');
    wrap.innerHTML = itemHTML(it);
    var el = wrap.firstChild, list = $('.items', pageEl);
    if (afterEl) afterEl.parentNode.insertBefore(el, afterEl.nextSibling); else list.appendChild(el);
    commitEdits();
    var tx = $('.ti-text', el); tx.focus(); placeCaretEnd(tx);
  }
  function repeatTomorrow() {
    commitEdits();
    var p = curPage(), t = Date.now();
    var copy = { id: uid(), tabId: p.tabId, title: p.title, html: '', labels: (p.labels || []).slice(), bookmarked: false, created: t, updated: t,
      date: addDays(p.date, 1), items: p.items.filter(function (i) { return textOf(i.html) || /<img/.test(i.html); }).map(function (i) { var n = newItem(i.html); if (i.time) n.time = i.time; return n; }) };
    if (!copy.items.length) copy.items = [newItem()];
    var list = p.tabId === PRIVATE ? priv : D.pages;
    list.splice(list.indexOf(p) + 1, 0, copy);
    syncReminders(copy); save();
    goTo(p.tabId, pagesOf(p.tabId).indexOf(copy));
    toast('Copied to ' + parseIso(copy.date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }));
  }

  // ---------- reminders for timed to-do items ----------
  function whenOf(dateIso, hm) { var d = parseIso(dateIso), a = hm.split(':'); d.setHours(+a[0], +a[1], 0, 0); return d.getTime(); }
  var warnedInexact = false;
  function askNotifications() { if (N.notifStatus && N.notifStatus() === 'ask') N.requestNotifications(); }
  function syncReminders(p) {
    if (!N.scheduleAlarm || !p.items) return;
    var want = {}, now = Date.now(), isPriv = p.tabId === PRIVATE;
    p.items.forEach(function (it) {
      if (!it.time || it.state === 1) return;
      var when = whenOf(p.date, it.time); if (when <= now) return;
      var id = 'task_' + it.id; want[id] = 1;
      var r = N.scheduleAlarm(id, String(when), isPriv ? 'Private to-do at ' + fmtTime(it.time) : 'To-Do at ' + fmtTime(it.time),
        isPriv ? 'Open Accendra Notes to see it.' : textOf(it.html) || 'To-do item', false, false);
      if (r === 'inexact' && !warnedInexact) { warnedInexact = true; toast('Android may ring reminders a few minutes late'); }
    });
    (p.sched || []).forEach(function (id) { if (!want[id]) N.cancelAlarm(id); });
    p.sched = Object.keys(want);
  }
  // Web edition: no phone notifications, so check timed to-dos while the app is open.
  function startWebReminders() {
    var seen = {};
    function beep() { try { var A = window.AudioContext || window.webkitAudioContext, a = new A(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g); g.connect(a.destination); o.start(); setTimeout(function () { o.stop(); a.close(); }, 600); } catch (e) {} }
    function check() {
      var now = Date.now();
      allPages().forEach(function (p) {
        if (!p.items || !p.date) return;
        p.items.forEach(function (it) {
          if (!it.time || it.state === 1) return;
          var when = whenOf(p.date, it.time), k = it.id + '@' + when;
          if (when <= now && now - when < 90000 && !seen[k]) {
            seen[k] = 1;
            window.showAlarm(JSON.stringify({ title: 'To-Do at ' + fmtTime(it.time), notes: p.tabId === PRIVATE ? 'Private to-do' : (textOf(it.html) || 'To-do item'), loud: false }));
            beep();
          }
        });
      });
    }
    setInterval(check, 15000); setTimeout(check, 2000);
  }
  function cancelReminders(p) { if (N.cancelAlarm) (p.sched || []).forEach(function (id) { N.cancelAlarm(id); }); p.sched = []; }
  function setItemTime(ti) {
    commitEdits();
    var p = curPage(), had = ti.dataset.time || '';
    var pr = dialog({ title: had ? 'Change the time' : 'Add a time', text: 'This to-do is highlighted, and you get a reminder at this time on ' + parseIso(p.date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) + '.',
      html: '<input type="time" class="fld" id="tmIn" value="' + (had || '') + '" style="font-size:22px;text-align:center">' + (had ? '<button class="btn g full" id="tmDel" style="margin:0 0 6px">Remove the time</button>' : ''), ok: 'Set time' });
    var v = had; $('#tmIn').addEventListener('input', function () { v = this.value; });
    var del = $('#tmDel'); if (del) del.addEventListener('click', function () { v = ''; finish(true); });
    pr.then(function (ok) {
      if (!ok) return;
      if (v) { ti.dataset.time = v; askNotifications(); } else delete ti.dataset.time;
      var it = { id: ti.dataset.id, state: +(ti.className.match(/\bs(\d)/) || [0, 0])[1], html: $('.ti-text', ti).innerHTML };
      if (v) it.time = v;
      var w = document.createElement('div'); w.innerHTML = itemHTML(it); ti.parentNode.replaceChild(w.firstChild, ti);
      commitEdits();
      if (v && whenOf(p.date, v) <= Date.now()) toast('That time has already passed today, so no reminder will ring');
    });
  }

  // ---------- alarms ----------
  function alarmWhen(a) {
    var now = Date.now();
    if (a.daily) { var w = whenOf(isoDate(now), a.time); if (w <= now) w += 86400000; return w; }
    var x = whenOf(a.date, a.time); return x > now ? x : 0;
  }
  function armAlarm(a) {
    if (!N.scheduleAlarm) return;
    var when = a.on ? alarmWhen(a) : 0;
    if (when) N.scheduleAlarm('alarm_' + a.id, String(when), a.title || 'Alarm', a.notes || '', true, !!a.daily);
    else N.cancelAlarm('alarm_' + a.id);
  }
  function refreshAlarms() { // one-time alarms that already rang are switched off
    D.alarms.forEach(function (a) { if (a.on && !a.daily && !alarmWhen(a)) a.on = false; });
  }
  function untilText(w) {
    var m = Math.round((w - Date.now()) / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
    if (d >= 1) return 'in ' + d + ' day' + (d > 1 ? 's' : '');
    if (h >= 1) return 'in ' + h + ' h ' + (m % 60) + ' min';
    return 'in ' + Math.max(1, m) + ' min';
  }
  function openAlarms() {
    commitEdits(); refreshAlarms();
    var list = D.alarms.slice().sort(function (a, b) { return a.time.localeCompare(b.time); });
    var needPerm = N.notifStatus && N.notifStatus() === 'ask';
    openSheet('<div class="sh-title">Alarms<span class="sp"></span><button class="btn sm o" id="alNew" data-icon="plus">New alarm</button></div>' +
      (needPerm ? '<div class="notice"><div class="grow">Allow notifications so your alarms and reminders can ring.</div><button class="btn sm" id="alPerm">Allow</button></div>' : '') +
      (list.length ? list.map(function (a) {
        var w = a.on ? alarmWhen(a) : 0;
        return '<div class="row alarm-row' + (a.on ? '' : ' off') + '" data-al="' + a.id + '"><div class="tm">' + esc(fmtTime(a.time)) + '</div><div class="grow"><div class="t">' + esc(a.title || 'Alarm') + '</div>' +
          '<div class="s">' + esc((a.daily ? 'Every day' : parseIso(a.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })) + (w ? ' · ' + untilText(w) : '') + (a.notes ? ' · ' + a.notes : '')) + '</div></div>' +
          '<button class="switch' + (a.on ? ' on' : '') + '" data-sw="' + a.id + '" aria-label="On or off"></button></div>';
      }).join('') : '<div class="empty">No alarms yet. Tap New alarm to set one, with notes on what it is for.</div>'), { tall: true });
    $('#alNew').addEventListener('click', function () { editAlarm(null); });
    var pb = $('#alPerm'); if (pb) pb.addEventListener('click', function () { N.requestNotifications(); setTimeout(openAlarms, 1500); });
    $('#sheetBody').onclick = function (e) {
      var sw = e.target.closest('[data-sw]');
      if (sw) {
        var a = D.alarms.filter(function (x) { return x.id === sw.dataset.sw; })[0];
        a.on = !a.on;
        if (a.on && !alarmWhen(a)) { a.date = isoDate(whenOf(isoDate(Date.now()), a.time) > Date.now() ? Date.now() : Date.now() + 86400000); }
        armAlarm(a); save(); if (a.on) { askNotifications(); toast('Alarm set for ' + untilText(alarmWhen(a)).replace(/^in /, '') + ' from now'); } openAlarms(); return;
      }
      var r = e.target.closest('[data-al]'); if (r) editAlarm(r.dataset.al);
    };
    sheetOnClose = function () { $('#sheetBody').onclick = null; };
  }
  function editAlarm(id) {
    $('#sheetBody').onclick = null;
    var now = new Date(), a = id ? D.alarms.filter(function (x) { return x.id === id; })[0] : null;
    var nextHour = ('0' + ((now.getHours() + 1) % 24)).slice(-2) + ':00';
    var v = a ? Object.assign({}, a) : { id: uid(), time: nextHour, date: isoDate(now.getHours() === 23 ? Date.now() + 86400000 : Date.now()), daily: false, title: '', notes: '', on: true };
    openSheet('<div class="sh-title">' + (a ? 'Edit alarm' : 'New alarm') + '</div>' +
      '<label class="l">Time</label><input class="fld" type="time" id="alTime" value="' + v.time + '" style="font-size:26px;font-weight:800;text-align:center">' +
      '<label class="chk"><input type="checkbox" id="alDaily"' + (v.daily ? ' checked' : '') + '>Repeat every day</label>' +
      '<div id="alDateWrap"' + (v.daily ? ' style="display:none"' : '') + '><label class="l">Date</label><input class="fld" type="date" id="alDate" value="' + v.date + '"></div>' +
      '<label class="l">What is it for?</label><input class="fld" id="alTitle" maxlength="60" placeholder="e.g. Give medication" value="' + esc(v.title) + '">' +
      '<label class="l">Notes</label><textarea class="fld" id="alNotes" placeholder="Details you want to see when it rings">' + esc(v.notes) + '</textarea>' +
      '<button class="btn o full" id="alSave" data-icon="alarm">Save alarm</button>' + (a ? '<button class="btn r full" id="alDel" data-icon="trash">Delete alarm</button>' : '') +
      '<button class="btn g full" id="alBack">Back to alarms</button>', { tall: true });
    $('#alDaily').addEventListener('change', function () { $('#alDateWrap').style.display = this.checked ? 'none' : ''; });
    $('#alBack').addEventListener('click', openAlarms);
    $('#alSave').addEventListener('click', function () {
      v.time = $('#alTime').value; v.daily = $('#alDaily').checked; v.date = $('#alDate').value || isoDate(Date.now());
      v.title = $('#alTitle').value.trim(); v.notes = $('#alNotes').value.trim(); v.on = true;
      if (!v.time) { toast('Pick a time'); return; }
      if (!alarmWhen(v)) { toast('That time has already passed. Pick a later time or date.'); return; }
      if (a) Object.assign(a, v); else D.alarms.push(v);
      armAlarm(a || v); askNotifications(); save();
      toast('Alarm set, ' + untilText(alarmWhen(v)));
      openAlarms();
    });
    var del = $('#alDel'); if (del) del.addEventListener('click', function () {
      dialog({ title: 'Delete this alarm?', ok: 'Delete', danger: true }).then(function (ok) {
        if (!ok) return; a.on = false; armAlarm(a); D.alarms = D.alarms.filter(function (x) { return x.id !== id; }); save(); openAlarms();
      });
    });
  }
  // Called by Android when an alarm or reminder rings (or its notification is tapped).
  var ringing = null;
  window.showAlarm = function (json) {
    var o; try { o = JSON.parse(json); } catch (e) { return; }
    ringing = o;
    var now = new Date();
    $('#ring').innerHTML = '<div class="bell">' + ic('alarm') + '</div><div class="rt">' + esc(now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })) + '</div>' +
      '<div class="rn">' + esc(o.title || 'Alarm') + '</div>' + (o.notes ? '<div class="rnotes">' + esc(o.notes) + '</div>' : '') +
      '<div class="btns">' + (o.loud ? '<button class="btn g" id="rSnooze">Snooze 10 min</button><button class="btn o" id="rStop">Stop</button>' : '<button class="btn o" id="rStop">OK</button>') + '</div>';
    $('#ring').classList.add('show');
    $('#rStop').addEventListener('click', stopRing);
    var sn = $('#rSnooze'); if (sn) sn.addEventListener('click', function () {
      var r = ringing; stopRing();
      N.scheduleAlarm('snooze_' + uid().replace(/[^a-z0-9]/g, ''), String(Date.now() + 600000), r.title || 'Alarm', r.notes || '', true, false);
      toast('Snoozed for 10 minutes');
    });
    refreshAlarms(); save();
  };
  function stopRing() { if (ringing && ringing.id && N.dismissAlarm) N.dismissAlarm(ringing.id); ringing = null; $('#ring').classList.remove('show'); }

  // ---------- pictures ----------
  var picking = false;
  var pickCb = null;
  function pickImage(cb) {
    var callback = typeof cb === 'function' ? cb : null;
    dialog({ title: 'Add a picture', ok: 'Cancel', cancel: false,
      html: '<div class="srcpick"><button class="btn o" id="srcCam">' + ic('camera') + 'Take a photo</button><button class="btn g" id="srcGal">' + ic('image') + 'Choose from gallery</button></div>' });
    function go(camera) {
      finish(false);
      picking = true; pickCb = callback;
      var inp = $('#imgPick'); inp.value = '';
      if (camera) inp.setAttribute('capture', 'environment'); else inp.removeAttribute('capture');
      inp.click();
      setTimeout(function () { picking = false; }, 120000);
    }
    $('#srcCam').addEventListener('click', function () { go(true); });
    $('#srcGal').addEventListener('click', function () { go(false); });
  }
  function scaleImage(img, max, q) {
    var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
    var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  }
  function storeImage(name, dataUrl, shared) {
    if ((!shared && cur.tab === PRIVATE) || !N.saveImage) return dataUrl;   // private pictures stay inside the encrypted section
    var url = N.saveImage(name, dataUrl.split(',')[1]);
    return url || dataUrl;
  }
  function onImagePicked(file) {
    picking = false;
    if (!file) return;
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      if (pickCb) { var f = pickCb; pickCb = null; f(img); URL.revokeObjectURL(url); return; }
      var id = uid().replace(/[^a-z0-9]/g, '');
      var priv_ = cur.tab === PRIVATE;
      var full = storeImage('img_' + id + '.jpg', scaleImage(img, WEB ? 1000 : (priv_ ? 1280 : 1800), WEB ? .72 : .85));
      var thumb = storeImage('img_' + id + '_t.jpg', scaleImage(img, 360, .8));
      URL.revokeObjectURL(url);
      insertHTML('<span class="thumb" contenteditable="false" data-full="' + esc(full) + '"><img src="' + esc(thumb) + '" alt=""></span>&nbsp;');
      toast('Picture added. Tap it to see it full screen.');
    };
    img.onerror = function () { picking = false; toast('Could not open that picture'); };
    img.src = url;
  }
  var viewerThumb = null;
  function openViewer(th) {
    viewerThumb = th;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    $('#viewer img').src = th.dataset.full || $('img', th).src;
    $('#viewer').classList.add('show');
  }
  function closeViewer() { $('#viewer').classList.remove('show'); $('#viewer img').removeAttribute('src'); viewerThumb = null; }
  function initPictures() {
    $('#imgPick').addEventListener('change', function () { onImagePicked(this.files && this.files[0]); });
    $('#vClose').addEventListener('click', closeViewer);
    $('#viewer img').addEventListener('click', closeViewer);
    $('#vDel').addEventListener('click', function () {
      var th = viewerThumb; closeViewer();
      dialog({ title: 'Remove this picture from the page?', ok: 'Remove', danger: true }).then(function (ok) { if (ok && th) { th.remove(); commitEdits(); } });
    });
  }

  // ---------- voice typing and read aloud ----------
  var voiceOn = false, webRec = null, reading = false;
  function pill(html) {
    var el = $('#speechPill');
    if (!html) { el.classList.remove('show'); return; }
    el.innerHTML = html; el.classList.add('show'); hydrateIcons(el);
  }
  var lastAdded = '', vState = 'wait', vTicked = false, vEndT = null;
  // wait = mic warming up (grey dot), live = speak now (orange dot), finishing = writing the last words after Stop
  function voicePill(partial) {
    var txt = partial ? esc(partial) : vState === 'live' ? '<b>Speak now</b>' : vState === 'finishing' ? 'Writing your last words…' : 'One moment…';
    if (!partial && lastAdded && vState !== 'finishing') txt += ' <span class="was">…' + esc(lastAdded.slice(-50)) + '</span>';
    var el = $('#speechPill');
    if (!$('#vStop', el)) {
      pill('<span class="dot"></span><span class="pt"></span><button class="btn sm o" id="vStop">Stop</button>');
      $('#vStop').addEventListener('click', function () { if (vState === 'finishing') endVoiceUi(); else stopVoice(); });
    }
    $('.pt', el).innerHTML = txt;
    $('.dot', el).className = 'dot ' + (partial ? 'live' : vState);
    $('#vStop').textContent = vState === 'finishing' ? 'Close' : 'Stop';
  }
  function endVoiceUi() { clearTimeout(vEndT); voiceOn = false; vState = 'wait'; pill(''); commitEdits(); save(); }
  function startVoice() {
    if (voiceOn) { stopVoice(); return; }
    stopReading();
    saveSel();
    if (!activeBody()) { toast('Tap on the page where you want the words first'); return; }
    if (window.Android && N.voiceMode) {
      var m = N.voiceMode();
      if (m === 'none') { toast('Voice typing needs the Google app on this phone'); return; }
      voiceOn = true;
      lastAdded = ''; vState = 'wait'; vTicked = false;
      if (m === 'intent') picking = true; else voicePill('');
      N.voiceStart();
      return;
    }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('Voice typing is not available here. Use the mic on your keyboard.'); return; }
    voiceOn = true; lastAdded = ''; vState = 'wait'; vTicked = false; voicePill('');
    webRec = new SR();
    webRec.onstart = function () { window.voiceEvent('ready', ''); };
    webRec.onaudiostart = function () { window.voiceEvent('ready', ''); }; webRec.continuous = true; webRec.interimResults = true; webRec.lang = navigator.language || 'en-US';
    webRec.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var r = e.results[i];
        if (r.isFinal) window.voiceEvent('final', r[0].transcript); else interim += r[0].transcript;
      }
      if (interim) window.voiceEvent('partial', interim);
    };
    webRec.onerror = function (e) { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') window.voiceEvent('denied', ''); };
    webRec.onend = function () { if (voiceOn && webRec) { try { webRec.start(); } catch (x) { window.voiceEvent('end', ''); } } else window.voiceEvent('end', ''); };
    try { webRec.start(); } catch (x) { voiceOn = false; pill(''); toast('Could not start voice typing'); }
  }
  function stopVoice() {
    if (!voiceOn || vState === 'finishing') return;
    vState = 'finishing'; voicePill('');
    clearTimeout(vEndT); vEndT = setTimeout(endVoiceUi, 6000);   // never leave the bar stuck
    if (window.Android && N.voiceStop) N.voiceStop();
    if (webRec) { var r = webRec; webRec = null; try { r.stop(); } catch (x) {} }
  }
  // Puts spoken words at the cursor. "new line" and "new paragraph" start new lines.
  function insertSpoken(t) {
    t = String(t || '').replace(/\s*\b(new|next) paragraph\b\s*/gi, '\n\n').replace(/\s*\b(new|next) line\b\s*/gi, '\n');
    if (!t.replace(/\s/g, '')) { if (/\n/.test(t)) { restoreSel(); t.split('').forEach(function () { document.execCommand('insertLineBreak'); }); saveSel(); commitEdits(); } return; }
    restoreSel();
    var b = activeBody(), sel = window.getSelection(), before = '';
    if (b && sel.rangeCount) { var r = document.createRange(); r.selectNodeContents(b); r.setEnd(sel.getRangeAt(0).startContainer, sel.getRangeAt(0).startOffset); before = r.toString().replace(/ /g, ' '); }
    var lines = t.split('\n');
    lines.forEach(function (ln, i) {
      if (i > 0) { document.execCommand('insertLineBreak'); before = ''; }
      ln = ln.trim(); if (!ln) return;
      var start = !before || /[.!?]\s*$/.test(before) || /\n\s*$/.test(before);
      if (start) ln = ln.charAt(0).toUpperCase() + ln.slice(1);
      ln = ln.replace(/([.!?]\s+)([a-z])/g, function (m, x, y) { return x + y.toUpperCase(); });
      if (before && !/\s$/.test(before)) ln = ' ' + ln;
      document.execCommand('insertText', false, ln);
      before += ln;
    });
    saveSel(); commitEdits();
  }
  window.voiceEvent = function (type, text) {
    if (type === 'final') { insertSpoken(text); lastAdded = String(text || '').trim(); if (voiceOn && !picking) voicePill(''); return; }
    if (type === 'partial') { if (voiceOn) voicePill(text); return; }
    if (type === 'wait') { if (voiceOn && vState !== 'finishing') { vState = 'wait'; voicePill(''); } return; }
    if (type === 'ready') {
      if (voiceOn && vState !== 'finishing') { vState = 'live'; voicePill(''); if (!vTicked) { vTicked = true; try { navigator.vibrate && navigator.vibrate(25); } catch (x) {} } }
      return;
    }
    if (type === 'end') { picking = false; if (voiceOn) endVoiceUi(); return; }
    clearTimeout(vEndT); voiceOn = false; vState = 'wait'; picking = false; pill('');
    if (webRec) { var r = webRec; webRec = null; try { r.abort(); } catch (x) {} }
    if (type === 'denied') {
      dialog({ title: 'Microphone is off', text: 'Voice typing needs permission to use the microphone. Turn it on for Accendra Notes in your phone settings.', ok: N.openAppSettings ? 'Open settings' : 'OK', cancel: N.openAppSettings ? 'Not now' : false })
        .then(function (ok) { if (ok && N.openAppSettings) N.openAppSettings(); });
    } else if (type === 'none') toast('Voice typing needs the Google app on this phone');
    else if (text === 'network') toast('Voice typing needs an internet connection');
    else toast('Voice typing stopped');
  };

  function speakable(p) {
    var title = p.title || (p.items ? displayTitle(p).replace(' · ', ', ') : ''), body;
    if (p.items) body = p.items.map(function (i) { var t = textOf(i.html); return t ? t + ['', ', done', ', crossed out'][i.state] + '.' : ''; }).filter(Boolean).join('\n');
    else body = textOf((p.html || '').replace(/<br\s*\/?>|<\/div>|<\/li>/gi, '\n'));
    return ((title ? title + '.\n' : '') + body).trim();
  }
  function readingPill() {
    var rate = D.ttsRate || 1;
    pill('<span class="spk" data-icon="speaker"></span><span class="pt">Reading aloud</span><button class="btn sm g" id="tRate">' + rate + '×</button><button class="btn sm o" id="tStop">Stop</button>');
    $('#tStop').addEventListener('click', stopReading);
    $('#tRate').addEventListener('click', function () {
      var rates = [0.75, 1, 1.25, 1.5], i = rates.indexOf(D.ttsRate || 1);
      D.ttsRate = rates[(i + 1) % rates.length]; save(); readAloud(true);
    });
  }
  var lastRead = '';
  function readAloud(again) {
    commitEdits();
    stopVoice();
    var text = '';
    if (again) text = lastRead;
    else {
      var s = window.getSelection();
      if (s.rangeCount && !s.isCollapsed && editableOf(s.anchorNode)) text = s.toString();
      if (!text.trim()) text = speakable(curPage());
    }
    text = text.replace(/[✓✗☐]/g, '').trim();
    if (!text) { toast('There is nothing on this page to read'); return; }
    lastRead = text;
    var rate = D.ttsRate || 1;
    if (window.Android && N.speak) { reading = true; readingPill(); N.speak(text, String(rate)); return; }
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { toast('Read aloud is not available here'); return; }
    var ss = window.speechSynthesis; ss.cancel();
    var parts = text.match(/[^.!?\n]+[.!?]*\s*|\n+/g) || [text], chunks = [], c = '';
    parts.forEach(function (x) { if ((c + x).length > 220 && c) { chunks.push(c); c = ''; } c += x; });
    if (c.trim()) chunks.push(c);
    chunks = chunks.filter(function (x) { return x.trim(); });
    reading = true; readingPill();
    chunks.forEach(function (ch, i) {
      var u = new SpeechSynthesisUtterance(ch); u.rate = rate;
      if (i === chunks.length - 1) { u.onend = function () { window.ttsEvent('done'); }; }
      u.onerror = function (e) { if (e.error !== 'interrupted' && e.error !== 'canceled') window.ttsEvent('done'); };
      ss.speak(u);
    });
  }
  function stopReading() {
    if (!reading) return;
    reading = false; pill('');
    if (window.Android && N.stopSpeaking) N.stopSpeaking();
    else if (window.speechSynthesis) window.speechSynthesis.cancel();
  }
  window.ttsEvent = function (type) {
    if (!reading) return;
    reading = false; pill('');
    if (type === 'error') toast('Read aloud is not available. Check the phone\'s text-to-speech setting.');
  };
  function initSpeech() {
    var el = $('#speechPill');
    el.addEventListener('mousedown', function (e) { e.preventDefault(); });
    $('#fMic').addEventListener('click', startVoice);
    $('#fSpeak').addEventListener('click', function () { saveSel(); readAloud(false); });
  }

  // ---------- margin stamps ----------
  var STAMPS = [
    { id: 'time', name: 'Time', cls: '', text: function (d) { return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } },
    { id: 'datetime', name: 'Date and time', cls: 'navy', text: function (d) { return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } },
    { id: 'date', name: 'Date', cls: 'navy', text: function (d) { return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); } },
    { id: 'done', name: 'Done', cls: 'green', text: function () { return '✓ DONE'; } },
    { id: 'important', name: 'Important', cls: 'red', text: function () { return '★ IMPORTANT'; } },
    { id: 'followup', name: 'Follow up', cls: '', text: function () { return '↻ FOLLOW UP'; } },
    { id: 'meds', name: 'Medication taken', cls: 'green', text: function (d) { return '℞ TAKEN ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } },
    { id: 'called', name: 'Called', cls: 'navy', text: function (d) { return '☎ CALLED ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } }
  ];
  function stampById(id) { return STAMPS.filter(function (x) { return x.id === id; })[0] || STAMPS[0]; }
  function stampHTML(st) { return '<span class="mark ' + st.cls + '" style="position:static;display:inline-flex;width:auto;padding:0 6px">' + esc(st.text(new Date())) + '</span>'; }
  var LINE_H = 30, MARK_MIN_FS = 8;
  var measureCtx = document.createElement('canvas').getContext('2d');
  function textWidth(t, fs) { measureCtx.font = '700 ' + fs + 'px ui-monospace, "Roboto Mono", monospace'; return measureCtx.measureText(t).width; }
  function markBoxWidth() { var mc = pageEl && $('.margin-col', pageEl); return (mc ? mc.clientWidth : 76) - 8 - 8; }
  // biggest font (11px down to 8px) at which the text fits inside the box; 0 if it never fits
  function fitSize(t) { var w = markBoxWidth(); for (var fs = 11; fs >= MARK_MIN_FS; fs--) if (textWidth(t, fs) <= w) return fs; return 0; }
  function lineFromEvent(e) {
    var mc = $('.margin-col', pageEl); var r = mc.getBoundingClientRect();
    return Math.max(0, Math.floor((e.clientY - r.top) / LINE_H));
  }
  function setMark(line, text, cls) {
    var p = curPage(); p.marks = (p.marks || []).filter(function (m) { return m.line !== line; });
    text = (text || '').trim();
    if (text) {
      var fs = fitSize(text);
      while (!fs && text.length) { text = text.slice(0, -1); fs = fitSize(text); }
      p.marks.push({ line: line, text: text, cls: cls || '', fs: fs });
    }
    p.updated = Date.now(); save();
    $('.margin-col', pageEl).innerHTML = marksHTML(p);
  }
  function markAt(line) { return (curPage().marks || []).filter(function (m) { return m.line === line; })[0]; }
  // Inline editor confined to the stamp box: typing that would not fit is refused.
  function editMark(line) {
    var mc = $('.margin-col', pageEl), existing = markAt(line);
    var box = $('.mark[data-line="' + line + '"]', mc);
    if (!box) { mc.insertAdjacentHTML('beforeend', '<div class="mark custom" data-line="' + line + '" style="top:' + (line * 30 + 3) + 'px"></div>'); box = $('.mark[data-line="' + line + '"]', mc); }
    box.classList.add('editing');
    box.innerHTML = '<input type="text" autocomplete="off" autocapitalize="characters" enterkeyhint="done">';
    var inp = $('input', box), last = existing ? existing.text : '';
    inp.value = last; inp.style.fontSize = (existing && existing.fs || 11) + 'px';
    inp.addEventListener('input', function () {
      var fs = fitSize(inp.value);
      if (!fs) { inp.value = last; toast('That is all that fits in the margin'); return; }
      last = inp.value; inp.style.fontSize = fs + 'px';
    });
    var done = false;
    function finishEdit() { if (done) return; done = true; setMark(line, inp.value, existing && inp.value.trim() === existing.text ? existing.cls : 'custom'); }
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
    inp.addEventListener('blur', finishEdit);
    setTimeout(function () { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 30);
  }
  function openStampPicker(line) {
    var dflt = D.stamp || 'time';
    openSheet('<div class="sh-title">Stamp this line</div><p style="color:#6b7489;font-size:14px;margin-top:-6px">Pick a stamp. It also becomes what a single tap on the margin adds.</p><div class="stamps">' +
      STAMPS.map(function (st) { return '<div class="row" data-stamp="' + st.id + '"><div class="grow"><div class="t">' + esc(st.name) + (st.id === dflt ? ' · default' : '') + '</div></div>' + stampHTML(st) + '</div>'; }).join('') +
      (markAt(line) ? '<button class="btn r full" id="markDel" data-icon="trash">Remove the stamp on this line</button>' : '') + '</div>');
    $$('[data-stamp]').forEach(function (row) {
      row.addEventListener('click', function () { D.stamp = row.dataset.stamp; var st = stampById(D.stamp); closeSheet(); setMark(line, st.text(new Date()), st.cls); });
    });
    var del = $('#markDel'); if (del) del.addEventListener('click', function () { closeSheet(); setMark(line, ''); });
  }
  function initMarginStamps() {
    var pressT = null, longDone = false, tapT = null, lastLine = -1, lastTap = 0;
    function col(e) { return e.target.closest && e.target.closest('.margin-col'); }
    stage.addEventListener('touchstart', function (e) {
      longDone = false;
      if (!col(e) || e.target.closest('.editing')) return;
      var ev = { clientY: e.touches[0].clientY };
      pressT = setTimeout(function () { longDone = true; clearTimeout(tapT); if (document.activeElement) document.activeElement.blur(); openStampPicker(lineFromEvent(ev)); }, 550);
    }, { passive: true });
    stage.addEventListener('touchmove', function () { clearTimeout(pressT); }, { passive: true });
    stage.addEventListener('touchend', function () { clearTimeout(pressT); });
    stage.addEventListener('click', function (e) {
      if (!col(e) || e.target.closest('.editing')) return;
      e.preventDefault();
      if (longDone) { longDone = false; return; }
      var line = lineFromEvent(e), now = Date.now();
      if (line === lastLine && now - lastTap < 350) {          // double tap: type your own stamp
        clearTimeout(tapT); lastTap = 0; editMark(line); return;
      }
      lastLine = line; lastTap = now;
      clearTimeout(tapT);
      tapT = setTimeout(function () {                         // single tap: stamp the time (or the chosen stamp)
        var m = markAt(line);
        if (m) { toast('Double-tap to change it, hold to remove'); return; }
        var st = stampById(D.stamp || 'time'); setMark(line, st.text(new Date()), st.cls);
      }, 330);
    });
  }

  function allLabels() { var m = {}; allPages().forEach(function (p) { (p.labels || []).forEach(function (l) { m[l] = (m[l] || 0) + 1; }); }); return Object.keys(m).sort(); }
  function addLabel() {
    commitEdits();
    var p = curPage(), existing = allLabels().filter(function (l) { return p.labels.indexOf(l) < 0; });
    var html = existing.length ? '<div class="chips">' + existing.map(function (l) { return '<button class="chip" data-pick="' + esc(l) + '">' + esc(l) + '</button>'; }).join('') + '</div>' : '';
    var pr = dialog({ title: 'Add a label', text: existing.length ? 'Tap an existing label or type a new one.' : 'Labels help you find pages later.', input: true, placeholder: 'e.g. Medication', ok: 'Add', html: html });
    $$('#dialog [data-pick]').forEach(function (b) { b.addEventListener('click', function () { $('#dlgIn').value = b.getAttribute('data-pick'); finish(true); }); });
    pr.then(function (v) {
      v = (v || '').trim(); if (!v) return;
      if (p.labels.indexOf(v) < 0) p.labels.push(v);
      p.updated = Date.now(); save(); renderPage();
    });
  }
  function labelMenu(l) {
    dialog({ title: 'Label: ' + l, text: 'Show every page with this label, or remove it from this page.', ok: 'Show pages', cancel: 'Remove from page' }).then(function (v) {
      if (v) { openSearch('', l); return; }
      var p = curPage(); p.labels = p.labels.filter(function (x) { return x !== l; }); save(); renderPage();
    });
  }

  // ---------- tabs ----------
  function initTabs() {
    var pressT, longFired = false;
    var tabs = $('#tabs');
    tabs.addEventListener('touchstart', function (e) {
      var b = e.target.closest('[data-tab]'); longFired = false;
      if (!b) return;
      pressT = setTimeout(function () { longFired = true; if (b.dataset.tab === PRIVATE) privateMenu(); else tabMenu(b.dataset.tab); }, 550);
    }, { passive: true });
    tabs.addEventListener('touchend', function (e) { clearTimeout(pressT); if (longFired) e.preventDefault(); });
    tabs.addEventListener('touchmove', function () { clearTimeout(pressT); }, { passive: true });
    tabs.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    tabs.addEventListener('click', function (e) {
      if (longFired) { longFired = false; return; }
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.newtab) { newTab(); return; }
      var id = b.dataset.tab;
      if (id === PRIVATE && !priv) { unlockPrivate(); return; }
      goTo(id);
    });
  }
  function newTab() {
    dialog({ title: 'New tab', input: true, placeholder: 'Tab name', ok: 'Create' }).then(function (v) {
      v = (v || '').trim(); if (!v) return;
      var t = { id: uid(), name: v, color: TAB_COLORS[D.tabs.length % TAB_COLORS.length] };
      D.tabs.push(t); save(); goTo(t.id, 0);
    });
  }
  function tabMenu(id) {
    var t = tabById(id);
    openSheet('<div class="sh-title">Tab: ' + esc(t.name) + '</div>' +
      '<label class="l">Name</label><input class="fld" id="tName" value="' + esc(t.name) + '" maxlength="24">' +
      '<label class="l">Color</label><div class="colors">' + TAB_COLORS.map(function (c) { return '<button data-tcolor="' + c + '" class="' + (c === t.color ? 'on' : '') + '" style="background:' + c + '"></button>'; }).join('') + '</div>' +
      '<label class="l">Page style</label><div class="chips"><button class="chip' + (t.kind !== 'todo' ? ' on' : '') + '" data-kind="notes">Lined notes</button><button class="chip' + (t.kind === 'todo' ? ' on' : '') + '" data-kind="todo">To-Do checkboxes</button></div>' +
      '<button class="btn full" id="tSave">Save</button>' +
      '<button class="btn r full" id="tDel" data-icon="trash">Delete this tab</button>');
    var color = t.color, kind = t.kind || 'notes';
    $$('[data-kind]').forEach(function (b) { b.addEventListener('click', function () { kind = b.dataset.kind; $$('[data-kind]').forEach(function (x) { x.classList.toggle('on', x === b); }); }); });
    $$('[data-tcolor]').forEach(function (b) { b.addEventListener('click', function () { color = b.dataset.tcolor; $$('[data-tcolor]').forEach(function (x) { x.classList.toggle('on', x === b); }); }); });
    $('#tSave').addEventListener('click', function () { commitEdits(); t.name = $('#tName').value.trim() || t.name; t.color = color; t.kind = kind; save(); closeSheet(); renderTabs(); if (cur.tab === id) renderPage(); else renderTopbar(); });
    var del = $('#tDel');
    if (del) del.addEventListener('click', function () {
      var n = pagesOf(id).filter(function (p) { return !isBlank(p); }).length;
      dialog({ title: 'Delete the "' + t.name + '" tab?', text: (n ? 'Warning: this also deletes the ' + n + ' page' + (n > 1 ? 's' : '') + ' in this tab. ' : 'This tab has no pages with writing. ') + 'This cannot be undone.', ok: 'Delete tab', danger: true }).then(function (ok) {
        if (!ok) return;
        D.pages.forEach(function (p) { if (p.tabId === id) cancelReminders(p); });
        D.pages = D.pages.filter(function (p) { return p.tabId !== id; });
        D.tabs = D.tabs.filter(function (x) { return x.id !== id; });
        if (!D.tabs.length) D.tabs.push({ id: uid(), name: 'Notes', color: TAB_COLORS[0], kind: 'notes' });
        save(); closeSheet(); toast('Tab deleted'); if (cur.tab === id) goTo(D.tabs[0].id, 0); else renderTabs();
      });
    });
  }

  function privateMenu() {
    openSheet('<div class="sh-title">Private tab</div><p style="color:#6b7489;font-size:14px;margin-top:-6px">' +
      (D.vault ? 'Deleting this tab permanently erases every encrypted page in it. You will need your PIN.' : 'You have not set up the Private section yet. You can bring the tab back any time from Settings.') + '</p>' +
      '<button class="btn r full" id="pvDel" data-icon="trash">Delete the Private tab</button>');
    $('#pvDel').addEventListener('click', function () {
      function wipe() {
        lockPrivate(true); D.vault = ''; D.privateHidden = true; N.vaultLock(); save(true); closeSheet();
        if (cur.tab === PRIVATE) goTo(D.tabs[0].id, 0); else renderTabs();
        toast('Private tab deleted');
      }
      if (!D.vault) { dialog({ title: 'Delete the Private tab?', text: 'You can bring it back from Settings.', ok: 'Delete tab', danger: true }).then(function (ok) { if (ok) wipe(); }); return; }
      dialog({ title: 'Delete the Private tab and all its pages?', text: 'Warning: every private page is erased for good. Enter your PIN to confirm.', input: true, type: 'pin', placeholder: 'PIN', ok: 'Delete forever', danger: true }).then(function (pin) {
        if (pin == null) return;
        if (N.vaultUnlock(pin, D.vault) == null) { toast('Wrong PIN, nothing was deleted'); return; }
        wipe();
      });
    });
  }

  // ---------- private (locked) section ----------
  function unlockPrivate(thenGo) {
    if (!D.vault) {
      dialog({ title: 'Set up your Private section', text: 'Choose a 4–8 digit PIN. Pages in this section are encrypted on your phone. If you forget the PIN, these pages cannot be recovered.', input: true, type: 'pin', placeholder: 'New PIN', ok: 'Next' }).then(function (a) {
        if (a == null) return;
        if (!/^\d{4,8}$/.test(a)) { toast('PIN must be 4 to 8 digits'); return; }
        dialog({ title: 'Confirm PIN', input: true, type: 'pin', placeholder: 'Same PIN again', ok: 'Create' }).then(function (b) {
          if (b == null) return;
          if (a !== b) { toast('PINs did not match'); return; }
          if (!N.vaultCreate(a)) { toast('Could not set up the vault'); return; }
          priv = []; save(true); toast('Private section ready'); goTo(PRIVATE, 0);
        });
      });
      return;
    }
    dialog({ title: 'Private section', text: 'Enter your PIN to unlock.', input: true, type: 'pin', placeholder: 'PIN', ok: 'Unlock' }).then(function (pin) {
      if (pin == null) return;
      var plain = N.vaultUnlock(pin, D.vault);
      if (plain == null) { toast('Wrong PIN'); return; }
      try { priv = JSON.parse(plain) || []; } catch (e) { priv = []; }
      if (thenGo !== false) goTo(PRIVATE, 0); else renderTabs();
    });
  }
  function lockPrivate(silent) {
    if (!priv) return;
    if (cur.tab === PRIVATE) commitEdits();
    save(true);
    priv = null; N.vaultLock();
    if (cur.tab === PRIVATE) { if (cover.classList.contains('open')) goTo(D.tabs[0].id); else cur.tab = D.tabs[0].id; }
    renderTabs(); renderTopbar();
    if (!silent) toast('Private section locked');
  }
  function changePin() {
    if (!D.vault) { toast('Open the Private tab to set a PIN first'); return; }
    dialog({ title: 'Current PIN', input: true, type: 'pin', ok: 'Next' }).then(function (oldp) {
      if (oldp == null) return;
      var plain = N.vaultUnlock(oldp, D.vault);
      if (plain == null) { toast('Wrong PIN'); return; }
      dialog({ title: 'New PIN', text: '4–8 digits.', input: true, type: 'pin', ok: 'Save' }).then(function (np) {
        if (np == null || !/^\d{4,8}$/.test(np)) { if (np != null) toast('PIN must be 4 to 8 digits'); N.vaultLock(); return; }
        N.vaultCreate(np);
        var sealed = N.vaultSeal(plain); if (sealed) D.vault = sealed;
        if (!priv) N.vaultLock();
        save(true); toast('PIN changed');
      });
    });
  }

  // ---------- search ----------
  function openSearch(q, label) {
    commitEdits();
    var activeLabel = label || null;
    openSheet('<div class="sh-title">Search</div><input class="search" id="sq" placeholder="Search all pages and contacts" value="' + esc(q || '') + '">' +
      '<div class="chips" id="slabels"></div><div id="sres"></div>' + (D.vault && !priv ? '<p class="s" style="color:#6b7489;font-size:13px">Private pages are not searched while locked.</p>' : ''), { tall: true });
    function draw() {
      var labs = allLabels();
      $('#slabels').innerHTML = labs.map(function (l) { return '<button class="chip' + (l === activeLabel ? ' on' : '') + '" data-sl="' + esc(l) + '">' + ic('tag') + esc(l) + '</button>'; }).join('');
      var term = $('#sq').value.trim().toLowerCase();
      var res = allPages().filter(function (p) {
        if (activeLabel && (p.labels || []).indexOf(activeLabel) < 0) return false;
        if (!term) return !!activeLabel || false;
        return (p.title + ' ' + pageText(p) + ' ' + (p.marks || []).map(function (m) { return m.text; }).join(' ') + ' ' + (p.labels || []).join(' ')).toLowerCase().indexOf(term) >= 0;
      });
      var h = '';
      if (res.length) h += '<div class="group">Pages</div>' + res.map(function (p) { return pageRow(p, term); }).join('');
      if (term) {
        var cs = D.contacts.filter(function (c) { return (c.name + ' ' + c.phone + ' ' + c.email + ' ' + c.org + ' ' + c.notes).toLowerCase().indexOf(term) >= 0; });
        if (cs.length) h += '<div class="group">Contacts</div>' + cs.map(function (c) { return '<div class="row" data-cedit="' + c.id + '">' + avatar(c) + '<div class="grow"><div class="t">' + esc(c.name) + '</div><div class="s">' + esc([c.phone, c.email].filter(Boolean).join(' · ')) + '</div></div></div>'; }).join('');
      }
      if (!h) h = '<div class="empty">' + (term || activeLabel ? 'Nothing found.' : 'Type to search, or tap a label.') + '</div>';
      $('#sres').innerHTML = h;
    }
    $('#sq').addEventListener('input', draw);
    $('#slabels').addEventListener('click', function (e) { var b = e.target.closest('[data-sl]'); if (!b) return; activeLabel = activeLabel === b.dataset.sl ? null : b.dataset.sl; draw(); });
    $('#sres').addEventListener('click', function (e) {
      var r = e.target.closest('[data-goto]'); if (r) { jumpTo(r.dataset.goto); return; }
      var c = e.target.closest('[data-cedit]'); if (c) openContactCard(c.dataset.cedit);
    });
    draw();
    if (!label) setTimeout(function () { $('#sq').focus(); }, 280);
  }
  function snippet(text, term) {
    if (!term) return esc(text.slice(0, 110));
    var i = text.toLowerCase().indexOf(term); if (i < 0) return esc(text.slice(0, 110));
    var s = Math.max(0, i - 40);
    return (s ? '…' : '') + esc(text.slice(s, i)) + '<b class="hl">' + esc(text.slice(i, i + term.length)) + '</b>' + esc(text.slice(i + term.length, i + term.length + 70));
  }
  function pageRow(p, term) {
    var t = tabById(p.tabId) || { name: '?', color: '#999' };
    return '<div class="row" data-goto="' + p.id + '"><div class="ico" style="background:' + t.color + ';color:#fff">' + ic(p.bookmarked ? 'bookmark' : 'page') + '</div><div class="grow"><div class="t">' + esc(displayTitle(p)) + '</div>' +
      '<div class="s">' + esc(t.name) + ' · ' + snippet(pageText(p).trim(), term) + '</div></div></div>';
  }
  function jumpTo(id) {
    var p = findPage(id); if (!p) return;
    closeSheet();
    var idx = pagesOf(p.tabId).indexOf(p);
    goTo(p.tabId, idx);
  }

  // ---------- bookmarks ----------
  function openBookmarks() {
    commitEdits();
    var bm = allPages().filter(function (p) { return p.bookmarked; });
    openSheet('<div class="sh-title">Bookmarks</div>' + (bm.length ? bm.map(function (p) { return pageRow(p, ''); }).join('') : '<div class="empty">No bookmarks yet. Tap the ribbon at the top right of any page to bookmark it.</div>'));
    $('#sheetBody').addEventListener('click', bmClick);
    sheetOnClose = function () { $('#sheetBody').removeEventListener('click', bmClick); };
  }
  function bmClick(e) { var r = e.target.closest('[data-goto]'); if (r) jumpTo(r.dataset.goto); }

  // ---------- contacts ----------
  var pickMode = false;
  function chipAvatar(c) {
    if (c.photo) return '<img class="av" src="' + esc(c.photo) + '" alt="">';
    var cat = catById(c.cat); return '<span class="av" style="--c:' + (cat ? cat.color : '#6b7489') + '">' + esc(initials(c.name)) + '</span>';
  }
  function chipHTML(c) { return '<span class="ctag" contenteditable="false" data-cid="' + c.id + '">' + esc(c.name) + '</span>'; }
  function contactById(id) { return D.contacts.filter(function (x) { return x.id === id; })[0]; }
  // keep tags in step with the contact (name or photo may have changed, or the contact deleted)
  function refreshTags(root) {
    $$('.ctag', root).forEach(function (t) {
      var c = contactById(t.dataset.cid);
      if (!c) { t.classList.add('gone'); return; }
      t.classList.remove('gone'); t.textContent = c.name;
    });
  }
  var atPending = false;
  function insertContactTag(c) {
    restoreSel();
    if (atPending) {
      var sel = window.getSelection();
      if (sel.rangeCount) {
        var r = sel.getRangeAt(0), n = r.startContainer;
        if (n.nodeType === 3 && r.startOffset > 0 && n.data.charAt(r.startOffset - 1) === '@') document.execCommand('delete');
      }
    }
    atPending = false;
    // insert the name link, then put the cursor just after it so typing carries on behind the name
    var sel2 = window.getSelection(); if (!sel2.rangeCount) return;
    var rg = sel2.getRangeAt(0); rg.deleteContents();
    var w = document.createElement('span'); w.innerHTML = chipHTML(c);
    var tag = w.firstChild, sp = document.createTextNode('\u00a0');
    rg.insertNode(sp); rg.insertNode(tag);
    var after = document.createRange(); after.setStart(sp, 1); after.collapse(true);
    sel2.removeAllRanges(); sel2.addRange(after);
    commitEdits();
  }
  // choose a note page to link to a contact
  function pickNoteFor(c) {
    commitEdits();
    var pages = allPages().filter(function (p) { return !isBlank(p) && (c.links || []).indexOf(p.id) < 0; });
    openSheet('<div class="sh-title"><button class="back" id="lkBack">' + ic('back') + '</button>Link a note to ' + esc(c.name) + '</div>' +
      '<input class="search" id="lkq" placeholder="Search your notes" style="margin-bottom:10px"><div id="lkList"></div>', { tall: true });
    function draw() {
      var q = $('#lkq').value.trim().toLowerCase();
      $('#lkList').innerHTML = pages.filter(function (p) { return !q || (displayTitle(p) + ' ' + pageText(p)).toLowerCase().indexOf(q) >= 0; })
        .map(function (p) { return pageRow(p, q); }).join('') || '<div class="empty">No notes found.</div>';
    }
    draw();
    $('#lkq').addEventListener('input', draw);
    $('#lkBack').addEventListener('click', function () { openContactCard(c.id); });
    $('#lkList').addEventListener('click', function (e) {
      var r = e.target.closest('[data-goto]'); if (!r) return;
      c.links = (c.links || []).concat([r.dataset.goto]); save(); toast('Note linked'); openContactCard(c.id);
    });
  }
  function renameTags(c) { // update the stored name inside every tag that links to this contact
    var needle = 'data-cid="' + c.id + '"';
    function fix(h) { if (!h || h.indexOf(needle) < 0) return h; var d = document.createElement('div'); d.innerHTML = h; $$('.ctag[data-cid="' + c.id + '"]', d).forEach(function (t) { t.textContent = c.name; }); return d.innerHTML; }
    allPages().forEach(function (p) { p.html = fix(p.html); (p.items || []).forEach(function (i) { i.html = fix(i.html); }); });
  }
  function mentionsOf(id) {
    var needle = 'data-cid="' + id + '"';
    return allPages().filter(function (p) { return (p.html || '').indexOf(needle) >= 0 || (p.items || []).some(function (i) { return (i.html || '').indexOf(needle) >= 0; }); });
  }
  function openContactCard(id) {
    var c = contactById(id);
    if (!c) { toast('This contact was deleted'); return; }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    var cat = catById(c.cat), pages = mentionsOf(id);
    openSheet('<div class="card-head">' + avatar(c, true) + '<div class="nm">' + esc(c.name) + '</div><div class="sub">' + esc([cat ? cat.name : '', c.org].filter(Boolean).join(' · ')) + '</div></div>' +
      '<div class="card-acts">' + (c.phone ? '<button class="btn sm" data-call="' + c.id + '" data-icon="phone">Call</button><button class="btn sm g" data-sms="' + c.id + '" data-icon="msg">Text</button>' : '') +
      (c.email ? '<button class="btn sm g" data-mail="' + c.id + '" data-icon="mail">Email</button>' : '') + '<button class="btn sm g" id="ccEdit" data-icon="edit">Edit</button></div>' +
      '<div class="kv">' + (c.phone ? '<div>Phone</div><div>' + esc(c.phone) + '</div>' : '') + (c.email ? '<div>Email</div><div>' + esc(c.email) + '</div>' : '') +
      (c.address ? '<div>Address</div><div>' + esc(c.address) + '</div>' : '') + (c.notes ? '<div>Notes</div><div>' + esc(c.notes) + '</div>' : '') + '</div>' +
      '<div class="group">Linked notes</div>' +
      (c.links || []).map(function (pid) { var lp = findPage(pid); return lp ? '<div class="row" data-goto="' + lp.id + '"><div class="ico" style="background:' + ((tabById(lp.tabId) || {}).color || '#999') + ';color:#fff">' + ic('page') + '</div><div class="grow"><div class="t">' + esc(displayTitle(lp)) + '</div><div class="s">' + esc((tabById(lp.tabId) || {}).name || '') + '</div></div><button class="act" data-unlink="' + lp.id + '">' + ic('x') + '</button></div>' : ''; }).join('') +
      '<button class="btn g full" id="ccLink" data-icon="page" style="margin:0 0 6px">Link a note</button>' +
      '<div class="group">Mentioned in ' + pages.length + ' page' + (pages.length === 1 ? '' : 's') + '</div>' +
      (pages.map(function (p) { return pageRow(p, ''); }).join('') || '<div class="empty">Not tagged in any page yet. While writing, type @ or tap the person button to tag someone.</div>') +
      (D.vault && !priv ? '<p style="color:#6b7489;font-size:13px">Private pages are not counted while locked.</p>' : ''), { tall: true });
    $('#ccEdit').addEventListener('click', function () { editContact(c.id); });
    $('#ccLink').addEventListener('click', function () { $('#sheetBody').onclick = null; pickNoteFor(c); });
    $('#sheetBody').onclick = function (e) {
      var u = e.target.closest('[data-unlink]');
      if (u) { e.stopPropagation(); c.links = (c.links || []).filter(function (x) { return x !== u.dataset.unlink; }); save(); openContactCard(c.id); return; }
      var g = e.target.closest('[data-goto]'); if (g) { jumpTo(g.dataset.goto); return; }
      contactClick(e);
    };
    sheetOnClose = function () { $('#sheetBody').onclick = null; };
  }
  function catById(id) { return D.categories.filter(function (c) { return c.id === id; })[0]; }
  function contactCat(c) { return catById(c.cat) ? c.cat : ''; }
  function initials(n) { return (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join(''); }
  function avatar(c, big) {
    var cat = catById(c.cat), col = cat ? cat.color : '#6b7489';
    if (c.photo) return '<img class="av' + (big ? ' avbig' : '') + '" src="' + esc(c.photo) + '" alt="">';
    return '<div class="av' + (big ? ' avbig' : '') + '" style="--c:' + col + '">' + esc(initials(c.name)) + '</div>';
  }
  function contactRow(c, pick) {
    var acts = pick ? '<button class="act" data-cins="' + c.id + '">' + ic('insert') + '</button>' :
      (c.phone ? '<button class="act" data-call="' + c.id + '">' + ic('phone') + '</button><button class="act" data-sms="' + c.id + '">' + ic('msg') + '</button>' : '') +
      (c.email ? '<button class="act" data-mail="' + c.id + '">' + ic('mail') + '</button>' : '');
    return '<div class="row">' + avatar(c) + '<div class="grow" data-cedit="' + c.id + '"><div class="t">' + esc(c.name) + '</div><div class="s">' + esc([c.org, c.phone, c.email].filter(Boolean).join(' · ')) + '</div></div>' + acts + '</div>';
  }
  function contactClick(e) {
    var b = e.target.closest('[data-call],[data-sms],[data-mail],[data-cins],[data-cedit]'); if (!b) return;
    var id = b.dataset.call || b.dataset.sms || b.dataset.mail || b.dataset.cins || b.dataset.cedit;
    var c = D.contacts.filter(function (x) { return x.id === id; })[0]; if (!c) return;
    if (b.dataset.call) N.open('tel:' + c.phone.replace(/[^\d+]/g, ''));
    else if (b.dataset.sms) N.open('sms:' + c.phone.replace(/[^\d+]/g, ''));
    else if (b.dataset.mail) N.open('mailto:' + c.email);
    else if (b.dataset.cins) { closeSheet(); insertContactTag(c); }
    else if (b.closest('#sheetBody .card-acts')) return;
    else if (pickMode) { closeSheet(); insertContactTag(c); }
    else openContactCard(id);
  }
  var pickMode = false;
  function chipAvatar(c) {
    if (c.photo) return '<img class="av" src="' + esc(c.photo) + '" alt="">';
    var cat = catById(c.cat); return '<span class="av" style="--c:' + (cat ? cat.color : '#6b7489') + '">' + esc(initials(c.name)) + '</span>';
  }
  function chipHTML(c) { return '<span class="ctag" contenteditable="false" data-cid="' + c.id + '">' + esc(c.name) + '</span>'; }
  function contactById(id) { return D.contacts.filter(function (x) { return x.id === id; })[0]; }
  // keep tags in step with the contact (name or photo may have changed, or the contact deleted)
  function refreshTags(root) {
    $$('.ctag', root).forEach(function (t) {
      var c = contactById(t.dataset.cid);
      if (!c) { t.classList.add('gone'); return; }
      t.classList.remove('gone'); t.textContent = c.name;
    });
  }
  var atPending = false;
  function insertContactTag(c) {
    restoreSel();
    if (atPending) {
      var sel = window.getSelection();
      if (sel.rangeCount) {
        var r = sel.getRangeAt(0), n = r.startContainer;
        if (n.nodeType === 3 && r.startOffset > 0 && n.data.charAt(r.startOffset - 1) === '@') document.execCommand('delete');
      }
    }
    atPending = false;
    // insert the name link, then put the cursor just after it so typing carries on behind the name
    var sel2 = window.getSelection(); if (!sel2.rangeCount) return;
    var rg = sel2.getRangeAt(0); rg.deleteContents();
    var w = document.createElement('span'); w.innerHTML = chipHTML(c);
    var tag = w.firstChild, sp = document.createTextNode('\u00a0');
    rg.insertNode(sp); rg.insertNode(tag);
    var after = document.createRange(); after.setStart(sp, 1); after.collapse(true);
    sel2.removeAllRanges(); sel2.addRange(after);
    commitEdits();
  }
  // choose a note page to link to a contact
  function pickNoteFor(c) {
    commitEdits();
    var pages = allPages().filter(function (p) { return !isBlank(p) && (c.links || []).indexOf(p.id) < 0; });
    openSheet('<div class="sh-title"><button class="back" id="lkBack">' + ic('back') + '</button>Link a note to ' + esc(c.name) + '</div>' +
      '<input class="search" id="lkq" placeholder="Search your notes" style="margin-bottom:10px"><div id="lkList"></div>', { tall: true });
    function draw() {
      var q = $('#lkq').value.trim().toLowerCase();
      $('#lkList').innerHTML = pages.filter(function (p) { return !q || (displayTitle(p) + ' ' + pageText(p)).toLowerCase().indexOf(q) >= 0; })
        .map(function (p) { return pageRow(p, q); }).join('') || '<div class="empty">No notes found.</div>';
    }
    draw();
    $('#lkq').addEventListener('input', draw);
    $('#lkBack').addEventListener('click', function () { openContactCard(c.id); });
    $('#lkList').addEventListener('click', function (e) {
      var r = e.target.closest('[data-goto]'); if (!r) return;
      c.links = (c.links || []).concat([r.dataset.goto]); save(); toast('Note linked'); openContactCard(c.id);
    });
  }
  function renameTags(c) { // update the stored name inside every tag that links to this contact
    var needle = 'data-cid="' + c.id + '"';
    function fix(h) { if (!h || h.indexOf(needle) < 0) return h; var d = document.createElement('div'); d.innerHTML = h; $$('.ctag[data-cid="' + c.id + '"]', d).forEach(function (t) { t.textContent = c.name; }); return d.innerHTML; }
    allPages().forEach(function (p) { p.html = fix(p.html); (p.items || []).forEach(function (i) { i.html = fix(i.html); }); });
  }
  function mentionsOf(id) {
    var needle = 'data-cid="' + id + '"';
    return allPages().filter(function (p) { return (p.html || '').indexOf(needle) >= 0 || (p.items || []).some(function (i) { return (i.html || '').indexOf(needle) >= 0; }); });
  }
  function openContactCard(id) {
    var c = contactById(id);
    if (!c) { toast('This contact was deleted'); return; }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    var cat = catById(c.cat), pages = mentionsOf(id);
    openSheet('<div class="card-head">' + avatar(c, true) + '<div class="nm">' + esc(c.name) + '</div><div class="sub">' + esc([cat ? cat.name : '', c.org].filter(Boolean).join(' · ')) + '</div></div>' +
      '<div class="card-acts">' + (c.phone ? '<button class="btn sm" data-call="' + c.id + '" data-icon="phone">Call</button><button class="btn sm g" data-sms="' + c.id + '" data-icon="msg">Text</button>' : '') +
      (c.email ? '<button class="btn sm g" data-mail="' + c.id + '" data-icon="mail">Email</button>' : '') + '<button class="btn sm g" id="ccEdit" data-icon="edit">Edit</button></div>' +
      '<div class="kv">' + (c.phone ? '<div>Phone</div><div>' + esc(c.phone) + '</div>' : '') + (c.email ? '<div>Email</div><div>' + esc(c.email) + '</div>' : '') +
      (c.address ? '<div>Address</div><div>' + esc(c.address) + '</div>' : '') + (c.notes ? '<div>Notes</div><div>' + esc(c.notes) + '</div>' : '') + '</div>' +
      '<div class="group">Linked notes</div>' +
      (c.links || []).map(function (pid) { var lp = findPage(pid); return lp ? '<div class="row" data-goto="' + lp.id + '"><div class="ico" style="background:' + ((tabById(lp.tabId) || {}).color || '#999') + ';color:#fff">' + ic('page') + '</div><div class="grow"><div class="t">' + esc(displayTitle(lp)) + '</div><div class="s">' + esc((tabById(lp.tabId) || {}).name || '') + '</div></div><button class="act" data-unlink="' + lp.id + '">' + ic('x') + '</button></div>' : ''; }).join('') +
      '<button class="btn g full" id="ccLink" data-icon="page" style="margin:0 0 6px">Link a note</button>' +
      '<div class="group">Mentioned in ' + pages.length + ' page' + (pages.length === 1 ? '' : 's') + '</div>' +
      (pages.map(function (p) { return pageRow(p, ''); }).join('') || '<div class="empty">Not tagged in any page yet. While writing, type @ or tap the person button to tag someone.</div>') +
      (D.vault && !priv ? '<p style="color:#6b7489;font-size:13px">Private pages are not counted while locked.</p>' : ''), { tall: true });
    $('#ccEdit').addEventListener('click', function () { editContact(c.id); });
    $('#ccLink').addEventListener('click', function () { $('#sheetBody').onclick = null; pickNoteFor(c); });
    $('#sheetBody').onclick = function (e) {
      var u = e.target.closest('[data-unlink]');
      if (u) { e.stopPropagation(); c.links = (c.links || []).filter(function (x) { return x !== u.dataset.unlink; }); save(); openContactCard(c.id); return; }
      var g = e.target.closest('[data-goto]'); if (g) { jumpTo(g.dataset.goto); return; }
      contactClick(e);
    };
    sheetOnClose = function () { $('#sheetBody').onclick = null; };
  }
  // Contacts open on the category cards. catId: show that category ('' = no category).
  function openContacts(pick, catId) {
    pickMode = !!pick;
    var sorted = D.contacts.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (catId != null) {
      var cat = catById(catId), list = sorted.filter(function (c) { return contactCat(c) === catId; });
      openSheet('<div class="sh-title"><button class="back" id="cBack">' + ic('back') + '</button>' + esc(cat ? cat.name : 'No category') + '<span class="sp"></span><button class="btn sm o" id="cAdd" data-icon="plus">New</button></div>' +
        '<div id="clist">' + (list.map(function (c) { return contactRow(c, pick); }).join('') || '<div class="empty">No one here yet. Tap New to add someone.</div>') + '</div>', { tall: true });
      $('#cBack').addEventListener('click', function () { openContacts(pick); });
      $('#cAdd').addEventListener('click', function () { editContact(null, catId); });
      $('#clist').addEventListener('click', contactClick);
      return;
    }
    var counts = {}; sorted.forEach(function (c) { var k = contactCat(c); counts[k] = (counts[k] || 0) + 1; });
    var cards = D.categories.map(function (c) {
      var n = counts[c.id] || 0;
      return '<button class="cat" data-cat="' + c.id + '" style="--c:' + c.color + '"><span class="ci">' + ic('contacts') + '</span><span class="cn">' + esc(c.name) + '</span><span class="cc">' + n + ' contact' + (n === 1 ? '' : 's') + '</span></button>';
    }).join('');
    if (counts['']) cards += '<button class="cat" data-cat="" style="--c:#9aa6bf"><span class="ci">' + ic('contacts') + '</span><span class="cn">No category</span><span class="cc">' + counts[''] + ' contact' + (counts[''] === 1 ? '' : 's') + '</span></button>';
    cards += '<button class="cat addcat" id="catAdd">' + ic('plus') + 'New category</button>';
    openSheet('<div class="sh-title">' + (pick ? 'Insert a contact' : 'Contacts') + '<span class="sp"></span><button class="btn sm o" id="cAdd" data-icon="plus">New</button></div>' +
      '<input class="search" id="cq" placeholder="Search all contacts"><div id="clist"></div><div class="cats" id="cats">' + cards + '</div>' +
      '<p style="color:#6b7489;font-size:13px;text-align:center;margin-top:14px">Hold a category to delete it.</p>', { tall: true });
    $('#cq').addEventListener('input', function () {
      var q = this.value.trim().toLowerCase();
      $('#cats').style.display = q ? 'none' : '';
      $('#clist').innerHTML = q ? (sorted.filter(function (c) { return (c.name + ' ' + c.phone + ' ' + c.email + ' ' + c.org).toLowerCase().indexOf(q) >= 0; }).map(function (c) { return contactRow(c, pick); }).join('') || '<div class="empty">No matches.</div>') : '';
    });
    $('#clist').addEventListener('click', contactClick);
    $('#cAdd').addEventListener('click', function () { editContact(null, ''); });
    $('#catAdd').addEventListener('click', newCategory);
    var pressT, longFired = false, cats = $('#cats');
    cats.addEventListener('touchstart', function (e) {
      var c = e.target.closest('[data-cat]'); longFired = false; if (!c || !c.dataset.cat) return;
      pressT = setTimeout(function () { longFired = true; deleteCategory(c.dataset.cat); }, 550);
    }, { passive: true });
    cats.addEventListener('touchend', function (e) { clearTimeout(pressT); if (longFired) e.preventDefault(); });
    cats.addEventListener('touchmove', function () { clearTimeout(pressT); }, { passive: true });
    cats.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cats.addEventListener('click', function (e) {
      if (longFired) { longFired = false; return; }
      var c = e.target.closest('[data-cat]'); if (c) openContacts(pick, c.dataset.cat);
    });
  }
  function newCategory() {
    dialog({ title: 'New category', input: true, placeholder: 'e.g. Pharmacy', ok: 'Create' }).then(function (v) {
      v = (v || '').trim(); if (!v) return;
      D.categories.push({ id: uid(), name: v, color: TAB_COLORS[D.categories.length % TAB_COLORS.length] });
      save(); openContacts(pickMode);
    });
  }
  function deleteCategory(id) {
    var cat = catById(id); if (!cat) return;
    var members = D.contacts.filter(function (c) { return c.cat === id; });
    function drop() { D.categories = D.categories.filter(function (c) { return c.id !== id; }); save(); toast('Category deleted'); openContacts(pickMode); }
    if (!members.length) {
      dialog({ title: 'Delete the "' + cat.name + '" category?', text: 'It has no contacts in it.', ok: 'Delete', danger: true }).then(function (ok) { if (ok) drop(); });
      return;
    }
    var opts = D.categories.filter(function (c) { return c.id !== id; }).map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') +
      '<option value="">No category</option><option value="__del">Delete these contacts too</option>';
    var target = D.categories.filter(function (c) { return c.id !== id; })[0];
    target = target ? target.id : '';
    var pr = dialog({ title: 'Delete the "' + cat.name + '" category?', text: 'Warning: ' + members.length + ' contact' + (members.length > 1 ? 's are' : ' is') + ' in this category. Where should ' + (members.length > 1 ? 'they' : 'it') + ' go?',
      html: '<label class="l">Move contacts to</label><select class="fld" id="mvSel">' + opts + '</select>', ok: 'Delete category', danger: true });
    $('#mvSel').value = target;
    $('#mvSel').addEventListener('change', function () { target = this.value; });
    pr.then(function (ok) {
      if (!ok) return;
      if (target === '__del') {
        dialog({ title: 'Delete ' + members.length + ' contact' + (members.length > 1 ? 's' : '') + ' for good?', text: 'This cannot be undone.', ok: 'Delete them', danger: true }).then(function (ok2) {
          if (!ok2) return;
          D.contacts = D.contacts.filter(function (c) { return c.cat !== id; }); drop();
        });
        return;
      }
      members.forEach(function (c) { c.cat = target; });
      drop();
    });
  }
  function squareThumb(img, size) {
    var s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas');
    c.width = c.height = size;
    c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', .85);
  }
  function editContact(id, catId) {
    var c = id ? D.contacts.filter(function (x) { return x.id === id; })[0] : { id: uid(), name: '', phone: '', email: '', org: '', address: '', notes: '', cat: catId || '' };
    var photo = c.photo || '';
    var F = [['name', 'Name', 'text'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['org', 'Company / role', 'text'], ['address', 'Address', 'text'], ['notes', 'Notes', 'text']];
    var catOpts = D.categories.map(function (k) { return '<option value="' + k.id + '"' + (contactCat(c) === k.id ? ' selected' : '') + '>' + esc(k.name) + '</option>'; }).join('') +
      '<option value=""' + (contactCat(c) === '' ? ' selected' : '') + '>No category</option>';
    openSheet('<div class="sh-title">' + (id ? 'Edit contact' : 'New contact') + '</div>' +
      '<div class="avwrap"><div id="avPrev">' + avatar(c, true) + '</div><div class="btns"><button class="btn sm g" id="avPick" data-icon="camera">' + (photo ? 'Change photo' : 'Add photo') + '</button>' +
      '<button class="btn sm g" id="avDel"' + (photo ? '' : ' style="display:none"') + '>Remove</button></div></div>' +
      F.map(function (f) { return '<label class="l">' + f[1] + '</label><input class="fld" data-cf="' + f[0] + '" type="' + f[2] + '" value="' + esc(c[f[0]] || '') + '">'; }).join('') +
      '<label class="l">Category</label><select class="fld" id="cCat">' + catOpts + '</select>' +
      '<button class="btn full" id="cSave">Save</button>' + (id ? '<button class="btn r full" id="cDel" data-icon="trash">Delete contact</button>' : ''), { tall: true });
    function preview() { $('#avPrev').innerHTML = avatar({ name: $('[data-cf=name]').value || c.name, cat: $('#cCat').value, photo: photo }, true); $('#avDel').style.display = photo ? '' : 'none'; $('#avPick').lastChild.textContent = photo ? 'Change photo' : 'Add photo'; }
    $('#avPick').addEventListener('click', function () {
      pickImage(function (img) { photo = storeImage('av_' + c.id.replace(/[^a-z0-9]/g, '') + '_' + Date.now().toString(36) + '.jpg', squareThumb(img, 320), true); preview(); });
    });
    $('#avDel').addEventListener('click', function () { photo = ''; preview(); });
    $('#cCat').addEventListener('change', preview);
    $('#cSave').addEventListener('click', function () {
      $$('[data-cf]').forEach(function (i) { c[i.dataset.cf] = i.value.trim(); });
      if (!c.name) { toast('Please enter a name'); return; }
      c.cat = $('#cCat').value; c.photo = photo;
      renameTags(c); if (pageEl) refreshTags(pageEl);
      if (!id) D.contacts.push(c);
      save(); toast('Contact saved'); openContacts(pickMode, contactCat(c));
    });
    if (id) $('#cDel').addEventListener('click', function () {
      dialog({ title: 'Delete ' + c.name + '?', ok: 'Delete', danger: true }).then(function (ok) { if (!ok) return; D.contacts = D.contacts.filter(function (x) { return x.id !== id; }); save(); openContacts(pickMode, contactCat(c)); });
    });
  }

  // ---------- autofill (My Info) ----------
  function openAutofill() {
    var filled = D.profile.filter(function (f) { return f.value; });
    openSheet('<div class="sh-title">Autofill<span class="sp"></span><button class="btn sm g" id="aEdit" data-icon="edit">Edit</button></div>' +
      (filled.length ? filled.map(function (f) { return '<div class="row" data-afi="' + f.id + '"><div class="ico">' + ic('bolt') + '</div><div class="grow"><div class="t">' + esc(f.label) + '</div><div class="s">' + esc(f.value) + '</div></div></div>'; }).join('') +
        '<button class="btn g full" id="aAll">Insert all my info</button>'
        : '<div class="empty">Your saved info will show here. Tap Edit to fill in your name, phone, insurance and more once, then insert it into any page with one tap.</div>'));
    $('#aEdit').addEventListener('click', function () { openMyInfo(true); });
    $$('[data-afi]').forEach(function (r) { r.addEventListener('click', function () { var f = D.profile.filter(function (x) { return x.id === r.dataset.afi; })[0]; closeSheet(); insertText(f.value + ' '); }); });
    var all = $('#aAll'); if (all) all.addEventListener('click', function () {
      closeSheet(); insertHTML(filled.map(function (f) { return '<b>' + esc(f.label) + ':</b> ' + esc(f.value); }).join('<br>') + '<br>');
    });
  }
  function openMyInfo(backToAutofill) {
    openSheet('<div class="sh-title">My info (autofill)</div><p style="color:#6b7489;font-size:14px;margin-top:-6px">Fill these in once. In any page, tap the ⚡ button to insert them.</p>' +
      D.profile.map(function (f) { return '<label class="l">' + esc(f.label) + '</label><input class="fld" data-pf="' + f.id + '" value="' + esc(f.value) + '">'; }).join('') +
      '<button class="btn g full" id="pAdd" data-icon="plus">Add another field</button><button class="btn full" id="pSave">Save</button>', { tall: true });
    function grab() { $$('[data-pf]').forEach(function (i) { var f = D.profile.filter(function (x) { return x.id === i.dataset.pf; })[0]; if (f) f.value = i.value.trim(); }); }
    $('#pAdd').addEventListener('click', function () {
      grab();
      dialog({ title: 'New field', input: true, placeholder: 'e.g. Pharmacy', ok: 'Add' }).then(function (v) { v = (v || '').trim(); if (!v) return; D.profile.push({ id: uid(), label: v, value: '' }); save(); openMyInfo(backToAutofill); });
    });
    $('#pSave').addEventListener('click', function () { grab(); save(); toast('Saved'); if (backToAutofill) openAutofill(); else openSettings(); });
  }

  // ---------- settings ----------
  function openSettings() {
    var v = (N.version() || '?|0').split('|');
    openSheet('<div class="sh-title">Settings</div>' +
      (WEB ? '' : '<div class="row" id="sKey"><div class="ico r">' + ic('key') + '</div><div class="grow"><div class="t">Reveal signature key</div><div class="s">The key that signs every update of this app</div></div></div>') +
      '<div class="row" id="sInfo"><div class="ico">' + ic('bolt') + '</div><div class="grow"><div class="t">My info (autofill)</div><div class="s">Name, phone, insurance and more</div></div></div>' +
      (D.privateHidden ? '<div class="row" id="sShowPriv"><div class="ico">' + ic('lock') + '</div><div class="grow"><div class="t">Show the Private tab again</div><div class="s">It starts empty with a new PIN</div></div></div>' : '') +
      '<div class="row" id="sPin"><div class="ico">' + ic('lock') + '</div><div class="grow"><div class="t">Private section PIN</div><div class="s">' + (D.vault ? 'Change your PIN' : 'Not set up yet — open the Private tab') + '</div></div></div>' +
      '<div class="row" id="sExport"><div class="ico">' + ic('share') + '</div><div class="grow"><div class="t">Share all notes as text</div><div class="s">Send a copy to email, Drive and so on (Private pages not included)</div></div></div>' +
      '<div class="row"><div class="ico">' + ic('info') + '</div><div class="grow"><div class="t">About</div><div class="s">Accendra Notes · version ' + esc(v[0]) + ' (build ' + esc(v[1]) + ')</div></div></div>');
    if ($('#sKey')) $('#sKey').addEventListener('click', openKey);
    $('#sInfo').addEventListener('click', function () { openMyInfo(false); });
    $('#sPin').addEventListener('click', function () { closeSheet(); changePin(); });
    var sp = $('#sShowPriv'); if (sp) sp.addEventListener('click', function () { D.privateHidden = false; save(); renderTabs(); closeSheet(); toast('Private tab is back'); });
    $('#sExport').addEventListener('click', exportText);
  }
  function openKey() {
    openSheet('<div class="sh-title">Signature key</div><div class="warn"><b>Development builds only.</b> This app carries its own signing key so it can never be lost. Anyone with a copy of this APK can read it. Remove it before you share the app publicly.</div>' +
      '<button class="btn o full" id="kReveal" data-icon="key">Reveal key</button><div id="kOut"></div>', { tall: true });
    $('#kReveal').addEventListener('click', function () {
      var s = {}, k = {};
      try { s = JSON.parse(N.signatureInfo() || '{}'); } catch (e) {}
      try { k = JSON.parse(N.readAsset('signing-key.json') || '{}'); } catch (e) {}
      $('#kReveal').remove();
      $('#kOut').innerHTML =
        '<div class="group">This install is signed by</div><div class="kv"><div>SHA-256</div><div>' + esc(s.sha256 || s.error || '?') + '</div><div>Owner</div><div>' + esc(s.subject || '') + '</div><div>Valid</div><div>' + esc((s.validFrom || '') + ' to ' + (s.validTo || '')) + '</div></div>' +
        '<div class="group">Keystore</div><div class="kv"><div>Alias</div><div>' + esc(k.alias || '') + '</div><div>Password</div><div>' + esc(k.password || '') + '</div><div>Type</div><div>PKCS12 (.p12)</div></div>' +
        '<button class="btn g full" id="kCopyPw" data-icon="copy">Copy password</button>' +
        '<div class="group">Private key</div><div class="mono">' + esc(k.privateKeyPem || 'Not included in this build') + '</div>' +
        '<button class="btn g full" id="kCopyKey" data-icon="copy">Copy private key</button>' +
        '<button class="btn full" id="kShare" data-icon="share">Share full key backup</button>' +
        '<p style="color:#6b7489;font-size:13px">The backup is text: the keystore file in base64, its password and the certificate. With it, anyone can rebuild updates that install over this app.</p>';
      hydrateIcons($('#kOut'));
      $('#kCopyPw').addEventListener('click', function () { N.copy('Keystore password', k.password || ''); toast('Password copied'); });
      $('#kCopyKey').addEventListener('click', function () { N.copy('Private key', k.privateKeyPem || ''); toast('Private key copied'); });
      $('#kShare').addEventListener('click', function () {
        N.share('Accendra Notes signing key backup', 'Accendra Notes signing key backup\n\nAlias: ' + k.alias + '\nPassword: ' + k.password + '\nSHA-256: ' + (s.sha256 || '') +
          '\n\nKeystore (.p12, base64):\n' + k.keystoreP12Base64 + '\n\n' + k.certificatePem + '\n\n' + k.privateKeyPem + '\n');
      });
    });
  }
  function plainOf(p) {
    if (p.items) return p.items.map(function (i) { return ['[ ] ', '[✓] ', '[✗] '][i.state] + textOf((i.html || '').replace(/<br\s*\/?>|<\/div>/gi, '\n')); }).join('\n');
    return textOf((p.html || '').replace(/<br\s*\/?>|<\/div>|<\/li>/gi, '\n')).trim();
  }
  function exportText() {
    commitEdits();
    var out = ['Accendra Notes export — ' + new Date().toLocaleString(), ''];
    D.tabs.forEach(function (t) {
      var ps = pagesOf(t.id).filter(function (p) { return !isBlank(p); }); if (!ps.length) return;
      out.push('==== ' + t.name + ' ====');
      ps.forEach(function (p) { out.push('', '## ' + displayTitle(p) + '  (' + fmtDate(p.created) + ')' + (p.labels.length ? '  [' + p.labels.join(', ') + ']' : ''), plainOf(p)); });
      out.push('');
    });
    N.share('Accendra Notes', out.join('\n'));
  }

  // ---------- page menu ----------
  function openMenu() {
    commitEdits();
    openSheet('<div class="sh-title">Page</div>' +
      '<div class="row" id="mNew"><div class="ico">' + ic('plus') + '</div><div class="grow"><div class="t">New page at the end</div></div></div>' +
      '<div class="row" id="mRead"><div class="ico">' + ic('speaker') + '</div><div class="grow"><div class="t">Read this page aloud</div></div></div>' +
      '<div class="row" id="mImg"><div class="ico">' + ic('image') + '</div><div class="grow"><div class="t">Add a picture</div></div></div>' +
      '<div class="row" id="mLabel"><div class="ico o">' + ic('tag') + '</div><div class="grow"><div class="t">Add a label</div></div></div>' +
      '<div class="row" id="mShare"><div class="ico">' + ic('share') + '</div><div class="grow"><div class="t">Share this page</div></div></div>' +
      '<div class="row" id="mInfo"><div class="ico">' + ic('bolt') + '</div><div class="grow"><div class="t">My info (autofill)</div></div></div>' +
      '<div class="row" id="mSettings"><div class="ico">' + ic('gear') + '</div><div class="grow"><div class="t">Settings</div></div></div>' +
      '<div class="row" id="mDel"><div class="ico r">' + ic('trash') + '</div><div class="grow"><div class="t">Delete this page</div></div></div>');
    $('#mNew').addEventListener('click', function () {
      closeSheet(); var ps = curPages(); var last = ps[ps.length - 1];
      if (isBlank(last)) { goTo(cur.tab, ps.length - 1); return; }
      newPage(cur.tab); save(); goTo(cur.tab, curPages().length - 1);
    });
    $('#mLabel').addEventListener('click', function () { closeSheet(); addLabel(); });
    $('#mRead').addEventListener('click', function () { closeSheet(); readAloud(false); });
    $('#mImg').addEventListener('click', function () { closeSheet(); savedRange = null; pickImage(); });
    $('#mShare').addEventListener('click', function () { var p = curPage(); N.share(displayTitle(p), displayTitle(p) + '\n\n' + plainOf(p)); });
    $('#mInfo').addEventListener('click', function () { openMyInfo(false); });
    $('#mSettings').addEventListener('click', openSettings);
    $('#mDel').addEventListener('click', function () {
      dialog({ title: 'Delete this page?', text: 'This cannot be undone.', ok: 'Delete', danger: true }).then(function (ok) {
        if (!ok) return; closeSheet(); removePage(curPage()); save(); renderPage();
      });
    });
  }

  // ---------- back button & lifecycle (called from Android) ----------
  window.appBack = function () {
    if ($('#ring').classList.contains('show')) { stopRing(); return true; }
    if (voiceOn) { if (vState === 'finishing') endVoiceUi(); else stopVoice(); return true; }
    if (reading) { stopReading(); return true; }
    if ($('#viewer').classList.contains('show')) { closeViewer(); return true; }
    if ($('#dialog').classList.contains('show')) { finish(false); return true; }
    if (sheetOpen()) { closeSheet(); return true; }
    if (cover.classList.contains('open')) { closeBook(); return true; }
    return false;
  };
  window.appPause = function () { commitEdits(); save(true); if (picking) return; lockPrivate(true); };

  // ---------- boot ----------
  function init() {
    load();
    hydrateIcons(document);
    $$('.spiral').forEach(function (sp) { sp.innerHTML = new Array(11).join('<i></i>'); });
    stage = $('#stage');
    cur.tab = tabById(D.lastTab) && D.lastTab !== PRIVATE ? D.lastTab : D.tabs[0].id;
    cur.i = D.lastIndex[cur.tab] || 0;
    initCover(); initFlip(); initPageEvents(); initMarginStamps(); initPictures(); initFormatBar(); initSpeech(); initTabs();
    $('#btnCover').addEventListener('click', closeBook);
    $('#btnSearch').addEventListener('click', function () { openSearch(''); });
    $('#btnBookmarks').addEventListener('click', openBookmarks);
    $('#btnContacts').addEventListener('click', function () { openContacts(false); });
    if (WEB) {
      $('#btnAlarms').classList.add('locked');
      $('#btnAlarms').insertAdjacentHTML('beforeend', '<span class="lk">' + ic('lock') + '</span>');
      $('#btnAlarms').addEventListener('click', function () { dialog({ title: 'Blocked on iPhone', text: 'Alarms need the phone\'s own alarm system, so they only work in the Android app. Timed to-dos still work here: they are highlighted, and an alert pops up if the app is open at that time.', ok: 'OK', cancel: false }); });
      startWebReminders();
      if (!N.storageOk) setTimeout(function () { dialog({ title: 'Notes won\'t be saved', text: 'This browser is blocking storage (often Private Browsing). You can try the app, but notes disappear when you close it.', ok: 'OK', cancel: false }); }, 800);
    } else $('#btnAlarms').addEventListener('click', openAlarms);
    $('#btnMenu').addEventListener('click', openMenu);
    $('#btnLock').addEventListener('click', function () { lockPrivate(false); });
    $('#scrim').addEventListener('click', closeSheet);
    $('#dialog').addEventListener('click', function (e) { var b = e.target.closest('[data-dlg]'); if (b) finish(b.dataset.dlg === '1'); else if (e.target.id === 'dialog') finish(false); });
    $('#sheetBody').addEventListener('click', function (e) {
      var h = e.target.closest('[data-hi]'); if (!h) return;
      D.hiColor = h.dataset.hi === 'none' ? D.hiColor : h.dataset.hi; $('#hiSwatch').style.background = D.hiColor; save();
      var c = h.dataset.hi; closeSheet(); highlight(c);
    });
    refreshAlarms();
    renderTabs(); renderPage();
    requestAnimationFrame(function () { $('#shine').classList.add('go'); });
    if (location.hash === '#open') openBook();
    if (location.hash === '#settings') openSettings();
    if (location.hash === '#flip') { openBook(); var f = beginFlip(1); flipping = f; progressFlip(f, 0.45); }
  }
  init();
})();
