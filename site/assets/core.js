/* Gambal site engine: shared helpers (storage, images, sanitising, video links, the Coin logo).
   Plain script, no modules, so the site also opens straight from disk. */
(function () {
  'use strict';
  var G = (window.G = {});

  /* ---------- small helpers ---------- */
  G.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  /* Links typed in the editor: only web, email and phone addresses (and the site's own #/ pages) are used as links;
     anything else (e.g. "javascript:...") becomes a harmless "#". Returns the address escaped for an href. */
  G.safeURL = function (u) {
    u = String(u == null ? '' : u).trim();
    if (/^www\.|^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/|\?|$)/i.test(u)) u = 'https://' + u; // typed without https://
    return G.esc(/^(https?:|mailto:|tel:|#|\/(?!\/))/i.test(u) ? u : '#');
  };
  /* The end of a link that opens in a new tab: an arrow for the eye (hidden from screen readers, which would read
     "right arrow") and a note for screen readers that a new tab opens. */
  G.NEWTAB = '<span aria-hidden="true"> →</span><span class="sr-only"> (opens in a new tab)</span>';
  G.uid = function (p) { return (p || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  G.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  G.slugify = function (s) {
    var out = String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return out || 'section';
  };
  G.today = function () {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  G.fmtDate = function (iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T12:00:00');
    if (isNaN(d)) return '';
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  };
  G.plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  G.textToHtml = function (t) {
    return String(t || '').split(/\n{2,}/).map(function (p) {
      return p.trim() ? '<p>' + G.esc(p.trim()).replace(/\n/g, '<br>') + '</p>' : '';
    }).join('');
  };

  /* ---------- the DG logo (traced from "1. Logos/DG Logo Main Page.jpeg"; no background) ----------
     Letters use --logo-ink and the drumsticks --logo-gold, so each design (and light mode) can set its own colors. */
  var DG = {"w":567,"h":349,"ink":"M385.3 4L397 3.9L410 4.6L419.9 5.9L429.8 7.8L441.6 11L452.8 14.8L459.8 17.7L470.6 22.9L484.2 31.3L489.3 35.2L498.2 43.2L508.5 48L514.6 52.9L519.9 59.6L522.7 65.9L523.4 69L523.6 72L522.5 75.9L521.2 77.7L519.5 78.9L515.7 80.1L510.5 80L505.1 78.4L499.8 75.7L494.7 71.8L490.4 67.1L485.9 60.6L484.3 59.2L475.5 54L459.5 46L445.7 39.8L433.8 35.8L421 32.7L408 30.6L395 29.8L384 30.2L371 31.6L360.1 33.8L349.2 36.8L338.2 40.8L327.4 45.9L316.6 52.1L306.5 59L298.3 65.8L289.6 74.1L282 82.5L274.3 92.8L267.4 103.9L262.6 113.1L257.8 124.3L253.7 137.1L250.8 150.1L249.5 160L248.8 174L249.5 189L250.7 198L253.7 211.9L258 226.8L255.2 232.7L248.8 243.3L243.3 250.8L242.1 251.3L241.4 251.1L238.2 245.3L232.9 232.7L229.7 223.8L226.8 212.9L224.9 203.8L223.6 195L222.4 181L222.3 170L222.8 160L223.9 150.3L225.9 139.3L228.7 128.1L231.8 118.2L235.1 109.6L239.9 99.3L244.7 90.2L250.4 80.9L256.6 72.2L263.8 63.3L271.9 54.4L286.7 41.2L295.3 34.8L304.3 28.8L313.2 23.7L323.2 18.8L334.6 14.1L344.2 10.8L355.3 7.9L366.2 5.9L375 4.7ZM53.4 6L145 5.9L158.7 6.9L176.6 10L186.9 12.7L197.4 16.1L208.8 20.7L220.9 26.6L229.1 31.5L240.8 39.6L250.8 47.7L255 52.3L254 54.5L240.8 71.3L239.1 72.3L237.8 71.7L222.6 58.9L215.4 54L207.2 49.3L191.6 41.9L182 38.5L171.9 35.8L155.7 32.9L146 32.2L82 32.1L80 32.3L78.6 33.2L78.2 35L78.1 40L78.2 310L78.3 314L78.5 314.9L79.5 315.9L145.8 316L155 315.4L163 314.3L176.8 311.2L186.7 308.1L196.7 304.2L213.1 295.6L220.4 290.9L227.8 285.3L234.3 279.9L242.5 272L252.7 260.2L262.9 245.4L267.9 236.4L272 227.5L277.3 211.9L280.2 199.9L282.1 186.9L282.8 176L282.6 166L281.4 154L280.2 146.1L278.1 137.3L273.5 122L273.4 120L278.1 110.6L287.2 96.8L288.3 95.8L289 95.7L290.1 96.3L290.9 97.7L297.3 111.2L302.2 125.2L306.2 141.1L308.5 157L309.4 174L308.4 191L306.2 205.9L302 222.4L296.3 237.9L289.5 252L279.7 268.2L270.6 280.1L260.2 291.7L248.2 302.6L234.5 313L218.9 322.4L206.8 328.3L191.7 334.1L177.7 338.1L160 341.3L150 342.2L140 342.5L55 342.5L53.2 342.3L52.6 341.8L52 339L52 12L52.1 8ZM530.4 216.9L533 216.1L554 216.1L555.9 216.5L556.8 218L553 231.5L547.2 245.8L539 261.5L530.6 274.2L522.8 284.3L513.2 294.7L502.7 304.2L492 312.5L481.8 319.3L469.6 326.1L456.7 332.1L442.7 337.1L431.7 340.1L421 342.2L405.8 344.1L398 344.5L379.3 344L365 342.3L354.2 340.1L343.3 337.1L332.1 333.3L322.3 329.2L312.2 324.2L301.6 317.9L291.6 310.9L282.2 303.4L275.6 296.8L275.3 296L275.8 294.3L289.3 277.8L290.9 276.9L292.1 277.4L307.8 290.6L322.5 300L331.1 304.4L340.2 308.3L351.3 312.1L359.1 314.3L368.1 316.2L379 317.6L387 318.2L398 318.2L409 317.4L417 316.3L426.9 314.2L436.9 311.4L445.7 308.2L453.4 304.9L468.3 296.8L480.2 288.7L495 275.5L505.3 263.8L515.6 249.1L523.2 234.7Z","stick1":"M15.5 6L18 5.8L20.2 6.2L22.8 7.8L24.7 9.8L26.3 12.2L28.1 16.3L29.6 25L29.6 31L28.5 37L27.1 40.6L24.1 45.7L23.9 48L28 124.1L29.8 165L31.4 327L30.8 333.2L30 335.5L28 338.5L25.8 340.4L23.2 341.7L20 342.6L17 342.8L14 342.5L11 341.6L6.9 338.7L4.6 334.9L3.9 331.8L3.6 328L5.2 167L10.9 48L10.5 45.1L7.9 40.6L6.5 37L5.6 32L5.3 26L6.4 18L8.3 12.9L11.7 8.2Z","stick2":"M543.6 173L553 172.8L556.1 173.2L559.4 175.1L561.9 178.7L563.1 185.1L562.9 190L562.2 193.7L560.9 196.4L559.1 198.6L557.3 199.8L555 200.5L513 199.3L424 193.9L421.7 194.1L416.4 196.9L412.7 198.1L407.4 199L402.3 199L395.6 197.9L389.9 195.6L387.6 193.9L385.7 191.8L384.6 189.9L384.2 188L384.2 186L384.9 183.4L386.5 181L388.5 179L394.3 175.9L401 174.6L406 174.5L411.1 175.2L415.1 176.3L421.2 179.3L425 179.7L490 175.6Z"};
  G.logo = function (o) {
    o = o || {};
    return '<svg class="dg-logo' + (o.cls ? ' ' + o.cls : '') + '" viewBox="0 0 ' + DG.w + ' ' + DG.h + '"' +
      (o.height ? ' width="' + Math.round(o.height * DG.w / DG.h) + '" height="' + o.height + '"' : '') +
      (o.label ? ' role="img" aria-label="' + G.esc(o.label) + '"' : ' aria-hidden="true" focusable="false"') + '>' +
      '<path class="dg-ink" fill-rule="evenodd" d="' + DG.ink + '"/>' +
      '<path class="dg-gold dg-stick1" d="' + DG.stick1 + '"/><path class="dg-gold dg-stick2" d="' + DG.stick2 + '"/></svg>';
  };

  /* ---------- storage (IndexedDB, with an in-memory fallback) ---------- */
  var mem = { kv: {}, images: {} };
  var dbPromise = null;
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      /* If the browser never answers (some private or locked-down modes), carry on without saving. */
      var timer = setTimeout(function () { G.storageWarning = true; resolve(null); }, 3000);
      var done = resolve;
      resolve = function (v) { clearTimeout(timer); done(v); };
      try {
        var req = indexedDB.open(window.THEME.storageKey, 1);
        req.onblocked = function () { G.storageWarning = true; resolve(null); };
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
          if (!db.objectStoreNames.contains('images')) db.createObjectStore('images');
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { G.storageWarning = true; resolve(null); };
      } catch (e) { G.storageWarning = true; resolve(null); }
    });
    return dbPromise;
  }
  function tx(store, mode, fn) {
    return openDB().then(function (db) {
      if (!db) { var m = fn(null); return m && typeof m === 'object' && 'result' in m ? m.result : undefined; }
      return new Promise(function (resolve, reject) {
        var t = db.transaction(store, mode);
        var r = fn(t.objectStore(store));
        t.oncomplete = function () { resolve(r && 'result' in r ? r.result : undefined); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error); };
      });
    });
  }
  G.store = {
    get: function (store, key) {
      return tx(store, 'readonly', function (s) { return s ? s.get(key) : { result: mem[store][key] }; });
    },
    put: function (store, key, val) {
      return tx(store, 'readwrite', function (s) { if (s) return s.put(val, key); mem[store][key] = val; });
    },
    del: function (store, key) {
      return tx(store, 'readwrite', function (s) { if (s) return s.delete(key); delete mem[store][key]; });
    },
    keys: function (store) {
      return tx(store, 'readonly', function (s) { return s ? s.getAllKeys() : { result: Object.keys(mem[store]) }; });
    },
    clear: function (store) {
      return tx(store, 'readwrite', function (s) { if (s) return s.clear(); mem[store] = {}; });
    }
  };

  /* ---------- content ---------- */
  G.defaults = function () {
    var d = G.clone(window.GAMBAL_DEFAULTS);
    if (window.THEME.patchDefaults) window.THEME.patchDefaults(d);
    return d;
  };
  /* Live site: the published content is data/content.json, written by the editor's Publish button. Until the first
     publish (or when opened straight from the folder) the built-in content is used.
     The editor page (admin/index.html) sets SITE_BASE = '../' and IS_EDITOR; admin.js may replace G.fetchLive so a
     signed-in editor reads the content straight from GitHub (the live site can lag a minute behind a publish). */
  G.base = window.SITE_BASE || '';
  G.isEditor = !!window.IS_EDITOR;
  G.media = {}; // published photos: id -> { ext, w, h } (files are media/<id>.<ext> and media/<id>-thumb.<ext>)
  G.fetchLive = function () {
    if (!/^https?:$/.test(location.protocol)) return Promise.resolve(null);
    return fetch(G.base + 'data/content.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  };
  var livePromise = null;
  function fillIn(c) {
    var ds = window.GAMBAL_DEFAULTS.settings;
    c.settings = c.settings || {};
    Object.keys(ds).forEach(function (k) { if (c.settings[k] === undefined) c.settings[k] = G.clone(ds[k]); });
    // A design may reshape content saved under an older page layout.
    if (window.THEME.migrate) window.THEME.migrate(c);
    return c;
  }
  /* After a publish the editor already knows what is live; no need to read it again. */
  G.setPublished = function (c) { livePromise = Promise.resolve(G.clone(c)); };
  /* Resolves to { published, draft }. Pass fresh = true to read the published content again (after a publish). */
  G.loadContent = function (fresh) {
    if (!livePromise || fresh) livePromise = G.fetchLive();
    var p = livePromise;
    return p.then(function (live) {
      var pub = fillIn(live && live.version === window.GAMBAL_DEFAULTS.version ? G.clone(live) : G.defaults());
      if (!G.isEditor) { G.media = pub.media || {}; return { draft: pub, published: pub }; }
      // The editor keeps an unpublished draft on this device. It's only kept while it was made from the
      // version that is live now; if the site was published from somewhere else since, start from the live version.
      return G.store.get('kv', 'draft').then(function (draft) {
        G.staleDraft = false;
        if (draft && draft.rev !== pub.rev) { G.staleDraft = true; draft = null; }
        draft = draft ? fillIn(draft) : G.clone(pub);
        G.media = Object.assign({}, pub.media || {}, draft.media || {});
        return { draft: draft, published: pub };
      });
    }, function (err) { if (livePromise === p) livePromise = null; throw err; });
  };

  /* ---------- images ---------- */
  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { resolve({ img: img, url: url }); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Not an image')); };
      img.src = url;
    });
  }
  function scaleTo(img, max, type, quality) {
    var w = img.naturalWidth, h = img.naturalHeight;
    var k = Math.min(1, max / Math.max(w, h));
    var c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    var ctx = c.getContext('2d');
    if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return new Promise(function (resolve) { c.toBlob(resolve, type, quality); });
  }
  /* Resizes an uploaded photo (max 2000px, plus a 640px thumbnail) and stores it. Returns "img:<id>". */
  G.saveImage = function (file) {
    return loadImage(file).then(function (r) {
      var keepPng = file.type === 'image/png' && file.size < 600000;
      var type = keepPng ? 'image/png' : 'image/jpeg';
      return Promise.all([scaleTo(r.img, 2000, type, 0.86), scaleTo(r.img, 640, type, 0.8)]).then(function (b) {
        URL.revokeObjectURL(r.url);
        var id = G.uid('i');
        var rec = { full: b[0], thumb: b[1], w: r.img.naturalWidth, h: r.img.naturalHeight, name: file.name };
        return G.store.put('images', id, rec).then(function () { return 'img:' + id; });
      });
    });
  };
  G.imageSize = function (ref) {
    if (!ref) return Promise.resolve(null);
    if (ref.indexOf('ph:') === 0) { var p = phParts(ref); return Promise.resolve({ w: p.w, h: p.h }); }
    if (ref.indexOf('img:') === 0) {
      var id = ref.slice(4), m = G.media[id];
      if (!G.isEditor) return Promise.resolve(m ? { w: m.w, h: m.h } : null);
      return G.store.get('images', id).then(function (r) { return r ? { w: r.w, h: r.h } : (m ? { w: m.w, h: m.h } : null); });
    }
    return Promise.resolve(null);
  };
  /* Address of a published photo (one that is in the site's media/ folder), or '' */
  G.mediaURL = function (id, size) {
    var m = G.media[id];
    if (!m || !/^[a-z0-9]+$/.test(id) || !/^(jpg|png)$/.test(m.ext)) return '';
    return G.base + 'media/' + id + (size === 'thumb' ? '-thumb' : '') + '.' + m.ext;
  };
  G.deleteImage = function (ref) {
    if (ref && ref.indexOf('img:') === 0) { delete urlCache[ref + '|full']; delete urlCache[ref + '|thumb']; return G.store.del('images', ref.slice(4)); }
    return Promise.resolve();
  };

  /* Sample-photo placeholders: "ph:<seed>:<w>x<h>" */
  function phParts(ref) {
    var m = /^ph:(\d+)(?::(\d+)x(\d+))?/.exec(ref) || [];
    return { seed: +m[1] || 0, w: +m[2] || 4, h: +m[3] || 3 };
  }
  G.placeholder = function (ref) {
    var p = phParts(ref);
    var pal = window.THEME.ph;
    var a = pal[p.seed % pal.length], b = pal[(p.seed * 3 + 1) % pal.length];
    var W = p.w * 100, H = p.h * 100;
    var cx = 20 + (p.seed * 37) % 60, cy = 20 + (p.seed * 53) % 60;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice">' +
      '<defs><radialGradient id="g" cx="' + cx + '%" cy="' + cy + '%" r="80%"><stop offset="0" stop-color="' + b + '"/>' +
      '<stop offset="1" stop-color="' + a + '"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>' +
      '<text x="50%" y="50%" fill="rgba(255,255,255,.55)" font-family="Outfit,system-ui,sans-serif" font-size="' + Math.round(Math.min(W, H) / 14) +
      '" text-anchor="middle" dominant-baseline="middle">Sample photo</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  var urlCache = {};
  G.imageURL = function (ref, size) {
    size = size || 'full';
    if (!ref) return Promise.resolve('');
    if (ref.indexOf('ph:') === 0) return Promise.resolve(G.placeholder(ref));
    // Unsplash links can be asked for a smaller copy; thumbnails don't need the full size.
    if (size === 'thumb' && /^https:\/\/images\.unsplash\.com\/.*[?&]w=\d+/.test(ref)) return Promise.resolve(ref.replace(/([?&]w=)\d+/, '$1720'));
    if (/^(https?:|data:|blob:)/.test(ref)) return Promise.resolve(ref);
    if (ref.indexOf('img:') !== 0) return Promise.resolve('');
    var key = ref + '|' + size;
    if (urlCache[key]) return Promise.resolve(urlCache[key]);
    // Visitors only ever see published photos; the editor also has photos added on this device and not published yet.
    if (!G.isEditor) return Promise.resolve(G.mediaURL(ref.slice(4), size));
    return G.store.get('images', ref.slice(4)).then(function (rec) {
      if (!rec) return G.mediaURL(ref.slice(4), size);
      var url = URL.createObjectURL(rec[size] || rec.full);
      urlCache[key] = url;
      return url;
    });
  };
  /* Fills in <img data-ref="..."> and [data-ref-bg] after a render. */
  G.hydrate = function (root) {
    (root || document).querySelectorAll('img[data-ref]').forEach(function (el) {
      G.imageURL(el.getAttribute('data-ref'), el.getAttribute('data-size') || 'full').then(function (u) {
        if (u) el.src = u; else el.classList.add('is-missing');
      });
    });
    (root || document).querySelectorAll('[data-ref-bg]').forEach(function (el) {
      G.imageURL(el.getAttribute('data-ref-bg'), 'full').then(function (u) {
        if (u) el.style.backgroundImage = 'url("' + u + '")';
      });
    });
  };

  /* ---------- video links ---------- */
  G.parseVideo = function (url) {
    url = String(url || '').trim();
    if (!url) return null;
    var m = url.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/);
    if (m) return { provider: 'youtube', id: m[1] };
    m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (m) return { provider: 'vimeo', id: m[1] };
    if (/^[\w-]{11}$/.test(url)) return { provider: 'youtube', id: url };
    return null;
  };
  G.videoThumb = function (v) {
    return v && v.provider === 'youtube' ? 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg' : '';
  };
  /* YouTube refuses to play an embed when it can't tell which site it's on (its "Error 153"), so the page's own
     address goes along as origin=. A page opened straight from a folder (file://) has no address to send. */
  G.canEmbed = function () { return /^https?:$/.test(location.protocol); };
  G.videoEmbed = function (v) {
    if (!v) return '';
    var origin = G.canEmbed() ? '&origin=' + encodeURIComponent(location.origin) : '';
    return v.provider === 'youtube'
      ? 'https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&playsinline=1' + origin
      : 'https://player.vimeo.com/video/' + v.id + '?autoplay=1';
  };
  G.videoWatch = function (v) {
    return !v ? '' : v.provider === 'youtube' ? 'https://www.youtube.com/watch?v=' + v.id : 'https://vimeo.com/' + v.id;
  };
  var PLAY = '<svg width="20" height="20" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2 L16 9 L4 16 Z" fill="currentColor"/></svg>';
  G.playIcon = PLAY;
  /* A video that only loads YouTube/Vimeo after the visitor presses play. */
  G.player = function (url, title) {
    var v = G.parseVideo(url);
    if (!v) return '<div class="player is-empty"><span>Video link not added yet</span></div>';
    var thumb = G.videoThumb(v);
    return '<div class="player" data-provider="' + v.provider + '" data-vid="' + G.esc(v.id) + '" data-title="' + G.esc(title || 'Video') + '">' +
      (thumb ? '<img src="' + thumb + '" alt="" loading="lazy">' : '') +
      '<button type="button" class="player-play" aria-label="Play: ' + G.esc(title || 'video') + '">' + PLAY + '</button></div>';
  };
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.player-play');
    if (!btn) return;
    var box = btn.closest('.player');
    var v = { provider: box.getAttribute('data-provider'), id: box.getAttribute('data-vid') };
    // Opened straight from a folder (file://), YouTube refuses to play inside the page (its "Error 153").
    // Say so on the video itself and offer YouTube, rather than showing YouTube's error.
    if (!G.canEmbed()) {
      box.classList.add('is-blocked');
      box.innerHTML = '<div class="player-blocked" role="status"><p>Videos can\'t play inside the site when it\'s opened straight from its folder. ' +
        'Open the site through a web server (tools/serve.ps1) to play them here. Online, they play here too.</p>' +
        '<a class="btn btn-primary" href="' + G.esc(G.videoWatch(v)) + '" target="_blank" rel="noopener">Watch on ' + (v.provider === 'youtube' ? 'YouTube' : 'Vimeo') + ' ↗</a></div>';
      var go = box.querySelector('a');
      if (go) go.focus();
      return;
    }
    // Only one video plays at a time: any other playing video goes back to its picture.
    document.querySelectorAll('.player.is-playing').forEach(function (other) { if (other !== box) G.stopPlayer(other); });
    var f = document.createElement('iframe');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    f.title = box.getAttribute('data-title') || 'Video';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.src = G.videoEmbed(v);
    box.innerHTML = '';
    box.appendChild(f);
    box.classList.add('is-playing');
    box.dispatchEvent(new CustomEvent('player-started', { bubbles: true }));
  });
  /* Puts a playing video back to its picture and play button (stops the sound). */
  G.stopPlayer = function (box) {
    var v = { provider: box.getAttribute('data-provider'), id: box.getAttribute('data-vid') }, title = box.getAttribute('data-title') || 'video';
    var thumb = G.videoThumb(v);
    box.innerHTML = (thumb ? '<img src="' + thumb + '" alt="" loading="lazy">' : '') +
      '<button type="button" class="player-play" aria-label="Play: ' + G.esc(title) + '">' + PLAY + '</button>';
    box.classList.remove('is-playing');
    box.dispatchEvent(new CustomEvent('player-stopped', { bubbles: true }));
  };

  /* ---------- rich text ---------- */
  var ALLOWED = {
    P: [], H2: [], H3: [], STRONG: [], EM: [], U: [], UL: [], OL: [], LI: [], A: ['href'],
    BLOCKQUOTE: [], BR: [], FIGURE: ['data-embed', 'data-img', 'data-href'], IMG: ['data-img', 'alt'], FIGCAPTION: []
  };
  var RENAME = { B: 'STRONG', I: 'EM', H1: 'H2', H4: 'H3', H5: 'H3', H6: 'H3', DIV: 'P' };
  var DROP = ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'META', 'LINK', 'TITLE', 'SVG', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'FORM'];
  function rename(el, tag) {
    var n = el.ownerDocument.createElement(tag);
    while (el.firstChild) n.appendChild(el.firstChild);
    for (var i = 0; i < el.attributes.length; i++) n.setAttribute(el.attributes[i].name, el.attributes[i].value);
    el.replaceWith(n);
    return n;
  }
  function walk(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (child) {
      if (child.nodeType === 3) return;
      if (child.nodeType !== 1) { child.remove(); return; }
      var tag = child.tagName.toUpperCase();
      if (DROP.indexOf(tag) >= 0) { child.remove(); return; }
      if (tag === 'SPAN' && /font-weight:\s*(bold|[6-9]00)/i.test(child.getAttribute('style') || '')) { child = rename(child, 'strong'); tag = 'STRONG'; }
      else if (tag === 'SPAN' && /font-style:\s*italic/i.test(child.getAttribute('style') || '')) { child = rename(child, 'em'); tag = 'EM'; }
      if (RENAME[tag]) { child = rename(child, RENAME[tag].toLowerCase()); tag = RENAME[tag]; }
      if (!ALLOWED[tag]) {
        walk(child);
        var frag = child.ownerDocument.createDocumentFragment();
        while (child.firstChild) frag.appendChild(child.firstChild);
        child.replaceWith(frag);
        return;
      }
      Array.prototype.slice.call(child.attributes).forEach(function (a) {
        if (ALLOWED[tag].indexOf(a.name) < 0) child.removeAttribute(a.name);
      });
      if (tag === 'A') {
        var href = (child.getAttribute('href') || '').trim();
        if (!/^(https?:|mailto:|#)/i.test(href)) child.removeAttribute('href');
      }
      // a picture can link somewhere (web or email addresses, or the site's own pages)
      if (tag === 'FIGURE' && child.hasAttribute('data-href') && !/^(https?:|mailto:|#)/i.test((child.getAttribute('data-href') || '').trim())) child.removeAttribute('data-href');
      if (tag === 'IMG' && !child.getAttribute('data-img')) { child.remove(); return; }
      if (tag === 'FIGCAPTION' && !(child.parentNode && child.parentNode.tagName === 'FIGURE')) {
        if (!child.textContent.trim()) { child.remove(); return; }
        child = rename(child, 'p'); tag = 'P';
      }
      if (tag === 'FIGURE' && !child.getAttribute('data-embed') && !child.getAttribute('data-img')) {
        child = rename(child, 'p');
      }
      walk(child);
    });
  }
  G.sanitize = function (html) {
    var doc = new DOMParser().parseFromString('<div id="r">' + (html || '') + '</div>', 'text/html');
    var root = doc.getElementById('r');
    walk(root);
    // drop empty paragraphs left over from pasting
    root.querySelectorAll('p').forEach(function (p) { if (!p.textContent.trim() && !p.querySelector('img,br')) p.remove(); });
    return root.innerHTML;
  };
  /* Turns stored rich text into the HTML visitors see (embeds become click-to-play players, images get their files). */
  G.renderRich = function (html) {
    var doc = new DOMParser().parseFromString('<div id="r">' + G.sanitize(html) + '</div>', 'text/html');
    var root = doc.getElementById('r');
    root.querySelectorAll('figure[data-embed]').forEach(function (f) {
      var parts = f.getAttribute('data-embed').split(':');
      var url = parts[0] === 'vimeo' ? 'https://vimeo.com/' + parts[1] : 'https://youtu.be/' + parts[1];
      var cap = f.querySelector('figcaption');
      var capText = cap ? cap.textContent.trim() : '';
      f.innerHTML = G.player(url, capText || 'Embedded video') + (capText ? '<figcaption>' + G.esc(capText) + '</figcaption>' : '');
      f.className = 'rt-embed';
      f.removeAttribute('data-embed');
    });
    root.querySelectorAll('figure[data-img]').forEach(function (f) {
      var img = f.querySelector('img');
      var alt = img ? img.getAttribute('alt') || '' : '';
      var cap = f.querySelector('figcaption');
      var href = (f.getAttribute('data-href') || '').trim(), pic = '<img data-ref="img:' + G.esc(f.getAttribute('data-img')) + '" alt="' + G.esc(alt) + '">';
      if (href) pic = '<a class="rt-image-link" href="' + G.safeURL(href) + '">' + pic + '</a>';
      f.removeAttribute('data-href');
      f.innerHTML = pic +
        (cap && cap.textContent.trim() ? '<figcaption>' + G.esc(cap.textContent.trim()) + '</figcaption>' : '');
      f.className = 'rt-image';
      f.removeAttribute('data-img');
    });
    root.querySelectorAll('a[href^="http"]').forEach(function (a) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); });
    return root.innerHTML;
  };

  G.validEmail = function (s) { return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(String(s || '').trim()); };

  G.MEDIA_TYPES = { podcast: 'Podcast', lesson: 'Lesson', performance: 'Performance', interview: 'Interview', other: 'Other' };
  G.MEDIA_PLURAL = { podcast: 'Podcasts', lesson: 'Lessons', performance: 'Performances', interview: 'Interviews', other: 'Other' };
  G.sortMedia = function (items) {
    return (items || []).slice().sort(function (a, b) {
      return ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || String(b.date || '').localeCompare(String(a.date || ''));
    });
  };

  /* ---------- icons (simple line icons on a 24px grid, drawn for this site) ---------- */
  var ICONS = {
    home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11h4.5v-6.5h4V20h4.5V9"/>',
    mallets: '<path d="M4.8 21 7.2 9.7"/><circle cx="7.8" cy="6.8" r="2.9"/><path d="M12.8 21l2.4-11.3"/><circle cx="15.8" cy="6.8" r="2.9"/>',
    products: '<path d="M5 8h14l-1.1 12.5H6.1z"/><path d="M9 10.5V6.5a3 3 0 0 1 6 0v4"/>',
    about: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c.8-4 3.8-6.2 7.5-6.2s6.7 2.2 7.5 6.2"/>',
    media: '<rect x="3" y="5" width="18" height="14" rx="3.5"/><path d="M10.2 9.3v5.4l4.6-2.7z" fill="currentColor"/>',
    gallery: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><circle cx="8.6" cy="9.6" r="1.8"/><path d="m3.5 17.5 5-5 4 4 3-3 5 5"/>',
    plant: '<path d="M3 13h18"/><path d="M4.2 13a7.8 6.6 0 0 0 15.6 0"/><path d="M9 21h6"/><path d="M5.6 13c.4-3.4 3-5.6 6.4-5.6 1.2 0 2.3.3 3.2.8"/><path d="M13.5 10.5 20.5 3M15.8 11.6l6-6.2"/><path d="M8.6 10.6l.7-.6M11 9.4l.8.1"/>',
    contact: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="m4 7.5 8 5.8 8-5.8"/>',
    page: '<path d="M6.5 3h7.5l4 4v14H6.5z"/><path d="M14 3v4h4M9.5 12h5M9.5 15.5h5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    lesson: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5v13"/>',
    note: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    drum: '<ellipse cx="12" cy="8.5" rx="8" ry="3"/><path d="M4 8.5v7.5c0 1.7 3.6 3 8 3s8-1.3 8-3V8.5"/><path d="M7 11.3 9.5 18.6M17 11.3l-2.5 7.3M12 11.5V19"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
    users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.6-3.3 2.8-5.2 5.5-5.2s4.9 1.9 5.5 5.2"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 6M17 14.5c1.9.5 3.1 2.2 3.5 5"/>',
    pen: '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M13.5 7l3 3"/>',
    star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/>',
    award: '<circle cx="12" cy="9" r="5.5"/><path d="M8.8 13.5 7.5 21l4.5-2.5 4.5 2.5-1.3-7.5"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    pin: '<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  /* The ones offered in the editor's icon picker, with plain names. */
  G.ICON_CHOICES = [
    ['page', 'Page'], ['mallets', 'Mallets'], ['drum', 'Drum'], ['note', 'Music'], ['products', 'Shop'], ['about', 'Person'],
    ['users', 'Group'], ['media', 'Video'], ['mic', 'Podcast'], ['lesson', 'Lessons'], ['gallery', 'Photos'], ['plant', 'Food'],
    ['contact', 'Mail'], ['calendar', 'Dates'], ['pen', 'Writing'], ['star', 'Star'], ['award', 'Award'], ['heart', 'Heart'],
    ['pin', 'Place'], ['link', 'Link']
  ];
  G.icon = function (name, cls) {
    return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || ICONS.page) + '</svg>';
  };
  var TYPE_ICON = { products: 'products', media: 'media', gallery: 'gallery', contact: 'contact', page: 'page' };
  var ID_ICON = { 's-mallets': 'mallets', 's-about': 'about', 's-plant': 'plant' };
  G.sectionIcon = function (sec) { return (sec.icon && ICONS[sec.icon]) ? sec.icon : (ID_ICON[sec.id] || TYPE_ICON[sec.type] || 'page'); };
  G.MEDIA_ICON = { podcast: 'mic', lesson: 'lesson', performance: 'note', interview: 'users', other: 'media' };

})();
