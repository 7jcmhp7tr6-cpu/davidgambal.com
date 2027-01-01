/* Stage (grey): dark grey, frosted glass, menu across the top. */
(function () {
  'use strict';
  var esc = function (s) { return window.G.esc(s); };

  /* Light / dark mode: dark unless the visitor chose light; the choice is remembered in this browser.
     Set before the first draw so the page never flashes the wrong colors. */
  var MODE_KEY = 'gambal-stage-mode';
  function savedMode() { try { return localStorage.getItem(MODE_KEY) === 'light' ? 'light' : 'dark'; } catch (e) { return 'dark'; } }
  document.documentElement.setAttribute('data-mode', savedMode());
  var MI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var SUN = MI + '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>';
  var MOON = MI + '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
  function modeButton() {
    var light = document.documentElement.getAttribute('data-mode') === 'light';
    var label = light ? 'Switch to dark mode' : 'Switch to light mode';
    return '<button type="button" class="mode-toggle" aria-label="' + label + '" title="' + label + '">' + (light ? MOON : SUN) + '</button>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.mode-toggle');
    if (!b) return;
    var root = document.documentElement, next = root.getAttribute('data-mode') === 'light' ? 'dark' : 'light';
    root.classList.add('mode-anim'); // a short cross-fade between the two color sets
    root.setAttribute('data-mode', next);
    try { localStorage.setItem(MODE_KEY, next); } catch (err) { /* private browsing: works for this visit only */ }
    b.outerHTML = modeButton();
    var nb = document.querySelector('.mode-toggle');
    if (nb) nb.focus({ preventScroll: true });
    setTimeout(function () { root.classList.remove('mode-anim'); }, 450);
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.about-more');
    if (!b) return;
    var box = b.closest('.about-box');
    var open = b.getAttribute('aria-expanded') !== 'true';
    box.classList.toggle('is-expanded', open);
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    b.textContent = open ? 'Read Less' : 'Read More';
  });
  /* Stage's page layout (December 2026, from Dave): Gambal Music (products + pictures), Percussionist, Arranger,
     Instructor, Judge, Podcasts, Videos, Gambal Mallets (+ pictures), Contact. No About page (it's a box on the
     homepage), no gallery, no Plant-Based Living. restructure() turns the older layout into this one, keeping
     anything already edited; it runs once on saved content and on the starting content. */
  var LAYOUT = 'stage-2026-12';
  var OLD_EYEBROW = 'Percussionist · Arranger · Instructor';
  var OLD_PRODUCTS_INTRO = '<p>A sentence or two introducing David\'s products goes here.</p>';
  var OLD_ABOUT = '<p>David\'s story goes here: where he grew up, how he started playing, and the teachers who shaped him.</p>' +
    '<h2>Performing</h2><p>Ensembles, venues and highlights.</p><h2>Arranging</h2><p>The kinds of groups he writes for.</p>' +
    '<h2>Teaching</h2><p>Students, programs, clinics and masterclasses.</p>';
  function page(id, slug, title, html) {
    return { id: id, type: 'page', slug: slug, title: title, menuTitle: title, visible: true, html: html };
  }
  function restructure(c) {
    if (c.layout === LAYOUT) return false;
    var G = window.G, old = {}, others = [];
    var KNOWN = ['s-mallets', 's-products', 's-about', 's-media', 's-gallery', 's-plant', 's-contact'];
    c.sections.forEach(function (s) { old[s.id] = s; if (KNOWN.indexOf(s.id) < 0) others.push(s); });
    var gal = old['s-gallery'];
    function photosFrom(ids) { // gallery photos move onto the pages that now hold pictures
      var out = [];
      ((gal && gal.albums) || []).forEach(function (a) {
        if (ids.indexOf(a.id) >= 0) a.photos.forEach(function (p) { out.push(G.clone(p)); });
      });
      return out;
    }
    var prod = old['s-products'];
    var music = {
      id: 's-music', type: 'products', slug: 'gambal-music', title: 'Gambal Music', menuTitle: 'Gambal Music', visible: true,
      html: !prod || prod.html === OLD_PRODUCTS_INTRO ? '<p>David is the owner of Gambal Music, which manufactures leather cymbal straps and pads. David was also the co-founder of Gambal Manufacturing, a percussion mallet and accessory manufacturer.</p>' : prod.html,
      products: prod ? prod.products : [], productsHeading: 'Products',
      photos: []
    };
    var items = (old['s-media'] && old['s-media'].items) || [];
    function media(id, slug, title, intro, keep) {
      return { id: id, type: 'media', slug: slug, title: title, menuTitle: title, visible: true, html: intro, items: items.filter(keep) };
    }
    var mallets = old['s-mallets'] || page('s-mallets', 'gambal-mallets', 'Gambal Mallets', '<p>A short introduction to Gambal Mallets goes here.</p>');
    if (!mallets.photos) { mallets.photos = photosFrom(['workshop', 'early-days']); mallets.photosHeading = 'Pictures'; }
    c.sections = [music,
      page('s-percussionist', 'percussionist', 'Percussionist', '<p>David\'s work as a performer goes here: ensembles, venues and highlights.</p>'),
      page('s-arranger', 'arranger', 'Arranger', '<p>David\'s arranging goes here: the kinds of groups he writes for, and a few arrangements to listen to.</p>'),
      page('s-instructor', 'instructor', 'Instructor', '<p>David\'s teaching goes here: students, programs, clinics and masterclasses.</p>'),
      page('s-judge', 'judge', 'Judge', '<p>David\'s judging goes here: the events and circuits he judges, and what he listens for.</p>'),
      media('s-podcasts', 'podcasts', 'Podcasts', '<p>Conversations and interviews. The newest are always at the top.</p>', function (i) { return i.type === 'podcast'; }),
      media('s-videos', 'videos', 'Videos', '<p>Lessons and performances. The newest are always at the top.</p>', function (i) { return i.type !== 'podcast'; }),
      mallets].concat(others, old['s-contact'] ? [old['s-contact']] : []);
    var h = c.home = c.home || {};
    if (!h.eyebrow || h.eyebrow === OLD_EYEBROW) h.eyebrow = OLD_EYEBROW + ' · Judge';
    if (h.about === undefined) {
      var ab = old['s-about'];
      h.aboutTitle = 'About David';
      h.about = !ab || ab.html === OLD_ABOUT ? 'David\'s story goes here: where he grew up, how he started playing, and the teachers who shaped him.\n\nA second short paragraph can follow.'
        : ab.html.replace(/<\/(p|h[1-6]|li)>/g, '\n\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
    }
    c.layout = LAYOUT;
    return true;
  }
  /* Later wording changes from Dave (December 2026). Each only replaces the old starting wording, so Dave's own edits stay. */
  function tweaks(c) {
    var changed = false;
    // Step 1 (the Gambal Mfg. renames) runs once too, so Dave can later rename the page however he likes.
    if ((c.stageStep || 0) < 1) c.sections.forEach(function (s) {
      if (s.id !== 's-mallets') return;
      if (s.title === 'Gambal Mallets') { s.title = 'Gambal Mfg.'; changed = true; }
      if (s.menuTitle === 'Gambal Mallets') { s.menuTitle = 'Gambal Mfg.'; changed = true; }
      if (s.slug === 'gambal-mallets') { s.slug = 'gambal-mfg'; changed = true; }
      var oldIntro = '<p>A short introduction to Gambal Mallets goes here.</p>';
      if (s.html && s.html.indexOf(oldIntro) === 0) { s.html = '<p>A short introduction to Gambal Mfg. goes here.</p>' + s.html.slice(oldIntro.length); changed = true; }
    });
    var st = c.settings || {};
    if ((c.stageStep || 0) < 1 && st.footerLink && st.footerLink.label === 'Gambal cymbal straps at Steve Weiss Music') { st.footerLink.label = 'Cymbal straps/pads'; changed = true; }
    if ((c.stageStep || 0) < 1 && st.seoDescription && st.seoDescription.indexOf('The story of Gambal Mallets') >= 0) { st.seoDescription = st.seoDescription.replace('The story of Gambal Mallets', 'Gambal Mfg.'); changed = true; }
    // Step 2: Gambal Music's three tabs (Cymbal straps, Cymbal pads, 1217 Percussion) and the footer link to
    // Steve Weiss's Gambal Music page. Runs once, so a tab Dave later deletes doesn't come back.
    if ((c.stageStep || 0) < 2) {
      var music = c.sections.filter(function (s) { return s.id === 's-music'; })[0];
      if (music) {
        var ps = music.products = music.products || [];
        var straps = ps.filter(function (p) { return p.id === 'pr1'; })[0];
        if (straps) {
          if (straps.name === 'Gambal cymbal straps') straps.name = 'Cymbal straps';
          if (!straps.image) { straps.image = 'assets/img/gambal-cymbal-straps.png'; straps.imageAlt = 'A pair of black leather Gambal Music cymbal straps'; }
        }
        if (!ps.some(function (p) { return p.id === 'pr-pads'; })) ps.push({
          id: 'pr-pads', name: 'Cymbal pads', image: 'assets/img/gambal-cymbal-pads.png', imageAlt: 'A pair of black leather Gambal Music cymbal pads',
          description: 'A line or two about the pads goes here: what they\'re made of, and how they go with the straps.',
          buttonLabel: 'Buy at Steve Weiss Music', url: 'https://www.steveweissmusic.com/products/gambal-music-cymbal-pads-1pair'
        });
        if (!ps.some(function (p) { return p.id === 'pr-1217'; })) ps.push({
          id: 'pr-1217', name: '1217 Percussion', image: 'assets/img/percussion-1217-legacy-250.jpg',
          imageAlt: 'A Legacy 250 rope tension snare drum with red hoops and white rope, from Percussion 1217',
          description: 'David has a partnership with Dave Roche of 1217 Percussion.\n\nA line or two more about the partnership goes here.',
          buttonLabel: 'Visit 1217 Percussion', url: 'https://www.percussion1217.com/about'
        });
        if (music.productsHeading === 'Products') music.productsHeading = ''; // the tabs say it
      }
      if (st.footerLink && /steveweissmusic\.com\/products\/gambal-music-cymbal-straps/.test(st.footerLink.url || '')) {
        st.footerLink.url = 'https://www.steveweissmusic.com/collections/vendors?q=Gambal%20Music';
      }
      c.stageStep = 2;
      changed = true;
    }
    // Step 3: no pictures under the Gambal Music tabs; the 1217 photo is now cropped square-ish around the drum.
    if ((c.stageStep || 0) < 3) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-music') return;
        s.photos = []; delete s.photosHeading;
        (s.products || []).forEach(function (p) { if (p.image === 'assets/img/percussion-1217-legacy-250.webp') p.image = 'assets/img/percussion-1217-legacy-250.jpg'; });
      });
      c.stageStep = 3;
      changed = true;
    }
    // Step 4: the Percussionist page's tabs (DCI, ACC, Judging, Performing), with placeholder text and sample stock
    // photos from Unsplash (free to use; they need an internet connection) until Dave adds his own.
    if ((c.stageStep || 0) < 4) {
      var U = function (id) { return 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=max&q=75&w=1800'; };
      c.sections.forEach(function (s) {
        if (s.id !== 's-percussionist' || (s.tabs && s.tabs.length)) return;
        if (s.html === '<p>David\'s work as a performer goes here: ensembles, venues and highlights.</p>') {
          s.html = '<p>As a performer, David was a member of the percussion section of the infamous Bridgemen Drum &amp; Bugle Corps, Bayonne, New Jersey for 4 years. During his time, the Bridgemen won the Drum Corps International’s Best Percussion Trophy in 1980, 1981, and 1982. David has continued to perform throughout his life, and is now a member of the band Unpolished with his beautiful wife Laura, who plays bass. Unpolished plays throughout NEPA.</p>';
        }
        s.tabs = [
          { id: 'tab-dci', name: 'DCI', image: U('1598332134565-80c65c428c64'), imageAlt: 'Sample photo: a drumline in white uniforms',
            description: 'David\'s work in DCI goes here: the corps he has worked with, the years, and his role with each.\n\nA second short paragraph can follow.', buttonLabel: '', url: '' },
          { id: 'tab-acc', name: 'ACC', image: U('1548895342-cbe56c360e2a'), imageAlt: 'Sample photo: sticks raised over a row of percussion',
            description: 'David\'s work with ACC goes here: what he does, and how long he has been involved.\n\nA second short paragraph can follow.', buttonLabel: '', url: '' },
          { id: 'tab-judging', name: 'Judging', image: U('1763219353007-d5b2600443dd'), imageAlt: 'Sample photo: a marching band on the field',
            description: 'David\'s judging goes here: the circuits and contests he judges, and what he listens for.\n\nA second short paragraph can follow.', buttonLabel: '', url: '' },
          { id: 'tab-performing', name: 'Performing', image: U('1549223565-49541e8416dc'), imageAlt: 'Sample photo: a drummer playing on stage',
            description: 'David\'s performing goes here: ensembles, venues and highlights.\n\nA second short paragraph can follow.', buttonLabel: '', url: '' }
        ];
      });
      c.stageStep = 4;
      changed = true;
    }
    // Step 5: the Arranger page's lists: Groups (schools and years) and Awards (championship placings). The school
    // names are made up, so nothing here reads as a real fact about Dave until he replaces them.
    if ((c.stageStep || 0) < 5) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-arranger' || (s.lists && s.lists.length)) return;
        if (s.html === '<p>David\'s arranging goes here: the kinds of groups he writes for, and a few arrangements to listen to.</p>') {
          s.html = '<p>David\'s arranging goes here: the kinds of groups he writes for, and a few arrangements to listen to.</p>' +
            '<p>The groups and awards below are sample entries for now.</p>';
        }
        s.lists = [
          { id: 'list-groups', title: 'Groups', columns: ['School', 'Years'], rows: [
            ['John Doe High School', '1992–1994; 1997–2024'],
            ['Jane Doe Regional High School', '1995–2003'],
            ['Maple Ridge High School', '2001–2009; 2015–2019'],
            ['Riverbend Area High School', '2008–2016'],
            ['Cedar Valley High School', '2012–2018'],
            ['Northfield Township High School', '2019–2024']
          ] },
          { id: 'list-awards', title: 'Awards', columns: ['Year', 'Group', 'Result'], rows: [
            ['2023', 'Northfield Township High School', 'Overall 1st, Percussion 1st'],
            ['2019', 'John Doe High School', 'Overall 2nd, Percussion 1st'],
            ['2016', 'Riverbend Area High School', 'Percussion 1st'],
            ['2011', 'Maple Ridge High School', 'Overall 1st, Music 2nd'],
            ['2004', 'Jane Doe Regional High School', 'Overall 3rd, Percussion 1st'],
            ['1997', 'John Doe High School', 'Overall 1st, Percussion 2nd']
          ] }
        ];
      });
      c.stageStep = 5;
      changed = true;
    }
    // Step 6: Awards belongs to Instructor, not Arranger. Move it (with any edits made since) and give Instructor a
    // made-up Groups list of its own, using the same made-up schools the awards name.
    if ((c.stageStep || 0) < 6) {
      var arr = c.sections.filter(function (s) { return s.id === 's-arranger'; })[0];
      var ins = c.sections.filter(function (s) { return s.id === 's-instructor'; })[0];
      if (arr && ins && !(ins.lists && ins.lists.length)) {
        var awards = null;
        (arr.lists || []).forEach(function (l, i) { if (!awards && l.id === 'list-awards') { awards = l; arr.lists.splice(i, 1); } });
        if (arr.html === '<p>David\'s arranging goes here: the kinds of groups he writes for, and a few arrangements to listen to.</p>' +
            '<p>The groups and awards below are sample entries for now.</p>') {
          arr.html = '<p>David\'s arranging goes here: the kinds of groups he writes for, and a few arrangements to listen to.</p>' +
            '<p>The groups below are sample entries for now.</p>';
        }
        if (ins.html === '<p>David\'s teaching goes here: students, programs, clinics and masterclasses.</p>') {
          ins.html = '<p>David\'s teaching goes here: students, programs, clinics and masterclasses.</p>' +
            '<p>The groups and awards below are sample entries for now.</p>';
        }
        ins.lists = [{ id: 'list-instructor-groups', title: 'Groups', columns: ['School', 'Years'], rows: [
          ['John Doe High School', '1995–2000; 2017–2021'],
          ['Jane Doe Regional High School', '2002–2006'],
          ['Maple Ridge High School', '2009–2013'],
          ['Riverbend Area High School', '2014–2018'],
          ['Northfield Township High School', '2020–2024'],
          ['Oakwood Hills High School', '2022–2024']
        ] }];
        if (awards) ins.lists.push(awards);
      }
      c.stageStep = 6;
      changed = true;
    }
    // Step 7: Podcasts shows a grid of real episodes: Dave's three "When We Marched" appearances (Movie Reviews and More,
    // on Krowdz). Dates are the YouTube upload dates; descriptions are short summaries of the YouTube descriptions.
    // The made-up placeholder episodes (no link, title in [brackets]) are removed.
    if ((c.stageStep || 0) < 7) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-podcasts') return;
        s.grid = true;
        if (s.html === '<p>Conversations and interviews. The newest are always at the top.</p>') {
          s.html = '<p>Conversations and interviews. Play an episode right here, or open it on YouTube. The newest are always at the top.</p>';
        }
        s.items = (s.items || []).filter(function (i) { return i.url || !/^\[.*\]$/.test(i.title || ''); });
        [
          { id: 'pod-wwm-10', title: 'When We Marched #10: The judges\' view', type: 'podcast', date: '2026-12-14', url: 'https://www.youtube.com/watch?v=RxegIevsDqk',
            description: 'The marching arts from the judging side: Dave talks with fellow judges Duane DeWire and Thomas BeeBe about judging, and the corps each of them marched with and taught.', pinned: false },
          { id: 'pod-wwm-8', title: 'When We Marched #8: Drum corps stories', type: 'podcast', date: '2026-11-17', url: 'https://www.youtube.com/watch?v=yg34Vkb9wMc',
            description: 'Dave, Duane DeWire and J. Frank Nash trade stories from their marching years, from the Bridgemen and St. Rita\'s Brassmen to the Skyliners and the Madison Scouts.', pinned: false },
          { id: 'pod-wwm-6', title: 'When We Marched #6: Dave Gambal', type: 'podcast', date: '2026-11-07', url: 'https://www.youtube.com/watch?v=lsseYzjrKBI',
            description: 'Dave tells his story: from playing cymbals with the Minute Men at age seven, to three DCI Best Percussion titles with the Bridgemen, to arranging and teaching.', pinned: false }
        ].forEach(function (ep) {
          var v = window.G && window.G.parseVideo ? window.G.parseVideo(ep.url) : null;
          var have = s.items.some(function (i) { return i.url && (i.url === ep.url || (v && i.url.indexOf(v.id) >= 0)); });
          if (!have) s.items.push(ep);
        });
      });
      c.stageStep = 7;
      changed = true;
    }
    // Step 8: Videos uses the same grid as Podcasts (its sample videos stay until Dave adds real ones).
    if ((c.stageStep || 0) < 8) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-videos') return;
        s.grid = true;
        if (s.html === '<p>Lessons and performances. The newest are always at the top.</p>') {
          s.html = '<p>Lessons and performances. Play a video right here, or open it on YouTube. The newest are always at the top.</p>';
        }
      });
      c.stageStep = 8;
      changed = true;
    }
    // Step 9: a shop link in the welcome box, above the Innovative Percussion profile link.
    if ((c.stageStep || 0) < 9) {
      c.home = c.home || {};
      if (!c.home.shopLink) c.home.shopLink = { label: 'Buy Gambal Music cymbal straps/pads at Steve Weiss Music', url: 'https://www.steveweissmusic.com/collections/vendors?q=Gambal%20Music' };
      c.stageStep = 9;
      changed = true;
    }
    // Step 10: the shop link names the store.
    if ((c.stageStep || 0) < 10) {
      var sl = c.home && c.home.shopLink;
      if (sl && sl.label === 'Buy Gambal Music cymbal straps/pads') sl.label = 'Buy Gambal Music cymbal straps/pads at Steve Weiss Music';
      c.stageStep = 10;
      changed = true;
    }
    // Step 11: Podcasts and Videos become one "Media" page (menu: Media), shown as two tabs. The Podcasts tab holds
    // the items whose kind is Podcast; the Videos tab holds every other kind. The section keeps the id s-podcasts.
    // Old links (#/podcasts, #/videos) are sent to the right tab by THEME.redirect.
    // Also: the search-engine description names all four roles and today's pages.
    if ((c.stageStep || 0) < 11) {
      var pods = null, vids = null;
      c.sections.forEach(function (s) { if (s.id === 's-podcasts') pods = s; if (s.id === 's-videos') vids = s; });
      if (pods && vids) {
        var have = {};
        (pods.items || []).forEach(function (i) { have[i.id] = 1; });
        pods.items = (pods.items || []).concat((vids.items || []).filter(function (i) { return !have[i.id]; }));
        c.sections.splice(c.sections.indexOf(vids), 1);
      }
      if (pods) {
        if (pods.title === 'Podcasts') pods.title = 'Media';
        if (pods.menuTitle === 'Podcasts') pods.menuTitle = 'Media';
        if (pods.slug === 'podcasts') pods.slug = 'media';
        pods.grid = true;
        pods.mediaTabs = true;
        if (/^<p>Conversations and interviews\./.test(pods.html || '')) {
          pods.html = '<p>Podcasts and videos. Play one right here, or open it on YouTube. The newest are always at the top.</p>';
        }
      }
      var st11 = c.settings || {};
      if (st11.seoDescription === 'David Gambal: percussionist, arranger and instructor. Gambal Mfg., lessons, podcasts, videos and photos.') {
        st11.seoDescription = 'David Gambal: percussionist, arranger, instructor and judge. Gambal Music cymbal straps and pads, Gambal Mfg., podcasts and videos.';
      }
      c.stageStep = 11;
      changed = true;
    }
    // Step 12: Gambal Mfg. moves off the menu and shows as the last tab on the Gambal Music page (tabOf). It stays its own
    // section in the editor, with its text and pictures; #/gambal-mfg opens that tab.
    if ((c.stageStep || 0) < 12) {
      c.sections.forEach(function (s) { if (s.id === 's-mallets') s.tabOf = 's-music'; });
      c.stageStep = 12;
      changed = true;
    }
    // Step 13: that tab is renamed "History of Gambal Mallets" (Dave can rename it in the editor). Its address becomes
    // #/gambal-music/history, which stays the same if the tab is renamed later; old links still find it.
    if ((c.stageStep || 0) < 13) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-mallets') return;
        if (s.title === 'Gambal Mfg.') s.title = 'History of Gambal Mallets';
        if (s.menuTitle === 'Gambal Mfg.') s.menuTitle = 'History of Gambal Mallets';
        if (s.slug === 'gambal-mfg') s.slug = 'history';
        var intro = '<p>A short introduction to Gambal Mfg. goes here.</p>';
        if (s.html && s.html.indexOf(intro) === 0) s.html = '<p>A short introduction to the history of Gambal Mallets goes here.</p>' + s.html.slice(intro.length);
      });
      var st13 = c.settings || {};
      if (st13.seoDescription === 'David Gambal: percussionist, arranger, instructor and judge. Gambal Music cymbal straps and pads, Gambal Mfg., podcasts and videos.') st13.seoDescription = 'David Gambal: percussionist, arranger, instructor and judge. Gambal Music cymbal straps and pads, the history of Gambal Mallets, podcasts and videos.';
      c.stageStep = 13;
      changed = true;
    }
    // Step 14: About David, shortened from Dave's Innovative Percussion bio (approved by the user, December 2026).
    // Replaces only the placeholder, so Dave's own text is kept.
    if ((c.stageStep || 0) < 14) {
      var hh = c.home || {};
      if (hh.about === 'David\'s story goes here: where he grew up, how he started playing, and the teachers who shaped him.\n\nA second short paragraph can follow.') {
        hh.about = 'David Gambal has spent more than 40 years in the marching arts as a percussion arranger, instructor, judge, clinician and performer. He marched with the Bridgemen when they won three straight DCI Best Percussion titles (1980–82), and has judged for DCA, NJA, WGI and KIDA.\n\n' +
          'As an arranger and instructor, Dave has helped bands to 18 Atlantic Coast Championship titles and eight Best Percussion awards, and his indoor lines have won KIDA and TIA championships. He also owns Gambal Music, maker of leather cymbal straps and pads, and co-founded Gambal Manufacturing.';
      }
      c.stageStep = 14;
      changed = true;
    }
    // Step 15: no welcome sentence under Dave's name (the user, December 2026); the editor doesn't offer it (homeWelcome).
    if ((c.stageStep || 0) < 15) {
      var hw = c.home || {};
      if (hw.welcome === 'A short welcome from David goes here: two or three sentences about his work as a performer, arranger and teacher.') hw.welcome = '';
      c.stageStep = 15;
      changed = true;
    }
    // Step 16: the Judge page gets the Tournament (TOB/TIA) logo, redrawn sharper from njatob.org (white in dark mode), and
    // the NJA Hall of Fame Class of 2026 (approved by the user, December 2026). Only if the page still has its placeholder.
    if ((c.stageStep || 0) < 16) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-judge' || s.html !== '<p>David\'s judging goes here: the events and circuits he judges, and what he listens for.</p>') return;
        var logo = 'assets/img/tournament-tob-tia.png';
        s.html = '<figure data-img="' + logo + '"><img data-img="' + logo + '" alt="Tournament of Bands and Tournament Indoor Association"></figure>' + s.html +
          '<h2>NJA Hall of Fame, Class of 2026</h2>' +
          '<p>In July 2026, David was inducted into the National Judges Association Hall of Fame as a member of its Class of 2026. ' +
          'The NJA, the judging association for Tournament of Bands and Tournament Indoor Association events, gives the honor for a lifetime of service and dedication to the association and to the marching arts.</p>' +
          '<p><a href="https://njatob.org/nja-hall-of-fame-announces-the-class-of-2026/">Read the NJA announcement →</a></p>';
      });
      c.stageStep = 16;
      changed = true;
    }
    // Step 17: the Judge page's placeholder line becomes the judging line from Dave's bio, and his photo from the induction
    // (cropped clear of the logo and banner the original had) sits to the right of the Hall of Fame write-up.
    if ((c.stageStep || 0) < 17) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-judge' || !s.html) return;
        var ph = '<p>David\'s judging goes here: the events and circuits he judges, and what he listens for.</p>';
        if (s.html.indexOf(ph) >= 0) s.html = s.html.replace(ph, '<p>David has judged for Drum Corps Associates (DCA), the National Judges Association (NJA), Winter Guard International (WGI) and the Keystone Indoor Drill Association (KIDA), evaluating some of the finest programs in the marching arts.</p>');
        var hof = '<h2>NJA Hall of Fame, Class of 2026</h2>', pic = 'assets/img/gambal-nja-hall-of-fame-2026.jpg';
        if (s.html.indexOf(hof) >= 0 && s.html.indexOf(pic) < 0) {
          s.html = s.html.replace(hof, hof + '<figure data-img="' + pic + '"><img data-img="' + pic + '" alt="David Gambal speaking at a microphone">' +
            '<figcaption>David at his NJA Hall of Fame induction, July 2026</figcaption></figure>');
        }
      });
      c.stageStep = 17;
      changed = true;
    }
    // Step 18: that photo goes just after the Hall of Fame heading (the heading runs full width; the photo sits beside the
    // paragraph). Only moves it if it's still right before the heading, where a first version of step 17 put it.
    if ((c.stageStep || 0) < 18) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-judge' || !s.html) return;
        var m = /(<figure data-img="assets\/img\/gambal-nja-hall-of-fame-2026\.jpg">[\s\S]*?<\/figure>)(<h2>NJA Hall of Fame, Class of 2026<\/h2>)/.exec(s.html);
        if (m) s.html = s.html.replace(m[0], m[2] + m[1]);
      });
      c.stageStep = 18;
      changed = true;
    }
    // Step 19: the Hall of Fame write-up (heading, photo, text, link) moves out of the Judge page text into the page's
    // highlight box: its own full-width box below the text, like the Groups and Awards boxes (the user, December 2026).
    if ((c.stageStep || 0) < 19) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-judge' || !s.html || (s.boxHtml || '').trim()) return;
        var at = s.html.indexOf('<h2>NJA Hall of Fame, Class of 2026</h2>');
        if (at > 0) { s.boxHtml = s.html.slice(at); s.html = s.html.slice(0, at); }
      });
      c.stageStep = 19;
      changed = true;
    }
    // Step 20: logos for all four circuits Dave has judged (monochrome; white in dark mode), in a row under the judging
    // paragraph, in the order it names them. The Tournament logo moves from above the text into the row, smaller.
    if ((c.stageStep || 0) < 20) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-judge' || !s.html) return;
        var old = /<figure data-img="assets\/img\/tournament-tob-tia\.png">[\s\S]*?<\/figure>/;
        if (!old.test(s.html)) return;
        var fig = function (f, alt) { return '<figure data-img="assets/img/' + f + '"><img data-img="assets/img/' + f + '" alt="' + alt + '"></figure>'; };
        s.html = s.html.replace(old, '') + fig('logo-dca.png', 'Drum Corps Associates (DCA)') + fig('logo-tob-tia.png', 'Tournament of Bands and Tournament Indoor Association (NJA)') +
          fig('logo-wgi.png', 'Winter Guard International (WGI)') + fig('logo-kida.png', 'Keystone Indoor Drill Association (KIDA)');
      });
      c.stageStep = 20;
      changed = true;
    }
    // Step 21: each circuit logo on the Judge page links to that circuit's website (only logos without a link yet).
    if ((c.stageStep || 0) < 21) {
      var LINKS = { 'logo-dca.png': 'https://dcacorps.org/', 'logo-tob-tia.png': 'https://njatob.org/', 'logo-wgi.png': 'https://www.wgi.org/',
        'logo-kida.png': 'https://www.wgi.org/circuit_partner/keystone-indoor-drill-association/' };
      c.sections.forEach(function (s) {
        if (s.id !== 's-judge' || !s.html) return;
        Object.keys(LINKS).forEach(function (f) {
          s.html = s.html.split('<figure data-img="assets/img/' + f + '">').join('<figure data-img="assets/img/' + f + '" data-href="' + LINKS[f] + '">');
        });
      });
      c.stageStep = 21;
      changed = true;
    }
    // Step 22: the Gambal Music introduction, in place of its placeholder (kept if Dave has already written his own).
    if ((c.stageStep || 0) < 22) {
      c.sections.forEach(function (s) { if (s.id === 's-music' && s.html === '<p>A short introduction to Gambal Music goes here.</p>') s.html = '<p>David is the owner of Gambal Music, which manufactures leather cymbal straps and pads. David was also the co-founder of Gambal Manufacturing, a percussion mallet and accessory manufacturer.</p>'; });
      c.stageStep = 22;
      changed = true;
    }
    // Step 23: product names in lower case in the Gambal Music introduction; the Percussionist introduction in place of
    // its placeholder (each only if still the exact earlier text).
    if ((c.stageStep || 0) < 23) {
      c.sections.forEach(function (s) {
        if (s.id === 's-music' && s.html === '<p>David is the owner of Gambal Music, which manufactures Leather Cymbal Straps and Pads. David was also the co-founder of Gambal Manufacturing, a percussion mallet and accessory manufacturer.</p>') s.html = '<p>David is the owner of Gambal Music, which manufactures leather cymbal straps and pads. David was also the co-founder of Gambal Manufacturing, a percussion mallet and accessory manufacturer.</p>';
        if (s.id === 's-percussionist' && s.html === '<p>A short introduction to David as a percussionist goes here. Choose a tab below to read more.</p>') s.html = '<p>As a performer, David was a member of the percussion section of the infamous Bridgemen Drum &amp; Bugle Corps, Bayonne, New Jersey for 4 years. During his time, the Bridgemen won the Drum Corps International’s Best Percussion Trophy in 1980, 1981, and 1982. David has continued to perform throughout his life, and is now a member of the band Unpolished with his beautiful wife Laura, who plays bass. Unpolished plays throughout NEPA.</p>';
      });
      c.stageStep = 23;
      changed = true;
    }
    // Step 24: the tab becomes "History of Gambal Manufacturing" (its address, #/gambal-music/history, stays the same).
    // Only the exact earlier wording changes, so a name or text Dave has written himself is kept.
    if ((c.stageStep || 0) < 24) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-mallets') return;
        if (s.title === 'History of Gambal Mallets') s.title = 'History of Gambal Manufacturing';
        if (s.menuTitle === 'History of Gambal Mallets') s.menuTitle = 'History of Gambal Manufacturing';
        var intro = '<p>A short introduction to the history of Gambal Mallets goes here.</p>';
        if (s.html && s.html.indexOf(intro) === 0) s.html = '<p>A short introduction to the history of Gambal Manufacturing goes here.</p>' + s.html.slice(intro.length);
      });
      var st24 = c.settings || {};
      if (st24.seoDescription === 'David Gambal: percussionist, arranger, instructor and judge. Gambal Music cymbal straps and pads, the history of Gambal Mallets, podcasts and videos.') st24.seoDescription = 'David Gambal: percussionist, arranger, instructor and judge. Gambal Music cymbal straps and pads, the history of Gambal Manufacturing, podcasts and videos.';
      c.stageStep = 24;
      changed = true;
    }
    // Step 25: the cymbal strap and pad photos with their white background cut out (the products themselves are
    // untouched), so dark mode can show them on grey. Only the two bundled photos are swapped, not photos Dave uploads.
    if ((c.stageStep || 0) < 25) {
      c.sections.forEach(function (s) {
        (s.products || []).forEach(function (p) {
          if (p.image === 'assets/img/gambal-cymbal-straps.jpg') p.image = 'assets/img/gambal-cymbal-straps.png';
          if (p.image === 'assets/img/gambal-cymbal-pads.jpg') p.image = 'assets/img/gambal-cymbal-pads.png';
        });
      });
      c.stageStep = 25;
      changed = true;
    }
    // Step 26: the 1217 Percussion tab moves from Gambal Music to the end of the Percussionist page's tabs, as it is
    // (photo, text and button). Old links to it follow it there (see redirect).
    if ((c.stageStep || 0) < 26) {
      var music26 = c.sections.filter(function (s) { return s.id === 's-music'; })[0];
      var perc26 = c.sections.filter(function (s) { return s.id === 's-percussionist'; })[0];
      var at = music26 ? (music26.products || []).map(function (p) { return p.id; }).indexOf('pr-1217') : -1;
      if (at >= 0 && perc26) {
        var p1217 = music26.products.splice(at, 1)[0];
        perc26.tabs = perc26.tabs || [];
        if (!perc26.tabs.some(function (t) { return t.id === 'pr-1217'; })) perc26.tabs.push(p1217);
      }
      c.stageStep = 26;
      changed = true;
    }
    // Step 27: the Media page gets a Gallery tab (after Podcasts and Videos): the page's own pictures, edited in its
    // "Gallery" panel. It starts with sample stock photos (Unsplash) for Dave to replace.
    if ((c.stageStep || 0) < 27) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-podcasts' || (s.photos && s.photos.length)) return;
        s.photos = [
        { id: 'gal-1', src: 'https://images.unsplash.com/photo-1777730933589-754048c25864?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: a marimba and drum set on a stage', caption: '' },
        { id: 'gal-2', src: 'https://images.unsplash.com/photo-1588032786045-59cefda005c0?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: drummer playing a kit on stage', caption: '' },
        { id: 'gal-3', src: 'https://images.unsplash.com/photo-1600779547877-be592ef5aad3?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: instruments on a stage in blue light and haze', caption: '' },
        { id: 'gal-4', src: 'https://images.unsplash.com/photo-1524230659092-07f99a75c013?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: drummer mid-performance', caption: '' },
        { id: 'gal-5', src: 'https://images.unsplash.com/photo-1524368535928-5b5e00ddc76b?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: a band performing for a crowd', caption: '' },
        { id: 'gal-6', src: 'https://images.unsplash.com/photo-1777730917106-354fa013be29?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: two mallets resting on a vibraphone', caption: '' },
        { id: 'gal-7', src: 'https://images.unsplash.com/photo-1786729950772-b1b16803793e?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: a cymbal catching warm light', caption: '' },
        { id: 'gal-8', src: 'https://images.unsplash.com/photo-1719753458800-c09cfb167ac5?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: a conductor and orchestra in a concert hall', caption: '' },
        { id: 'gal-9', src: 'https://images.unsplash.com/photo-1759502418465-62fb7c781e73?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: an orchestra under spotlights', caption: '' },
        { id: 'gal-10', src: 'https://images.unsplash.com/photo-1523689119443-df96632084a1?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: a hand-drum circle outdoors', caption: '' },
        { id: 'gal-11', src: 'https://images.unsplash.com/photo-1616382519098-57806dfc551a?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: drummers rehearsing outside', caption: '' },
        { id: 'gal-12', src: 'https://images.unsplash.com/photo-1774558396250-1571cdddc61c?auto=format&fit=max&q=75&w=1800', alt: 'Sample photo: a young student playing xylophone with mallets', caption: '' }
      ];
        s.photosHeading = 'Gallery';
      });
      c.stageStep = 27;
      changed = true;
    }
    // Step 28: the Judge page's logos gain the Philadelphia Mummers String Band Association (PMSBA), after KIDA, and the
    // Tournament (TOB/TIA) logo moves to the last place: DCA, WGI, KIDA, PMSBA, TOB/TIA.
    if ((c.stageStep || 0) < 28) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-judge' || !s.html || s.html.indexOf('logo-pmsba.png') >= 0) return;
        var fig = function (f) { return new RegExp('<figure data-img="assets/img/' + f.replace(/[.-]/g, '\\$&') + '"[^>]*>[\\s\\S]*?<\\/figure>'); };
        var tob = (s.html.match(fig('logo-tob-tia.png')) || [''])[0];
        if (tob) s.html = s.html.replace(tob, '');
        var add = '<figure data-img="assets/img/logo-pmsba.png" data-href="https://www.pmsba.org/"><img data-img="assets/img/logo-pmsba.png" alt="Philadelphia Mummers String Band Association (PMSBA)"></figure>' + tob;
        var kida = (s.html.match(fig('logo-kida.png')) || [''])[0];
        s.html = kida ? s.html.replace(kida, kida + add) : s.html + add;
      });
      c.stageStep = 28;
      changed = true;
    }
    // Step 29: the judging paragraph names PMSBA too, in the same order as the logos (only if it's still the earlier text).
    if ((c.stageStep || 0) < 29) {
      c.sections.forEach(function (s) {
        if (s.id === 's-judge' && s.html) s.html = s.html.split("<p>David has judged for Drum Corps Associates (DCA), the National Judges Association (NJA), Winter Guard International (WGI) and the Keystone Indoor Drill Association (KIDA), evaluating some of the finest programs in the marching arts.</p>").join("<p>David has judged for Drum Corps Associates (DCA), Winter Guard International (WGI), the Keystone Indoor Drill Association (KIDA), the Philadelphia Mummers String Band Association (PMSBA) and the National Judges Association (NJA), evaluating some of the finest programs in the marching arts.</p>");
      });
      c.stageStep = 29;
      changed = true;
    }
    // Step 30 (menu change, December 2026): Judge, Arranger and Instructor leave the menu and become the last tabs of the
    // Percussionist page, in that order (each keeps its own page in the editor, with its logos, box and lists); the
    // Percussionist "Judging" sample tab goes, as Judge covers it. Gambal Mfg. comes back to the menu, right after
    // Gambal Music, as its own page "History of Gambal Manufacturing" at #/gambal-mfg (menu label "Gambal Mfg.").
    if ((c.stageStep || 0) < 30) {
      var byId = {}; c.sections.forEach(function (s) { byId[s.id] = s; });
      if (byId['s-percussionist']) {
        byId['s-percussionist'].tabs = (byId['s-percussionist'].tabs || []).filter(function (t) { return t.id !== 'tab-judging'; });
        ['s-judge', 's-arranger', 's-instructor'].forEach(function (id) { if (byId[id] && byId[id].type === 'page') byId[id].tabOf = 's-percussionist'; });
      }
      var mfg30 = byId['s-mallets'];
      if (mfg30) {
        delete mfg30.tabOf;
        if (mfg30.menuTitle === 'History of Gambal Manufacturing') mfg30.menuTitle = 'Gambal Mfg.';
        if (mfg30.slug === 'history') mfg30.slug = 'gambal-mfg';
      }
      // order: Gambal Music, Gambal Mfg., Percussionist, then Judge, Arranger, Instructor (their tab order), then the rest
      var first = ['s-music', 's-mallets', 's-percussionist', 's-judge', 's-arranger', 's-instructor'];
      c.sections = first.map(function (id) { return byId[id]; }).filter(Boolean).concat(c.sections.filter(function (s) { return first.indexOf(s.id) < 0; }));
      c.stageStep = 30;
      changed = true;
    }
    // Step 31: the Percussionist page's DCI and ACC sample tabs are removed (its tabs: Performing, 1217 Percussion, Judge,
    // Arranger, Instructor).
    if ((c.stageStep || 0) < 31) {
      c.sections.forEach(function (s) {
        if (s.id === 's-percussionist') s.tabs = (s.tabs || []).filter(function (t) { return t.id !== 'tab-dci' && t.id !== 'tab-acc'; });
      });
      c.stageStep = 31;
      changed = true;
    }
    // Step 32: Performing and Judge are the Percussionist page's first tabs (then 1217 Percussion, Arranger, Instructor).
    if ((c.stageStep || 0) < 32) {
      c.sections.forEach(function (s) { if (s.id === 's-percussionist' && !s.tabOrder) s.tabOrder = ['performing', 'judge']; });
      c.stageStep = 32;
      changed = true;
    }
    // Step 33 (December 2026): a Links page on the main menu, before Contact. Its links are the page's tabs shown as a
    // list (linkCards): Gambal Music at Steve Weiss Music and David's Innovative Percussion profile first, then
    // 1217 Percussion (moved here from Percussionist), then the drum corps and judging circuits. And the menu's
    // "Gambal Mfg." loses its period.
    if ((c.stageStep || 0) < 33) {
      var perc33 = c.sections.filter(function (s) { return s.id === 's-percussionist'; })[0];
      var p1217 = null;
      if (perc33) {
        (perc33.tabs || []).forEach(function (t) { if (t.id === 'pr-1217') p1217 = t; });
        perc33.tabs = (perc33.tabs || []).filter(function (t) { return t.id !== 'pr-1217'; });
      }
      var shop33 = (c.home && c.home.shopLink && c.home.shopLink.url) || 'https://www.steveweissmusic.com/collections/vendors?q=Gambal%20Music';
      var ip33 = (c.settings && c.settings.artistLink && c.settings.artistLink.url) || 'https://www.innovativepercussion.com/artists/david_gambal';
      var L = function (id, name, image, alt, description, buttonLabel, url) { return { id: id, name: name, image: image, imageAlt: alt, description: description, buttonLabel: buttonLabel, url: url }; };
      if (!c.sections.some(function (s) { return s.id === 's-links'; })) {
        var links33 = {
          id: 's-links', type: 'page', slug: 'links', title: 'Links', menuTitle: 'Links', visible: true, linkCards: true,
          html: '<p>Where to buy Gambal Music cymbal straps and pads, David\'s Innovative Percussion artist profile, and the drum corps and judging circuits he has been part of.</p>',
          tabs: [
            L('ln-weiss', 'Gambal Music at Steve Weiss Music', 'assets/img/gambal-cymbal-straps.png', 'Gambal Music leather cymbal straps', 'Leather cymbal straps and pads from Gambal Music.', 'Shop', shop33),
            L('ln-ip', 'Innovative Percussion', '', '', 'David\'s artist profile.', 'View profile', ip33),
            p1217 || L('pr-1217', '1217 Percussion', 'assets/img/percussion-1217-legacy-250.jpg', 'A Legacy 250 rope tension snare drum with red hoops and white rope, from Percussion 1217', 'David has a partnership with Dave Roche of 1217 Percussion.', 'Visit', 'https://www.percussion1217.com/about'),
            L('ln-dci', 'Drum Corps International (DCI)', '', '', '', 'dci.org', 'https://www.dci.org/'),
            L('ln-dca', 'Drum Corps Associates (DCA)', 'assets/img/logo-dca.png', 'Drum Corps Associates (DCA)', '', 'dcacorps.org', 'https://dcacorps.org/'),
            L('ln-wgi', 'Winter Guard International (WGI)', 'assets/img/logo-wgi.png', 'Winter Guard International (WGI)', '', 'wgi.org', 'https://www.wgi.org/'),
            L('ln-kida', 'Keystone Indoor Drill Association (KIDA)', 'assets/img/logo-kida.png', 'Keystone Indoor Drill Association (KIDA)', '', 'wgi.org', 'https://www.wgi.org/circuit_partner/keystone-indoor-drill-association/'),
            L('ln-pmsba', 'Philadelphia Mummers String Band Association (PMSBA)', 'assets/img/logo-pmsba.png', 'Philadelphia Mummers String Band Association (PMSBA)', '', 'pmsba.org', 'https://www.pmsba.org/'),
            L('ln-nja', 'National Judges Association (NJA)', 'assets/img/logo-tob-tia.png', 'Tournament of Bands and Tournament Indoor Association', 'The judging association for Tournament of Bands (TOB) and Tournament Indoor Association (TIA) events.', 'njatob.org', 'https://njatob.org/')
          ]
        };
        if (p1217) { p1217.buttonLabel = p1217.buttonLabel === 'Visit 1217 Percussion' ? 'Visit' : p1217.buttonLabel; }
        var ci33 = -1; c.sections.forEach(function (s, i) { if (s.id === 's-contact') ci33 = i; });
        if (ci33 < 0) c.sections.push(links33); else c.sections.splice(ci33, 0, links33);
      }
      c.sections.forEach(function (s) { if (s.id === 's-mallets' && s.menuTitle === 'Gambal Mfg.') s.menuTitle = 'Gambal Mfg'; });
      c.stageStep = 33;
      changed = true;
    }
    // Step 34: a photo of David in the home page's left box (beside the name), and Gambal Mfg moves to just before Contact
    // in the menu (Gambal Music, Percussionist, Media, Links, Gambal Mfg, Contact).
    if ((c.stageStep || 0) < 34) {
      if (c.home && !c.home.portrait) { c.home.portrait = 'assets/img/david-gambal-portrait.jpg'; c.home.portraitAlt = 'David Gambal, smiling, holding a pair of drumsticks'; }
      var mfg34 = c.sections.filter(function (s) { return s.id === 's-mallets'; })[0];
      if (mfg34) {
        c.sections = c.sections.filter(function (s) { return s !== mfg34; });
        var ci34 = -1; c.sections.forEach(function (s, i) { if (s.id === 's-contact') ci34 = i; });
        if (ci34 < 0) c.sections.push(mfg34); else c.sections.splice(ci34, 0, mfg34);
      }
      c.stageStep = 34;
      changed = true;
    }
    // Step 35: the Percussionist tab "Performing" becomes "Performer" (still the first tab; #/percussionist/performing still finds it).
    if ((c.stageStep || 0) < 35) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-percussionist') return;
        (s.tabs || []).forEach(function (t) { if (t.name === 'Performing') t.name = 'Performer'; });
        if (s.tabOrder) s.tabOrder = s.tabOrder.map(function (k) { return k === 'performing' ? 'performer' : k; });
      });
      c.stageStep = 35;
      changed = true;
    }
    // Step 36: Percussionist tabs in the order Arranger, Instructor, Judge, Performer.
    if ((c.stageStep || 0) < 36) {
      c.sections.forEach(function (s) { if (s.id === 's-percussionist') s.tabOrder = ['arranger', 'instructor', 'judge', 'performer']; });
      c.stageStep = 36;
      changed = true;
    }
    // Step 37: Unpolished (David's band) on Facebook, right below Innovative Percussion on the Links page.
    if ((c.stageStep || 0) < 37) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-links' || (s.tabs || []).some(function (t) { return t.id === 'ln-unpolished'; })) return;
        var at = -1; s.tabs.forEach(function (t, i) { if (t.id === 'ln-ip') at = i; });
        s.tabs.splice(at < 0 ? s.tabs.length : at + 1, 0, { id: 'ln-unpolished', name: 'Unpolished', image: '', imageAlt: '',
          description: 'David\'s band, with his wife Laura on bass. Unpolished plays throughout NEPA.', buttonLabel: 'Facebook', url: 'https://www.facebook.com/share/g/1CdfJynjGp/' });
      });
      c.stageStep = 37;
      changed = true;
    }
    // Step 38: on Judge, TOB/TIA is the first logo, and the row of logos shows below the NJA Hall of Fame box (logosLast).
    if ((c.stageStep || 0) < 38) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-judge') return;
        var FIG = function (name) { return new RegExp('<figure\\b(?:(?!<\\/figure>)[\\s\\S])*?' + name + '(?:(?!<\\/figure>)[\\s\\S])*?<\\/figure>'); };
        var h = s.html || '', tob = FIG('logo-tob-tia').exec(h), dca = FIG('logo-dca').exec(h);
        if (tob && dca && tob.index > dca.index) {
          h = h.replace(tob[0], '');
          h = h.replace(dca[0], tob[0] + dca[0]);
          s.html = h;
        }
        s.logosLast = true;
      });
      c.stageStep = 38;
      changed = true;
    }
    // Step 39: the judging paragraph lists the circuits in the same order as the logos (NJA first).
    if ((c.stageStep || 0) < 39) {
      var OLD39 = 'David has judged for Drum Corps Associates (DCA), Winter Guard International (WGI), the Keystone Indoor Drill Association (KIDA), the Philadelphia Mummers String Band Association (PMSBA) and the National Judges Association (NJA), evaluating';
      var NEW39 = 'David has judged for the National Judges Association (NJA), Drum Corps Associates (DCA), Winter Guard International (WGI), the Keystone Indoor Drill Association (KIDA) and the Philadelphia Mummers String Band Association (PMSBA), evaluating';
      c.sections.forEach(function (s) { if (s.id === 's-judge' && (s.html || '').indexOf(OLD39) >= 0) s.html = s.html.replace(OLD39, NEW39); });
      c.stageStep = 39;
      changed = true;
    }
    // Step 40: a Consultant tab on the Percussionist page, after Instructor (its own page in the editor, like Judge,
    // Arranger and Instructor). Its text is a placeholder for David to replace.
    if ((c.stageStep || 0) < 40) {
      if (!c.sections.some(function (s) { return s.id === 's-consultant'; })) {
        var cons = page('s-consultant', 'consultant', 'Consultant', '<p>David\'s consulting work goes here: the bands, programs and organizations he advises, and what he helps them with.</p>');
        cons.tabOf = 's-percussionist';
        var ii = -1; c.sections.forEach(function (s, i) { if (s.id === 's-instructor') ii = i; });
        if (ii < 0) c.sections.push(cons); else c.sections.splice(ii + 1, 0, cons);
      }
      c.sections.forEach(function (s) {
        if (s.id !== 's-percussionist') return;
        var o = (s.tabOrder || []).filter(function (k) { return k !== 'consultant'; }), at = o.indexOf('instructor');
        if (at < 0) o.push('consultant'); else o.splice(at + 1, 0, 'consultant');
        s.tabOrder = o;
      });
      c.stageStep = 40;
      changed = true;
    }
    // Step 41: logos on the Links page: DCI (from dci.org) and Innovative Percussion, and the Steve Weiss Music logo in
    // place of the cymbal straps photo. Only rows still without a picture (or with the original straps photo) change.
    if ((c.stageStep || 0) < 41) {
      var LOGO41 = {
        'ln-dci': ['', 'assets/img/logo-dci.png', 'Drum Corps International (DCI)'],
        'ln-ip': ['', 'assets/img/logo-innovative-percussion.png', 'Innovative Percussion'],
        'ln-weiss': ['assets/img/gambal-cymbal-straps.png', 'assets/img/steve-weiss-music.png', 'Steve Weiss Music']
      };
      c.sections.forEach(function (s) {
        if (s.id !== 's-links') return;
        (s.tabs || []).forEach(function (t) {
          var l = LOGO41[t.id];
          if (!l || !(t.image === l[0] || !t.image)) return;
          t.image = l[1]; t.imageAlt = l[2];
        });
      });
      c.stageStep = 41;
      changed = true;
    }
    // Step 42: the Percussion 1217 logo on its Links row, in place of the drum photo (only if the row still has that photo).
    if ((c.stageStep || 0) < 42) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-links') return;
        (s.tabs || []).forEach(function (t) {
          if (t.id !== 'pr-1217' || !(!t.image || /percussion-1217-legacy-250\./.test(t.image))) return;
          t.image = 'assets/img/logo-percussion-1217.png'; t.imageAlt = 'Percussion 1217, Old Forge, PA';
        });
      });
      c.stageStep = 42;
      changed = true;
    }
    // Step 43: the Steve Weiss Music row uses the logo (dark on the light theme; a dark-theme version beside it) instead of
    // the yeti on a square tile.
    if ((c.stageStep || 0) < 43) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-links') return;
        (s.tabs || []).forEach(function (t) {
          if (t.id !== 'ln-weiss' || !(!t.image || /(steve-weiss-music|gambal-cymbal-straps)\.png$/.test(t.image))) return;
          t.image = 'assets/img/logo-steve-weiss-music.png'; t.imageAlt = 'Steve Weiss Music';
        });
      });
      c.stageStep = 43;
      changed = true;
    }
    // Step 44: a placeholder logo for Unpolished (the badge: a U in a circle) on its Links row, if the row has no picture yet.
    if ((c.stageStep || 0) < 44) {
      c.sections.forEach(function (s) {
        if (s.id !== 's-links') return;
        (s.tabs || []).forEach(function (t) {
          if (t.id !== 'ln-unpolished' || t.image) return;
          t.image = 'assets/img/logo-unpolished.png'; t.imageAlt = 'Unpolished';
        });
      });
      c.stageStep = 44;
      changed = true;
    }
    return changed;
  }
  function update(c) { var a = restructure(c), b = tweaks(c); return a || b; }

  /* Photos that ship with this design (assets/img/...) are used as-is; everything else goes through the engine. In page text
     they're written like Dave's own photos (data-img="assets/img/...", which becomes img:assets/img/...). */
  document.addEventListener('DOMContentLoaded', function () {
    var G = window.G, base = G.imageURL;
    G.imageURL = function (ref, size) { var m = /^(?:img:)?(assets\/img\/[\w.-]+)$/.exec(ref || ''); return m ? Promise.resolve(G.base + m[1]) : base(ref, size); };
  });

  /* Lists on a text page (Arranger: Groups; Instructor: Groups, Awards), each a plain table. One list shows under its
     heading; two or more show as tabs, one per list (a link like #/instructor/awards opens that tab). Empty rows are skipped. */
  /* A text page's highlight box: its own full-width box below the page text (Judge: the NJA Hall of Fame), styled like the
     Groups and Awards boxes. The first photo in it sits on the right. Empty text means no box. */
  /* Logos in page text (pictures from assets/img/logo-...) that follow one another show as a row of equal cells, each
     logo covering about the same area whatever its shape. The row breaks out of the narrow text column to full width. */
  function proseWithLogos(html) {
    var G = window.G, doc = new DOMParser().parseFromString('<div>' + G.renderRich(html) + '</div>', 'text/html');
    var isLogo = function (n) { return n.nodeType === 1 && n.tagName === 'FIGURE' && n.querySelector('img[data-ref^="img:assets/img/logo-"]'); };
    var out = '', text = '', kids = Array.prototype.slice.call(doc.body.firstChild.childNodes), i = 0, rows = 0, textOnly = '', logoOnly = '';
    var flush = function () { if (text.trim()) { out += '<div class="prose">' + text + '</div>'; textOnly += '<div class="prose">' + text + '</div>'; } text = ''; };
    while (i < kids.length) {
      if (isLogo(kids[i]) && kids[i + 1] && isLogo(kids[i + 1])) {
        flush(); var cells = '';
        while (i < kids.length && isLogo(kids[i])) {
          var im = kids[i].querySelector('img'), a = kids[i].querySelector('a[href]');
          var pic = '<img data-ref="' + esc(im.getAttribute('data-ref')) + '" alt="' + esc(im.getAttribute('alt') || '') + '">';
          // a logo with a link opens the circuit's site in a new tab; the whole cell is the link
          cells += '<li>' + (a ? '<a class="logo-cell" href="' + esc(a.getAttribute('href')) + '"' + (/^https?:/i.test(a.getAttribute('href')) ? ' target="_blank" rel="noopener"' : '') + '>' + pic +
            (/^https?:/i.test(a.getAttribute('href')) ? '<span class="sr-only"> (opens in a new tab)</span>' : '') + '</a>' : '<span class="logo-cell">' + pic + '</span>') + '</li>';
          i++;
        }
        var row = '<ul class="logo-row" style="--cols: ' + Math.min(5, (cells.match(/<li>/g) || []).length) + '">' + cells + '</ul>'; out += row; logoOnly += row; rows++;
      } else { text += kids[i].nodeType === 1 ? kids[i].outerHTML : esc(kids[i].textContent); i++; }
    }
    flush();
    return { html: rows ? out : '<div class="prose">' + G.renderRich(html) + '</div>', rows: rows, text: textOnly, logos: logoOnly };
  }
  // a page's text and highlight box; with logosLast (Judge), its rows of logos go below the box instead of in the text
  function hasRichContent(html) {
    var s = String(html || '');
    return !!(s.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;/gi, '').trim() || /<(img|figure|video|iframe|audio|svg)\b/i.test(s));
  }
  function textAndBox(sec) {
    var p = hasRichContent(sec.html) ? proseWithLogos(sec.html) : { html: '', text: '', logos: '', rows: 0 };
    var box = boxHtml(sec);
    return sec.logosLast && p.rows && box ? p.text + box + p.logos : p.html + box;
  }
  // each logo's shape (width ÷ height) sets its size, so they all cover about the same area
  function sizeLogos(root) {
    root.querySelectorAll('.logo-row img').forEach(function (im) {
      var set = function () { if (im.naturalWidth) im.style.setProperty('--ar', (im.naturalWidth / im.naturalHeight).toFixed(3)); };
      if (im.complete) set(); im.addEventListener('load', set);
    });
  }
  function boxHtml(sec) {
    var h = sec.boxHtml || '';
    if (!h.replace(/<[^>]*>/g, '').trim() && h.indexOf('data-img') < 0) return '';
    return '<section class="page-box"><div class="prose">' + window.G.renderRich(h) + '</div></section>';
  }
  // stacked: every list under its own heading in its own box (used on a page shown as a tab, so there are no tabs inside a tab)
  function listsHtml(sec, sub, stacked) {
    var G = window.G;
    var lists = (sec.lists || []).filter(function (l) { return (l.rows || []).some(function (r) { return r.join('').trim(); }); });
    if (!lists.length) return '';
    var table = function (l) {
      var cols = l.columns || [];
      // explicit table roles: on phones the rows are restyled as blocks, which some screen readers would otherwise stop reading as a table
      return '<table class="info-table" role="table"><thead role="rowgroup"><tr role="row">' + cols.map(function (cn) { return '<th scope="col" role="columnheader">' + esc(cn) + '</th>'; }).join('') + '</tr></thead><tbody role="rowgroup">' +
        l.rows.filter(function (r) { return r.join('').trim(); }).map(function (r) {
          return '<tr role="row">' + cols.map(function (cn, ci) { return '<td role="cell" data-label="' + esc(cn) + '">' + esc(r[ci] || '') + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table>';
    };
    if (lists.length === 1 || stacked) {
      return '<div class="page-lists">' + lists.map(function (l) {
        return '<section class="page-list">' + (l.title ? '<h2 class="sec-h">' + esc(l.title) + '</h2>' : '') + '<div class="list-panel">' + table(l) + '</div></section>';
      }).join('') + '</div>';
    }
    var on = 0;
    lists.forEach(function (l, i) { if (sub && G.slugify(l.title || '') === sub) on = i; });
    return '<div class="page-lists"><div class="ptabs"><div class="ptab-list" role="tablist" aria-label="' + esc(sec.title) + '">' + lists.map(function (l, i) {
      return '<button type="button" role="tab" id="ltab-' + i + '" aria-controls="lpanel-' + i + '" aria-selected="' + (i === on) + '" tabindex="' + (i === on ? 0 : -1) + '">' + esc(l.title || 'List ' + (i + 1)) + '</button>';
    }).join('') + '</div>' + lists.map(function (l, i) {
      return '<div class="ptab-panel list-panel" role="tabpanel" id="lpanel-' + i + '" aria-labelledby="ltab-' + i + '" tabindex="0"' + (i === on ? '' : ' hidden') + '>' + table(l) + '</div>';
    }).join('') + '</div></div>';
  }

  /* Podcasts and videos as an even grid of cards (sections with grid: true). Each card: the video, which plays right on
     the page once the visitor presses play; its upload date just under it; the title and a short description; and two
     choices, "Play here" and "Open on YouTube" (a new tab). Pinned items come first, then newest first. On a page marked mediaTabs (Stage's Media page) they're split into two
     tabs, Podcasts (kind Podcast) and Videos (every other kind); a tab with nothing in it isn't shown. A tab holding
     more than one kind gets filter buttons and a kind label on each card. Each card has a Copy link button; a link like
     #/media/pod-wwm-8 opens that card's tab and scrolls to it; #/media/videos opens the Videos tab. */
  function mediaGrid(ctx, sec, sub) {
    var G = window.G, S = window.SITE, all = G.sortMedia(sec.items);
    var groups = sec.mediaTabs ? [
      { key: 'podcasts', name: 'Podcasts', items: all.filter(function (i) { return i.type === 'podcast'; }) },
      { key: 'videos', name: 'Videos', items: all.filter(function (i) { return i.type !== 'podcast'; }) }
    ].concat(window.THEME.mediaGallery ? [{ key: 'gallery', name: sec.photosHeading || 'Gallery', items: [], gallery: true }] : [])
      .filter(function (g) { return g.gallery ? (sec.photos || []).some(function (p) { return p && p.src; }) : g.items.length; }) : [{ key: 'all', name: sec.title, items: all }];
    // the Gallery tab: the page's own pictures, which open large in the photo viewer
    var gal = S.sectionPhotos(sec);
    var watch = function (v) { return v.provider === 'youtube' ? 'https://www.youtube.com/watch?v=' + v.id : 'https://vimeo.com/' + v.id; };
    var LINK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"/></svg>';
    function card(i, mixed) {
      var v = G.parseVideo(i.url);
      var kind = mixed ? '<span class="pod-kind">' + esc(G.MEDIA_TYPES[i.type] || 'Video') + '</span>' : '';
      return '<article class="pod-card" id="item-' + esc(i.id) + '" data-type="' + esc(i.type) + '">' + G.player(i.url, i.title) +
        '<div class="pod-body"><div class="pod-top">' +
        '<p class="pod-date">' + kind + (kind && i.date ? ' · ' : '') + (i.date ? '<time datetime="' + esc(i.date) + '">' + esc(G.fmtDate(i.date)) + '</time>' : '') + '</p>' +
        '<button type="button" class="pod-copy" data-link="' + esc(ctx.href(sec, i.id)) + '" aria-label="Copy link: ' + esc(i.title) + '">' + LINK + '<span>Copy link</span></button></div>' +
        '<h2>' + esc(i.title) + '</h2>' + (i.description ? '<p class="pod-desc">' + esc(i.description) + '</p>' : '') +
        (v ? '<div class="pod-actions"><button type="button" class="btn btn-primary pod-play">' + G.playIcon + ' Play here</button>' +
          '<a class="btn btn-glass" href="' + esc(watch(v)) + '" target="_blank" rel="noopener">Open on ' + (v.provider === 'youtube' ? 'YouTube' : 'Vimeo') +
          ' <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a></div>' : '') +
        '</div></article>';
    }
    function group(g) {
      if (g.gallery) return gal.html;
      var types = [];
      g.items.forEach(function (i) { if (types.indexOf(i.type) < 0) types.push(i.type); });
      var mixed = types.length > 1;
      var filters = mixed ? '<div class="filters" role="group" aria-label="Show">' +
        '<button type="button" aria-pressed="true" data-type="">All <span>' + g.items.length + '</span></button>' + types.map(function (t) {
          return '<button type="button" aria-pressed="false" data-type="' + esc(t) + '">' + esc(G.MEDIA_PLURAL[t] || t) + ' <span>' + g.items.filter(function (i) { return i.type === t; }).length + '</span></button>';
        }).join('') + '</div>' : '';
      return filters + '<div class="pod-grid">' + g.items.map(function (i) { return card(i, mixed); }).join('') + '</div>';
    }
    // which tab opens first: the one named in the link, or the one holding the linked item
    var on = 0;
    groups.forEach(function (g, k) {
      if (sub && (g.key === sub || g.items.some(function (i) { return i.id === sub; }))) on = k;
    });
    var body;
    if (!groups.length || (!all.length && !sec.mediaTabs)) body = '<p class="empty">Nothing here yet.</p>';
    else if (groups.length > 1) {
      body = '<div class="ptabs media-tabs"><div class="ptab-list" role="tablist" aria-label="' + esc(sec.title) + '">' + groups.map(function (g, k) {
        return '<button type="button" role="tab" id="mtab-' + g.key + '" aria-controls="mpanel-' + g.key + '" aria-selected="' + (k === on) + '" tabindex="' + (k === on ? 0 : -1) + '">' + esc(g.name) + '</button>';
      }).join('') + '</div>' + groups.map(function (g, k) {
        return '<div class="ptab-panel media-panel" role="tabpanel" id="mpanel-' + g.key + '" aria-labelledby="mtab-' + g.key + '" tabindex="0"' + (k === on ? '' : ' hidden') + '>' + group(g) + '</div>';
      }).join('') + '</div>';
    } else body = group(groups[0]);
    return {
      html: S.pageHead(sec, null, G.renderRich(sec.html)) + '<div class="wrap page-body">' + body +
        '<p class="sr-only" role="status" aria-live="polite" id="copy-status"></p></div>',
      after: function (root) {
        wireTabs(root);
        gal.after(root);
        // filter buttons only show and hide the cards in their own tab
        root.querySelectorAll('.filters').forEach(function (bar) {
          var scope = bar.parentNode;
          bar.querySelectorAll('button').forEach(function (b) {
            b.addEventListener('click', function () {
              var t = b.getAttribute('data-type');
              bar.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
              scope.querySelectorAll('.pod-card').forEach(function (c) { c.hidden = !!t && c.getAttribute('data-type') !== t; });
            });
          });
        });
        // "Play here" presses the video's own play button. Whichever way a video starts, its card's button says
        // "Playing"; when another video starts (only one plays at a time), the first card's button is back to "Play here".
        function label(card, playing) {
          var b = card && card.querySelector('.pod-play');
          if (!b) return;
          b.disabled = playing;
          b.lastChild.textContent = playing ? ' Playing' : ' Play here';
        }
        root.addEventListener('player-started', function (e) { label(e.target.closest('.pod-card'), true); });
        root.addEventListener('player-stopped', function (e) { label(e.target.closest('.pod-card'), false); });
        // switching tabs stops a video that's playing in the tab being left
        root.querySelectorAll('.media-tabs [role="tab"]').forEach(function (t) {
          t.addEventListener('click', function () {
            root.querySelectorAll('.media-panel[hidden] .player.is-playing').forEach(function (p) { G.stopPlayer(p); });
          });
        });
        root.querySelectorAll('.pod-play').forEach(function (b) {
          b.addEventListener('click', function () {
            var card = b.closest('.pod-card'), play = card.querySelector('.player-play');
            if (play) play.click();
            var f = card.querySelector('.player iframe');
            if (f) f.focus();
          });
        });
        // Copy link: the full address of this card (e.g. https://.../#/media/pod-wwm-8), ready to paste in a text or email
        var status = root.querySelector('#copy-status');
        root.querySelectorAll('.pod-copy').forEach(function (b) {
          var text = b.querySelector('span'), timer = null;
          b.addEventListener('click', function () {
            var url = location.href.split('#')[0] + b.getAttribute('data-link');
            copyText(url).then(function (ok) {
              if (!ok) { window.prompt('Copy this link:', url); return; }
              text.textContent = 'Link copied';
              b.classList.add('is-done');
              status.textContent = 'Link copied.';
              clearTimeout(timer);
              timer = setTimeout(function () { text.textContent = 'Copy link'; b.classList.remove('is-done'); status.textContent = ''; }, 2200);
            });
          });
        });
        if (sub) {
          var el = root.querySelector('#item-' + (window.CSS && CSS.escape ? CSS.escape(sub) : sub));
          if (el) setTimeout(function () {
            el.scrollIntoView({ block: 'start' });
            el.classList.add('is-target'); // a brief outline shows which one the link pointed to
            setTimeout(function () { el.classList.remove('is-target'); }, 2600);
          }, 30);
        }
      }
    };
  }
  // Copies text; uses the older copy command where the newer clipboard isn't allowed (e.g. some browsers on file://).
  function copyText(s) {
    function old() {
      var t = document.createElement('textarea');
      t.value = s; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      t.remove();
      return ok;
    }
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(s).then(function () { return true; }, function () { return old(); });
    }
    return Promise.resolve(old());
  }

  /* Wires every tab row on the page: click, and Arrow keys, Home and End to move between tabs. */
  function wireTabs(root) {
    root.querySelectorAll('.ptab-list').forEach(function (bar) {
      var tabs = Array.prototype.slice.call(bar.querySelectorAll('[role="tab"]'));
      function pick(k, focus) {
        tabs.forEach(function (t, i) {
          var yes = i === k;
          t.setAttribute('aria-selected', yes ? 'true' : 'false');
          t.tabIndex = yes ? 0 : -1;
          root.querySelector('#' + t.getAttribute('aria-controls')).hidden = !yes;
        });
        if (focus) tabs[k].focus();
      }
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { pick(i); });
        t.addEventListener('keydown', function (e) {
          var n = tabs.length, k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
          if (k === undefined) return;
          e.preventDefault();
          pick((k + n) % n, true);
        });
      });
    });
  }

  /* Tabs: product pages show each product as a tab (Gambal Music: Cymbal straps, Cymbal pads, 1217 Percussion), and a
     text page can have tabs of its own (Percussionist: DCI, ACC, Judging, Performing). Each tab is a photo, a heading,
     text and an optional button. A link like #/gambal-music/cymbal-pads opens that tab.
     o.lead: the page's own text goes above the tabs (text pages); o.btn / o.slot: default wording. */
  function tabbed(ctx, sec, sub, list, o) {
    var G = window.G, S = window.SITE;
    var card = function (p) {
      var alt = p.imageAlt && (/^assets\/img\//.test(p.image) || /^https:/.test(p.image)) ? p.imageAlt : p.name;
      return '<article class="product">' +
        // the photo is a button that shows it larger (the photo viewer, on the same grey or white as here)
        '<div class="product-media">' + (p.image ? '<button type="button" class="product-zoom" data-src="' + esc(p.image) + '" data-name="' + esc(p.name) + '" aria-label="' + esc(alt) + ': view larger">' +
          '<img data-ref="' + esc(p.image) + '" alt="' + esc(alt) + '"></button>' : '<div class="ph-slot">' + o.slot + '</div>') + '</div>' +
        '<div class="product-body"><h2>' + esc(p.name) + '</h2><div class="prose">' + G.textToHtml(p.description) + '</div>' +
        (p.url ? '<a class="btn btn-primary" href="' + G.safeURL(p.url) + '" target="_blank" rel="noopener">' + esc(p.buttonLabel || o.btn) + G.NEWTAB + '</a>' : '') +
        '</div></article>';
    };
    // tabs: one per product (or text-page tab), then one per section shown as a tab of this page (tabOf: Gambal Mfg.),
    // which holds that section's own text and pictures
    var kids = ctx.sections.filter(function (k) { return k.tabOf === sec.id && k.visible !== false; }), kidPhotos = [];
    // a product tab's address is its name (#/gambal-music/cymbal-pads); a section tab's is that section's web address
    // (#/gambal-music/history), so renaming it doesn't break links to it
    var entries = list.map(function (p) { return { name: p.name, key: G.slugify(p.name), html: card(p) }; }).concat(kids.map(function (k) {
      var kp = S.sectionPhotos(k);
      kidPhotos.push(kp);
      var childContent;
      if (k.id === 's-judge') {
        var judgeText = hasRichContent(k.html) ? proseWithLogos(k.html) : { text: '', logos: '', rows: 0 };
        childContent = judgeText.text + boxHtml(k) + kp.html + judgeText.logos + listsHtml(k, null, true);
      } else childContent = textAndBox(k) + listsHtml(k, null, true) + kp.html;
      return { name: k.menuTitle || k.title, key: k.slug, html: '<div class="tab-page">' + childContent + '</div>' };
    }));
    // a page may put some tabs first (sec.tabOrder: tab addresses, e.g. Percussionist: performing, judge); the rest
    // keep their usual order after them
    var order = sec.tabOrder || [];
    if (order.length) entries = entries.map(function (p, i) { return { p: p, i: i, k: order.indexOf(p.key) }; }).sort(function (a, b) {
      return (a.k < 0 ? order.length : a.k) - (b.k < 0 ? order.length : b.k) || a.i - b.i;
    }).map(function (x) { return x.p; });
    var on = 0;
    entries.forEach(function (p, i) { if (sub && p.key === sub) on = i; });
    var body;
    if (entries.length > 1) {
      body = '<div class="ptabs"><div class="ptab-list" role="tablist" aria-label="' + esc(sec.title) + '">' + entries.map(function (p, i) {
        return '<button type="button" role="tab" id="ptab-' + i + '" aria-controls="ppanel-' + i + '" aria-selected="' + (i === on) + '" tabindex="' + (i === on ? 0 : -1) + '">' + esc(p.name) + '</button>';
      }).join('') + '</div>' + entries.map(function (p, i) {
        return '<div class="ptab-panel" role="tabpanel" id="ppanel-' + i + '" aria-labelledby="ptab-' + i + '" tabindex="0"' + (i === on ? '' : ' hidden') + '>' + p.html + '</div>';
      }).join('') + '</div>';
    } else body = '<div class="products">' + entries.map(function (p) { return p.html; }).join('') + '</div>';
    var ph = S.sectionPhotos(sec);
    var head = o.heading && list.length ? '<h2 class="sec-h">' + esc(o.heading) + '</h2>' : '';
    return {
      html: (o.lead ? S.pageHead(sec) : S.pageHead(sec, null, G.renderRich(sec.html))) + '<div class="wrap page-body">' +
        (o.lead ? '<div class="prose tabs-lead">' + G.renderRich(sec.html) + '</div>' : '') + head + body + (o.lead ? boxHtml(sec) : '') + listsHtml(sec, null) + ph.html + '</div>',
      after: function (root) {
        ph.after(root); kidPhotos.forEach(function (kp) { kp.after(root); }); wireTabs(root); sizeLogos(root);
        root.querySelectorAll('.product-zoom').forEach(function (b) {
          b.addEventListener('click', function () {
            var im = b.querySelector('img');
            S.lightbox({ title: b.getAttribute('data-name'), className: 'lb-product', photos: [{ src: b.getAttribute('data-src'), alt: im ? im.alt : '', caption: b.getAttribute('data-name') }] }, 0, b);
          });
        });
      }
    };
  }

  /* Links page (a text page marked linkCards): its tabs show as one list of links, each row a picture (a logo, a
     product photo or a photo; or the name's initials when there's none), the name, a short line, and where it goes.
     The whole row is the link and opens in a new tab. #/links/1217-percussion scrolls to that row. */
  /* Logos with their own dark-theme version (the rest are simply shown light-on-dark) */
  var DARK_LOGOS = { 'assets/img/logo-steve-weiss-music.png': 'assets/img/logo-steve-weiss-music-dark.png' };
  function linkList(ctx, sec, sub) {
    var G = window.G, S = window.SITE, ph = S.sectionPhotos(sec);
    var initials = function (n) {
      var m = /\(([^)]{2,6})\)/.exec(n || '');
      if (m) return m[1];
      return (n || '').split(/\s+/).filter(function (w) { return /^[A-Z0-9]/.test(w); }).map(function (w) { return w.charAt(0); }).join('').slice(0, 3) || '↗';
    };
    var rows = (sec.tabs || []).filter(function (p) { return (p.name || '').trim(); }).map(function (p) {
      var key = G.slugify(p.name), img = p.image || '';
      var kind = !img ? 'is-text' : /(^|\/)logo-/.test(img) ? 'is-logo' : /\.png$/i.test(img) ? 'is-cutout' : 'is-photo';
      var alt = p.imageAlt && /^(assets\/img\/|https:)/.test(img) ? p.imageAlt : p.name;
      var thumb = '<span class="link-thumb ' + kind + '" aria-hidden="true">' + (img ? '<img data-ref="' + esc(img) + '" alt=""' + (DARK_LOGOS[img] ? ' class="logo-light"><img data-ref="' + esc(DARK_LOGOS[img]) + '" alt="" class="logo-dark"' : '') + '>' : '<span>' + esc(initials(p.name)) + '</span>') + '</span>';
      var inner = thumb + '<span class="link-text"><span class="link-name">' + esc(p.name) + '</span>' +
        ((p.description || '').trim() ? '<span class="link-desc">' + esc(p.description.trim()).replace(/\n\s*\n/g, '<br><br>').replace(/\n/g, ' ') + '</span>' : '') + '</span>' +
        (p.url ? '<span class="link-go">' + esc(p.buttonLabel || 'Visit') + ' <span aria-hidden="true">↗</span></span>' : '');
      return '<li class="link-item' + (['ln-frank-nash', 'ln-nja-hall-of-fame', 'ln-unpolished'].indexOf(p.id) >= 0 ? ' is-detail' : '') + (p.id === 'ln-frank-nash' ? ' is-original-color' : '') + '" id="link-' + esc(key) + '">' + (p.url ? '<a class="link-row" href="' + G.safeURL(p.url) + '" target="_blank" rel="noopener">' + inner + '<span class="sr-only"> (opens in a new tab)</span></a>' : '<div class="link-row">' + inner + '</div>') + '</li>';
    });
    return {
      html: S.pageHead(sec) + '<div class="wrap page-body">' + proseWithLogos(sec.html).html + (rows.length ? '<ul class="link-list" role="list">' + rows.join('') + '</ul>' : '') + boxHtml(sec) + listsHtml(sec, null) + ph.html + '</div>',
      after: function (root) {
        ph.after(root); wireTabs(root); sizeLogos(root);
        var hit = sub && root.querySelector('#link-' + sub.replace(/[^a-z0-9-]/gi, ''));
        if (hit) { hit.classList.add('is-target'); setTimeout(function () { hit.scrollIntoView({ block: 'center' }); }, 60); }
      }
    };
  }

  window.THEME = {
    render: {
      media: function (ctx, sec, sub) { return sec.grid ? mediaGrid(ctx, sec, sub) : null; },
      products: function (ctx, sec, sub) { return tabbed(ctx, sec, sub, sec.products || [], { heading: sec.productsHeading, btn: 'Buy now', slot: 'Product photo' }); },
      // text pages with tabs; a page without any returns nothing, so the engine draws the standard page
      page: function (ctx, sec, sub) {
        if (sec.linkCards) return linkList(ctx, sec, sub);
        if ((sec.tabs || []).length || ctx.sections.some(function (k) { return k.tabOf === sec.id && k.visible !== false; })) return tabbed(ctx, sec, sub, sec.tabs || [], { lead: true, btn: 'More', slot: 'Photo' });
        var body = proseWithLogos(sec.html);
        if (!(sec.lists || []).length && !boxHtml(sec) && !body.rows) return null;
        var G = window.G, S = window.SITE, ph = S.sectionPhotos(sec);
        var content = textAndBox(sec) + listsHtml(sec, sub);
        var orderedContent = sec.id === 's-judge' ? ph.html + content : content + ph.html;
        return { html: S.pageHead(sec) + '<div class="wrap page-body">' + orderedContent + '</div>',
          after: function (root) { ph.after(root); wireTabs(root); sizeLogos(root); } };
      }
    },
    // Old addresses from before Podcasts and Videos became the Media page (and before Gambal Mallets became Gambal Mfg.)
    // go to the page that has them now, e.g. #/videos to the Media page's Videos tab.
    redirect: function (parts, ctx, sec) {
      // a section shown as a tab of another page (Gambal Mfg. on Gambal Music) opens that tab
      if (sec) {
        var host = sec.tabOf && ctx.sections.filter(function (s) { return s.id === sec.tabOf; })[0];
        if (host) return host.slug + '/' + encodeURIComponent(sec.slug);
        // a tab that has moved to another page (1217 Percussion: Gambal Music → Percussionist) is found there
        var sub = parts[1], keys = function (s) {
          return (s.products || []).concat(s.tabs || []).map(function (p) { return window.G.slugify(p.name); })
            .concat(ctx.sections.filter(function (k) { return k.tabOf === s.id; }).map(function (k) { return k.slug; }));
        };
        if (!sub || keys(sec).indexOf(sub) >= 0) return null;
        // Gambal Mfg. was a tab of Gambal Music (#/gambal-music/history) and is its own page again; Judging became Judge
        var mfgPage = ctx.sections.filter(function (s) { return s.id === 's-mallets' && !s.tabOf; })[0];
        if (sec.id === 's-music' && sub === 'history' && mfgPage) return mfgPage.slug;
        if (sub === 'judging' && keys(sec).indexOf('judge') >= 0) return sec.slug + '/judge';
        if (sub === 'performing' && keys(sec).indexOf('performer') >= 0) return sec.slug + '/performer';
        var now = ctx.sections.filter(function (s) { return s !== sec && keys(s).indexOf(sub) >= 0; })[0];
        return now ? now.slug + '/' + encodeURIComponent(sub) : null;
      }
      var media = ctx.sections.filter(function (s) { return s.id === 's-podcasts' && s.mediaTabs; })[0];
      if (media && (parts[0] === 'podcasts' || parts[0] === 'videos')) return media.slug + '/' + encodeURIComponent(parts[1] || parts[0]);
      if (media && parts[0] === 'gallery') return media.slug + '/gallery'; // the old Gallery page is now a tab of Media
      var mfg = ctx.sections.filter(function (s) { return s.id === 's-mallets'; })[0];
      if (mfg && (parts[0] === 'gambal-mallets' || parts[0] === 'gambal-mfg')) return mfg.slug; // and from there to its tab, if it's shown as one
      return null;
    },
    fitNav: fitNav,         // keeps the full menu on one line while it fits (called after each page is drawn)
    mediaTabs: true,        // the editor explains that a Podcast goes on the Podcasts tab, other kinds on Videos
    pageLists: true,        // the editor offers lists (tables) on text pages
    imageLinks: true,       // photos in page text can link somewhere (editor: Edit photo → Link)
    tabPageExtras: true,    // a page shown as a tab of another keeps its highlight box and lists (Judge, Arranger, Instructor)
    pageBox: true,
    logosLast: true,        // a page can show its row of logos below its highlight box (editor: Highlight box → tick box)          // ...and a highlight box (its own full-width box below the text)
    pageTabs: true,
    linkCards: true,        // a text page can show its tabs as a list of links instead (the Links page)         // the editor offers tabs on text pages
    id: 'stage',
    name: 'Stage (grey)',
    storageKey: 'gambal-stage',
    homeWelcome: false,     // no welcome sentence under the name on the homepage (and no box for it in the editor)
    homeShop: true,         // the welcome box has a shop link (Buy Gambal Music cymbal straps/pads)
    heroImage: false,
    homePortrait: true,     // a photo of David in the welcome box (editor: Home → Photo of David)       // no big photo behind the homepage boxes (removed at the user's request, December 2026)
    coinColor: '#FFFFFF',
    homeAbout: true,        // the homepage's right-hand box is "About", edited on the editor's Home page
    sectionPictures: ['page', 'media'], // text pages can hold a set of pictures (Gambal Music's product tabs don't); Media's are its Gallery tab
    mediaGallery: true,     // the Media page's pictures show as a Gallery tab after Podcasts and Videos
    sectionTypes: ['page', 'products', 'media', 'contact'], // no photo galleries in this design
    ph: ['#15161A', '#202226', '#2C2E33', '#3A3D43', '#4A4D53', '#1B1C1F', '#5A5D63'],
    patchDefaults: function (d) { update(d); },
    migrate: update,
    shell: function (ctx, o) {
      var G = window.G;
      return '<a class="skip" href="#main">Skip to content</a>' +
        '<header class="topbar"><div class="topbar-in">' +
        // The logo and the name both go home; the name is the one screen readers and the keyboard use.
        '<div class="brand"><a class="brand-coin" href="#/" tabindex="-1" aria-hidden="true">' + G.logo() + '</a>' +
        '<a class="brand-name" href="#/">' + esc(ctx.siteName) + '</a></div>' +
        '<button type="button" class="menu-toggle" aria-expanded="false" aria-controls="site-nav" aria-label="Menu"><span class="burger" aria-hidden="true"><span></span><span></span><span></span></span></button>' +
        '<nav id="site-nav" aria-label="Main"><span class="nav-pill" aria-hidden="true"></span>' + ctx.navLinks(o.current, true) + '</nav>' + modeButton() + '</div></header>' +
        '<main id="main" tabindex="-1">' + o.content + '</main>' + ctx.footer();
    },
    home: function (ctx) {
      var G = window.G, h = ctx.data.home, m = ctx.media, c = ctx.contact;
      var btns = (m ? '<a class="btn btn-glass" href="' + ctx.href(m) + '">' + esc(h.primaryLabel || 'Watch & listen') + '</a>' : '') +
        (c ? '<a class="btn btn-glass" href="' + ctx.href(c) + '">' + esc(h.secondaryLabel || 'Get in touch') + '</a>' : '');
      // "About" box beside the welcome (it replaced Recent media; there is no About page)
      var panel = (h.about || '').trim() ? '<aside class="recent about-box glass" aria-labelledby="about-h"><h2 class="panel-label" id="about-h">' + esc(h.aboutTitle || 'About David') + '</h2>' +
        '<div class="about-text" id="about-text">' + G.textToHtml(h.about) + '</div><button class="about-more" type="button" aria-expanded="false" aria-controls="about-text">Read More</button></aside>' : '';
      var reel = { html: '', after: null }; // no gallery on this design
      // a photo of David in the top-right corner of the welcome box; the name and the line above it shrink to stay on one line beside it
      var pic = window.THEME.homePortrait && h.portrait;
      var portraitAlt = h.portraitAlt && /^assets\/img\//.test(h.portrait || '') ? h.portraitAlt : 'David Gambal';
      var html = '<section class="hero"><div class="hero-bg"></div>' +
        '<div class="glow g1" aria-hidden="true"></div><div class="glow g2" aria-hidden="true"></div>' +
        '<div class="hero-in wrap"><div class="hero-card glass' + (pic ? ' has-portrait' : '') + '">' + (pic ? '<div class="hero-main">' : '') + '<div class="hero-logo">' + G.logo() + '</div>' + (pic ? '<figure class="hero-portrait"><img data-ref="' + esc(h.portrait) + '" alt="' + esc(portraitAlt) + '"></figure>' : '') +
        (h.eyebrow ? '<p class="eyebrow">' + esc(h.eyebrow) + '</p>' : '') +
        '<h1>' + esc(h.heading || ctx.siteName) + '</h1>' +
        (h.welcome && window.THEME.homeWelcome !== false ? '<p class="lead">' + esc(h.welcome) + '</p>' : '') +
        '<div class="btns">' + btns + '</div>' +
        (h.shopLink && h.shopLink.url ? '<a class="artist-link shop-link" href="' + G.safeURL(h.shopLink.url) + '" target="_blank" rel="noopener">' + esc(h.shopLink.label || h.shopLink.url) + G.NEWTAB + '</a>' : '') +
        ctx.artistLink('artist-link') + (pic ? '</div>' : '') + '</div>' + panel + '</div></section>' + reel.html;
      return { html: html, after: reel.after };
    }
  };

  /* Menu hover: a frosted "pill" glides to whichever link the pointer (or keyboard focus) is on.
     Listeners sit on the document, so they keep working when a page is redrawn. Wide screens only. */
  /* Menu fit: the full menu stays on one line whenever it fits beside the logo and name, keeping at least NAV_ROOM
     pixels between them. If it doesn't fit, the name beside the logo is hidden first (the logo still goes home); if it
     still doesn't fit, the menu folds into the Menu button. It's measured after every page is drawn, when the window is
     resized and once the font has loaded, so renamed or added menu items are allowed for automatically. */
  var NAV_ROOM = 24;
  function fitNav() {
    var root = document.documentElement, bar = document.querySelector('.topbar-in'), nav = document.getElementById('site-nav');
    if (!bar || !nav) return;
    var brand = bar.querySelector('.brand'), coin = bar.querySelector('.brand-coin'), name = bar.querySelector('.brand-name');
    var mode = bar.querySelector('.mode-toggle'), toggle = bar.querySelector('.menu-toggle');
    function fits() {
      var links = nav.querySelectorAll('a');
      if (!links.length) return true;
      var b = brand.getBoundingClientRect(), f = links[0].getBoundingClientRect(), l = links[links.length - 1].getBoundingClientRect();
      var m = mode ? mode.getBoundingClientRect() : b;
      return Math.abs(f.top - l.top) < 2 && f.top < b.bottom && m.top < b.bottom && f.left - b.right >= NAV_ROOM;
    }
    function noName(on) {
      root.classList.toggle('nav-noname', on);
      if (!coin) return;
      // with the name hidden, the logo is the link home for keyboards and screen readers
      if (on) { coin.removeAttribute('aria-hidden'); coin.removeAttribute('tabindex'); coin.setAttribute('aria-label', (name ? name.textContent : 'Home') + ', home page'); }
      else { coin.setAttribute('aria-hidden', 'true'); coin.setAttribute('tabindex', '-1'); coin.removeAttribute('aria-label'); }
    }
    root.classList.remove('nav-collapsed');
    noName(false);
    if (fits()) return opened();
    noName(true);
    if (fits()) return opened();
    noName(false);
    root.classList.add('nav-collapsed');
    // the full menu is showing again: a menu left open from the folded state is closed
    function opened() {
      document.body.classList.remove('nav-open');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    }
  }
  var fitFrame = 0;
  window.addEventListener('resize', function () { cancelAnimationFrame(fitFrame); fitFrame = requestAnimationFrame(fitNav); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNav);

  function pillTo(link) {
    var nav = link.parentNode, pill = nav.querySelector('.nav-pill');
    if (!pill || document.documentElement.classList.contains('nav-collapsed')) return;
    var first = !pill.classList.contains('is-on');
    if (first) pill.style.transition = 'none'; // appear in place; only slide between links
    pill.style.width = (link.offsetWidth + 28) + 'px';
    pill.style.height = (link.offsetHeight + 4) + 'px';
    pill.style.transform = 'translate(' + (link.offsetLeft - 14) + 'px, ' + (link.offsetTop - 2) + 'px)';
    if (first) { void pill.offsetWidth; pill.style.transition = ''; }
    pill.classList.add('is-on'); nav.classList.add('is-hovering');
    nav.querySelectorAll('a').forEach(function (a) { a.classList.toggle('is-hot', a === link); });
  }
  function pillOff(nav) {
    var pill = nav.querySelector('.nav-pill');
    if (pill) pill.classList.remove('is-on');
    nav.classList.remove('is-hovering');
    nav.querySelectorAll('a.is-hot').forEach(function (a) { a.classList.remove('is-hot'); });
  }
  document.addEventListener('mouseover', function (e) {
    var a = e.target.closest && e.target.closest('#site-nav a');
    if (a) pillTo(a);
  });
  document.addEventListener('mouseout', function (e) {
    var nav = e.target.closest && e.target.closest('#site-nav');
    if (nav && !nav.contains(e.relatedTarget) && !nav.contains(document.activeElement)) pillOff(nav);
  });
  document.addEventListener('focusin', function (e) {
    var a = e.target.closest && e.target.closest('#site-nav a');
    if (a && a.matches(':focus-visible')) pillTo(a);
  });
  document.addEventListener('focusout', function (e) {
    var nav = e.target.closest && e.target.closest('#site-nav');
    if (nav && !nav.contains(e.relatedTarget) && !nav.matches(':hover')) pillOff(nav);
  });
})();


