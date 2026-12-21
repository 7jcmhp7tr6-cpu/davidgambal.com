/* Gambal site engine: the public pages. The theme (theme.js) supplies the layout and homepage. */
(function () {
  'use strict';
  var esc = G.esc;
  var PREVIEW_KEY = window.THEME.storageKey + '-preview';
  var app, firstRender = true, inAdmin = false;

  /* ---------- context handed to the theme ---------- */
  function makeCtx(data, preview) {
    var visible = data.sections.filter(function (s) { return s.visible; });
    function byType(t) { for (var i = 0; i < visible.length; i++) if (visible[i].type === t) return visible[i]; return null; }
    var ctx = {
      data: data, preview: preview, sections: visible,
      href: function (s, sub) { return '#/' + esc(s.slug) + (sub ? '/' + encodeURIComponent(sub) : ''); },
      media: byType('media'), contact: byType('contact'), gallery: byType('gallery'),
      recent: function (n) {
        var m = ctx.media;
        if (!m) return [];
        if (data.home.recentMode === 'choose' && data.home.recentIds && data.home.recentIds.length) {
          var picked = data.home.recentIds.map(function (id) { return m.items.filter(function (i) { return i.id === id; })[0]; }).filter(Boolean);
          if (picked.length) return picked.slice(0, n);
        }
        return G.sortMedia(m.items).slice(0, n);
      },
      /* The menu as data, for designs that draw their own (with icons). */
      navItems: function (current) {
        return [{ label: 'Home', href: '#/', slug: '', icon: 'home' }].concat(visible.map(function (s) {
          return { label: s.menuTitle || s.title, href: '#/' + esc(s.slug), slug: s.slug, icon: G.sectionIcon(s) };
        })).map(function (l) { l.current = l.slug === current; return l; });
      },
      navLinks: function (current, noHome) { // noHome: the design's logo and name already go home
        // a section shown as a tab of another page (tabOf) isn't in the menu
        var links = (noHome ? [] : [{ label: 'Home', href: '#/', slug: '' }]).concat(visible.filter(function (s) { return !s.tabOf; }).map(function (s) {
          return { label: s.menuTitle || s.title, href: '#/' + esc(s.slug), slug: s.slug };
        }));
        return links.map(function (l) {
          return '<a href="' + l.href + '"' + (l.slug === current ? ' aria-current="page"' : '') + '>' + esc(l.label) + '</a>';
        }).join('');
      },
      siteName: data.settings.siteTitle || 'David Gambal',
      // Dave's Innovative Percussion artist profile (or whatever the editor's "Artist profile link" holds)
      artistLink: function (cls) {
        var a = data.settings.artistLink;
        return a && a.url ? '<a' + (cls ? ' class="' + cls + '"' : '') + ' href="' + G.safeURL(a.url) + '" target="_blank" rel="noopener">' + esc(a.label || a.url) + G.NEWTAB + '</a>' : '';
      },
      footer: function () {
        var s = data.settings, links = [];
        if (s.footerLink && s.footerLink.url) links.push('<a href="' + G.safeURL(s.footerLink.url) + '" target="_blank" rel="noopener">' + esc(s.footerLink.label || s.footerLink.url) + G.NEWTAB + '</a>');
        if (ctx.artistLink()) links.push(ctx.artistLink());
        ['youtube', 'instagram', 'facebook'].forEach(function (k) {
          if (s.social && s.social[k]) links.push('<a href="' + G.safeURL(s.social[k]) + '" target="_blank" rel="noopener">' + { youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook' }[k] + '<span class="sr-only"> (opens in a new tab)</span></a>');
        });
        if (ctx.contact) links.push('<a class="foot-cta" href="' + ctx.href(ctx.contact) + '">Get in touch<span aria-hidden="true"> →</span></a>');
        return '<footer class="site-foot"><div class="wrap foot-in">' +
          '<div class="foot-brand">' + (window.THEME.footMark ? window.THEME.footMark() : G.logo({ cls: 'foot-logo' })) + '<div><strong>' + esc(ctx.siteName) + '</strong>' +
          '<span>© ' + new Date().getFullYear() + ' ' + esc(ctx.siteName) + '</span></div></div>' +
          '<div class="foot-links">' + links.join('') + '</div></div></footer>';
      },
      galleryReel: function (opts) { return galleryReel(ctx, opts); },
      mediaRow: function (item, opts) {
        opts = opts || {};
        var m = ctx.media;
        return '<a class="media-row" href="' + ctx.href(m, item.id) + '">' +
          (opts.play ? '<span class="media-row-play" aria-hidden="true">' + G.playIcon + '</span>' : '') +
          '<span class="media-row-text"><span class="tag">' + esc(G.MEDIA_TYPES[item.type] || 'Video') + '</span>' +
          '<span class="media-row-title">' + esc(item.title) + '</span>' +
          (opts.date && item.date ? '<span class="media-row-date">' + esc(G.fmtDate(item.date)) + '</span>' : '') + '</span></a>';
      },
      mediaCard: function (item, headingTag) {
        var h = headingTag || 'h3';
        return '<article class="media-card" id="item-' + esc(item.id) + '">' + G.player(item.url, item.title) +
          '<div class="media-meta"><span class="tag">' + esc(G.MEDIA_TYPES[item.type] || 'Video') + (item.pinned ? ' · Featured' : '') + '</span>' +
          '<' + h + '>' + esc(item.title) + '</' + h + '>' +
          (item.date ? '<p class="date">' + esc(G.fmtDate(item.date)) + '</p>' : '') +
          (item.description ? '<p class="desc">' + esc(item.description) + '</p>' : '') + '</div></article>';
      }
    };
    return ctx;
  }

  /* ---------- homepage slideshow: gallery photos, one from each album in turn ----------
     opts.cls: extra classes for the panel; opts.headIcon: shown before the heading; opts.seeAll: after "See all". */
  var REEL_MAX = 12, REEL_MS = 6000;
  function reelPhotos(sec) {
    var out = [], albums = (sec.albums || []).filter(function (a) { return a.photos && a.photos.length; });
    for (var r = 0; out.length < REEL_MAX && albums.some(function (a) { return a.photos.length > r; }); r++) {
      albums.forEach(function (a) { if (a.photos[r] && out.length < REEL_MAX) out.push({ p: a.photos[r], album: a }); });
    }
    return out;
  }
  function galleryReel(ctx, opts) {
    opts = opts || {};
    var sec = ctx.gallery;
    var list = sec ? reelPhotos(sec) : [];
    if (!list.length) return { html: '', after: null };
    var n = list.length;
    var slides = list.map(function (x, i) {
      return '<a class="reel-slide' + (i ? '' : ' is-on') + '" href="' + ctx.href(sec, x.album.slug) + '"' + (i ? ' tabindex="-1" aria-hidden="true"' : '') +
        ' aria-label="' + esc(x.album.title) + (x.p.alt ? ': ' + esc(x.p.alt) : '') + '">' +
        '<img ' + (i < 2 ? 'data-ref' : 'data-later') + '="' + esc(x.p.src) + '" alt=""></a>';
    }).join('');
    var btn = function (cls, label, icon) { return '<button type="button" class="reel-btn ' + cls + '" aria-label="' + label + '">' + icon + '</button>'; };
    var html = '<section class="reel' + (opts.cls ? ' ' + opts.cls : '') + '" aria-roledescription="slideshow" aria-labelledby="reel-h">' +
      '<div class="sec-head"><h2 id="reel-h">' + (opts.headIcon || '') + 'From the ' + esc((sec.title || 'gallery').toLowerCase()) + '</h2>' +
      '<a href="' + ctx.href(sec) + '">See all' + (opts.seeAll || ' →') + '</a></div>' +
      '<div class="reel-stage">' + slides +
      '<div class="reel-bar"><p class="reel-cap" aria-live="off"><span class="reel-album">' + esc(list[0].album.title) + '</span>' +
      '<span class="reel-desc">' + esc(list[0].p.alt || '') + '</span></p>' +
      (n > 1 ? '<div class="reel-ctrl"><span class="reel-count" aria-hidden="true">1 / ' + n + '</span>' +
        btn('reel-prev', 'Previous photo', CHEV_L) + btn('reel-pause', 'Pause slideshow', PAUSE) + btn('reel-next', 'Next photo', CHEV_R) + '</div>' : '') +
      '</div></div></section>';
    return {
      html: html,
      after: function (root) {
        var box = root.querySelector('.reel');
        if (!box || n < 2) return;
        var els = box.querySelectorAll('.reel-slide'), cap = box.querySelector('.reel-cap'), pauseBtn = box.querySelector('.reel-pause');
        var i = 0, timer = null, hovering = false, focused = false;
        var stopped = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        function load(k) {
          var img = els[k].querySelector('img[data-later]');
          if (!img) return;
          G.imageURL(img.getAttribute('data-later'), 'full').then(function (u) { if (u) img.src = u; });
          img.removeAttribute('data-later');
        }
        function show(k, announce) {
          els[i].classList.remove('is-on'); els[i].setAttribute('tabindex', '-1'); els[i].setAttribute('aria-hidden', 'true');
          i = (k + n) % n;
          load(i); load((i + 1) % n);
          els[i].classList.add('is-on'); els[i].removeAttribute('tabindex'); els[i].removeAttribute('aria-hidden');
          cap.setAttribute('aria-live', announce ? 'polite' : 'off');
          cap.querySelector('.reel-album').textContent = list[i].album.title;
          cap.querySelector('.reel-desc').textContent = list[i].p.alt || '';
          box.querySelector('.reel-count').textContent = (i + 1) + ' / ' + n;
        }
        function run() {
          clearInterval(timer); timer = null;
          if (stopped || hovering || focused) return;
          timer = setInterval(function () {
            if (!document.body.contains(box)) { clearInterval(timer); return; } // left the homepage
            show(i + 1, false);
          }, REEL_MS);
        }
        function setStopped(v) {
          stopped = v;
          pauseBtn.innerHTML = v ? PLAY : PAUSE;
          pauseBtn.setAttribute('aria-label', v ? 'Play slideshow' : 'Pause slideshow');
          box.classList.toggle('is-paused', v);
          run();
        }
        box.querySelector('.reel-prev').addEventListener('click', function () { show(i - 1, true); run(); });
        box.querySelector('.reel-next').addEventListener('click', function () { show(i + 1, true); run(); });
        pauseBtn.addEventListener('click', function () { setStopped(!stopped); });
        var stage = box.querySelector('.reel-stage');
        stage.addEventListener('mouseenter', function () { hovering = true; run(); });
        stage.addEventListener('mouseleave', function () { hovering = false; run(); });
        // Keyboard focus inside also holds the photo still (a mouse click on a button doesn't).
        stage.addEventListener('focusin', function (e) { focused = e.target.matches(':focus-visible'); run(); });
        stage.addEventListener('focusout', function (e) { if (!stage.contains(e.relatedTarget)) { focused = false; run(); } });
        setStopped(stopped);
      }
    };
  }
  var SV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var CHEV_L = SV + '<path d="M15 5l-7 7 7 7"/></svg>', CHEV_R = SV + '<path d="M9 5l7 7-7 7"/></svg>';
  var PAUSE = SV + '<path d="M9 5v14M15 5v14"/></svg>', PLAY = SV + '<path d="M8 5.5v13l10.5-6.5z"/></svg>';

  /* ---------- shared pieces ---------- */
  function pageHead(sec, crumbs, intro) {
    var c = crumbs && crumbs.length ? '<nav class="crumbs" aria-label="Breadcrumb">' + crumbs.join('<span aria-hidden="true"> / </span>') + '</nav>' : '';
    var t = typeof sec === 'string' ? sec : sec.title;
    return '<header class="page-head"><div class="wrap">' + c + '<h1 tabindex="-1">' + esc(t) + '</h1>' +
      (intro ? '<div class="page-intro prose">' + intro + '</div>' : '') + '</div></header>';
  }

  /* A page's own set of pictures (designs with THEME.sectionPictures): a heading and a photo grid that opens the viewer. */
  function sectionPhotos(sec) {
    var list = (sec.photos || []).filter(function (p) { return p && p.src; }), n = list.length;
    if (!n) return { html: '', after: function () {} };
    var grid = list.map(function (p, k) {
      var d = phDims(p);
      return '<button type="button" class="photo" data-si="' + k + '" aria-label="Open picture ' + (k + 1) + ' of ' + n + (p.alt ? ': ' + esc(p.alt) : '') + '">' +
        '<img data-ref="' + esc(p.src) + '" data-size="thumb" alt="' + esc(p.alt || '') + '" loading="lazy"' +
        (d ? ' width="' + d.w + '" height="' + d.h + '"' : '') + '>' +
        (p.caption ? '<span class="photo-cap">' + esc(p.caption) + '</span>' : '') + '</button>';
    }).join('');
    return {
      html: '<section class="sec-photos" aria-labelledby="sec-photos-h"><h2 class="sec-h" id="sec-photos-h">' + esc(sec.photosHeading || 'Pictures') + '</h2>' +
        '<div class="photo-grid">' + grid + '</div></section>',
      after: function (root) {
        root.querySelectorAll('[data-si]').forEach(function (b) {
          b.addEventListener('click', function () { lightbox({ title: sec.title, photos: list }, +b.getAttribute('data-si'), b); });
        });
      }
    };
  }

  var R = {};
  R.page = function (ctx, sec) {
    var ph = sectionPhotos(sec);
    return { html: pageHead(sec) + '<div class="wrap page-body"><div class="prose">' + G.renderRich(sec.html) + '</div>' + ph.html + '</div>', after: ph.after };
  };

  R.products = function (ctx, sec) {
    var cards = (sec.products || []).map(function (p) {
      return '<article class="product">' +
        '<div class="product-media">' + (p.image ? '<img data-ref="' + esc(p.image) + '" alt="' + esc(p.name) + '">' : '<div class="ph-slot">Product photo</div>') + '</div>' +
        '<div class="product-body"><h2>' + esc(p.name) + '</h2><div class="prose">' + G.textToHtml(p.description) + '</div>' +
        (p.url ? '<a class="btn btn-primary" href="' + G.safeURL(p.url) + '" target="_blank" rel="noopener">' + esc(p.buttonLabel || 'Buy now') + G.NEWTAB + '</a>' : '') +
        '</div></article>';
    }).join('');
    var ph = sectionPhotos(sec);
    var head = sec.productsHeading && cards ? '<h2 class="sec-h">' + esc(sec.productsHeading) + '</h2>' : '';
    return { html: pageHead(sec, null, G.renderRich(sec.html)) + '<div class="wrap page-body">' + head + '<div class="products">' + cards + '</div>' + ph.html + '</div>', after: ph.after };
  };

  R.media = function (ctx, sec, sub) {
    var all = G.sortMedia(sec.items);
    var types = [];
    all.forEach(function (i) { if (types.indexOf(i.type) < 0) types.push(i.type); });
    var filters = all.length > 1 && types.length > 1 ? '<div class="filters" role="group" aria-label="Show">' +
      '<button type="button" aria-pressed="true" data-type="">All <span>' + all.length + '</span></button>' +
      types.map(function (t) {
        var n = all.filter(function (i) { return i.type === t; }).length;
        return '<button type="button" aria-pressed="false" data-type="' + esc(t) + '">' + esc(G.MEDIA_PLURAL[t] || t) + ' <span>' + n + '</span></button>';
      }).join('') + '</div>' : '';
    var html = pageHead(sec, null, G.renderRich(sec.html)) + '<div class="wrap page-body">' + filters +
      '<div class="media-feature" id="media-feature"></div><div class="media-grid" id="media-grid"></div>' +
      (all.length ? '' : '<p class="empty">No podcasts or videos yet.</p>') + '</div>';
    return {
      html: html,
      after: function (root) {
        function draw(type) {
          var list = all.filter(function (i) { return !type || i.type === type; });
          var featured = list[0];
          if (sub && !type) {
            var want = list.filter(function (i) { return i.id === sub; })[0];
            if (want) featured = want;
          }
          var rest = list.filter(function (i) { return i !== featured; });
          root.querySelector('#media-feature').innerHTML = featured ? '<div class="media-featured">' + ctx.mediaCard(featured, 'h2') + '</div>' : '';
          root.querySelector('#media-grid').innerHTML = rest.map(function (i) { return ctx.mediaCard(i, 'h3'); }).join('');
        }
        draw('');
        root.querySelectorAll('.filters button').forEach(function (b) {
          b.addEventListener('click', function () {
            root.querySelectorAll('.filters button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
            sub = null;
            draw(b.getAttribute('data-type'));
          });
        });
        if (sub) {
          var el = root.querySelector('#media-feature');
          if (el) setTimeout(function () { el.scrollIntoView({ block: 'start' }); }, 30);
        }
      }
    };
  };

  /* ----- gallery ----- */
  function catsWithAlbums(sec) {
    var ids = (sec.categories || []).map(function (c) { return c.id; });
    var groups = (sec.categories || []).map(function (c) {
      return { id: c.id, name: c.name, albums: sec.albums.filter(function (a) { return a.categoryId === c.id; }) };
    });
    var loose = sec.albums.filter(function (a) { return ids.indexOf(a.categoryId) < 0; });
    if (loose.length) groups.push({ id: '_none', name: groups.length ? 'More albums' : 'Albums', albums: loose });
    return groups.filter(function (g) { return g.albums.length; });
  }
  function coverOf(a) {
    var p = a.photos.filter(function (x) { return x.id === a.cover; })[0] || a.photos[0];
    return p ? p.src : '';
  }
  function phDims(p) {
    if (p.w && p.h) return { w: p.w, h: p.h };
    var m = /^ph:\d+:(\d+)x(\d+)/.exec(p.src || '');
    return m ? { w: +m[1] * 100, h: +m[2] * 100 } : null;
  }
  R.gallery = function (ctx, sec, sub) {
    if (sub) return renderAlbum(ctx, sec, sub);
    var groups = catsWithAlbums(sec);
    var many = sec.albums.length > 6;
    var chips = groups.length > 1 ? '<div class="chips" role="group" aria-label="Show category">' +
      '<button type="button" aria-pressed="true" data-cat="">All</button>' +
      groups.map(function (g) { return '<button type="button" aria-pressed="false" data-cat="' + esc(g.id) + '">' + esc(g.name) + '</button>'; }).join('') + '</div>' : '';
    var tools = many ? '<div class="gal-tools"><label class="search"><span class="sr-only">Find an album</span>' +
      '<input type="search" id="gal-search" placeholder="Find an album" autocomplete="off"></label>' + chips + '</div>' : chips;
    var index = many ? '<nav class="gal-index" aria-label="All albums">' + groups.map(function (g) {
      return '<details open><summary>' + esc(g.name) + ' <span>' + g.albums.length + '</span></summary><ul>' +
        g.albums.map(function (a) { return '<li><a href="' + ctx.href(sec, a.slug) + '">' + esc(a.title) + '</a></li>'; }).join('') + '</ul></details>';
    }).join('') + '</nav>' : '';
    var body = groups.map(function (g) {
      return '<section class="gal-group" data-cat="' + esc(g.id) + '"><h2>' + esc(g.name) + '</h2><div class="album-grid">' +
        g.albums.map(function (a) {
          return '<a class="album-card" href="' + ctx.href(sec, a.slug) + '" data-title="' + esc(a.title.toLowerCase()) + '">' +
            '<span class="album-cover">' + (coverOf(a) ? '<img data-ref="' + esc(coverOf(a)) + '" data-size="thumb" alt="" loading="lazy">' : '') + '</span>' +
            '<span class="album-title">' + esc(a.title) + '</span><span class="album-count">' + G.plural(a.photos.length, 'photo') + '</span></a>';
        }).join('') + '</div></section>';
    }).join('');
    var html = pageHead(sec, null, G.renderRich(sec.html)) + '<div class="wrap page-body">' + tools +
      '<div class="gal-layout' + (index ? ' has-index' : '') + '">' + index + '<div class="gal-groups">' + body +
      '<p class="empty" id="gal-empty" hidden></p>' + (groups.length ? '' : '<p class="empty">No albums yet.</p>') + '</div></div></div>';
    return {
      html: html,
      after: function (root) {
        var q = root.querySelector('#gal-search'), cat = '';
        function apply() {
          var term = q ? q.value.trim().toLowerCase() : '';
          var shown = 0;
          root.querySelectorAll('.gal-group').forEach(function (g) {
            var n = 0;
            g.querySelectorAll('.album-card').forEach(function (c) {
              var ok = !term || c.getAttribute('data-title').indexOf(term) >= 0;
              c.hidden = !ok; if (ok) n++;
            });
            g.hidden = !n || (cat && g.getAttribute('data-cat') !== cat);
            if (!g.hidden) shown += n;
          });
          var e = root.querySelector('#gal-empty');
          e.hidden = shown > 0;
          e.textContent = term ? 'No albums match “' + q.value.trim() + '”.' : 'No albums here yet.';
        }
        if (q) q.addEventListener('input', apply);
        root.querySelectorAll('.chips button').forEach(function (b) {
          b.addEventListener('click', function () {
            cat = b.getAttribute('data-cat');
            root.querySelectorAll('.chips button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
            apply();
          });
        });
      }
    };
  };
  function renderAlbum(ctx, sec, slug) {
    var albums = [];
    catsWithAlbums(sec).forEach(function (g) { albums = albums.concat(g.albums); });
    var i = -1;
    albums.forEach(function (a, k) { if (a.slug === slug) i = k; });
    var a = albums[i];
    if (!a) return notFound();
    var cat = (sec.categories || []).filter(function (c) { return c.id === a.categoryId; })[0];
    var crumbs = ['<a href="' + ctx.href(sec) + '">' + esc(sec.title) + '</a>'];
    if (cat) crumbs.push('<span>' + esc(cat.name) + '</span>');
    var n = a.photos.length;
    var grid = a.photos.map(function (p, k) {
      var d = phDims(p);
      return '<button type="button" class="photo" data-i="' + k + '" aria-label="Open photo ' + (k + 1) + ' of ' + n + (p.alt ? ': ' + esc(p.alt) : '') + '">' +
        '<img data-ref="' + esc(p.src) + '" data-size="thumb" alt="' + esc(p.alt || '') + '" loading="lazy"' +
        (d ? ' width="' + d.w + '" height="' + d.h + '"' : '') + '>' +
        (p.caption ? '<span class="photo-cap">' + esc(p.caption) + '</span>' : '') + '</button>';
    }).join('');
    var prev = albums[i - 1], next = albums[i + 1];
    var pager = '<nav class="pager" aria-label="More albums">' +
      (prev ? '<a href="' + ctx.href(sec, prev.slug) + '"><span>Previous album</span>' + esc(prev.title) + '</a>' : '<span></span>') +
      (next ? '<a class="next" href="' + ctx.href(sec, next.slug) + '"><span>Next album</span>' + esc(next.title) + '</a>' : '<span></span>') + '</nav>';
    var intro = (a.description ? '<p>' + esc(a.description) + '</p>' : '') + '<p class="count">' + G.plural(n, 'photo') + '</p>';
    return {
      title: a.title + ' · ' + sec.title,
      html: pageHead(a.title, crumbs, intro) + '<div class="wrap page-body"><div class="photo-grid">' + grid + '</div>' +
        (n ? '' : '<p class="empty">No photos in this album yet.</p>') + pager + '</div>',
      after: function (root) {
        root.querySelectorAll('.photo').forEach(function (b) {
          b.addEventListener('click', function () { lightbox(a, +b.getAttribute('data-i'), b); });
        });
      }
    };
  }
  function lightbox(album, index, opener) {
    var photos = album.photos, i = index;
    var box = document.createElement('div');
    box.className = 'lightbox' + (album.className ? ' ' + album.className : '');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', album.title + ' photo viewer');
    box.innerHTML = '<div class="lb-stage"><img alt=""></div>' +
      '<div class="lb-bar"><p class="lb-cap" aria-live="polite"></p><span class="lb-count"></span></div>' +
      '<button type="button" class="lb-btn lb-prev" aria-label="Previous photo">←</button>' +
      '<button type="button" class="lb-btn lb-next" aria-label="Next photo">→</button>' +
      '<button type="button" class="lb-btn lb-close" aria-label="Close">✕</button>';
    // a single photo has nothing to step through: no arrows or count
    if (photos.length < 2) ['.lb-prev', '.lb-next', '.lb-count'].forEach(function (q) { box.querySelector(q).remove(); });
    document.body.appendChild(box);
    document.body.classList.add('no-scroll');
    var img = box.querySelector('img');
    function show() {
      var p = photos[i];
      img.alt = p.alt || '';
      img.removeAttribute('src');
      G.imageURL(p.src, 'full').then(function (u) { img.src = u; });
      box.querySelector('.lb-cap').textContent = p.caption || p.alt || '';
      if (photos.length > 1) box.querySelector('.lb-count').textContent = (i + 1) + ' / ' + photos.length;
    }
    function go(d) { if (photos.length < 2) return; i = (i + d + photos.length) % photos.length; show(); }
    // Also closes when the page changes underneath it (e.g. the browser's Back button); focus only goes back to
    // the photo that opened it if that photo is still on the page.
    function close() {
      document.removeEventListener('keydown', key);
      window.removeEventListener('hashchange', close);
      if (!box.parentNode) return;
      box.remove();
      document.body.classList.remove('no-scroll');
      if (opener && opener.isConnected) opener.focus();
    }
    window.addEventListener('hashchange', close);
    function key(e) {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'Tab') {
        var f = box.querySelectorAll('button'), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    if (photos.length > 1) {
      box.querySelector('.lb-prev').onclick = function () { go(-1); };
      box.querySelector('.lb-next').onclick = function () { go(1); };
    }
    box.querySelector('.lb-close').onclick = close;
    box.addEventListener('click', function (e) { if (e.target === box || e.target.classList.contains('lb-stage')) close(); });
    var x0 = null;
    box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      x0 = null;
    });
    document.addEventListener('keydown', key);
    show();
    box.querySelector('.lb-close').focus();
  }

  /* ----- contact ----- */
  R.contact = function (ctx, sec) {
    var reasons = (sec.reasons || []).filter(Boolean);
    var html = pageHead(sec, null, G.renderRich(sec.html)) + '<div class="wrap page-body">' +
      '<form class="contact-form" novalidate>' +
      field('cf-name', 'Name', '<input id="cf-name" name="name" autocomplete="name" required aria-required="true">', true) +
      field('cf-email', 'Email', '<input id="cf-email" name="email" type="email" autocomplete="email" required aria-required="true">', true) +
      (reasons.length ? field('cf-reason', 'What\'s this about?', '<select id="cf-reason" name="reason"><option value="">Choose one</option>' +
        reasons.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('') + '</select>') : '') +
      field('cf-message', 'Message', '<textarea id="cf-message" name="message" rows="6"></textarea>') +
      '<div class="hp" aria-hidden="true"><label>Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<div class="form-actions"><button type="submit" class="btn btn-primary">Send message</button></div>' +
      '</form><div class="form-done" role="status" aria-live="polite"></div></div>';
    return {
      html: html,
      after: function (root) {
        var form = root.querySelector('form');
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var errs = [];
          var val = function (sel) { var el = form.querySelector(sel); return el ? el.value.trim() : ''; };
          var name = val('#cf-name'), email = val('#cf-email');
          setErr(form, 'cf-name', name ? '' : 'Please enter your name.', errs);
          setErr(form, 'cf-email', !email ? 'Please enter your email address.' : (G.validEmail(email) ? '' : 'That email address doesn\'t look right. Check for typos, like a missing "@" or ".com".'), errs);
          if (errs.length) { errs[0].focus(); return; }
          var done = root.querySelector('.form-done');
          var btn = form.querySelector('button[type="submit"]');
          var reason = val('#cf-reason'), site = ctx.siteName || 'David Gambal';
          // Messages are emailed by Web3Forms; its access key (in assets/config.js) is public by design.
          var key = (window.SITE_CONFIG || {}).web3formsKey;
          var send = val('input[name="website"]') ? Promise.resolve(true) // the spam trap was filled in: pretend it went
            : !key ? Promise.reject(new Error('not set up'))
              : fetch('https://api.web3forms.com/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                  access_key: key, from_name: site + ' website', subject: 'Website message from ' + name + (reason ? ' (' + reason + ')' : ''),
                  name: name, email: email, reason: reason, message: val('#cf-message')
                })
              }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.success) throw new Error('not sent'); return true; });
          btn.disabled = true; btn.textContent = 'Sending…';
          var oldErr = form.querySelector('.form-err'); if (oldErr) oldErr.remove();
          send.then(function () {
            form.hidden = true;
            done.innerHTML = '<h2 tabindex="-1">Thanks, ' + esc(name.split(' ')[0]) + '!</h2><p>Your message is on its way. David will reply to ' + esc(email) + '.</p>';
            done.querySelector('h2').focus();
          }, function () {
            btn.disabled = false; btn.textContent = 'Send message';
            var p = document.createElement('p');
            p.className = 'err form-err'; p.setAttribute('role', 'alert');
            p.textContent = 'Sorry, your message didn\'t go through. Please try again in a minute.';
            form.querySelector('.form-actions').after(p);
          });
        });
      }
    };
  };
  function field(id, label, control, required) {
    return '<div class="field"><label for="' + id + '">' + label + (required ? ' <span class="req">(required)</span>' : '') + '</label>' +
      control + '<p class="err" id="' + id + '-err" hidden></p></div>';
  }
  function setErr(form, id, msg, errs) {
    var input = form.querySelector('#' + id), p = form.querySelector('#' + id + '-err');
    p.textContent = msg; p.hidden = !msg;
    if (msg) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', id + '-err'); errs.push(input); }
    else { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); }
  }

  function notFound() {
    return { title: 'Page not found', html: pageHead('Page not found') + '<div class="wrap page-body"><div class="prose"><p>That page doesn\'t exist, or it\'s been hidden.</p><p><a href="#/">Go to the homepage →</a></p></div></div>' };
  }

  /* ---------- router ---------- */
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, ''), q = '';
    var qi = h.indexOf('?');
    if (qi >= 0) { q = h.slice(qi + 1); h = h.slice(0, qi); }
    // a badly written address (e.g. a stray %) shows "Page not found" rather than a blank page
    var parts = h.split('/').filter(Boolean).map(function (p) { try { return decodeURIComponent(p); } catch (e) { return '\u0000'; } });
    return { parts: parts, query: new URLSearchParams(q) };
  }
  function setMeta(title, data) {
    document.title = title ? title + ' · ' + (data.settings.siteTitle || 'David Gambal') : (data.settings.siteTitle || 'David Gambal');
    var m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute('content', data.settings.seoDescription || '');
  }

  function route() {
    var r = parseHash();
    // The editor lives at /admin/ (its own page). Old #/admin addresses go there; preview only exists inside the editor.
    if (!window.ADMIN && r.parts[0] === 'admin') { location.replace(G.base + 'admin/'); return Promise.resolve(); }
    if (window.ADMIN && r.query.has('preview')) sessionStorage.setItem(PREVIEW_KEY, '1');
    if (r.parts[0] === 'admin') {
      inAdmin = true;
      document.body.className = 'is-admin';
      return window.ADMIN.open(r.parts.slice(1));
    }
    var leaving = inAdmin && window.ADMIN ? window.ADMIN.flush() : Promise.resolve();
    inAdmin = false;
    return leaving.then(function () { return G.loadContent(); }).then(function (content) {
      var preview = !!window.ADMIN && sessionStorage.getItem(PREVIEW_KEY) === '1';
      var data = preview ? content.draft : content.published;
      var ctx = makeCtx(data, preview);
      var view, current = r.parts[0] || '';
      if (!r.parts.length) {
        var hv = window.THEME.home(ctx); // a theme may return { html, after } to run code once the page is shown
        view = typeof hv === 'string' ? { html: hv, title: '' } : { html: hv.html, title: '', after: hv.after };
      }
      else {
        var sec = ctx.sections.filter(function (s) { return s.slug === r.parts[0]; })[0];
        // a design may send an old address to where that page is now (THEME.redirect returns the new address, or nothing)
        var moved = window.THEME.redirect && window.THEME.redirect(r.parts, ctx, sec);
        if (moved) { location.replace('#/' + moved); return; }
        // a design may draw a kind of section its own way (THEME.render[type], which may return nothing to use the standard page)
        var own = sec && window.THEME.render && window.THEME.render[sec.type];
        view = (own && own(ctx, sec, r.parts[1])) || (sec && R[sec.type] ? R[sec.type](ctx, sec, r.parts[1]) : notFound());
        if (sec && view.title === undefined) view.title = sec.title;
      }
      document.body.className = 'is-site' + (r.parts.length ? ' is-inner' : ' is-home') + (preview ? ' is-preview' : '');
      app.innerHTML = window.THEME.shell(ctx, { content: view.html, current: current, isHome: !r.parts.length }) +
        (preview ? '<div class="preview-bar" role="region" aria-label="Preview"><span><strong>Preview</strong> · you\'re seeing unpublished changes</span>' +
          '<a href="#/admin">Back to editor</a><button type="button" id="exit-preview">Exit preview</button></div>' : '');
      setMeta(view.title, data);
      G.hydrate(app);
      if (view.after) view.after(app);
      wireShell();
      if (!firstRender) {
        window.scrollTo(0, 0);
        var h1 = app.querySelector('h1');
        if (h1) { if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
      }
      firstRender = false;
    });
  }
  function wireShell() {
    if (window.THEME.fitNav) window.THEME.fitNav(); // a design may size its menu to the space it has
    var t = app.querySelector('.menu-toggle');
    if (t) t.addEventListener('click', function () {
      var open = t.getAttribute('aria-expanded') !== 'true';
      t.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('nav-open', open);
    });
    // Choosing a page in the phone menu closes it, even the page you're already on (which doesn't reload).
    var nav = app.querySelector('#site-nav');
    if (t && nav) nav.addEventListener('click', function (e) {
      if (!e.target.closest('a') || !document.body.classList.contains('nav-open')) return;
      document.body.classList.remove('nav-open');
      t.setAttribute('aria-expanded', 'false');
    });
    var x = app.querySelector('#exit-preview');
    if (x) x.addEventListener('click', function () { sessionStorage.removeItem(PREVIEW_KEY); route(); });
    // "Skip to content": page addresses use the # part of the URL, so following href="#main" would load a
    // "Page not found" page. Move focus to the main content instead, without changing the address.
    var skip = app.querySelector('.skip');
    if (skip) skip.addEventListener('click', function (e) {
      var main = app.querySelector('main');
      if (!main) return;
      e.preventDefault();
      if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
      main.focus({ preventScroll: true });
      main.scrollIntoView({ block: 'start' });
    });
  }
  // The phone menu closes with Escape, and focus goes back to the menu button.
  function menuKeys(e) {
    if (e.key !== 'Escape' || !document.body.classList.contains('nav-open')) return;
    var t = app.querySelector('.menu-toggle');
    document.body.classList.remove('nav-open');
    if (t) { t.setAttribute('aria-expanded', 'false'); t.focus(); }
  }

  window.SITE = { route: route, previewKey: PREVIEW_KEY, pageHead: pageHead, sectionPhotos: sectionPhotos, lightbox: lightbox };
  document.addEventListener('DOMContentLoaded', function () {
    app = document.getElementById('app');
    document.addEventListener('keydown', menuKeys);
    window.addEventListener('hashchange', route);
    route();
  });
})();
