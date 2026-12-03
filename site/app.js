(() => {
  'use strict';

  // ---------- Constants ----------
  const CATEGORIES = {
    law:        { name: 'Law',             dark: '#ff6b6b', light: '#c92a2a' },
    history:    { name: 'History',         dark: '#ffa94d', light: '#d9480f' },
    wisdom:     { name: 'Wisdom & Poetry', dark: '#ffd43b', light: '#a07800' },
    major:      { name: 'Major Prophets',  dark: '#a9e34b', light: '#5c940d' },
    minor:      { name: 'Minor Prophets',  dark: '#38d9a9', light: '#0b7285' },
    gospels:    { name: 'Gospels',         dark: '#4dabf7', light: '#1864ab' },
    acts:       { name: 'Acts',            dark: '#91a7ff', light: '#3b5bdb' },
    paul:       { name: 'Paul’s Letters', dark: '#da77f2', light: '#862e9c' },
    general:    { name: 'General Letters', dark: '#f783ac', light: '#c2255c' },
    revelation: { name: 'Revelation',      dark: '#e9ecef', light: '#343a40' },
  };
  const catKeys = Object.keys(CATEGORIES);
  const PALETTES = {
    dark:  { bg: '#000000', line: '#3a3a4a', sep: '#2a2a38', label: '#c9c9d6', sub: '#9a9aae', sel: '#ffffff', halo: '#000000', marker: '#ffd43b', hoverCh: 'rgba(255,255,255,.18)', focus: '#ffffff', barText: '#08080c' },
    light: { bg: '#ffffff', line: '#b9b9c6', sep: '#d5d5df', label: '#262633', sub: '#55556a', sel: '#111111', halo: '#ffffff', marker: '#c2410c', hoverCh: 'rgba(0,0,0,.10)', focus: '#111111', barText: '#ffffff' },
  };
  // Bible.com (YouVersion) translation ids used for "Read" links. No verse text is hosted on this site.
  // Bible.com (YouVersion) translations for "Read" links, loaded from content/versions.json. No verse text is hosted.
  let VERSIONS = { NIV: { id: 111, name: 'New International Version', lang: 'en' } };
  // Languages for the translation picker, in display order: [English name, native name]
  const LANG_NAMES = {
    en: ['English', 'English'], es: ['Spanish', 'Español'], pt: ['Portuguese', 'Português'], fr: ['French', 'Français'],
    de: ['German', 'Deutsch'], ru: ['Russian', 'Русский'], it: ['Italian', 'Italiano'], ko: ['Korean', '한국어'],
    pcm: ['Nigerian Pidgin', 'Naijá'], yo: ['Yoruba', 'Yorùbá'], ig: ['Igbo', 'Igbo'], ha: ['Hausa', 'Hausa'],
    sw: ['Swahili', 'Kiswahili'], am: ['Amharic', 'አማርኛ'], om: ['Oromo', 'Afaan Oromoo'], ti: ['Tigrinya', 'ትግርኛ'],
    ln: ['Lingala', 'Lingála'], kg: ['Kikongo (Kituba)', 'Kikongo ya Leta'], lua: ['Tshiluba', 'Tshiluba'],
    zu: ['Zulu', 'isiZulu'], xh: ['Xhosa', 'isiXhosa'], af: ['Afrikaans', 'Afrikaans'], ki: ['Kikuyu', 'Gĩkũyũ'], luo: ['Luo', 'Dholuo'],
    tl: ['Tagalog', 'Tagalog'], ceb: ['Cebuano', 'Cebuano'], ilo: ['Ilocano', 'Ilokano'],
    zh: ['Chinese (Simplified)', '简体中文'], ml: ['Malayalam', 'മലയാളം'], ta: ['Tamil', 'தமிழ்'], te: ['Telugu', 'తెలుగు'], hi: ['Hindi', 'हिन्दी'],
  };
  const pickers = [];
  const VERSION = '0.30.0';
  let CONFIG = {}, PEOPLE = [], TOPICS = [], PLANS = [], FEATURED_WORDS = [];
  const EMBED = new URLSearchParams(location.search).get('embed') === '1';
  const BUCKETS = 32;
  const AXIS_H = 84;          // px reserved under the baseline
  const BAR_MAX = 30;         // px height of the tallest chapter bar
  const MARGIN = 14;
  const PAGE = 60;            // list items per "show more"
  const DEFAULT_VOTES = 7;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Animations run on larger screens with a mouse or trackpad, unless the person asked for less motion.
  // Automated browsers get them only when asked (?motion=on), so tests see the page at rest.
  const desktopQuery = matchMedia('(pointer: fine) and (min-width: 1000px)');
  const motionForced = new URLSearchParams(location.search).get('motion');
  const motionOn = () => (motionForced === 'on' ? true : motionForced === 'off' ? false
    : settings.motion && !reducedMotion && desktopQuery.matches && !navigator.webdriver);

  const $ = (id) => document.getElementById(id);
  const el = {
    viz: $('viz'), base: $('baseCanvas'), overlay: $('overlayCanvas'), tooltip: $('tooltip'),
    loading: $('loading'), legend: $('legend'), tagline: $('tagline'), count: $('count'),
    controls: $('controls'), search: $('search'), searchError: $('searchError'), bookList: $('bookList'),
    theme: $('theme'), fromSel: $('fromSel'), toSel: $('toSel'), votes: $('votes'), votesOut: $('votesOut'),
    notesOnly: $('notesOnly'),
    panel: $('panel'), panelTitle: $('panelTitle'), panelBody: $('panelBody'), announcer: $('announcer'),
    about: $('about'), settings: $('settings'), installBtn: $('installBtn'), installHelp: $('installHelp'),
  };
  const bctx = el.base.getContext('2d');
  const octx = el.overlay.getContext('2d');

  // ---------- Settings (stored per device) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('bc.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('bc.' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
  };
  // Interface languages. A language is "listed" (in Settings and picked from the device) once it is complete
  // and reviewed; until then it can be previewed with ?lang=xx. Each has its own default Bible.com translation.
  const LANGS = {
    en: { name: 'English', locale: 'en-US', bible: 'NIV', listed: true },
    es: { name: 'Español', locale: 'es', bible: 'NVI', listed: true },
    pt: { name: 'Português', locale: 'pt-BR', bible: 'NVI-PT', listed: true },
    fr: { name: 'Français', locale: 'fr-FR', bible: 'S21', listed: true },
    ko: { name: '한국어', locale: 'ko-KR', bible: 'KRV', listed: true },
    zh: { name: '简体中文', locale: 'zh-CN', bible: 'CUNPSS', listed: true },
  };
  // Language: a ?lang= link wins, then the saved choice, then the device language.
  const urlLang = new URLSearchParams(location.search).get('lang');
  const deviceLang = /^zh-(tw|hk|mo|hant)/i.test(navigator.language || '') ? 'en' : (navigator.language || 'en').toLowerCase().slice(0, 2);
  const savedLang = store.get('lang', LANGS[deviceLang] && LANGS[deviceLang].listed ? deviceLang : 'en');
  const LANG = LANGS[urlLang] ? urlLang : LANGS[savedLang] && LANGS[savedLang].listed ? savedLang : 'en';
  // a field in the reader's language when it has been written, else the English: loc(day, 'title') reads title_es in Spanish
  const loc = (o, k) => (o && LANG !== 'en' && o[k + '_' + LANG]) || (o && o[k]);
  document.documentElement.lang = LANG;
  const settings = {
    // an embed can fix its colors with ?colors=light or dark, without changing the visitor's own setting
    appearance: (EMBED && ['light', 'dark'].includes(new URLSearchParams(location.search).get('colors'))) ? new URLSearchParams(location.search).get('colors') : store.get('appearance', 'system'),
    contrast: store.get('contrast', false),
    kids: store.get('kids', false),
    textsize: store.get('textsize', 'standard'),
    readable: store.get('readable', false),
    arcStyle: store.get('arcStyle', 'rainbow'),
    motion: store.get('motion', true),
    version: store.get('version', LANGS[LANG].bible),
    version2: store.get('version2', ''),
  };

  // ---------- Translation ----------
  // English text is the key. A watcher translates text as it appears on the page, so the
  // rest of the code can stay in English. Missing translations simply show the English.
  const I18N = { strings: {}, patterns: [] };
  const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function tr(text) {
    if (LANG === 'en' || !text) return text;
    const m = String(text).match(/^(\s*)([\s\S]*?)(\s*)$/);
    const core = m[2].replace(/\s+/g, ' ');
    if (!core) return text;
    let out = I18N.strings[core];
    if (out === undefined) {
      for (const [re, v] of I18N.patterns) {
        const r = core.match(re);
        if (r) { out = v.replace(/\{(\w+)\}/g, (_, k) => tr(r.groups[k])); break; }
      }
    }
    return out === undefined ? text : m[1] + out + m[3];
  }
  const lastOut = new WeakMap();
  const I18N_ATTRS = ['placeholder', 'aria-label', 'title', 'label', 'alt'];
  function translateText(node) {
    if (lastOut.get(node) === node.data) return;
    const out = tr(node.data);
    if (out !== node.data) node.data = out;
    lastOut.set(node, node.data);
  }
  function translateAttr(elm, a) {
    const v = elm.getAttribute(a);
    if (v === null) return;
    const out = tr(v);
    if (out !== v) elm.setAttribute(a, out);
  }
  function translateTree(root) {
    if (root.nodeType === 3) { if (!root.parentElement?.closest('[lang="en"]')) translateText(root); return; }
    if (root.nodeType !== 1 || root.closest?.('script, style, [lang="en"]')) return;
    for (const a of I18N_ATTRS) if (root.hasAttribute(a)) translateAttr(root, a);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) { if (!n.parentElement.closest('script, style, [lang="en"]')) translateText(n); }
      else for (const a of I18N_ATTRS) if (n.hasAttribute(a)) translateAttr(n, a);
    }
  }
  function startTranslating() {
    if (LANG === 'en') return;
    translateTree(document.body);
    document.title = tr(document.title);
    new MutationObserver((muts) => {
      for (const mu of muts) {
        if (mu.type === 'childList') mu.addedNodes.forEach(translateTree);
        else if (mu.type === 'characterData') { if (!mu.target.parentElement?.closest('[lang="en"]')) translateText(mu.target); }
        else if (mu.type === 'attributes') translateAttr(mu.target, mu.attributeName);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS });
  }
  const darkQuery = matchMedia('(prefers-color-scheme: dark)');
  const contrastQuery = matchMedia('(prefers-contrast: more)');
  let pal = PALETTES.dark, isLight = false, highContrast = false;
  function applyAppearance() {
    isLight = settings.appearance === 'light' || (settings.appearance === 'system' && !darkQuery.matches);
    highContrast = settings.contrast || contrastQuery.matches;
    pal = isLight ? PALETTES.light : PALETTES.dark;
    document.documentElement.dataset.theme = isLight ? 'light' : 'dark';
    document.documentElement.dataset.contrast = highContrast ? 'more' : 'normal';
    document.documentElement.dataset.kids = settings.kids ? 'on' : 'off';
    document.documentElement.dataset.textsize = settings.textsize;
    document.documentElement.dataset.readable = settings.readable ? 'on' : 'off';
    document.documentElement.dataset.motion = motionOn() ? 'on' : 'off';
    document.querySelector('meta[name=theme-color]').content = pal.bg;
    buildColors();
    renderArcStyles();
    if (N) { renderLegend(); drawBase(); renderPanel(); }
  }
  darkQuery.addEventListener?.('change', applyAppearance);
  desktopQuery.addEventListener?.('change', applyAppearance);
  contrastQuery.addEventListener?.('change', applyAppearance);

  // ---------- Data ----------
  // Book order on the line: Bible order or approximate chronological order (by when events happen).
  const CHRONO = 'Gen Job Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Chr Ps 1Kgs Prov Eccl Song 2Chr 2Kgs Jonah Amos Hos Isa Mic Nah Zeph Hab Jer Lam Obad Joel Ezek Dan Ezra Hag Zech Esth Neh Mal Matt Mark Luke John Acts Jas Gal 1Thess 2Thess 1Cor 2Cor Rom Eph Phil Col Phlm 1Tim Titus 1Pet 2Tim 2Pet Heb Jude 1John 2John 3John Rev'.split(' ');
  let POS, INV, CHAP_OF, NT_POS = 0, BOOKS_BY_POS = [], CHAPTERS_BY_POS = [];
  function setOrder(order) {
    POS = new Uint16Array(TOTAL); INV = new Uint16Array(TOTAL);
    const seq = order === 'chrono' ? CHRONO.map(o => BOOKS.findIndex(b => b.osis === o)) : BOOKS.map((_, i) => i);
    let p = 0;
    for (const bi of seq) {
      const b = BOOKS[bi];
      b.pos = p;
      for (let v = b.start; v < b.end; v++) { POS[v] = p; INV[p] = v; p++; }
    }
    BOOKS_BY_POS = seq.map(i => BOOKS[i]);
    CHAPTERS_BY_POS = [...chapters].sort((a, b) => POS[a.start] - POS[b.start]);
    NT_POS = Math.min(...BOOKS.slice(39).map(b => b.pos));
  }
  let BOOKS, TOTAL, N = 0, F, T, E, V, verseBook, verseChap, verseNum, chapters, NT_START;
  const noteMap = new Map();
  let hasNote = new Uint8Array(0);
  // links hidden from the map: reviewed reports for everyone (content/weak-links.json) and the reader's own choice on this device
  let hiddenLink = new Uint8Array(0), WEAK = [];
  let wordIndex = null, INTROS = {}, REFLECT = {};

  // Cross references come packed (variable-length numbers, gzip) where the browser can unpack them,
  // which is about a third of the size of refs.bin. Older browsers get refs.bin as before.
  async function loadRefs() {
    const plainBin = () => fetch('data/refs.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
    if (typeof DecompressionStream !== 'function') return plainBin();
    try {
      const r = await fetch('data/refs.v3.gz');
      if (!r.ok) throw new Error(r.status);
      const bytes = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      // refs.v3: the number of links, then four columns (from, to, toEnd, votes) as variable-length numbers.
      // "from" goes up in steps; "to" is a step from the previous "to" while "from" stays the same, else from "from"
      const next = () => { let x = 0, sh = 0, b; do { b = bytes[p++]; x += (b & 127) * 2 ** sh; sh += 7; } while (b & 128); return x; };
      const unzig = (x) => (x & 1 ? -(x + 1) / 2 : x / 2);
      let p = 0;
      const n = next(), q = new Uint16Array(n * 4);
      for (let i = 0, f = 0; i < n; i++) { f += next(); q[i * 4] = f; }
      for (let i = 0; i < n; i++) { const same = i > 0 && q[i * 4] === q[i * 4 - 4]; q[i * 4 + 1] = (same ? q[i * 4 - 3] : q[i * 4]) + unzig(next()); }
      for (let i = 0; i < n; i++) q[i * 4 + 2] = q[i * 4 + 1] + next();
      for (let i = 0; i < n; i++) q[i * 4 + 3] = next();
      return q.buffer;
    } catch { return plainBin(); }
  }
  // book introductions and reflection questions are fetched once the map is showing
  let studyTextPromise = null;
  function loadStudyText() {
    if (studyTextReady) return Promise.resolve();
    if (!studyTextPromise) {
      const getJSON = (u) => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
      studyTextPromise = Promise.all([
        getJSON('content/book-intros.json').then(x => { INTROS = Object.fromEntries(x.map(b => [b.osis, b])); }),
        getJSON('content/reflect.json').then(x => { REFLECT = x; }),
      ]).then(() => { studyTextReady = true; }).catch(() => { studyTextPromise = null; });
    }
    return studyTextPromise;
  }
  async function loadData() {
    const getJSON = (u) => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    const [meta, bin, themes, notes, journeys, series] = await Promise.all([
      getJSON('data/books.json'),
      loadRefs(),
      getJSON('content/themes.json'), getJSON('content/notes.json'), getJSON('content/journeys.json'),
      getJSON('content/series.json').catch(() => ({ enabled: false })),
      getJSON('content/versions.json').then(list => { VERSIONS = Object.fromEntries(list.map(v => [v.key || v.code, v])); }).catch(() => {}),
      getJSON('content/config.json').then(c => { CONFIG = c; }).catch(() => {}),
      getJSON('content/people-places.json').then(x => { PEOPLE = x; }).catch(() => {}),
      getJSON('content/topics.json').then(x => { TOPICS = x; }).catch(() => {}),
      getJSON('content/plans.json').then(x => { PLANS = x; }).catch(() => {}),
      getJSON('content/words.json').then(x => { FEATURED_WORDS = x.map(w => w.id); }).catch(() => {}),
      getJSON('content/weak-links.json').then(x => { WEAK = x.hidden || []; }).catch(() => {}),
    ]);
    window.THEMES = themes; window.NOTES = notes; window.JOURNEYS = journeys; window.SERIES = series;
    BOOKS = meta.books; TOTAL = meta.totalVerses;
    await applyLanguageData();
    const raw = new Uint16Array(bin);
    const n = raw.length / 4;
    F = new Uint16Array(n); T = new Uint16Array(n); E = new Uint16Array(n); V = new Uint16Array(n);
    for (let i = 0; i < n; i++) { F[i] = raw[i * 4]; T[i] = raw[i * 4 + 1]; E[i] = raw[i * 4 + 2]; V[i] = raw[i * 4 + 3]; }

    verseBook = new Uint8Array(TOTAL); verseChap = new Uint16Array(TOTAL); verseNum = new Uint16Array(TOTAL);
    chapters = [];
    BOOKS.forEach((b, bi) => {
      let s = b.start;
      b.end = b.start + b.chapters.reduce((a, c) => a + c, 0);
      b.chapterStart = [];
      b.chapters.forEach((count, ci) => {
        b.chapterStart.push(s);
        chapters.push({ book: bi, chapter: ci + 1, start: s, count });
        for (let v = 0; v < count; v++) { verseBook[s + v] = bi; verseChap[s + v] = ci + 1; verseNum[s + v] = v + 1; }
        s += count;
      });
    });
    NT_START = BOOKS[39].start;
    CHAP_OF = new Uint16Array(TOTAL);
    chapters.forEach((c, n) => { for (let v = 0; v < c.count; v++) CHAP_OF[c.start + v] = n; });
    setOrder(state.order);

    // "Why it connects" notes, matched to the data in either direction
    const pairKey = (a, b) => Math.min(a, b) * 65536 + Math.max(a, b);
    const wanted = new Map();
    for (const { from: a, to: b, type, note: text } of (window.NOTES || [])) {
      const ia = osisToIndex(a), ib = osisToIndex(b);
      if (ia >= 0 && ib >= 0) wanted.set(pairKey(ia, ib), { type, text });
    }
    hasNote = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const note = wanted.get(pairKey(F[i], T[i]));
      if (note) { hasNote[i] = 1; noteMap.set(i, note); }
    }
    N = n;
    markHidden();
  }
  const myHidden = () => store.get('hiddenLinks', []);
  function markHidden() {
    const key = (a, b) => Math.min(a, b) * 65536 + Math.max(a, b);
    const all = new Map([...WEAK.map(x => [x[0], x[1], 'reviewed']), ...myHidden().map(x => [x[0], x[1], 'mine'])]
      .map(([a, b, why]) => [key(osisToIndex(a), osisToIndex(b)), why]));
    hiddenLink = new Uint8Array(N);
    for (let i = 0; i < N; i++) { const w = all.get(key(F[i], T[i])); if (w) hiddenLink[i] = w === 'mine' ? 2 : 1; }
  }
  // the report form on GitHub, filled in with this connection
  function weakUrl(i) {
    const q = new URLSearchParams({ template: 'weak_link.yml', labels: 'weak-link', title: `Weak link: ${refLabel(F[i])} and ${refLabel(T[i], E[i])}`, from: toOsis(F[i]), to: toOsis(T[i]), details: `Link: ${cleanUrl()}` });
    return `https://github.com/JoeMighty/BibleConnections/issues/new?${q}`;
  }
  function setHidden(i, hide) {
    const pair = [toOsis(F[i]), toOsis(T[i])];
    const list = myHidden().filter(x => !(x[0] === pair[0] && x[1] === pair[1]));
    if (hide) list.push(pair);
    store.set('hiddenLinks', list);
    // keep the connection open so it can be shown again straight away
    markHidden(); applyFilters({ panel: false }); state.selected = i; drawBase(); renderPanel();
    announce(hide ? 'Hidden on this device. You can show it again here or in Settings.' : 'Shown again.');
    renderHiddenCount();
  }

  // Book names in every language are loaded so references work in any language ("Juan 3:16", "João 3:16");
  // the interface strings, themes and journeys only for the reader's language.
  async function applyLanguageData() {
    const getJSON = (u) => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    const [T, es, pt] = await Promise.all([
      LANG === 'en' ? null : getJSON(`content/i18n/${LANG}.json`).catch(() => null),
      LANG === 'es' ? null : getJSON('content/i18n/books-es.json').catch(() => null),
      LANG === 'pt' ? null : getJSON('content/i18n/books-pt.json').catch(() => null),
    ]);
    const names = { es: LANG === 'es' ? T : es, pt: LANG === 'pt' ? T : pt };
    BOOKS.forEach((b, i) => {
      b.nameEn = b.name;
      b.nameEs = (names.es && names.es.books[i]) || b.name; b.namePt = (names.pt && names.pt.books[i]) || b.name;
      b.abbr = T && T.abbr ? T.abbr[i] : b.osis;
      if (T && T.books) { b.name = T.books[i]; if (!['es', 'pt'].includes(LANG)) b.nameLocal = T.books[i]; }
    });
    if (!T) return;
    I18N.strings = T.strings || {};
    I18N.patterns = Object.entries(T.patterns || {}).map(([k, v]) =>
      [new RegExp('^' + escRe(k).replace(/\\\{(\w+)\\\}/g, '(?<$1>[\\s\\S]+?)') + '$'), v]);
    for (const k of Object.keys(CATEGORIES)) CATEGORIES[k].name = (T.categories || {})[k] || CATEGORIES[k].name;
    // themes and journeys have a file per language once they are translated
    const has = T.content || [];
    const [themesEs, journeysEs] = await Promise.all([
      has.includes('themes') ? getJSON(`content/themes.${LANG}.json`).catch(() => []) : [],
      has.includes('journeys') ? getJSON(`content/journeys.${LANG}.json`).catch(() => []) : [],
    ]);
    for (const t of THEMES) Object.assign(t, themesEs.find(x => x.id === t.id) || {});
    for (const j of JOURNEYS) {
      const x = journeysEs.find(y => y.id === j.id);
      if (!x) continue;
      if (x.name) j.name = x.name;
      if (x.summary) j.summary = x.summary;
      (x.steps || []).forEach((st, n) => { if (j.steps[n]) for (const f of ['title', 'note', 'question']) if (st[f]) j.steps[n][f] = st[f]; });
    }
  }

  let entitiesPromise = null;
  const loadEntities = () => (entitiesPromise ||= fetch('data/entities.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { entitiesPromise = null; throw e; }));
  function loadWords() {
    if (!wordIndex) wordIndex = fetch('data/words.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    wordIndex.catch(() => { wordIndex = null; });
    return wordIndex;
  }
  function decodePostings(s) { let v = 0; return s.split(',').map(d => (v += parseInt(d, 36))); }

  // ---------- Reference helpers ----------
  const bookNameOf = (osis) => (BOOKS.find(b => b.osis === osis) || { name: osis }).name;
  function refLabel(start, end = start) {
    const b = BOOKS[verseBook[start]].name, c = verseChap[start], v = verseNum[start];
    if (end === start) return `${b} ${c}:${v}`;
    if (verseBook[end] === verseBook[start] && verseChap[end] === c) return `${b} ${c}:${v}-${verseNum[end]}`;
    return `${b} ${c}:${v} to ${refLabel(end)}`;
  }
  function rangeLabel(r) {
    if (r.entity) return r.entity.name;
    if (r.kind === 'words') return `“${r.query}”`;
    if (r.kind === 'book') return BOOKS[r.book].name;
    if (r.kind === 'chapter') return `${BOOKS[r.book].name} ${r.chapter}`;
    return refLabel(r.start, r.end - 1);
  }
  const toOsis = (v) => `${BOOKS[verseBook[v]].osis}.${verseChap[v]}.${verseNum[v]}`;
  function osisToIndex(osis) {
    const [bk, c, v] = osis.split('.');
    const bi = BOOKS.findIndex(b => b.osis === bk);
    if (bi < 0 || !c || !v) return -1;
    const b = BOOKS[bi];
    const ci = Math.min(Math.max(+c, 1), b.chapters.length) - 1;
    return b.chapterStart[ci] + Math.min(Math.max(+v, 1), b.chapters[ci]) - 1;
  }
  const vLabel = (ver) => (VERSIONS[ver] && VERSIONS[ver].label) || ver;
  // an optional second translation shown next to the first, for comparing
  const second = () => (settings.version2 && VERSIONS[settings.version2] && settings.version2 !== settings.version ? settings.version2 : '');
  function bibleUrl(start, end = start, chapterOnly = false, ver = settings.version) {
    // New Testament only versions open Old Testament passages in the NIV
    if (VERSIONS[ver].nt && verseBook[start] < 39) ver = 'NIV';
    const { id } = VERSIONS[ver], code = VERSIONS[ver].code || ver;
    const b = BOOKS[verseBook[start]], c = verseChap[start];
    if (chapterOnly) return `https://www.bible.com/bible/${id}/${b.usfm}.${c}.${code}`;
    // Bible.com does not support verse ranges in links, so a range opens at its first verse
    return `https://www.bible.com/bible/${id}/${b.usfm}.${c}.${verseNum[start]}.${code}`;
  }

  const ALIASES = {
    jn: 'John', jhn: 'John', mt: 'Matthew', mk: 'Mark', lk: 'Luke', ps: 'Psalms', psalm: 'Psalms', pss: 'Psalms',
    sos: 'Song of Songs', songofsolomon: 'Song of Songs', song: 'Song of Songs', canticles: 'Song of Songs',
    revelations: 'Revelation', rev: 'Revelation', phil: 'Philippians', phm: 'Philemon', philem: 'Philemon',
    jas: 'James', jdg: 'Judges', judg: 'Judges', ezk: 'Ezekiel', eze: 'Ezekiel', prov: 'Proverbs', eccles: 'Ecclesiastes',
    // Spanish
    salmo: 'Psalms', sal: 'Psalms', cantardeloscantares: 'Song of Songs', cantar: 'Song of Songs', apoc: 'Revelation',
    sanjuan: 'John', sanmateo: 'Matthew', sanmarcos: 'Mark', sanlucas: 'Luke', hch: 'Acts', stgo: 'James', ex: 'Exodus',
  };
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
    .replace(/^(iii|3rd|third)\s+/, '3').replace(/^(ii|2nd|second)\s+/, '2').replace(/^(i|1st|first)\s+/, '1')
    .replace(/[^\p{L}\p{N}]/gu, '');
  // edit distance with swapped letters counted as one change, for misspelled book names ("Phillipians")
  function editDistance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function findBook(q, allowPrefix) {
    const n = norm(q);
    if (!n) return -1;
    if (ALIASES[n]) return BOOKS.findIndex(b => b.nameEn === ALIASES[n]);
    // Portuguese names count too ("João 3:16"), except two-letter ones like Jó that would clash with English searches
    const names = (b) => [b.nameEn, b.nameEs, b.osis, b.abbr, b.nameLocal || '', norm(b.namePt).length > 2 ? b.namePt : ''].map(norm).filter(Boolean);
    let bi = BOOKS.findIndex(b => names(b).includes(n));
    if (bi < 0 && allowPrefix && n.length >= 2) {
      bi = BOOKS.findIndex(b => norm(b.name).startsWith(n));
      if (bi < 0) bi = BOOKS.findIndex(b => names(b).some(x => x.startsWith(n)));
    }
    // a near miss on a full book name: one change for short names, two for longer ones
    if (bi < 0 && n.length >= 4 && (allowPrefix || n.length >= 7)) {
      let best = -1, bestD = n.length >= 7 ? 3 : 2;
      BOOKS.forEach((b, i) => { for (const x of [norm(b.nameEn), norm(b.nameEs), norm(b.namePt)]) { const dd = editDistance(n, x); if (dd < bestD) { bestD = dd; best = i; } } });
      bi = best;
    }
    return bi;
  }
  function parseReference(input) {
    input = input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const m = input.trim().match(/^([1-3]?\s*\p{L}[\p{L} .]*?)\s*(\d+)?(?:\s*[:.\s：]\s*(\d+)(?:\s*-\s*(\d+))?)?\s*$/iu);
    if (!m) return null;
    // a bare word only counts as a book when it is a full book name ("Mark"); otherwise it is a word search
    const bi = findBook(m[1], !!m[2]);
    if (bi < 0) return null;
    const b = BOOKS[bi];
    if (!m[2]) return { kind: 'book', book: bi, start: b.start, end: b.end };
    const c = +m[2];
    if (c < 1 || c > b.chapters.length) return { error: `${b.name} has ${b.chapters.length} chapters.` };
    const cs = b.chapterStart[c - 1], cn = b.chapters[c - 1];
    if (!m[3]) return { kind: 'chapter', book: bi, chapter: c, start: cs, end: cs + cn };
    const v1 = +m[3], v2 = m[4] ? +m[4] : v1;
    if (v1 < 1 || v1 > cn) return { error: `${b.name} ${c} has ${cn} verses.` };
    return { kind: 'verse', book: bi, start: cs + v1 - 1, end: cs + Math.min(Math.max(v2, v1), cn) };
  }

  // ---------- State ----------
  const state = {
    minVotes: DEFAULT_VOTES, from: 'all', to: 'all', theme: '', colorMode: 'distance', notesOnly: false, order: 'bible',
    stage: 'arcs',     // which map fills the main area: 'arcs' (connections) or 'places'
    focus: null,       // {kind: book|chapter|verse|words, start, end, mask?, verses?, query?}
    selected: -1,      // index into refs
    hover: -1, hoverChapter: -1,
    mode: 'explore',   // explore | journeys | journey | insights
    journey: null,     // {j, step}
  };
  const view = { k: 1, tx: 0, ty: 0, fitK: 1, W: 0, H: 0, dpr: 1 };
  let filtered = new Int32Array(0);
  let focusList = new Int32Array(0);
  let themeMask = null;
  let listShown = PAGE, versesShown = 40;

  // ---------- Filtering ----------
  function selInterval(sel) {
    if (sel === 'all') return [0, TOTAL];
    if (sel === 'ot') return [0, NT_START];
    if (sel === 'nt') return [NT_START, TOTAL];
    const [kind, id] = sel.split(':');
    if (kind === 'book') { const b = BOOKS[+id]; return [b.start, b.end]; }
    const bs = BOOKS.filter(b => b.cat === id);
    return [bs[0].start, bs[bs.length - 1].end];
  }

  // a book at a glance: the books and verses it connects to most (all links on the map, whatever the filters),
  // the same numbers as its book page (/books/<name>/)
  function bookGlanceHTML(bi) {
    const other = new Uint32Array(BOOKS.length), deg = new Map();
    let total = 0;
    for (let i = 0; i < N; i++) {
      const a = verseBook[F[i]], z = verseBook[T[i]];
      if (a !== bi && z !== bi) continue;
      total++;
      if (a !== z) other[a === bi ? z : a]++;
      if (a === bi) deg.set(F[i], (deg.get(F[i]) || 0) + 1);
      if (z === bi && T[i] !== F[i]) deg.set(T[i], (deg.get(T[i]) || 0) + 1);
    }
    const loc = LANGS[LANG].locale, books = [...other].map((n, j) => [j, n]).filter(x => x[1]).sort((x, y) => y[1] - x[1]).slice(0, 6);
    const verses = [...deg].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 6);
    const slug = (BOOKS[bi].nameEn || BOOKS[bi].name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `<section class="study-sec book-glance" aria-labelledby="glanceTitle"><h3 id="glanceTitle">Book at a glance</h3>
      <p class="hint"><span class="num">${total.toLocaleString(loc)}</span> <span>connections in all</span></p>
      <h4>Most connected books</h4><ul class="chip-list">${books.map(([j, n]) => `<li><button type="button" class="chip" data-action="focusBook" data-b="${j}">${esc(BOOKS[j].name)} <span class="chip-n">${n.toLocaleString(loc)}</span></button></li>`).join('')}</ul>
      <h4>Most connected verses</h4><ul class="chip-list">${verses.map(([v, n]) => `<li><button type="button" class="chip" data-action="focusVerse" data-v="${v}">${esc(refLabel(v))} <span class="chip-n">${n.toLocaleString(loc)}</span></button></li>`).join('')}</ul>
      <p><a href="books/${slug}/">All the numbers for this book</a>${LANG !== 'en' ? ' <span>(English)</span>' : ''}</p></section>`;
  }
  function applyFilters({ panel = true } = {}) {
    const [a0, a1] = selInterval(state.from), [b0, b1] = selInterval(state.to);
    const between = !(state.from === 'all' && state.to === 'all');
    const theme = THEMES.find(t => t.id === state.theme);
    themeMask = null;
    if (theme) {
      themeMask = new Uint8Array(TOTAL);
      theme.verses.forEach(o => { const i = osisToIndex(o); if (i >= 0) themeMask[i] = 1; });
    }
    const out = [];
    for (let i = 0; i < N; i++) {
      if (hiddenLink[i]) continue;
      if (state.notesOnly) { if (!hasNote[i]) continue; }   // notes are shown whatever their strength
      else if (V[i] < state.minVotes) continue;
      const f = F[i], t = T[i];
      if (between) {
        const ok = (f >= a0 && f < a1 && t >= b0 && t < b1) || (f >= b0 && f < b1 && t >= a0 && t < a1);
        if (!ok) continue;
      }
      if (themeMask && !themeMask[f]) {
        let hit = false;
        for (let v = t; v <= E[i]; v++) if (themeMask[v]) { hit = true; break; }
        if (!hit) continue;
      }
      out.push(i);
    }
    filtered = Int32Array.from(out);
    listVersion++;
    if (state.selected >= 0 && !filtered.includes(state.selected)) state.selected = -1;
    topCache = null; statsCache = null;
    computeFocus();
    updateCount();
    drawBase();
    if (panel) renderPanel();
  }

  function touches(i, f) {
    if (f.mask) {
      if (f.mask[F[i]]) return true;
      for (let v = T[i]; v <= E[i]; v++) if (f.mask[v]) return true;
      return false;
    }
    return (F[i] >= f.start && F[i] < f.end) || (T[i] < f.end && E[i] >= f.start);
  }
  function computeFocus() {
    listShown = PAGE; versesShown = 40;
    if (!state.focus) { focusList = new Int32Array(0); return; }
    const out = [];
    for (const i of filtered) if (touches(i, state.focus)) out.push(i);
    out.sort((a, b) => V[b] - V[a]);
    focusList = Int32Array.from(out);
  }

  function updateCount() {
    const fmt = (n) => n.toLocaleString(LANGS[LANG].locale);
    const active = [state.theme, state.from !== 'all', state.to !== 'all', state.minVotes !== DEFAULT_VOTES, state.notesOnly, state.colorMode !== 'distance', state.order !== 'bible'].filter(Boolean).length;
    $('filtersCount').textContent = active ? `${active} active` : '';
    el.count.textContent = `Showing ${fmt(filtered.length)} of ${fmt(N)} connections`;
    el.tagline.textContent = `${fmt(filtered.length)} connections across ${fmt(TOTAL)} verses`;
  }

  // ---------- Color ----------
  let distColors = [], catColors = [];
  // Arc colour styles: t runs from near (0) to far apart (1). Rainbow is the default.
  const mixHex = (stops, t) => {
    const x = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), f = x - i;
    const a = parseInt(stops[i].slice(1), 16), b = parseInt(stops[i + 1].slice(1), 16);
    const ch = (sh) => Math.round(((a >> sh) & 255) * (1 - f) + ((b >> sh) & 255) * f);
    return '#' + [16, 8, 0].map(sh => ch(sh).toString(16).padStart(2, '0')).join('');
  };
  const ARC_STYLES = {
    rainbow: { name: 'Rainbow', color: (t) => `hsl(${(285 + t * 195) % 360}, ${isLight ? 85 : 95}%, ${isLight ? 42 - t * 4 : 60 - t * 6}%)` },
    ocean: { name: 'Ocean', color: (t) => `hsl(${165 + t * 95}, ${isLight ? 80 : 85}%, ${isLight ? 36 + t * 4 : 58 + t * 6}%)` },
    sunset: { name: 'Sunset', color: (t) => `hsl(${(48 - t * 78 + 360) % 360}, ${isLight ? 85 : 95}%, ${isLight ? 42 : 60 - t * 4}%)` },
    // yellow, green, teal and blue: easy to tell apart with the common kinds of colour blindness
    clear: { name: 'Color-blind friendly', color: (t) => mixHex(isLight ? ['#a68a00', '#3f8f2a', '#14806e', '#1c6aa6', '#3a44b0'] : ['#fde725', '#7ad151', '#22a884', '#2a9ec4', '#6f86ef'], t) },
    mono: { name: 'Single color', color: (t) => (isLight ? `hsl(214, 70%, ${26 + t * 22}%)` : `hsl(210, ${30 + t * 40}%, ${88 - t * 26}%)`) },
  };
  function buildColors() {
    const style = ARC_STYLES[settings.arcStyle] || ARC_STYLES.rainbow;
    distColors = Array.from({ length: BUCKETS }, (_, b) => style.color(b / (BUCKETS - 1)));
    catColors = catKeys.map(k => CATEGORIES[k][isLight ? 'light' : 'dark']);
  }
  const catColor = (cat) => catColors[catKeys.indexOf(cat)];
  function bucketOf(i) {
    if (state.colorMode === 'category') return catKeys.indexOf(BOOKS[verseBook[F[i]]].cat);
    const span = Math.abs(POS[T[i]] - POS[F[i]]) / TOTAL;
    return Math.min(BUCKETS - 1, Math.floor(Math.sqrt(span) * BUCKETS));
  }
  const colorOf = (i) => (state.colorMode === 'category' ? catColors[bucketOf(i)] : distColors[bucketOf(i)]);

  function renderLegend() {
    if (state.colorMode === 'distance') {
      const stops = distColors.filter((_, i) => i % 4 === 0).concat(distColors[BUCKETS - 1]).join(',');
      el.legend.innerHTML = `<span>Near</span><span class="grad" style="background:linear-gradient(90deg,${stops})"></span><span>Far apart</span>`;
    } else {
      el.legend.innerHTML = catKeys.map((k, n) => `<span><span class="sw" style="background:${catColors[n]}"></span>${CATEGORIES[k].name}</span>`).join('');
    }
  }

  // ---------- View ----------
  function resize() {
    const r = el.viz.getBoundingClientRect();
    if (!r.width || !r.height || !TOTAL) return;   // nothing to fit until the Bible has loaded
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const prevW = view.W, prevH = view.H, prevFit = view.fitK;
    view.W = r.width; view.H = r.height; view.dpr = dpr;
    for (const c of [el.base, el.overlay]) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
    // the GL canvas renders at up to 1.5x: its 1 device pixel lines then match the 2D renderer's weight
    if (glr) glr.resize(r.width * Math.min(dpr, 1.5), r.height * Math.min(dpr, 1.5));
    const usableH = view.H - AXIS_H - 20;
    view.fitK = Math.min((view.W - 2 * MARGIN) / TOTAL, (usableH * 2) / TOTAL);
    if (!prevW) resetView(false);
    else {
      const rel = view.k / prevFit;
      const cx = (prevW / 2 - view.tx) / view.k;
      view.k = view.fitK * rel;
      view.tx = view.W / 2 - cx * view.k;
      // keep the base line the same distance from the bottom, so the arcs follow the map when it grows or shrinks
      view.ty = Math.min(view.H - (prevH - view.ty), view.H - AXIS_H);
      clampView();
    }
    drawBase();
  }
  function fitView() {
    const k = view.fitK;
    // phones: the arcs are limited by the width, so center them in the height instead of leaving a gap above
    // (and keep the testament names clear of the sheet's rounded top)
    const spare = view.H - AXIS_H - TOTAL * k / 2 - 12;
    return { k, tx: (view.W - TOTAL * k) / 2, ty: view.H - AXIS_H - (matchMedia('(max-width: 860px)').matches && spare > 0 ? spare / 2 + 12 : 0) };
  }
  function resetView(animate = true) { animateTo(fitView(), animate); }
  function clampView() {
    view.k = Math.min(80, Math.max(view.fitK, view.k));
    const contentW = TOTAL * view.k;
    view.tx = Math.min(view.W * 0.6, Math.max(view.W * 0.4 - contentW, view.tx));
    const maxTy = view.H - AXIS_H + contentW / 2;
    view.ty = Math.min(maxTy, Math.max(AXIS_H, view.ty));
  }
  function zoomAt(px, py, factor) {
    const k0 = view.k;
    const k1 = Math.min(80, Math.max(view.fitK, k0 * factor));
    const f = k1 / k0;
    view.tx = px - (px - view.tx) * f;
    view.ty = py + (view.ty - py) * f;
    view.k = k1;
    if (view.k <= view.fitK * 1.0001) Object.assign(view, fitView());
    clampView();
    drawBase();
  }
  let anim = 0;
  function animateTo(target, animate = true) {
    cancelAnimationFrame(anim);
    if (!animate || reducedMotion) { Object.assign(view, target); clampView(); drawBase(); return; }
    const from = { k: view.k, tx: view.tx, ty: view.ty };
    // the base line is kept as a distance from the bottom, so the animation follows the map if it is resized meanwhile
    const fromB = view.H - from.ty, toB = view.H - target.ty;
    const t0 = performance.now(), dur = 450;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      const k = Math.exp(Math.log(from.k) + (Math.log(target.k) - Math.log(from.k)) * e);
      const cxFrom = (view.W / 2 - from.tx) / from.k, cxTo = (view.W / 2 - target.tx) / target.k;
      const cx = cxFrom + (cxTo - cxFrom) * e;
      view.k = k; view.tx = view.W / 2 - cx * k;
      view.ty = view.H - (fromB + (toB - fromB) * e);
      clampView(); drawBase();
      if (p < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }
  function zoomToSpan(s, e, padFrac = 0.15) {
    const span = Math.max(e - s, 1);
    const k = Math.min(80, Math.max(view.fitK, (view.W - 2 * MARGIN) / (span * (1 + padFrac * 2))));
    const kh = (view.H - AXIS_H - 30) * 2 / span;
    const kk = Math.max(view.fitK, Math.min(k, kh));
    animateTo({ k: kk, tx: view.W / 2 - ((s + e) / 2) * kk, ty: view.H - AXIS_H }, true);
  }
  const zoomToPair = (a, b) => zoomToSpan(Math.min(POS[a], POS[b]), Math.max(POS[a], POS[b]) + 1, 0.1);
  // a contiguous verse range (a verse, chapter or book) is contiguous in either book order
  const zoomToRange = (s, e, pad) => zoomToSpan(POS[s], POS[s] + (e - s), pad);
  const spanOfPairs = (pairs) => {
    const xs = pairs.flatMap(([a, b]) => [POS[a], POS[b]]);
    zoomToSpan(Math.min(...xs), Math.max(...xs) + 1, 0.08);
  };
  const zoomToRef = (i) => zoomToPair(F[i], T[i]);
  const sx = (x) => view.tx + x * view.k;

  // ---------- Drawing ----------
  let baseQueued = false, overlayQueued = false;
  function drawBase() { if (state.stage === 'places') queueGeo(); if (!baseQueued) { baseQueued = true; requestAnimationFrame(() => { baseQueued = false; paintBase(); paintOverlay(); }); } }
  function drawOverlay() { if (!overlayQueued) { overlayQueued = true; requestAnimationFrame(() => { overlayQueued = false; paintOverlay(); }); } }

  function arcBetween(path, a, b) {
    a = POS[a] + 0.5; b = POS[b] + 0.5;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    const r = (hi - lo) / 2 * view.k;
    const cx = view.tx + (lo + hi) / 2 * view.k;
    const W = view.W, by = view.ty;
    if (cx + r < -2 || cx - r > W + 2 || r < 0.35) return false;
    // Only the on-screen part of the circle is drawn: zoomed in, huge arcs become two "legs".
    const s = (by + 2) / r;
    if (s >= 1) {
      path.moveTo(cx + r, by);
      path.arc(cx, by, r, 0, Math.PI, true);
      return true;
    }
    const th = Math.asin(s), dx = r * Math.cos(th);
    let drawn = false;
    if (cx + r >= -2 && cx + dx <= W + 2) { path.moveTo(cx + r, by); path.arc(cx, by, r, 0, -th, true); drawn = true; }
    if (cx - dx >= -2 && cx - r <= W + 2) { path.moveTo(cx - dx, by - r * s); path.arc(cx, by, r, -Math.PI + th, -Math.PI, true); drawn = true; }
    return drawn;
  }
  const arcPath = (path, i) => arcBetween(path, F[i], T[i]);

  // ---------- WebGL renderer (fast path) ----------
  // Every arc is one instance of a shared half-circle drawn as line segments. The GPU places each
  // instance from its two verse positions, so zooming only updates a few numbers per frame.
  // Falls back to the 2D canvas renderer when WebGL2 is not available.
  const glr = (() => {
    const forced = new URLSearchParams(location.search).get('renderer');
    if (forced === 'canvas') return null;
    const canvas = $('glCanvas');
    const gl = canvas && canvas.getContext('webgl2', { alpha: false, antialias: true, preserveDrawingBuffer: true });
    if (!gl) return null;
    // software WebGL (no graphics chip) is slower than the 2D canvas, so only use real GPUs
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    if (forced !== 'webgl' && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) return null;
    const vs = `#version 300 es
      precision highp float;
      in float u; in vec2 ab; in float bucket;
      uniform float k, tx, ty; uniform vec2 size; uniform vec3 colors[32];
      out vec3 col;
      void main() {
        float lo = min(ab.x, ab.y) + 0.5, hi = max(ab.x, ab.y) + 0.5;
        float r = (hi - lo) * 0.5 * k;
        float cx = tx + (lo + hi) * 0.5 * k;
        // segments are packed densely near the ends so zoomed-in "legs" stay smooth
        float ang = 3.14159265 * (0.5 - 0.5 * cos(3.14159265 * u));
        vec2 p = vec2(cx + r * cos(ang), ty - r * sin(ang));
        gl_Position = vec4(p.x / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0);
        col = colors[int(bucket)];
      }`;
    const fs = `#version 300 es
      precision mediump float;
      in vec3 col; uniform float alpha; out vec4 outColor;
      void main() { outColor = vec4(col, alpha); }`;
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch { return null; }
    const SEG = 64, uv = new Float32Array(SEG * 2);
    for (let n = 0; n < SEG; n++) { uv[n * 2] = n / SEG; uv[n * 2 + 1] = (n + 1) / SEG; }
    const loc = (n) => gl.getAttribLocation(prog, n), uni = (n) => gl.getUniformLocation(prog, n);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const uBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, uBuf); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc('u')); gl.vertexAttribPointer(loc('u'), 1, gl.FLOAT, false, 0, 0);
    const iBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, iBuf);
    gl.enableVertexAttribArray(loc('ab')); gl.vertexAttribPointer(loc('ab'), 2, gl.FLOAT, false, 12, 0); gl.vertexAttribDivisor(loc('ab'), 1);
    gl.enableVertexAttribArray(loc('bucket')); gl.vertexAttribPointer(loc('bucket'), 1, gl.FLOAT, false, 12, 8); gl.vertexAttribDivisor(loc('bucket'), 1);
    const U = { k: uni('k'), tx: uni('tx'), ty: uni('ty'), size: uni('size'), colors: uni('colors'), alpha: uni('alpha') };
    let count = 0, key = null, lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; canvas.hidden = true; drawBase(); });
    const toRGB = (css) => {
      const m = css.match(/^hsl\(([\d.]+),\s*([\d.]+)%,\s*([\d.]+)%\)$/);
      if (m) {
        const h = +m[1] / 360, sat = +m[2] / 100, l = +m[3] / 100;
        const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, p2 = 2 * l - q;
        const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p2 + (q - p2) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p2 + (q - p2) * (2 / 3 - t) * 6 : p2; };
        return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
      }
      const n = parseInt(css.slice(1), 16);
      return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    };
    return {
      get ok() { return !lost; },
      canvas,
      resize(w, h) { canvas.width = Math.round(w); canvas.height = Math.round(h); },
      draw(list, bucketFn, palette, alpha, bg) {
        const k2 = list.length + ':' + state.colorMode + ':' + state.order + ':' + (list === filtered ? listVersion : -1);
        if (k2 !== key) {
          // far-reaching arcs first so nearer (smaller) arcs sit on top
          const order = Array.from(list).map(i => [i, bucketFn(i)]).sort((x, y) => y[1] - x[1]);
          const data = new Float32Array(order.length * 3);
          order.forEach(([i, b], n) => { data[n * 3] = POS[F[i]]; data[n * 3 + 1] = POS[T[i]]; data[n * 3 + 2] = b; });
          gl.bindBuffer(gl.ARRAY_BUFFER, iBuf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
          count = order.length; key = k2;
        }
        const [r, g, b] = toRGB(bg);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(r, g, b, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        if (!count) return;
        gl.useProgram(prog); gl.bindVertexArray(vao);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        const cols = new Float32Array(32 * 3);
        palette.forEach((c, n) => cols.set(toRGB(c), n * 3));
        gl.uniform3fv(U.colors, cols);
        gl.uniform1f(U.k, view.k); gl.uniform1f(U.tx, view.tx); gl.uniform1f(U.ty, view.ty);
        gl.uniform2f(U.size, view.W, view.H); gl.uniform1f(U.alpha, alpha);
        gl.drawArraysInstanced(gl.LINES, 0, SEG * 2, count);
      },
    };
  })();
  let listVersion = 0;
  document.body.dataset.renderer = glr ? 'webgl' : 'canvas';
  if (!glr) $('glCanvas').hidden = true;

  function paintBase() {
    const ctx = bctx, { W, H, dpr } = view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    const useGL = glr && glr.ok;
    if (useGL) ctx.clearRect(0, 0, W, H);
    else { ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H); }
    if (!N) return;

    const dim = !!state.focus || state.selected >= 0 || state.mode === 'journey' || state.mode === 'plan' || (state.mode === 'game' && state.game?.answered != null) || (state.mode === 'daily' && !!state.daily?.result) || (state.mode === 'path' && !!state.path?.edges) || (state.mode === 'chain' && !!state.chain);
    const nb = state.colorMode === 'category' ? catKeys.length : BUCKETS;
    const zoom = view.k / view.fitK;
    let alpha = Math.min(0.9, Math.max(0.05, 22 / Math.sqrt(Math.max(1, filtered.length)) * Math.sqrt(zoom)));
    if (highContrast) alpha = Math.min(1, alpha * 1.8);
    if (isLight) alpha = Math.min(1, alpha * 1.3);
    // fade the rest so the chosen arcs stand out; a little less when zoomed in, where fewer arcs overlap
    if (dim) alpha *= highContrast ? 0.15 : isPhone() || zoom < 2 ? 0.12 : 0.3;
    if (useGL) {
      glr.draw(filtered, bucketOf, state.colorMode === 'category' ? catColors : distColors, Math.min(1, alpha * (highContrast ? 1.3 : 1.15)), pal.bg);
    } else {
      const paths = Array.from({ length: nb }, () => new Path2D());
      for (const i of filtered) arcPath(paths[bucketOf(i)], i);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = (zoom > 20 ? 1.2 : 0.8) + (highContrast ? 0.4 : 0);
      // far-reaching arcs first so nearer (smaller) arcs sit on top
      for (let b = nb - 1; b >= 0; b--) {
        ctx.strokeStyle = state.colorMode === 'category' ? catColors[b] : distColors[b];
        ctx.stroke(paths[b]);
      }
      ctx.globalAlpha = 1;
    }
    paintAxis(ctx);
    if (!landing.hidden) paintHero();
  }

  function paintAxis(ctx) {
    const { W, H } = view, y0 = view.ty;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, y0, W, H - y0);
    const focus = state.focus && !state.focus.mask ? state.focus : null;
    const zoomedIn = view.k > 14;
    for (let c = 0; c < chapters.length; c++) {
      const ch = chapters[c];
      const x0 = sx(POS[ch.start]), x1 = x0 + ch.count * view.k;
      if (x1 < 0 || x0 > W) continue;
      const h = zoomedIn ? BAR_MAX : 3 + (ch.count / 176) * BAR_MAX;
      const inFocus = focus && ch.start < focus.end && ch.start + ch.count > focus.start;
      ctx.fillStyle = catColor(BOOKS[ch.book].cat);
      ctx.globalAlpha = focus ? (inFocus ? 1 : 0.35) : (c === state.hoverChapter ? 1 : 0.8);
      ctx.fillRect(x0, y0 + 2, Math.max(0.6, x1 - x0 - (x1 - x0 > 4 ? 1 : 0)), h);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.line;
    ctx.fillRect(0, y0, W, 1);

    // Old / New Testament divider
    const ntx = sx(NT_POS);
    if (ntx > 0 && ntx < W) { ctx.fillStyle = pal.label; ctx.fillRect(Math.round(ntx) - 1, y0, 2, BAR_MAX + 6); }   // through the bars only, so it never cuts a book name

    ctx.textBaseline = 'top';
    const row = [y0 + BAR_MAX + 8, y0 + BAR_MAX + 23];
    const showChapters = view.k * 25 > 24;
    const lastRight = [-Infinity, -Infinity];
    ctx.font = `${highContrast ? 700 : 600} 11px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    for (const b of BOOKS_BY_POS) {
      const x0 = sx(b.pos), x1 = x0 + (b.end - b.start) * view.k;
      if (x1 < 0 || x0 > W) continue;
      ctx.fillStyle = pal.sep;
      ctx.fillRect(x0, y0 + 2, 1, BAR_MAX + 6);
      const w = Math.min(x1, W) - Math.max(x0, 0);
      const label = w > ctx.measureText(b.name).width + 6 ? b.name : b.abbr;
      const lw = ctx.measureText(label).width;
      let cx = (Math.max(x0, 0) + Math.min(x1, W)) / 2;
      if (w > lw + 4) cx = Math.min(Math.max(cx, x0 + lw / 2 + 2), x1 - lw / 2 - 2);
      // stagger over two rows so more names fit when zoomed out
      for (let r = 0; r < (showChapters ? 1 : 2); r++) {
        if (cx - lw / 2 >= lastRight[r] + 5) {
          ctx.fillStyle = pal.label;
          ctx.fillText(label, cx, row[r]);
          lastRight[r] = cx + lw / 2;
          break;
        }
      }
    }
    if (showChapters) {
      ctx.font = `${highContrast ? 600 : 400} 10px system-ui, sans-serif`;
      let last = -Infinity;
      for (const ch of CHAPTERS_BY_POS) {
        const x0 = sx(POS[ch.start]), x1 = x0 + ch.count * view.k;
        if (x1 < 0 || x0 > W) continue;
        const cx = (x0 + x1) / 2;
        if (x1 - x0 >= 16 && cx >= last + 22) { ctx.fillStyle = pal.sub; ctx.fillText(String(ch.chapter), cx, row[1]); last = cx; }
        if (zoomedIn) {
          ctx.fillStyle = pal.barText;
          for (let v = 0; v < ch.count; v++) {
            const vx = sx(POS[ch.start] + v + 0.5);
            if (vx >= 0 && vx <= W) ctx.fillText(String(v + 1), vx, y0 + 12);
          }
        }
      }
    }
    // Testament captions
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillStyle = pal.sub;
    const capY = y0 + AXIS_H - 16;
    if (ntx > 90) { ctx.textAlign = 'right'; ctx.fillText(tr('Old Testament'), Math.min(ntx - 6, W - 6), capY); }
    if (ntx < W - 90) { ctx.textAlign = 'left'; ctx.fillText(tr('New Testament'), Math.max(ntx + 6, 6), capY); }
    ctx.textAlign = 'center';
  }

  function strokePair(ctx, a, b, color, width, alpha = 1) {
    const p = new Path2D();
    if (!arcBetween(p, a, b)) { ctx.fillStyle = color; ctx.fillRect(sx(POS[a] + 0.5) - 1.5, view.ty - 3, 3, 3); return; }
    ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.stroke(p);
    ctx.globalAlpha = 1;
  }
  function highlightPair(ctx, a, b) {
    strokePair(ctx, a, b, pal.halo, 6, 0.6);
    strokePair(ctx, a, b, pal.sel, 2.5);
    for (const x of [sx(POS[a] + 0.5), sx(POS[b] + 0.5)]) {
      ctx.beginPath(); ctx.arc(x, view.ty, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = pal.marker; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = pal.halo; ctx.stroke();
    }
  }

  function paintOverlay() {
    const ctx = octx, { W, H, dpr } = view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!N) return;
    if (state.focus && state.mode === 'explore') {
      let a = Math.min(0.95, Math.max(0.35, 60 / Math.sqrt(focusList.length + 1)));
      if (highContrast) a = Math.min(1, a * 1.4);
      const paths = new Map();
      for (const i of focusList) {
        const c = colorOf(i);
        if (!paths.has(c)) paths.set(c, new Path2D());
        arcPath(paths.get(c), i);
      }
      ctx.globalAlpha = a; ctx.lineWidth = highContrast ? 2 : 1.4;
      for (const [c, p] of paths) { ctx.strokeStyle = c; ctx.stroke(p); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = pal.focus;
      if (state.focus.verses) {
        for (const v of state.focus.verses) { const x = sx(POS[v] + 0.5); if (x >= 0 && x <= W) ctx.fillRect(x - 0.75, view.ty - 6, 1.5, 6); }
      } else {
        const x0 = sx(POS[state.focus.start]), x1 = x0 + (state.focus.end - state.focus.start) * view.k;
        ctx.fillRect(x0, view.ty - 1, Math.max(2, x1 - x0), 3);
      }
    }
    if (state.mode === 'journey') { const s = currentStep(); if (s) highlightPair(ctx, s.ia, s.ib); }
    if (state.hover >= 0 && state.hover !== state.selected) strokePair(ctx, F[state.hover], T[state.hover], pal.sel, 1.6, 0.75);
    if (state.selected >= 0) { highlightPair(ctx, F[state.selected], T[state.selected]); if (trace) paintTrace(ctx); }
    if (state.mode === 'plan' && state.plan) {
      const plan = PLANS.find(x => x.id === state.plan.id);
      for (const it of planDays(plan)[state.plan.day].items) highlightPair(ctx, it.a, it.b);
    }
    if (state.mode === 'game' && state.game && state.game.answered !== null) highlightPair(ctx, F[state.game.i], T[state.game.i]);
    if (state.mode === 'daily' && state.daily?.result && state.daily.q) highlightPair(ctx, F[state.daily.q.i], T[state.daily.q.i]);
    if (state.mode === 'path' && state.path && state.path.edges) {
      const edges = state.path.edges.slice(0, state.path.shown);
      edges.forEach(e => highlightPair(ctx, e.a, e.b));
      ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const nodes = [state.path.edges[0]?.a, ...edges.map(e => e.b)].filter(v => v !== undefined);
      nodes.forEach((v, n) => {
        const x = sx(POS[v] + 0.5), y = view.ty - 16;
        ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fillStyle = pal.marker; ctx.fill();
        ctx.fillStyle = '#000'; ctx.fillText(String(n + 1), x, y + 0.5);
      });
    }
    if (state.mode === 'chain' && state.chain) {
      const vs = state.chain.verses, shown = state.chain.shown;
      for (let n = 0; n < shown; n++) highlightPair(ctx, vs[n], vs[n + 1]);
      ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      vs.slice(0, shown + 1).forEach((v, n) => {
        const x = sx(POS[v] + 0.5), y = view.ty - 16;
        ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fillStyle = pal.marker; ctx.fill();
        ctx.fillStyle = '#000'; ctx.fillText(String(n + 1), x, y + 0.5);
      });
    }
    if (state.hoverChapter >= 0) {
      const ch = chapters[state.hoverChapter];
      ctx.fillStyle = pal.hoverCh;
      ctx.fillRect(sx(POS[ch.start]), view.ty, Math.max(2, ch.count * view.k), BAR_MAX + 6);
    }
  }

  // ---------- Hit testing ----------
  function hitTest(px, py, tol) {
    if (!N) return -1;
    if (py > view.ty + 2) return -1;
    const pool = state.focus ? focusList : filtered;
    let best = -1, bestD = tol;
    for (const i of pool) {
      const a = POS[F[i]] + 0.5, b = POS[T[i]] + 0.5;
      const lo = Math.min(a, b), hi = Math.max(a, b);
      const r = (hi - lo) / 2 * view.k;
      const cx = view.tx + (lo + hi) / 2 * view.k;
      if (px < cx - r - tol || px > cx + r + tol) continue;
      const d = Math.abs(Math.hypot(px - cx, py - view.ty) - r);
      if (d < bestD || (d === bestD && best >= 0 && V[i] > V[best])) { bestD = d; best = i; }
    }
    return best;
  }
  function chapterAt(px, py) {
    if (!N) return -1;   // data still loading
    if (py < view.ty || py > view.ty + BAR_MAX + 30) return -1;
    const x = Math.floor((px - view.tx) / view.k);
    if (x < 0 || x >= TOTAL) return -1;
    return CHAP_OF[INV[x]];
  }

  // ---------- Pointer & keyboard ----------
  const pointers = new Map();
  let drag = null, pinch = null;
  const localPoint = (e) => { const r = el.viz.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  el.viz.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.tips')) return;
    closeArcPicker(false);   // let the tips card handle its own clicks
    try { el.viz.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
    const [x, y] = localPoint(e);
    pointers.set(e.pointerId, { x, y });
    // a finger on the book strip under the arcs slides along the books instead of moving the map
    if (pointers.size === 1) drag = { x, y, tx: view.tx, ty: view.ty, moved: false, type: e.pointerType, scrub: e.pointerType !== 'mouse' && N > 0 && y > view.ty, ch: -1 };
    else if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      pinch = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y), k: view.k, tx: view.tx, ty: view.ty, mx: (p1.x + p2.x) / 2, my: (p1.y + p2.y) / 2 };
      drag = null;
    }
  });
  el.viz.addEventListener('pointermove', (e) => {
    const [x, y] = localPoint(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x, y });
    if (pinch && pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
      const k = Math.min(80, Math.max(view.fitK, pinch.k * d / pinch.d));
      const f = k / pinch.k;
      view.k = k;
      view.tx = mx - (pinch.mx - pinch.tx) * f;
      view.ty = my - (pinch.my - pinch.ty) * f;
      clampView(); drawBase();
      return;
    }
    if (drag && drag.scrub) {
      if (!drag.moved && Math.abs(x - drag.x) > 6) drag.moved = true;
      if (drag.moved) {
        const ch = chapterAt(x, view.ty + 5);
        if (ch !== drag.ch) { drag.ch = ch; if (ch >= 0 && navigator.vibrate) navigator.vibrate(4); }
        hover(x, view.ty + 5);
      }
      return;
    }
    if (drag) {
      const dx = x - drag.x, dy = y - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 5) { drag.moved = true; el.viz.classList.add('dragging'); hideTooltip(); }
      if (drag.moved) { view.tx = drag.tx + dx; view.ty = drag.ty + dy; clampView(); drawBase(); }
      return;
    }
    if (e.pointerType === 'mouse') hover(x, y);
  });
  function endPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    const [x, y] = localPoint(e);
    pointers.delete(e.pointerId);
    if (pinch) { if (pointers.size < 2) pinch = null; drag = null; return; }
    if (drag && drag.scrub && drag.moved) { hideTooltip(); if (e.type === 'pointerup') click(x, view.ty + 5, 14); }
    else if (drag && !drag.moved && e.type === 'pointerup') click(x, y, drag.type === 'mouse' ? 6 : 14);
    drag = null;
    el.viz.classList.remove('dragging');
  }
  el.viz.addEventListener('pointerup', endPointer);
  el.viz.addEventListener('pointercancel', endPointer);
  el.viz.addEventListener('pointerleave', () => { if (!drag) { state.hover = -1; state.hoverChapter = -1; hideTooltip(); drawOverlay(); } });

  el.viz.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [x, y] = localPoint(e);
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { view.tx -= e.deltaX; clampView(); drawBase(); return; }
    const scale = e.deltaMode === 1 ? 0.05 : 0.0018;
    zoomAt(x, y, Math.exp(-e.deltaY * scale * (e.ctrlKey ? 4 : 1)));
  }, { passive: false });

  let hoverRaf = 0;
  function hover(x, y) {
    cancelAnimationFrame(hoverRaf);
    hoverRaf = requestAnimationFrame(() => {
      const ch = chapterAt(x, y);
      const h = ch >= 0 ? -1 : hitTest(x, y, 6);
      if (h !== state.hover || ch !== state.hoverChapter) { state.hover = h; state.hoverChapter = ch; drawOverlay(); }
      if (h >= 0) showTooltip(x, y, `${refLabel(F[h])} ↔ ${refLabel(T[h], E[h])}${hasNote[h] ? ' · has a note' : ''}`);
      else if (ch >= 0) { const c = chapters[ch]; showTooltip(x, y, `${BOOKS[c.book].name} ${c.chapter} (${c.count} verses)`); }
      else hideTooltip();
    });
  }
  function showTooltip(x, y, text) {
    el.tooltip.textContent = text;
    el.tooltip.hidden = false;
    const w = el.tooltip.offsetWidth;
    el.tooltip.style.left = Math.min(view.W - w / 2 - 4, Math.max(w / 2 + 4, x)) + 'px';
    el.tooltip.style.top = Math.max(40, y) + 'px';
  }
  function hideTooltip() { el.tooltip.hidden = true; }

  function click(x, y, tol) {
    const ch = chapterAt(x, y);
    if (ch >= 0) {
      const c = chapters[ch];
      setFocus({ kind: 'chapter', book: c.book, chapter: c.chapter, start: c.start, end: c.start + c.count });
      return;
    }
    // on touch screens a finger often covers several arcs: offer a short list to choose from
    if (tol > 6) {
      const near = hitTestAll(x, y, tol);
      if (near.length > 1) { showArcPicker(x, y, near.slice(0, 6)); return; }
    }
    const i = hitTest(x, y, tol);
    if (i >= 0) selectRef(i);
    else if (state.selected >= 0) { state.selected = -1; drawBase(); renderPanel(); syncURL(true); }
  }
  function hitTestAll(px, py, tol) {
    if (!N || py > view.ty + 2) return [];
    const pool = state.focus ? focusList : filtered, out = [];
    for (const i of pool) {
      const a = POS[F[i]] + 0.5, b = POS[T[i]] + 0.5;
      const lo = Math.min(a, b), hi = Math.max(a, b);
      const r = (hi - lo) / 2 * view.k, cx = view.tx + (lo + hi) / 2 * view.k;
      if (px < cx - r - tol || px > cx + r + tol) continue;
      const d = Math.abs(Math.hypot(px - cx, py - view.ty) - r);
      if (d < tol) out.push([d, i]);
    }
    out.sort((p, q) => p[0] - q[0] || V[q[1]] - V[p[1]]);
    // keep the ones about as close as the nearest, strongest first
    const best = out.length ? out[0][0] : 0;
    return out.filter(([d]) => d <= best + 6).map(([, i]) => i).sort((p, q) => V[q] - V[p]);
  }
  const picker = document.createElement('div');
  picker.className = 'arc-picker'; picker.hidden = true;
  picker.setAttribute('role', 'dialog'); picker.setAttribute('aria-label', 'Choose a connection');
  el.viz.append(picker);
  function closeArcPicker(refocus = true) {
    if (picker.hidden) return;
    picker.hidden = true; state.hover = -1; drawOverlay();
    if (refocus) el.viz.focus();
  }
  function showArcPicker(x, y, list) {
    picker.innerHTML = `<p>Several connections here. Which one?</p><ul>${list.map(i => `<li><button type="button" data-i="${i}"><span class="dot" style="background:${colorOf(i)}" aria-hidden="true"></span><span>${esc(refLabel(F[i]))} ↔ ${esc(refLabel(T[i], E[i]))}</span><span class="votes">${V[i]}</span></button></li>`).join('')}</ul><button type="button" class="link-btn" data-close>Cancel</button>`;
    picker.hidden = false;
    const W = el.viz.clientWidth, H = el.viz.clientHeight, pw = picker.offsetWidth, ph = picker.offsetHeight;
    picker.style.left = Math.max(8, Math.min(W - pw - 8, x - pw / 2)) + 'px';
    picker.style.top = Math.max(8, Math.min(H - ph - 8, y - ph - 16)) + 'px';
    picker.querySelector('button').focus();
    announce(`${list.length} connections here. Choose one.`);
  }
  picker.addEventListener('pointerdown', (e) => e.stopPropagation());
  picker.addEventListener('pointerup', (e) => e.stopPropagation());
  picker.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.close !== undefined) { closeArcPicker(); return; }
    closeArcPicker(false);
    selectRef(+b.dataset.i);
    focusPanelHeading();
  });
  picker.addEventListener('pointerover', (e) => { const b = e.target.closest('button[data-i]'); if (b) { state.hover = +b.dataset.i; drawOverlay(); } });
  picker.addEventListener('focusin', (e) => { const b = e.target.closest('button[data-i]'); if (b) { state.hover = +b.dataset.i; drawOverlay(); } });
  picker.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); closeArcPicker(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); e.stopPropagation();
      const bs = [...picker.querySelectorAll('button')], k = bs.indexOf(document.activeElement);
      bs[(k + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus();
    }
  });

  el.viz.addEventListener('keydown', (e) => {
    const step = view.W * 0.12;
    let handled = true;
    switch (e.key) {
      case 'ArrowLeft': view.tx += step; clampView(); drawBase(); break;
      case 'ArrowRight': view.tx -= step; clampView(); drawBase(); break;
      case 'ArrowUp': view.ty += step; clampView(); drawBase(); break;
      case 'ArrowDown': view.ty -= step; clampView(); drawBase(); break;
      case '+': case '=': zoomAt(view.W / 2, view.ty, 1.5); break;
      case '-': case '_': zoomAt(view.W / 2, view.ty, 1 / 1.5); break;
      case '0': resetView(); break;
      case 'n': case 'N': case ']': if (state.mode === 'journey') goStep(1); else stepSelection(1); break;
      case 'p': case 'P': case '[': if (state.mode === 'journey') goStep(-1); else stepSelection(-1); break;
      case 'Escape': clearAll(); break;
      case 'd': case 'D': describeAloud(); break;
      default: handled = false;
    }
    if (handled) e.preventDefault();
  });

  let topCache = null;
  function topList() {
    if (!topCache) topCache = Int32Array.from(filtered).sort((a, b) => V[b] - V[a]);
    return topCache;
  }
  // the order the panel shows: a single verse lists its Old Testament links, then its New Testament ones
  let orderedFor = null, orderedList = [];
  const currentList = () => {
    if (!state.focus) return topList();
    const f = state.focus;
    if (f.kind !== 'verse' || f.end - f.start !== 1) return focusList;
    if (orderedFor !== focusList) {
      const v = f.start, other = (i) => (F[i] === v ? T[i] : F[i]), all = [...focusList];
      orderedList = all.filter(i => verseBook[other(i)] < 39).concat(all.filter(i => verseBook[other(i)] >= 39));
      orderedFor = focusList;
    }
    return orderedList;
  };
  // phones: swipe the details sideways for the next or previous journey step, plan day or connection
  {
    let sx = 0, sy = 0, st = 0;
    const panelEl = $('panel');
    panelEl.addEventListener('touchstart', (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = e.touches.length === 1 && !e.target.closest('input, textarea, select, .chip-list, .orig, canvas, .ctx-list') ? Date.now() : 0; }, { passive: true });
    panelEl.addEventListener('touchend', (e) => {
      if (!st || Date.now() - st > 600) return;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 70 || Math.abs(dy) > 40) return;
      const dir = dx < 0 ? 1 : -1;
      if (state.mode === 'journey') goStep(dir);
      else if (state.mode === 'plan' && state.plan) { const n = (state.plan.day || 0) + dir; if (n >= 0) { openPlan(state.plan.id, n); } }
      else if (state.selected >= 0) stepSelection(dir);
    }, { passive: true });
  }
  function stepSelection(dir) {
    const list = currentList();
    if (!list.length) return;
    let idx = list.indexOf(state.selected);
    idx = idx < 0 ? (dir > 0 ? 0 : list.length - 1) : (idx + dir + list.length) % list.length;
    selectRef(list[idx]);
  }

  $('zoomIn').addEventListener('click', () => zoomAt(view.W / 2, view.ty, 1.6));
  $('zoomOut').addEventListener('click', () => zoomAt(view.W / 2, view.ty, 1 / 1.6));
  $('zoomReset').addEventListener('click', () => resetView());
  window.addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 80); });

  // ---------- Selection ----------
  function announce(msg) { el.announcer.textContent = ''; setTimeout(() => { el.announcer.textContent = msg; }, 30); }

  // a light that travels along the chosen arc, from the first passage to the second
  let trace = null;
  function startTrace(i) {
    if (document.documentElement.dataset.motion !== 'on') { trace = null; return; }
    trace = { i, t0: performance.now() };
    drawOverlay();
  }
  function paintTrace(ctx) {
    if (!trace || trace.i !== state.selected) { trace = null; return; }
    const p = Math.min(1, (performance.now() - trace.t0) / 950), e = 1 - Math.pow(1 - p, 3);
    const a = POS[F[trace.i]] + 0.5, b = POS[T[trace.i]] + 0.5;
    const r = Math.abs(b - a) / 2 * view.k, cx = view.tx + (a + b) / 2 * view.k;
    if (r > 1) {
      // angle runs from the first passage's end of the arc to the second's
      const th0 = a < b ? Math.PI : 0, th = th0 + ((a < b ? 0 : Math.PI) - th0) * e;
      const x = cx + r * Math.cos(th), y = view.ty - r * Math.sin(th);
      const g = ctx.createRadialGradient(x, y, 0, x, y, 16);
      g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, pal.marker); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = p < 0.85 ? 1 : (1 - p) / 0.15;
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (p < 1) requestAnimationFrame(drawOverlay); else trace = null;
  }
  // ---------- Your trail: the verses and connections followed in this visit, to jump back to any of them ----------
  let trail = [], trailStepping = false;
  function addTrail(label) {
    const url = location.search || '?view=map';
    const at = trail.findIndex(t => t.url === url), last = trail[trail.length - 1];
    if (at >= 0) trail = trail.slice(0, at + 1);   // going back to an earlier step trims what came after it
    // stepping through a list with Previous and Next, or reaching the same place again, updates the last step instead of adding one
    else if (last && (trailStepping || last.label === label)) { last.label = label; last.url = url; }
    else trail.push({ label, url });
    trailStepping = false;
    if (trail.length > 8) trail = trail.slice(-8);
  }
  function trailHTML() {
    if (trail.length < 2 || state.mode !== 'explore') return '';
    const here = location.search;
    return `<nav class="trail" aria-label="${esc(tr('Your trail'))}"><span class="trail-label">${esc(tr('Your trail'))}</span><ol>${trail.map(t => t.url === here
      ? `<li><span aria-current="step">${esc(t.label)}</span></li>`
      : `<li><button type="button" class="link-btn" data-goto-trail="${esc(t.url)}">${esc(t.label)}</button></li>`).join('')}</ol></nav>`;
  }
  // ---------- Explored: the connections opened on this device are marked, so the ones still waiting stand out ----------
  // keyed by the two references rather than the index, which changes when the data is updated
  const EXPLORED_MAX = 5000;
  let exploredSet = null;
  const exploredKey = (i) => `${toOsis(F[i])}~${toOsis(T[i])}`;
  const getExplored = () => (exploredSet || (exploredSet = new Set((store.get('explored', []) || []).filter(x => typeof x === 'string'))));
  const isExplored = (i) => getExplored().has(exploredKey(i));
  function markExplored(i) {
    const set = getExplored(), k = exploredKey(i);
    if (set.has(k)) return;
    set.add(k);
    let list = [...set];
    if (list.length > EXPLORED_MAX) { list = list.slice(-EXPLORED_MAX); exploredSet = new Set(list); }
    store.set('explored', list);
  }
  const exploredIn = (list) => { if (!getExplored().size) return 0; let n = 0; for (const i of list) if (isExplored(i)) n++; return n; };
  function exploredCountHTML(list) {
    const n = exploredIn(list);
    if (!n) return '';
    const fmt = (x) => x.toLocaleString(LANGS[LANG].locale);
    return `<p class="hint explored-count">${ICON('check')} ${esc(tr(`You have explored ${fmt(n)} of ${fmt(list.length)}`))}</p>`;
  }
  function selectRef(i, opts = {}) {
    state.mode = 'explore'; state.journey = null; updateNav();
    state.selected = i;
    markExplored(i);
    startTrace(i);
    syncURL(true);
    addTrail(state.focus && state.focus.kind !== 'words' ? otherSideLabel(i) : `${refLabel(F[i])} ↔ ${refLabel(T[i], E[i])}`);
    drawBase(); renderPanel();
    announce(`${refLabel(F[i])} connects to ${refLabel(T[i], E[i])}, ${V[i]} votes.${hasNote[i] ? ' Has a note.' : ''}`);
    if (opts.zoom) zoomToRef(i);
  }
  function setFocus(range, opts = {}) {
    state.mode = 'explore'; state.journey = null; updateNav();
    state.focus = range;
    state.selected = -1;
    computeFocus();
    syncURL(true);
    addTrail(rangeLabel(range));
    drawBase(); renderPanel();
    announce(`${rangeLabel(range)}: ${focusList.length.toLocaleString(LANGS[LANG].locale)} connections.`);
    if (range.kind === 'verse') track('verse/open');
    if (opts.zoom) {
      if (range.kind === 'words') resetView();
      // a verse's arcs fan out across the whole Bible: the whole map with them lit up reads better than a deep zoom
      else if (range.kind === 'verse') resetView();
      else zoomToRange(range.start, range.end, range.kind === 'verse' ? 40 : 0.6);
    }
  }
  function clearAll() {
    state.focus = null; state.selected = -1; focusList = new Int32Array(0);
    if (state.mode === 'journey') { state.mode = 'journeys'; state.journey = null; }
    drawBase(); renderPanel(); syncURL(true);
    announce('Selection cleared.');
  }

  // ---------- Panel ----------
  const ICON_PATHS = {
    star: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    starFill: '<path fill="currentColor" d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    ext: '<path d="M8 16 16.5 7.5M9.5 7.5h7v7"/>',
    share: '<path d="M12 3.5v11M8 7.5l4-4 4 4M6.5 11H5.5v8.5h13V11h-1"/>',
    collect: '<path d="M4 7.5h6l1.5 2H20v9H4z"/><path d="M12 12v4.5M9.75 14.25h4.5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    speak: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/>',
    more: '<circle cx="6" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18" cy="12" r="1.3" fill="currentColor"/>',
  };
  const ICON = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON_PATHS[n]}</svg>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
  // ---------- Read aloud: the site's own notes and journeys, in the device's own voice (never Bible text) ----------
  const canSpeak = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
  const speakBtn = (target) => (canSpeak ? `<button type="button" class="speak-btn" data-action="speak" data-target="${target}" aria-pressed="false">${ICON('speak')}<span>${esc(tr('Listen'))}</span></button>` : '');
  function speakToggle(btn) {
    const synth = window.speechSynthesis;
    const reset = () => document.querySelectorAll('.speak-btn[aria-pressed="true"]').forEach(b => { b.setAttribute('aria-pressed', 'false'); b.innerHTML = `${ICON('speak')}<span>${esc(tr('Listen'))}</span>`; });
    if (btn.getAttribute('aria-pressed') === 'true') { synth.cancel(); reset(); return; }
    synth.cancel(); reset();
    const box = document.querySelector(btn.dataset.target);
    if (!box) return;
    // headings, the note and the question, without button labels
    const text = [...box.querySelectorAll('[data-say]')].map(x => x.textContent.trim()).filter(Boolean).join('. ');
    if (!text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = box.closest('[lang]') && box.closest('[lang]').getAttribute('lang') === 'en' && LANG !== 'en' ? 'en-US' : LANGS[LANG].locale;
    u.rate = 0.95;
    u.onend = u.onerror = reset;
    btn.setAttribute('aria-pressed', 'true');
    btn.innerHTML = `${ICON('stop')}<span>${esc(tr('Stop'))}</span>`;
    synth.speak(u);
    track('speak');
  }
  const ext = (href, html, cls = 'btn ghost small') =>
    `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${html}<span class="sr-only"> (opens Bible.com in a new tab)</span>${ICON('ext')}</a>`;

  function refCard(start, end, color, { title = true, primary = true } = {}) {
    return `<div class="verse-card${title ? '' : ' bare'}" style="--c:${color}">
      ${title ? `<p class="ref">${esc(refLabel(start, end))}</p>` : ''}
      <div class="actions tight">
        ${ext(bibleUrl(start, end), `Read in ${esc(vLabel(settings.version))}<span class="sr-only">: ${esc(refLabel(start, end))}</span>`, primary ? 'btn small' : 'btn ghost small')}
        ${listenBtn(start)}
        ${ext(bibleUrl(start, start, true), `Chapter<span class="sr-only"> ${esc(BOOKS[verseBook[start]].name)} ${verseChap[start]}</span>`)}
      </div>
      ${second() ? `<div class="actions tight compare-row">
        ${ext(bibleUrl(start, end, false, second()), `Read in ${esc(vLabel(second()))}<span class="sr-only">: ${esc(refLabel(start, end))}</span>`, 'btn ghost small')}
        ${ext(bibleUrl(start, start, true, second()), `Whole chapter in ${esc(vLabel(second()))}<span class="sr-only">: ${esc(BOOKS[verseBook[start]].name)} ${verseChap[start]}</span>`)}
        ${listenBtn(start, second())}` : ''}
      </div></div>`;
  }
  // small "Read" links for lists, plus the comparison translation when one is chosen
  // "Listen" opens the chapter in Bible.com's audio Bible, for translations that have one
  const HEADPHONES = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v6H5.5A1.5 1.5 0 0 1 4 18.5zM20 14h-3v6h1.5a1.5 1.5 0 0 0 1.5-1.5z"/></svg>';
  function audioUrl(start, ver = settings.version) {
    if (VERSIONS[ver].nt && verseBook[start] < 39) ver = 'NIV';
    const V0 = VERSIONS[ver];
    if (!V0.audio) return '';
    return `https://www.bible.com/audio-bible/${V0.id}/${BOOKS[verseBook[start]].usfm}.${verseChap[start]}.${V0.code || ver}`;
  }
  const listenBtn = (start, ver = settings.version) => {
    const u = audioUrl(start, ver);
    if (!u) return '';
    const label = `Listen to ${BOOKS[verseBook[start]].name} ${verseChap[start]} in ${vLabel(ver)}`;
    return `<a class="btn ghost small listen" href="${esc(u)}" target="_blank" rel="noopener" title="${esc(label)}">${HEADPHONES}<span class="sr-only">${esc(label)} (opens Bible.com in a new tab)</span></a>`;
  };
  const miniRead = (v) => ext(bibleUrl(v), `Read<span class="sr-only"> ${esc(refLabel(v))} in ${esc(vLabel(settings.version))}</span>`, 'mini-link')
    + (second() ? ` ${ext(bibleUrl(v, v, false, second()), `${esc(vLabel(second()))}<span class="sr-only">: ${esc(refLabel(v))}</span>`, 'mini-link')}` : '');
  const readBoth = (v, text) => ext(bibleUrl(v), `${text} in ${esc(vLabel(settings.version))}`)
    + (second() ? ext(bibleUrl(v, v, false, second()), `${text} in ${esc(vLabel(second()))}`) : '');
  const noteHTML = (n) => `<div class="note" id="connNote"><p class="note-head"><span class="tag">${esc(n.type)}</span> Why it connects</p><p data-say${LANG !== 'en' ? ' lang="en"' : ''}>${esc(n.text)}</p>${LANG !== 'en' ? '<p class="hint">Note available in English only.</p>' : ''}${speakBtn('#connNote')}</div>`;

  function connItem(i, otherSide) {
    const cur = i === state.selected ? ' aria-current="true"' : '';
    const label = otherSide ? otherSideLabel(i) : `${refLabel(F[i])} ↔ ${refLabel(T[i], E[i])}`;
    const note = hasNote[i] ? '<span class="note-dot">note</span>' : '';
    // an explored connection has a hollow dot and a check, with the word for screen readers
    const seen = isExplored(i);
    const mark = seen ? `<span class="seen-mark">${ICON('check')}<span class="sr-only">${esc(tr('explored'))}</span></span>` : '';
    return `<li><button type="button" class="conn-item${seen ? ' explored' : ''}" data-ref="${i}"${cur}>
      <span class="dot" style="${seen ? `box-shadow:inset 0 0 0 2px ${colorOf(i)}` : `background:${colorOf(i)}`}" aria-hidden="true"></span>
      <span class="label">${esc(label)}</span>${note}${mark}<span class="votes">${V[i]} votes</span></button></li>`;
  }
  function otherSideLabel(i) {
    const f = state.focus;
    if (f.mask) return `${refLabel(F[i])} ↔ ${refLabel(T[i], E[i])}`;
    const single = f.kind === 'verse' && f.end - f.start === 1;
    const fromIn = F[i] >= f.start && F[i] < f.end;
    const toIn = T[i] < f.end && E[i] >= f.start;
    if (fromIn && toIn) return `${refLabel(F[i])} ↔ ${refLabel(T[i], E[i])}`;
    if (fromIn) return single ? refLabel(T[i], E[i]) : `${refLabel(F[i])} → ${refLabel(T[i], E[i])}`;
    return single ? refLabel(F[i]) : `${refLabel(F[i])} → ${refLabel(T[i], E[i])}`;
  }
  // compact: a verse shows its strongest few first, so the rest of the panel stays in reach
  function listHTML(list, otherSide, compact = false) {
    if (!list.length) return '<p class="muted">No connections match the current filters. Try lowering the minimum strength.</p>';
    const shown = Math.min(compact && listShown === PAGE ? 8 : listShown, list.length);
    let html = `<ul class="conn-list" aria-label="Connections, strongest first">`;
    for (let n = 0; n < shown; n++) html += connItem(list[n], otherSide);
    html += '</ul>';
    if (shown < list.length) html += `<div class="actions"><button type="button" class="btn ghost small" data-action="more">Show more (${(list.length - shown).toLocaleString(LANGS[LANG].locale)} left)</button></div>`;
    return html;
  }
  // the actions people use most stay in view as one compact row of icons (Save, Share, Collect);
  // everything else, including the extra items a view passes in, sits under More
  const shareButtons = (extra = '') => {
    const saved = isSaved();
    const ib = (attrs, icon, label) => `<button type="button" class="icon-action" ${attrs}>${ICON(icon)}<span>${label}</span></button>`;
    return `<div class="icon-actions">
      ${ib(`data-action="save" aria-pressed="${saved}"`, saved ? 'starFill' : 'star', saved ? 'Saved' : 'Save')}
      ${ib('data-action="share"', 'share', navigator.share ? 'Share' : 'Copy link')}
      ${ib('data-action="addToCollection"', 'collect', 'Collect')}
      <details class="more-actions"><summary class="icon-action">${ICON('more')}<span>More</span></summary><div class="more-menu">
        ${extra}
        <button type="button" class="menu-item" data-action="copy">Copy references</button>
        <button type="button" class="menu-item" data-action="image">Save image</button>
        ${state.selected >= 0 && state.mode === 'explore' ? '<button type="button" class="menu-item" data-action="story">Story image</button>' : ''}
        <button type="button" class="menu-item" data-action="qr">QR code</button>
        <button type="button" class="menu-item" data-action="embed">Embed</button>
      </div></details></div>`;
  };
  const menuItem = (attrs, label) => `<button type="button" class="menu-item" ${attrs}>${label}</button>`;

  let lastPanelSel = -2, studyTextReady = false, studyWaiting = false;
  function renderPanel() {
    if (canSpeak && window.speechSynthesis.speaking) window.speechSynthesis.cancel();   // a new view stops reading the old one
    document.body.dataset.section = sectionOf(state.mode);
    document.body.dataset.search = (state.mode === 'explore' && !state.focus && state.selected < 0) || state.mode === 'study' ? 'show' : 'hide';
    // a verse, chapter or book uses the book introductions: fetch them, then show the panel again
    if (!studyTextReady && !studyWaiting && state.focus && ['verse', 'chapter', 'book'].includes(state.focus.kind)) {
      studyWaiting = true;
      loadStudyText().then(() => { studyWaiting = false; if (studyTextReady && state.focus) renderPanel(); });
    }
    let title = 'Explore', html = '';
    const theme = THEMES.find(t => t.id === state.theme);
    const i = state.selected;

    if (state.mode === 'journeys') [title, html] = journeysHTML();
    else if (state.mode === 'journey') [title, html] = journeyStepHTML();
    else if (state.mode === 'insights') [title, html] = insightsHTML();
    else if (state.mode === 'series') [title, html] = seriesHTML();
    else if (state.mode === 'path') [title, html] = pathHTML();
    else if (state.mode === 'study') [title, html] = studyHTML();
    else if (state.mode === 'library') [title, html] = libraryHTML();
    else if (state.mode === 'more') [title, html] = moreHTML();
    else if (state.mode === 'plans') [title, html] = plansHTML();
    else if (state.mode === 'plan' && state.plan) [title, html] = planHTML();
    else if (state.mode === 'people') [title, html] = peopleHTML();
    else if (state.mode === 'topics') [title, html] = topicsHTML();
    else if (state.mode === 'game') [title, html] = gameHTML();
    else if (state.mode === 'daily') [title, html] = dailyHTML();
    else if (state.mode === 'wordstudy') [title, html] = wordStudyHTML();
    else if (state.mode === 'notes') [title, html] = notesHTML();
    else if (state.mode === 'places') [title, html] = placesHTML();
    else if (state.mode === 'route' && state.route) [title, html] = routeHTML();
    else if (state.mode === 'shared') [title, html] = sharedHTML();
    else if (state.mode === 'timeline') [title, html] = timelineHTML();
    else if (state.mode === 'prophecy') [title, html] = prophecyHTML();
    else if (state.mode === 'church') [title, html] = churchHTML();
    else if (state.mode === 'chain' && state.chain) [title, html] = chainHTML();
    else if (state.mode === 'collections') [title, html] = collectionsHTML();
    else if (state.mode === 'collection' && state.collection) [title, html] = collectionHTML();
    else if (i >= 0) {
      title = 'Connection';
      const color = colorOf(i);
      // step through the list this connection came from without going back to it
      const list = currentList(), pos = list.indexOf(i);
      if (pos >= 0 && list.length > 1) html += `<div class="conn-step" role="group" aria-label="${esc(tr('Connections'))}">
        <button type="button" class="btn ghost small" data-action="stepConn" data-d="-1" aria-label="${esc(tr('Previous connection'))}">‹ <span>${esc(tr('Previous'))}</span></button>
        <span class="conn-pos">${esc(tr('{n} of {m}').replace('{n}', (pos + 1).toLocaleString(LANGS[LANG].locale)).replace('{m}', list.length.toLocaleString(LANGS[LANG].locale)))}</span>
        <button type="button" class="btn ghost small" data-action="stepConn" data-d="1" aria-label="${esc(tr('Next connection'))}"><span>${esc(tr('Next'))}</span> ›</button></div>`;
      // one line on why they connect: the written note's kind, or the original words both passages use
      if (!noteMap.get(i)) html += `<p class="why-line" id="whyLine" hidden></p>`;
      html += refCard(F[i], F[i], color) + `<p class="link-arrow" aria-hidden="true">connects to</p>` + refCard(T[i], E[i], color, { primary: false });
      const n = noteMap.get(i);
      if (n) html += noteHTML(n);
      else html += `<p class="hint">No note yet for this connection. <a href="${esc(suggestUrl(i))}" target="_blank" rel="noopener" data-track="suggest">Suggest a note<span class="sr-only"> (opens GitHub in a new tab)</span></a></p>`;
      html += `<div id="commonWords" data-a="${F[i]}" data-b="${T[i]}" data-e="${E[i]}"></div>`;
      html += hiddenLink[i] ? `<p class="hint">${hiddenLink[i] === 2 ? 'You hid this link on this device.' : 'This link is hidden from the map after readers reported it as weak.'}</p>` : '';
      html += `<p class="muted">${esc(tr('{n} readers agree on this link (OpenBible.info)').replace('{n}', V[i].toLocaleString(LANGS[LANG].locale)))}</p>
        ${shareButtons(menuItem('data-action="zoomRef"', 'Zoom to this arc'))}
        <div class="actions">
          <button type="button" class="btn ghost small" data-action="focusVerse" data-v="${F[i]}">All links for ${esc(refLabel(F[i]))}</button>
          <button type="button" class="btn ghost small" data-action="focusVerse" data-v="${T[i]}">All links for ${esc(refLabel(T[i]))}</button>
        </div>
        <div class="actions"><button type="button" class="btn ghost small" data-action="deselect">${state.focus ? 'Back to ' + esc(rangeLabel(state.focus)) : 'Close'}</button></div>
        <p class="weak-row">${hiddenLink[i] === 2 ? '<button type="button" class="link-btn" data-action="unhideLink">Show this link again</button>'
          : hiddenLink[i] ? '' : `Does this link seem weak? <a href="${esc(weakUrl(i))}" target="_blank" rel="noopener" data-track="weak">Report it<span class="sr-only"> (opens GitHub in a new tab)</span></a> · <button type="button" class="link-btn" data-action="hideLink">Hide it on this device</button>`}</p>`;
    } else if (state.focus) {
      const f = state.focus;
      title = rangeLabel(f);
      if (f.kind === 'words') {
        if (f.entity && f.entity.type === 'word') {
          const w = f.entity.word, heb = f.entity.id[0] === 'H';
          html += `<p class="lemma" lang="${heb ? 'he' : 'el'}"${heb ? ' dir="rtl"' : ''}>${esc(w.l)}</p>
            <p><strong>${esc(w.t)}</strong> · ${esc(w.g)} · <span class="muted">${heb ? 'Hebrew' : 'Greek'} ${esc(f.entity.id)}</span></p>
            ${w.d ? `<p class="hint" lang="en">${esc(w.d)}</p>` : ''}
            ${w.v ? `<p>Used in ${w.n.toLocaleString(LANGS[LANG].locale)} verses, touching ${focusList.length.toLocaleString(LANGS[LANG].locale)} connections.</p>` : `<p>This word appears in ${w.n.toLocaleString(LANGS[LANG].locale)} verses, too many to show on the map.</p>`}
            <div id="wordDetail" data-code="${esc(f.entity.id)}"><div class="loading-msg"><span class="sr-only">Loading the full word study…</span><span class="skeleton" aria-hidden="true"><i></i><i></i><i></i></span></div></div>
            <p class="hint">Hebrew and Greek data from <a href="https://www.stepbible.org" rel="noopener">STEP Bible</a>, licensed CC BY 4.0. Dictionary entries are from Brown-Driver-Briggs and Abbott-Smith (public domain).</p>`;
        } else if (f.entity && f.entity.type === 'geo') {
          const P0 = f.entity.place;
          html += `<canvas class="places-map mini" id="geoMini" data-i="${P0.i}" role="img" aria-label="Map showing ${esc(P0.label)}"></canvas>
            <p>${esc(P0.label)} <span class="muted">(${esc(P0.type)})</span> is mentioned in ${f.verses.length.toLocaleString(LANGS[LANG].locale)} verse${f.verses.length === 1 ? '' : 's'}, touching ${focusList.length.toLocaleString(LANGS[LANG].locale)} connections. ${confText(P0.conf)}</p>
            <div class="actions tight"><button type="button" class="btn ghost small" data-action="toPlaces">See it on the Places map</button></div>
            <p class="hint">Location from <a href="https://www.openbible.info/geo/" rel="noopener">OpenBible.info</a> (CC BY 4.0).</p>`;
        } else if (f.entity) html += `${f.entity.description ? `<p>${esc(f.entity.description)}</p>` : ''}<p>Found in ${f.verses.length.toLocaleString(LANGS[LANG].locale)} verses, touching ${focusList.length.toLocaleString(LANGS[LANG].locale)} connections.</p>`;
        else html += `<p>${f.verses.length.toLocaleString(LANGS[LANG].locale)} verse${f.verses.length === 1 ? ' contains' : 's contain'} ${esc(rangeLabel(f))}, touching ${focusList.length.toLocaleString(LANGS[LANG].locale)} connections.</p>
          <div id="alsoFound" data-q="${esc(f.query || '')}"></div>`;
        html += `
          ${f.entity && f.entity.type === 'word' ? '' : '<p class="hint">Word search uses the wording of the Berean Standard Bible, so results may differ slightly from other translations.</p>'}
          ${shareButtons(menuItem('data-action="clear"', 'Clear'))}
          <h3>Verses</h3><ul class="verse-list">`;
        const vs = Math.min(versesShown, f.verses.length);
        for (let n = 0; n < vs; n++) {
          const v = f.verses[n];
          html += `<li><button type="button" class="link-btn" data-action="focusVerse" data-v="${v}">${esc(refLabel(v))}</button> ${miniRead(v)}</li>`;
        }
        html += '</ul>';
        if (vs < f.verses.length) html += `<div class="actions"><button type="button" class="btn ghost small" data-action="moreVerses">Show more verses (${(f.verses.length - vs).toLocaleString(LANGS[LANG].locale)} left)</button></div>`;
        html += `<h3>Connections</h3>` + exploredCountHTML(focusList) + listHTML(focusList, true);
      } else {
        const single = f.kind === 'verse' && f.end - f.start === 1;
        if (f.kind === 'verse') html += refCard(f.start, f.end - 1, pal.focus, { title: !single });
        else {
          const label = f.kind === 'book' ? `${BOOKS[f.book].name} 1` : rangeLabel(f);
          html += `<div class="actions">${ext(bibleUrl(f.start, f.start, true), `Read ${esc(label)} in ${esc(vLabel(settings.version))}`, 'btn small')}${listenBtn(f.start)}${second() ? ext(bibleUrl(f.start, f.start, true, second()), `Read ${esc(label)} in ${esc(vLabel(second()))}`, 'btn ghost small') + listenBtn(f.start, second()) : ''}</div>`;
        }
        // one line about the connections, the actions as icons, then the connections themselves
        html += `<p class="summary plain">${esc(describeView())}</p>` + exploredCountHTML(focusList)
          + shareButtons(menuItem('data-action="zoomFocus"', `Zoom to ${esc(rangeLabel(f))}`)
            + (f.kind !== 'book' ? menuItem(`data-action="focusBook" data-b="${f.book}"`, 'Whole book') : '')
            + menuItem('data-action="clear"', 'Clear'));
        if (single) html += passageStudyHTML(f.start);
        else {
          if (f.kind === 'book') html += bookGlanceHTML(f.book);
          if ((f.kind === 'chapter' || f.kind === 'book') && verseBook[f.start] === verseBook[f.end - 1]) html += `<div id="rangeStudy" data-start="${f.start}" data-end="${f.end}" data-kind="${f.kind}"></div>`;
          html += `<h3>Connections</h3>` + listHTML(focusList, true);
        }
      }
    } else {
      if (theme) {
        title = theme.name;
        html += `<p>${esc(theme.description)}</p><h3>Key verses</h3><ul class="chip-list">`;
        for (const o of theme.verses) {
          const v = osisToIndex(o);
          if (v >= 0) html += `<li><button type="button" class="chip" data-action="focusVerse" data-v="${v}">${esc(refLabel(v))}</button></li>`;
        }
        html += '</ul>';
      } else {
        html += `<p>Each arc joins two passages that point to each other. Tap or click an arc to see the connection and read it on Bible.com. Tap a bar along the bottom to see a chapter’s connections.</p>
          <p class="muted">Try <button type="button" class="chip" data-action="search" data-q="John 3:16">John 3:16</button> <button type="button" class="chip" data-action="search" data-q="Isaiah 53">Isaiah 53</button> <button type="button" class="chip" data-action="search" data-q="shepherd">shepherd</button>
          or take a <button type="button" class="chip" data-action="mode" data-mode="journeys">guided journey</button>
          <button type="button" class="chip" data-action="surprise">Surprise me</button></p>`;
      }
      if (!theme) html += `<h3>${esc(tr('Start with a theme'))}</h3><ul class="chip-list">${THEMES.slice(0, 8).map(t => `<li><button type="button" class="chip" data-action="setTheme" data-theme-id="${t.id}">${esc(t.name)}</button></li>`).join('')}</ul>`;
      if (!theme) html += `<h3>${esc(tr('More to explore'))}</h3>` + rowsHTML([
        ['data-stage="places"', 'Places on a map', 'See where places named in the Bible were, and every verse that mentions them.', ''],
        ['data-action="mode" data-mode="people"', 'People and places', 'See where a person or place appears across the whole Bible.', ''],
        ['data-action="mode" data-mode="topics"', 'Topics', 'Explore what Scripture says about worry, forgiveness, money, rest and more.', ''],
        ['data-action="mode" data-mode="timeline"', 'Timeline', 'Key events of the Bible story in order, with their passages and places.', ''],
        ['data-action="mode" data-mode="prophecy"', 'Prophecy and fulfilment', 'Old Testament promises, covenants and pictures, followed to the New Testament.', ''],
        [`href="${withLangLink('books/')}"`, 'Books of the Bible', 'How each book connects to the rest.', ''],
      ]);
      html += `<h3>Strongest connections</h3>` + listHTML(topList(), false);
    }
    if (state.mode === 'explore' && (state.focus || state.selected >= 0)) html = trailHTML() + html;
    if (['explore', 'places', 'route'].includes(state.mode)) html = `<div class="stage-switch segmented" role="group" aria-label="${esc(tr('Map type'))}">
        <button type="button" data-stage="arcs" aria-pressed="${state.stage !== 'places'}">${esc(tr('Connections'))}</button>
        <button type="button" data-stage="places" aria-pressed="${state.stage === 'places'}">${esc(tr('Places'))}</button></div>` + html;
    const changed = title !== el.panelTitle.textContent || state.selected !== lastPanelSel;
    lastPanelSel = state.selected;
    el.panelTitle.textContent = title;
    el.panelBody.innerHTML = html;
    if (changed && document.documentElement.dataset.motion === 'on') {
      el.panelBody.classList.remove('panel-enter'); void el.panelBody.offsetWidth; el.panelBody.classList.add('panel-enter');
    }
    renderContext();
    fillStudy();
    queueGeo();
  }

  // ---------- Journeys ----------
  let journeySteps = [];
  function prepareJourneys() {
    journeySteps = (window.JOURNEYS || []).map(j => j.steps.map(s => ({ ...s, ia: osisToIndex(s.a), ib: osisToIndex(s.b) })).filter(s => s.ia >= 0 && s.ib >= 0));
  }
  const currentStep = () => (state.journey ? journeySteps[state.journey.j]?.[state.journey.step] : null);
  function journeysHTML() {
    // the whole card starts the journey; Present, the handout and the leader guide are inside it
    const card = (j, n) => `<li class="journey-card tappable"><button type="button" class="card-open" data-action="startJourney" data-j="${n}">
        <span class="card-text"><h3>${esc(j.name)}</h3><p>${esc(j.summary)}</p><span class="card-meta">${esc(tr(`${journeySteps[n].length} steps`))}</span></span>
        <svg class="chev" viewBox="0 0 8 14" aria-hidden="true"><path d="M1.5 1.5 6.5 7l-5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></li>`;
    const all = JOURNEYS.map((j, n) => [j, n]);
    const kids = all.filter(([j]) => j.kids), grown = all.filter(([j]) => !j.kids);
    const groups = settings.kids ? [['For kids', kids], ['More journeys', grown]] : [['Journeys', grown], ['For kids', kids]];
    let html = '<p>Short guided tours through the story of Scripture. Each step lights up one connection and explains it.</p>';
    html += rowsHTML([['data-action="mode" data-mode="plans"', 'Reading plans', 'Follow the connections a few at a time, with your progress saved on this device.', '']]);
    for (const [label, list] of groups) if (list.length) html += `<h3>${label}</h3><ul class="journey-list">${list.map(([j, n]) => card(j, n)).join('')}</ul>`;
    html += `<h3>${esc(tr('For groups and churches'))}</h3>` + rowsHTML([
      ['data-action="mode" data-mode="game"', 'Guess the connection', 'A quick quiz for you or your small group.', ''],
      ['data-action="daily"', 'Daily challenge', 'One question a day, the same for everyone.', ''],
      ['data-action="mode" data-mode="church"', 'Church page', 'Put your sermon series on your church website, with this week\'s passage first.', ''],
      ['data-action="poster"', 'Print a poster', 'Download the whole map as a high-resolution image for printing.', ''],
      [`href="${withLangLink('churches.html')}"`, 'All the tools for churches', '', ''],
    ]);
    return ['Guided journeys', html];
  }
  function journeyStepHTML() {
    const { j, step } = state.journey;
    const J = JOURNEYS[j], steps = journeySteps[j], s = steps[step];
    let html = `<p class="step-count">${esc(J.name)} · Step ${step + 1} of ${steps.length}</p>
      <div class="progress" aria-hidden="true"><span style="width:${((step + 1) / steps.length) * 100}%"></span></div>
      <div id="stepText"><h3 class="step-title" data-say>${esc(s.title)}</h3><p class="step-note" data-say>${esc(s.note)}</p>
      ${s.question ? `<div class="question"><p class="note-head" data-say>${esc(tr('Talk about it'))}</p><p data-say>${esc(s.question)}</p></div>` : ''}</div>
      ${speakBtn('#stepText')}`;
    html += refCard(s.ia, s.ia, pal.marker) + `<p class="link-arrow" aria-hidden="true">connects to</p>` + refCard(s.ib, s.ib, pal.marker, { primary: false });
    html += `<div class="actions nav-row">
      <button type="button" class="btn ghost" data-action="stepPrev" ${step === 0 ? 'disabled' : ''}>Previous</button>
      ${step < steps.length - 1 ? '<button type="button" class="btn" data-action="stepNext">Next step</button>' : '<button type="button" class="btn" data-action="mode" data-mode="journeys">Finish</button>'}
    </div>${shareButtons()}
    <p class="leader-row"><span class="muted">${esc(tr('For leaders'))}:</span> <button type="button" class="link-btn" data-action="present">Present</button> ·
      <a href="handout.html?journey=${esc(J.id)}${LANG !== 'en' ? '&lang=' + LANG : ''}" target="_blank" rel="noopener">Printable handout<span class="sr-only"> (opens in a new tab)</span></a> ·
      <a href="handout.html?journey=${esc(J.id)}&guide=leader${LANG !== 'en' ? '&lang=' + LANG : ''}" target="_blank" rel="noopener">Leader guide<span class="sr-only"> (opens in a new tab)</span></a></p>
    <p><button type="button" class="link-btn" data-action="mode" data-mode="journeys">All journeys</button></p>`;
    return [J.name, html];
  }
  function startJourney(j, step = 0) {
    track('journey/' + JOURNEYS[j].id, JOURNEYS[j].name);
    state.mode = 'journey'; state.journey = { j, step }; state.selected = -1; state.focus = null;
    updateNav(); showStep();
  }
  function goStep(d) {
    const n = state.journey.step + d;
    if (n < 0 || n >= journeySteps[state.journey.j].length) return;
    state.journey.step = n;
    showStep();
  }
  function showStep() {
    const s = currentStep();
    drawBase(); renderPanel(); renderPresenter(); syncURL(true);
    zoomToPair(s.ia, s.ib);
    announce(`Step ${state.journey.step + 1}: ${s.title}. ${refLabel(s.ia)} connects to ${refLabel(s.ib)}.`);
  }

  // ---------- Presenter mode ----------
  const presenter = $('presenter');
  function enterPresenter() {
    if (state.mode !== 'journey') return;
    document.body.classList.add('presenting');
    presenter.hidden = false;
    document.documentElement.requestFullscreen?.().catch(() => { /* fullscreen not allowed */ });
    presenterContrastWas = settings.contrast; settings.contrast = true; applyAppearance();
    requestAnimationFrame(() => { resize(); renderPresenter(); const st = currentStep(); zoomToPair(st.ia, st.ib); $('presNext').focus({ preventScroll: true }); presenter.scrollTop = 0; });
  }
  let presenterContrastWas = false;
  function exitPresenter() {
    if (presenter.hidden) return;
    document.body.classList.remove('presenting');
    presenter.hidden = true;
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    settings.contrast = presenterContrastWas; applyAppearance();
    requestAnimationFrame(() => { resize(); const st = currentStep(); if (st) zoomToPair(st.ia, st.ib); focusPanelHeading(); });
  }
  function renderPresenter() {
    if (presenter.hidden || state.mode !== 'journey') return;
    const { j, step } = state.journey, J = JOURNEYS[j], steps = journeySteps[j], st = steps[step];
    $('presMeta').textContent = `${J.name} · Step ${step + 1} of ${steps.length}`;
    $('presTitle').textContent = st.title;
    $('presRefs').textContent = `${refLabel(st.ia)}  ↔  ${refLabel(st.ib)}`;
    $('presNote').textContent = st.note;
    $('presQuestion').textContent = st.question || '';
    $('presQuestion').hidden = !st.question;
    $('presPrev').disabled = step === 0;
    $('presNext').textContent = step < steps.length - 1 ? 'Next' : 'Finish';
  }
  $('presPrev').addEventListener('click', () => goStep(-1));
  $('presNext').addEventListener('click', () => {
    if (state.journey.step < journeySteps[state.journey.j].length - 1) goStep(1);
    else { exitPresenter(); setMode('journeys'); }
  });
  $('presExit').addEventListener('click', exitPresenter);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !presenter.hidden) exitPresenter(); });
  document.addEventListener('keydown', (e) => {
    if (presenter.hidden) return;
    // works with presentation clickers, which send arrow, page or space keys
    if (['ArrowRight', 'PageDown'].includes(e.key) || ([' ', 'Enter'].includes(e.key) && !e.target.closest('button'))) { e.preventDefault(); $('presNext').click(); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); goStep(-1); }
    else if (e.key === 'Escape') { e.preventDefault(); exitPresenter(); }
  });

  // ---------- Sermon series ----------
  function seriesHTML() {
    const S = window.SERIES || {};
    let html = `<p>${esc(S.description || '')}</p><ol class="series-list">`;
    for (const p of S.passages || []) {
      const r = parseReference(p.ref);
      if (!r || r.error) continue;
      html += `<li><p class="series-title">${esc(p.title || '')}</p>
        <div class="actions tight"><button type="button" class="btn small" data-action="focusRef" data-q="${esc(p.ref)}">Explore ${esc(rangeLabel(r))}</button>
        ${ext(bibleUrl(r.start, r.kind === 'verse' ? r.end - 1 : r.start, r.kind !== 'verse'), `Read in ${esc(vLabel(settings.version))}<span class="sr-only">: ${esc(rangeLabel(r))}</span>`)}
        ${second() ? ext(bibleUrl(r.start, r.kind === 'verse' ? r.end - 1 : r.start, r.kind !== 'verse', second()), `Read in ${esc(vLabel(second()))}<span class="sr-only">: ${esc(rangeLabel(r))}</span>`) : ''}</div></li>`;
    }
    html += '</ol><div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="explore">Back to explore</button></div>';
    return [S.title || 'Series', html];
  }

  // ---------- First-time tips ----------
  function maybeShowTips() {
    if (EMBED || store.get('tipsSeen', false) || isLanding() || document.body.classList.contains('presenting')) return;
    if (el.viz.getBoundingClientRect().height < 300) return;   // a small map (phones with the details open): show the tips another time
    tipsStep(0);
    $('tips').hidden = false;
  }
  // one tip at a time, so the card stays small on phones
  let tipAt = 0;
  function tipsStep(n) {
    const items = [...$('tips').querySelectorAll('.tips-steps li')];
    tipAt = n;
    items.forEach((li, i) => { li.hidden = i !== n; });
    $('tipsCount').textContent = tr(`${n + 1} of ${items.length}`);
    const last = n === items.length - 1;
    $('tipsNext').textContent = tr(last ? 'Got it' : 'Next');
    $('tipsClose').hidden = last;
  }
  // the tour can be shown again from More
  function startTour() { goSection('explore'); if (isPhone()) setSheet('peek'); tipsStep(0); $('tips').hidden = false; $('tipsNext').focus(); }
  const closeTips = () => { $('tips').hidden = true; store.set('tipsSeen', true); el.viz.focus(); };
  $('tipsClose').addEventListener('click', closeTips);
  $('tipsNext').addEventListener('click', () => { if (tipAt >= $('tips').querySelectorAll('.tips-steps li').length - 1) closeTips(); else tipsStep(tipAt + 1); });

  // ---------- How are these connected? (shortest chain of cross references) ----------
  let graph = null;
  function buildGraph() {
    // undirected adjacency in compressed form, strongest links first so ties favor well-supported chains
    const deg = new Uint32Array(TOTAL + 1);
    for (let i = 0; i < N; i++) { deg[F[i] + 1]++; deg[T[i] + 1]++; }
    for (let v = 0; v < TOTAL; v++) deg[v + 1] += deg[v];
    const nbr = new Uint16Array(deg[TOTAL]), via = new Int32Array(deg[TOTAL]), fill = deg.slice(0, TOTAL);
    const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => V[b] - V[a]);
    for (const i of order) {
      nbr[fill[F[i]]] = T[i]; via[fill[F[i]]++] = i;
      nbr[fill[T[i]]] = F[i]; via[fill[T[i]]++] = i;
    }
    graph = { start: deg, nbr, via };
  }
  function shortestChain(from, to, maxDepth = 8) {
    if (!graph) buildGraph();
    const prev = new Int32Array(TOTAL).fill(-2), prevEdge = new Int32Array(TOTAL).fill(-1);
    let frontier = [];
    for (let v = from.start; v < from.end; v++) { prev[v] = -1; frontier.push(v); }
    for (let v = from.start; v < from.end; v++) if (v >= to.start && v < to.end) return { edges: [], same: true };
    for (let depth = 0; depth < maxDepth && frontier.length; depth++) {
      const next = [];
      for (const u of frontier) {
        for (let k = graph.start[u]; k < graph.start[u + 1]; k++) {
          const w = graph.nbr[k];
          if (prev[w] !== -2) continue;
          prev[w] = u; prevEdge[w] = graph.via[k];
          if (w >= to.start && w < to.end) {
            const edges = [];
            for (let x = w; prev[x] !== -1; x = prev[x]) edges.unshift({ a: prev[x], b: x, i: prevEdge[x] });
            return { edges };
          }
          next.push(w);
        }
      }
      frontier = next;
    }
    return { edges: null };
  }
  function findPath(fromText, toText, { push = true } = {}) {
    const a = parseReference(fromText), b = parseReference(toText);
    state.mode = 'path'; state.selected = -1; state.focus = null; state.journey = null;
    state.path = { fromText, toText, error: '' };
    if (push) track('connect', `${fromText} to ${toText}`);
    if (!a || a.error || !b || b.error) {
      state.path.error = (a && a.error) || (b && b.error) || 'Enter two references, for example Genesis 3:15 and Revelation 12:9.';
    } else {
      const res = shortestChain(a, b);
      Object.assign(state.path, { fromLabel: rangeLabel(a), toLabel: rangeLabel(b), edges: res.edges, same: res.same, shown: 0 });
    }
    updateNav(); drawBase(); renderPanel(); syncURL(push);
    const P = state.path;
    if (P.edges && P.edges.length) {
      spanOfPairs(P.edges.map(e => [e.a, e.b]));
      animatePath();
      announce(`Found a chain of ${P.edges.length} link${P.edges.length === 1 ? '' : 's'} from ${P.fromLabel} to ${P.toLabel}.`);
    } else if (P.error) announce(P.error);
    else announce(`No chain found between ${P.fromLabel} and ${P.toLabel}.`);
  }
  let pathTimer = 0;
  function animatePath() {
    clearInterval(pathTimer);
    const P = state.path;
    if (!P || !P.edges) return;
    if (reducedMotion) { P.shown = P.edges.length; drawOverlay(); return; }
    P.shown = 0; drawOverlay();
    pathTimer = setInterval(() => {
      if (state.mode !== 'path' || state.path !== P) { clearInterval(pathTimer); return; }
      P.shown++; drawOverlay();
      if (P.shown >= P.edges.length) clearInterval(pathTimer);
    }, 650);
  }
  function pathHTML() {
    const P = state.path || {};
    let html = `<p>Pick any two passages and see the shortest chain of cross references that links them.</p>
      <form class="path-form" id="pathForm">
        <div class="field"><label for="pathFrom">From</label><input id="pathFrom" type="search" list="bookList" value="${esc(P.fromText || '')}" placeholder="e.g. Genesis 3:15" autocomplete="off"></div>
        <div class="field"><label for="pathTo">To</label><input id="pathTo" type="search" list="bookList" value="${esc(P.toText || '')}" placeholder="e.g. Revelation 12:9" autocomplete="off"></div>
        <button type="submit" class="btn">Find the link</button>
      </form>
      <p class="hint">Try <button type="button" class="chip" data-action="pathExample" data-a="Genesis 3:15" data-b="Revelation 12:9">Genesis 3:15 to Revelation 12:9</button>
      <button type="button" class="chip" data-action="pathExample" data-a="Exodus 12" data-b="John 1:29">Exodus 12 to John 1:29</button></p>`;
    if (P.error) html += `<p class="field-error" role="alert">${esc(P.error)}</p>`;
    else if (P.same) html += `<p>Those passages overlap, so they are already connected.</p>`;
    else if (P.edges === null) html += `<p>No chain of 8 links or fewer was found between ${esc(P.fromLabel)} and ${esc(P.toLabel)}. Try a nearby verse or a whole chapter.</p>`;
    else if (P.edges) {
      html += `<h3>${P.edges.length} link${P.edges.length === 1 ? '' : 's'} from ${esc(P.fromLabel)} to ${esc(P.toLabel)}</h3><ol class="chain">`;
      html += `<li><span class="chain-num" aria-hidden="true">1</span><div><p class="ref">${esc(refLabel(P.edges[0].a))}</p>${miniRead(P.edges[0].a)}</div></li>`;
      P.edges.forEach((e, n) => {
        const note = noteMap.get(e.i);
        html += `<li><span class="chain-num" aria-hidden="true">${n + 2}</span><div><p class="ref">${esc(refLabel(e.b))} <span class="votes">${V[e.i]} votes</span></p>
          ${note ? `<p class="chain-note"${LANG !== 'en' ? ' lang="en"' : ''}>${esc(note.text)}</p>` : ''}
          ${miniRead(e.b)}</div></li>`;
      });
      html += `</ol><div class="actions"><button type="button" class="btn ghost small" data-action="replayPath">Play again</button>${shareButtons()}</div>`;
    }
    html += `<div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="explore">Back to explore</button></div>`;
    return ['How are these connected?', html];
  }
  el.panelBody.addEventListener('submit', (e) => {
    if (e.target.id !== 'pathForm') return;
    e.preventDefault();
    findPath($('pathFrom').value, $('pathTo').value);
    focusPanelHeading();
  });
  el.panelBody.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action=pathExample]');
    if (btn) { findPath(btn.dataset.a, btn.dataset.b); focusPanelHeading(); }
  });

  // ---------- Saved items and recently viewed (stored on this device only) ----------
  function currentEntry() {
    let label = '';
    if (state.mode === 'journey' && state.journey) label = `${JOURNEYS[state.journey.j].name}, step ${state.journey.step + 1}`;
    else if (state.mode === 'path' && state.path && state.path.edges) label = `${state.path.fromLabel} to ${state.path.toLabel}`;
    else if (state.mode === 'chain' && state.chain && PROPHECY) label = tl(findChain(state.chain.id), 'title');
    else if (state.mode === 'explore' && state.selected >= 0) label = `${refLabel(F[state.selected])} ↔ ${refLabel(T[state.selected], E[state.selected])}`;
    else if (state.mode === 'explore' && state.focus) label = rangeLabel(state.focus);
    else if (state.mode === 'explore' && state.theme) label = `Theme: ${THEMES.find(t => t.id === state.theme).name}`;
    return label ? { label, url: location.search } : null;
  }
  const isSaved = () => store.get('saved', []).some(x => x.url === location.search);
  function toggleSave() {
    const entry = currentEntry();
    if (!entry) return;
    let saved = store.get('saved', []);
    if (saved.some(x => x.url === entry.url)) { saved = saved.filter(x => x.url !== entry.url); announce('Removed from saved.'); }
    else { saved.unshift(entry); announce('Saved on this device.'); }
    store.set('saved', saved.slice(0, 50));
    renderPanel();
    el.panelBody.querySelector('[data-action=save]')?.focus();
  }
  function removeSaved(url) { store.set('saved', store.get('saved', []).filter(x => x.url !== url)); announce('Removed from saved.'); }
  function recordRecent() {
    const entry = currentEntry();
    if (!entry) return;
    const recent = store.get('recent', []).filter(x => x.url !== entry.url);
    recent.unshift(entry);
    store.set('recent', recent.slice(0, 10));
  }
  function savedRecentHTML() {
    const saved = store.get('saved', []), recent = store.get('recent', []);
    let html = '';
    if (saved.length) {
      html += `<h3>Saved</h3><ul class="mini-list">${saved.map(x => `<li><button type="button" class="link-btn" data-action="goto" data-url="${esc(x.url)}">${esc(x.label)}</button>
        <button type="button" class="ctx-x" data-action="unsave" data-url="${esc(x.url)}" aria-label="Remove ${esc(x.label)} from saved">${ICON('x')}</button></li>`).join('')}</ul>`;
    }
    if (recent.length) {
      html += `<h3>Recently viewed</h3><ul class="mini-list">${recent.slice(0, 6).map(x => `<li><button type="button" class="link-btn" data-action="goto" data-url="${esc(x.url)}">${esc(x.label)}</button></li>`).join('')}</ul>
        <div class="actions tight"><button type="button" class="btn ghost small" data-action="clearRecent">Clear recently viewed</button></div>`;
    }
    return html;
  }
  // ---------- Season banner on the welcome page: the plan for the church season, or the next one coming up ----------
  const SEASON_INFO = {
    advent: { name: 'Advent', journey: 'advent', soon: 'Advent starts on {d}.' },
    christmas: { name: 'Christmas', journey: 'christmas', soon: 'The twelve days of Christmas start on {d}.' },
    lent: { name: 'Lent', journey: null, soon: 'Lent starts on {d}.' },
    holyweek: { name: 'Holy Week', journey: 'holy-week', soon: 'Holy Week starts on {d}.' },
  };
  // the reading plan someone is part way through, ready to continue
  function renderYourPlan() {
    const box = $('landingPlan');
    if (!box) return;
    const prog = store.get('plans', {});
    const going = PLANS.map(p => ({ p, done: (prog[p.id] || { done: [] }).done.length, total: planDays(p).length }))
      // the plan for the season in progress already has its own card, so it is not shown twice
      .filter(x => x.done > 0 && x.done < x.total && !(season() && x.p.season === season().season)).sort((a, b) => b.done - a.done)[0];
    box.hidden = !going;
    if (!going) return;
    const d = firstUndone(going.p), day = planDays(going.p)[d];
    box.innerHTML = `<p class="eyebrow">${esc(tr('Your plan'))} · ${esc(tr(`Day ${d + 1} of ${going.total}`))}</p>
      <h3 class="series-name" id="yourPlanTitle">${esc(nameOf(going.p))}</h3>${day && day.title ? `<p>${esc(day.title)}</p>` : ''}
      <div class="actions"><button type="button" class="btn" data-season-plan="${esc(going.p.id)}" data-day="${d}">Continue</button></div>`;
  }
  // the Advent page to send round a church, and a quick way to share it
  // the season's page (Advent or the twelve days of Christmas) to send round a church, and a quick way to share it
  const seasonLinks = (pg) => `<p class="season-share"><a href="${esc(withLangLink(pg + '.html'))}">${esc(tr('The whole plan, to share with your church'))}</a> <span aria-hidden="true">·</span>
    <button type="button" class="link-btn" data-action="shareAdvent" data-page="${pg}">${esc(tr(navigator.share ? 'Share' : 'Copy link'))}</button></p>`;
  function renderSeasonBanner() {
    const box = $('seasonBanner');
    if (!box || !PLANS.length) return;
    const fmtDate = (d) => d.toLocaleDateString(LANGS[LANG].locale, { weekday: 'long', day: 'numeric', month: 'long' });
    const s = season();
    let html = '';
    if (s) {
      const plan = PLANS.find(p => p.season === s.season), info = SEASON_INFO[s.season];
      const day = s.season === 'christmas' ? s.day + 1 : s.day;
      const d = plan && plan.days[Math.min(day, plan.days.length - 1)];
      if (d) {
        const jn = info.journey ? JOURNEYS.findIndex(j => j.id === info.journey) : -1;
        html = `<p class="eyebrow">${esc(tr(info.name))} · ${esc(tr(`Day ${day + 1} of ${plan.days.length}`))}</p>
          <h3 class="series-name" id="seasonTitle">${esc(loc(d, 'title'))}</h3><p>${esc(loc(d, 'note'))}</p>
          <div class="actions"><button type="button" class="btn" data-season-plan="${esc(plan.id)}" data-day="${day}">Open today's reading</button>
          ${jn >= 0 ? `<button type="button" class="btn ghost" data-season-journey="${jn}">Take the ${esc(tr(info.name))} journey</button>` : ''}</div>
          ${s.season === 'advent' ? seasonLinks(day >= plan.days.length - 1 ? 'christmas' : 'advent') : seasonLinks(s.season)}
          ${s.season === 'advent' || s.season === 'christmas' ? `<p class="season-share"><a href="${esc(withLangLink('./?card=christmas'))}" data-card="christmas">${esc(tr('Share a Christmas card'))}</a></p>` : ''}`;
      }
    } else {
      // nothing in season today: mention the next season if it starts within three weeks
      const next = PLANS.filter(p => p.season && SEASON_INFO[p.season]).map(p => ({ p, start: planStart(p) }))
        .filter(x => x.start && dayDiff(today(), x.start) > 0 && dayDiff(today(), x.start) <= 21).sort((a, b) => a.start - b.start)[0];
      if (next) {
        const info = SEASON_INFO[next.p.season];
        html = `<p class="eyebrow">${esc(tr('Coming soon'))}</p><h3 class="series-name" id="seasonTitle">${esc(nameOf(next.p))}</h3>
          <p>${esc(tr(info.soon).replace('{d}', fmtDate(next.start)))} ${esc(descOf(next.p))}</p>
          <div class="actions"><button type="button" class="btn" data-season-plan="${esc(next.p.id)}" data-day="0">See the plan</button></div>
          ${seasonLinks(next.p.season)}`;
      }
    }
    box.hidden = !html;
    box.innerHTML = html;
  }
  function renderLandingRecent() {
    const daily = $('landingDaily');
    if (daily) { daily.hidden = !N; if (N) daily.innerHTML = landingDailyHTML(); }
    // Continue: where you just were, or the last thing you looked at
    const cont = lastPlace || store.get('recent', [])[0], row = $('continueRow');
    row.hidden = !cont;
    if (cont) row.innerHTML = `<span class="muted">${esc(tr('Continue'))}</span> <button type="button" class="chip continue-chip" data-goto="${esc(cont.url)}" data-resume="1">${esc(cont.label)} <span aria-hidden="true">›</span></button>`;
    const recent = store.get('recent', []).slice(0, 3), box = $('landingRecent');
    box.hidden = !recent.length;
    box.innerHTML = recent.length ? `<h3>Pick up where you left off</h3><ul class="chip-list">${recent.map(x => `<li><button type="button" class="chip" data-goto="${esc(x.url)}">${esc(x.label)}</button></li>`).join('')}</ul>` : '';
  }
  function goTo(url) {
    history.pushState(null, '', url || '?view=map'); navDepth++;
    applyLocation();
    focusPanelHeading();
  }

  // ---------- Save an image of the current view ----------
  async function exportImage() {
    const W = view.W, H = view.H, foot = 64, scale = 2;
    const c = document.createElement('canvas');
    c.width = W * scale; c.height = (H + foot) * scale;
    const ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H + foot);
    for (const src of [$('glCanvas'), el.base, el.overlay]) if (src && !src.hidden && src.width) ctx.drawImage(src, 0, 0, W, H);
    const items = contextItems().map(x => x[1]);
    const title = items.length ? items.map(tr).join(' · ') : tr('The whole Bible');
    ctx.fillStyle = pal.label; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(title.length > 110 ? title.slice(0, 107) + '…' : title, 14, H + 26);
    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = pal.sub;
    ctx.fillText(`Bible Connections · ${location.host}${location.pathname} · ${tr('Cross references: OpenBible.info (CC BY 4.0)')}`, 14, H + 48);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    if (!blob) { announce('Sorry, the image could not be created.'); return; }
    const file = new File([blob], 'bible-connections.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ files: [file], title: 'Bible Connections' }); return; } catch { /* cancelled, fall back to download */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    announce('Image saved.'); flash('Image saved');
  }
  $('saveImage').addEventListener('click', exportImage);

  // ---------- Usage events (only when visit counting is on; no personal data) ----------
  function track(name, title) {
    try { window.goatcounter?.count?.({ path: `event/${name}`, title: title || name, event: true }); } catch { /* stats unavailable */ }
  }

  // ---------- Study hub ----------
  const nameOf = (x) => loc(x, 'name');
  const descOf = (x) => loc(x, 'description');
  function studyHTML() {
    let html = rowsHTML([
      ['data-action="focusSearch"', 'Look up a passage', 'Open any verse to see its original words, context, connections and questions.', ''],
      ['data-action="mode" data-mode="wordstudy"', 'Word study', 'Follow a Hebrew or Greek word, such as hesed or agape, through the Bible.', ''],
      ['data-action="mode" data-mode="path"', 'Connect two verses', 'Find the chain of connections that links any two passages.', ''],
      ['data-action="mode" data-mode="shared"', 'Shared connections', 'Pick two passages and find the passages they both link to.', ''],
      ['data-action="mode" data-mode="insights"', 'Insights', 'The most connected verses and chapters, and links between categories.', ''],
    ]);
    const cotd = connectionOfTheDay();
    if (cotd >= 0) html += `<h3>Connection of the day</h3>${cotdHTML(cotd)}`;
    html += feedsHTML();
    return ['Study', html];
  }

  // phones: Me gathers what you keep on this device, and Settings
  // rows like iOS Settings: [attributes, title, detail, count]
  const CHEV = '<svg class="chev" viewBox="0 0 8 14" aria-hidden="true"><path d="M1.5 1.5 6.5 7l-5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const rowsHTML = (rows) => `<ul class="me-list">${rows.map(([attrs, t, d, c]) => {
    const inner = `<span class="me-text"><span>${esc(tr(t))}</span>${d ? `<span class="me-detail">${esc(tr(d))}</span>` : ''}</span>${c ? `<span class="me-count">${esc(String(c))}</span>` : ''}${CHEV}`;
    return `<li>${attrs.startsWith('href=') ? `<a class="me-row" ${attrs}>${inner}</a>` : `<button type="button" class="me-row" ${attrs}>${inner}</button>`}</li>`;
  }).join('')}</ul>`;
  const withLangLink = (u) => (LANG === 'en' ? u : u + (u.includes('?') ? '&' : '?') + 'lang=' + LANG);
  // Library: everything you keep on this device
  function libraryHTML() {
    const n = (k) => store.get(k, []).length, notes = Object.keys(store.get('notes', {}) || {}).length;
    const plans = Object.values(store.get('plans', {}) || {}).filter(x => x && x.done && x.done.length).length;
    let html = rowsHTML([
      ['data-action="mode" data-mode="notes"', 'My notes', '', notes || ''],
      ['data-action="mode" data-mode="collections"', 'Collections', '', n('collections') || ''],
      ['data-action="mode" data-mode="plans"', 'Reading plans', plans ? 'Your progress is saved on this device.' : '', plans || ''],
      ['data-action="backup"', 'Back up everything', 'Notes, saved items, collections, plan progress and settings in one file.', ''],
    ]);
    const explored = getExplored().size, streak = streakHTML();
    if (explored || streak) {
      html += `<h3>${esc(tr('Your progress'))}</h3>${streak}`;
      if (explored) html += `<p class="explored-total">${ICON('check')} ${esc(tr(explored === 1 ? 'You have explored 1 connection' : `You have explored ${explored.toLocaleString(LANGS[LANG].locale)} connections`))}</p>
        <p class="hint">${esc(tr('Connections you have opened are marked with a check, so you can spot the ones still waiting.'))}</p>
        <div class="actions tight"><button type="button" class="btn ghost small" data-action="clearExplored">${esc(tr('Clear explored marks'))}</button></div>`;
    }
    const sr = savedRecentHTML();
    html += sr || `<p class="hint">${esc(tr('Tap Save on any verse, connection or journey to keep it here. Everything stays on this device.'))}</p>`;
    return ['Library', html];
  }
  // More: settings, help and the small print
  function moreHTML() {
    let html = rowsHTML([
      ['data-action="openSettings"', 'Settings', 'Language, appearance, text size, Bible translations', ''],
      ['data-action="tour"', 'Show the tour', '', ''],
      [`href="${withLangLink('guide.html')}"`, 'How to use', '', ''],
      [`href="${withLangLink('help.html')}"`, 'Help and questions', 'What the arcs mean, offline use, privacy and more', ''],
      ['data-action="keys"', 'Keyboard shortcuts', '', ''],
      [`href="${withLangLink('churches.html')}"`, 'For churches', '', ''],
      [`href="${withLangLink('advent.html')}"`, 'Advent plan to share', '', ''],
      [`href="${withLangLink('christmas.html')}"`, 'Christmas plan to share', '', ''],
      [`href="${withLangLink('lent.html')}"`, 'Lent and Holy Week plans to share', '', ''],
      [`href="${withLangLink('support.html')}"`, 'Support Bible Connections', 'Share, give, help translate', ''],
    ]);
    html += `<h3>${esc(tr('About'))}</h3>` + rowsHTML([
      ['data-action="openAbout"', 'About Bible Connections', '', ''],
      ['href="https://github.com/JoeMighty/BibleConnections/blob/main/CHANGELOG.md" rel="noopener"', 'What’s new', '', ''],
      [`href="${withLangLink('roadmap.html')}"`, 'Roadmap', '', ''],
      [`href="${withLangLink('privacy.html')}"`, 'Privacy', '', ''],
      [`href="${withLangLink('terms.html')}"`, 'Terms of use', '', ''],
      [`href="${withLangLink('accessibility.html')}"`, 'Accessibility', '', ''],
      [`href="${withLangLink('credits.html')}"`, 'Credits and licenses', '', ''],
      [`href="${withLangLink('data.html')}"`, 'Open data', '', ''],
    ]);
    return ['More', html];
  }
  function feedsHTML() {
    const base = location.origin + location.pathname;
    return `<h3>Get it every day</h3><p>Subscribe once and the connection of the day comes to you.</p>
      <div class="actions tight">
        <a class="btn ghost small" href="${esc(base.replace(/^https?:/, 'webcal:'))}feeds/daily.ics" data-track="feed/calendar">Add to calendar</a>
        <a class="btn ghost small" href="${esc(base)}feeds/daily.xml" data-track="feed/rss">RSS feed</a>
      </div>`;
  }

  // ---------- Connection of the day ----------
  let notedList = null;
  // ---------- Church seasons ----------
  // ?today=2026-12-01 lets the seasonal content be checked on any date
  const todayParam = new URLSearchParams(location.search).get('today');
  const today = () => { const d = todayParam && /^\d{4}-\d{2}-\d{2}$/.test(todayParam) ? new Date(todayParam + 'T12:00:00') : new Date(); d.setHours(12, 0, 0, 0); return d; };
  // Advent starts on the fourth Sunday before Christmas
  function adventStart(year) {
    const eve = new Date(year, 11, 24, 12);
    eve.setDate(eve.getDate() - eve.getDay() - 21);
    return eve;
  }
  const dayDiff = (a, b) => Math.round((b - a) / 86400000);
  // Easter Sunday in the Western calendar (the anonymous Gregorian method)
  function easter(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day, 12);
  }
  const palmSunday = (year) => { const d = easter(year); d.setDate(d.getDate() - 7); return d; };
  const ashWednesday = (year) => { const d = easter(year); d.setDate(d.getDate() - 46); return d; };
  // the first day of a seasonal reading plan: this season's, or the next one if it is over
  function planStart(plan) {
    const t = today(), y = t.getMonth() === 0 ? t.getFullYear() - 1 : t.getFullYear();
    if (plan.season === 'advent') return adventStart(y);
    if (plan.season === 'christmas') return new Date(y, 11, 25, 12);
    if (plan.season === 'holyweek') return t > easter(t.getFullYear()) ? palmSunday(t.getFullYear() + 1) : palmSunday(t.getFullYear());
    if (plan.season === 'lent') return t >= palmSunday(t.getFullYear()) ? ashWednesday(t.getFullYear() + 1) : ashWednesday(t.getFullYear());
    return null;
  }
  // today's day in a seasonal plan, or -1 outside its dates
  function seasonDay(plan) {
    const start = planStart(plan);
    if (!start) return -1;
    const k = dayDiff(start, today());
    return k >= 0 && k < planDays(plan).length ? k : -1;
  }
  // { season, day } for Advent (to Christmas Day) and the twelve days of Christmas (to 5 January)
  function season(d = today()) {
    const y = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
    const start = adventStart(y), xmas = new Date(y, 11, 25, 12);
    if (d >= start && d <= xmas) return { season: 'advent', day: dayDiff(start, d), start };
    const twelfth = new Date(y + 1, 0, 5, 12);
    if (d > xmas && d <= twelfth) return { season: 'christmas', day: dayDiff(xmas, d) - 1, start };
    const palm = palmSunday(d.getFullYear()), east = easter(d.getFullYear()), ash = ashWednesday(d.getFullYear());
    if (d >= ash && d < palm) return { season: 'lent', day: dayDiff(ash, d), start: ash };
    if (d >= palm && d <= east) return { season: 'holyweek', day: dayDiff(palm, d), start: palm };
    return null;
  }
  // the seasonal pair for today, with its own note, or null outside the seasons
  function seasonalPair() {
    const s = season();
    if (!s) return null;
    let a, b, title, text, type;
    if (s.season === 'advent') {
      const plan = PLANS.find(p => p.season === 'advent');
      const day = plan && plan.days[Math.min(s.day, plan.days.length - 1)];
      if (!day) return null;
      a = day.a; b = day.b; title = loc(day, 'title'); text = loc(day, 'note');
      type = s.day >= plan.days.length - 1 ? 'Christmas' : 'Advent';
    } else {
      // the twelve days of Christmas plan starts on Christmas Day, so 26 December is its second day
      const plan = PLANS.find(p => p.season === s.season);
      const day = plan && plan.days[Math.min(s.season === 'christmas' ? s.day + 1 : s.day, plan.days.length - 1)];
      if (!day) return null;
      a = day.a; b = day.b; title = loc(day, 'title'); text = loc(day, 'note');
      type = s.season === 'christmas' ? 'Christmas' : s.season === 'lent' ? 'Lent' : s.day === 7 ? 'Easter' : 'Holy Week';
    }
    const va = osisToIndex(a), vb = osisToIndex(b);
    let i = -1;
    for (let k = 0; k < N && i < 0; k++) if ((F[k] === va && T[k] <= vb && vb <= E[k]) || (F[k] === vb && T[k] <= va && va <= E[k])) i = k;
    return i < 0 ? null : { i, title, text, type };
  }
  function connectionOfTheDay() {
    if (!notedList) notedList = [...noteMap.keys()].sort((a, b) => a - b);
    const sp = seasonalPair();
    if (sp) return sp.i;
    if (!notedList.length) return -1;
    const day = Math.floor(today().getTime() / 86400000);
    // the same connection for everyone on a given day, moving through all noted connections
    return notedList[(Math.imul(day, 2654435761) >>> 0) % notedList.length];
  }
  function cotdHTML(i) {
    const sp = seasonalPair();
    const n = sp && sp.i === i ? { type: sp.type, text: sp.text, seasonal: true } : noteMap.get(i);
    return `<div class="cotd">
      <p class="cotd-refs">${esc(refLabel(F[i]))} <span aria-hidden="true">↔</span><span class="sr-only"> and </span> ${esc(refLabel(T[i], E[i]))}</p>
      <p><span class="tag">${esc(n.type)}</span></p>
      <p${LANG !== 'en' && !n.seasonal ? ' lang="en"' : ''}>${esc(n.text)}</p>
      <div class="actions tight"><button type="button" class="btn small" data-action="gotoRef" data-ref="${i}" data-cotd="1">See it on the map</button></div>
      <p class="quiet-links">${ext(bibleUrl(F[i]), `Read ${esc(refLabel(F[i]))}`, 'mini-link')}${ext(bibleUrl(T[i], E[i]), `Read ${esc(refLabel(T[i], E[i]))}`, 'mini-link')}
        <button type="button" class="link-btn" data-action="story" data-ref="${i}" data-keep="1">Story image</button></p></div>`;
  }

  // ---------- Reading plans ----------
  function strongestFor(v, preferNoted = true) {
    let best = -1;
    for (let i = 0; i < N; i++) {
      if (F[i] !== v && T[i] !== v) continue;
      const score = V[i] + (preferNoted && hasNote[i] ? 100000 : 0);
      if (best < 0 || score > V[best] + (preferNoted && hasNote[best] ? 100000 : 0)) best = i;
    }
    return best;
  }
  const planCache = new Map();
  function planDays(plan) {
    if (planCache.has(plan.id)) return planCache.get(plan.id);
    let items = [];
    if (plan.source === 'journeys') {
      JOURNEYS.forEach((j, jn) => journeySteps[jn].forEach(s => items.push({ a: s.ia, b: s.ib, title: s.title, note: s.note, group: j.name })));
    } else if (plan.source === 'days') {
      for (const d of plan.days) {
        const a = osisToIndex(d.a), b = osisToIndex(d.b);
        if (a >= 0 && b >= 0) items.push({ a, b, title: loc(d, 'title'), note: loc(d, 'note'), group: loc(d, 'title') });
      }
    } else if (plan.source === 'theme') {
      const t = THEMES.find(x => x.id === plan.theme);
      for (const o of t.verses) {
        const v = osisToIndex(o), i = strongestFor(v);
        if (i >= 0) items.push({ a: v, b: F[i] === v ? T[i] : F[i], ref: i });
      }
    }
    let days = [];
    if (plan.source === 'year') days = yearDays();
    else if (plan.source === 'themes') {
      days = THEMES.map(t => ({ title: nameOf(t), items: t.verses.slice(0, plan.perDay).map(o => {
        const v = osisToIndex(o), i = strongestFor(v);
        return i >= 0 ? { a: v, b: F[i] === v ? T[i] : F[i], ref: i } : null;
      }).filter(Boolean) }));
    } else {
      for (let n = 0; n < items.length; n += plan.perDay) days.push({ title: items[n].group || '', items: items.slice(n, n + plan.perDay).map(it => (plan.source === 'days' ? { ...it, title: '' } : it)) });
    }
    planCache.set(plan.id, days);
    return days;
  }
  // A year of connections: the whole Bible in 365 days, whole chapters only, about the same number of verses each day,
  // and each day's strongest links from those chapters to other books (worked out when the day is opened)
  function yearDays() {
    const total = TOTAL, DAYS = 365, out = [];
    let ci = 0;
    for (let d = 0; d < DAYS && ci < chapters.length; d++) {
      const target = Math.round(total * (d + 1) / DAYS), first = ci;
      do ci++; while (ci < chapters.length && chapters[ci].start + chapters[ci].count / 2 <= target);
      out.push(yearDay(chapters.slice(first, ci)));
    }
    return out;
  }
  function yearDay(chs) {
    const start = chs[0].start, last = chs[chs.length - 1], end = last.start + last.count;
    // "Ruth 1-4, 1 Samuel 1": one part per book
    const parts = [];
    for (const c of chs) { const p = parts[parts.length - 1]; if (p && p.book === c.book) p.to = c.chapter; else parts.push({ book: c.book, from: c.chapter, to: c.chapter }); }
    const title = parts.map(p => `${BOOKS[p.book].name} ${p.from}${p.to !== p.from ? '-' + p.to : ''}`).join(', ');
    let items = null;
    return {
      title, read: chs.map(c => c.start), start, end,
      get items() {
        if (items) return items;
        // the strongest links from these chapters to other books, one per other book, up to three
        const books = new Set(chs.map(c => c.book)), cand = [];
        for (let i = 0; i < N; i++) {
          const fIn = F[i] >= start && F[i] < end, tIn = T[i] >= start && T[i] < end;
          if (fIn === tIn) continue;
          if (books.has(verseBook[fIn ? T[i] : F[i]])) continue;
          cand.push(i);
        }
        cand.sort((x, y) => V[y] - V[x]);
        const used = new Set(), usedVerse = new Set();
        items = [];
        for (const i of cand) {
          const inside = F[i] >= start && F[i] < end ? F[i] : T[i], other = inside === F[i] ? T[i] : F[i];
          // different books and different verses, so the three links show three directions
          if (used.has(verseBook[other]) || usedVerse.has(inside)) continue;
          used.add(verseBook[other]); usedVerse.add(inside);
          items.push({ a: inside, b: other, ref: i });
          if (items.length === 3) break;
        }
        return items;
      },
    };
  }
  const planProgress = (id) => (store.get('plans', {})[id] || { done: [] });
  function setPlanDone(id, day, done) {
    const all = store.get('plans', {});
    const p = all[id] || { done: [] };
    p.done = done ? [...new Set([...p.done, day])] : p.done.filter(d => d !== day);
    all[id] = p; store.set('plans', all);
    if (done) logPlanDay();
  }
  // ---------- Reading streaks: days in a row with at least one plan day marked complete (local dates) ----------
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fromYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const isYmd = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
  const planDayLog = () => (store.get('planDays', []) || []).filter(isYmd);
  function logPlanDay() {
    const t = ymd(today()), log = planDayLog();
    if (log.includes(t)) return;
    store.set('planDays', [...log, t].sort().slice(-1000));
  }
  function readingStreak() {
    const days = new Set(planDayLog());
    let best = 0, run = 0, prev = null;
    for (const s of [...days].sort()) {
      const d = fromYmd(s);
      run = prev && dayDiff(prev, d) === 1 ? run + 1 : 1;
      best = Math.max(best, run); prev = d;
    }
    // the streak is still going if a day was completed today or yesterday: today's reading may not have happened yet
    const d = today();
    if (!days.has(ymd(d))) d.setDate(d.getDate() - 1);
    let current = 0;
    while (days.has(ymd(d))) { current++; d.setDate(d.getDate() - 1); }
    return { current, best };
  }
  // gentle: the streak while it lasts, else the best one (when asked for), never a warning about a broken one
  function streakHTML({ best = true } = {}) {
    const s = readingStreak(), fmt = (x) => x.toLocaleString(LANGS[LANG].locale);
    const text = s.current >= 2 ? `${fmt(s.current)} days in a row` : best && s.best >= 2 ? `Your best: ${fmt(s.best)} days in a row` : '';
    return text ? `<p class="streak">${esc(tr(text))}</p>` : '';
  }
  function plansHTML() {
    let html = '<p>Short daily readings that follow the connections. Your progress is saved on this device.</p>' + streakHTML() + '<ul class="journey-list">';
    for (const plan of PLANS) {
      const days = planDays(plan), done = planProgress(plan.id).done.length;
      const sd = seasonDay(plan);
      const next = sd >= 0 ? sd : Math.min(days.length - 1, firstUndone(plan));
      const start = planStart(plan);
      const startText = { advent: 'Starts on Advent Sunday,', christmas: 'Starts on Christmas Day,', lent: 'Starts on Ash Wednesday,', holyweek: 'Starts on Palm Sunday,' }[plan.season];
      const advNote = start ? `<p class="hint">${esc(tr(startText))} ${esc(start.toLocaleDateString(LANGS[LANG].locale, { day: 'numeric', month: 'long', year: 'numeric' }))}.</p>` : '';
      html += `<li class="journey-card"><h3>${esc(nameOf(plan))}</h3><p>${esc(descOf(plan))}</p>${advNote}
        <div class="progress" role="img" aria-label="${done} of ${days.length} days done"><span style="width:${(done / days.length) * 100}%"></span></div>
        <p class="step-count">${done} of ${days.length} days done</p>
        <div class="actions tight"><button type="button" class="btn small" data-action="openPlan" data-plan="${plan.id}" data-day="${next}">${done ? 'Continue' : 'Start'}<span class="sr-only"> ${esc(nameOf(plan))}</span></button></div></li>`;
    }
    return ['Reading plans', html + '</ul><div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="study">Back to study</button></div>'];
  }
  function firstUndone(plan) {
    const done = new Set(planProgress(plan.id).done), days = planDays(plan);
    for (let d = 0; d < days.length; d++) if (!done.has(d)) return d;
    return 0;
  }
  function planHTML() {
    const plan = PLANS.find(p => p.id === state.plan.id), days = planDays(plan), d = state.plan.day, day = days[d];
    const done = new Set(planProgress(plan.id).done);
    let html = `<p class="step-count">${esc(nameOf(plan))} · Day ${d + 1} of ${days.length}</p>
      <div class="progress" aria-hidden="true"><span style="width:${(done.size / days.length) * 100}%"></span></div>`;
    if (day.title) html += `<h3 class="step-title" data-say>${esc(day.title)}</h3>`;
    if (day.read) html += `<p class="hint">${esc(tr('Read today’s chapters on Bible.com, then follow where they lead.'))}</p>
      <ul class="chip-list read-chapters">${day.read.map(v => `<li>${ext(bibleUrl(v, v, true), `${esc(BOOKS[verseBook[v]].name)} ${verseChap[v]}`, 'chip')}</li>`).join('')}</ul>
      <h3>${esc(tr('Where today’s reading leads'))}</h3>`;
    // the year plan lists its links compactly: tap one to see it on the map
    if (day.read) html += `<ul class="year-links">${day.items.map(it => { const n = noteMap.get(it.ref); return `<li><button type="button" class="year-link" data-ref="${it.ref}">
        <span class="year-refs">${esc(refLabel(it.a))} <span aria-hidden="true">→</span><span class="sr-only"> ${esc(tr('connects to'))} </span> ${esc(refLabel(it.b))}</span>
        <span class="year-note" data-say${n && LANG !== 'en' ? ' lang="en"' : ''}>${esc(n ? n.text : tr('{n} readers agree on this link (OpenBible.info)').replace('{n}', V[it.ref].toLocaleString(LANGS[LANG].locale)))}</span></button></li>`; }).join('')}</ul>`;
    for (const it of day.read ? [] : day.items) {
      const note = it.note || (it.ref !== undefined && noteMap.get(it.ref)?.text);
      html += `<div class="plan-item">${it.title ? `<p class="series-title">${esc(it.title)}</p>` : ''}
        ${refCard(it.a, it.a, pal.marker)}<p class="link-arrow" aria-hidden="true">connects to</p>${refCard(it.b, it.b, pal.marker)}
        ${note ? `<p data-say${!it.note && LANG !== 'en' ? ' lang="en"' : ''}>${esc(note)}</p>` : ''}</div>`;
    }
    const isDone = done.has(d);
    html = `<div id="planText">${html}</div>${speakBtn('#planText')}`;
    html += `<div class="actions"><button type="button" class="btn${isDone ? ' ghost' : ''}" data-action="planDone" aria-pressed="${isDone}">${isDone ? '✓ Day complete' : 'Mark day complete'}</button></div>${streakHTML({ best: false })}
      <div class="actions nav-row">
        <button type="button" class="btn ghost" data-action="planDay" data-day="${d - 1}" ${d === 0 ? 'disabled' : ''}>Previous day</button>
        <button type="button" class="btn ghost" data-action="planDay" data-day="${d + 1}" ${d === days.length - 1 ? 'disabled' : ''}>Next day</button>
      </div><div class="actions"><button type="button" class="btn ghost small" data-action="planCalendar">Add reminders to calendar</button>${shareButtons()}<button type="button" class="btn ghost small" data-action="mode" data-mode="plans">All plans</button></div>`;
    return [nameOf(plan), html];
  }
  function openPlan(id, day, { push = true } = {}) {
    const plan = PLANS.find(p => p.id === id);
    if (!plan) return;
    const days = planDays(plan);
    state.mode = 'plan'; state.plan = { id, day: Math.max(0, Math.min(days.length - 1, day)) };
    state.selected = -1; state.focus = null; state.journey = null;
    updateNav(); drawBase(); renderPanel(); syncURL(push);
    const its = days[state.plan.day].items;
    if (its.length) {
      spanOfPairs(its.map(x => [x.a, x.b]));
    }
    announce(`${nameOf(plan)}, day ${state.plan.day + 1}.`);
  }

  // ---------- People, places and topics ----------
  function entityListHTML(list, label) {
    return `<h3>${label}</h3><ul class="chip-list">${list.map(e => `<li><button type="button" class="chip" data-action="entity" data-type="${e.type || 'topic'}" data-id="${e.id}">${esc(nameOf(e))}</button></li>`).join('')}</ul>`;
  }
  function peopleHTML() {
    const html = `<p>Choose a person or place to light up every verse that mentions them and the connections around them.</p>
      ${entityListHTML(PEOPLE.filter(e => e.type === 'person'), 'People')}${entityListHTML(PEOPLE.filter(e => e.type === 'place'), 'Places')}
      <p class="hint">Names are matched in the Berean Standard Bible, so a name shared by several people (such as Mary or John) shows all of them.</p>
      <div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="study">Back to study</button></div>`;
    return ['People and places', html];
  }
  function topicsHTML() {
    const html = `<p>Choose a topic to see the verses about it and how they connect.</p>${entityListHTML(TOPICS.map(t => ({ ...t, type: 'topic' })), 'Topics')}
      <p class="hint">Topics are found by key words in the Berean Standard Bible, so they are a starting point rather than a complete list.</p>
      <div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="study">Back to study</button></div>`;
    return ['Topics', html];
  }
  async function entitySearch(type, id) {
    const e = type === 'topic' ? TOPICS.find(t => t.id === id) : PEOPLE.find(p => p.id === id && p.type === type);
    if (!e) return null;
    let idx;
    try { idx = await loadWords(); } catch { return null; }
    const set = new Set();
    const keys = type === 'topic' ? Object.keys(idx) : null;
    // a topic can skip word forms that mean something else (kinds, restore) and leave out verses that use the word in another sense
    const skip = new Set(e.skip || []), drop = new Set((e.exclude || []).map(osisToIndex));
    for (const w of e.words) {
      const matches = type === 'topic' ? keys.filter(k => !skip.has(k) && (k === w || (k.startsWith(w) && k.length - w.length <= 3))) : (idx[w] ? [w] : []);
      for (const k of matches) for (const v of decodePostings(idx[k])) if (!drop.has(v)) set.add(v);
    }
    if (!set.size) return null;
    const verses = Int32Array.from(set).sort();
    const mask = new Uint8Array(TOTAL);
    for (const v of verses) mask[v] = 1;
    return { kind: 'words', query: nameOf(e), entity: { type, id, name: nameOf(e), description: type === 'topic' ? '' : descOf(e) }, verses, mask, start: verses[0], end: verses[verses.length - 1] + 1 };
  }
  async function openEntity(type, id, opts = {}) {
    const f = await entitySearch(type, id);
    if (!f) return;
    track(`${type}/${id}`, f.entity.name);
    setFocus(f, { zoom: true, ...opts });
  }

  // ---------- Guess the connection ----------
  // one question about connection i: which passage links to one side, with two wrong choices from other books.
  // rnd is Math.random for the game, or a seeded generator so the daily challenge is the same for everyone.
  function buildQuestion(i, rnd = Math.random) {
    if (!notedList) connectionOfTheDay();
    const pick = () => notedList[Math.floor(rnd() * notedList.length)];
    const flip = rnd() < 0.5;
    const a = flip ? T[i] : F[i], correct = flip ? F[i] : T[i];
    const options = [correct], books = new Set([verseBook[correct], verseBook[a]]);
    let guard = 0;
    while (options.length < 3 && guard++ < 200) {
      const j = pick(), v = rnd() < 0.5 ? F[j] : T[j];
      if (books.has(verseBook[v]) || options.includes(v)) continue;
      books.add(verseBook[v]); options.push(v);
    }
    for (let k = options.length - 1; k > 0; k--) { const m = Math.floor(rnd() * (k + 1)); [options[k], options[m]] = [options[m], options[k]]; }
    return { i, a, correct, options };
  }
  function newQuestion() {
    if (!notedList) connectionOfTheDay();
    state.game = { ...buildQuestion(notedList[Math.floor(Math.random() * notedList.length)]), answered: null };
  }
  function gameHTML() {
    if (!state.game) newQuestion();
    const g = state.game, sc = store.get('game', { right: 0, total: 0, streak: 0, best: 0 });
    let html = `<p>Which passage is linked to <strong>${esc(refLabel(g.a))}</strong>? Read it first if you like.</p>
      <div class="actions tight">${readBoth(g.a, `Read ${esc(refLabel(g.a))}`)}</div>
      <ul class="answer-list" aria-label="Answers">`;
    for (const v of g.options) {
      const state2 = g.answered === null ? '' : v === g.correct ? ' correct' : v === g.answered ? ' wrong' : '';
      html += `<li><button type="button" class="answer${state2}" data-action="answer" data-v="${v}" ${g.answered !== null ? 'disabled' : ''}>${esc(refLabel(v))}${state2 === ' correct' ? '<span class="sr-only"> (correct answer)</span>' : state2 === ' wrong' ? '<span class="sr-only"> (your answer)</span>' : ''}</button></li>`;
    }
    html += '</ul>';
    if (g.answered !== null) {
      const ok = g.answered === g.correct, n = noteMap.get(g.i);
      html += `<p class="result ${ok ? 'ok' : 'no'}" role="status">${ok ? 'Correct.' : `Not quite. The answer is ${esc(refLabel(g.correct))}.`}</p>
        ${n ? `<div class="note"><p class="note-head"><span class="tag">${esc(n.type)}</span> Why it connects</p><p${LANG !== 'en' ? ' lang="en"' : ''}>${esc(n.text)}</p></div>` : ''}
        <div class="actions"><button type="button" class="btn" data-action="nextQuestion">Next question</button>${readBoth(g.correct, `Read ${esc(refLabel(g.correct))}`)}</div>`;
    }
    html += `<p class="step-count">Score: ${sc.right} of ${sc.total} · Streak: ${sc.streak} · Best streak: ${sc.best}</p>
      <div class="actions"><button type="button" class="btn ghost small" data-action="resetGame">Reset score</button><button type="button" class="btn ghost small" data-action="mode" data-mode="study">Back to study</button></div>`;
    return ['Guess the connection', html];
  }
  function answerQuestion(v) {
    const g = state.game;
    if (!g || g.answered !== null) return;
    g.answered = v;
    const ok = v === g.correct, sc = store.get('game', { right: 0, total: 0, streak: 0, best: 0 });
    sc.total++; if (ok) { sc.right++; sc.streak++; sc.best = Math.max(sc.best, sc.streak); } else sc.streak = 0;
    store.set('game', sc);
    track('game/answer', ok ? 'correct' : 'wrong');
    drawBase(); renderPanel();
    zoomToPair(F[g.i], T[g.i]);
    el.panelBody.querySelector('.result')?.focus?.();
  }


  // ---------- Daily challenge: one Guess the connection question a day, the same for everyone ----------
  const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const keyDate = (k) => new Date(k + 'T12:00:00');
  const validKey = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !isNaN(keyDate(k)) && dateKey(keyDate(k)) === k;
  // the day number from the date alone (not the time zone), so everyone on that date gets the same question
  const utcDay = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
  function seeded(a) {
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function dailyIndex(key) {
    if (!notedList) connectionOfTheDay();
    const L = notedList.length;
    if (!L) return -1;
    const day = utcDay(key);
    // never the connection of the day
    const avoid = new Set([notedList[(Math.imul(day, 2654435761) >>> 0) % L]]);
    if (key === dateKey(today())) avoid.add(connectionOfTheDay());
    let h = Math.imul(day ^ 0x3c6ef372, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    let k = (h >>> 0) % L;
    while (avoid.has(notedList[k]) && L > avoid.size) k = (k + 1) % L;
    return notedList[k];
  }
  function makeDaily(key) {
    const tk = dateKey(today());
    if (!validKey(key)) key = tk;
    if (key > tk) return { key, future: true, q: null, result: null };   // a day that has not come yet cannot be answered
    const i = dailyIndex(key);
    return { key, future: false, q: i < 0 ? null : buildQuestion(i, seeded(utcDay(key) * 31 + 7)), result: store.get('daily', {})[key] || null };
  }
  function dailyStreak() {
    const res = store.get('daily', {}), d = today();
    if (!res[dateKey(d)]) d.setDate(d.getDate() - 1);
    let n = 0;
    while (res[dateKey(d)] && res[dateKey(d)].correct) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const dailyWhen = (k, long = true) => keyDate(k).toLocaleDateString(LANGS[LANG].locale, long ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' });
  function openDaily(key, { push = true } = {}) {
    state.daily = makeDaily(key);
    track('daily');
    if (push) setMode('daily');
    else { state.mode = 'daily'; state.selected = -1; updateNav(); drawBase(); renderPanel(); }
    const d = state.daily;
    if (d.result && d.q) zoomToPair(F[d.q.i], T[d.q.i]);
  }
  function dailyHTML() {
    if (!state.daily) state.daily = makeDaily();
    const d = state.daily, isToday = d.key === dateKey(today());
    let html = `<p class="step-count">${esc(dailyWhen(d.key))}</p>`;
    const todayBtn = isToday ? '' : '<button type="button" class="btn" data-action="dailyToday">Today\'s challenge</button>';
    if (d.future || !d.q) {
      html += `<p class="result">${esc(tr('This challenge is not open yet. Each question opens on its own day.'))}</p><div class="actions">${todayBtn}</div>`;
      return ['Daily challenge', html];
    }
    const g = d.q, r = d.result;
    if (!r) html += `<p class="muted">${esc(tr('One question a day, the same for everyone. You have one try.'))}</p>`;
    html += `<p>Which passage is linked to <strong>${esc(refLabel(g.a))}</strong>? Read it first if you like.</p>
      <div class="actions tight">${readBoth(g.a, `Read ${esc(refLabel(g.a))}`)}</div>
      <ul class="answer-list" aria-label="Answers">`;
    for (const v of g.options) {
      const st = !r ? '' : v === g.correct ? ' correct' : v === r.v ? ' wrong' : '';
      html += `<li><button type="button" class="answer${st}" data-action="dailyAnswer" data-v="${v}" ${r ? 'disabled' : ''}>${esc(refLabel(v))}${st === ' correct' ? '<span class="sr-only"> (correct answer)</span>' : st === ' wrong' ? '<span class="sr-only"> (your answer)</span>' : ''}</button></li>`;
    }
    html += '</ul>';
    if (r) {
      const i = g.i, n = noteMap.get(i), streak = dailyStreak();
      html += `<p class="result ${r.correct ? 'ok' : 'no'}">${r.correct ? 'Correct.' : `Not quite. The answer is ${esc(refLabel(g.correct))}.`}</p>
        <p class="cotd-refs">${esc(refLabel(F[i]))} <span aria-hidden="true">↔</span><span class="sr-only"> and </span> ${esc(refLabel(T[i], E[i]))}</p>
        ${n ? `<div class="note"><p class="note-head"><span class="tag">${esc(n.type)}</span> Why it connects</p><p${LANG !== 'en' ? ' lang="en"' : ''}>${esc(n.text)}</p>${LANG !== 'en' ? '<p class="hint">Note available in English only.</p>' : ''}</div>` : ''}
        <div class="actions tight">${ext(bibleUrl(F[i]), `Read ${esc(refLabel(F[i]))}`)}${ext(bibleUrl(T[i], E[i]), `Read ${esc(refLabel(T[i], E[i]))}`)}</div>
        <div class="actions"><button type="button" class="btn" data-action="dailyShare">Share your result</button><button type="button" class="btn ghost" data-action="gotoRef" data-ref="${i}">See it on the map</button></div>
        ${streak >= 2 ? `<p class="daily-streak">${esc(tr(`${streak.toLocaleString(LANGS[LANG].locale)} days in a row`))}</p>` : ''}
        ${isToday ? `<p class="muted">${esc(tr('Come back tomorrow for a new question.'))}</p>` : `<div class="actions">${todayBtn}</div>`}`;
    }
    html += `<div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="game">Guess the connection</button></div>`;
    return ['Daily challenge', html];
  }
  function answerDaily(v) {
    const d = state.daily;
    if (!d || !d.q || d.future || d.result) return;
    const all = store.get('daily', {});
    if (!all[d.key]) {
      all[d.key] = { correct: v === d.q.correct, tries: 1, v };
      store.set('daily', all);
      track('daily/answer', all[d.key].correct ? 'correct' : 'wrong');
    }
    d.result = all[d.key];
    drawBase(); renderPanel();
    zoomToPair(F[d.q.i], T[d.q.i]);
    announce(d.result.correct ? 'Correct.' : `Not quite. The answer is ${refLabel(d.q.correct)}.`);
    el.panelBody.querySelector('[data-action=dailyShare]')?.focus();
  }
  // a short result with no answer in it, so friends can still try
  function dailyShareText() {
    const d = state.daily, when = dailyWhen(d.key, false);
    const line = tr(d.result && d.result.correct ? `Bible Connections daily challenge, ${when}: got it first time.` : `Bible Connections daily challenge, ${when}: not this time, but I learned a new connection.`);
    const url = `bibleconnections.app/?daily=${d.key}${LANG !== 'en' ? '&lang=' + LANG : ''}`;
    return { line, url, text: `${line} ${url}` };
  }
  async function shareDaily(btn) {
    if (!state.daily || !state.daily.result) return;
    const s = dailyShareText();
    track('daily/share');
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: 'Bible Connections', text: s.line, url: 'https://' + s.url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    await copyText(s.text);
    confirmBtn(btn, tr('Copied'));
  }
  function landingDailyHTML() {
    const k = dateKey(today()), r = store.get('daily', {})[k], streak = dailyStreak();
    return `<div class="cotd"><p class="eyebrow" id="dailyTitle">${esc(tr('Today\'s challenge'))}</p>
      <p class="cotd-refs">${esc(tr('Guess the connection'))}</p>
      <p>${esc(tr(r ? 'Done for today. Come back tomorrow for a new question.' : 'One question a day, the same for everyone. Try it alone or share it with your group.'))}</p>
      ${streak >= 2 ? `<p class="daily-streak">${esc(tr(`${streak.toLocaleString(LANGS[LANG].locale)} days in a row`))}</p>` : ''}
      <div class="actions tight"><button type="button" class="btn small" data-start="daily">${esc(tr(r ? 'See the answer' : 'Start the challenge'))}</button></div></div>`;
  }

  // ---------- QR code ----------
  function cleanUrl() { const u = new URL(location.href); u.searchParams.delete('embed'); return u.toString(); }
  let qrLib = null;
  const loadQR = () => (qrLib ||= new Promise((res, rej) => {
    if (typeof qrcode === 'function') { res(); return; }
    const sc = document.createElement('script'); sc.src = 'vendor/qrcode.js'; sc.onload = res; sc.onerror = () => { qrLib = null; rej(new Error('qr')); };
    document.head.append(sc);
  }));
  async function openQR() {
    try { await loadQR(); } catch { announce('The QR code could not load. Check your connection.'); return; }
    const url = cleanUrl(), qr = qrcode(0, 'M');
    qr.addData(url); qr.make();
    $('qrImage').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 4, scalable: true, alt: `QR code for ${url}` });
    $('qrLabel').textContent = contextItems().map(x => tr(x[1])).join(' · ') || tr('The whole Bible');
    $('qrUrl').textContent = url;
    $('qrDialog').showModal();
    $('qrDialog').dataset.url = url;
    track('share/qr');
  }
  $('qrDownload').addEventListener('click', () => {
    const qr = qrcode(0, 'M'); qr.addData($('qrDialog').dataset.url); qr.make();
    const n = qr.getModuleCount(), cell = 16, pad = 4 * cell, size = n * cell + pad * 2;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size); ctx.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.isDark(r, col)) ctx.fillRect(pad + col * cell, pad + r * cell, cell, cell);
    c.toBlob(b => downloadBlob(b, 'bible-connections-qr.png'), 'image/png');
  });
  function downloadBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }

  // ---------- Embed ----------
  // the small card needs one verse, connection, journey step or prophecy
  function cardParams() {
    const q = new URLSearchParams();
    if (state.mode === 'journey' && state.journey) { q.set('journey', JOURNEYS[state.journey.j].id); q.set('step', state.journey.step + 1); }
    else if (state.mode === 'chain' && state.chain) q.set('prophecy', state.chain.id);
    else if (state.mode === 'explore' && state.selected >= 0) q.set('c', `${toOsis(F[state.selected])}_${toOsis(T[state.selected])}`);
    else if (state.mode === 'explore' && state.focus && state.focus.kind === 'verse' && !state.focus.entity) q.set('verse', toOsis(state.focus.start));
    else return null;
    return q;
  }
  function openEmbed() {
    const label = contextItems().map(x => x[1]).join(', ') || 'The whole Bible';
    const cq = cardParams(), theme = $('embedTheme').value;
    $('embedKindCard').disabled = !cq; $('embedCardHint').hidden = !!cq;
    if (!cq) document.querySelector('[name=embedKind][value=map]').checked = true;
    const card = document.querySelector('[name=embedKind]:checked').value === 'card';
    $('embedHeightField').hidden = card;
    let code;
    if (card) {
      if (LANG !== 'en') cq.set('lang', LANG);
      if (theme) cq.set('theme', theme);
      if (settings.version !== LANGS[LANG].bible) cq.set('version', settings.version);
      const u = new URL('card.html?' + cq, location.href);
      const h = cq.get('prophecy') ? 140 + 26 * chainStages(findChain(state.chain.id)).length : cq.get('journey') ? 240 : 190;
      code = `<iframe src="${u}" title="Bible Connections: ${label.replace(/"/g, '&quot;')}" width="100%" height="${h}" style="border:0;border-radius:12px;max-width:560px" loading="lazy"></iframe>`;
    } else {
      const u = new URL(cleanUrl()); u.searchParams.set('embed', '1');
      if (theme) u.searchParams.set('colors', theme); else u.searchParams.delete('colors');
      code = `<iframe src="${u}" title="Bible Connections: ${label.replace(/"/g, '&quot;')}" width="100%" height="${$('embedHeight').value}" style="border:0;border-radius:12px" loading="lazy" allow="fullscreen"></iframe>`;
    }
    $('embedCode').value = code;
    if (!$('embedDialog').open) { $('embedDialog').showModal(); track('share/embed'); }
  }
  $('embedHeight').addEventListener('change', openEmbed);
  $('embedTheme').addEventListener('change', openEmbed);
  document.querySelectorAll('[name=embedKind]').forEach(r => r.addEventListener('change', openEmbed));
  $('embedCopy').addEventListener('click', () => copyText($('embedCode').value));

  // ---------- Poster ----------
  function posterSVG({ dark, category }) {
    const W = 4800, M = 160, inner = W - 2 * M, k = inner / TOTAL, R = (TOTAL * k) / 2;
    const by = M + R + 40, H = by + 520;
    const bg = dark ? '#000000' : '#ffffff', fg = dark ? '#ffffff' : '#000000', sub = dark ? '#a1a1aa' : '#52525b';
    const isL = !dark, cols = category ? catKeys.map(c => CATEGORIES[c][isL ? 'light' : 'dark'])
      : Array.from({ length: BUCKETS }, (_, b) => { const t = b / (BUCKETS - 1); return `hsl(${(285 + t * 195) % 360}, ${isL ? 85 : 95}%, ${isL ? 42 - t * 4 : 60 - t * 6}%)`; });
    const nb = cols.length, paths = Array.from({ length: nb }, () => []);
    for (const i of filtered) {
      const a = M + (Math.min(POS[F[i]], POS[T[i]]) + 0.5) * k, b = M + (Math.max(POS[F[i]], POS[T[i]]) + 0.5) * k, r = (b - a) / 2;
      if (r < 0.2) continue;
      const bucket = category ? catKeys.indexOf(BOOKS[verseBook[F[i]]].cat) : Math.min(BUCKETS - 1, Math.floor(Math.sqrt(Math.abs(POS[T[i]] - POS[F[i]]) / TOTAL) * BUCKETS));
      paths[bucket].push(`M${a.toFixed(1)} ${by}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${b.toFixed(1)} ${by}`);
    }
    const alpha = Math.min(0.9, Math.max(0.06, 30 / Math.sqrt(Math.max(1, filtered.length))));
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="-apple-system, 'SF Pro Display', 'Segoe UI', Roboto, Arial, sans-serif">
<rect width="100%" height="100%" fill="${bg}"/><g fill="none" stroke-width="1.6" stroke-opacity="${alpha.toFixed(3)}">`;
    for (let b = nb - 1; b >= 0; b--) if (paths[b].length) s += `<path stroke="${cols[b]}" d="${paths[b].join('')}"/>`;
    s += `</g><g>`;
    let lastRight = [-1e9, -1e9];
    BOOKS_BY_POS.forEach(bk => {
      const x0 = M + bk.pos * k, x1 = M + (bk.pos + bk.end - bk.start) * k, col = CATEGORIES[bk.cat][isL ? 'light' : 'dark'];
      s += `<rect x="${x0.toFixed(1)}" y="${by + 6}" width="${Math.max(1, x1 - x0 - 2).toFixed(1)}" height="14" fill="${col}"/>`;
      const label = (x1 - x0) > bk.name.length * 15 ? bk.name : bk.abbr, cx = (x0 + x1) / 2, w = label.length * 15;
      for (let row = 0; row < 2; row++) if (cx - w / 2 > lastRight[row] + 8) {
        s += `<text x="${cx.toFixed(1)}" y="${by + 60 + row * 36}" font-size="26" fill="${sub}" text-anchor="middle">${esc(label)}</text>`;
        lastRight[row] = cx + w / 2; break;
      }
    });
    const ntx = M + NT_POS * k;
    s += `<rect x="${ntx - 1.5}" y="${by}" width="3" height="120" fill="${fg}"/>
<text x="${ntx - 16}" y="${by + 150}" font-size="28" fill="${sub}" text-anchor="end">${esc(tr('Old Testament'))}</text>
<text x="${ntx + 16}" y="${by + 150}" font-size="28" fill="${sub}">${esc(tr('New Testament'))}</text>
<text x="${W / 2}" y="${by + 300}" font-size="110" font-weight="700" fill="${fg}" text-anchor="middle">Bible Connections</text>
<text x="${W / 2}" y="${by + 380}" font-size="40" fill="${sub}" text-anchor="middle">${esc(`${filtered.length.toLocaleString(LANGS[LANG].locale)} ${tr('cross references')}`)} · ${esc(tr('Cross references: OpenBible.info (CC BY 4.0)'))} · bibleconnections.app</text>
</g></svg>`;
    return { svg: s, W, H };
  }
  async function makePoster(format) {
    const dark = $('posterDark').checked, category = $('posterCategory').checked;
    const { svg, W, H } = posterSVG({ dark, category });
    track('poster/' + format);
    if (format === 'svg') { downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), 'bible-connections-poster.svg'); return; }
    const img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.src = url;
    try { await img.decode(); } catch { announce('Sorry, the poster image could not be created. Try the SVG version.'); return; }
    const scale = 3840 / W, c = document.createElement('canvas');
    c.width = 3840; c.height = Math.round(H * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    c.toBlob(b => downloadBlob(b, 'bible-connections-poster.png'), 'image/png');
  }
  $('posterSvg').addEventListener('click', () => makePoster('svg'));
  $('posterPng').addEventListener('click', () => makePoster('png'));

  // ---------- Suggest a note ----------
  function suggestUrl(i) {
    const label = `${refLabel(F[i])} and ${refLabel(T[i], E[i])}`;
    const q = new URLSearchParams({
      template: 'content_suggestion.yml', labels: 'content', title: `Note: ${label}`, kind: 'A new or better note',
      from: toOsis(F[i]), to: toOsis(T[i]),
      details: `Link: ${cleanUrl()}`,
    });
    return `https://github.com/JoeMighty/BibleConnections/issues/new?${q}`;
  }

  // ---------- Word study: original Hebrew and Greek words (STEP Bible data, CC BY 4.0) ----------
  // The slim dictionary (lemma, transliteration, gloss, count) serves glosses, chips and search.
  // The full file, with every word's verse list, loads only when a word study needs those verses.
  let strongsPromise = null, STRONGS = null, fullPromise = null;
  function loadStrongs() {
    if (!strongsPromise) strongsPromise = fetch('data/strongs-lite.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(d => { const o = {}; for (const c in d) { const [l, t, g, n] = d[c]; o[c] = { l, t, g, n }; } return o; });
    strongsPromise.then(d => { STRONGS = STRONGS || d; }, () => { strongsPromise = null; });
    return strongsPromise;
  }
  function loadStrongsFull() {
    if (!fullPromise) fullPromise = fetch('data/strongs.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    fullPromise.then(d => { STRONGS = d; }, () => { fullPromise = null; });
    return fullPromise;
  }
  const plain = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.'’ʼ]/g, '').toLowerCase();
  const wordLabel = (code, w) => `${w.t} (${w.g})`;
  function wordChip(code) {
    const w = STRONGS[code];
    return `<li><button type="button" class="chip" data-action="openWord" data-code="${code}">${esc(w.t)} <span class="muted">${esc(w.g)}</span></button></li>`;
  }
  function wordStudyHTML() {
    if (!STRONGS) {
      loadStrongs().then(() => { if (state.mode === 'wordstudy') renderPanel(); }, () => {});
      return ['Word study', '<p class="muted">Loading Hebrew and Greek words…</p>'];
    }
    const heb = FEATURED_WORDS.filter(c => c.startsWith('H') && STRONGS[c]), grk = FEATURED_WORDS.filter(c => c.startsWith('G') && STRONGS[c]);
    const html = `<p>Explore a word from the original Hebrew or Greek and see every verse where it is used.</p>
      <div class="field"><label for="wordQ">Search by English meaning, Hebrew or Greek word, or Strong’s number</label>
      <input id="wordQ" type="search" placeholder="e.g. love, shalom or G26" autocomplete="off" spellcheck="false"></div>
      <div id="wordResults" aria-live="polite"></div>
      <h3>Hebrew (Old Testament)</h3><ul class="chip-list">${heb.map(wordChip).join('')}</ul>
      <h3>Greek (New Testament)</h3><ul class="chip-list">${grk.map(wordChip).join('')}</ul>
      <p class="hint">Hebrew and Greek data from <a href="https://www.stepbible.org" rel="noopener">STEP Bible</a>, licensed CC BY 4.0.</p>
      <div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="study">Back to study</button></div>`;
    return ['Word study', html];
  }
  let wordT = 0;
  el.panelBody.addEventListener('input', (e) => {
    if (e.target.id !== 'wordQ') return;
    clearTimeout(wordT);
    wordT = setTimeout(() => {
      const q = plain(e.target.value.trim()), box = $('wordResults');
      if (!box) return;
      if (q.length < 2) { box.innerHTML = ''; return; }
      const code = q.toUpperCase().match(/^([GH])0*(\d{1,4})$/);
      const hits = [];
      for (const [c, w] of Object.entries(STRONGS)) {
        let score = 0;
        if (code && c === code[1] + code[2].padStart(4, '0')) score = 1e9;
        else if (plain(w.t) === q || plain(w.g) === q) score = 1e6 + w.n;
        else if (plain(w.t).startsWith(q)) score = 5e5 + w.n;
        else if (plain(w.g).split(/[^a-z]+/).includes(q)) score = 1e5 + w.n;
        if (score) hits.push([score, c]);
      }
      hits.sort((a, b) => b[0] - a[0]);
      box.innerHTML = hits.length
        ? `<p class="muted">${hits.length.toLocaleString(LANGS[LANG].locale)} matching word${hits.length === 1 ? '' : 's'}</p><ul class="conn-list">${hits.slice(0, 25).map(([, c]) => {
          const w = STRONGS[c];
          return `<li><button type="button" class="conn-item" data-action="openWord" data-code="${c}"><span class="label"><span lang="${c[0] === 'H' ? 'he' : 'el'}">${esc(w.l)}</span> · ${esc(w.t)} · ${esc(w.g)}</span><span class="votes">${w.n.toLocaleString(LANGS[LANG].locale)} verses</span></button></li>`;
        }).join('')}</ul>`
        : '<p class="muted">No words found. Try another English word.</p>';
    }, 150);
  });
  async function openWord(code, opts = {}) {
    let d;
    try { d = await loadStrongsFull(); } catch { announce('Word study could not load. Check your connection.'); return; }
    const w = d[code];
    if (!w) return;
    const verses = w.v ? Int32Array.from(decodePostings(w.v)) : new Int32Array(0);
    const mask = new Uint8Array(TOTAL);
    for (const v of verses) mask[v] = 1;
    track('word/' + code, w.t);
    setFocus({ kind: 'words', query: wordLabel(code, w), verses, mask, start: verses[0] || 0, end: (verses[verses.length - 1] || 0) + 1,
      entity: { type: 'word', id: code, name: wordLabel(code, w), word: w } }, { zoom: true, ...opts });
  }


  // ---------- Passage explorer and full word study ----------
  // Original language text and lexicon from STEP Bible (CC BY 4.0). No English Bible text is shown.
  const textCache = new Map(), lexCache = new Map();
  const fetchJSON = (u) => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  function loadBookText(bi) {
    if (!textCache.has(bi)) textCache.set(bi, fetchJSON(`data/text/${bi}.json`).catch(e => { textCache.delete(bi); throw e; }));
    return textCache.get(bi);
  }
  function loadLex(code) {
    const shard = code.slice(0, 3);
    if (!lexCache.has(shard)) lexCache.set(shard, fetchJSON(`data/lex/${shard}.json`).catch(e => { lexCache.delete(shard); throw e; }));
    return lexCache.get(shard).then(d => d[code]);
  }
  const LANG_NAME = { H: 'Hebrew', A: 'Aramaic', G: 'Greek' };
  const langAttr = (l) => (l === 'G' ? 'el' : l === 'A' ? 'arc' : 'he');

  // readable descriptions of grammar codes (Robinson codes for Greek, OSHB codes for Hebrew and Aramaic)
  const G_CASE = { N: 'nominative', G: 'genitive', D: 'dative', A: 'accusative', V: 'vocative' };
  const NUM = { S: 'singular', P: 'plural', s: 'singular', p: 'plural', d: 'dual' };
  const G_GEN = { M: 'masculine', F: 'feminine', N: 'neuter' };
  const G_TENSE = { P: 'present', I: 'imperfect', F: 'future', A: 'aorist', R: 'perfect', L: 'pluperfect', X: 'no tense' };
  const G_VOICE = { A: 'active', M: 'middle', P: 'passive', E: 'middle or passive', D: 'middle', O: 'passive', N: 'middle or passive' };
  const G_MOOD = { I: 'indicative', S: 'subjunctive', O: 'optative', M: 'imperative', N: 'infinitive', P: 'participle' };
  const G_POS = { N: 'noun', A: 'adjective', T: 'article', V: 'verb', P: 'personal pronoun', R: 'relative pronoun', D: 'demonstrative pronoun',
    C: 'reciprocal pronoun', F: 'reflexive pronoun', I: 'interrogative pronoun', K: 'correlative pronoun', Q: 'correlative pronoun', S: 'possessive pronoun', X: 'indefinite pronoun',
    ADV: 'adverb', CONJ: 'conjunction', PREP: 'preposition', PRT: 'particle', INJ: 'interjection', COND: 'conditional', HEB: 'Hebrew word', ARAM: 'Aramaic word' };
  function cng(x) {
    const m = x.match(/^([123])?([NGDAV])?([SP])?([MFN])?/);
    if (!m) return [];
    return [m[1] && `${m[1]}${m[1] === '1' ? 'st' : m[1] === '2' ? 'nd' : 'rd'} person`, G_CASE[m[2]], NUM[m[3]], G_GEN[m[4]]].filter(Boolean);
  }
  function greekGrammar(code) {
    const [pos, a = '', b = ''] = code.split('-');
    if (pos === 'V') {
      const m = a.match(/^(2)?([PIFARLX])([AMPEDON])([ISOMNP])$/);
      if (!m) return 'verb';
      const parts = ['verb', (m[1] ? 'second ' : '') + G_TENSE[m[2]], G_VOICE[m[3]], G_MOOD[m[4]]];
      if (b) parts.push(...(m[4] === 'P' ? cng(b) : cng(b.replace(/^([123])([SP])$/, '$1$2'))));
      return parts.join(', ');
    }
    return [G_POS[pos] || pos.toLowerCase(), ...cng(a)].join(', ');
  }
  const H_POS = { A: 'adjective', C: 'conjunction', D: 'adverb', N: 'noun', P: 'pronoun', R: 'preposition', S: 'suffix', T: 'particle', V: 'verb' };
  const H_STEM = { q: 'qal', N: 'niphal', p: 'piel', P: 'pual', h: 'hiphil', H: 'hophal', t: 'hithpael', o: 'polel', O: 'polal', r: 'hithpolel',
    m: 'poel', M: 'poal', k: 'palel', K: 'pulal', Q: 'qal passive', l: 'pilpel', L: 'polpal', f: 'hithpalpel', D: 'nithpael', j: 'pealal',
    i: 'pilel', u: 'hothpaal', c: 'tiphil', v: 'hishtaphel', w: 'nithpalel', y: 'nithpoel', z: 'hithpoel' };
  const A_STEM = { q: 'peal', Q: 'peil', u: 'hithpeel', p: 'pael', P: 'ithpaal', M: 'hithpaal', a: 'aphel', h: 'haphel', s: 'saphel', e: 'shaphel',
    H: 'hophal', i: 'ithpeel', t: 'hishtaphel', v: 'ishtaphel', w: 'hithaphel', o: 'polel', z: 'ithpoel', r: 'hithpolel', f: 'hithpalpel',
    b: 'hephal', c: 'tiphel', m: 'poel', l: 'palpel', L: 'ithpalpel', O: 'ithpolel', G: 'ittaphal' };
  const H_VTYPE = { p: 'perfect', q: 'sequential perfect', i: 'imperfect', w: 'sequential imperfect', h: 'cohortative', j: 'jussive',
    v: 'imperative', r: 'active participle', s: 'passive participle', a: 'infinitive absolute', c: 'infinitive construct' };
  const H_GEN = { m: 'masculine', f: 'feminine', b: 'both genders', c: 'common' };
  const H_STATE = { a: 'absolute', c: 'construct', d: 'determined' };
  function hebrewGrammar(lang, code) {
    const pos = code[0], rest = code.slice(1);
    const pgn = (x) => { const m = x.match(/^([123])?([mfbc])?([spd])?([acd])?/) || []; return [m[1] && `${m[1]}${m[1] === '1' ? 'st' : m[1] === '2' ? 'nd' : 'rd'} person`, H_GEN[m[2]], NUM[m[3]], H_STATE[m[4]]].filter(Boolean); };
    if (pos === 'V') {
      const stem = (lang === 'A' ? A_STEM : H_STEM)[rest[0]], type = H_VTYPE[rest[1]];
      return ['verb', stem, type, ...pgn(rest.slice(2))].filter(Boolean).join(', ');
    }
    if (pos === 'N') return [rest[0] === 'p' ? 'proper noun' : rest[0] === 'g' ? 'gentilic noun' : 'noun', ...pgn(rest.slice(1))].join(', ');
    if (pos === 'A') return [{ a: 'adjective', c: 'number', g: 'gentilic adjective', o: 'ordinal number' }[rest[0]] || 'adjective', ...pgn(rest.slice(1))].join(', ');
    if (pos === 'P') return [{ d: 'demonstrative pronoun', f: 'indefinite pronoun', i: 'interrogative pronoun', p: 'personal pronoun', r: 'relative pronoun' }[rest[0]] || 'pronoun', ...pgn(rest.slice(1))].join(', ');
    if (pos === 'T') return { a: 'particle of affirmation', d: 'definite article', e: 'particle of exhortation', i: 'interrogative particle', j: 'interjection', m: 'demonstrative particle', n: 'negative particle', o: 'object marker', r: 'relative particle' }[rest[0]] || 'particle';
    return H_POS[pos] || code;
  }
  function grammarText(g) {
    const [lang, code = ''] = g.split(':');
    if (!code) return '';
    return (lang === 'G' ? greekGrammar(code) : hebrewGrammar(lang, code)).split(', ').map(tr).join(', ');
  }

  // approximate English sounding pronunciation with the stressed syllable in capitals
  function pronounce(code, lemma, translit) {
    if (!translit) return '';
    let sylls;
    if (code[0] === 'H') {
      sylls = translit.toLowerCase().replace(/['ʼ’]/g, '').split(/[.\-\s]+/).filter(Boolean);
      const stress = /֫/.test(lemma) && sylls.length > 1 ? sylls.length - 2 : sylls.length - 1;
      const sound = (x) => x.replace(/ch|kh/g, 'kh').replace(/a/g, 'ah').replace(/e/g, 'eh').replace(/i/g, 'ee').replace(/o/g, 'oh').replace(/u/g, 'oo').replace(/hh/g, 'h');
      return sylls.map((x, n) => (n === stress ? sound(x).toUpperCase() : sound(x))).join('-');
    }
    // Greek: split into syllables around vowel groups, stress from the accent in the Greek lemma
    const t = translit.toLowerCase();
    const parts = t.match(/[^aeiouyēō]*(?:ai|ei|oi|ui|au|eu|ēu|ou|[aeiouyēō])(?:[^aeiouyēō]*$)?/g) || [t];
    sylls = [];
    for (const p of parts) {
      const m = p.match(/^([^aeiouyēō]*)(.*)$/);
      if (sylls.length && m[1].length > 1) { sylls[sylls.length - 1] += m[1][0]; sylls.push(m[1].slice(1) + m[2]); } else sylls.push(p);
    }
    const nf = lemma.normalize('NFD');
    const vowelGroups = nf.match(/(?:[αεηιουω][̀-ͯ]*(?:[ιυ](?![̈])[̀-ͯ]*)?)/gi) || [];
    let fromEnd = vowelGroups.length - 1 - vowelGroups.findIndex(g => /[̀́͂]/.test(g));
    if (fromEnd >= vowelGroups.length || fromEnd < 0) fromEnd = 0;
    const stress = Math.max(0, sylls.length - 1 - fromEnd);
    const sound = (x) => x.replace(/ou/g, 'oo').replace(/ai/g, 'eye').replace(/ei/g, 'ay').replace(/oi/g, 'oy').replace(/au/g, 'ow').replace(/eu/g, 'yoo')
      .replace(/ē/g, 'ay').replace(/ō/g, 'oh').replace(/ch/g, 'kh').replace(/ph/g, 'f').replace(/a(?![hy])/g, 'ah').replace(/(?<![ay])e(?!y)/g, 'eh').replace(/i(?!e)/g, 'ee').replace(/y/g, 'ee');
    return sylls.map((x, n) => (n === stress ? sound(x).toUpperCase() : sound(x))).join('-');
  }

  // light markup from the lexicon: **bold**, _italic_, [[Ref.1.2|label]]
  function lexMarkup(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])_([^_]+)_/g, '$1<em>$2</em>')
      .replace(/\[\[([^|\]]+)\|([^\]]*)\]\]/g, (m, r, l) => {
        const v = osisToIndex(r.replace(/^Jude\.(\d+)$/, 'Jude.1.$1'));
        return v >= 0 ? `<button type="button" class="link-btn" data-action="focusVerse" data-v="${v}">${l || esc(refLabel(v))}</button>` : l;
      }).replace(/\n/g, '<br>');
  }

  function versesByBook(verses) {
    const counts = new Map();
    for (const v of verses) counts.set(verseBook[v], (counts.get(verseBook[v]) || 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  }
  async function wordDetailHTML(code) {
    const [d, w] = await Promise.all([loadLex(code), loadStrongsFull().then(x => x[code])]);
    if (!d || !w) return '<p class="muted">No further details for this word.</p>';
    const verses = w.v ? decodePostings(w.v) : [];
    const lang = d.lang;
    let html = `<dl class="word-facts">
      <div><dt>Language</dt><dd>${LANG_NAME[lang]}</dd></div>
      <div><dt>Strong’s number</dt><dd>${esc(code.replace(/^([GH])0+/, '$1'))} <span class="muted">(${esc(code)})</span></dd></div>
      <div><dt>Say it</dt><dd>${esc(pronounce(code, w.l, w.t))} <span class="muted">(approximate)</span></dd></div>
      ${d.pos ? `<div><dt>Part of speech</dt><dd>${esc(greekOrHebPos(d.pos))}</dd></div>` : ''}
    </dl>`;
    if (d.senses) {
      html += `<h3>Meanings in context</h3><p class="hint">The same word can carry different shades of meaning. Choose one to see only those verses.</p><ul class="sense-list">`;
      for (const [x, gloss, n, vs] of d.senses) html += `<li><button type="button" class="conn-item" ${vs ? `data-action="openSense" data-code="${esc(code)}" data-sense="${esc(x)}"` : 'disabled'}><span class="label">${esc(gloss)} <span class="muted">${esc(x)}</span></span><span class="votes">${n.toLocaleString(LANGS[LANG].locale)} verse${n === 1 ? '' : 's'}</span></button></li>`;
      html += '</ul>';
    }
    if (verses.length) {
      const ot = verses.filter(v => verseBook[v] < 39).length;
      const books = versesByBook(verses).slice(0, 8), max = books[0][1];
      html += `<h3>Where it is used</h3><p>${ot ? `${ot.toLocaleString(LANGS[LANG].locale)} in the Old Testament` : ''}${ot && ot < verses.length ? ' and ' : ''}${ot < verses.length ? `${(verses.length - ot).toLocaleString(LANGS[LANG].locale)} in the New Testament` : ''}.</p>
        <ul class="book-bars" aria-label="Books where this word is used most">${books.map(([b, n]) => `<li><button type="button" class="link-btn" data-action="focusBook" data-b="${b}">${esc(BOOKS[b].name)}</button><span class="bar" style="--w:${Math.max(4, (n / max) * 100)}%" aria-hidden="true"></span><span class="count">${n}</span></li>`).join('')}</ul>`;
    }
    if (d.forms && d.forms.length) {
      html += `<h3>Forms in the text</h3><table class="forms"><caption class="sr-only">Most common forms of this word</caption><thead><tr><th scope="col">Form</th><th scope="col">Grammar</th><th scope="col">Times</th></tr></thead><tbody>`;
      for (const [form, gram, n] of d.forms) html += `<tr><td lang="${langAttr(gram[0])}"${gram[0] !== 'G' ? ' dir="rtl"' : ''}>${esc(form)}</td><td>${esc(grammarText(gram))}</td><td>${n}</td></tr>`;
      html += '</tbody></table>';
    }
    const related = (d.related || []).filter(c => STRONGS[c]);
    if (related.length) html += `<h3>Related words</h3><ul class="chip-list">${related.map(c => `<li><button type="button" class="chip" data-action="openWord" data-code="${c}"><span lang="${c[0] === 'H' ? 'he' : 'el'}">${esc(STRONGS[c].l)}</span> ${esc(STRONGS[c].t)} <span class="muted">${esc(STRONGS[c].g)}</span></button></li>`).join('')}</ul>`;
    if (LANG !== 'en') html += '<p class="hint">Word meanings and the dictionary entry are in English.</p>';
    if (d.def) html += `<details class="lexicon"><summary>Dictionary entry</summary><div lang="en">${lexMarkup(d.def)}</div></details>`;
    return html;
  }
  function greekOrHebPos(p) {
    const k = p.split(':')[1] || p;
    const map = { N: 'noun', V: 'verb', A: 'adjective', ADV: 'adverb', CONJ: 'conjunction', PREP: 'preposition', PRT: 'particle', INJ: 'interjection', 'N-M': 'noun, masculine', 'N-F': 'noun, feminine', 'N-N': 'noun, neuter', 'N-PRI': 'proper name', 'N-M-P': 'proper name (person)', 'N-F-P': 'proper name (person)', 'N-M-L': 'proper name (place)', 'N-F-L': 'proper name (place)', R: 'preposition', D: 'adverb', C: 'conjunction', T: 'particle', P: 'pronoun' };
    return map[k] || map[k.split('-')[0]] || k;
  }
  async function openSense(code, sense) {
    const [d, all] = await Promise.all([loadLex(code), loadStrongsFull()]);
    const s = d && d.senses && d.senses.find(x => x[0] === sense), w = all[code];
    if (!s || !s[3]) return;
    const verses = Int32Array.from(decodePostings(s[3]));
    const mask = new Uint8Array(TOTAL);
    for (const v of verses) mask[v] = 1;
    setFocus({ kind: 'words', query: `${w.t} (${s[1]})`, verses, mask, start: verses[0], end: verses[verses.length - 1] + 1,
      entity: { type: 'word', id: code, name: `${w.t}: ${s[1]}`, word: { ...w, n: verses.length } } }, { zoom: true });
  }

  function passageStudyHTML(v) {
    const b = BOOKS[verseBook[v]], c = verseChap[v], n = verseNum[v], inChap = b.chapters[c - 1];
    const intro = INTROS[b.osis], cat = b.cat;
    const ot = [], nt = [];
    for (const i of focusList) { const other = F[i] === v ? T[i] : F[i]; (verseBook[other] < 39 ? ot : nt).push(i); }
    const q = (REFLECT[cat] || {})[LANG] || (REFLECT[cat] || {}).en || [];
    const noted = [...focusList].filter(i => hasNote[i]).slice(0, 6);
    return `<details class="study-sec" data-sec="secRefs"${secOpen('secRefs')}><summary><h3 id="secRefs">Connections</h3></summary>
        <p>${ot.length.toLocaleString(LANGS[LANG].locale)} to the Old Testament and ${nt.length.toLocaleString(LANGS[LANG].locale)} to the New Testament, strongest first.</p>
        <h4>Old Testament</h4>${ot.length ? listHTML(ot, true, true) : '<p class="muted">None with the current filters.</p>'}
        <h4>New Testament</h4>${nt.length ? listHTML(nt, true, true) : '<p class="muted">None with the current filters.</p>'}
      </details>
      <details class="study-sec" data-sec="secContext"${secOpen('secContext')}><summary><h3 id="secContext">In context</h3></summary>
        <p>Verse ${n} of ${inChap} in ${esc(b.name)} ${c} · <span class="muted">${esc(CATEGORIES[cat].name)}</span></p>
        <div class="actions tight">
          ${v > b.start ? `<button type="button" class="btn ghost small" data-action="focusVerse" data-v="${v - 1}">Previous verse<span class="sr-only">: ${esc(refLabel(v - 1))}</span></button>` : ''}
          ${v < b.end - 1 ? `<button type="button" class="btn ghost small" data-action="focusVerse" data-v="${v + 1}">Next verse<span class="sr-only">: ${esc(refLabel(v + 1))}</span></button>` : ''}
        </div>
        ${intro ? `<p class="book-intro"><strong>About ${esc(b.name)}:</strong> ${esc(loc(intro, 'about'))}</p>` : ''}
      </details>
      <details class="study-sec" data-sec="secOrig"${secOpen('secOrig')}><summary><h3 id="secOrig">Original text</h3></summary>
        <div id="origText" data-v="${v}"><div class="loading-msg"><span class="sr-only">Loading the original text…</span><span class="skeleton" aria-hidden="true"><i></i><i></i><i></i></span></div></div>
      </details>
      <details class="study-sec" data-sec="secPeople"${secOpen('secPeople')}><summary><h3 id="secPeople">People, places and topics</h3></summary>
        <div id="verseEntities" data-v="${v}"><div class="loading-msg"><span class="sr-only">Looking for people, places and topics…</span><span class="skeleton" aria-hidden="true"><i></i><i></i><i></i></span></div></div>
        <div id="versePlaces" data-v="${v}"></div>
      </details>
      ${noted.length ? `<details class="study-sec" data-sec="secNotes"${secOpen('secNotes')}><summary><h3 id="secNotes">Explained connections</h3></summary><ul class="conn-list">${noted.map(i => connItem(i, true)).join('')}</ul></details>` : ''}
      <details class="study-sec" data-sec="secNote"${secOpen('secNote')}><summary><h3 id="secNote">My notes</h3></summary>
        <label for="verseNote" class="sr-only">My notes on ${esc(refLabel(v))}</label>
        <textarea id="verseNote" data-key="${esc(noteKey(v))}" rows="4" placeholder="Write what you notice, questions or a prayer…">${esc((getNotes()[noteKey(v)] || {}).text || '')}</textarea>
        <p class="hint"><span id="noteStatus" role="status">Kept on this device only.</span> <button type="button" class="link-btn" data-action="mode" data-mode="notes">All my notes</button></p>
      </details>
      ${q.length ? `<details class="study-sec" data-sec="secReflect"${secOpen('secReflect')}><summary><h3 id="secReflect">Reflect</h3></summary><ol class="reflect">${q.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
        <p class="hint">General questions for personal or group study.</p></details>` : ''}
      <div class="actions"><button type="button" class="btn ghost small" data-action="studyImage" data-v="${v}">Share as image</button><a class="btn ghost small" href="handout.html?verse=${esc(toOsis(v))}${LANG !== 'en' ? '&lang=' + LANG : ''}" target="_blank" rel="noopener">Printable handout<span class="sr-only"> for ${esc(refLabel(v))} (opens in a new tab)</span></a></div>`;
  }

  // ---------- Verse sections open and close, and the choice is remembered on this device ----------
  const SEC_DEFAULT = { secContext: true, secOrig: true, secPeople: false, secNotes: true, secRefs: true, secNote: true, secReflect: false };
  const secOpen = (id) => ((store.get('secOpen', {})[id] ?? SEC_DEFAULT[id] ?? true) ? ' open' : '');
  el.panelBody.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!d.matches || !d.matches('details.study-sec[data-sec]')) return;
    const all = store.get('secOpen', {});
    all[d.dataset.sec] = d.open; store.set('secOpen', all);
    if (d.open) fillStudy();   // maps and lists inside are drawn once they can be seen
  }, true);

  // ---------- One search, all results: what else matches a word search ----------
  async function fillAlsoFound(box) {
    const q = plain(box.dataset.q).trim();
    if (q.length < 3) return;
    const has = (x) => plain(x).split(/[^a-z0-9]+/).some(w => w === q || (q.length >= 4 && w.startsWith(q)));
    const groups = [];
    const chip = (attrs, label, extra = '') => `<li><button type="button" class="chip" ${attrs}>${esc(label)}${extra ? ` <span class="muted">${esc(extra)}</span>` : ''}</button></li>`;
    const ents = PEOPLE.filter(e => has(nameOf(e)) || has(e.name) || (e.words || []).some(w => plain(w) === q));
    if (ents.length) groups.push(['People and places', ents.slice(0, 8).map(e => chip(`data-action="entity" data-type="${e.type}" data-id="${esc(e.id)}"`, nameOf(e), tr(e.type))).join('')]);
    const tops = TOPICS.filter(t => has(nameOf(t)) || has(t.name) || (t.words || []).some(w => plain(w) === q));
    if (tops.length) groups.push(['Topics', tops.slice(0, 8).map(t => chip(`data-action="entity" data-type="topic" data-id="${esc(t.id)}"`, nameOf(t))).join('')]);
    const th = THEMES.filter(t => has(t.name) || has(t.description));
    if (th.length) groups.push(['Themes', th.slice(0, 4).map(t => chip(`data-action="setTheme" data-theme-id="${esc(t.id)}"`, t.name)).join('')]);
    const js = JOURNEYS.map((j, n) => [j, n]).filter(([j]) => has(j.name) || has(j.summary));
    if (js.length) groups.push(['Guided journeys', js.slice(0, 6).map(([j, n]) => chip(`data-action="startJourney" data-j="${n}"`, j.name)).join('')]);
    const [S, P, R, PR] = await Promise.all([loadStrongs().catch(() => null), loadPlaces().catch(() => null), loadRoutes().catch(() => null), loadProphecy().catch(() => null)]);
    if (!box.isConnected) return;
    if (P) {
      const ps = P.places.filter(x => has(x.label) && !ents.some(e => plain(nameOf(e)) === plain(x.label))).sort((a, b) => b.n - a.n);
      if (ps.length) groups.push(['On the Places map', ps.slice(0, 6).map(x => chip(`data-action="openGeo" data-i="${x.i}"`, x.label, tr(x.n === 1 ? '1 verse' : `${x.n} verses`))).join('')]);
    }
    if (S) {
      const ws = Object.entries(S).filter(([, w]) => w.g && plain(w.g).split(/[^a-z]+/).includes(q)).sort((a, b) => b[1].n - a[1].n);
      if (ws.length) groups.push(['Hebrew and Greek words', ws.slice(0, 6).map(([c, w]) => `<li><button type="button" class="chip" data-action="openWord" data-code="${c}"><span lang="${c[0] === 'H' ? 'he' : 'el'}">${esc(w.l)}</span> ${esc(w.g)}</button></li>`).join('')]);
    }
    if (PR) {
      const ch = PR.groups.flatMap(g => g.chains).filter(c => has(loc(c, 'title')) || has(c.title));
      if (ch.length) groups.push(['Prophecy and fulfilment', ch.slice(0, 6).map(c => chip(`data-action="openChain" data-id="${esc(c.id)}"`, loc(c, 'title'))).join('')]);
    }
    if (R) {
      const rs = R.filter(r => has(loc(r, 'name')) || has(r.name) || r.stops.some(st => plain(st.place.replace(/ \d+$/, '')) === q));
      if (rs.length) groups.push(['Routes on the map', rs.map(r => chip(`data-action="openRoute" data-id="${esc(r.id)}"`, loc(r, 'name'))).join('')]);
    }
    box.innerHTML = groups.length ? `<section class="also-found" aria-labelledby="alsoTitle"><h3 id="alsoTitle">Also found</h3>${groups.map(([t, items]) => `<p class="also-label">${esc(t)}</p><ul class="chip-list">${items}</ul>`).join('')}</section>` : '';
  }

  // run fn once the element is on screen (or about to be): in a closed section it waits until the section opens
  function whenVisible(node, fn) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    const io = new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) { io.disconnect(); if (node.isConnected) fn(); } }, { rootMargin: '400px 0px' });
    io.observe(node);
  }
  function fillStudy() {
    const af = $('alsoFound');
    if (af && !af.dataset.done) { af.dataset.done = '1'; fillAlsoFound(af); }
    const cw = $('commonWords');
    if (cw) fillCommonWords(cw);
    const rs = $('rangeStudy');
    if (rs) fillRangeStudy(rs);
    const gm = $('geoMini');
    if (gm) loadPlaces().then(d => { const P0 = d.places[+gm.dataset.i]; const near = P0.lon > 33.7 && P0.lon < 36.9 && P0.lat > 29.4 && P0.lat < 33.6; drawPlaces(gm, { view: near ? 'israel' : 'lands', highlight: [P0.i], labels: false }); }, () => {});
    const pm = $('placesMap');
    if (pm) drawPlaces(pm, { view: pm.dataset.view });
    const vp = $('versePlaces');
    if (vp) whenVisible(vp, () => {
      const v = +vp.dataset.v;
      loadPlaces().then(d => {
        if (!vp.isConnected) return;
        const here = d.places.filter(p => decodePostings(p.vs).includes(v));
        if (!here.length) return;
        vp.innerHTML = `<p class="muted">Places in this verse</p><ul class="chip-list">${here.map(p => `<li><button type="button" class="chip" data-action="openGeo" data-i="${p.i}">${esc(p.label)} <span class="muted">place</span></button></li>`).join('')}</ul>
          <canvas class="places-map mini" id="versePlacesMap" role="img" aria-label="Map of the places in this verse"></canvas>
          <div class="actions tight"><button type="button" class="btn ghost small" data-action="toPlaces">See them on the Places map</button></div>`;
        const all = here.every(p => p.lon > 33.7 && p.lon < 36.9 && p.lat > 29.4 && p.lat < 33.6);
        drawPlaces($('versePlacesMap'), { view: all ? 'israel' : 'lands', highlight: here.map(p => p.i), labels: false });
      }, () => {});
    });
    const wd = $('wordDetail');
    if (wd) wordDetailHTML(wd.dataset.code).then(h => { if (wd.isConnected) wd.innerHTML = h; }, () => { if (wd.isConnected) wd.innerHTML = '<p class="muted">The full word study could not load. Check your connection.</p>'; });
    const ot = $('origText');
    // the Hebrew or Greek of a whole book and the dictionary are large, so they load when the section comes into view
    if (ot) whenVisible(ot, () => {
      const v = +ot.dataset.v;
      Promise.all([loadBookText(verseBook[v]), loadStrongs()]).then(([t]) => {
        if (!ot.isConnected) return;
        const words = (t.v[v - t.s] || '').split('~').filter(Boolean).map(x => x.split('|'));
        if (!words.length) { ot.innerHTML = '<p class="muted">No original text for this verse.</p>'; return; }
        const lang = words[0][3][0], rtl = lang !== 'G';
        const aram = words.filter(w => w[3][0] === 'A').length;
        const langNote = lang === 'G' ? 'Greek' : !aram ? 'Hebrew' : aram === words.length ? 'Aramaic' : 'Hebrew and Aramaic';
        const showGram = store.get('showGrammar', false);
        ot.innerHTML = `<div class="orig-head"><p class="muted">Language: ${langNote}</p>
          <button type="button" class="btn ghost small" data-action="toggleGrammar" aria-pressed="${showGram}">${showGram ? 'Hide grammar' : 'Show grammar'}</button></div>
          <ol class="orig${rtl ? ' rtl' : ''}${showGram ? ' show-grammar' : ''}" lang="${langAttr(aram === words.length ? 'A' : lang)}"${rtl ? ' dir="rtl"' : ''} aria-label="Original words. Choose a word to study it.">${words.map(([surf, tr, code, gram]) => {
            const base = code.replace(/[A-Z]$/, ''), w = STRONGS[base];
            const gloss = w ? w.g : '';
            const inner = `<span class="o-word">${esc(surf)}</span><span class="o-tr" lang="en" dir="ltr">${esc(tr.replace(/\./g, ''))}</span><span class="o-gl" lang="en" dir="ltr">${esc(gloss)}</span><span class="o-gr" dir="ltr">${esc(grammarText(gram))}</span>`;
            return `<li>${w ? `<button type="button" class="orig-word" data-action="openWord" data-code="${base}" title="${esc(grammarText(gram))}">${inner}<span class="sr-only">, ${esc(grammarText(gram))}. Study this word</span></button>` : `<span class="orig-word">${inner}</span>`}</li>`;
          }).join('')}</ol>
          <p class="hint">Each word shows its pronunciation and dictionary meaning, not a translation of the verse. Choose a word to study it. Text from STEP Bible (CC BY 4.0).</p>`;
      }, () => { if (ot.isConnected) ot.innerHTML = '<p class="muted">The original text could not load. Check your connection.</p>'; });
    });
    const ve = $('verseEntities');
    if (ve) {
      const v = +ve.dataset.v;
      loadEntities().then(ent => {
        if (!ve.isConnected) return;
        const has = (key) => { const s2 = ent[key]; return !!s2 && decodePostings(s2).includes(v); };
        const ppl = (PEOPLE || []).filter(p => has(`${p.type === 'place' ? 'place' : 'person'}:${p.id}`)), tps = (TOPICS || []).filter(t => has(`topic:${t.id}`));
        const nm = (x) => loc(x, 'name');
        ve.innerHTML = ppl.length || tps.length
          ? `<ul class="chip-list">${ppl.map(p => `<li><button type="button" class="chip" data-action="entity" data-type="${p.type === 'place' ? 'place' : 'person'}" data-id="${esc(p.id)}">${esc(nm(p))} <span class="muted">${p.type === 'place' ? 'place' : 'person'}</span></button></li>`).join('')}${tps.map(t => `<li><button type="button" class="chip" data-action="entity" data-type="topic" data-id="${esc(t.id)}">${esc(nm(t))} <span class="muted">topic</span></button></li>`).join('')}</ul>`
          : '<p class="muted">None of the site’s people, places or topics are named in this verse.</p>';
      }, () => { if (ve.isConnected) ve.innerHTML = ''; });
    }
  }


  // ---------- My notes: personal study notes, kept on this device only ----------
  const getNotes = () => store.get('notes', {});
  const noteKey = (v) => toOsis(v);
  let noteTimer = 0;
  el.panelBody.addEventListener('input', (e) => {
    if (e.target.id !== 'verseNote') return;
    clearTimeout(noteTimer);
    const key = e.target.dataset.key, text = e.target.value;
    noteTimer = setTimeout(() => {
      const all = getNotes();
      if (text.trim()) all[key] = { text, t: Date.now() }; else delete all[key];
      store.set('notes', all);
      const st = $('noteStatus');
      if (st) st.textContent = text.trim() ? 'Saved on this device.' : 'Note removed.';
    }, 400);
  });
  function notesHTML() {
    const all = Object.entries(getNotes()).map(([k, n]) => [k, n, osisToIndex(k)]).filter(x => x[2] >= 0).sort((a, b) => a[2] - b[2]);
    let html = `<p>Notes you write on any verse are kept on this device only. Nobody else can see them. Export them to keep a copy or move them to another device. To back up everything, use Settings.</p>
      <div class="actions tight">
        <button type="button" class="btn small" data-action="exportNotes"${all.length ? '' : ' disabled'}>Export notes</button>
        <label class="btn ghost small file-btn">Import notes<input type="file" id="importNotes" accept="application/json,.json"></label>
      </div><p id="notesMsg" class="hint" role="status"></p>`;
    if (!all.length) html += '<p class="muted">No notes yet. Open any verse and write in the My notes box.</p>';
    else html += `<h3>${all.length} note${all.length === 1 ? '' : 's'}</h3><ul class="notes-list">${all.map(([k, n, v]) => `<li>
        <button type="button" class="link-btn" data-action="focusVerse" data-v="${v}">${esc(refLabel(v))}</button>
        <p>${esc(n.text.length > 220 ? n.text.slice(0, 217) + '…' : n.text)}</p>
        <button type="button" class="btn ghost small" data-action="deleteNote" data-key="${esc(k)}">Delete<span class="sr-only"> note on ${esc(refLabel(v))}</span></button></li>`).join('')}</ul>`;
    html += '<div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="study">Back to study</button></div>';
    return ['My notes', html];
  }
  function exportNotes() {
    const blob = new Blob([JSON.stringify({ app: 'Bible Connections', type: 'notes', version: 1, notes: getNotes() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `bible-connections-notes-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    announce('Notes exported.');
  }
  el.panelBody.addEventListener('change', async (e) => {
    if (e.target.id !== 'importNotes' || !e.target.files[0]) return;
    let added = 0;
    try {
      const data = JSON.parse(await e.target.files[0].text());
      const incoming = data && data.notes && typeof data.notes === 'object' ? data.notes : null;
      if (!incoming) throw new Error('format');
      const all = getNotes();
      for (const [k, n] of Object.entries(incoming)) {
        if (osisToIndex(k) < 0 || !n || typeof n.text !== 'string') continue;
        if (!all[k] || (n.t || 0) > (all[k].t || 0)) { all[k] = { text: n.text.slice(0, 20000), t: n.t || Date.now() }; added++; }
      }
      store.set('notes', all);
      renderPanel();
      const msg = `Imported ${added} note${added === 1 ? '' : 's'}.`;
      if ($('notesMsg')) $('notesMsg').textContent = msg;
      announce(msg);
    } catch {
      if ($('notesMsg')) $('notesMsg').textContent = 'That file could not be read. Choose a notes file exported from Bible Connections.';
    }
  });

  // ---------- Places map (OpenBible.info Bible Geocoding Data, CC BY 4.0; Natural Earth coastline) ----------
  let placesPromise = null, PLACES = null;
  function loadPlaces() {
    if (!placesPromise) placesPromise = fetchJSON('data/places.json').then(d => {
      d.places = d.places.map(([name, lon, lat, conf, type, vs], i) => ({ i, name, label: name.replace(/ \d+$/, ''), lon, lat, conf, type, vs, n: vs.split(',').length }));
      PLACES = d; return d;
    }).catch(e => { placesPromise = null; throw e; });
    return placesPromise;
  }
  const PLACE_VIEWS = { lands: [-10, 12, 62, 46], israel: [33.7, 29.4, 36.9, 33.6] };
  function drawPlaces(canvas, { view = 'lands', highlight = [], labels = true } = {}) {
    const d = PLACES; if (!d || !canvas.isConnected) return;
    const [w0, s0, e0, n0] = PLACE_VIEWS[view] || view;
    const css = getComputedStyle(document.documentElement);
    const W = canvas.clientWidth, k = Math.cos(((s0 + n0) / 2) * Math.PI / 180);
    const H = Math.round(W * (n0 - s0) / ((e0 - w0) * k));
    canvas.style.height = H + 'px';
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (lon) => (lon - w0) / (e0 - w0) * W, Y = (lat) => (n0 - lat) / (n0 - s0) * H;
    ctx.fillStyle = css.getPropertyValue('--map-water').trim() || '#1b2a3a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = css.getPropertyValue('--map-land').trim() || '#2c2c2e';
    for (const r of d.land) { ctx.beginPath(); for (let j = 0; j < r.length; j += 2) (j ? ctx.lineTo : ctx.moveTo).call(ctx, X(r[j]), Y(r[j + 1])); ctx.closePath(); ctx.fill(); }
    const dot = css.getPropertyValue('--link').trim(), hl = pal.marker, ink = css.getPropertyValue('--text').trim(), bg = css.getPropertyValue('--map-land').trim();
    const visible = d.places.filter(p => p.lon >= w0 && p.lon <= e0 && p.lat >= s0 && p.lat <= n0);
    canvas._hit = [];
    for (const p of visible) {
      const r = Math.max(1.6, Math.min(6, Math.log2(p.n + 1) * (view === 'lands' ? 0.7 : 1)));
      ctx.globalAlpha = p.conf === 2 ? 0.9 : p.conf === 1 ? 0.6 : 0.3;
      ctx.fillStyle = dot; ctx.beginPath(); ctx.arc(X(p.lon), Y(p.lat), r, 0, 7); ctx.fill();
      canvas._hit.push([X(p.lon), Y(p.lat), p.i]);
    }
    ctx.globalAlpha = 1;
    const boxes = [];
    const label = (p, bold) => {
      const x = X(p.lon), y = Y(p.lat);
      ctx.font = `${bold ? 600 : 500} ${bold ? 13 : 11}px ${css.getPropertyValue('--font')}`;
      const tw = ctx.measureText(p.label).width, bx = [x + 6, y - 7, x + 10 + tw, y + 7];
      if (!bold && (bx[2] > W || boxes.some(b => !(bx[2] < b[0] || bx[0] > b[2] || bx[3] < b[1] || bx[1] > b[3])))) return;
      boxes.push(bx);
      ctx.lineWidth = 3; ctx.strokeStyle = bg; ctx.strokeText(p.label, x + 7, y + 4);
      ctx.fillStyle = ink; ctx.fillText(p.label, x + 7, y + 4);
    };
    for (const i of highlight) {
      const p = d.places[i];
      ctx.fillStyle = hl; ctx.strokeStyle = bg; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X(p.lon), Y(p.lat), 6, 0, 7); ctx.fill(); ctx.stroke();
      label(p, true);
    }
    if (labels) for (const p of visible.filter(p => p.conf === 2).slice(0, view === 'lands' ? 28 : 40)) label(p, false);
  }
  function placesHTML() {
    if (!PLACES) {
      loadPlaces().then(() => { if (state.mode === 'places') renderPanel(); }, () => {});
      return ['Places', '<div class="loading-msg"><span class="sr-only">Loading the map…</span><span class="skeleton" aria-hidden="true"><i></i><i></i><i></i></span></div>'];
    }
    const view = state.placesView || 'lands';
    const top = PLACES.places.filter(p => p.conf >= 1).slice(0, 40);
    return ['Places', `<p>See where the places named in the Bible were. Choose a place on the map or in the list to see every verse that mentions it.</p>
      <div class="field"><label for="placeQ">Find a place</label><input id="placeQ" type="search" placeholder="e.g. Bethlehem" autocomplete="off" spellcheck="false"></div>
      <div id="placeResults" aria-live="polite"></div>
      <h3>Most mentioned</h3><ul class="chip-list">${top.map(p => `<li><button type="button" class="chip" data-action="openGeo" data-i="${p.i}">${esc(p.label)} <span class="muted">${p.n}</span></button></li>`).join('')}</ul>
      ${routesListHTML()}
      <p class="hint">Locations from <a href="https://www.openbible.info/geo/" rel="noopener">OpenBible.info</a> (CC BY 4.0). Coastline from Natural Earth. Lighter dots are places whose location is less certain.</p>
      <div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="study">Back to study</button></div>`];
  }
  const confText = (c) => (c === 2 ? 'Location known with confidence.' : c === 1 ? 'Location is likely but not certain.' : 'Location is uncertain.');
  async function openGeo(ref, opts = {}) {
    const d = await loadPlaces();
    const p = typeof ref === 'number' ? d.places[ref] : d.places.find(x => x.name === ref || x.label === ref);
    if (!p) return;
    const verses = Int32Array.from(decodePostings(p.vs));
    const mask = new Uint8Array(TOTAL);
    for (const v of verses) mask[v] = 1;
    track('geo/' + p.name, p.label);
    setFocus({ kind: 'words', query: p.label, verses, mask, start: verses[0], end: verses[verses.length - 1] + 1,
      entity: { type: 'geo', id: p.name, name: p.label, place: p } }, { zoom: true, ...opts });
  }
  el.panelBody.addEventListener('click', (e) => {
    const c = e.target.closest('canvas.places-map');
    if (!c || !c._hit) return;
    const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = 14;
    for (const [hx, hy, i] of c._hit) { const dd = Math.hypot(hx - x, hy - y); if (dd < bd) { bd = dd; best = i; } }
    if (best !== null) openGeo(best).then(focusPanelHeading);
  });
  el.panelBody.addEventListener('input', (e) => {
    if (e.target.id !== 'placeQ' || !PLACES) return;
    const q = plain(e.target.value.trim()), box = $('placeResults');
    if (q.length < 2) { box.innerHTML = ''; return; }
    const hits = PLACES.places.filter(p => plain(p.label).includes(q)).sort((a, b) => (plain(b.label).startsWith(q) - plain(a.label).startsWith(q)) || b.n - a.n).slice(0, 20);
    box.innerHTML = hits.length ? `<ul class="conn-list">${hits.map(p => `<li><button type="button" class="conn-item" data-action="openGeo" data-i="${p.i}"><span class="label">${esc(p.label)} <span class="muted">${esc(p.type)}${p.conf < 2 ? ', location less certain' : ''}</span></span><span class="votes">${p.n} verse${p.n === 1 ? '' : 's'}</span></button></li>`).join('')}</ul>` : '<p class="muted">No places found.</p>';
  });

  // ---------- Places view: the geographic map as a full view in the main area ----------
  // state.stage is 'arcs' (the cross reference map) or 'places'. The places map follows whatever is open:
  // a place, a route, a connection, a journey step, a prophecy chain, a passage, a person or a topic.
  const geo = { cx: 26, cy: 29, k: 0, key: '', queued: false, drag: null, pinch: null, ptrs: new Map() };
  const GEO_COS = Math.cos(33 * Math.PI / 180);
  let ROUTES = null, routesPromise = null;
  const loadRoutes = () => (routesPromise ||= fetchJSON('content/routes.json').then(d => (ROUTES = d)).catch(e => { routesPromise = null; throw e; }));
  const placeIdx = (name) => (PLACES ? PLACES.places.findIndex(p => p.name === name) : -1);
  const placeVerses = (p) => p._v || (p._v = Int32Array.from(decodePostings(p.vs)));
  function geoFocus() {
    if (!PLACES) return { places: [], route: null };
    if (state.mode === 'route' && state.route && ROUTES) {
      const r = ROUTES.find(x => x.id === state.route);
      if (r) return { places: [], route: r.stops.map(st => placeIdx(st.place)).filter(i => i >= 0) };
    }
    const f = state.focus;
    if (f && f.entity && f.entity.type === 'geo') return { places: [f.entity.place.i], route: null };
    let test = null;
    if (state.selected >= 0) { const i = state.selected; test = (v) => v === F[i] || (v >= T[i] && v <= E[i]); }
    else if (state.mode === 'journey') { const st = currentStep(); if (st) test = (v) => v === st.ia || v === st.ib; }
    else if (state.mode === 'chain' && state.chain) { const set = new Set(state.chain.verses); test = (v) => set.has(v); }
    else if (f && f.mask) test = (v) => f.mask[v] === 1;
    else if (f && f.start >= 0) test = (v) => v >= f.start && v < f.end;
    if (!test) return { places: [], route: null };
    const out = [];
    for (const p of PLACES.places) { const vs = placeVerses(p); for (let k = 0; k < vs.length; k++) if (test(vs[k])) { out.push(p.i); break; } }
    out.sort((a, b) => PLACES.places[b].n - PLACES.places[a].n);
    return { places: out.slice(0, 80), route: null };
  }
  const geoBox = () => { const c = $('geoCanvas'); return [c.clientWidth, c.clientHeight]; };
  function geoFit(w, s0, e, n, pad = 0.08) {
    const [W, H] = geoBox();
    if (!W || !H) return;
    const dw = Math.max(e - w, 0.5), dh = Math.max(n - s0, 0.4);
    geo.k = Math.min(W / (dw * GEO_COS), H / dh) * (1 - pad * 2);
    geo.cx = (w + e) / 2; geo.cy = (s0 + n) / 2;
  }
  function fitGeoTo(list) {
    const ps = list.map(i => PLACES.places[i]).filter(Boolean);
    if (!ps.length) return false;
    let w = Infinity, e = -Infinity, s0 = Infinity, n = -Infinity;
    for (const p of ps) { w = Math.min(w, p.lon); e = Math.max(e, p.lon); s0 = Math.min(s0, p.lat); n = Math.max(n, p.lat); }
    if (ps.length === 1 || Math.max(e - w, n - s0) < 0.8) { const x = (w + e) / 2, y = (s0 + n) / 2; geoFit(x - 1.4, y - 1.1, x + 1.4, y + 1.1, 0); }
    else geoFit(w, s0, e, n, 0.1);
    return true;
  }
  function queueGeo() { if (state.stage !== 'places' || geo.queued) return; geo.queued = true; requestAnimationFrame(drawGeo); }
  function drawGeo() {
    geo.queued = false;
    const c = $('geoCanvas');
    if (state.stage !== 'places' || !PLACES || !c) return;
    const W = c.clientWidth, H = c.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const G = geoFocus(), key = (G.route ? 'route:' + state.route : '') + G.places.join(',');
    if (key !== geo.key) { geo.key = key; if (key) fitGeoTo(G.route || G.places); }
    if (!geo.k) geoFit(...PLACE_VIEWS.lands, 0.02);
    const css = getComputedStyle(document.documentElement);
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (lon) => (lon - geo.cx) * geo.k * GEO_COS + W / 2, Y = (lat) => (geo.cy - lat) * geo.k + H / 2;
    ctx.fillStyle = css.getPropertyValue('--map-water').trim() || '#1b2a3a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = css.getPropertyValue('--map-land').trim() || '#2c2c2e';
    for (const r of PLACES.land) { ctx.beginPath(); for (let j = 0; j < r.length; j += 2) (j ? ctx.lineTo : ctx.moveTo).call(ctx, X(r[j]), Y(r[j + 1])); ctx.closePath(); ctx.fill(); }
    const dot = css.getPropertyValue('--link').trim(), hl = pal.marker, ink = css.getPropertyValue('--text').trim(), halo = css.getPropertyValue('--map-land').trim(), font = css.getPropertyValue('--font');
    const inView = (p) => { const x = X(p.lon), y = Y(p.lat); return x > -20 && x < W + 20 && y > -20 && y < H + 20; };
    const zoomF = 0.7 + Math.min(1, geo.k / 160) * 0.7;
    c._hit = [];
    const byN = PLACES.byN || (PLACES.byN = [...PLACES.places].sort((a, b) => b.n - a.n));
    for (let q = byN.length - 1; q >= 0; q--) {
      const p = byN[q];
      if (!inView(p)) continue;
      const r = Math.max(1.8, Math.min(9, Math.log2(p.n + 1) * zoomF));
      ctx.globalAlpha = p.conf === 2 ? 0.85 : p.conf === 1 ? 0.55 : 0.28;
      ctx.fillStyle = dot; ctx.beginPath(); ctx.arc(X(p.lon), Y(p.lat), r, 0, 7); ctx.fill();
      c._hit.push([X(p.lon), Y(p.lat), p.i, r]);
    }
    ctx.globalAlpha = 1;
    const boxes = [];
    const label = (p, weight, size, text = p.label, force = false) => {
      const x = X(p.lon), y = Y(p.lat);
      ctx.font = `${weight} ${size}px ${font}`;
      const tw = ctx.measureText(text).width, bx = [x + 8, y - size, x + 12 + tw, y + size * 0.6];
      if (!force && (bx[2] > W - 4 || bx[1] < 4 || boxes.some(b => !(bx[2] < b[0] || bx[0] > b[2] || bx[3] < b[1] || bx[1] > b[3])))) return;
      boxes.push(bx);
      ctx.lineWidth = 3.5; ctx.strokeStyle = halo; ctx.lineJoin = 'round'; ctx.strokeText(text, x + 9, y + size * 0.35);
      ctx.fillStyle = ink; ctx.fillText(text, x + 9, y + size * 0.35);
    };
    const ring = (p, r = 7) => { ctx.fillStyle = hl; ctx.strokeStyle = halo; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(X(p.lon), Y(p.lat), r, 0, 7); ctx.fill(); ctx.stroke(); };
    if (G.route) {
      const pts = G.route.map(i => PLACES.places[i]);
      ctx.strokeStyle = hl; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.setLineDash([8, 6]);
      ctx.beginPath(); pts.forEach((p, n) => (n ? ctx.lineTo : ctx.moveTo).call(ctx, X(p.lon), Y(p.lat))); ctx.stroke(); ctx.setLineDash([]);
      const seen = new Map();
      pts.forEach((p, n) => { const prev = seen.get(p.i); seen.set(p.i, prev ? prev + ', ' + (n + 1) : String(n + 1)); });
      for (const [i, nums] of seen) {
        const p = PLACES.places[i];
        ring(p, 10);
        ctx.fillStyle = '#000'; ctx.font = `700 11px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(nums.split(', ')[0], X(p.lon), Y(p.lat) + 0.5); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      }
      for (const [i, nums] of seen) { const p = PLACES.places[i]; label(p, 600, 13, `${nums}. ${p.label}`); }
    }
    for (const i of G.places) ring(PLACES.places[i]);
    for (const i of G.places.slice(0, 30)) label(PLACES.places[i], 600, 13);
    const room = Math.max(10, Math.round((W * H) / 14000));
    let shown = 0;
    for (const p of byN) { if (shown >= room) break; if (p.conf < 2 || !inView(p)) continue; const before = boxes.length; label(p, 500, 11.5); if (boxes.length > before) shown++; }
  }
  function geoZoom(f, px, py) {
    const [W, H] = geoBox();
    if (px === undefined) { px = W / 2; py = H / 2; }
    const lon = geo.cx + (px - W / 2) / (geo.k * GEO_COS), lat = geo.cy - (py - H / 2) / geo.k;
    geo.k = Math.min(2400, Math.max(4, geo.k * f));
    geo.cx = lon - (px - W / 2) / (geo.k * GEO_COS); geo.cy = lat + (py - H / 2) / geo.k;
    queueGeo();
  }
  function geoHit(x, y, tol = 12) {
    const c = $('geoCanvas');
    let best = null, bd = Infinity;
    for (const [hx, hy, i, r] of c._hit || []) { const d = Math.hypot(hx - x, hy - y); if (d < Math.max(tol, r + 4) && d < bd) { bd = d; best = i; } }
    return best;
  }
  function applyStage() {
    const pl = state.stage === 'places';
    $('geo').hidden = !pl;
    document.body.classList.toggle('stage-places', pl);
    el.viz.inert = pl; el.viz.setAttribute('aria-hidden', String(pl));
    document.querySelectorAll('[data-stage]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.stage === state.stage)));
    if (pl) { loadPlaces().then(() => { queueGeo(); }, () => {}); loadRoutes().catch(() => {}); }
    else drawBase();
  }
  function setStage(stage, { push = true } = {}) {
    if (stage === state.stage) return;
    state.stage = stage;
    applyStage();
    if (stage === 'places' && state.mode === 'explore' && !state.focus && state.selected < 0) { setMode('places'); return; }
    if (stage === 'arcs' && (state.mode === 'places' || state.mode === 'route')) { setMode('explore'); return; }
    syncURL(push);
    announce(tr(stage === 'places' ? 'Showing the places map.' : 'Showing the connections map.'));
    track('stage/' + stage);
  }
  // the Connections / Places switch sits at the top of the Explore panel (it is drawn with the panel)
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-stage]');
    if (!b) return;
    hideLanding();
    if (b.dataset.stage === 'places') setMode('places');
    else { setStage('arcs'); if (state.mode === 'places' || state.mode === 'route') setMode('explore'); }
  });
  {
    const g = $('geo'), local = (e) => { const r = g.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const tip = $('geoTip');
    g.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.geo-tools')) return;
      try { g.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      const [x, y] = local(e);
      geo.ptrs.set(e.pointerId, { x, y });
      if (geo.ptrs.size === 1) geo.drag = { x, y, cx: geo.cx, cy: geo.cy, moved: false };
      else if (geo.ptrs.size === 2) { const [a, b] = [...geo.ptrs.values()]; geo.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: geo.k }; geo.drag = null; }
    });
    g.addEventListener('pointermove', (e) => {
      const [x, y] = local(e);
      if (geo.ptrs.has(e.pointerId)) geo.ptrs.set(e.pointerId, { x, y });
      if (geo.pinch && geo.ptrs.size === 2) {
        const [a, b] = [...geo.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        geoZoom((geo.pinch.k * d / geo.pinch.d) / geo.k, (a.x + b.x) / 2, (a.y + b.y) / 2);
        return;
      }
      if (geo.drag) {
        const dx = x - geo.drag.x, dy = y - geo.drag.y;
        if (Math.hypot(dx, dy) > 4) { geo.drag.moved = true; g.classList.add('dragging'); tip.hidden = true; }
        if (geo.drag.moved) { geo.cx = geo.drag.cx - dx / (geo.k * GEO_COS); geo.cy = geo.drag.cy + dy / geo.k; queueGeo(); }
        return;
      }
      if (e.pointerType !== 'mouse') return;
      const i = geoHit(x, y);
      g.style.cursor = i === null ? '' : 'pointer';
      if (i === null) { tip.hidden = true; return; }
      const p = PLACES.places[i];
      tip.textContent = `${p.label} · ${tr(p.n === 1 ? '1 verse' : `${p.n} verses`)}`;
      tip.hidden = false; tip.style.left = Math.min(x + 14, g.clientWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.max(8, y - 34) + 'px';
    });
    const end = (e) => {
      const was = geo.drag;
      geo.ptrs.delete(e.pointerId);
      if (geo.ptrs.size < 2) geo.pinch = null;
      g.classList.remove('dragging');
      if (was && !was.moved && e.type === 'pointerup') {
        const [x, y] = local(e), i = geoHit(x, y, e.pointerType === 'mouse' ? 12 : 22);
        if (i !== null) openGeo(i).then(focusPanelHeading);
      }
      geo.drag = null;
    };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    g.addEventListener('pointerleave', () => { tip.hidden = true; });
    g.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = local(e); geoZoom(Math.exp(-e.deltaY * 0.0015), x, y); }, { passive: false });
    g.addEventListener('keydown', (e) => {
      if (e.target !== g) return;
      const step = 60, m = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (m) { e.preventDefault(); geo.cx += m[0] / (geo.k * GEO_COS); geo.cy -= m[1] / geo.k; queueGeo(); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); geoZoom(1.4); }
      else if (e.key === '-' || e.key === '_') { e.preventDefault(); geoZoom(1 / 1.4); }
      else if (e.key === '0') { e.preventDefault(); geoFit(...PLACE_VIEWS.lands, 0.02); queueGeo(); }
    });
    $('geoIn').addEventListener('click', () => geoZoom(1.5));
    $('geoOut').addEventListener('click', () => geoZoom(1 / 1.5));
    $('geoLands').addEventListener('click', () => { geoFit(...PLACE_VIEWS.lands, 0.02); queueGeo(); });
    $('geoIsrael').addEventListener('click', () => { geoFit(...PLACE_VIEWS.israel, 0.02); queueGeo(); });
    window.addEventListener('resize', queueGeo);
  }
  // routes: journeys drawn on the places map
  function routesListHTML() {
    if (!ROUTES) { loadRoutes().then(() => { if (state.mode === 'places') renderPanel(); }, () => {}); return ''; }
    return `<h3>Routes on the map</h3><ul class="study-list">${ROUTES.map(r => `<li><button type="button" class="study-card" data-action="openRoute" data-id="${esc(r.id)}"><strong>${esc(loc(r, 'name'))}</strong><span>${esc(loc(r, 'summary'))}</span></button></li>`).join('')}</ul>`;
  }
  function routeHTML() {
    const r = ROUTES && ROUTES.find(x => x.id === state.route);
    if (!r || !PLACES) return ['Places', '<p class="muted">Loading…</p>'];
    let html = `<p>${esc(loc(r, 'summary'))}</p><ol class="chain">`;
    r.stops.forEach((st, n) => {
      const i = placeIdx(st.place), p = PLACES.places[i], v = osisToIndex(st.ref);
      html += `<li><span class="chain-num" aria-hidden="true">${n + 1}</span><div><p class="ref"><button type="button" class="link-btn" data-action="openGeo" data-i="${i}">${esc(p.label)}</button>${p.conf < 2 ? ` <span class="muted">${esc(tr('location less certain'))}</span>` : ''}</p>
        <div class="actions tight">${v >= 0 ? `<button type="button" class="chip" data-action="focusRange" data-s="${v}" data-e="${v}">${esc(refLabel(v))}</button>${miniRead(v)}` : ''}</div></div></li>`;
    });
    html += `</ol><div class="actions">${shareButtons()}</div><div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="places">All places</button></div>`;
    return [loc(r, 'name'), html];
  }
  async function openRoute(id, { push = true } = {}) {
    await Promise.all([loadPlaces(), loadRoutes()]);
    if (!ROUTES.some(r => r.id === id)) return;
    if (colPlay) { colPlay = null; renderColBar(); }
    state.mode = 'route'; state.route = id; state.selected = -1; state.focus = null; state.journey = null;
    state.stage = 'places'; applyStage();
    track('route/' + id);
    updateNav(); drawBase(); renderPanel(); syncURL(push);
    announce(loc(ROUTES.find(r => r.id === id), 'name'));
  }

  // ---------- Shared connections: passages that two verses both link to ----------
  function neighbours(r) {
    const m = new Map();
    const add = (v, w) => { if (v >= r.start && v < r.end) return; m.set(v, (m.get(v) || 0) + w); };
    for (let i = 0; i < N; i++) {
      if (F[i] >= r.start && F[i] < r.end) for (let v = T[i]; v <= E[i]; v++) add(v, V[i]);
      else if (T[i] < r.end && E[i] >= r.start) add(F[i], V[i]);
    }
    return m;
  }
  function findShared(aText, bText, { push = true } = {}) {
    const a = parseReference(aText), b = parseReference(bText);
    state.mode = 'shared'; state.selected = -1; state.focus = null; state.journey = null;
    const S = state.shared = { aText, bText, error: '' };
    if (!a || a.error || !b || b.error) S.error = (a && a.error) || (b && b.error) || 'Enter two references, for example Psalm 23 and John 10.';
    else {
      const na = neighbours(a), nb = neighbours(b), list = [];
      for (const [v, w] of na) if (nb.has(v) && !(v >= b.start && v < b.end)) list.push([v, w + nb.get(v)]);
      list.sort((x, y) => y[1] - x[1]);
      let direct = false;
      for (let i = 0; i < N && !direct; i++) {
        const fa = F[i] >= a.start && F[i] < a.end, fb = F[i] >= b.start && F[i] < b.end;
        const ta = T[i] < a.end && E[i] >= a.start, tb = T[i] < b.end && E[i] >= b.start;
        direct = (fa && tb) || (fb && ta);
      }
      Object.assign(S, { aLabel: rangeLabel(a), bLabel: rangeLabel(b), list, direct, a, b });
      if (push) track('shared', `${aText} and ${bText}`);
    }
    updateNav(); drawBase(); renderPanel(); syncURL(push);
    announce(S.error || `${S.list.length} passage${S.list.length === 1 ? '' : 's'} connect to both ${S.aLabel} and ${S.bLabel}.`);
  }
  function sharedHTML() {
    const S = state.shared || {};
    let html = `<p>Pick two passages to find the passages that both of them link to. Good for spotting themes they share.</p>
      <form class="path-form" id="sharedForm">
        <div class="field"><label for="sharedA">First passage</label><input id="sharedA" type="search" list="bookList" value="${esc(S.aText || '')}" placeholder="e.g. Psalm 23" autocomplete="off"></div>
        <div class="field"><label for="sharedB">Second passage</label><input id="sharedB" type="search" list="bookList" value="${esc(S.bText || '')}" placeholder="e.g. John 10" autocomplete="off"></div>
        <button type="submit" class="btn">Find shared links</button>
      </form>
      <p class="hint">Try <button type="button" class="chip" data-action="sharedExample" data-a="Psalm 23" data-b="John 10">${esc(`${bookNameOf('Ps')} 23 ${tr('and')} ${bookNameOf('John')} 10`)}</button>
      <button type="button" class="chip" data-action="sharedExample" data-a="Genesis 22" data-b="Hebrews 11">${esc(`${bookNameOf('Gen')} 22 ${tr('and')} ${bookNameOf('Heb')} 11`)}</button></p>`;
    if (S.error) html += `<p class="field-error" role="alert">${esc(S.error)}</p>`;
    else if (S.list) {
      html += `<h3>${S.list.length.toLocaleString(LANGS[LANG].locale)} shared passage${S.list.length === 1 ? '' : 's'}</h3>
        <p>${S.direct ? `${esc(S.aLabel)} and ${esc(S.bLabel)} also link to each other directly.` : `${esc(S.aLabel)} and ${esc(S.bLabel)} do not link to each other directly.`}</p>`;
      if (S.list.length) {
        html += `<ol class="verse-list shared-list">${S.list.slice(0, 40).map(([v]) => `<li><button type="button" class="link-btn" data-action="focusVerse" data-v="${v}">${esc(refLabel(v))}</button> ${miniRead(v)}</li>`).join('')}</ol>
          ${S.list.length > 40 ? `<p class="hint">Showing the 40 strongest of ${S.list.length.toLocaleString(LANGS[LANG].locale)}.</p>` : ''}
          <div class="actions"><button type="button" class="btn small" data-action="sharedMap">Show on the map</button>${shareButtons()}</div>`;
      } else html += '<p class="muted">No passages link to both. Try whole chapters instead of single verses.</p>';
    }
    html += `<div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="path">How are these connected?</button><button type="button" class="btn ghost small" data-action="mode" data-mode="explore">Back to explore</button></div>`;
    return ['Shared connections', html];
  }
  function sharedOnMap() {
    const S = state.shared;
    if (!S || !S.list) return;
    const vs = new Set(S.list.map(x => x[0]));
    for (let v = S.a.start; v < S.a.end; v++) vs.add(v);
    for (let v = S.b.start; v < S.b.end; v++) vs.add(v);
    const verses = Int32Array.from([...vs].sort((x, y) => x - y)), mask = new Uint8Array(TOTAL);
    for (const v of verses) mask[v] = 1;
    setFocus({ kind: 'words', query: `${S.aLabel} and ${S.bLabel}`, verses, mask, start: verses[0], end: verses[verses.length - 1] + 1,
      entity: { type: 'shared', id: `${S.aText}~${S.bText}`, name: `Shared by ${S.aLabel} and ${S.bLabel}` } }, { zoom: true });
  }
  el.panelBody.addEventListener('submit', (e) => {
    if (e.target.id !== 'sharedForm') return;
    e.preventDefault();
    findShared($('sharedA').value, $('sharedB').value);
  });


  // ---------- Words in common, key words and chapter study (STEP Bible data) ----------
  let equivPromise = null;
  const loadEquiv = () => (equivPromise ||= fetchJSON('data/equiv.json').catch(e => { equivPromise = null; throw e; }));
  const glossKey = (g) => String(g || '').split(':')[0].toLowerCase().replace(/^to /, '').replace(/[^a-z ]/g, '').trim();
  // every meaning in a gloss such as "first: beginning" or "to come/go"
  const glossParts = (g) => String(g || '').toLowerCase().split(/[:/;,]/).map(x => x.replace(/\(.*?\)/g, '').replace(/^\s*to /, '').replace(/[^a-z ]/g, '').trim()).filter(x => x.length > 2);
  // nouns, verbs and adjectives carry the meaning; leave out articles, particles and the like
  const isContent = (gram, names = true) => {
    const [l, c = ''] = gram.split(':');
    if (l === 'G') return /^(N|V|A)-/.test(c) && (names || !/-(P|L|PRI|LI|LG|T)$/.test(c) && c !== 'N-PRI');
    return /^(N|V|A)/.test(c) && (names || !/^Np/.test(c));
  };
  // base Strong's numbers used in a range of verses, with how many verses use each
  async function wordsInRange(start, end, names = true) {
    const counts = new Map();
    for (let bi = verseBook[start]; bi <= verseBook[end - 1]; bi++) {
      const t = await loadBookText(bi);
      for (let v = Math.max(start, t.s); v < Math.min(end, t.s + t.v.length); v++) {
        const seen = new Set();
        for (const w of (t.v[v - t.s] || '').split('~')) {
          if (!w) continue;
          const [, , code, gram] = w.split('|');
          if (!code || !isContent(gram, names)) continue;
          const base = code.replace(/[A-Z]$/, '');
          if (!seen.has(base)) { seen.add(base); counts.set(base, (counts.get(base) || 0) + 1); }
        }
      }
    }
    return counts;
  }
  async function wordsInCommon(a0, a1, b0, b1) {
    const [A, B, S, EQ] = await Promise.all([wordsInRange(a0, a1), wordsInRange(b0, b1), loadStrongs(), loadEquiv()]);
    // very common words (God, to be, to say) say little about why two passages connect
    const useful = (c) => S[c] && S[c].n <= 1000;
    const out = [], used = new Set();
    const label = (x, y) => { const p = glossParts(S[y].g); return glossParts(S[x].g).find(g => p.includes(g)) || glossKey(S[x].g) || S[x].g; };
    const push = (x, y) => { const k = label(x, y); if (used.has(x) || used.has(y) || used.has('g:' + k)) return; used.add(x); used.add(y); used.add('g:' + k); out.push([x, y, k]); };
    for (const c of A.keys()) if (useful(c) && B.has(c)) push(c, c);
    const byGloss = new Map();
    for (const c of B.keys()) if (useful(c)) for (const k of glossParts(S[c].g)) if (!byGloss.has(k)) byGloss.set(k, c);
    for (const c of A.keys()) {
      if (!useful(c)) continue;
      const eq = c[0] === 'G' ? (EQ[c] || []).find(h => B.has(h)) : [...B.keys()].find(g => g[0] === 'G' && (EQ[g] || []).includes(c));
      if (eq && useful(eq)) { push(c, eq); continue; }
      const m = glossParts(S[c].g).map(k => byGloss.get(k)).find(Boolean);
      if (m && m !== c) push(c, m);
    }
    return out.sort((x, y) => S[x[0]].n - S[y[0]].n).slice(0, 8);
  }
  async function keyWords(start, end, max = 12) {
    const [C, S] = await Promise.all([wordsInRange(start, end, false), loadStrongs()]);
    const span = end - start, scored = [];
    for (const [c, n] of C) {
      const w = S[c];
      // leave out everyday words (to be, to say, to come) and words used only once in a long book
      if (!w || w.n > 800 || (span > 40 && n < 3)) continue;
      const lift = (n / span) / (w.n / TOTAL);
      if (lift <= 1.5) continue;
      scored.push([n * Math.log(lift), c, n]);
    }
    return scored.sort((x, y) => y[0] - x[0]).slice(0, max);
  }
  const wordBtn = (c, S) => `<button type="button" class="chip" data-action="openWord" data-code="${c}"><span lang="${c[0] === 'H' ? 'he' : 'el'}">${esc(S[c].l)}</span> <span class="muted">${esc(S[c].t)}</span></button>`;
  async function fillCommonWords(box) {
    const a = +box.dataset.a, b = +box.dataset.b, e = +box.dataset.e;
    try {
      const [list, S] = await Promise.all([wordsInCommon(a, a + 1, b, e + 1), loadStrongs()]);
      if (!box.isConnected) return;
      const why = $('whyLine');
      if (why && list.length) { why.textContent = tr('Both use: {w}').replace('{w}', list.slice(0, 4).map(x => x[2]).join(', ')); why.hidden = false; }
      box.innerHTML = list.length ? `<h3>Words in common</h3>
        <p class="hint">Original words both passages use, or a Greek word and the Hebrew word it stands for.</p>
        <ul class="common-words">${list.map(([x, y, k]) => `<li><strong>${esc(k)}</strong> ${wordBtn(x, S)}${y !== x ? wordBtn(y, S) : ''}</li>`).join('')}</ul>` : '';
    } catch { if (box.isConnected) box.innerHTML = ''; }
  }
  async function fillRangeStudy(box) {
    await loadStudyText();
    const start = +box.dataset.start, end = +box.dataset.end, kind = box.dataset.kind, b = BOOKS[verseBook[start]];
    const intro = INTROS[b.osis];
    let html = intro ? `<section class="study-sec"><h3>About ${esc(b.name)}</h3><p>${esc(loc(intro, 'about'))}</p></section>` : '';
    box.innerHTML = html + '<p class="muted">Finding key words and places…</p>';
    try {
      const [kw, S, d] = await Promise.all([keyWords(start, end), loadStrongs(), loadPlaces().catch(() => null)]);
      if (!box.isConnected) return;
      if (kw.length) html += `<section class="study-sec"><h3>Key words</h3><p class="hint">Hebrew and Greek words that stand out in this ${kind === 'book' ? 'book' : 'chapter'} compared with the rest of the Bible.</p>
        <ul class="chip-list">${kw.map(([, c, n]) => `<li><button type="button" class="chip" data-action="openWord" data-code="${c}"><span lang="${c[0] === 'H' ? 'he' : 'el'}">${esc(S[c].l)}</span> ${esc(S[c].g)} <span class="muted">${n}</span></button></li>`).join('')}</ul></section>`;
      const here = d ? d.places.filter(p => decodePostings(p.vs).some(v => v >= start && v < end)).slice(0, 24) : [];
      if (here.length) html += `<section class="study-sec"><h3>Places</h3><ul class="chip-list">${here.map(p => `<li><button type="button" class="chip" data-action="openGeo" data-i="${p.i}">${esc(p.label)}</button></li>`).join('')}</ul>
        <canvas class="places-map mini" id="rangePlacesMap" role="img" aria-label="Map of the places named here"></canvas>
        <div class="actions tight"><button type="button" class="btn ghost small" data-action="toPlaces">See them on the Places map</button></div></section>`;
      const q = kind === 'chapter' ? ((REFLECT[b.cat] || {})[LANG] || (REFLECT[b.cat] || {}).en || []) : [];
      if (q.length) html += `<section class="study-sec"><h3>Reflect</h3><ol class="reflect">${q.map(x => `<li>${esc(x)}</li>`).join('')}</ol></section>`;
      box.innerHTML = html;
      const m = $('rangePlacesMap');
      if (m) { const all = here.every(p => p.lon > 33.7 && p.lon < 36.9 && p.lat > 29.4 && p.lat < 33.6); drawPlaces(m, { view: all ? 'israel' : 'lands', highlight: here.map(p => p.i), labels: false }); }
    } catch { if (box.isConnected) box.innerHTML = html; }
  }


  // ---------- Back up and restore everything kept on this device ----------
  const BACKUP_KEYS = ['notes', 'saved', 'recent', 'collections', 'plans', 'game', 'daily', 'appearance', 'contrast', 'kids', 'textsize', 'readable', 'version', 'version2', 'lang', 'hiddenLinks', 'explored', 'planDays'];
  $('backupBtn').addEventListener('click', () => {
    const data = {};
    for (const k of BACKUP_KEYS) { const v = store.get(k, undefined); if (v !== undefined) data[k] = v; }
    const blob = new Blob([JSON.stringify({ app: 'Bible Connections', type: 'backup', version: 2, made: new Date().toISOString(), data }, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `bible-connections-backup-${new Date().toISOString().slice(0, 10)}.json`);
    $('backupStatus').textContent = 'Backup saved. Keep the file somewhere safe.';
    track('backup');
  });
  function mergeBackup(data) {
    let n = 0;
    const notes = getNotes();
    for (const [k, v] of Object.entries(data.notes || {})) {
      if (osisToIndex(k) < 0 || !v || typeof v.text !== 'string') continue;
      if (!notes[k] || (v.t || 0) > (notes[k].t || 0)) { notes[k] = { text: v.text.slice(0, 20000), t: v.t || Date.now() }; n++; }
    }
    store.set('notes', notes);
    for (const k of ['saved', 'recent', 'collections']) {
      if (!Array.isArray(data[k])) continue;
      const cur = store.get(k, []), keyOf = (x) => (x && (x.id || x.url)) || JSON.stringify(x);
      const have = new Set(cur.map(keyOf));
      for (const x of data[k]) if (x && typeof x === 'object' && !have.has(keyOf(x))) { cur.push(x); n++; }
      store.set(k, k === 'recent' ? cur.slice(0, 30) : cur);
    }
    if (data.plans && typeof data.plans === 'object') {
      const cur = store.get('plans', {});
      for (const [id, p] of Object.entries(data.plans)) {
        if (!p || !Array.isArray(p.done)) continue;
        const done = new Set([...((cur[id] && cur[id].done) || []), ...p.done.filter(d => Number.isInteger(d))]);
        cur[id] = { ...(cur[id] || {}), ...p, done: [...done].sort((a, b) => a - b) }; n++;
      }
      store.set('plans', cur);
    }
    if (data.game && typeof data.game === 'object') store.set('game', data.game);
    if (Array.isArray(data.explored)) {
      const cur = store.get('explored', []), have = new Set(cur);
      for (const x of data.explored) if (typeof x === 'string' && /^[^~]+~[^~]+$/.test(x) && !have.has(x)) { cur.push(x); have.add(x); n++; }
      store.set('explored', cur.slice(-EXPLORED_MAX)); exploredSet = null;
    }
    if (Array.isArray(data.planDays)) {
      const days = new Set([...planDayLog(), ...data.planDays.filter(isYmd)]);
      store.set('planDays', [...days].sort().slice(-1000));
    }
    if (data.daily && typeof data.daily === 'object') {
      const cur = store.get('daily', {});
      for (const [k, r] of Object.entries(data.daily)) if (validKey(k) && r && typeof r === 'object' && !cur[k]) { cur[k] = { correct: !!r.correct, tries: 1, v: Number.isInteger(r.v) ? r.v : -1 }; n++; }
      store.set('daily', cur);
    }
    if (Array.isArray(data.hiddenLinks)) {
      const cur = myHidden(), seen = new Set(cur.map(x => x.join('_')));
      for (const x of data.hiddenLinks) if (Array.isArray(x) && x.length === 2 && osisToIndex(String(x[0])) >= 0 && osisToIndex(String(x[1])) >= 0 && !seen.has(x.join('_'))) { cur.push([String(x[0]), String(x[1])]); seen.add(x.join('_')); n++; }
      store.set('hiddenLinks', cur);
    }
    const ok = { appearance: ['system', 'light', 'dark'], textsize: ['standard', 'large', 'xlarge'], lang: Object.keys(LANGS).filter(k => LANGS[k].listed) };
    for (const k of ['appearance', 'textsize', 'lang']) if (ok[k].includes(data[k])) store.set(k, data[k]);
    for (const k of ['contrast', 'kids', 'readable']) if (typeof data[k] === 'boolean') store.set(k, data[k]);
    for (const k of ['version', 'version2']) if (data[k] === '' || VERSIONS[data[k]]) store.set(k, data[k]);
    return n;
  }
  function renderHiddenCount() {
    const n = myHidden().length;
    $('hiddenStatus').textContent = n ? tr(n === 1 ? 'You have hidden 1 link on this device.' : `You have hidden ${n} links on this device.`) : tr('You have not hidden any links.');
    $('unhideAll').hidden = !n;
  }
  $('unhideAll').addEventListener('click', () => {
    store.set('hiddenLinks', []); markHidden(); applyFilters({ panel: false }); drawBase(); renderPanel(); renderHiddenCount();
    announce('All hidden links are shown again.');
  });
  $('restoreFile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || j.app !== 'Bible Connections' || !(j.type === 'backup' || j.type === 'notes')) throw new Error('format');
      const n = mergeBackup(j.type === 'notes' ? { notes: j.notes } : (j.data || {}));
      $('backupStatus').textContent = `Restored ${n} item${n === 1 ? '' : 's'}. Reloading…`;
      track('restore');
      setTimeout(() => location.reload(), 900);
    } catch {
      $('backupStatus').textContent = 'That file could not be read. Choose a backup made by Bible Connections.';
    }
    e.target.value = '';
  });

  // ---------- Save everything for offline ----------
  $('offlineBtn').addEventListener('click', async () => {
    const btn = $('offlineBtn'), st = $('offlineStatus');
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
      st.textContent = 'Offline saving needs the installed app or a reload of this page first. Reload, then try again.';
      return;
    }
    btn.disabled = true;
    try {
      if (navigator.storage && navigator.storage.persist) await navigator.storage.persist().catch(() => false);
      const S = await loadStrongs();
      const files = ['data/strongs.json', 'data/strongs-lite.json', 'data/entities.json', 'data/places.json', 'data/equiv.json', 'data/words.json', 'content/book-intros.json', 'content/reflect.json', 'content/timeline.json', 'content/prophecy.json', 'vendor/qrcode.js'];
      for (let b = 0; b < BOOKS.length; b++) files.push(`data/text/${b}.json`);
      for (const sh of new Set(Object.keys(S).map(c => c.slice(0, 3)))) files.push(`data/lex/${sh}.json`);
      let done = 0, failed = 0;
      const queue = [...files];
      const worker = async () => {
        while (queue.length) {
          const u = queue.shift();
          try { const r = await fetch(u); if (!r.ok) failed++; else await r.arrayBuffer(); } catch { failed++; }
          done++;
          if (done % 8 === 0 || done === files.length) st.textContent = `Saving ${done} of ${files.length} files…`;
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      store.set('offlineSaved', Date.now());
      st.textContent = failed ? `Saved ${files.length - failed} of ${files.length} files. Try again with a better connection to finish.` : 'Everything is saved for offline use on this device.';
      announce(st.textContent);
      track('offline/save');
    } catch {
      st.textContent = 'Saving stopped. Check your connection and try again.';
    }
    btn.disabled = false;
  });
  if (store.get('offlineSaved', 0)) $('offlineStatus').textContent = 'Saved for offline use on this device. Save again to refresh.';

  // ---------- Shareable image for a verse study ----------
  async function studyImage(v) {
    await loadStudyText();
    const W = 1080, H = 1350, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const font = (w, sz, fam = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, Arial, sans-serif') => `${w} ${sz}px ${fam}`;
    const b = BOOKS[verseBook[v]], intro = INTROS[b.osis];
    ctx.fillStyle = '#0b0b0f'; ctx.fillRect(0, 0, W, H);
    // a thin band in the colour of the book's group, like the map
    ctx.fillStyle = CATEGORIES[b.cat].dark; ctx.fillRect(0, 0, W, 14);
    const L = 90;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#3cc2b1'; ctx.font = font(700, 30);
    ctx.fillText(tr('Passage study').toUpperCase(), L, 120);
    ctx.fillStyle = '#fff'; ctx.font = font(800, 92);
    ctx.fillText(refLabel(v), L, 230);
    let y = 300;
    if (intro) {
      ctx.fillStyle = 'rgba(235,235,245,.75)'; ctx.font = font(400, 32);
      // whole sentences only, up to three lines
      const sentences = (loc(intro, 'about')).match(/[^.!?]+[.!?]+/g) || [];
      let text = sentences[0] || '';
      for (const sen of sentences.slice(1)) { if (wrapText(ctx, text + sen, W - 2 * L).length > 3) break; text += sen; }
      for (const line of wrapText(ctx, text.trim(), W - 2 * L).slice(0, 3)) { ctx.fillText(line, L, y); y += 44; }
    }
    // the original words of the verse
    try {
      const t = await loadBookText(verseBook[v]);
      const words = (t.v[v - t.s] || '').split('~').filter(Boolean).map(w => w.split('|')[0]);
      if (words.length) {
        const heb = verseBook[v] < 39;
        y += 40;
        ctx.font = font(400, 46, heb ? '"SBL Hebrew", "Ezra SIL", "Noto Serif Hebrew", "Times New Roman", serif' : '"Gentium Plus", "Noto Serif", "Times New Roman", serif');
        ctx.fillStyle = '#ffd43b';
        ctx.direction = heb ? 'rtl' : 'ltr'; ctx.textAlign = heb ? 'right' : 'left';
        const lines = wrapText(ctx, words.join(' '), W - 2 * L).slice(0, 3);
        for (const line of lines) { ctx.fillText(line, heb ? W - L : L, y); y += 62; }
        ctx.direction = 'ltr'; ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(235,235,245,.6)'; ctx.font = font(400, 24);
        ctx.fillText(tr(heb ? 'Original Hebrew text' : 'Original Greek text'), L, y); y += 30;
      }
    } catch { /* image works without the original words */ }
    // strongest connections
    const seen = new Set(), conns = [];
    // one line per passage: skip a range that starts where an earlier one did
    for (const i of focusList) {
      const start = F[i] === v ? T[i] : F[i], o = F[i] === v ? refLabel(T[i], E[i]) : refLabel(F[i]);
      if (!seen.has(start)) { seen.add(start); conns.push(o); }
      if (conns.length === 4) break;
    }
    if (conns.length) {
      y += 50;
      ctx.fillStyle = '#3cc2b1'; ctx.font = font(700, 28); ctx.fillText(tr('Connects to').toUpperCase(), L, y); y += 52;
      ctx.fillStyle = '#fff'; ctx.font = font(600, 40);
      for (const r of conns) { ctx.fillText(r, L, y); y += 54; }
    }
    const q = ((REFLECT[b.cat] || {})[LANG] || (REFLECT[b.cat] || {}).en || [])[1];
    if (q && y < H - 330) {
      y += 40;
      ctx.fillStyle = 'rgba(235,235,245,.9)'; ctx.font = font(500, 34);
      for (const line of wrapText(ctx, q, W - 2 * L).slice(0, 3)) { ctx.fillText(line, L, y); y += 46; }
    }
    ctx.fillStyle = '#fff'; ctx.font = font(700, 38); ctx.fillText('Bible Connections', L, H - 130);
    ctx.fillStyle = 'rgba(235,235,245,.7)'; ctx.font = font(400, 26);
    ctx.fillText(`${location.host}${location.pathname}`, L, H - 88);
    ctx.font = font(400, 20);
    ctx.fillText(tr('Original text: STEP Bible (CC BY 4.0). Cross references: OpenBible.info (CC BY 4.0).'), L, H - 52);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const file = new File([blob], `${b.osis}-${verseChap[v]}-${verseNum[v]}-study.png`, { type: 'image/png' });
    track('share/study-image');
    if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ files: [file] }); return; } catch { /* fall back to download */ }
    }
    downloadBlob(blob, file.name);
    announce('Study image saved.');
  }


  // how many connections touch each verse, worked out once, for ranking suggestions
  let verseDeg = null;
  function verseDegree() {
    if (verseDeg) return verseDeg;
    verseDeg = new Uint32Array(TOTAL);
    for (let i = 0; i < N; i++) { verseDeg[F[i]]++; if (T[i] !== F[i]) verseDeg[T[i]]++; }
    return verseDeg;
  }
  // ---------- Search suggestions (books, recent searches, topics, people and places) ----------
  function attachSuggest(input, submit) {
    const list = document.createElement('ul');
    list.className = 'vpick-list suggest-list'; list.id = input.id + 'Suggest'; list.setAttribute('role', 'listbox'); list.hidden = true;
    list.setAttribute('aria-label', 'Suggestions');
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', list.id);
    const wrap = input.closest('.search-row') || input.parentElement;
    wrap.style.position = 'relative'; wrap.append(list);
    let items = [], active = -1;
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
    const setActive = (i) => {
      active = i;
      list.querySelectorAll('[role=option]').forEach((li, k) => li.classList.toggle('active', k === i));
      if (i >= 0) input.setAttribute('aria-activedescendant', `${list.id}-${i}`); else input.removeAttribute('aria-activedescendant');
    };
    const pick = (i) => { input.value = items[i].value; close(); submit(); };
    const build = () => {
      const q = input.value.trim(), n = norm(q);
      const out = [];
      let badRef = '';
      const add = (value, label, kind) => { if (out.length < 8 && !out.some(o => o.value.toLowerCase() === value.toLowerCase())) out.push({ value, label, kind }); };
      if (!q) for (const r of store.get('searches', [])) add(r, r, 'Recent');
      else {
        // a book name, with any chapter and verse typed after it
        const m = q.match(/^([1-3]?\s*[^\d:]+?)\s*(\d+(?:\s*[:.]\s*\d*)?)?\s*$/);
        if (m) {
          const bi = findBook(m[1], true);
          const tail = m[2] ? ' ' + m[2].replace(/\s+/g, '').replace('.', ':') : '';
          if (bi >= 0) {
            const b = BOOKS[bi], cv = (m[2] || '').replace(/\s+/g, '').replace('.', ':').split(':');
            const c = +cv[0];
            // a reference that does not exist is caught as you type ("John has 21 chapters")
            if (cv[0] && (c < 1 || c > b.chapters.length)) { badRef = tr(`${b.name} has ${b.chapters.length} chapters.`); }
            else if (cv.length === 2 && cv[1] && (+cv[1] < 1 || +cv[1] > b.chapters[c - 1])) { badRef = tr(`${b.name} ${c} has ${b.chapters[c - 1]} verses.`); }
            else if (cv.length === 2) {
              // "John 3:" or "John 3:1": verses of that chapter starting with what is typed, most connected first
              const start = b.chapterStart[c - 1], count = b.chapters[c - 1], deg = verseDegree();
              const vs = [...Array(count).keys()].map(k => k + 1).filter(v => !cv[1] || String(v).startsWith(cv[1])).sort((x, y) => deg[start + y - 1] - deg[start + x - 1] || x - y);
              for (const v of vs.slice(0, 6)) add(`${b.name} ${c}:${v}`, `${b.name} ${c}:${v}`, 'Verse');
            } else if (cv[0]) {
              add(b.name + tail, b.name + tail, 'Chapter');
              // "Psalm 2": also Psalm 20, 21, 22, 23 and the other chapters starting with 2, in order
              const chs = [...Array(b.chapters.length).keys()].map(k => k + 1).filter(ch => ch !== c && String(ch).startsWith(cv[0])).slice(0, 5);
              for (const ch of chs) add(`${b.name} ${ch}`, `${b.name} ${ch}`, 'Chapter');
            } else add(b.name, b.name, 'Book');
          }
          const nb = norm(m[1]);
          if (nb.length >= 2) for (const b of BOOKS) if (norm(b.name).startsWith(nb)) add(b.name + tail, b.name + tail, 'Book');
        }
        for (const r of store.get('searches', [])) if (norm(r).includes(n) && n.length >= 2) add(r, r, 'Recent');
        if (n.length >= 3) {
          const nm = (x) => loc(x, 'name');
          for (const t of TOPICS || []) if (norm(nm(t)).includes(n) || (t.words || []).some(w => w.startsWith(n))) add(t.words[0], nm(t), 'Topic');
          for (const p of PEOPLE || []) if (norm(nm(p)).startsWith(n)) add((p.words || [p.name])[0], nm(p), p.type === 'place' ? 'Place' : 'Person');
        }
      }
      items = out;
      if ((!out.length && !badRef) || document.activeElement !== input) { close(); return; }
      list.innerHTML = (badRef ? `<li class="suggest-note" role="presentation"><span>${esc(badRef)}</span></li>` : '')
        + out.map((o, i) => `<li role="option" id="${list.id}-${i}" data-i="${i}" aria-selected="false"><span>${esc(o.label)}</span><span class="muted">${esc(tr(o.kind))}</span></li>`).join('');
      list.hidden = false; input.setAttribute('aria-expanded', 'true'); setActive(-1);
    };
    let blurTimer = 0;
    input.addEventListener('input', build);
    input.addEventListener('focus', () => { clearTimeout(blurTimer); build(); });
    input.addEventListener('keydown', (e) => {
      if (list.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        // moving past either end returns to what was typed
        e.preventDefault();
        let next = active + (e.key === 'ArrowDown' ? 1 : -1);
        if (next >= items.length) next = -1; else if (next < -1) next = items.length - 1;
        setActive(next);
      }
      else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(active); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    });
    list.addEventListener('mousedown', (e) => e.preventDefault());
    list.addEventListener('click', (e) => { const li = e.target.closest('[role=option]'); if (li) pick(+li.dataset.i); });
    input.addEventListener('blur', () => { clearTimeout(blurTimer); blurTimer = setTimeout(close, 120); });
    input.form && input.form.addEventListener('submit', close);
  }

  // ---------- How are you feeling? and Surprise me ----------
  const FEELINGS = [['Anxious', 'anxiety'], ['Afraid', 'fear'], ['Grieving', 'comfort'], ['Tired', 'rest'], ['Guilty', 'forgiveness'], ['Angry', 'anger'],
    ['Tempted', 'temptation'], ['Weak', 'strength'], ['Waiting', 'patience'], ['Suffering', 'suffering'], ['Thankful', 'thanks'], ['Joyful', 'joy']];
  function renderFeelings() {
    const box = $('landingFeelings');
    if (box) { box.innerHTML = FEELINGS.filter(([, id]) => (TOPICS || []).some(t => t.id === id)).map(([label, id]) => `<li><button type="button" class="chip" data-feel="${id}">${esc(label)}</button></li>`).join(''); addMore(box); }
  }
  // a long row of chips shows its first six, with More to show the rest
  function addMore(ul, n = 6) {
    if (ul.children.length <= n + 1) { ul.classList.remove('few'); return; }
    ul.classList.add('few');
    ul.insertAdjacentHTML('beforeend', `<li class="more-li"><button type="button" class="chip more-chip" aria-expanded="false">${esc(tr('More'))}</button></li>`);
    ul.querySelector('.more-chip').addEventListener('click', (e) => {
      const open = ul.classList.toggle('few') === false;
      e.currentTarget.setAttribute('aria-expanded', String(open));
      e.currentTarget.textContent = tr(open ? 'Fewer' : 'More');
    });
  }
  function surprise() {
    if (!notedList) connectionOfTheDay();
    if (!notedList || !notedList.length) return;
    const i = notedList[Math.floor(Math.random() * notedList.length)];
    track('surprise');
    selectRef(i, { zoom: true });
    focusPanelHeading();
  }

  // ---------- Keyboard shortcuts ----------
  function openKeys() {
    const d = $('keysDialog');
    if (d.open) return;
    d.showModal(); d.querySelector('.dialog-inner').scrollTop = 0; $('keysTitle').focus({ preventScroll: true });
  }
  $('keysLink').addEventListener('click', () => { el.about.close(); openKeys(); });
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]') || !presenter.hidden) return;
    if (e.key === '?') { e.preventDefault(); openKeys(); }
    else if (e.key === '/') { e.preventDefault(); const box = landing.hidden ? el.search : $('landingQ'); box.focus(); box.select(); }
    else if ((e.key === 's' || e.key === 'S') && !t.closest('button, a')) { e.preventDefault(); if (!landing.hidden) hideLanding(); surprise(); }
    else if ((e.key === 'm' || e.key === 'M') && !t.closest('button, a')) { e.preventDefault(); if (!landing.hidden) hideLanding(); setStage(state.stage === 'places' ? 'arcs' : 'places'); }
  });


  // ---------- Timeline of events (original writing; dates are approximate) ----------
  let timelinePromise = null, TIMELINE = null;
  const loadTimeline = () => (timelinePromise ||= fetchJSON('content/timeline.json').then(d => { TIMELINE = d; return d; }).catch(e => { timelinePromise = null; throw e; }));
  const tl = loc;
  function timelineHTML() {
    if (!TIMELINE) {
      loadTimeline().then(() => { if (state.mode === 'timeline') renderPanel(); }, () => {});
      return ['Timeline', '<div class="loading-msg"><span class="sr-only">Loading the timeline…</span><span class="skeleton" aria-hidden="true"><i></i><i></i><i></i></span></div>'];
    }
    let html = `<p>Key events of the Bible story in order. Choose an event to see its passage and connections, or show a whole period on the map.</p><p class="hint">${esc(tl(TIMELINE, 'note'))}</p>`;
    for (const era of TIMELINE.eras) {
      const evs = TIMELINE.events.filter(e => e.era === era.id);
      if (!evs.length) continue;
      html += `<section class="tl-era"><div class="tl-era-head"><h3>${esc(tl(era, 'name'))}</h3><button type="button" class="btn ghost small" data-action="openEra" data-era="${esc(era.id)}">Show on the map<span class="sr-only">: ${esc(tl(era, 'name'))}</span></button></div><ol class="timeline">`;
      for (const e of evs) {
        const a = osisToIndex(e.ref), z = e.end ? osisToIndex(e.end) : a;
        if (a < 0) continue;
        html += `<li><p class="tl-when">${esc(tl(e, 'when') || '')}</p><p class="tl-title">${esc(tl(e, 'title'))}</p>
          <div class="actions tight">
            <button type="button" class="chip" data-action="focusRange" data-s="${a}" data-e="${z}">${esc(refLabel(a, z))}</button>
            ${e.place ? `<button type="button" class="chip" data-action="openGeoName" data-name="${esc(e.place)}">${esc(e.place)} <span class="muted">place</span></button>` : ''}
            ${miniRead(a)}
          </div></li>`;
      }
      html += '</ol></section>';
    }
    html += '<div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="study">Back to study</button></div>';
    return ['Timeline', html];
  }
  async function openEra(id) {
    const d = await loadTimeline();
    const era = d.eras.find(x => x.id === id);
    if (!era) return;
    const set = new Set();
    for (const e of d.events.filter(x => x.era === id)) {
      const a = osisToIndex(e.ref), z = e.end ? osisToIndex(e.end) : a;
      if (a >= 0) for (let v = a; v <= z; v++) set.add(v);
    }
    const verses = Int32Array.from([...set].sort((x, y) => x - y)), mask = new Uint8Array(TOTAL);
    for (const v of verses) mask[v] = 1;
    track('era/' + id);
    setFocus({ kind: 'words', query: tl(era, 'name'), verses, mask, start: verses[0], end: verses[verses.length - 1] + 1,
      entity: { type: 'era', id, name: tl(era, 'name'), description: `Passages for the events in this period: ${d.events.filter(x => x.era === id).map(x => tl(x, 'title')).join(', ')}.` } }, { zoom: true });
  }

  // ---------- Prophecy and fulfilment (original writing; content/prophecy.json) ----------
  let prophecyPromise = null, PROPHECY = null;
  const loadProphecy = () => (prophecyPromise ||= fetchJSON('content/prophecy.json').then(d => { PROPHECY = d; return d; }).catch(e => { prophecyPromise = null; throw e; }));
  const findChain = (id) => PROPHECY && PROPHECY.groups.flatMap(g => g.chains).find(c => c.id === id);
  const chainStages = (c) => c.stages.map(s => { const a = osisToIndex(s.ref), z = s.end ? osisToIndex(s.end) : a; return { ...s, a, z: z < 0 ? a : z }; }).filter(s => s.a >= 0);
  function prophecyHTML() {
    if (!PROPHECY) {
      loadProphecy().then(() => { if (state.mode === 'prophecy') renderPanel(); }, () => {});
      return ['Prophecy and fulfilment', '<p class="muted">Loading…</p>'];
    }
    let html = '<p>Follow Old Testament promises, covenants and pictures to the New Testament passages that take them up. Choose one to see its stages on the map.</p>';
    html += `<dl class="pr-types">${Object.entries(PROPHECY.types).map(([k, t]) => `<div><dt><span class="pr-badge pr-${k}">${esc(tl(t, 'name'))}</span></dt><dd>${esc(tl(t, 'text'))}</dd></div>`).join('')}</dl>`;
    for (const g of PROPHECY.groups) {
      html += `<h3>${esc(tl(g, 'name'))}</h3><ul class="pr-list">`;
      for (const c of g.chains) {
        const st = chainStages(c);
        html += `<li><button type="button" class="study-card" data-action="openChain" data-id="${esc(c.id)}"><strong>${esc(tl(c, 'title'))}</strong><span><span class="pr-badge pr-${c.type}">${esc(tl(PROPHECY.types[c.type], 'name'))}</span> ${esc(st.map(x => refLabel(x.a)).join(', '))}</span></button></li>`;
      }
      html += '</ul>';
    }
    html += '<div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="study">Back to study</button></div>';
    return ['Prophecy and fulfilment', html];
  }
  function chainHTML() {
    const c = findChain(state.chain.id);
    if (!c) return ['Prophecy and fulfilment', '<p>Sorry, this could not be found.</p>'];
    const st = chainStages(c), type = PROPHECY.types[c.type];
    let html = `<p><span class="pr-badge pr-${c.type}">${esc(tl(type, 'name'))}</span> <span class="muted">${esc(tl(type, 'text'))}</span></p><p>${esc(tl(c, 'summary'))}</p><ol class="chain">`;
    st.forEach((x, n) => {
      html += `<li><span class="chain-num" aria-hidden="true">${n + 1}</span><div><p class="ref">${esc(tl(x, 'label'))}</p>
        <div class="actions tight"><button type="button" class="chip" data-action="focusRange" data-s="${x.a}" data-e="${x.z}">${esc(refLabel(x.a, x.z))}</button>${ext(bibleUrl(x.a, x.z), `Read<span class="sr-only"> ${esc(refLabel(x.a, x.z))} in ${esc(vLabel(settings.version))}</span>`, 'mini-link')}</div></div></li>`;
    });
    html += `</ol><p class="hint">Arcs on the map join each stage to the next. Choose a reference to study it.</p>
      <div class="actions"><button type="button" class="btn ghost small" data-action="replayChain">Play again</button>${shareButtons()}</div>
      <div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="prophecy">All prophecies</button></div>`;
    return [tl(c, 'title'), html];
  }
  let chainTimer = 0;
  function animateChain() {
    clearInterval(chainTimer);
    const C = state.chain;
    if (!C) return;
    if (reducedMotion) { C.shown = C.n; drawOverlay(); return; }
    C.shown = 0; drawOverlay();
    chainTimer = setInterval(() => {
      if (state.mode !== 'chain' || state.chain !== C) { clearInterval(chainTimer); return; }
      C.shown++; drawOverlay();
      if (C.shown >= C.n) clearInterval(chainTimer);
    }, 650);
  }
  async function openChain(id, { push = true } = {}) {
    await loadProphecy();
    const c = findChain(id);
    if (!c) return;
    const st = chainStages(c);
    if (colPlay) { colPlay = null; renderColBar(); }
    state.selected = -1; state.journey = null;
    state.mode = 'chain'; state.chain = { id, n: Math.max(0, st.length - 1), shown: 0, verses: st.map(x => x.a) };
    track('prophecy/' + id);
    updateNav(); drawBase(); renderPanel(); syncURL(push);
    if (st.length > 1) { spanOfPairs(st.slice(1).map((x, n) => [st[n].a, x.a])); animateChain(); }
    announce(`${tl(c, 'title')}: ${st.length} stages.`);
  }

  // ---------- Church page: a sermon series as one link (church.html?d=...) ----------
  const nextSundays = (k) => { const d = today(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); return Array.from({ length: k }, (_, n) => { const x = new Date(d); x.setDate(d.getDate() + 7 * n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }); };
  let churchDraft = null;
  const getChurch = () => (churchDraft ||= store.get('church', null) || { n: '', s: '', rows: nextSundays(4).map(d => ({ d, ref: '', title: '' })), link: '' });
  const saveChurch = () => store.set('church', churchDraft);
  function churchHTML() {
    const C = getChurch();
    let html = `<p>Make a page with your sermon series for your church website, newsletter or slides. It shows this week's passage first, with links to read it on Bible.com and to see its connections. Everything is kept in the link, so there is nothing to sign up for.</p>
      <form id="churchForm" class="church-form" novalidate>
        <div class="field"><label for="chName">Church name</label><input id="chName" type="text" value="${esc(C.n)}" placeholder="e.g. Grace Community Church" autocomplete="organization" maxlength="80"></div>
        <div class="field"><label for="chSeries">Series title</label><input id="chSeries" type="text" value="${esc(C.s)}" placeholder="e.g. The Story of Rescue" maxlength="100"></div>
        <ol class="church-weeks">${C.rows.map((r, n) => `<li><fieldset><legend>Week ${n + 1}</legend>
          <div class="church-row">
            <div class="field"><label for="chD${n}">Date</label><input id="chD${n}" type="date" data-k="d" data-n="${n}" value="${esc(r.d)}"></div>
            <div class="field"><label for="chR${n}">Passage</label><input id="chR${n}" type="text" data-k="ref" data-n="${n}" value="${esc(r.ref)}" placeholder="e.g. John 3:1-16" autocomplete="off"${r.err ? ` aria-invalid="true" aria-describedby="chE${n}"` : ''}></div>
            <div class="field"><label for="chT${n}">Sermon title (optional)</label><input id="chT${n}" type="text" data-k="title" data-n="${n}" value="${esc(r.title)}" maxlength="100"></div>
          </div>
          ${r.err ? `<p class="field-error" id="chE${n}">${esc(r.err)}</p>` : ''}
          <button type="button" class="btn ghost small" data-action="churchRemove" data-n="${n}">Remove<span class="sr-only"> week ${n + 1}</span></button></fieldset></li>`).join('')}</ol>
        <div class="actions"><button type="button" class="btn ghost small" data-action="churchAdd">Add a week</button><button type="submit" class="btn">Make the page</button></div>
      </form>`;
    if (C.link) {
      const embed = `<iframe src="${C.link}&embed=1" title="${esc(C.s || 'Sermon series')}" width="100%" height="520" style="border:0;border-radius:12px;max-width:720px" loading="lazy"></iframe>`;
      html += `<section class="church-result" aria-labelledby="chDone"><h3 id="chDone">Your page is ready</h3>
        <div class="field"><label for="chLink">Link</label><input id="chLink" type="text" readonly value="${esc(C.link)}"></div>
        <div class="actions"><button type="button" class="btn small" data-action="churchCopy" data-what="link">Copy link</button>
          <a class="btn ghost small" href="${esc(C.link)}" target="_blank" rel="noopener">Open the page<span class="sr-only"> (opens in a new tab)</span></a></div>
        <div class="field"><label for="chEmbed">Embed code for your website</label><textarea id="chEmbed" rows="4" readonly>${esc(embed)}</textarea></div>
        <div class="actions"><button type="button" class="btn ghost small" data-action="churchCopy" data-what="embed">Copy embed code</button></div>
        <p class="hint">Change anything above and choose Make the page again for a new link. Your draft is kept on this device.</p></section>`;
    }
    html += '<div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="study">Back to study</button></div>';
    return ['Church page', html];
  }
  function makeChurchPage() {
    const C = getChurch(), w = [];
    let bad = 0;
    for (const r of C.rows) {
      r.err = '';
      if (!r.ref.trim()) continue;
      const x = parseReference(r.ref);
      if (!x || x.error || x.kind === 'book') { r.err = (x && x.error) || 'Enter a passage such as John 3:1-16 or Psalm 23.'; bad++; continue; }
      w.push([r.d, toOsis(x.start), toOsis(x.end - 1), r.title.trim()]);
    }
    if (bad || !w.length) {
      C.link = '';
      if (!w.length && !bad) C.rows[0].err = 'Add at least one passage.';
      saveChurch(); renderPanel();
      announce(tr('Please check the highlighted passages.'));
      requestAnimationFrame(() => { const e = el.panelBody.querySelector('[aria-invalid="true"]') || $('chR0'); if (e) e.focus(); });
      return;
    }
    const data = btoa(unescape(encodeURIComponent(JSON.stringify({ n: C.n.trim(), s: C.s.trim(), w })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const u = new URL('church.html', location.href);
    u.search = `?d=${data}${LANG !== 'en' ? '&lang=' + LANG : ''}${settings.version !== LANGS[LANG].bible ? '&version=' + encodeURIComponent(settings.version) : ''}`;
    C.link = u.toString();
    saveChurch(); track('church/make'); renderPanel();
    announce(tr('Your page is ready.'));
    requestAnimationFrame(() => { const e = $('chLink'); if (e) e.focus(); });
  }
  el.panelBody.addEventListener('input', (e) => {
    const f = e.target.closest('#churchForm');
    if (!f) return;
    const C = getChurch();
    if (e.target.id === 'chName') C.n = e.target.value;
    else if (e.target.id === 'chSeries') C.s = e.target.value;
    else if (e.target.dataset.k) C.rows[+e.target.dataset.n][e.target.dataset.k] = e.target.value;
    saveChurch();
  });
  el.panelBody.addEventListener('submit', (e) => { if (e.target.id === 'churchForm') { e.preventDefault(); makeChurchPage(); } });
  el.panelBody.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action^=church]');
    if (!b) return;
    const C = getChurch(), a = b.dataset.action;
    if (a === 'churchAdd') {
      const last = C.rows[C.rows.length - 1];
      let d = '';
      if (last && last.d) { const x = new Date(last.d + 'T12:00:00'); x.setDate(x.getDate() + 7); d = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }
      C.rows.push({ d, ref: '', title: '' }); saveChurch(); renderPanel();
      requestAnimationFrame(() => { const i = $('chR' + (C.rows.length - 1)); if (i) i.focus(); });
    } else if (a === 'churchRemove') {
      C.rows.splice(+b.dataset.n, 1);
      if (!C.rows.length) C.rows.push({ d: nextSundays(1)[0], ref: '', title: '' });
      saveChurch(); renderPanel(); announce(tr('Week removed.'));
    } else if (a === 'churchCopy') copyText(b.dataset.what === 'link' ? C.link : $('chEmbed').value);
  });

  // ---------- Collections ----------
  const getCollections = () => store.get('collections', []);
  const saveCollections = (c) => store.set('collections', c);
  let colPlay = null;   // { items, name, idx } while stepping through a collection
  function openAddToCollection() {
    const entry = currentEntry();
    if (!entry) { announce('Open a verse, connection, journey step or search first.'); return; }
    const cols = getCollections();
    $('colSelect').innerHTML = cols.map((c, n) => `<option value="${n}">${esc(c.name)} (${c.items.length})</option>`).join('') + '<option value="new">New collection…</option>';
    $('colSelect').value = cols.length ? '0' : 'new';
    $('colNewWrap').hidden = !!cols.length;
    $('colNewName').value = '';
    $('colItemLabel').textContent = entry.label;
    $('collectionDialog').showModal();
  }
  $('colSelect').addEventListener('change', () => { $('colNewWrap').hidden = $('colSelect').value !== 'new'; if (!$('colNewWrap').hidden) $('colNewName').focus(); });
  $('colAdd').addEventListener('click', (e) => {
    e.preventDefault();
    const entry = currentEntry(), cols = getCollections();
    let n = $('colSelect').value;
    if (n === 'new') {
      const name = $('colNewName').value.trim();
      if (!name) { $('colNewName').focus(); return; }
      cols.push({ id: Date.now().toString(36), name, items: [] }); n = cols.length - 1;
    }
    const col = cols[+n];
    if (!col.items.some(x => x.url === entry.url)) col.items.push(entry);
    saveCollections(cols);
    $('collectionDialog').close();
    announce(`Added to ${col.name}.`); flash('Added');
    track('collection/add');
  });
  function encodeCollection(col) {
    const json = JSON.stringify({ n: col.name, i: col.items.map(x => [x.label, x.url]) });
    return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeCollection(s) {
    try {
      const json = decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
      const o = JSON.parse(json);
      return { name: String(o.n).slice(0, 80), items: (o.i || []).slice(0, 50).map(([label, url]) => ({ label: String(label).slice(0, 120), url: String(url).startsWith('?') ? String(url) : '?view=map' })) };
    } catch { return null; }
  }
  function collectionsHTML() {
    const cols = getCollections();
    let html = '<p>Group connections, verses, journey steps and searches into a collection, for a sermon, a lesson or a small group. Use “Add to collection” on any view.</p>';
    if (!cols.length) html += '<p class="muted">You have no collections yet.</p>';
    else html += `<ul class="journey-list">${cols.map((c, n) => `<li class="journey-card"><h3>${esc(c.name)}</h3><p>${c.items.length} item${c.items.length === 1 ? '' : 's'}</p>
      <div class="actions tight"><button type="button" class="btn small" data-action="openCollection" data-n="${n}">Open<span class="sr-only"> ${esc(c.name)}</span></button>
      <button type="button" class="btn ghost small" data-action="deleteCollection" data-n="${n}">Delete<span class="sr-only"> ${esc(c.name)}</span></button></div></li>`).join('')}</ul>`;
    return ['Collections', html + '<div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="study">Back to study</button></div>'];
  }
  function collectionHTML() {
    const col = state.collection;
    let html = col.shared ? '<p class="muted">Someone shared this collection with you.</p>' : '';
    html += `<ol class="series-list">${col.items.map((x, n) => `<li><p class="series-title">${esc(x.label)}</p><div class="actions tight">
      <button type="button" class="btn small" data-action="playCollection" data-idx="${n}">Open</button>
      ${col.shared ? '' : `<button type="button" class="btn ghost small" data-action="removeItem" data-idx="${n}">Remove<span class="sr-only"> ${esc(x.label)}</span></button>`}</div></li>`).join('')}</ol>`;
    if (!col.items.length) html += '<p class="muted">This collection is empty.</p>';
    html += `<div class="actions">${col.items.length ? '<button type="button" class="btn" data-action="playCollection" data-idx="0">Step through</button>' : ''}
      <button type="button" class="btn ghost small" data-action="shareCollection">Share collection</button>
      ${col.items.length ? `<button type="button" class="btn ghost small" data-action="exportCollection" data-format="docx">${esc(tr('Word document'))}</button>
      <button type="button" class="btn ghost small" data-action="exportCollection" data-format="md">${esc(tr('Markdown'))}</button>` : ''}
      ${col.items.length ? `<a class="btn ghost small" href="slides.html?c=${encodeCollection(col)}${LANG !== 'en' ? '&lang=' + LANG : ''}" target="_blank" rel="noopener">Show as slides<span class="sr-only"> (opens in a new tab)</span></a>` : ''}
      ${col.shared ? '<button type="button" class="btn ghost small" data-action="keepCollection">Save to my collections</button>' : ''}
      <button type="button" class="btn ghost small" data-action="mode" data-mode="collections">All collections</button></div>`;
    return [col.name, html];
  }
  // ---------- Sermon prep export: a collection and your notes as a Word document or Markdown ----------
  // Only references, links, the site's own notes and your notes go in: never Bible text.
  let exportLib = null;
  const loadExport = () => (exportLib ||= new Promise((ok, fail) => { const sc = document.createElement('script'); sc.src = 'export.js'; sc.onload = () => ok(window.bcExport); sc.onerror = fail; document.head.append(sc); }));
  function collectionOutline(col) {
    const base = location.origin + location.pathname, mine = getNotes();
    const read = (v) => ({ text: tr('Read {r} on Bible.com').replace('{r}', refLabel(v)), link: bibleUrl(v), kind: 'item' });
    const myNote = (v) => (mine[noteKey(v)] && mine[noteKey(v)].text ? [{ text: tr('My notes on {r}').replace('{r}', refLabel(v)), kind: 'label' }, { text: mine[noteKey(v)].text, kind: 'quote' }] : []);
    const sections = col.items.map(x => {
      const p = new URLSearchParams(x.url.replace(/^[^?]*\?/, '')), paras = [];
      const c = p.get('c'), ref = p.get('ref');
      if (c) {
        const [a, b] = c.split(/[~_]/).map(osisToIndex), i = a >= 0 && b >= 0 ? findRef(a, b) : -1;
        if (i >= 0) {
          const n = noteMap.get(i);
          if (n) paras.push({ text: `${n.type}: ${n.text}` });
          paras.push({ text: tr('{n} readers agree on this link (OpenBible.info)').replace('{n}', V[i].toLocaleString(LANGS[LANG].locale)) });
          paras.push(read(F[i]), read(T[i]));
          paras.push(...myNote(F[i]), ...myNote(T[i]));
        }
      } else if (ref) {
        const r = parseReference(ref);
        if (r && !r.error) {
          paras.push(read(r.start));
          // the strongest connections to follow from here
          const links = [];
          for (let i = 0; i < N; i++) if ((F[i] >= r.start && F[i] < r.end) !== (T[i] >= r.start && T[i] < r.end)) links.push(i);
          links.sort((x2, y) => V[y] - V[x2]);
          if (links.length) {
            paras.push({ text: tr('Strongest connections'), kind: 'label' });
            for (const i of links.slice(0, 5)) {
              const other = F[i] >= r.start && F[i] < r.end ? T[i] : F[i], n = noteMap.get(i);
              paras.push({ text: `${refLabel(other)}${n ? ': ' + n.text : ''}`, kind: 'item' });
            }
          }
          paras.push(...myNote(r.start));
        }
      }
      paras.push({ text: tr('Open in Bible Connections'), link: base + x.url.replace(/^[^?]*/, ''), kind: 'item' });
      return { heading: x.label, paragraphs: paras };
    });
    return {
      title: col.name,
      subtitle: `${tr('Prepared with Bible Connections')} · ${new Date().toLocaleDateString(LANGS[LANG].locale, { day: 'numeric', month: 'long', year: 'numeric' })}`,
      intro: tr('Read each passage in your own Bible or on Bible.com. No Bible text is included here.'),
      sections,
      footer: tr('Cross references from OpenBible.info (CC BY 4.0). Made with bibleconnections.app.'),
    };
  }
  async function exportCollection(format) {
    const col = state.collection;
    try {
      const lib = await loadExport(), outline = collectionOutline(col);
      const blob = format === 'md' ? lib.markdown(outline) : lib.docx(outline);
      const safe = (col.name || 'collection').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'collection';
      downloadBlob(blob, `${safe}.${format === 'md' ? 'md' : 'docx'}`);
      track('collection/export/' + format);
      announce(tr('Downloaded.'));
    } catch { announce(tr('Sorry, the file could not be made. Please try again.')); }
  }
  function openCollection(col, { push = true } = {}) {
    state.mode = 'collection'; state.collection = col; state.selected = -1; state.focus = null; state.journey = null;
    updateNav(); drawBase(); renderPanel(); syncURL(push);
  }
  function renderColBar() {
    const bar = $('colBar');
    bar.hidden = !colPlay;
    if (!colPlay) return;
    $('colBarText').textContent = `${colPlay.name} · ${colPlay.idx + 1} of ${colPlay.items.length}`;
    $('colPrev').disabled = colPlay.idx === 0;
    $('colNext').disabled = colPlay.idx === colPlay.items.length - 1;
  }
  async function playCollection(idx) {
    const col = state.collection || colPlay?.col;
    colPlay = { col, name: col.name, items: col.items, idx };
    history.pushState(null, '', col.items[idx].url); navDepth++;
    await applyLocation();
    renderColBar();
    focusPanelHeading();
  }
  $('colPrev').addEventListener('click', () => playCollection(colPlay.idx - 1));
  $('colNext').addEventListener('click', () => playCollection(colPlay.idx + 1));
  $('colExit').addEventListener('click', () => { const col = colPlay.col; colPlay = null; renderColBar(); openCollection(col); focusPanelHeading(); });

  // ---------- Calendar reminders for reading plans ----------
  function planCalendar() {
    const plan = PLANS.find(p => p.id === state.plan.id), days = planDays(plan);
    const pad = (n) => String(n).padStart(2, '0');
    const fmt = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const esc2 = (x) => String(x).replace(/[\\,;]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
    const start = new Date(); start.setDate(start.getDate() + 1); start.setHours(12, 0, 0, 0);
    // seasonal plans have one reading for each date of the season (Advent, the twelve days of Christmas, Holy Week)
    const adv = planStart(plan);
    const base = location.origin + location.pathname;
    let ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Bible Connections//Reading plan//EN\r\nCALSCALE:GREGORIAN\r\n';
    const done = new Set(planProgress(plan.id).done);
    let n = 0;
    days.forEach((day, d) => {
      if (done.has(d)) return;
      let date;
      if (adv) { date = new Date(adv); date.setDate(adv.getDate() + d); if (date < start) return; }
      else { date = new Date(start); date.setDate(start.getDate() + n++); }
      const url = `${base}?plan=${plan.id}&day=${d + 1}`;
      ics += `BEGIN:VEVENT\r\nUID:${plan.id}-${d + 1}-${fmt(date)}@bibleconnections\r\nDTSTAMP:${fmt(new Date())}T000000Z\r\nDTSTART:${fmt(date)}T070000\r\nDURATION:PT15M\r\n`
        + `SUMMARY:${esc2(`${nameOf(plan)}: day ${d + 1}`)}\r\nDESCRIPTION:${esc2(`${day.title ? day.title + '\n' : ''}${url}`)}\r\nURL:${url}\r\n`
        + 'BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Bible Connections reading\r\nTRIGGER:PT0M\r\nEND:VALARM\r\nEND:VEVENT\r\n';
    });
    ics += 'END:VCALENDAR\r\n';
    downloadBlob(new Blob([ics], { type: 'text/calendar' }), `bible-connections-${plan.id}.ics`);
    track('plan/calendar', plan.id);
    announce('Calendar file downloaded. Open it to add a daily reminder at 7 am.');
  }

  // ---------- Story image (tall image for social media stories) ----------
  function wrapText(ctx, text, maxW) {
    const words = text.split(/\s+/), lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }
  async function storyImage(i) {
    const W = 1080, H = 1920, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const font = (w, s) => `${w} ${s}px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, Arial, sans-serif`;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    // a single glowing arc between the two passages
    const g = ctx.createLinearGradient(140, 0, W - 140, 0);
    g.addColorStop(0, '#da77f2'); g.addColorStop(0.5, '#ffd43b'); g.addColorStop(1, '#38d9a9');
    ctx.strokeStyle = g; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(W / 2, 760, W / 2 - 140, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#ffd60a';
    for (const x of [140, W - 140]) { ctx.beginPath(); ctx.arc(x, 760, 18, 0, Math.PI * 2); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.fillStyle = '#3cc2b1'; ctx.font = font(700, 34);
    ctx.fillText(tr('Connection').toUpperCase(), W / 2, 200);
    ctx.fillStyle = '#fff'; ctx.font = font(700, 64);
    ctx.fillText(refLabel(F[i]), W / 2, 880);
    ctx.fillStyle = 'rgba(235,235,245,.7)'; ctx.font = font(500, 40);
    ctx.fillText(tr('connects to'), W / 2, 950);
    ctx.fillStyle = '#fff'; ctx.font = font(700, 64);
    ctx.fillText(refLabel(T[i], E[i]), W / 2, 1040);
    const n = noteMap.get(i);
    if (n) {
      ctx.font = font(400, 42); ctx.fillStyle = 'rgba(235,235,245,.9)';
      wrapText(ctx, n.text, W - 200).slice(0, 7).forEach((l, k) => ctx.fillText(l, W / 2, 1160 + k * 60));
    }
    ctx.font = font(700, 44); ctx.fillStyle = '#fff'; ctx.fillText('Bible Connections', W / 2, H - 170);
    ctx.font = font(400, 30); ctx.fillStyle = 'rgba(235,235,245,.7)';
    ctx.fillText(`${location.host}${location.pathname}`, W / 2, H - 120);
    ctx.font = font(400, 24); ctx.fillText(tr('Cross references: OpenBible.info (CC BY 4.0)'), W / 2, H - 76);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const file = new File([blob], 'bible-connection-story.png', { type: 'image/png' });
    track('share/story');
    if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ files: [file] }); return; } catch { /* fall back to download */ }
    }
    downloadBlob(blob, file.name);
    announce('Story image saved.');
  }

  // ---------- Christmas share cards (square for posts, tall for stories) ----------
  // The Bible's arcs drawn faintly, as on the map, with the Christmas connections lit. Only references,
  // the site's own words and the address are drawn: never any Bible translation text.
  const CARD_REFS = [['Isa.9.6', 'Luke.2.11'], ['Mic.5.2', 'Matt.2.6'], ['Isa.7.14', 'Matt.1.23'], ['Isa.9.2', 'Matt.4.16'], ['Isa.60.3', 'Matt.2.2'], ['Gen.1.1', 'John.1.1']];
  const CARD_SIZES = { square: [1080, 1080], story: [1080, 1920] };
  const CARD_FILES = { square: 'christmas-card-square.png', story: 'christmas-card-story.png' };
  const cardBlobs = {};
  // the lit arcs: the references on the card, the Christmas journey and the twelve days of Christmas plan
  function cardPairs() {
    const j = JOURNEYS.find(x => x.id === 'christmas'), p = PLANS.find(x => x.season === 'christmas');
    const seen = new Set(), out = [];
    for (const [a, b] of [...CARD_REFS, ...(j ? j.steps : []).map(s => [s.a, s.b]), ...(p ? p.days : []).map(d => [d.a, d.b])]) {
      const va = osisToIndex(a), vb = osisToIndex(b);
      if (va < 0 || vb < 0 || seen.has(va + '-' + vb)) continue;
      seen.add(va + '-' + vb); out.push([va, vb]);
    }
    return out;
  }
  async function drawChristmasCard(kind) {
    const [W, H] = CARD_SIZES[kind], tall = kind === 'story', P = PALETTES.dark;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const sys = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
    const head = (w, s) => `${w} ${s}px "Bricolage Grotesque", ${sys}`, body = (w, s) => `${w} ${s}px ${sys}`;
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
    // the whole Bible along the line, in Bible order, coloured by distance as on the map (dark appearance)
    const m = 60, base = tall ? 1160 : 730, X = (v) => m + (v + 0.5) / TOTAL * (W - 2 * m);
    const wasLight = isLight; isLight = false;
    const cols = Array.from({ length: BUCKETS }, (_, b) => ARC_STYLES.rainbow.color(b / (BUCKETS - 1)));
    isLight = wasLight;
    const bucket = (a, b) => Math.min(BUCKETS - 1, Math.floor(Math.sqrt(Math.abs(b - a) / TOTAL) * BUCKETS));
    const paths = Array.from({ length: BUCKETS }, () => new Path2D());
    let count = 0;
    for (let i = 0; i < N; i++) {
      if (V[i] < DEFAULT_VOTES) continue;
      const a = X(F[i]), b = X(T[i]), r = Math.abs(b - a) / 2;
      if (r < 0.5) continue;
      const path = paths[bucket(F[i], T[i])];
      path.moveTo(Math.max(a, b), base); path.arc((a + b) / 2, base, r, 0, Math.PI, true);
      count++;
    }
    ctx.lineWidth = 1;
    ctx.globalAlpha = Math.min(0.2, 2.6 / Math.sqrt(Math.max(1, count)));
    for (let b = BUCKETS - 1; b >= 0; b--) { ctx.strokeStyle = cols[b]; ctx.stroke(paths[b]); }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = P.line; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(m, base); ctx.lineTo(W - m, base); ctx.stroke();
    // the Christmas connections, lit
    const lit = cardPairs();
    ctx.lineCap = 'round';
    for (const [va, vb] of lit) {
      const a = X(va), b = X(vb), r = Math.abs(b - a) / 2;
      ctx.strokeStyle = ctx.shadowColor = cols[bucket(va, vb)];
      ctx.shadowBlur = 24; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc((a + b) / 2, base, Math.max(r, 1), Math.PI, 0); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = P.marker;
    for (const v of new Set(lit.flat())) { ctx.beginPath(); ctx.arc(X(v), base, 6, 0, Math.PI * 2); ctx.fill(); }
    // words: a dark glow behind them keeps them clear of the arcs
    const locale = LANGS[LANG].locale;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 18;
    const fit = (text, weight, size, maxW, f = body) => { let s = size; ctx.font = f(weight, s); while (s > 16 && ctx.measureText(text).width > maxW) { s -= 2; ctx.font = f(weight, s); } return s; };
    const maxW = W - 160, eyebrow = tr('Christmas').toLocaleUpperCase(locale);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
    ctx.fillStyle = '#3cc2b1';
    fit(eyebrow, 700, tall ? 40 : 34, maxW);
    ctx.fillText(eyebrow, W / 2, tall ? 300 : 120);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    // heading: up to three lines, smaller if a word is too long for the card
    const title = tr('The Word became flesh');
    let hs = tall ? 132 : 96, lines;
    for (;;) {
      ctx.font = head(800, hs);
      lines = wrapText(ctx, title, maxW);
      if ((lines.length <= 3 && lines.every(l => ctx.measureText(l).width <= maxW)) || hs <= 40) break;
      hs -= 4;
    }
    ctx.fillStyle = '#fff';
    let y = tall ? 440 : 220;
    for (const l of lines) { ctx.fillText(l, W / 2, y); y += Math.round(hs * 1.06); }
    y -= Math.round(hs * 1.06);
    ctx.fillStyle = 'rgba(235,235,245,.78)';
    const sub = tr('Promises made, promises kept');
    fit(sub, 500, tall ? 46 : 36, maxW);
    ctx.fillText(sub, W / 2, y + (tall ? 96 : 66));
    // the references, below the line
    const refs = CARD_REFS.slice(0, tall ? 6 : 3).map(([a, b]) => [osisToIndex(a), osisToIndex(b)]).filter(([a, b]) => a >= 0 && b >= 0)
      .map(([a, b]) => `${refLabel(a)} → ${refLabel(b)}`);
    const rs = Math.min(...refs.map(r => fit(r, 700, tall ? 50 : 40, maxW)));
    ctx.font = body(700, rs); ctx.fillStyle = '#fff';
    refs.forEach((r, k) => ctx.fillText(r, W / 2, base + (tall ? 104 : 82) + k * Math.round(rs * 1.4)));
    ctx.fillStyle = '#3cc2b1'; ctx.font = head(700, tall ? 44 : 34);
    ctx.fillText('bibleconnections.app', W / 2, H - (tall ? 220 : 56));
    return new Promise(r => c.toBlob(r, 'image/png'));
  }
  async function openChristmasCard() {
    const d = $('cardDialog');
    if (!d || !N) return;
    if (!d.open) d.showModal();
    track('card/christmas');
    $('cardStatus').textContent = tr('Making the images…');
    // the heading font must be ready before it is drawn on the canvas
    try { await Promise.all([document.fonts.load('800 96px "Bricolage Grotesque"'), document.fonts.load('700 34px "Bricolage Grotesque"')]); } catch { /* system font instead */ }
    for (const kind of Object.keys(CARD_SIZES)) {
      const blob = await drawChristmasCard(kind);
      if (!blob) { $('cardStatus').textContent = tr('Sorry, the image could not be created.'); return; }
      cardBlobs[kind] = blob;
      const img = $(kind === 'square' ? 'cardImgSquare' : 'cardImgStory');
      if (img.src) URL.revokeObjectURL(img.src);
      img.src = URL.createObjectURL(blob);
    }
    $('cardStatus').textContent = '';
    d.dataset.ready = 'true';
  }
  async function saveChristmasCard(kind, share) {
    const blob = cardBlobs[kind];
    if (!blob) return;
    const file = new File([blob], CARD_FILES[kind], { type: 'image/png' });
    track('card/christmas/' + (share ? 'share' : 'save'), kind);
    if (share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: tr('Christmas') }); return; } catch (e) { if (e && e.name === 'AbortError') return; /* otherwise fall back to download */ }
    }
    downloadBlob(blob, file.name);
    $('cardStatus').textContent = tr('Image saved.');
  }
  $('cardDialog').addEventListener('click', (e) => {
    const b = e.target.closest('[data-card-save], [data-card-share]');
    if (b) saveChristmasCard(b.dataset.cardSave || b.dataset.cardShare, !!b.dataset.cardShare);
  });
  // links to ?card=christmas inside the app open the window without reloading the page
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-card]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault(); openChristmasCard();
  });

  // ---------- Describe this view (plain-language summary) ----------
  function describeView() {
    const fmt = (n) => n.toLocaleString(LANGS[LANG].locale);
    const topBooks = (list, side) => {
      const count = new Map();
      for (const i of list) for (const v of side(i)) { const b = verseBook[v]; count.set(b, (count.get(b) || 0) + 1); }
      return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([b, n]) => `${BOOKS[b].name} (${fmt(n)})`);
    };
    if (state.selected >= 0) {
      const i = state.selected, n = noteMap.get(i);
      const same = verseBook[F[i]] === verseBook[T[i]];
      const testament = (v) => (v < NT_START ? 'Old' : 'New');
      return `${refLabel(F[i])} in the ${testament(F[i])} Testament links to ${refLabel(T[i], E[i])} in the ${testament(T[i])} Testament${same ? ', in the same book' : ''}. ${V[i]} people confirmed this link.${n ? ` It is a ${n.type.toLowerCase()} connection.` : ''}`;
    }
    if (state.focus && focusList.length) {
      const f = state.focus;
      const inside = (v) => (f.mask ? f.mask[v] : v >= f.start && v < f.end);
      const others = topBooks(focusList, (i) => [inside(F[i]) ? T[i] : F[i]]);
      const nt = [...focusList].filter(i => (inside(F[i]) ? T[i] : F[i]) >= NT_START).length;
      return `${rangeLabel(f)} has ${fmt(focusList.length)} connections. Most lead to ${others.join(', ')}. ${Math.round(nt / focusList.length * 100)}% reach the New Testament.`;
    }
    if (state.focus) return `${rangeLabel(state.focus)} has no connections with the current filters.`;
    const books = topBooks(filtered, (i) => [F[i], T[i]]);
    return `Showing ${fmt(filtered.length)} connections. The most connected books are ${books.join(', ')}.`;
  }
  function describeAloud() {
    const text = tr(describeView());
    announce(text);
    flash(text.length > 90 ? text.slice(0, 87) + '…' : text);
    track('describe');
  }
  $('describeBtn').addEventListener('click', describeAloud);

  // ---------- Error reports (counted privately with visit stats, at most 3 per visit) ----------
  let errorsSent = 0;
  function reportError(msg) {
    if (errorsSent >= 3) return;
    errorsSent++;
    track('error', String(msg || 'unknown').slice(0, 120));
  }
  window.addEventListener('error', (e) => reportError(e.message));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason && (e.reason.message || e.reason)));

  // ---------- Insights ----------
  let statsCache = null;
  function computeStats() {
    if (statsCache) return statsCache;
    const deg = new Uint32Array(TOTAL), chap = new Uint32Array(chapters.length);
    const chapOf = new Uint16Array(TOTAL);
    chapters.forEach((c, n) => { for (let v = 0; v < c.count; v++) chapOf[c.start + v] = n; });
    const nc = catKeys.length, matrix = Array.from({ length: nc }, () => new Uint32Array(nc));
    const catIdx = BOOKS.map(b => catKeys.indexOf(b.cat));
    let otot = 0, otnt = 0, ntnt = 0;
    for (const i of filtered) {
      const f = F[i], t = T[i];
      deg[f]++; deg[t]++;
      chap[chapOf[f]]++; chap[chapOf[t]]++;
      const a = catIdx[verseBook[f]], b = catIdx[verseBook[t]];
      matrix[Math.min(a, b)][Math.max(a, b)]++;
      const fo = f < NT_START, to = t < NT_START;
      if (fo && to) otot++; else if (!fo && !to) ntnt++; else otnt++;
    }
    const top = (arr, n) => Array.from(arr.keys()).sort((a, b) => arr[b] - arr[a]).slice(0, n).filter(k => arr[k] > 0);
    statsCache = { deg, chap, matrix, otot, otnt, ntnt, topVerses: top(deg, 15), topChapters: top(chap, 10) };
    return statsCache;
  }
  function insightsHTML() {
    const s = computeStats();
    const fmt = (n) => n.toLocaleString(LANGS[LANG].locale);
    const total = Math.max(1, filtered.length);
    const pct = (n) => Math.round(n / total * 100) + '%';
    let html = `<p class="muted">Based on the ${fmt(filtered.length)} connections that match your current filters.</p>
      <dl class="stat-grid">
        <div><dt>Within the Old Testament</dt><dd>${fmt(s.otot)} <span>${pct(s.otot)}</span></dd></div>
        <div><dt>Old to New Testament</dt><dd>${fmt(s.otnt)} <span>${pct(s.otnt)}</span></dd></div>
        <div><dt>Within the New Testament</dt><dd>${fmt(s.ntnt)} <span>${pct(s.ntnt)}</span></dd></div>
      </dl>
      <h3>Most connected verses</h3><ol class="rank-list">`;
    const maxV = s.deg[s.topVerses[0]] || 1;
    for (const v of s.topVerses) html += `<li><button type="button" class="link-btn" data-action="focusVerse" data-v="${v}">${esc(refLabel(v))}</button><span class="bar" style="--w:${s.deg[v] / maxV * 100}%" aria-hidden="true"></span><span class="num">${fmt(s.deg[v])}</span></li>`;
    html += `</ol><h3>Most connected chapters</h3><ol class="rank-list">`;
    const maxC = s.chap[s.topChapters[0]] || 1;
    for (const c of s.topChapters) {
      const ch = chapters[c];
      html += `<li><button type="button" class="link-btn" data-action="focusChapter" data-c="${c}">${esc(BOOKS[ch.book].name)} ${ch.chapter}</button><span class="bar" style="--w:${s.chap[c] / maxC * 100}%" aria-hidden="true"></span><span class="num">${fmt(s.chap[c])}</span></li>`;
    }
    html += `</ol><h3 id="heatTitle">Connections between categories</h3>
      <p class="hint">Stronger color means more connections. Select a cell to show only those connections on the map.</p>
      <div class="heat-wrap" tabindex="0" role="region" aria-labelledby="heatTitle"><table class="heat"><caption class="sr-only">Number of connections between each pair of categories</caption><thead><tr><td></td>`;
    const short = { law: 'Law', history: 'Hist', wisdom: 'Wis', major: 'MjP', minor: 'MnP', gospels: 'Gos', acts: 'Acts', paul: 'Paul', general: 'GenL', revelation: 'Rev' };
    catKeys.forEach(k => { html += `<th scope="col"><abbr title="${esc(CATEGORIES[k].name)}">${short[k]}</abbr></th>`; });
    html += '</tr></thead><tbody>';
    let max = 1;
    for (let a = 0; a < catKeys.length; a++) for (let b = a; b < catKeys.length; b++) max = Math.max(max, s.matrix[a][b]);
    catKeys.forEach((ka, a) => {
      html += `<tr><th scope="row">${esc(CATEGORIES[ka].name)}</th>`;
      catKeys.forEach((kb, b) => {
        const n = s.matrix[Math.min(a, b)][Math.max(a, b)];
        const t = n ? Math.log(n + 1) / Math.log(max + 1) : 0;
        const shown = n >= 1000 ? (Math.round(n / 100) / 10) + 'k' : String(n);
        html += `<td><button type="button" class="heat-cell" style="--t:${t.toFixed(3)}" data-action="heat" data-a="${ka}" data-b="${kb}"
          aria-label="${shown}: ${esc(CATEGORIES[ka].name)} and ${esc(CATEGORIES[kb].name)}, ${fmt(n)} connections"><span>${shown}</span></button></td>`;
      });
      html += '</tr>';
    });
    html += '</tbody></table></div><div class="actions"><button type="button" class="btn ghost small" data-action="mode" data-mode="explore">Back to explore</button></div>';
    return ['Insights', html];
  }

  // ---------- Share / copy ----------
  function shareInfo() {
    const url = location.href;
    if (state.mode === 'journey') {
      const s = currentStep();
      return { title: s.title, text: `${s.title}: ${refLabel(s.ia)} and ${refLabel(s.ib)}\n${s.note}\n${url}`, url };
    }
    if (state.selected >= 0) {
      const i = state.selected, n = noteMap.get(i);
      const text = `${refLabel(F[i])} ↔ ${refLabel(T[i], E[i])}` + (n ? `\n${n.text}` : '') +
        `\n${refLabel(F[i])}: ${bibleUrl(F[i])}\n${refLabel(T[i], E[i])}: ${bibleUrl(T[i], E[i])}`
        + (second() ? `\n${vLabel(second())}: ${bibleUrl(F[i], F[i], false, second())} ${bibleUrl(T[i], T[i], false, second())}` : '') + `\n${url}`;
      return { title: 'Bible connection', text, url };
    }
    if (state.focus) {
      const refs = Array.from(focusList.slice(0, 10), j => `${refLabel(F[j])} ↔ ${refLabel(T[j], E[j])}`).join('\n');
      return { title: `${rangeLabel(state.focus)} connections`, text: `Connections for ${rangeLabel(state.focus)}:\n${refs}\n${url}`, url };
    }
    return { title: 'Bible Connections', text: `Explore the connections across the Bible\n${url}`, url };
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); announce('Copied to clipboard.'); flash('Copied'); }
    catch { announce('Copy failed. Your browser blocked clipboard access.'); flash('Copy failed'); }
  }
  async function share() {
    const info = shareInfo();
    if (navigator.share) { try { await navigator.share({ title: info.title, url: info.url }); } catch { /* cancelled */ } }
    else copyText(info.url);
  }
  // the button itself confirms what happened, for a moment: a checkmark and a word such as Copied
  function confirmBtn(btn, label) {
    if (!btn || btn.dataset.confirming) return;
    const was = btn.innerHTML;
    btn.dataset.confirming = '1';
    btn.classList.add('confirmed');
    btn.innerHTML = btn.classList.contains('icon-action') ? `${ICON('check')}<span>${esc(label)}</span>` : `${ICON('check')} ${esc(label)}`;
    setTimeout(() => { btn.innerHTML = was; btn.classList.remove('confirmed'); delete btn.dataset.confirming; }, 1600);
  }
  let flashT = 0;
  function flash(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('aria-hidden', 'true'); document.body.append(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(flashT); flashT = setTimeout(() => t.classList.remove('show'), 1600);
  }

  // ---------- Offline note ----------
  const showOffline = () => { $('offlineNote').hidden = navigator.onLine; };
  window.addEventListener('offline', () => { showOffline(); announce(tr('You are offline.')); });
  window.addEventListener('online', () => { showOffline(); flash(tr('Back online')); });
  showOffline();

  // ---------- Undo: a change can be taken back for a few seconds instead of asking "Are you sure?" ----------
  let undoFn = null, undoT = 0;
  function offerUndo(msg, fn) {
    undoFn = fn;
    $('undoText').textContent = tr(msg);
    $('undoToast').hidden = false;
    announce(tr(msg) + ' ' + tr('Undo is available for a few seconds.'));
    clearTimeout(undoT); undoT = setTimeout(() => { $('undoToast').hidden = true; undoFn = null; }, 7000);
  }
  $('undoBtn').addEventListener('click', () => {
    const fn = undoFn; undoFn = null; $('undoToast').hidden = true; clearTimeout(undoT);
    if (fn) { fn(); announce(tr('Undone.')); }
  });

  // ---------- Panel events ----------
  el.panelBody.addEventListener('click', (e) => {
    const tracked = e.target.closest('a[data-track]');
    if (tracked) track(tracked.dataset.track);
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.gotoTrail) { track('trail'); goTo(btn.dataset.gotoTrail); return; }
    if (btn.dataset.ref && !btn.dataset.action) {
      // the measure for the verse screen: of the people who open a verse, how many go on to open one of its connections
      if (state.focus && state.focus.kind === 'verse') track('verse/connection');
      selectRef(+btn.dataset.ref); focusPanelHeading(); return;
    }
    const a = btn.dataset.action;
    if (a === 'more') { listShown += PAGE; renderPanel(); el.panelBody.querySelectorAll('.conn-item')[listShown - PAGE]?.focus(); }
    else if (a === 'moreVerses') { versesShown += 40; renderPanel(); el.panelBody.querySelectorAll('.verse-list .link-btn')[versesShown - 40]?.focus(); }
    else if (a === 'zoomRef') zoomToRef(state.selected);
    else if (a === 'focusVerse') { const v = +btn.dataset.v; setFocus({ kind: 'verse', book: verseBook[v], start: v, end: v + 1 }, { zoom: true }); focusPanelHeading(); }
    else if (a === 'focusChapter') { const c = chapters[+btn.dataset.c]; setFocus({ kind: 'chapter', book: c.book, chapter: c.chapter, start: c.start, end: c.start + c.count }, { zoom: true }); focusPanelHeading(); }
    else if (a === 'focusBook') { const b = BOOKS[+btn.dataset.b]; setFocus({ kind: 'book', book: +btn.dataset.b, start: b.start, end: b.end }, { zoom: true }); focusPanelHeading(); }
    else if (a === 'zoomFocus') zoomToRange(state.focus.start, state.focus.end, state.focus.kind === 'verse' ? 40 : 0.6);
    else if (a === 'deselect') { state.selected = -1; drawBase(); renderPanel(); syncURL(true); focusPanelHeading(); }
    else if (a === 'clear') { clearAll(); focusPanelHeading(); }
    else if (a === 'search') { el.search.value = btn.dataset.q; runSearch(); }
    else if (a === 'mode') setMode(btn.dataset.mode);
    else if (a === 'startJourney') { startJourney(+btn.dataset.j); focusPanelHeading(); }
    else if (a === 'stepNext') { goStep(1); focusPanelHeading(); }
    else if (a === 'stepPrev') { goStep(-1); focusPanelHeading(); }
    else if (a === 'present') enterPresenter();
    else if (a === 'qr') openQR();
    else if (a === 'openWord') { openWord(btn.dataset.code).then(focusPanelHeading); }
    else if (a === 'exportNotes') exportNotes();
    else if (a === 'surprise') surprise();
    else if (a === 'toggleGrammar') {
      const on = !store.get('showGrammar', false);
      store.set('showGrammar', on);
      btn.setAttribute('aria-pressed', on); btn.textContent = tr(on ? 'Hide grammar' : 'Show grammar');
      const list = $('origText') && $('origText').querySelector('ol.orig');
      if (list) list.classList.toggle('show-grammar', on);
      announce(on ? 'Grammar shown under each word.' : 'Grammar hidden.');
    }
    else if (a === 'openEra') openEra(btn.dataset.era).then(focusPanelHeading);
    else if (a === 'openChain') openChain(btn.dataset.id).then(focusPanelHeading);
    else if (a === 'setTheme') { el.theme.value = btn.dataset.themeId; el.theme.dispatchEvent(new Event('change')); focusPanelHeading(); }
    else if (a === 'replayChain') animateChain();
    else if (a === 'hideLink' && state.selected >= 0) setHidden(state.selected, true);
    else if (a === 'unhideLink' && state.selected >= 0) setHidden(state.selected, false);
    else if (a === 'focusRange') { const st = +btn.dataset.s, en = +btn.dataset.e; setFocus({ kind: 'verse', book: verseBook[st], start: st, end: en + 1 }, { zoom: true }); focusPanelHeading(); }
    else if (a === 'openGeoName') openGeo(btn.dataset.name).then(focusPanelHeading);
    else if (a === 'studyImage') studyImage(+btn.dataset.v);
    else if (a === 'deleteNote') {
      const all = getNotes(), key = btn.dataset.key, kept = all[key];
      delete all[key]; store.set('notes', all); renderPanel();
      offerUndo('Note deleted.', () => { const n = getNotes(); n[key] = kept; store.set('notes', n); renderPanel(); });
    }
    else if (a === 'placesView') { state.placesView = btn.dataset.view; renderPanel(); }
    else if (a === 'openGeo') { openGeo(+btn.dataset.i).then(focusPanelHeading); }
    else if (a === 'openRoute') openRoute(btn.dataset.id).then(focusPanelHeading);
    else if (a === 'toPlaces') { setStage('places'); requestAnimationFrame(() => $('geo').focus({ preventScroll: true })); }
    else if (a === 'sharedExample') { findShared(btn.dataset.a, btn.dataset.b); focusPanelHeading(); }
    else if (a === 'sharedMap') { sharedOnMap(); focusPanelHeading(); }
    else if (a === 'openSense') { openSense(btn.dataset.code, btn.dataset.sense).then(focusPanelHeading); }
    else if (a === 'addToCollection') openAddToCollection();
    else if (a === 'openCollection') { openCollection(getCollections()[+btn.dataset.n]); focusPanelHeading(); }
    else if (a === 'deleteCollection') {
      const cols = getCollections(), c = cols[+btn.dataset.n];
      const at = +btn.dataset.n;
      cols.splice(at, 1); saveCollections(cols); renderPanel();
      offerUndo('Collection deleted.', () => { const now = getCollections(); now.splice(at, 0, c); saveCollections(now); renderPanel(); });
    }
    else if (a === 'removeItem') {
      const cols = getCollections(), c = cols.find(x => x.name === state.collection.name && x.items.length === state.collection.items.length);
      const at = +btn.dataset.idx, [gone] = state.collection.items.splice(at, 1);
      if (c) { c.items = state.collection.items; saveCollections(cols); }
      renderPanel(); syncURL();
      offerUndo('Removed from collection.', () => {
        state.collection.items.splice(at, 0, gone);
        const all = getCollections(), cc = all.find(x => x.name === state.collection.name);
        if (cc) { cc.items = state.collection.items; saveCollections(all); }
        renderPanel(); syncURL();
      });
    }
    else if (a === 'playCollection') playCollection(+btn.dataset.idx);
    else if (a === 'shareCollection') { copyText(location.href); track('collection/share'); }
    else if (a === 'keepCollection') {
      const cols = getCollections(); cols.push({ id: Date.now().toString(36), name: state.collection.name, items: state.collection.items });
      saveCollections(cols); state.collection.shared = false; renderPanel(); announce('Saved to your collections.');
    }
    else if (a === 'planCalendar') planCalendar();
    else if (a === 'story') storyImage(btn.dataset.ref !== undefined ? +btn.dataset.ref : state.selected);
    else if (a === 'embed') openEmbed();
    else if (a === 'poster') { $('posterDialog').showModal(); }
    else if (a === 'openSettings') { el.settings.showModal(); }
    else if (a === 'focusSearch') { document.body.classList.add('search-open'); if (isPhone()) setSheet('full'); el.search.focus(); }
    else if (a === 'backup') { $('backupBtn').click(); }
    else if (a === 'keys') { $('keysLink').click(); }
    else if (a === 'tour') { startTour(); }
    else if (a === 'openAbout') { $('aboutBtn').dispatchEvent(new MouseEvent('click')); }
    else if (a === 'openPlan') { openPlan(btn.dataset.plan, +btn.dataset.day); track('plan/' + btn.dataset.plan); focusPanelHeading(); }
    else if (a === 'planDay') { openPlan(state.plan.id, +btn.dataset.day); focusPanelHeading(); }
    else if (a === 'clearExplored') {
      const kept = store.get('explored', []);
      store.set('explored', []); exploredSet = null;
      renderPanel(); focusPanelHeading();
      offerUndo('Explored marks cleared.', () => { store.set('explored', kept); exploredSet = null; renderPanel(); });
    }
    else if (a === 'planDone') {
      const done = btn.getAttribute('aria-pressed') !== 'true';
      setPlanDone(state.plan.id, state.plan.day, done);
      if (done) track('plan/day-complete', state.plan.id);
      renderPanel(); el.panelBody.querySelector('[data-action=planDone]')?.focus();
      announce(done ? 'Day marked complete.' : 'Day marked not complete.');
    }
    else if (a === 'entity') { openEntity(btn.dataset.type, btn.dataset.id).then(focusPanelHeading); }
    else if (a === 'answer') answerQuestion(+btn.dataset.v);
    else if (a === 'daily' || a === 'dailyToday') { openDaily(); focusPanelHeading(); }
    else if (a === 'dailyAnswer') answerDaily(+btn.dataset.v);
    else if (a === 'dailyShare') shareDaily(btn);
    else if (a === 'nextQuestion') { newQuestion(); drawBase(); renderPanel(); el.panelBody.querySelector('.answer')?.focus(); }
    else if (a === 'resetGame') { store.set('game', { right: 0, total: 0, streak: 0, best: 0 }); renderPanel(); announce('Score reset.'); }
    else if (a === 'gotoRef') { if (btn.dataset.cotd) track('cotd'); selectRef(+btn.dataset.ref, { zoom: true }); focusPanelHeading(); }
    else if (a === 'save') toggleSave();
    else if (a === 'image') exportImage();
    else if (a === 'goto') goTo(btn.dataset.url);
    else if (a === 'unsave') { removeSaved(btn.dataset.url); renderPanel(); el.panelBody.querySelector('[data-action=goto]')?.focus(); }
    else if (a === 'clearRecent') { store.set('recent', []); renderPanel(); announce('Recently viewed cleared.'); }
    else if (a === 'replayPath') { animatePath(); }
    else if (a === 'presentJourney') { startJourney(+btn.dataset.j); enterPresenter(); }
    else if (a === 'focusRef') { const r = parseReference(btn.dataset.q); if (r && !r.error) { setFocus(r, { zoom: true }); focusPanelHeading(); } }
    else if (a === 'stepConn') { trailStepping = true; stepSelection(+btn.dataset.d); requestAnimationFrame(() => el.panelBody.querySelector(`[data-action="stepConn"][data-d="${btn.dataset.d}"]`)?.focus()); }
    else if (a === 'exportCollection') exportCollection(btn.dataset.format);
    else if (a === 'speak') speakToggle(btn);
    else if (a === 'share') { share(); if (!navigator.share) confirmBtn(btn, tr('Copied')); }
    else if (a === 'copy') { copyText(shareInfo().text); confirmBtn(btn, tr('Copied')); }
    else if (a === 'heat') {
      state.from = 'cat:' + btn.dataset.a; state.to = 'cat:' + btn.dataset.b;
      el.fromSel.value = state.from; el.toSel.value = state.to;
      syncTestament();
      $('filtersBox').open = true;
      state.mode = 'explore'; state.focus = null; state.selected = -1; updateNav();
      applyFilters(); resetView(); syncURL(true); focusPanelHeading();
      announce(`Showing ${filtered.length.toLocaleString(LANGS[LANG].locale)} connections between ${CATEGORIES[btn.dataset.a].name} and ${CATEGORIES[btn.dataset.b].name}.`);
    }
  });
  function scrollPanel() {
    const mobile = matchMedia('(max-width: 860px)').matches;
    if (mobile) {
      // phones: raise the sheet if it is low, then bring the panel to the top of it
      if (sheet.state === 'peek') setSheet('half');
      const box = el.panel.parentElement;
      box.scrollTo({ top: el.panel.offsetTop - $('sheetHandle').offsetHeight, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
    else el.panel.parentElement.scrollTop = el.panel.getBoundingClientRect().top - el.panel.parentElement.getBoundingClientRect().top + el.panel.parentElement.scrollTop - 8;
  }
  // ---------- Details sheet on phones: peek, half or full height, dragged by its handle ----------
  const sheet = { state: 'half', drag: null };
  const SHEET_AT = { peek: 0.26, half: 0.52, full: 0.9 };
  const isPhone = () => matchMedia('(max-width: 860px)').matches;
  function setSheet(state, { animate = true } = {}) {
    const side = el.panel.parentElement, layoutH = side.parentElement.getBoundingClientRect().height;
    sheet.state = state;
    side.classList.toggle('sheet-anim', animate);
    side.style.setProperty('--sheet-h', Math.round(layoutH * SHEET_AT[state]) + 'px');
    const h = $('sheetHandle');
    h.setAttribute('aria-expanded', String(state !== 'peek'));
    h.setAttribute('aria-label', tr(state === 'full' ? 'Show less of the details' : 'Show more details'));
  }
  {
    const h = $('sheetHandle'), side = el.panel.parentElement;
    h.addEventListener('pointerdown', (e) => {
      if (!isPhone()) return;
      try { h.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      sheet.drag = { y: e.clientY, h: side.getBoundingClientRect().height, moved: false };
      side.classList.remove('sheet-anim');
    });
    h.addEventListener('pointermove', (e) => {
      if (!sheet.drag) return;
      const dy = e.clientY - sheet.drag.y;
      if (Math.abs(dy) > 6) sheet.drag.moved = true;
      if (!sheet.drag.moved) return;
      const layoutH = side.parentElement.getBoundingClientRect().height;
      side.style.setProperty('--sheet-h', Math.round(Math.min(layoutH * 0.92, Math.max(layoutH * 0.18, sheet.drag.h - dy))) + 'px');
    });
    const end = () => {
      if (!sheet.drag) return;
      const moved = sheet.drag.moved;
      sheet.drag = null;
      if (!moved) return;   // a tap is handled as a click
      const layoutH = side.parentElement.getBoundingClientRect().height, f = side.getBoundingClientRect().height / layoutH;
      const best = Object.entries(SHEET_AT).sort((a, b) => Math.abs(a[1] - f) - Math.abs(b[1] - f))[0][0];
      setSheet(best);
      h.dataset.dragged = '1';
    };
    h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
    h.addEventListener('click', () => {
      if (h.dataset.dragged) { delete h.dataset.dragged; return; }
      setSheet(sheet.state === 'full' ? 'half' : sheet.state === 'half' ? 'full' : 'half');
    });
    window.addEventListener('resize', () => { if (isPhone()) setSheet(sheet.state, { animate: false }); });
    if (isPhone()) setSheet('half', { animate: false });
    // the map follows the space left above the sheet
    if (window.ResizeObserver) new ResizeObserver(() => { clearTimeout(resize.t); resize.t = setTimeout(() => { resize(); queueGeo(); }, 40); }).observe(el.viz);
  }
  // ---------- Back button at the top of the panel: steps back through what was opened in this visit ----------
  let navDepth = 0;
  const updateBack = () => { $('panelBack').hidden = navDepth <= 0 || isLanding(); };
  $('panelBack').addEventListener('click', () => history.back());
  function focusPanelHeading() {
    requestAnimationFrame(() => { el.panel.focus({ preventScroll: true }); scrollPanel(); });
  }
  function setMode(mode) {
    if (colPlay && mode !== 'explore') { colPlay = null; renderColBar(); }
    if (mode !== 'explore') state.selected = -1;
    state.mode = mode;
    if (mode !== 'journey') state.journey = null;
    if (mode === 'places' && state.stage !== 'places') { state.stage = 'places'; applyStage(); }
    else if (mode !== 'places' && mode !== 'route' && state.stage === 'places') { state.stage = 'arcs'; applyStage(); }
    if (mode === 'places') { state.focus = null; state.route = null; }
    updateNav(); drawBase(); renderPanel(); syncURL(true); focusPanelHeading();
  }
  // the five sections, and which views belong to each one
  const SECTIONS = {
    explore: ['explore', 'places', 'route', 'people', 'topics', 'timeline', 'prophecy', 'chain'],
    journeys: ['journeys', 'journey', 'plans', 'plan', 'game', 'daily', 'church', 'series'],
    study: ['study', 'wordstudy', 'path', 'shared', 'insights'],
    library: ['library', 'notes', 'collections', 'collection'],
    more: ['more'],
  };
  const sectionOf = (mode) => Object.keys(SECTIONS).find(k => SECTIONS[k].includes(mode)) || 'explore';
  function updateNav() {
    const cur = landing.hidden ? sectionOf(state.mode) : '';
    document.querySelectorAll('[data-nav]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.nav === cur)));
  }
  // a tab opens its section; tapping the tab you are on goes back to the start of that section
  function goSection(sec) {
    const here = !hideLanding() && sectionOf(state.mode) === sec;
    track('nav/' + sec);
    if (sec === 'explore') {
      if (here) { state.focus = null; state.selected = -1; computeFocus(); }
      setMode('explore');
      return;
    }
    setMode(sec);
  }

  // ---------- Controls ----------
  function buildSelects() {
    const opts = [`<option value="all">Whole Bible</option>`,
      `<optgroup label="Testaments"><option value="ot">Old Testament</option><option value="nt">New Testament</option></optgroup>`,
      `<optgroup label="Categories">${catKeys.map(k => `<option value="cat:${k}">${CATEGORIES[k].name}</option>`).join('')}</optgroup>`,
      `<optgroup label="Books">${BOOKS.map((b, i) => `<option value="book:${i}">${esc(b.name)}</option>`).join('')}</optgroup>`].join('');
    el.fromSel.innerHTML = opts; el.toSel.innerHTML = opts;
    el.theme.innerHTML += THEMES.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
    el.bookList.innerHTML = BOOKS.map(b => `<option value="${esc(b.name)}">`).join('');
    if (!el.search.dataset.suggest) {
      el.search.dataset.suggest = '1';
      attachSuggest(el.search, () => el.controls.requestSubmit ? el.controls.requestSubmit() : runSearch());
      attachSuggest($('landingQ'), () => $('landingSearch').requestSubmit());
    }
    if (!VERSIONS[settings.version]) settings.version = 'NIV';
    if (settings.version2 && !VERSIONS[settings.version2]) settings.version2 = '';
    const langs = [...new Set([...Object.keys(LANG_NAMES), ...Object.values(VERSIONS).map(v => v.lang || 'en')])];
    const all = langs.map(lang => {
      const vs = Object.entries(VERSIONS).filter(([, v]) => (v.lang || 'en') === lang);
      if (!vs.length) return '';
      const [en, native] = LANG_NAMES[lang] || [lang, lang];
      const label = en === native ? en : `${native} (${en})`;
      return `<optgroup label="${esc(label)}" data-search="${esc(en + ' ' + native + ' ' + lang)}">${vs.map(([k, v]) => `<option value="${k}" data-search="${esc(k + ' ' + (v.code || ''))}">${esc(v.label || k)}: ${esc(v.name)}</option>`).join('')}</optgroup>`;
    }).join('');
    for (const id of ['versionSel', 'readIn']) $(id).innerHTML = all;
    for (const id of ['version2Sel', 'compareWith']) $(id).innerHTML = '<option value="">None</option>' + all;
    if (!pickers.length) for (const id of ['readIn', 'compareWith', 'versionSel', 'version2Sel']) pickers.push(versionPicker($(id)));
    syncVersionSelects();
  }

  // quick testament filter: the same as choosing Old/New Testament in the Between and and fields
  const TESTAMENT = { all: ['all', 'all'], ot: ['ot', 'ot'], nt: ['nt', 'nt'], cross: ['ot', 'nt'] };
  $('testamentSeg').addEventListener('change', (e) => {
    const t = TESTAMENT[e.target.value]; if (!t) return;
    [state.from, state.to] = t; track('testament/' + e.target.value);
    syncControls(); applyFilters(); syncURL(true);
  });
  el.fromSel.addEventListener('change', () => { state.from = el.fromSel.value; syncTestament(); applyFilters(); syncURL(true); });
  el.toSel.addEventListener('change', () => { state.to = el.toSel.value; syncTestament(); applyFilters(); syncURL(true); });
  el.theme.addEventListener('change', () => {
    if (el.theme.value) track('theme/' + el.theme.value); state.theme = el.theme.value; state.focus = null; state.selected = -1; state.mode = 'explore'; state.journey = null; updateNav(); applyFilters(); syncURL(true); });
  el.notesOnly.addEventListener('change', () => { state.notesOnly = el.notesOnly.checked; applyFilters(); syncURL(true); });
  let votesT = 0;
  el.votes.addEventListener('input', () => {
    state.minVotes = +el.votes.value;
    el.votesOut.textContent = el.votes.value;
    clearTimeout(votesT);
    votesT = setTimeout(() => { applyFilters(); syncURL(); }, 60);
  });
  el.controls.addEventListener('change', (e) => {
    if (e.target.name === 'order') {
      state.order = e.target.value; setOrder(state.order); updateCount();
      resetView(false); drawBase(); renderPanel(); syncURL(true);
      track('order/' + state.order);
      announce(state.order === 'chrono' ? 'Books arranged in approximate chronological order.' : 'Books arranged in Bible order.');
      return;
    }
    if (e.target.name === 'colorMode') { state.colorMode = e.target.value; renderLegend(); updateCount(); drawBase(); renderPanel(); syncURL(); }
  });
  el.controls.addEventListener('submit', (e) => { e.preventDefault(); document.body.classList.remove('search-open'); runSearch(); });
  // phones: the search button opens the search box from anywhere, at the top of a full sheet
  $('searchBtn').addEventListener('click', () => {
    if (!landing.hidden) { const q = $('landingQ'); q.scrollIntoView({ block: 'center' }); q.focus(); return; }
    document.body.classList.add('search-open');
    setSheet('full');
    document.querySelector('.sidebar').scrollTop = 0;
    el.search.focus();
  });
  el.search.addEventListener('blur', () => { setTimeout(() => { if (!el.search.value.trim() && document.activeElement !== el.search) document.body.classList.remove('search-open'); }, 200); });
  // phones: More shows Describe and Save image under the Reset button
  $('moreTools').addEventListener('click', () => {
    const box = $('moreTools').closest('.viz-tools'), open = !box.classList.contains('more-open');
    box.classList.toggle('more-open', open); $('moreTools').setAttribute('aria-expanded', String(open));
  });
  for (const id of ['describeBtn', 'saveImage']) $(id).addEventListener('click', () => { $('moreTools').closest('.viz-tools').classList.remove('more-open'); $('moreTools').setAttribute('aria-expanded', 'false'); });

  // Hebrew or Greek typed in the search box, or a Strong's number such as G26 or H7965
  const stripMarks = (x) => x.normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05C7]/g, '').toLowerCase();
  async function originalWordSearch(q) {
    const code = q.toUpperCase().match(/^([GH])0*(\d{1,4})$/);
    const isOrig = /[\u0370-\u03FF\u1F00-\u1FFF\u0590-\u05FF]/.test(q);
    if (!code && !isOrig) return false;
    let S;
    try { S = await loadStrongs(); } catch { el.searchError.textContent = 'Word study could not load. Check your connection and try again.'; return true; }
    if (code) {
      const c = code[1] + code[2].padStart(4, '0');
      if (S[c]) { await openWord(c); focusPanelHeading(); return true; }
      el.searchError.textContent = `No word found for ${q}.`;
      return true;
    }
    const t = stripMarks(q).replace(/[^\p{L}]/gu, '');
    let best = null, bestScore = 0;
    for (const [c, w] of Object.entries(S)) {
      const l = stripMarks(w.l).replace(/[^\p{L}]/gu, '');
      const score = l === t ? 1e6 + w.n : l.startsWith(t) && t.length >= 2 ? 1e3 + w.n : 0;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (best) { await openWord(best); focusPanelHeading(); return true; }
    el.searchError.textContent = `No Hebrew or Greek word found for ${q}.`;
    return true;
  }
  const rememberSearch = (q) => { const list = store.get('searches', []).filter(x => x.toLowerCase() !== q.toLowerCase()); list.unshift(q); store.set('searches', list.slice(0, 8)); };
  async function runSearch() {
    const q = el.search.value.trim();
    el.searchError.textContent = '';
    if (!q) return;
    rememberSearch(q);
    if (await originalWordSearch(q)) return;
    const quoted = /^["“].*["”]$/.test(q);
    const r = quoted ? null : parseReference(q);
    if (r && r.error) { el.searchError.textContent = r.error; return; }
    if (r) { setFocus(r, { zoom: true }); focusPanelHeading(); return; }
    const words = await wordSearch(q.replace(/["“”]/g, ''));
    if (!words) return;
    setFocus(words, { zoom: true });
    focusPanelHeading();
  }
  async function wordSearch(q) {
    const terms = (q.toLowerCase().match(/[a-z]+/g) || []).filter(t => t.length >= 3);
    if (!terms.length) { el.searchError.textContent = 'Type a reference like John 3:16, or a word with at least 3 letters.'; return null; }
    let idx;
    try { idx = await loadWords(); }
    catch { el.searchError.textContent = 'Word search could not load. Check your connection and try again.'; return null; }
    const keys = Object.keys(idx);
    let result = null;
    for (const t of terms) {
      // match the word and its longer forms (shepherd, shepherds, shepherding)
      const set = new Set();
      for (const k of keys) if (k === t || (k.startsWith(t) && k.length - t.length <= 4)) for (const v of decodePostings(idx[k])) set.add(v);
      result = result ? new Set([...result].filter(v => set.has(v))) : set;
      if (!result.size) break;
    }
    if (!result || !result.size) { el.searchError.textContent = tr('No verses found for "{q}". Check the spelling, try a shorter word, or a reference like John 3:16. You can also browse Topics and People in Explore.').replace('{q}', q); return null; }
    const verses = Int32Array.from(result).sort();
    const mask = new Uint8Array(TOTAL);
    for (const v of verses) mask[v] = 1;
    return { kind: 'words', query: q.trim().replace(/\s+/g, ' ') || terms.join(' '), verses, mask, start: verses[0], end: verses[verses.length - 1] + 1 };   // as typed: “Moses”, not “moses”
  }

  // ---------- Translations: one to read in, and an optional one to compare with ----------
  // Searchable translation picker (ARIA combobox). The original <select> stays as the source of truth.
  const fold = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function versionPicker(sel) {
    const wrap = document.createElement('div'); wrap.className = 'vpick';
    const input = document.createElement('input');
    const list = document.createElement('ul');
    input.type = 'text'; input.id = sel.id + 'Pick'; input.className = 'vpick-input';
    input.autocomplete = 'off'; input.spellcheck = false; input.placeholder = 'Type a language or translation';
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', sel.id + 'List');
    list.id = sel.id + 'List'; list.className = 'vpick-list'; list.setAttribute('role', 'listbox'); list.hidden = true;
    const label = document.querySelector(`label[for="${sel.id}"]`);
    if (label) { label.htmlFor = input.id; list.setAttribute('aria-label', label.textContent); }
    sel.hidden = true; sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    sel.after(wrap); wrap.append(input, list);
    let items = [], active = -1;
    const sync = () => { const o = sel.selectedOptions[0]; input.value = o ? o.textContent : ''; };
    const setActive = (i) => {
      active = i;
      list.querySelectorAll('[role=option]').forEach(li => li.classList.toggle('active', +li.dataset.i === i));
      const li = i >= 0 && list.querySelector(`[data-i="${i}"]`);
      if (li) { input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
    };
    const render = (q) => {
      const f = fold(q.trim()); items = []; let html = '';
      const opt = (o) => { items.push(o); const i = items.length - 1; return `<li role="option" id="${list.id}-${i}" data-i="${i}" aria-selected="${o.selected}">${esc(o.textContent)}</li>`; };
      for (const node of sel.children) {
        if (node.tagName === 'OPTION') { if (!f || fold(node.textContent).includes(f)) html += opt(node); continue; }
        const groupHit = f && fold(node.label + ' ' + (node.dataset.search || '')).includes(f);
        const opts = [...node.children].filter(o => !f || groupHit || fold(o.textContent + ' ' + (o.dataset.search || '')).includes(f));
        if (opts.length) html += `<li role="presentation" class="vpick-group">${esc(node.label)}</li>` + opts.map(opt).join('');
      }
      list.innerHTML = html || '<li role="presentation" class="vpick-empty">No translations match</li>';
      const cur = items.indexOf(sel.selectedOptions[0]);
      setActive(!f && cur >= 0 ? cur : (items.length ? 0 : -1));
    };
    const open = () => { if (!list.hidden) return; render(''); list.hidden = false; input.setAttribute('aria-expanded', 'true'); };
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); sync(); };
    const choose = (o) => { const changed = sel.value !== o.value; sel.value = o.value; close(); if (changed) sel.dispatchEvent(new Event('change', { bubbles: true })); };
    input.addEventListener('focus', () => { open(); input.select(); });
    input.addEventListener('click', open);
    input.addEventListener('input', () => { if (list.hidden) { list.hidden = false; input.setAttribute('aria-expanded', 'true'); } render(input.value); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (list.hidden) { open(); return; }
        if (items.length) setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
      } else if (e.key === 'Enter') {
        if (!list.hidden) { e.preventDefault(); if (active >= 0) choose(items[active]); }
      } else if (e.key === 'Escape') {
        if (!list.hidden) { e.preventDefault(); e.stopPropagation(); close(); input.select(); }
      } else if (e.key === 'Tab') close();
    });
    list.addEventListener('mousedown', (e) => e.preventDefault());
    list.addEventListener('click', (e) => { const li = e.target.closest('[role=option]'); if (li) choose(items[+li.dataset.i]); });
    wrap.addEventListener('focusout', (e) => { if (!wrap.contains(e.relatedTarget)) close(); });
    sync();
    return { sync };
  }
  function syncVersionSelects() {
    $('versionSel').value = $('readIn').value = settings.version;
    $('version2Sel').value = $('compareWith').value = settings.version2 || '';
    pickers.forEach(p => p.sync());
  }
  function setVersions(v1, v2) {
    settings.version = VERSIONS[v1] ? v1 : settings.version;
    settings.version2 = v2 && VERSIONS[v2] && v2 !== settings.version ? v2 : '';
    store.set('version', settings.version); store.set('version2', settings.version2);
    syncVersionSelects();
    renderPanel();
    if (!landing.hidden) buildLanding();
    track('translation/' + settings.version + (settings.version2 ? '+' + settings.version2 : ''));
    announce(settings.version2 ? `Reading links open in ${vLabel(settings.version)} and ${vLabel(settings.version2)}.` : `Reading links open in ${vLabel(settings.version)}.`);
  }
  $('readIn').addEventListener('change', () => setVersions($('readIn').value, settings.version2));
  $('compareWith').addEventListener('change', () => setVersions(settings.version, $('compareWith').value));

  // ---------- Header: settings, about, install ----------
  // clicking the dimmed area outside a pop-up closes it, like Escape
  for (const d of document.querySelectorAll('dialog')) {
    let downOutside = false;
    const outside = (e) => { const r = d.getBoundingClientRect(); return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
    d.addEventListener('pointerdown', (e) => { downOutside = outside(e); });
    d.addEventListener('click', (e) => { if (downOutside && outside(e)) d.close(); downOutside = false; });
  }
  $('aboutBtn').addEventListener('click', () => {
    el.about.showModal();
    // start at the top of the window, with the title focused
    const inner = el.about.querySelector('.dialog-inner');
    if (inner) inner.scrollTop = 0;
    $('aboutTitle').focus({ preventScroll: true });
  });
  $('settingsTop').addEventListener('click', () => el.settings.showModal());
  document.querySelectorAll('[data-nav]').forEach(b => b.addEventListener('click', () => goSection(b.dataset.nav)));

  // a small preview of each colour style, from near to far apart
  function renderArcStyles() {
    const box = $('arcStyles');
    if (!box) return;
    box.innerHTML = Object.entries(ARC_STYLES).map(([id, st]) => {
      const stops = [0, 0.25, 0.5, 0.75, 1].map(t => st.color(t)).join(',');
      return `<label class="arc-style"><input type="radio" name="arcStyle" value="${id}"${settings.arcStyle === id ? ' checked' : ''}><span class="arc-swatch" style="background:linear-gradient(90deg,${stops})" aria-hidden="true"></span><span>${esc(st.name)}</span></label>`;
    }).join('');
  }
  function initSettingsForm() {
    const f = $('settingsForm');
    f.querySelector(`input[name=appearance][value="${settings.appearance}"]`).checked = true;
    $('contrastToggle').checked = settings.contrast;
    $('kidsToggle').checked = settings.kids;
    $('readableToggle').checked = settings.readable;
    $('motionToggle').checked = settings.motion;
    renderArcStyles(); renderHiddenCount();
    (f.querySelector(`input[name=textsize][value="${settings.textsize}"]`) || f.querySelector('input[name=textsize]')).checked = true;
    // a language being previewed with ?lang= gets its own option, so the setting still shows what is in use
    if (!f.querySelector(`input[name=language][value="${LANG}"]`)) {
      const seg = f.querySelector('input[name=language]').closest('.segmented');
      seg.insertAdjacentHTML('beforeend', `<label lang="${LANG}"><input type="radio" name="language" value="${LANG}"> ${esc(LANGS[LANG].name)}</label>`);
    }
    f.querySelector(`input[name=language][value="${LANG}"]`).checked = true;
    syncVersionSelects();
    f.addEventListener('change', (e) => {
      if (e.target.name === 'appearance') settings.appearance = e.target.value;
      if (e.target.id === 'contrastToggle') settings.contrast = e.target.checked;
      if (e.target.name === 'textsize') { settings.textsize = e.target.value; store.set('textsize', settings.textsize); track('textsize/' + settings.textsize); }
      if (e.target.name === 'arcStyle') { settings.arcStyle = ARC_STYLES[e.target.value] ? e.target.value : 'rainbow'; store.set('arcStyle', settings.arcStyle); track('arcs/' + settings.arcStyle); }
      if (e.target.id === 'motionToggle') { settings.motion = e.target.checked; store.set('motion', settings.motion); track('motion/' + (settings.motion ? 'on' : 'off')); }
      if (e.target.id === 'readableToggle') { settings.readable = e.target.checked; store.set('readable', settings.readable); track('readable/' + (settings.readable ? 'on' : 'off')); }
      if (e.target.id === 'kidsToggle') { settings.kids = e.target.checked; store.set('kids', settings.kids); track('kids/' + (settings.kids ? 'on' : 'off')); }
      if (e.target.id === 'versionSel' || e.target.id === 'version2Sel') { setVersions($('versionSel').value, $('version2Sel').value); return; }
      if (e.target.name === 'language' && e.target.value !== LANG) {
        store.set('lang', e.target.value);
        if (!store.get('version', null)) settings.version = LANGS[e.target.value].bible;
        const u = new URL(location.href); u.searchParams.delete('lang');
        if (e.target.value !== 'en') u.searchParams.set('lang', e.target.value);
        location.replace(u.toString());
        return;
      }
      store.set('appearance', settings.appearance); store.set('contrast', settings.contrast); store.set('version', settings.version);
      applyAppearance();
    });
  }

  let installEvent = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; el.installBtn.hidden = false; });
  el.installBtn.addEventListener('click', async () => {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice.catch(() => null);
    installEvent = null; el.installBtn.hidden = true;
  });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // registered once the map is ready and the browser is idle, so the offline copy reuses the files the page just
    // downloaded instead of fetching the large map data a second time
    const reg = () => navigator.serviceWorker.register('sw.js').catch(() => { /* offline support unavailable */ });
    const whenReady = () => (document.body.dataset.ready === 'true' ? Promise.resolve() : new Promise(r => new MutationObserver((m, o) => { if (document.body.dataset.ready === 'true') { o.disconnect(); r(); } }).observe(document.body, { attributes: true, attributeFilter: ['data-ready'] })));
    window.addEventListener('load', () => { Promise.race([whenReady(), new Promise(r => setTimeout(r, 15000))]).then(() => (window.requestIdleCallback ? requestIdleCallback(reg, { timeout: 4000 }) : setTimeout(reg, 1000))); });
  }

  // ---------- Landing page ----------
  const landing = $('landing'), layout = document.querySelector('.layout');
  const header = document.querySelector('.site-header');
  const setHeaderH = () => document.documentElement.style.setProperty('--header-real', header.getBoundingClientRect().height + 'px');
  if (window.ResizeObserver) new ResizeObserver(setHeaderH).observe(header);
  setHeaderH();
  const isLanding = () => !landing.hidden;

  function showLanding() {
    landing.hidden = false;
    layout.inert = true;
    updateNav();
    document.body.classList.add('landing-open');
    window.scrollTo(0, 0);
    resetView(false);
    paintHero();
    playLanding();
    renderLandingRecent();
  }
  function hideLanding({ resume = false } = {}) {
    if (landing.hidden) return false;
    if (!resume && state.stage === 'places') { state.stage = 'arcs'; applyStage(); }
    store.set('visited', true);
    landing.hidden = true;
    layout.inert = false;
    updateNav();
    document.body.classList.remove('landing-open');
    window.scrollTo(0, 0);
    return true;
  }
  // The hero picture is a copy of the real map, drawn at the full-Bible view.
  function paintHero() {
    const hero = $('heroCanvas');
    if (!hero || landing.hidden || !N || !view.W) return;
    hero.parentElement.classList.remove('is-loading');
    const w = hero.clientWidth, h = hero.clientHeight;
    if (!w || !h) return;
    const dpr = view.dpr;
    hero.width = Math.round(w * dpr); hero.height = Math.round(h * dpr);
    const ctx = hero.getContext('2d');
    const sw = TOTAL * view.k + 8, sh = TOTAL * view.k / 2 + BAR_MAX + 12;
    const sx0 = view.tx - 4, sy0 = view.ty - TOTAL * view.k / 2 - 4;
    const scale = Math.min(w / sw, h / sh);
    const dw = sw * scale, dh = sh * scale;
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, hero.width, hero.height);
    // line the Old and New Testament timeline up with the drawn map
    const axis = $('landingAxis'), inset = (w - dw) / 2 + 4 * scale;
    if (axis) { axis.style.marginLeft = axis.style.marginRight = `${Math.max(0, inset)}px`; }
    if (glr && glr.ok) {
      const gd = glr.canvas.width / view.W;
      ctx.drawImage(glr.canvas, sx0 * gd, sy0 * gd, sw * gd, sh * gd, (w - dw) / 2 * dpr, (h - dh) / 2 * dpr, dw * dpr, dh * dpr);
    }
    ctx.drawImage(el.base, sx0 * dpr, sy0 * dpr, sw * dpr, sh * dpr, (w - dw) / 2 * dpr, (h - dh) / 2 * dpr, dw * dpr, dh * dpr);
    // keep the plain picture, so one verse's arcs can be drawn over it
    demo.base = document.createElement('canvas'); demo.base.width = hero.width; demo.base.height = hero.height;
    demo.base.getContext('2d').drawImage(hero, 0, 0);
    demo.g = { sx0, sy0, scale, ox: (w - dw) / 2, oy: (h - dh) / 2, dpr, tx: view.tx, ty: view.ty, k: view.k };
    if (demo.v < 0) startDemo(); else drawDemo(1);
  }

  // ---------- Welcome page demo: one verse's arcs light up across the whole Bible ----------
  // The rest of the map fades, the verse's strongest connections are drawn from it, and a caption and
  // three of the passages it connects to appear underneath, each one tap away.
  const DEMO_REFS = ['John 3:16', 'Isaiah 53:5', 'Genesis 3:15'];
  const demo = { base: null, g: null, v: -1, links: [], step: 0, timer: 0, raf: 0, pinned: false };
  function demoLinks(v) {
    // counted the same way as the verse pages (/verse/john-3-16/): each passage or passage range once
    const best = new Map();
    for (let i = 0; i < N; i++) {
      if (F[i] !== v && T[i] !== v) continue;
      const [o, z] = F[i] === v ? [T[i], E[i]] : [F[i], F[i]];
      const key = o + '-' + z, c = best.get(key);
      if (c === undefined || V[c[1]] < V[i]) best.set(key, [o, i]);
    }
    return [...best.values()].sort((a, b) => V[b[1]] - V[a[1]]);
  }
  function drawDemo(p) {
    const hero = $('heroCanvas');
    if (!hero || !demo.base || !demo.g || demo.v < 0) return;
    const ctx = hero.getContext('2d'), G = demo.g, d = G.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(demo.base, 0, 0);
    ctx.globalAlpha = isLight ? 0.78 : 0.74; ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, hero.width, hero.height); ctx.globalAlpha = 1;
    const X = (v) => (G.ox + (G.tx + (POS[v] + 0.5) * G.k - G.sx0) * G.scale) * d;
    const Y = (G.oy + (G.ty - G.sy0) * G.scale) * d;
    const xv = X(demo.v), top = demo.links.slice(0, 48), maxV = top.length ? V[top[0][1]] : 1;
    ctx.lineCap = 'round';
    for (const [o, i] of top) {
      const xo = X(o), cx = (xv + xo) / 2, r = Math.abs(xo - xv) / 2;
      if (r < 0.5) continue;
      ctx.strokeStyle = colorOf(i);
      ctx.globalAlpha = 0.45 + 0.55 * Math.sqrt(V[i] / maxV);
      ctx.lineWidth = Math.max(1, 1.6 * d * (0.6 + 0.4 * V[i] / maxV));
      ctx.beginPath();
      if (xo > xv) ctx.arc(cx, Y, r, Math.PI, Math.PI + Math.PI * p);
      else ctx.arc(cx, Y, r, 2 * Math.PI, 2 * Math.PI - Math.PI * p, true);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = isLight ? '#000' : '#fff';
    ctx.beginPath(); ctx.arc(xv, Y, 4.5 * d, 0, 2 * Math.PI); ctx.fill();
  }
  function showDemo(v, { animate = true } = {}) {
    if (v < 0 || !N) return;
    demo.v = v; demo.links = demoLinks(v);
    const loc = LANGS[LANG].locale, ref = refLabel(v), n = demo.links.length;
    $('demoCaption').innerHTML = `<strong>${esc(ref)}</strong> ${esc(tr('connects to {n} passages across the Bible. Each arc joins two passages that point to each other.').replace('{n}', n.toLocaleString(loc)))}`;
    $('demoCards').innerHTML = demo.links.slice(0, 3).map(([o, i]) => `<li><button type="button" class="demo-card" data-action="gotoRef" data-ref="${i}">
      <span class="demo-ref">${esc(refLabel(o))}</span><span class="demo-sub">${esc(tr(verseBook[o] >= 39 ? 'New Testament' : 'Old Testament'))} · ${esc(tr('{n} votes').replace('{n}', V[i].toLocaleString(loc)))}</span></button></li>`).join('');
    $('heroCanvas').setAttribute('aria-label', `${ref}: ${n} connections drawn across the Bible`);
    cancelAnimationFrame(demo.raf);
    if (!animate || document.documentElement.dataset.motion !== 'on') { drawDemo(1); return; }
    const t0 = performance.now(), D = 1100;
    const tick = (t) => { const q = Math.min(1, (t - t0) / D); drawDemo(1 - Math.pow(1 - q, 3)); if (q < 1) demo.raf = requestAnimationFrame(tick); };
    demo.raf = requestAnimationFrame(tick);
  }
  // a few examples in turn (when animations are on), then it rests on the first one
  function startDemo() {
    clearTimeout(demo.timer); demo.step = 0;
    const at = (k) => { const r = parseReference(DEMO_REFS[k]); return r && !r.error ? r.start : -1; };
    showDemo(at(0));
    if (document.documentElement.dataset.motion !== 'on') return;
    const next = () => {
      if (landing.hidden) return;
      if (!demo.pinned) { demo.step = (demo.step + 1) % DEMO_REFS.length; showDemo(at(demo.step)); }
      if (demo.step !== 0 || demo.pinned) demo.timer = setTimeout(next, 5200);
    };
    demo.timer = setTimeout(next, 5200);
  }
  // the suggested verses under the search box preview their arcs on the picture
  for (const chip of document.querySelectorAll('[data-hero-q]')) {
    const preview = () => { const r = parseReference(chip.dataset.heroQ); if (r && !r.error && N) { demo.pinned = true; showDemo(r.start); } };
    chip.addEventListener('pointerenter', preview); chip.addEventListener('focus', preview);
    chip.addEventListener('pointerleave', () => { demo.pinned = false; }); chip.addEventListener('blur', () => { demo.pinned = false; });
  }
  // Welcome page animations: the picture is drawn from Genesis to Revelation, the numbers count up,
  // and sections ease in as they scroll into view. Everything ends in its normal resting state.
  let revealObserver = null;
  function playLanding() {
    if (document.documentElement.dataset.motion !== 'on' || landing.hidden) return;
    landing.classList.remove('play'); void landing.offsetWidth; landing.classList.add('play');
    if ('IntersectionObserver' in window) {
      if (!revealObserver) revealObserver = new IntersectionObserver((entries) => {
        for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); revealObserver.unobserve(en.target); }
      }, { rootMargin: '0px 0px -8% 0px' });
      for (const sec of landing.querySelectorAll('.landing-inner > *')) { sec.classList.add('reveal'); sec.classList.remove('in'); revealObserver.observe(sec); }
    }
  }
  // the guide and roadmap pages open in the same language as the site
  if (LANG !== 'en') for (const a of document.querySelectorAll('#footGuide, #footRoadmap, #churchesLink, a.lang-link')) a.setAttribute('href', a.getAttribute('href') + '?lang=' + LANG);
  function buildLanding() {
    playLanding();
    const S = window.SERIES || {};
    $('landingSeries').hidden = !S.enabled;
    if (S.enabled) $('landingSeries').innerHTML = `<p class="eyebrow">Current series</p><h3 class="series-name">${esc(S.title)}</h3><p>${esc(S.description || '')}</p><button type="button" class="btn" data-start="series">See the passages</button>`;
    $('aboutVersion').textContent = VERSION;
    const cotd = connectionOfTheDay();
    $('landingCotd').hidden = cotd < 0;
    if (cotd >= 0) $('landingCotd').innerHTML = cotdHTML(cotd).replace('<div class="cotd">', `<div class="cotd"><p class="eyebrow">${esc(tr('Connection of the day'))}</p>`);
    renderLandingRecent();
    renderSeasonBanner();
    renderYourPlan();
    // the timeline under the picture: Old and New Testament widths match their share of verses
    $('landingAxis').style.setProperty('--ot', BOOKS[39].start / TOTAL);
    renderFeelings();

  }
  landing.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.goto) { if (btn.dataset.resume) track('home/continue'); hideLanding({ resume: true }); goTo(btn.dataset.goto); return; }
    if (btn.dataset.heroQ) { track('home/try'); $('landingQ').value = btn.dataset.heroQ; $('landingSearch').requestSubmit(); return; }
    if (btn.dataset.action === 'story') { storyImage(+btn.dataset.ref); return; }
    if (btn.dataset.action === 'shareAdvent') {
      const pg = ['christmas', 'lent', 'holyweek'].includes(btn.dataset.page) ? btn.dataset.page : 'advent';
      track('season/share/' + pg);
      const url = new URL(withLangLink(pg + '.html'), location.href).href;
      const title = nameOf(PLANS.find(x => x.season === pg) || { name: 'Bible Connections' });
      if (navigator.share) navigator.share({ title, url }).catch(() => { /* cancelled */ }); else { copyText(url); confirmBtn(btn, tr('Copied')); }
      return;
    }
    if (btn.dataset.action === 'gotoRef') { hideLanding(); track('cotd'); selectRef(+btn.dataset.ref, { zoom: true }); focusPanelHeading(); return; }
    if (btn.dataset.seasonPlan) { hideLanding(); track('season/' + btn.dataset.seasonPlan); openPlan(btn.dataset.seasonPlan, +btn.dataset.day); focusPanelHeading(); return; }
    if (btn.dataset.seasonJourney) { hideLanding(); startJourney(+btn.dataset.seasonJourney, 0); focusPanelHeading(); return; }
    if (btn.dataset.start) track('home/' + btn.dataset.start);
    if (btn.dataset.start === 'map') {
      resetState(); resetView(false);   // the whole map, fresh: your last place stays under Continue
      hideLanding(); syncURL(true); el.viz.focus(); maybeShowTips();
      announce(`Map of ${filtered.length.toLocaleString(LANGS[LANG].locale)} connections. Use the details panel or arrow keys to explore.`);
    }
    else if (btn.dataset.start === 'journeys') { hideLanding(); setMode('journeys'); }
    else if (btn.dataset.start === 'series') { hideLanding(); setMode('series'); }
    else if (['study', 'wordstudy', 'plans'].includes(btn.dataset.start)) { hideLanding(); setMode(btn.dataset.start); }
    else if (btn.dataset.start === 'surprise') { hideLanding(); surprise(); }
    else if (btn.dataset.start === 'daily') { hideLanding(); openDaily(); }
    else if (btn.dataset.feel) { hideLanding(); track('feeling/' + btn.dataset.feel); openEntity('topic', btn.dataset.feel).then(focusPanelHeading); }
    else if (btn.dataset.start === 'passage') { hideLanding(); el.search.value = 'John 3:16'; runSearch(); focusPanelHeading(); }
    else if (btn.dataset.theme) {
      hideLanding();
      el.theme.value = btn.dataset.theme;
      el.theme.dispatchEvent(new Event('change'));
      focusPanelHeading();
    }
  });
  $('landingSearch').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('landingQ').value.trim();
    if (!q) { $('landingQ').focus(); return; }
    track('home/search');
    hideLanding();
    el.search.value = q;
    runSearch().then(focusPanelHeading);
  });
  // Home keeps your place: the welcome page offers to continue where you were
  let lastPlace = null;
  function goHome() {
    const here = landing.hidden ? currentEntry() : null;
    if (here) lastPlace = here;
    showLanding();
    syncURL(true);
    landing.querySelector('[data-start=map]').focus();
  }
  $('homeLink').addEventListener('click', (e) => { e.preventDefault(); goHome(); });

  // ---------- "You're viewing" bar and start over ----------
  function resetState() {
    colPlay = null; renderColBar();
    Object.assign(state, { minVotes: DEFAULT_VOTES, from: 'all', to: 'all', theme: '', notesOnly: false, focus: null, selected: -1, mode: 'explore', journey: null, colorMode: 'distance', order: 'bible' });
    if (POS) setOrder('bible');
    // going home or starting over always comes back to the connections map, not the places map
    state.route = null;
    if (state.stage === 'places') { state.stage = 'arcs'; applyStage(); }
    syncControls(); renderLegend(); el.search.value = ''; el.searchError.textContent = '';
    updateNav(); applyFilters();
  }
  // three different resets, so nothing is lost by accident:
  // Clear all (what you are looking at and the filters), Reset filters (only the filters), Reset settings (in Settings, asks first)
  function startOver() {
    resetState(); resetView(); syncURL(true);
    el.viz.focus();
    announce('Back to the whole Bible. All filters and selections cleared.');
  }
  function resetFilters() {
    Object.assign(state, { minVotes: DEFAULT_VOTES, from: 'all', to: 'all', theme: '', notesOnly: false, colorMode: 'distance', order: 'bible' });
    if (POS) setOrder('bible');
    syncControls(); renderLegend(); applyFilters(); syncURL(true);
    announce(tr('Filters reset.'));
  }
  $('resetAll').addEventListener('click', resetFilters);
  $('resetSettings').addEventListener('click', () => {
    if (!confirm(tr('Reset all settings to how they were at first? Your notes, saved items and collections are kept.'))) return;
    for (const k of ['appearance', 'arcStyle', 'contrast', 'kids', 'motion', 'readable', 'textsize', 'version', 'version2', 'showGrammar', 'secOpen']) { try { localStorage.removeItem('bc.' + k); } catch { /* storage unavailable */ } }
    location.reload();
  });

  function contextItems() {
    const items = [];
    const selName = (v) => (v === 'ot' ? 'Old Testament' : v === 'nt' ? 'New Testament' : v.startsWith('cat:') ? CATEGORIES[v.slice(4)].name : BOOKS[+v.slice(5)].name);
    if (state.mode === 'journey' && state.journey) items.push(['journey', `Journey: ${JOURNEYS[state.journey.j].name}, step ${state.journey.step + 1}`]);
    if (state.mode === 'plan' && state.plan) items.push(['mode', `Reading plan: ${nameOf(PLANS.find(p => p.id === state.plan.id))}, day ${state.plan.day + 1}`]);
    if (state.mode === 'collection' && state.collection) items.push(['mode', `Collection: ${state.collection.name}`]);
    if (state.mode === 'series') items.push(['mode', (window.SERIES || {}).title || 'Series']);
    if (state.mode === 'route' && state.route && ROUTES) items.push(['mode', `Route: ${loc(ROUTES.find(r => r.id === state.route), 'name')}`]);
    if (state.mode === 'chain' && state.chain && PROPHECY) items.push(['mode', `Prophecy: ${tl(findChain(state.chain.id), 'title')}`]);
    // sections are shown by the highlighted tab; this bar lists only what you chose to look at
    if (state.mode === 'path' && state.path && state.path.edges) items.push(['mode', `Link: ${state.path.fromLabel} to ${state.path.toLabel}`]);
    if (state.theme) items.push(['theme', `Theme: ${THEMES.find(t => t.id === state.theme).name}`]);
    if (state.from !== 'all' || state.to !== 'all') items.push(['between', `Between ${state.from === 'all' ? 'Whole Bible' : selName(state.from)} and ${state.to === 'all' ? 'Whole Bible' : selName(state.to)}`]);
    if (state.minVotes !== DEFAULT_VOTES) items.push(['votes', `Strength ${state.minVotes}+ votes`]);
    if (state.notesOnly) items.push(['notes', 'Only with notes']);
    if (state.order === 'chrono') items.push(['order', 'Chronological order']);
    if (state.focus && state.mode === 'explore') {
      const en = state.focus.entity;
      items.push(['focus', en ? `${{ person: 'Person', place: 'Place', topic: 'Topic', word: 'Original word' }[en.type]}: ${en.name}` : state.focus.kind === 'words' ? `Word: ${rangeLabel(state.focus)}` : rangeLabel(state.focus)]);
    }
    if (state.selected >= 0 && state.mode === 'explore') items.push(['selected', `${refLabel(F[state.selected])} ↔ ${refLabel(T[state.selected], E[state.selected])}`]);
    return items;
  }
  function renderContext() {
    const bar = $('contextBar');
    if (!bar || !N) return;
    const items = contextItems();
    if (EMBED) {
      $('embedTitle').textContent = items.map(x => x[1]).join(' · ') || 'The whole Bible';
      $('embedOpen').href = cleanUrl();
    }
    bar.hidden = !items.length;
    if (!items.length) { $('contextList').innerHTML = ''; return; }
    $('contextList').innerHTML = items.map(([k, label]) =>
      `<li class="ctx-chip"><span>${esc(label)}</span><button type="button" class="ctx-x" data-clear="${k}" aria-label="Remove ${esc(label)}">${ICON('x')}</button></li>`).join('');
  }
  $('contextBar').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.id === 'startOver') { startOver(); return; }
    const k = btn.dataset.clear;
    if (k === 'journey' || k === 'mode') { setMode('explore'); }
    else if (k === 'theme') { state.theme = ''; el.theme.value = ''; state.focus = null; state.selected = -1; applyFilters(); }
    else if (k === 'between') { state.from = state.to = 'all'; el.fromSel.value = el.toSel.value = 'all'; applyFilters(); }
    else if (k === 'votes') { state.minVotes = DEFAULT_VOTES; syncControls(); applyFilters(); }
    else if (k === 'notes') { state.notesOnly = false; syncControls(); applyFilters(); }
    else if (k === 'order') { state.order = 'bible'; setOrder('bible'); syncControls(); updateCount(); resetView(false); drawBase(); }
    else if (k === 'focus') { state.focus = null; state.selected = -1; focusList = new Int32Array(0); el.search.value = ''; drawBase(); renderPanel(); resetView(); }
    else if (k === 'selected') { state.selected = -1; drawBase(); renderPanel(); }
    syncURL(true);
    announce('Removed. ' + (contextItems().length ? '' : 'Showing the whole Bible.'));
    // keep keyboard focus in the bar so several items can be removed in a row
    requestAnimationFrame(() => ($('contextList').querySelector('.ctx-x') || $('startOverAlt') || el.viz).focus());
  });

  // ---------- URL state (shareable links, back button) ----------
  let restoring = false;
  function syncURL(push = false) {
    let url;
    // the welcome page keeps a language that came from the link, so ?lang=pt stays in Portuguese
    if (isLanding()) url = location.pathname + (urlLang && LANGS[urlLang] && urlLang !== 'en' ? '?lang=' + urlLang : '');
    else {
      const p = new URLSearchParams();
      if (state.minVotes !== DEFAULT_VOTES) p.set('min', state.minVotes);
      if (state.from !== 'all') p.set('from', state.from);
      if (state.to !== 'all') p.set('to', state.to);
      if (state.theme) p.set('theme', state.theme);
      if (state.notesOnly) p.set('notes', '1');
      if (state.colorMode !== 'distance') p.set('color', state.colorMode);
      if (state.order !== 'bible') p.set('order', state.order);
      if (LANG !== 'en') p.set('lang', LANG);
      if (EMBED) { p.set('embed', '1'); const cl = new URLSearchParams(location.search).get('colors'); if (cl) p.set('colors', cl); }
      if (state.mode === 'journey' && state.journey) { p.set('journey', JOURNEYS[state.journey.j].id); p.set('step', state.journey.step + 1); }
      else if (state.mode === 'plan' && state.plan) { p.set('plan', state.plan.id); p.set('day', state.plan.day + 1); }
      else if (state.mode === 'path' && state.path && state.path.fromLabel) p.set('path', `${state.path.fromLabel}~${state.path.toLabel}`);
      else if (state.mode === 'shared' && state.shared && state.shared.aLabel) p.set('shared', `${state.shared.aLabel}~${state.shared.bLabel}`);
      else if (state.mode === 'collection' && state.collection) p.set('collection', encodeCollection(state.collection));
      else if (state.mode === 'chain' && state.chain) p.set('prophecy', state.chain.id);
      else if (state.mode === 'route' && state.route) p.set('route', state.route);
      else if (state.mode === 'daily' && state.daily) p.set('daily', state.daily.key === dateKey(today()) ? '' : state.daily.key);
      else if (['journeys', 'insights', 'series', 'path', 'study', 'plans', 'people', 'topics', 'game', 'wordstudy', 'collections', 'notes', 'places', 'shared', 'timeline', 'prophecy', 'church', 'library', 'more'].includes(state.mode)) p.set('view', state.mode);
      else {
        if (state.focus) {
          if (state.focus.entity) p.set(state.focus.entity.type, state.focus.entity.id);
          else if (state.focus.kind === 'words') p.set('q', state.focus.query); else p.set('ref', rangeLabel(state.focus));
        }
        if (state.selected >= 0) p.set('c', `${toOsis(F[state.selected])}_${toOsis(T[state.selected])}`);
      }
      if (state.stage === 'places' && !['places', 'route'].includes(state.mode)) p.set('stage', 'places');
      if (![...p.keys()].filter(k => k !== 'lang' && k !== 'embed' && k !== 'colors').length) p.set('view', 'map');
      url = `?${p}`.replace(/([?&]daily)=(?=&|$)/, '$1');
    }
    renderContext();
    const current = location.search || location.pathname;
    if (url === current || (url === location.pathname && !location.search)) return;
    if (push && !restoring) { history.pushState(null, '', url); navDepth++; }
    else history.replaceState(null, '', url);
    updateBack();
    if (push && !restoring && !EMBED) recordRecent();
    const sb = el.panelBody.querySelector('[data-action=save]');
    if (sb) { const on = isSaved(); sb.setAttribute('aria-pressed', on); sb.innerHTML = `${ICON(on ? 'starFill' : 'star')}<span>${esc(tr(on ? 'Saved' : 'Save'))}</span>`; }
  }
  function readURL() {
    const p = new URLSearchParams(location.search);
    if (p.has('min')) state.minVotes = Math.min(40, Math.max(3, +p.get('min') || DEFAULT_VOTES));
    const validSel = (v) => v && [...el.fromSel.options].some(o => o.value === v);
    if (validSel(p.get('from'))) state.from = p.get('from');
    if (validSel(p.get('to'))) state.to = p.get('to');
    if (THEMES.some(t => t.id === p.get('theme'))) state.theme = p.get('theme');
    if (p.get('color') === 'category') state.colorMode = 'category';
    state.order = p.get('order') === 'chrono' ? 'chrono' : 'bible';
    if (POS) setOrder(state.order);
    state.notesOnly = p.get('notes') === '1';
    syncControls();
    return p;
  }
  const TESTAMENT_OF = { all: 'all|all', ot: 'ot|ot', nt: 'nt|nt', cross: 'ot|nt' };
  function syncTestament() {
    const tk = Object.keys(TESTAMENT_OF).find(k => TESTAMENT_OF[k] === `${state.from}|${state.to}` || TESTAMENT_OF[k] === `${state.to}|${state.from}`);
    for (const r of document.querySelectorAll('#testamentSeg input')) r.checked = r.value === tk;
  }
  function syncControls() {
    el.votes.value = state.minVotes; el.votesOut.textContent = state.minVotes;
    el.fromSel.value = state.from; el.toSel.value = state.to; el.theme.value = state.theme; el.notesOnly.checked = state.notesOnly;
    syncTestament();
    el.controls.querySelector(`input[value="${state.colorMode}"]`).checked = true;
    el.controls.querySelector(`input[name=order][value="${state.order}"]`).checked = true;
  }
  function findRef(a, b) {
    let best = -1;
    for (let i = 0; i < N; i++) if ((F[i] === a && T[i] === b) || (F[i] === b && T[i] === a)) { if (best < 0 || V[i] > V[best]) best = i; }
    return best;
  }
  async function restoreFromURL(p) {
    const wantPlaces = p.get('stage') === 'places' || p.get('view') === 'places' || !!p.get('route');
    if ((state.stage === 'places') !== wantPlaces) { state.stage = wantPlaces ? 'places' : 'arcs'; applyStage(); }
    // ?poster=1 opens the poster dialog (linked from the Support page)
    if (p.get('poster') && !$('posterDialog').open) setTimeout(() => $('posterDialog').showModal(), 0);
    if (p.get('search')) { setTimeout(() => { document.body.classList.add('search-open'); if (isPhone()) setSheet('full'); el.search.focus(); }, 0); return; }
    if (p.get('route')) { await openRoute(p.get('route'), { push: false }); return; }
    if (p.has('daily')) { openDaily(p.get('daily'), { push: false }); return; }
    const jn = JOURNEYS.findIndex(j => j.id === p.get('journey'));
    if (jn >= 0) { startJourney(jn, Math.min(journeySteps[jn].length, Math.max(1, +p.get('step') || 1)) - 1); return; }
    if (p.get('plan')) { openPlan(p.get('plan'), (+p.get('day') || 1) - 1, { push: false }); return; }
    for (const type of ['person', 'place', 'topic']) if (p.get(type)) { await openEntity(type, p.get(type)); return; }
    if (p.get('path')) { const [a, b] = p.get('path').split('~'); findPath(a || '', b || '', { push: false }); return; }
    if (p.get('collection')) { const col = decodeCollection(p.get('collection')); if (col) { col.shared = !getCollections().some(c => c.name === col.name && c.items.length === col.items.length); openCollection(col, { push: false }); return; } }
    if (p.get('word')) { await openWord(p.get('word')); return; }
    if (p.get('geo')) { await openGeo(p.get('geo')); return; }
    if (p.get('era')) { await openEra(p.get('era')); return; }
    if (p.get('prophecy')) { await openChain(p.get('prophecy'), { push: false }); return; }
    if (p.get('shared')) { const [a, b] = p.get('shared').split('~'); findShared(a, b || '', { push: false }); return; }
    if (['journeys', 'insights', 'series', 'path', 'study', 'plans', 'people', 'topics', 'game', 'wordstudy', 'collections', 'notes', 'places', 'shared', 'timeline', 'prophecy', 'church', 'library', 'more'].includes(p.get('view') === 'me' ? 'library' : p.get('view'))) { state.mode = p.get('view') === 'me' ? 'library' : p.get('view'); updateNav(); drawBase(); renderPanel(); return; }
    if (p.get('text') || p.get('title') || p.get('url')) {
      // shared into the installed app from another app: open the first Bible reference in the text, or search for it
      const txt = [p.get('text'), p.get('title')].filter(Boolean).join(' ').replace(/https?:\/\/\S+/g, ' ').trim().slice(0, 300);
      // a Bible.com link (bible.com/bible/111/JHN.3.16.NIV) names the book by its USFM code
      const u = (p.get('url') || p.get('text') || '').match(/bible\.com\/(?:[a-z-]+\/)*\d+\/([1-3]?[A-Z]{2,3})\.(\d+)(?:\.(\d+))?/);
      const ub = u && BOOKS.find(b => b.usfm === u[1]);
      if (ub) { const r = parseReference(`${ub.name} ${u[2]}${u[3] ? ':' + u[3] : ''}`); if (r && !r.error) { setFocus(r, { zoom: true }); return; } }
      const m = txt.match(/(?:[1-3]\s?)?[\p{L}]+\.?\s+\d{1,3}(?:[:.]\d{1,3}(?:-\d{1,3})?)?/gu) || [];
      for (const c of m) { const r = parseReference(c); if (r && !r.error) { setFocus(r, { zoom: true }); return; } }
      if (txt) { el.search.value = txt.slice(0, 80); const w = await wordSearch(txt.slice(0, 80)); if (w) setFocus(w, { zoom: true }); }
      return;
    }
    if (p.get('ref')) { const r = parseReference(p.get('ref')); if (r && !r.error) setFocus(r, { zoom: !p.get('c') }); }
    else if (p.get('q')) { el.search.value = p.get('q'); const w = await wordSearch(p.get('q')); if (w) setFocus(w, { zoom: true }); }
    if (p.get('c')) {
      const [a, b] = p.get('c').split(/[~_]/).map(osisToIndex);
      const i = a >= 0 && b >= 0 ? findRef(a, b) : -1;
      if (i >= 0) {
        // make sure a shared connection is visible even if the default filters would hide it
        if (!filtered.includes(i)) {
          Object.assign(state, { minVotes: Math.max(3, Math.min(state.minVotes, V[i])), from: 'all', to: 'all', theme: '', notesOnly: false });
          syncControls(); applyFilters({ panel: false });
        }
        selectRef(i, { zoom: true });
      }
    }
  }
  // Load the page state described by the current address (start-up and back/forward buttons).
  async function applyLocation() {
    restoring = true;
    try {
      Object.assign(state, { minVotes: DEFAULT_VOTES, from: 'all', to: 'all', theme: '', notesOnly: false, focus: null, selected: -1, mode: 'explore', journey: null, colorMode: 'distance', order: 'bible' });
    if (POS) setOrder('bible');
      const p = readURL();
      renderLegend(); updateNav(); applyFilters();
      // ?card=christmas opens the Christmas share cards over the welcome page or the map
      if (p.get('card') === 'christmas') setTimeout(openChristmasCard, 0);
      if (![...p.keys()].filter(k => !['embed', 'colors', 'motion', 'today', 'lang', 'card'].includes(k)).length && !EMBED) { showLanding(); return; }
      hideLanding();
      const hasDetail = ['journey', 'ref', 'q', 'c', 'path', 'plan', 'person', 'place', 'topic', 'word'].some(k => p.has(k));
      if (!hasDetail) resetView(false);
      await restoreFromURL(p);
      maybeShowTips();
    } finally {
      restoring = false;
      syncURL();
    }
  }
  window.addEventListener('popstate', () => { navDepth = Math.max(0, navDepth - 1); updateBack(); if (N) applyLocation(); });

  // ---------- Optional privacy-friendly usage stats (off unless set in content/config.json) ----------
  function loadAnalytics() {
    const a = (CONFIG && CONFIG.analytics) || {};
    // respect Do Not Track and Global Privacy Control
    if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    let src = '', attrs = {};
    if (a.provider === 'goatcounter' && /^[a-z0-9-]+$/i.test(a.goatcounterCode || '')) {
      src = 'https://gc.zgo.at/count.js'; attrs = { 'data-goatcounter': `https://${a.goatcounterCode}.goatcounter.com/count` };
    } else if (a.provider === 'plausible' && /^[a-z0-9.-]+$/i.test(a.plausibleDomain || '')) {
      src = 'https://plausible.io/js/script.js'; attrs = { 'data-domain': a.plausibleDomain };
    }
    if (!src) return;
    const sc = document.createElement('script');
    sc.async = true; sc.src = src;
    for (const [k, v] of Object.entries(attrs)) sc.setAttribute(k, v);
    document.head.append(sc);
    $('aboutStats').hidden = false;
  }

  // ---------- Boot ----------
  async function init() {
    if (EMBED) { document.body.classList.add('embed'); $('embedBar').hidden = false; }
    applyAppearance();
    try { await loadData(); }
    catch { el.loading.textContent = 'Sorry, the data could not be loaded. Please refresh the page.'; return; }
    startTranslating();
    buildSelects();
    loadAnalytics();
    prepareJourneys();
    initSettingsForm();
    resize();
    el.loading.remove();
    const ph = $('vizPh'); if (ph) ph.remove();
    buildLanding();
    // fetch the book introductions quietly once the page is up
    (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => loadStudyText());
    await applyLocation();
    if (!isLanding() && location.search !== '?view=map' && !matchMedia('(max-width: 860px)').matches) requestAnimationFrame(scrollPanel);
    // phones: a link to something specific opens the details sheet half way; the plain map keeps it low
    if (isPhone()) setSheet(state.focus || state.selected >= 0 || state.mode !== 'explore' ? 'half' : 'peek', { animate: false });
    document.body.dataset.ready = 'true';
  }
  init();
})();
