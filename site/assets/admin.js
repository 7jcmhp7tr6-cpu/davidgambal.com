/* Gambal site engine: the editor, at /admin/ (admin/index.html).
   - Sign in with GitHub, through the small Cloudflare sign-in helper (auth-worker/). The token is kept for this
     browser tab only (sessionStorage).
   - Work in progress is saved as a draft in this browser (IndexedDB), photos included.
   - Publish commits site/data/content.json and any new photos (site/media/) to the GitHub repository in one commit.
     GitHub Actions then puts the site online, usually within a minute or two.
   - On localhost there's also a practice mode that needs no sign-in and never publishes. */
(function () {
  'use strict';
  var esc = G.esc;
  var S = { draft: null, pubJSON: '', timer: null, saving: Promise.resolve(), route: [], loaded: false };
  var app;

  /* ---------- GitHub ---------- */
  var CFG = window.SITE_CONFIG || {};
  var TOKEN_KEY = 'gambal-gh-token', ERROR_KEY = 'gambal-gh-error', PRACTICE_KEY = 'gambal-practice';
  var DIR = (CFG.siteDir || 'site').replace(/^\/+|\/+$/g, '');
  var CONTENT_PATH = (DIR ? DIR + '/' : '') + 'data/content.json';
  var MEDIA_DIR = (DIR ? DIR + '/' : '') + 'media/';
  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  function sget(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  var GH = { token: sget(TOKEN_KEY), sha: null };
  var configured = !!(CFG.owner && CFG.repo && CFG.authUrl && !/REPLACE/i.test(CFG.owner + CFG.repo + CFG.authUrl));
  // 'github' (signed in), 'practice' (localhost, nothing is published) or 'signed-out'
  var MODE = GH.token && configured ? 'github' : (LOCAL && sget(PRACTICE_KEY) === '1') ? 'practice' : 'signed-out';

  function ghError(status, msg) { var e = new Error(msg || ('GitHub said ' + status)); e.status = status; return e; }
  function gh(path, opts) {
    opts = opts || {};
    return fetch('https://api.github.com/repos/' + encodeURIComponent(CFG.owner) + '/' + encodeURIComponent(CFG.repo) + path, {
      method: opts.method || 'GET',
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + GH.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      if (r.status === 401) { sset(TOKEN_KEY, null); throw ghError(401, 'Your sign-in has run out.'); }
      if (!r.ok) return r.text().then(function (t) { throw ghError(r.status, t); });
      return r.status === 204 ? null : r.json();
    });
  }
  function b64ToText(b64) {
    var bin = atob(b64.replace(/\s/g, '')), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function blobToB64(b) { return new Promise(function (res, rej) { var f = new FileReader(); f.onload = function () { res(String(f.result).split(',')[1]); }; f.onerror = rej; f.readAsDataURL(b); }); }
  var branchQ = function () { return '?ref=' + encodeURIComponent(CFG.branch || 'main'); };
  /* The published content, read straight from the repository (the live site can be a minute or two behind). */
  function readLive() {
    return gh('/contents/' + CONTENT_PATH + branchQ()).then(function (f) {
      GH.sha = f.sha;
      if (f.content) return JSON.parse(b64ToText(f.content));
      return gh('/git/blobs/' + f.sha).then(function (b) { return JSON.parse(b64ToText(b.content)); }); // files over 1 MB
    }, function (e) {
      if (e.status === 404) { GH.sha = null; return null; } // nothing published yet: the built-in content is live
      throw e;
    });
  }
  if (MODE === 'github') G.fetchLive = readLive;
  if (MODE === 'practice') G.fetchLive = function () { return G.store.get('kv', 'published'); };

  function signIn() {
    sset(ERROR_KEY, null);
    location.href = CFG.authUrl.replace(/\/+$/, '') + '/login?return_to=' + encodeURIComponent(location.origin + location.pathname);
  }
  function signOut() { sset(TOKEN_KEY, null); sset(PRACTICE_KEY, null); location.replace(location.pathname + '#/admin'); location.reload(); }

  /* Every photo the content uses that was added on this device gets uploaded; published photos no longer used are removed. */
  function publishToGitHub(pub, before) {
    var used = refsIn(pub), oldMedia = before.media || {}, media = {}, uploads = [];
    return Promise.all(Object.keys(used).map(function (id) {
      if (!/^[a-z0-9]+$/.test(id)) return null;
      return G.store.get('images', id).then(function (rec) {
        if (rec) {
          var ext = rec.full && rec.full.type === 'image/png' ? 'png' : 'jpg';
          media[id] = { ext: ext, w: rec.w, h: rec.h };
          if (!oldMedia[id] || oldMedia[id].ext !== ext) uploads.push({ id: id, ext: ext, rec: rec });
        } else if (oldMedia[id]) media[id] = oldMedia[id];
      });
    })).then(function () {
      var removed = Object.keys(oldMedia).filter(function (id) { return !media[id] || media[id].ext !== oldMedia[id].ext; });
      pub.media = media;
      pub.rev = G.uid('r');
      pub.publishedAt = new Date().toISOString();
      var head, contentSha;
      // Was the site published from somewhere else since this editor opened? Don't silently overwrite that.
      return gh('/contents/' + CONTENT_PATH + branchQ()).then(function (f) { return f.sha; }, function (e) { if (e.status === 404) return null; throw e; })
        .then(function (sha) {
          if (sha === GH.sha) return true;
          return UI.confirm('The site changed since you opened the editor', 'It was published from another browser or device. Publishing now replaces those changes with yours.', 'Publish anyway', true);
        }).then(function (go) {
          if (!go) throw ghError(0, 'cancelled');
          return gh('/git/ref/heads/' + encodeURIComponent(CFG.branch || 'main'));
        }).then(function (ref) {
          head = ref.object.sha;
          return gh('/git/commits/' + head);
        }).then(function (commit) {
          var tree = [];
          var files = [];
          uploads.forEach(function (u) {
            files.push({ path: MEDIA_DIR + u.id + '.' + u.ext, blob: u.rec.full });
            files.push({ path: MEDIA_DIR + u.id + '-thumb.' + u.ext, blob: u.rec.thumb || u.rec.full });
          });
          // one photo at a time keeps the upload gentle on slow connections
          var chain = Promise.resolve();
          files.forEach(function (f) {
            chain = chain.then(function () { return blobToB64(f.blob); })
              .then(function (b64) { return gh('/git/blobs', { method: 'POST', body: { content: b64, encoding: 'base64' } }); })
              .then(function (b) { tree.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha }); });
          });
          return chain.then(function () {
            return gh('/git/blobs', { method: 'POST', body: { content: JSON.stringify(pub, null, 1), encoding: 'utf-8' } });
          }).then(function (b) {
            contentSha = b.sha;
            tree.push({ path: CONTENT_PATH, mode: '100644', type: 'blob', sha: b.sha });
            removed.forEach(function (id) {
              var ext = oldMedia[id].ext;
              tree.push({ path: MEDIA_DIR + id + '.' + ext, mode: '100644', type: 'blob', sha: null });
              tree.push({ path: MEDIA_DIR + id + '-thumb.' + ext, mode: '100644', type: 'blob', sha: null });
            });
            return gh('/git/trees', { method: 'POST', body: { base_tree: commit.tree.sha, tree: tree } });
          });
        }).then(function (tree) {
          var n = uploads.length;
          return gh('/git/commits', { method: 'POST', body: { message: 'Publish from the site editor' + (n ? ' (' + G.plural(n, 'new photo') + ')' : ''), tree: tree.sha, parents: [head] } });
        }).then(function (c) {
          return gh('/git/refs/heads/' + encodeURIComponent(CFG.branch || 'main'), { method: 'PATCH', body: { sha: c.sha } });
        }).then(function () { GH.sha = contentSha; return pub; });
    });
  }

  var TYPE_NAMES = { page: 'Text & media page', products: 'Products', media: 'Podcasts & videos', gallery: 'Photo gallery', contact: 'Contact form' };

  /* ---------- saving & publishing ---------- */
  function isDirty() { return JSON.stringify(S.draft) !== S.pubJSON; }
  function saveNow() {
    clearTimeout(S.timer); S.timer = null;
    S.saving = S.saving.then(function () { return G.store.put('kv', 'draft', S.draft); }).then(status, function () {
      UI.toast('Couldn\'t save. The browser may be out of storage space.', true);
    });
    return S.saving;
  }
  function touch() {
    status('saving');
    clearTimeout(S.timer);
    S.timer = setTimeout(saveNow, 350);
  }
  function status(state) {
    var el = document.querySelector('.adm-status');
    if (!el) return;
    var dirty = isDirty();
    el.innerHTML = state === 'saving' ? '<span class="dot dot-busy"></span>Saving…'
      : dirty ? '<span class="dot dot-warn"></span>Saved as a draft · <strong>not published yet</strong>'
        : '<span class="dot dot-ok"></span>Everything is published';
    document.querySelectorAll('[data-act="publish"],[data-act="discard"]').forEach(function (b) { b.disabled = !dirty || publishing; });
  }
  function refsIn(obj) {
    var out = {};
    var json = JSON.stringify(obj);
    (json.match(/img:[a-z0-9]+/g) || []).forEach(function (r) { out[r.slice(4)] = 1; });
    // photos placed inside page text are stored as data-img="<id>" (no img: in front); keep those too
    (json.match(/data-img=\\"[a-z0-9]+/g) || []).forEach(function (r) { out[r.slice(r.lastIndexOf('"') + 1)] = 1; });
    return out;
  }
  function cleanupImages() {
    var keep = refsIn([S.draft, JSON.parse(S.pubJSON)]);
    return G.store.keys('images').then(function (keys) {
      return Promise.all((keys || []).filter(function (k) { return !keep[k]; }).map(function (k) { return G.store.del('images', k); }));
    });
  }
  var publishing = false;
  function publish() {
    if (publishing) return Promise.resolve();
    if (MODE !== 'github') {
      return saveNow().then(function () {
        var pub = G.clone(S.draft);
        return G.store.put('kv', 'published', pub).then(function () {
          S.pubJSON = JSON.stringify(pub);
          G.setPublished(pub);
          status();
          UI.toast('Saved as published in this browser only (practice mode).');
          return cleanupImages();
        });
      });
    }
    publishing = true;
    var btn = document.querySelector('[data-act="publish"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Publishing…'; }
    return saveNow().then(function () {
      return publishToGitHub(G.clone(S.draft), JSON.parse(S.pubJSON));
    }).then(function (pub) {
      // The draft now matches what was published (same order of fields, so "not published yet" goes away).
      S.draft.media = pub.media; S.draft.rev = pub.rev; S.draft.publishedAt = pub.publishedAt;
      S.pubJSON = JSON.stringify(pub);
      G.setPublished(pub);
      G.media = Object.assign({}, pub.media);
      return saveNow().then(function () {
        UI.toast('Published. The website updates in a minute or two.');
        return cleanupImages();
      });
    }).catch(function (e) {
      if (e && e.status === 0) return; // cancelled
      if (e && e.status === 401) { UI.toast('Your sign-in has run out. Your changes are saved here; sign in again to publish.', true); return showSignIn('Sign in again to publish. Your changes are saved on this device.'); }
      if (window.console) console.error(e);
      UI.toast('Couldn\'t publish' + (e && e.status === 403 ? ': this GitHub account can\'t change the site.' : '. Check the internet connection and try again.') + ' Your changes are saved here.', true);
    }).then(function () {
      publishing = false;
      if (btn) btn.textContent = 'Publish';
      status();
    });
  }
  function discard() {
    UI.confirm('Discard all unpublished changes?', 'The site will go back to what visitors see now. This can\'t be undone.', 'Discard changes', true).then(function (ok) {
      if (!ok) return;
      S.draft = JSON.parse(S.pubJSON);
      saveNow().then(function () { renderAll(); UI.toast('Changes discarded.'); cleanupImages(); });
    });
  }

  /* ---------- tiny UI kit ---------- */
  var UI = {};
  UI.dialog = function (title, bodyHtml, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var d = document.createElement('dialog');
      d.className = 'adm-dialog';
      d.innerHTML = '<form method="dialog" novalidate><h2>' + esc(title) + '</h2><div class="dlg-body">' + bodyHtml + '</div>' +
        '<p class="dlg-err" role="alert" hidden></p><div class="dlg-actions">' +
        '<button type="button" class="btn-ghost" value="cancel">Cancel</button>' +
        '<button type="submit" class="' + (opts.danger ? 'btn-danger' : 'btn-pri') + '" value="ok">' + esc(opts.ok || 'Save') + '</button></div></form>';
      document.body.appendChild(d);
      var form = d.querySelector('form');
      function values() {
        var v = {};
        form.querySelectorAll('[name]').forEach(function (el) { v[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
        return v;
      }
      function finish(result) { d.close(); d.remove(); resolve(result); }
      d.querySelector('[value="cancel"]').onclick = function () { finish(null); };
      d.addEventListener('cancel', function (e) { e.preventDefault(); finish(null); });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = values();
        var err = opts.validate ? opts.validate(v) : '';
        if (err) { var p = d.querySelector('.dlg-err'); p.textContent = err; p.hidden = false; return; }
        finish(v);
      });
      if (opts.onOpen) opts.onOpen(d);
      d.showModal();
      var first = d.querySelector('input,textarea,select');
      if (first) first.focus();
    });
  };
  UI.confirm = function (title, text, ok, danger) {
    return UI.dialog(title, '<p>' + esc(text) + '</p>', { ok: ok || 'OK', danger: danger }).then(function (v) { return !!v; });
  };
  UI.toast = function (msg, bad) {
    var t = document.createElement('div');
    t.className = 'adm-toast' + (bad ? ' is-bad' : '');
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 2600);
    setTimeout(function () { t.remove(); }, 3100);
  };
  var fid = 0;
  function nid() { return 'f' + (++fid); }
  function getP(o, p) { return p.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function setP(o, p, v) { var ks = p.split('.'), last = ks.pop(); var t = ks.reduce(function (a, k) { if (a[k] == null) a[k] = {}; return a[k]; }, o); t[last] = v; }
  /* Form fields bound to a data object with data-bind="path". */
  function F(kind, label, path, o) {
    o = o || {};
    var id = nid();
    var hint = o.hint ? '<p class="hint" id="' + id + '-h">' + o.hint + '</p>' : '';
    var desc = o.hint ? ' aria-describedby="' + id + '-h"' : '';
    var ctl;
    if (kind === 'textarea') ctl = '<textarea id="' + id + '" data-bind="' + path + '" rows="' + (o.rows || 3) + '"' + desc + (o.max ? ' data-max="' + o.max + '"' : '') + '></textarea>';
    else if (kind === 'select') ctl = '<select id="' + id + '" data-bind="' + path + '"' + desc + '>' + o.options.map(function (op) {
      return '<option value="' + esc(op[0]) + '">' + esc(op[1]) + '</option>';
    }).join('') + '</select>';
    else if (kind === 'check') return '<div class="f f-check"><input type="checkbox" id="' + id + '" data-bind="' + path + '"' + desc + '><label for="' + id + '">' + esc(label) + '</label>' + hint + '</div>';
    else ctl = '<input id="' + id + '" type="' + (kind === 'text' ? 'text' : kind) + '" data-bind="' + path + '"' + desc + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + (o.slug ? ' data-slug="1"' : '') + '>';
    return '<div class="f' + (o.wide ? ' f-wide' : '') + '"><label for="' + id + '">' + esc(label) + '</label>' + hint + ctl +
      (o.max ? '<p class="charcount" aria-live="polite"></p>' : '') + '</div>';
  }
  function bind(root, obj, onChange) {
    root.querySelectorAll('[data-bind]').forEach(function (el) {
      if (el.closest('[data-scope]') && el.closest('[data-scope]') !== root && root.contains(el.closest('[data-scope]'))) return;
      var p = el.getAttribute('data-bind');
      var v = getP(obj, p);
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v == null ? '' : v;
      function count() {
        var c = el.parentNode.querySelector('.charcount');
        if (c) { var n = el.value.length, m = +el.getAttribute('data-max'); c.textContent = n + ' / ' + m + ' characters' + (n > m ? ' (a bit long: search engines cut it off)' : ''); }
      }
      count();
      el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', function () {
        setP(obj, p, el.type === 'checkbox' ? el.checked : el.value);
        count();
        touch();
        if (onChange) onChange(p, el);
      });
    });
  }
  function panel(title, body, extra) {
    return '<section class="panel' + (extra ? ' ' + extra : '') + '">' + (title ? '<h2>' + title + '</h2>' : '') + body + '</section>';
  }
  function move(arr, i, d) {
    var j = i + d;
    if (j < 0 || j >= arr.length) return false;
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    return true;
  }
  function pickFiles(multiple) {
    return new Promise(function (resolve) {
      var inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = !!multiple;
      inp.onchange = function () { resolve(Array.prototype.slice.call(inp.files || [])); };
      inp.click();
    });
  }
  function keepScroll(fn) {
    var y = window.scrollY;
    fn();
    window.scrollTo(0, y);
  }

  /* ---------- image picker ---------- */
  function imagePicker(ref, label) {
    return '<div class="imgpick" data-ref-current="' + esc(ref || '') + '">' +
      '<div class="imgpick-preview">' + (ref ? '<img data-ref="' + esc(ref) + '" data-size="thumb" alt="">' : '<span>No photo yet</span>') + '</div>' +
      '<div class="imgpick-actions"><button type="button" class="btn-sec" data-pick>' + (ref ? 'Replace photo' : 'Upload a photo') + '</button>' +
      (ref ? '<button type="button" class="btn-ghost" data-clear>Remove</button>' : '') + '</div></div>';
  }
  function wirePicker(root, onSet) {
    var p = root.querySelector('[data-pick]');
    if (p) p.addEventListener('click', function () {
      pickFiles(false).then(function (files) {
        if (!files.length) return;
        UI.toast('Adding photo…');
        G.saveImage(files[0]).then(onSet, function () { UI.toast('That file isn\'t a photo we can use.', true); });
      });
    });
    var c = root.querySelector('[data-clear]');
    if (c) c.addEventListener('click', function () { onSet(''); });
  }

  /* ---------- rich text editor ---------- */
  function rte(label) {
    var id = nid();
    return '<div class="rte" data-rte="' + id + '"><p class="rte-label" id="' + id + '-l">' + esc(label) + '</p>' +
      '<div class="rte-bar" role="toolbar" aria-label="' + esc(label) + ' formatting" aria-controls="' + id + '">' +
      '<select data-cmd="block" aria-label="Text style"><option value="p">Paragraph</option><option value="h2">Heading</option><option value="h3">Subheading</option><option value="blockquote">Quote</option></select>' +
      '<span class="sep"></span>' +
      '<button type="button" data-cmd="bold" aria-label="Bold" title="Bold (Ctrl+B)"><b>B</b></button>' +
      '<button type="button" data-cmd="italic" aria-label="Italic" title="Italic (Ctrl+I)"><i>I</i></button>' +
      '<button type="button" data-cmd="underline" aria-label="Underline" title="Underline (Ctrl+U)"><u>U</u></button>' +
      '<span class="sep"></span>' +
      '<button type="button" data-cmd="insertUnorderedList" aria-label="Bulleted list" title="Bulleted list">• List</button>' +
      '<button type="button" data-cmd="insertOrderedList" aria-label="Numbered list" title="Numbered list">1. List</button>' +
      '<span class="sep"></span>' +
      '<button type="button" data-cmd="link" title="Add a link">Link</button>' +
      '<button type="button" data-cmd="image" title="Add a photo">Photo</button>' +
      '<button type="button" data-cmd="embed" title="Add a YouTube or Vimeo video">Video</button>' +
      '<span class="sep"></span>' +
      '<button type="button" data-cmd="removeFormat" aria-label="Clear formatting" title="Clear formatting">Clear</button>' +
      '<button type="button" data-cmd="undo" aria-label="Undo" title="Undo (Ctrl+Z)">↶</button>' +
      '<button type="button" data-cmd="redo" aria-label="Redo" title="Redo (Ctrl+Y)">↷</button>' +
      '</div><div class="rte-area" id="' + id + '" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="' + id + '-l"></div></div>';
  }
  function figTools() { return '<span class="fig-tools"><button type="button" class="fig-edit">Edit</button><button type="button" class="fig-remove">Remove</button></span>'; }
  function figImage(id, alt, cap, href) {
    return '<figure class="rte-fig" contenteditable="false" data-img="' + esc(id) + '" data-alt="' + esc(alt) + '" data-caption="' + esc(cap) + '"' + (href ? ' data-href="' + esc(href) + '"' : '') + '>' +
      '<img data-ref="img:' + esc(id) + '" alt=""><figcaption>' + esc(cap || alt) + '</figcaption>' + figTools() + '</figure>';
  }
  function figVideo(embed, cap) {
    var parts = embed.split(':'), thumb = parts[0] === 'youtube' ? 'https://i.ytimg.com/vi/' + parts[1] + '/hqdefault.jpg' : '';
    return '<figure class="rte-fig rte-video" contenteditable="false" data-embed="' + esc(embed) + '" data-caption="' + esc(cap) + '">' +
      '<span class="rte-thumb">' + (thumb ? '<img src="' + thumb + '" alt="">' : '') + '<span class="rte-badge">▶ ' + (parts[0] === 'vimeo' ? 'Vimeo' : 'YouTube') + ' video</span></span>' +
      '<figcaption>' + esc(cap) + '</figcaption>' + figTools() + '</figure>';
  }
  function toEditor(html) {
    var doc = new DOMParser().parseFromString('<div id="r">' + G.sanitize(html) + '</div>', 'text/html');
    var root = doc.getElementById('r');
    root.querySelectorAll('figure[data-img]').forEach(function (f) {
      var img = f.querySelector('img'), cap = f.querySelector('figcaption');
      f.outerHTML = figImage(f.getAttribute('data-img'), img ? img.getAttribute('alt') || '' : '', cap ? cap.textContent.trim() : '', f.getAttribute('data-href') || '');
    });
    root.querySelectorAll('figure[data-embed]').forEach(function (f) {
      var cap = f.querySelector('figcaption');
      f.outerHTML = figVideo(f.getAttribute('data-embed'), cap ? cap.textContent.trim() : '');
    });
    return root.innerHTML || '<p><br></p>';
  }
  function fromEditor(area) {
    var c = area.cloneNode(true);
    c.querySelectorAll('figure.rte-fig').forEach(function (f) {
      var cap = f.getAttribute('data-caption') || '';
      var out;
      if (f.hasAttribute('data-img')) {
        out = '<figure data-img="' + esc(f.getAttribute('data-img')) + '"' + (f.getAttribute('data-href') ? ' data-href="' + esc(f.getAttribute('data-href')) + '"' : '') + '><img data-img="' + esc(f.getAttribute('data-img')) + '" alt="' + esc(f.getAttribute('data-alt') || '') + '">' +
          (cap ? '<figcaption>' + esc(cap) + '</figcaption>' : '') + '</figure>';
      } else {
        out = '<figure data-embed="' + esc(f.getAttribute('data-embed')) + '">' + (cap ? '<figcaption>' + esc(cap) + '</figcaption>' : '') + '</figure>';
      }
      f.outerHTML = out;
    });
    return G.sanitize(c.innerHTML);
  }
  function mountRte(root, html, onChange) {
    var wrap = root;
    var area = wrap.querySelector('.rte-area');
    var bar = wrap.querySelector('.rte-bar');
    var saved = null, t = null;
    area.innerHTML = toEditor(html);
    G.hydrate(area);
    function changed() { clearTimeout(t); t = setTimeout(function () { t = null; onChange(fromEditor(area)); }, 250); }
    // Save at once when the cursor leaves the text (e.g. a click on Publish), so the last few keystrokes aren't left out.
    area.addEventListener('blur', function () { if (t) { clearTimeout(t); t = null; onChange(fromEditor(area)); } });
    function saveSel() {
      var s = window.getSelection();
      if (s.rangeCount && area.contains(s.getRangeAt(0).commonAncestorContainer)) saved = s.getRangeAt(0).cloneRange();
    }
    function restoreSel() {
      area.focus();
      var s = window.getSelection();
      s.removeAllRanges();
      if (saved) s.addRange(saved);
      else { var r = document.createRange(); r.selectNodeContents(area); r.collapse(false); s.addRange(r); }
    }
    function insert(html) { restoreSel(); document.execCommand('insertHTML', false, html); G.hydrate(area); changed(); }
    /* Photos and videos go in as their own block, after the paragraph the cursor is in. */
    function insertBlock(html) {
      restoreSel();
      var tmp = document.createElement('div');
      tmp.innerHTML = html;
      var node = tmp.firstElementChild;
      var s = window.getSelection();
      var block = s.rangeCount ? s.getRangeAt(0).startContainer : null;
      if (block === area) block = area.childNodes[s.getRangeAt(0).startOffset] || null;
      while (block && block.parentNode && block.parentNode !== area) block = block.parentNode;
      if (!block || block.parentNode !== area) area.appendChild(node);
      else if (block.nodeType === 1 && !block.textContent.trim() && !block.querySelector('img,figure') && block.tagName !== 'FIGURE') block.replaceWith(node);
      else block.after(node);
      var p = node.nextElementSibling;
      if (!p || p.tagName !== 'P') { p = document.createElement('p'); p.innerHTML = '<br>'; node.after(p); }
      var r = document.createRange();
      r.setStart(p, 0); r.collapse(true);
      s.removeAllRanges(); s.addRange(r);
      saved = r.cloneRange();
      G.hydrate(node);
      changed();
    }
    function refresh() {
      ['bold', 'italic', 'underline', 'insertUnorderedList', 'insertOrderedList'].forEach(function (c) {
        var b = bar.querySelector('[data-cmd="' + c + '"]');
        var on = false; try { on = document.queryCommandState(c); } catch (e) { /* ignore */ }
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      var v = ''; try { v = String(document.queryCommandValue('formatBlock') || '').toLowerCase(); } catch (e) { /* ignore */ }
      var sel = bar.querySelector('[data-cmd="block"]');
      sel.value = ['h2', 'h3', 'blockquote'].indexOf(v) >= 0 ? v : 'p';
    }
    area.addEventListener('focus', function () { try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* ignore */ } });
    area.addEventListener('input', changed);
    area.addEventListener('keyup', function () { saveSel(); refresh(); });
    area.addEventListener('mouseup', function () { saveSel(); refresh(); });
    area.addEventListener('blur', saveSel);
    area.addEventListener('paste', function (e) {
      e.preventDefault();
      var h = e.clipboardData.getData('text/html'), txt = e.clipboardData.getData('text/plain');
      if (h) document.execCommand('insertHTML', false, G.sanitize(h));
      else document.execCommand('insertText', false, txt);
      changed();
    });
    area.addEventListener('click', function (e) {
      var f = e.target.closest('figure.rte-fig');
      if (!f) return;
      if (e.target.closest('.fig-remove')) { f.remove(); changed(); }
      else if (e.target.closest('.fig-edit')) {
        var isImg = f.hasAttribute('data-img');
        UI.dialog(isImg ? 'Edit photo' : 'Edit video',
          (isImg ? dlgField('alt', 'Describe the photo', f.getAttribute('data-alt'), 'Required. A short description for people using screen readers, and for search engines.') : '') +
          dlgField('caption', 'Caption (optional)', f.getAttribute('data-caption')) +
          (isImg && window.THEME && window.THEME.imageLinks ? dlgField('href', 'Link (optional)', f.getAttribute('data-href') || '', 'A web address the photo opens when clicked, for example https://www.wgi.org/') : ''),
          { validate: function (v) { return isImg && !v.alt.trim() ? 'Please describe the photo.' : ''; } }).then(function (v) {
          if (!v) return;
          if (isImg) f.setAttribute('data-alt', v.alt.trim());
          f.setAttribute('data-caption', v.caption.trim());
          if (isImg && 'href' in v) { var h = v.href.trim(); if (h && !/^(https?:|mailto:|#)/i.test(h)) h = 'https://' + h; if (h) f.setAttribute('data-href', h); else f.removeAttribute('data-href'); }
          f.querySelector('figcaption').textContent = v.caption.trim() || (isImg ? v.alt.trim() : '');
          changed();
        });
      }
    });
    bar.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
    bar.querySelector('[data-cmd="block"]').addEventListener('change', function (e) {
      restoreSel();
      document.execCommand('formatBlock', false, '<' + e.target.value + '>');
      changed(); refresh();
    });
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-cmd]');
      if (!b) return;
      var cmd = b.getAttribute('data-cmd');
      if (cmd === 'link') {
        saveSel();
        var hasText = saved && !saved.collapsed;
        UI.dialog('Add a link', dlgField('url', 'Web address', '', 'For example https://www.example.com, or an email address') +
          (hasText ? '' : dlgField('text', 'Link text', '', 'The words people click')), {
          ok: 'Add link',
          validate: function (v) { return v.url.trim() ? '' : 'Please enter a web address.'; }
        }).then(function (v) {
          if (!v) return;
          var url = v.url.trim();
          if (G.validEmail(url)) url = 'mailto:' + url;
          else if (!/^(https?:|mailto:|#)/i.test(url)) url = 'https://' + url;
          if (hasText) { restoreSel(); document.execCommand('createLink', false, url); changed(); }
          else insert('<a href="' + esc(url) + '">' + esc(v.text.trim() || v.url.trim()) + '</a>&nbsp;');
        });
      } else if (cmd === 'image') {
        saveSel();
        pickFiles(false).then(function (files) {
          if (!files.length) return;
          G.saveImage(files[0]).then(function (ref) {
            return UI.dialog('Describe this photo', '<div class="dlg-preview"><img data-ref="' + ref + '" data-size="thumb" alt=""></div>' +
              dlgField('alt', 'Describe the photo', '', 'Required. For example “David teaching a snare clinic”. Screen readers and search engines use this.') +
              dlgField('caption', 'Caption (optional)', '', 'Shown under the photo'), {
              ok: 'Add photo',
              onOpen: function (d) { G.hydrate(d); },
              validate: function (v) { return v.alt.trim() ? '' : 'Please describe the photo. It helps visitors who can\'t see it.'; }
            }).then(function (v) {
              if (!v) return;
              insertBlock(figImage(ref.slice(4), v.alt.trim(), v.caption.trim()));
            });
          }, function () { UI.toast('That file isn\'t a photo we can use.', true); });
        });
      } else if (cmd === 'embed') {
        saveSel();
        UI.dialog('Add a video', dlgField('url', 'YouTube or Vimeo link', '', 'Copy the address from the video\'s page, or its Share button') +
          dlgField('caption', 'Caption (optional)', ''), {
          ok: 'Add video',
          validate: function (v) { return G.parseVideo(v.url) ? '' : 'That doesn\'t look like a YouTube or Vimeo link.'; }
        }).then(function (v) {
          if (!v) return;
          var p = G.parseVideo(v.url);
          insertBlock(figVideo(p.provider + ':' + p.id, v.caption.trim()));
        });
      } else {
        area.focus();
        if (!saved) restoreSel();
        document.execCommand(cmd, false, null);
        changed(); refresh();
      }
    });
  }
  function dlgField(name, label, val, hint) {
    var id = nid();
    return '<div class="f"><label for="' + id + '">' + esc(label) + '</label>' + (hint ? '<p class="hint">' + esc(hint) + '</p>' : '') +
      '<input id="' + id + '" name="' + name + '" value="' + esc(val || '') + '"></div>';
  }

  /* ---------- layout ---------- */
  function shell() {
    return '<div class="adm">' +
      '<aside class="adm-side"><a class="adm-brand" href="#/admin">' + G.logo({ height: 30 }) +
      '<span><strong>Site editor</strong><small></small></span></a>' +
      '<nav class="adm-nav" aria-label="Editor"></nav>' +
      '<a class="adm-exit" href="' + esc(G.base || '#/') + '">← Back to the website</a>' + (MODE === 'signed-out' ? '' : '<button type="button" class="adm-exit adm-signout" data-act="signout">' + (MODE === 'practice' ? 'Leave practice mode' : 'Sign out') + '</button>') + '</aside>' +
      '<div class="adm-main"><header class="adm-top"><div class="adm-status" role="status" aria-live="polite"></div>' +
      '<div class="adm-actions"><button type="button" class="btn-ghost" data-act="discard">Discard changes</button>' +
      '<button type="button" class="btn-sec" data-act="preview">Preview</button>' +
      '<button type="button" class="btn-pri" data-act="publish">Publish</button></div></header>' +
      (MODE === 'practice' ? '<p class="adm-demo"><strong>Practice mode.</strong> Changes stay in this browser. Nothing is published to the website.</p>' : '') +
      '<main class="adm-content" id="adm-content" tabindex="-1"></main></div></div>';
  }
  function sideNav() {
    var cur = S.route.join('/');
    function link(href, label, extra) {
      var on = '#/admin/' + cur === href || (href === '#/admin/home' && !cur);
      return '<a href="' + href + '"' + (on ? ' aria-current="page"' : '') + '>' + label + (extra || '') + '</a>';
    }
    var secs = S.draft.sections.map(function (s) {
      var active = S.route[0] === 'section' && S.route[1] === s.id;
      return '<a href="#/admin/section/' + s.id + '"' + (active ? ' aria-current="page"' : '') + '>' + esc(s.menuTitle || s.title) +
        (s.visible ? '' : ' <span class="badge">Hidden</span>') + '</a>';
    }).join('');
    return link('#/admin/home', 'Home page') + link('#/admin/sections', 'Sections & menu') +
      '<p class="adm-nav-label">Edit a section</p>' + secs +
      '<p class="adm-nav-label">More</p>' + link('#/admin/settings', 'Site settings');
  }
  function renderSide() {
    var n = app.querySelector('.adm-nav');
    if (n) n.innerHTML = sideNav();
    var s = app.querySelector('.adm-brand small');
    if (s) s.textContent = S.draft.settings.siteTitle || 'David Gambal';
  }
  function renderAll() {
    renderSide();
    var c = app.querySelector('#adm-content');
    var r = S.route, view;
    if (!r.length || r[0] === 'home') view = viewHome;
    else if (r[0] === 'sections') view = viewSections;
    else if (r[0] === 'section' && r[2] === 'album') view = viewAlbum;
    else if (r[0] === 'section') view = viewSection;
    else if (r[0] === 'settings') view = viewSettings;
    else view = viewHome;
    view(c);
    G.hydrate(c);
    status();
  }

  /* ---------- views ---------- */
  function viewHome(c) {
    var h = S.draft.home;
    var media = S.draft.sections.filter(function (s) { return s.type === 'media'; })[0];
    var items = media ? G.sortMedia(media.items) : [];
    c.innerHTML = '<h1>Home page</h1><p class="lead">The first thing visitors see.</p>' +
      panel('Welcome', '<div class="grid2">' + F('text', 'Small heading above the name', 'eyebrow') + F('text', 'Name / big heading', 'heading') + '</div>' +
        (window.THEME.homeWelcome === false ? '' : F('textarea', 'Welcome text', 'welcome', { rows: 4, hint: 'Two or three sentences.' })) +
        '<div class="grid2">' + F('text', 'First button', 'primaryLabel', { hint: 'Goes to ' + esc(media ? media.title : 'Podcasts & Videos') }) + F('text', 'Second button', 'secondaryLabel', { hint: 'Goes to Contact' }) + '</div>') +
      (window.THEME.homeShop ? panel('Shop link', '<p class="hint">Shown in the welcome box, above the artist profile link. Clear the address to hide it.</p><div class="grid2">' +
        F('text', 'Link text', 'shopLink.label') + F('url', 'Link address', 'shopLink.url', { placeholder: 'https://' }) + '</div>') : '') +
      (window.THEME.homePortrait ? panel('Photo of David', '<p class="hint">Shown in the welcome box, to the right of the name (above it on phones). A portrait (taller than wide) works best; the box shows the middle of it, so keep the face near the centre. Remove it to hide the photo.</p><div id="portrait-pick">' + imagePicker(h.portrait) + '</div>') : '') +
      (window.THEME.heroImage ? panel('Big photo behind the welcome', '<p class="hint">A wide, landscape photo works best. It sits behind the welcome box, so a darker photo keeps the text easy to read.</p><div id="hero-pick">' + imagePicker(h.heroImage) + '</div>') : '') +
      (window.THEME.homeAbout ? panel('About box', '<p class="hint">The box beside the welcome on the home page.</p>' + F('text', 'Heading', 'aboutTitle') +
        F('textarea', 'Text', 'about', { rows: 7, hint: 'Leave a blank line between paragraphs. Leave empty to hide the box.' })) :
      media ? panel('Recent media', '<fieldset class="radios"><legend>Which podcasts and videos appear on the home page?</legend>' +
        '<label><input type="radio" name="rm" value="auto"> The newest three, automatically</label>' +
        '<label><input type="radio" name="rm" value="choose"> Let me choose (up to three)</label></fieldset>' +
        '<div id="rm-pick"' + (h.recentMode === 'choose' ? '' : ' hidden') + '>' + (items.length ? '<ul class="checklist">' + items.map(function (i) {
          return '<li><label><input type="checkbox" value="' + esc(i.id) + '"' + ((h.recentIds || []).indexOf(i.id) >= 0 ? ' checked' : '') + '> ' +
            esc(i.title) + ' <span class="muted">' + esc(G.MEDIA_TYPES[i.type] || '') + ' · ' + esc(G.fmtDate(i.date)) + '</span></label></li>';
        }).join('') + '</ul>' : '<p class="muted">No podcasts or videos yet.</p>') + '</div>') : '');
    bind(c, h);
    var hp = c.querySelector('#hero-pick');
    if (hp) wirePicker(hp, function (ref) { h.heroImage = ref; touch(); keepScroll(renderAll); });
    var pp = c.querySelector('#portrait-pick');
    if (pp) wirePicker(pp, function (ref) { h.portrait = ref; delete h.portraitAlt; touch(); keepScroll(renderAll); });
    c.querySelectorAll('input[name="rm"]').forEach(function (r) {
      r.checked = r.value === (h.recentMode || 'auto');
      r.addEventListener('change', function () { h.recentMode = r.value; c.querySelector('#rm-pick').hidden = r.value !== 'choose'; touch(); });
    });
    c.querySelectorAll('#rm-pick input[type="checkbox"]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var ids = Array.prototype.slice.call(c.querySelectorAll('#rm-pick input:checked')).map(function (x) { return x.value; });
        if (ids.length > 3) { cb.checked = false; UI.toast('You can choose up to three.'); return; }
        h.recentIds = ids; touch();
      });
    });
  }

  function uniqueSlug(base, ignoreId) {
    var s = G.slugify(base), n = 2, out = s;
    function taken(x) { return x === 'admin' || S.draft.sections.some(function (q) { return q.slug === x && q.id !== ignoreId; }); }
    while (taken(out)) out = s + '-' + (n++);
    return out;
  }
  /* Which kinds of section can hold their own pictures: THEME.sectionPictures is true (pages and product pages) or a list of kinds. */
  function picturesOn(type) {
    var t = window.THEME.sectionPictures;
    return t === true ? (type === 'page' || type === 'products') : !!(t && t.indexOf && t.indexOf(type) >= 0);
  }
  function newSection(type, title) {
    var s = { id: G.uid('s-'), type: type, title: title, menuTitle: title, slug: uniqueSlug(title), visible: true, html: '' };
    if (type === 'products') s.products = [];
    if (type === 'media') s.items = [];
    if (type === 'gallery') { s.categories = []; s.albums = []; }
    if (type === 'contact') s.reasons = ['Lessons', 'Something else'];
    if (picturesOn(type)) { s.photos = []; s.photosHeading = 'Pictures'; }
    return s;
  }

  // the page a section is shown on as a tab (tabOf), e.g. Gambal Mfg. on Gambal Music
  function hostSlug(s) {
    var h = S.draft.sections.filter(function (x) { return x.id === s.tabOf; })[0];
    return h ? h.slug : '';
  }
  function hostTitle(s) {
    var h = S.draft.sections.filter(function (x) { return x.id === s.tabOf; })[0];
    return h ? h.title : 'another page';
  }
  function viewSections(c) {
    var secs = S.draft.sections;
    c.innerHTML = '<h1>Sections & menu</h1><p class="lead">The order here is the order of the menu. Drag a section by its handle, or use the arrows. Home always comes first.</p>' +
      '<ol class="sec-list">' + secs.map(function (s, i) {
        var mid = nid();
        return '<li class="sec-row' + (s.visible ? '' : ' is-hidden') + '" draggable="true" data-i="' + i + '">' +
          '<span class="drag" title="Drag to reorder" aria-hidden="true">⋮⋮</span>' +
          '<div class="sec-main"><label class="sr-only" for="' + mid + '">' + (s.tabOf ? 'Tab label' : 'Menu label') + ' for ' + esc(s.title) + '</label>' +
          '<input id="' + mid + '" class="sec-menu" data-i="' + i + '" value="' + esc(s.menuTitle || s.title) + '">' +
          '<span class="muted">' + esc(TYPE_NAMES[s.type]) + (s.tabOf ? ' · shown as a tab on ' + esc(hostTitle(s)) : ' · /' + esc(s.slug)) + '</span></div>' +
          '<label class="switch"><input type="checkbox" data-vis="' + i + '"' + (s.visible ? ' checked' : '') + '> ' + (s.tabOf ? 'Show the tab' : 'Show in menu') + '</label>' +
          '<span class="row-btns"><button type="button" class="btn-icon" data-up="' + i + '" aria-label="Move ' + esc(s.title) + ' up"' + (i ? '' : ' disabled') + '>↑</button>' +
          '<button type="button" class="btn-icon" data-down="' + i + '" aria-label="Move ' + esc(s.title) + ' down"' + (i < secs.length - 1 ? '' : ' disabled') + '>↓</button>' +
          '<a class="btn-sec btn-sm" href="#/admin/section/' + s.id + '">Edit</a>' +
          '<button type="button" class="btn-ghost btn-sm" data-del="' + i + '">Delete</button></span></li>';
      }).join('') + '</ol>' +
      panel('Add a section', '<div class="grid2">' +
        '<div class="f"><label for="ns-title">Name</label><input id="ns-title" placeholder="For example: Lessons & Clinics"></div>' +
        '<div class="f"><label for="ns-type">Kind of section</label><select id="ns-type">' + Object.keys(TYPE_NAMES).map(function (k) {
          return '<option value="' + k + '">' + TYPE_NAMES[k] + '</option>';
        }).filter(function (o, i) { return !window.THEME.sectionTypes || window.THEME.sectionTypes.indexOf(Object.keys(TYPE_NAMES)[i]) >= 0; }).join('') + '</select></div></div><button type="button" class="btn-pri" id="ns-add">Add section</button>');
    c.querySelectorAll('.sec-menu').forEach(function (inp) {
      inp.addEventListener('input', function () { secs[+inp.getAttribute('data-i')].menuTitle = inp.value; touch(); renderSide(); });
    });
    c.querySelectorAll('[data-vis]').forEach(function (cb) {
      cb.addEventListener('change', function () { var s = secs[+cb.getAttribute('data-vis')]; s.visible = cb.checked; cb.closest('.sec-row').classList.toggle('is-hidden', !cb.checked); touch(); renderSide(); });
    });
    function reorder(i, d, focusSel) {
      if (move(secs, i, d)) { touch(); keepScroll(renderAll); var b = c.querySelector(focusSel.replace('{i}', i + d)); if (b && !b.disabled) b.focus(); }
    }
    c.querySelectorAll('[data-up]').forEach(function (b) { b.onclick = function () { reorder(+b.getAttribute('data-up'), -1, '[data-up="{i}"]'); }; });
    c.querySelectorAll('[data-down]').forEach(function (b) { b.onclick = function () { reorder(+b.getAttribute('data-down'), 1, '[data-down="{i}"]'); }; });
    c.querySelectorAll('[data-del]').forEach(function (b) {
      b.onclick = function () {
        var i = +b.getAttribute('data-del'), s = secs[i];
        UI.confirm('Delete “' + (s.menuTitle || s.title) + '”?', 'Its content will be removed. Until you publish, you can still get it back with “Discard changes”. If you only want to hide it, turn off “Show in menu” instead.', 'Delete section', true).then(function (ok) {
          if (!ok) return;
          secs.splice(i, 1); touch(); keepScroll(renderAll);
        });
      };
    });
    var dragFrom = null;
    c.querySelectorAll('.sec-row').forEach(function (row) {
      row.addEventListener('dragstart', function (e) { dragFrom = +row.getAttribute('data-i'); row.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dragFrom)); });
      row.addEventListener('dragend', function () { row.classList.remove('dragging'); });
      row.addEventListener('dragover', function (e) { e.preventDefault(); row.classList.add('drop'); });
      row.addEventListener('dragleave', function () { row.classList.remove('drop'); });
      row.addEventListener('drop', function (e) {
        e.preventDefault();
        var to = +row.getAttribute('data-i');
        if (dragFrom === null || dragFrom === to) return;
        var item = secs.splice(dragFrom, 1)[0];
        secs.splice(to, 0, item);
        dragFrom = null; touch(); keepScroll(renderAll);
      });
    });
    c.querySelector('#ns-add').onclick = function () {
      var t = c.querySelector('#ns-title').value.trim();
      if (!t) { UI.toast('Give the new section a name first.', true); c.querySelector('#ns-title').focus(); return; }
      var s = newSection(c.querySelector('#ns-type').value, t);
      secs.push(s); touch();
      location.hash = '#/admin/section/' + s.id;
    };
  }

  function findSection(id) { return S.draft.sections.filter(function (s) { return s.id === id; })[0]; }

  /* For designs whose menu shows icons only: pick the section's icon. */
  function iconPicker(s) {
    var cur = G.sectionIcon(s);
    return '<fieldset class="icon-pick"><legend>Menu icon</legend><p class="hint">This design shows icons in the menu; the name appears when visitors point at one.</p><div class="icon-grid">' +
      G.ICON_CHOICES.map(function (c) {
        return '<label><input type="radio" name="sec-icon" value="' + c[0] + '"' + (c[0] === cur ? ' checked' : '') + '>' +
          '<span class="ic">' + G.icon(c[0]) + '</span><span class="ic-name">' + esc(c[1]) + '</span></label>';
      }).join('') + '</div></fieldset>';
  }
  function viewSection(c) {
    var s = findSection(S.route[1]);
    if (!s) { c.innerHTML = '<h1>Section not found</h1><p><a href="#/admin/sections">Back to sections</a></p>'; return; }
    var basics = panel('Basics', '<div class="grid2">' + F('text', 'Page title', 'title') + (s.tabOf ? F('text', 'Tab label', 'menuTitle', { hint: 'The name on the tab. Shorter is better.' }) : F('text', 'Menu label', 'menuTitle', { hint: 'Shorter is better for the menu.' })) + '</div>' +
      '<div class="grid2">' + F('text', 'Web address', 'slug', { hint: s.tabOf ? 'The end of the tab\'s address: /' + esc(hostSlug(s)) + '/' + esc(s.slug) + '. Links to the tab keep working if you rename it.' : 'The end of the page\'s address: /' + esc(s.slug), slug: true }) +
      F('check', s.tabOf ? 'Show this tab' : 'Show this section in the menu', 'visible') + '</div>' + (window.THEME.sectionIcons ? iconPicker(s) : ''));
    // shown as a tab of another page: say so; it doesn't get tabs or lists of its own
    if (s.tabOf) basics = '<div class="notice"><p>This section isn\'t in the menu: it\'s shown as a tab on the <a href="#/admin/section/' + esc(s.tabOf) + '">' + esc(hostTitle(s)) + '</a> page, with its text and pictures' + (window.THEME.tabPageExtras ? ', highlight box and lists' : '') + '.</p></div>' + basics;
    var guests = S.draft.sections.filter(function (x) { return x.tabOf === s.id; });
    if (guests.length) basics = '<div class="notice"><p>' + guests.map(function (g) { return '<a href="#/admin/section/' + esc(g.id) + '">' + esc(g.title) + '</a>'; }).join(' and ') + (guests.length > 1 ? ' are also shown on this page, as its last tabs. Each has' : ' is also shown on this page, as its last tab. It has') + ' its own page in the editor.</p></div>' + basics;
    var intro = { page: 'Page content', products: 'Introduction', media: 'Introduction', gallery: 'Introduction', contact: 'Introduction' }[s.type];
    var extra = '';
    if (s.type === 'products') extra = productsEditor(s);
    var tabbed = s.type === 'page' && window.THEME.pageTabs && !s.tabOf;
    if (tabbed) extra = productsEditor(s, s.linkCards && window.THEME.linkCards ? LIST_LINKS : LIST_TABS);
    // a highlight box: more text shown in its own full-width box below the page text (designs that offer it)
    var boxed = s.type === 'page' && window.THEME.pageBox && (!s.tabOf || window.THEME.tabPageExtras);
    if (boxed) extra = panel('Highlight box', '<p class="hint">Shown below the page text in its own full-width box, like the boxes for lists. A photo in it sits on the right; on phones it goes above the text. Leave it empty for no box.</p>' + rte('Highlight box text') + (window.THEME.logosLast ? F('check', 'Show the page\'s row of logos below this box (instead of in the text)', 'logosLast') : '')) + extra;
    var listed = s.type === 'page' && window.THEME.pageLists && (!s.tabOf || window.THEME.tabPageExtras);
    if (listed) extra += listsEditor(s);
    if (s.type === 'media') extra = mediaEditor(s);
    if (s.type === 'gallery') extra = galleryEditor(s);
    var pics = picturesOn(s.type);
    var galTab = s.type === 'media' && window.THEME.mediaGallery; // the Media page's pictures are its Gallery tab
    if (pics) extra += panel(galTab ? 'Gallery' : 'Pictures', '<p class="hint">' + (galTab ? 'Shown on the page\'s Gallery tab, after Podcasts and Videos. The tab is hidden while there are no pictures.' : 'Shown under the ' + (s.type === 'products' ? 'products' : 'page text') + '.') + ' Visitors can click one to see it large.</p>' +
      '<div class="grid2">' + F('text', galTab ? 'Name of the tab' : 'Heading above the pictures', 'photosHeading') + (s.type === 'products' ? F('text', 'Heading above the products', 'productsHeading', { hint: 'Leave empty for none.' }) : '') + '</div>' +
      photosEd(s, { title: s.title }));
    if (s.type === 'contact') extra = panel('Form', '<div data-scope="contact">' + F('textarea', 'Choices for “What\'s this about?”', 'reasonsText', { rows: 5, hint: 'One per line. Leave empty to hide the question.' }) + '</div>' +
      '<p class="hint">The form asks for a name and a valid email address, and has a hidden spam trap. Messages are emailed (through Web3Forms) to the address the form was set up with.</p>');
    c.innerHTML = '<p class="crumb"><a href="#/admin/sections">Sections & menu</a> / ' + esc(TYPE_NAMES[s.type]) + '</p>' +
      '<h1>' + esc(s.title) + '</h1><p class="lead"><a href="' + esc(G.base) + '#/' + esc(s.slug) + '" target="_blank" rel="noopener">See the live page ↗</a></p>' +
      basics + panel('', rte(intro)) + extra;
    bind(c, s, function (p, el) {
      if (p === 'title' || p === 'menuTitle' || p === 'visible') { renderSide(); if (p === 'title') c.querySelector('h1').textContent = s.title; }
    });
    var slugIn = c.querySelector('[data-slug]');
    slugIn.addEventListener('change', function () { s.slug = uniqueSlug(slugIn.value || s.title, s.id); slugIn.value = s.slug; touch(); });
    mountRte(c.querySelector('.rte'), s.html, function (html) { s.html = html; touch(); });
    var boxRte = c.querySelectorAll('.rte')[1];
    if (boxed && boxRte) mountRte(boxRte, s.boxHtml || '', function (html) { s.boxHtml = html; touch(); });
    if (s.type === 'contact') {
      var ta = c.querySelector('[data-bind="reasonsText"]');
      ta.value = (s.reasons || []).join('\n');
      ta.addEventListener('input', function () { s.reasons = ta.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); delete s.reasonsText; touch(); });
    }
    c.querySelectorAll('input[name="sec-icon"]').forEach(function (r) {
      r.addEventListener('change', function () { s.icon = r.value; touch(); });
    });
    if (s.type === 'products') wireProducts(c, s);
    if (tabbed) wireProducts(c, s, s.linkCards && window.THEME.linkCards ? LIST_LINKS : LIST_TABS);
    if (listed) wireLists(c, s);
    if (s.type === 'media') wireMedia(c, s);
    if (s.type === 'gallery') wireGallery(c, s);
    if (pics) wirePhotosEd(c.querySelector('.photos-ed'), s, { title: s.title });
  }

  /* ----- products ----- */
  /* Products, and (designs with THEME.pageTabs) a text page's tabs: the same list of cards, each with a photo,
     a name, text and an optional button. L says which list and what to call things. */
  var LIST_PRODUCTS = { key: 'products', heading: 'Products', noun: 'product', add: 'Add a product', where: 'the Products page', btn: 'Buy now', textLabel: 'Description', rows: 4 };
  // the Links page: the same entries as tabs, shown as one list of links
  var LIST_LINKS = { key: 'tabs', heading: 'Links', noun: 'link', add: 'Add a link', where: 'the Links page', btn: '', textLabel: 'Short description (optional)', rows: 2,
    intro: 'Each link shows as a row: its picture (a logo or photo; leave it empty to show the name\'s initials), its name, a short description and the button label, e.g. the site\'s address. The whole row opens the link in a new tab. Use the arrows to change the order.' };
  var LIST_TABS = { key: 'tabs', heading: 'Tabs', noun: 'tab', add: 'Add a tab', where: 'this page', btn: '', textLabel: 'Text', rows: 6,
    intro: 'Each tab shows a photo, a heading and some text. Visitors click the tab names to switch. Leave the button empty if a tab doesn\'t need one.' };
  function productsEditor(s, L) {
    L = L || LIST_PRODUCTS;
    var list = s[L.key] || [];
    return '<h2 class="h2-out">' + L.heading + '</h2>' + (L.intro ? '<p class="hint">' + L.intro + '</p>' : '') + list.map(function (p, i) {
      return '<section class="panel product-ed" data-scope="p' + i + '" data-i="' + i + '"><div class="panel-head"><h3>' + esc(p.name || 'New ' + L.noun) + '</h3>' +
        '<span class="row-btns"><button type="button" class="btn-icon" data-pup="' + i + '" aria-label="Move up"' + (i ? '' : ' disabled') + '>↑</button>' +
        '<button type="button" class="btn-icon" data-pdown="' + i + '" aria-label="Move down"' + (i < list.length - 1 ? '' : ' disabled') + '>↓</button>' +
        '<button type="button" class="btn-ghost btn-sm" data-pdel="' + i + '">Delete</button></span></div>' +
        '<div class="product-grid"><div class="pick" data-ppick="' + i + '">' + imagePicker(p.image) + '</div><div>' +
        F('text', 'Name', 'name') + F('textarea', L.textLabel, 'description', { rows: L.rows, hint: L.key === 'tabs' ? 'Leave a blank line between paragraphs.' : '' }) +
        '<div class="grid2">' + F('text', 'Button label', 'buttonLabel') + F('url', 'Button link', 'url', { placeholder: 'https://' }) + '</div></div></div></section>';
    }).join('') + '<button type="button" class="btn-sec" id="padd">' + L.add + '</button>';
  }
  function wireProducts(c, s, L) {
    L = L || LIST_PRODUCTS;
    var list = s[L.key] || []; // read only until a tab or product is added: opening the editor isn't a change
    c.querySelectorAll('.product-ed').forEach(function (el) {
      var i = +el.getAttribute('data-i'), p = list[i];
      bind(el, p, function (path) { if (path === 'name') el.querySelector('h3').textContent = p.name || 'New ' + L.noun; });
      wirePicker(el.querySelector('[data-ppick]'), function (ref) { p.image = ref; delete p.imageAlt; touch(); keepScroll(renderAll); });
    });
    c.querySelectorAll('[data-pup]').forEach(function (b) { b.onclick = function () { if (move(list, +b.getAttribute('data-pup'), -1)) { touch(); keepScroll(renderAll); } }; });
    c.querySelectorAll('[data-pdown]').forEach(function (b) { b.onclick = function () { if (move(list, +b.getAttribute('data-pdown'), 1)) { touch(); keepScroll(renderAll); } }; });
    c.querySelectorAll('[data-pdel]').forEach(function (b) {
      b.onclick = function () {
        var p = list[+b.getAttribute('data-pdel')];
        UI.confirm('Delete “' + (p.name || 'this ' + L.noun) + '”?', 'It will be removed from ' + L.where + '.', 'Delete ' + L.noun, true).then(function (ok) {
          if (ok) { list.splice(+b.getAttribute('data-pdel'), 1); touch(); keepScroll(renderAll); }
        });
      };
    });
    c.querySelector('#padd').onclick = function () {
      s[L.key] = list;
      list.push({ id: G.uid(L.key === 'tabs' ? 'tab' : 'pr'), name: '', image: '', description: '', buttonLabel: L.btn, url: '' });
      touch(); keepScroll(renderAll);
      var last = c.querySelectorAll('.product-ed'); last = last[last.length - 1];
      if (last) last.querySelector('input').focus();
    };
  }
  /* Lists on a text page (designs with THEME.pageLists), e.g. Arranger: Groups (School, Years) and Awards
     (Year, Group, Result). Each list has a heading, column names and rows; Dave can add, move and delete rows,
     add or remove columns, and add or delete whole lists. */
  function listsEditor(s) {
    var lists = s.lists || [];
    return '<h2 class="h2-out">Lists</h2><p class="hint">Shown on the page as tables, under the page text. Fill in one row per line of the list; empty cells are fine.</p>' +
      lists.map(function (l, li) {
        var cols = l.columns || [];
        var grid = ' style="grid-template-columns: repeat(' + cols.length + ', minmax(0, 1fr)) auto"';
        return '<section class="panel list-ed" data-li="' + li + '"><div class="panel-head"><h3>' + esc(l.title || 'New list') + '</h3>' +
          '<span class="row-btns"><button type="button" class="btn-icon" data-lup="' + li + '" aria-label="Move list up"' + (li ? '' : ' disabled') + '>↑</button>' +
          '<button type="button" class="btn-icon" data-ldown="' + li + '" aria-label="Move list down"' + (li < lists.length - 1 ? '' : ' disabled') + '>↓</button>' +
          '<button type="button" class="btn-ghost btn-sm" data-ldel="' + li + '">Delete list</button></span></div>' +
          '<div class="f"><label for="lt-' + li + '">Heading</label><input id="lt-' + li + '" type="text" data-ltitle value="' + esc(l.title || '') + '"></div>' +
          '<p class="grp">Column names</p><div class="lrow lrow-head"' + grid + '>' + cols.map(function (cn, ci) {
            return '<input type="text" data-lcol="' + ci + '" value="' + esc(cn) + '" aria-label="Column ' + (ci + 1) + ' name">';
          }).join('') + '<span class="row-btns"><button type="button" class="btn-ghost btn-sm" data-lcoladd>Add a column</button>' +
          '<button type="button" class="btn-ghost btn-sm" data-lcoldel' + (cols.length > 1 ? '' : ' disabled') + '>Remove last</button></span></div>' +
          '<p class="grp">Rows</p><ol class="lrows">' + (l.rows || []).map(function (r, ri) {
            return '<li class="lrow"' + grid + '>' + cols.map(function (cn, ci) {
              return '<input type="text" data-lcell="' + ri + '.' + ci + '" value="' + esc(r[ci] || '') + '" aria-label="Row ' + (ri + 1) + ', ' + esc(cn || 'column ' + (ci + 1)) + '">';
            }).join('') + '<span class="row-btns"><button type="button" class="btn-icon" data-rup="' + ri + '" aria-label="Move row ' + (ri + 1) + ' up"' + (ri ? '' : ' disabled') + '>↑</button>' +
              '<button type="button" class="btn-icon" data-rdown="' + ri + '" aria-label="Move row ' + (ri + 1) + ' down"' + (ri < l.rows.length - 1 ? '' : ' disabled') + '>↓</button>' +
              '<button type="button" class="btn-icon" data-rdel="' + ri + '" aria-label="Delete row ' + (ri + 1) + '">✕</button></span></li>';
          }).join('') + '</ol><button type="button" class="btn-sec btn-sm" data-radd>Add a row</button></section>';
      }).join('') + '<button type="button" class="btn-sec" id="ladd">Add a list</button>';
  }
  function wireLists(c, s) {
    var lists = s.lists || []; // read only until a list is added: opening the editor isn't a change
    var redraw = function () { touch(); keepScroll(renderAll); };
    c.querySelectorAll('.list-ed').forEach(function (el) {
      var l = lists[+el.getAttribute('data-li')];
      l.columns = l.columns || []; l.rows = l.rows || [];
      var t = el.querySelector('[data-ltitle]');
      t.addEventListener('input', function () { l.title = t.value; el.querySelector('h3').textContent = l.title || 'New list'; touch(); });
      el.querySelectorAll('[data-lcol]').forEach(function (inp) {
        inp.addEventListener('input', function () { l.columns[+inp.getAttribute('data-lcol')] = inp.value; touch(); });
      });
      el.querySelectorAll('[data-lcell]').forEach(function (inp) {
        var at = inp.getAttribute('data-lcell').split('.');
        inp.addEventListener('input', function () { l.rows[+at[0]][+at[1]] = inp.value; touch(); });
      });
      el.querySelector('[data-lcoladd]').onclick = function () { l.columns.push(''); l.rows.forEach(function (r) { r.push(''); }); redraw(); };
      el.querySelector('[data-lcoldel]').onclick = function () {
        if (l.columns.length < 2) return;
        var n = l.columns.length - 1, used = l.rows.some(function (r) { return (r[n] || '').trim(); });
        var go = function () { l.columns.pop(); l.rows.forEach(function (r) { r.length = n; }); redraw(); };
        if (!used) go();
        else UI.confirm('Remove the “' + (l.columns[n] || 'last') + '” column?', 'What\'s typed in that column will be removed too.', 'Remove column', true).then(function (ok) { if (ok) go(); });
      };
      el.querySelectorAll('[data-rup]').forEach(function (b) { b.onclick = function () { if (move(l.rows, +b.getAttribute('data-rup'), -1)) redraw(); }; });
      el.querySelectorAll('[data-rdown]').forEach(function (b) { b.onclick = function () { if (move(l.rows, +b.getAttribute('data-rdown'), 1)) redraw(); }; });
      el.querySelectorAll('[data-rdel]').forEach(function (b) {
        b.onclick = function () { l.rows.splice(+b.getAttribute('data-rdel'), 1); redraw(); };
      });
      el.querySelector('[data-radd]').onclick = function () {
        l.rows.push(l.columns.map(function () { return ''; })); redraw();
        var cells = el.ownerDocument.querySelectorAll('.list-ed[data-li="' + el.getAttribute('data-li') + '"] .lrows .lrow');
        if (cells.length) cells[cells.length - 1].querySelector('input').focus();
      };
    });
    c.querySelectorAll('[data-lup]').forEach(function (b) { b.onclick = function () { if (move(lists, +b.getAttribute('data-lup'), -1)) redraw(); }; });
    c.querySelectorAll('[data-ldown]').forEach(function (b) { b.onclick = function () { if (move(lists, +b.getAttribute('data-ldown'), 1)) redraw(); }; });
    c.querySelectorAll('[data-ldel]').forEach(function (b) {
      b.onclick = function () {
        var l = lists[+b.getAttribute('data-ldel')];
        UI.confirm('Delete the “' + (l.title || 'new') + '” list?', 'It will be removed from this page, with all its rows.', 'Delete list', true).then(function (ok) {
          if (ok) { lists.splice(+b.getAttribute('data-ldel'), 1); redraw(); }
        });
      };
    });
    c.querySelector('#ladd').onclick = function () {
      s.lists = lists;
      lists.push({ id: G.uid('list'), title: '', columns: ['Name', 'Details'], rows: [['', '']] });
      redraw();
      var all = document.querySelectorAll('.list-ed'); if (all.length) all[all.length - 1].querySelector('[data-ltitle]').focus();
    };
  }
  /* ----- podcasts & videos ----- */
  function mediaForm(m) {
    var types = Object.keys(G.MEDIA_TYPES).map(function (k) { return '<option value="' + k + '"' + (m.type === k ? ' selected' : '') + '>' + G.MEDIA_TYPES[k] + '</option>'; }).join('');
    var a = nid(), b = nid(), d = nid(), e = nid(), f = nid();
    return '<div class="media-form"><div class="mf-preview" aria-hidden="true"></div><div>' +
      '<div class="f"><label for="' + a + '">YouTube link</label><p class="hint">Paste the address from the video\'s page or its Share button.</p><input id="' + a + '" name="url" value="' + esc(m.url || '') + '" placeholder="https://www.youtube.com/watch?v=…"></div>' +
      '<div class="f"><label for="' + b + '">Title</label><input id="' + b + '" name="title" value="' + esc(m.title || '') + '"></div>' +
      '<div class="grid2"><div class="f"><label for="' + d + '">Kind</label>' + (window.THEME.mediaTabs ? '<p class="hint">Podcasts go on the Podcasts tab; every other kind goes on the Videos tab.</p>' : '') + '<select id="' + d + '" name="type">' + types + '</select></div>' +
      '<div class="f"><label for="' + e + '">Date</label><p class="hint">The upload date shown on YouTube. Newest dates appear first.</p><input id="' + e + '" type="date" name="date" value="' + esc(m.date || G.today()) + '"></div></div>' +
      '<div class="f"><label for="' + f + '">Short description (optional)</label><p class="hint">One or two sentences about the episode.</p><textarea id="' + f + '" name="description" rows="3">' + esc(m.description || '') + '</textarea></div>' +
      '<div class="f f-check"><input type="checkbox" id="' + f + 'p" name="pinned"' + (m.pinned ? ' checked' : '') + '><label for="' + f + 'p">Pin to the top (stays first even when newer ones are added)</label></div></div></div>';
  }
  function wireMediaPreview(root) {
    var inp = root.querySelector('[name="url"]'), box = root.querySelector('.mf-preview');
    function upd() {
      var v = G.parseVideo(inp.value);
      box.innerHTML = v ? (G.videoThumb(v) ? '<img src="' + G.videoThumb(v) + '" alt="">' : '<span>Vimeo video</span>') + '<span class="ok">✓ Video found</span>'
        : '<span>' + (inp.value.trim() ? 'Not a YouTube or Vimeo link yet' : 'Paste a link to see the video') + '</span>';
    }
    inp.addEventListener('input', upd);
    upd();
  }
  function mediaValidate(v) {
    if (!v.title.trim()) return 'Please give it a title.';
    if (v.url.trim() && !G.parseVideo(v.url)) return 'That doesn\'t look like a YouTube or Vimeo link.';
    return '';
  }
  function mediaEditor(s) {
    var list = G.sortMedia(s.items);
    return panel('Add a podcast or video', '<form id="media-add" novalidate>' + mediaForm({ type: 'podcast' }) + '<p class="dlg-err" role="alert" hidden></p><button type="submit" class="btn-pri">Add to the list</button></form>') +
      '<h2 class="h2-out">On the site now <span class="muted">(' + list.length + ', newest first)</span></h2>' +
      '<ul class="media-list">' + list.map(function (m) {
        var v = G.parseVideo(m.url);
        return '<li class="media-li"><span class="ml-thumb">' + (v && G.videoThumb(v) ? '<img src="' + G.videoThumb(v) + '" alt="">' : '<span>' + (v ? 'Video' : 'No link') + '</span>') + '</span>' +
          '<span class="ml-text"><strong>' + esc(m.title) + '</strong><span class="muted">' + esc(G.MEDIA_TYPES[m.type] || '') + ' · ' + esc(G.fmtDate(m.date)) +
          (m.pinned ? ' · <span class="badge">Pinned</span>' : '') + (v ? '' : ' · <span class="badge badge-warn">Needs a link</span>') + '</span></span>' +
          '<span class="row-btns"><button type="button" class="btn-sec btn-sm" data-medit="' + esc(m.id) + '">Edit</button>' +
          '<button type="button" class="btn-ghost btn-sm" data-mpin="' + esc(m.id) + '">' + (m.pinned ? 'Unpin' : 'Pin to top') + '</button>' +
          '<button type="button" class="btn-ghost btn-sm" data-mdel="' + esc(m.id) + '">Delete</button></span></li>';
      }).join('') + '</ul>';
  }
  function wireMedia(c, s) {
    function byId(id) { return s.items.filter(function (m) { return m.id === id; })[0]; }
    var form = c.querySelector('#media-add');
    wireMediaPreview(form);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = {};
      form.querySelectorAll('[name]').forEach(function (el) { v[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
      var err = mediaValidate(v), p = form.querySelector('.dlg-err');
      p.textContent = err; p.hidden = !err;
      if (err) return;
      s.items.push({ id: G.uid('m'), title: v.title.trim(), type: v.type, date: v.date || G.today(), url: v.url.trim(), description: v.description.trim(), pinned: v.pinned });
      touch(); keepScroll(renderAll); UI.toast('Added. It\'s now in the list.');
    });
    c.querySelectorAll('[data-medit]').forEach(function (b) {
      b.onclick = function () {
        var m = byId(b.getAttribute('data-medit'));
        UI.dialog('Edit “' + m.title + '”', mediaForm(m), { validate: mediaValidate, onOpen: wireMediaPreview }).then(function (v) {
          if (!v) return;
          m.title = v.title.trim(); m.type = v.type; m.date = v.date || m.date; m.url = v.url.trim(); m.description = v.description.trim(); m.pinned = v.pinned;
          touch(); keepScroll(renderAll);
        });
      };
    });
    c.querySelectorAll('[data-mpin]').forEach(function (b) { b.onclick = function () { var m = byId(b.getAttribute('data-mpin')); m.pinned = !m.pinned; touch(); keepScroll(renderAll); }; });
    c.querySelectorAll('[data-mdel]').forEach(function (b) {
      b.onclick = function () {
        var m = byId(b.getAttribute('data-mdel'));
        UI.confirm('Delete “' + m.title + '”?', 'It will be removed from the site.', 'Delete', true).then(function (ok) {
          if (ok) { s.items.splice(s.items.indexOf(m), 1); touch(); keepScroll(renderAll); }
        });
      };
    });
  }

  /* ----- gallery ----- */
  function albumsIn(s, catId) {
    var ids = s.categories.map(function (c) { return c.id; });
    return s.albums.filter(function (a) { return catId === '_none' ? ids.indexOf(a.categoryId) < 0 : a.categoryId === catId; });
  }
  function catOptions(s, sel) {
    return '<option value="">No category</option>' + s.categories.map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('');
  }
  function galleryEditor(s) {
    var cats = s.categories.map(function (cat, i) {
      var id = nid();
      return '<li class="cat-row"><label class="sr-only" for="' + id + '">Category name</label><input id="' + id + '" data-cat="' + i + '" value="' + esc(cat.name) + '">' +
        '<span class="muted">' + G.plural(albumsIn(s, cat.id).length, 'album') + '</span>' +
        '<span class="row-btns"><button type="button" class="btn-icon" data-cup="' + i + '" aria-label="Move ' + esc(cat.name) + ' up"' + (i ? '' : ' disabled') + '>↑</button>' +
        '<button type="button" class="btn-icon" data-cdown="' + i + '" aria-label="Move ' + esc(cat.name) + ' down"' + (i < s.categories.length - 1 ? '' : ' disabled') + '>↓</button>' +
        '<button type="button" class="btn-ghost btn-sm" data-cdel="' + i + '">Delete</button></span></li>';
    }).join('');
    var groups = s.categories.map(function (c) { return { id: c.id, name: c.name }; });
    if (albumsIn(s, '_none').length) groups.push({ id: '_none', name: 'No category' });
    var albums = groups.map(function (g) {
      var list = albumsIn(s, g.id);
      if (!list.length) return '';
      return '<h3 class="grp">' + esc(g.name) + '</h3><ul class="album-list">' + list.map(function (a, k) {
        var missing = a.photos.filter(function (p) { return !p.alt; }).length;
        var cover = (a.photos.filter(function (p) { return p.id === a.cover; })[0] || a.photos[0] || {}).src;
        return '<li class="album-li"><span class="al-thumb">' + (cover ? '<img data-ref="' + esc(cover) + '" data-size="thumb" alt="">' : '') + '</span>' +
          '<span class="ml-text"><strong>' + esc(a.title) + '</strong><span class="muted">' + G.plural(a.photos.length, 'photo') +
          (missing ? ' · <span class="badge badge-warn">' + missing + ' without a description</span>' : '') + '</span></span>' +
          '<span class="row-btns"><button type="button" class="btn-icon" data-aup="' + esc(a.id) + '" aria-label="Move ' + esc(a.title) + ' up"' + (k ? '' : ' disabled') + '>↑</button>' +
          '<button type="button" class="btn-icon" data-adown="' + esc(a.id) + '" aria-label="Move ' + esc(a.title) + ' down"' + (k < list.length - 1 ? '' : ' disabled') + '>↓</button>' +
          '<a class="btn-sec btn-sm" href="#/admin/section/' + s.id + '/album/' + esc(a.id) + '">Edit photos</a>' +
          '<button type="button" class="btn-ghost btn-sm" data-adel="' + esc(a.id) + '">Delete</button></span></li>';
      }).join('') + '</ul>';
    }).join('');
    return panel('Categories', '<p class="hint">Categories group albums on the Gallery page (for example Performing, Teaching, Family). Visitors can filter by them, and there\'s a search box once there are more than six albums.</p>' +
      '<ul class="cat-list">' + cats + '</ul><div class="inline-add"><label class="sr-only" for="cat-new">New category name</label><input id="cat-new" placeholder="New category name">' +
      '<button type="button" class="btn-sec" id="cat-add">Add category</button></div>') +
      panel('Albums', '<div class="inline-add"><label class="sr-only" for="al-new">New album title</label><input id="al-new" placeholder="New album title">' +
        '<label class="sr-only" for="al-cat">Category</label><select id="al-cat">' + catOptions(s, s.categories[0] ? s.categories[0].id : '') + '</select>' +
        '<button type="button" class="btn-pri" id="al-add">Create album</button></div>' + (albums || '<p class="muted">No albums yet.</p>'));
  }
  function wireGallery(c, s) {
    c.querySelectorAll('[data-cat]').forEach(function (inp) {
      inp.addEventListener('input', function () { s.categories[+inp.getAttribute('data-cat')].name = inp.value; touch(); });
      inp.addEventListener('change', function () { keepScroll(renderAll); });
    });
    c.querySelectorAll('[data-cup]').forEach(function (b) { b.onclick = function () { if (move(s.categories, +b.getAttribute('data-cup'), -1)) { touch(); keepScroll(renderAll); } }; });
    c.querySelectorAll('[data-cdown]').forEach(function (b) { b.onclick = function () { if (move(s.categories, +b.getAttribute('data-cdown'), 1)) { touch(); keepScroll(renderAll); } }; });
    c.querySelectorAll('[data-cdel]').forEach(function (b) {
      b.onclick = function () {
        var i = +b.getAttribute('data-cdel'), cat = s.categories[i];
        UI.confirm('Delete the “' + cat.name + '” category?', 'Its albums and photos are kept: they move to “No category”.', 'Delete category', true).then(function (ok) {
          if (!ok) return;
          s.albums.forEach(function (a) { if (a.categoryId === cat.id) a.categoryId = ''; });
          s.categories.splice(i, 1); touch(); keepScroll(renderAll);
        });
      };
    });
    c.querySelector('#cat-add').onclick = function () {
      var n = c.querySelector('#cat-new').value.trim();
      if (!n) { c.querySelector('#cat-new').focus(); return; }
      s.categories.push({ id: G.uid('c'), name: n }); touch(); keepScroll(renderAll);
    };
    function albumMove(id, d) {
      var a = s.albums.filter(function (x) { return x.id === id; })[0];
      var ids = s.categories.map(function (q) { return q.id; });
      var group = ids.indexOf(a.categoryId) >= 0 ? a.categoryId : '_none';
      var list = albumsIn(s, group), k = list.indexOf(a), other = list[k + d];
      if (!other) return;
      var i = s.albums.indexOf(a), j = s.albums.indexOf(other);
      s.albums[i] = other; s.albums[j] = a; touch(); keepScroll(renderAll);
    }
    c.querySelectorAll('[data-aup]').forEach(function (b) { b.onclick = function () { albumMove(b.getAttribute('data-aup'), -1); }; });
    c.querySelectorAll('[data-adown]').forEach(function (b) { b.onclick = function () { albumMove(b.getAttribute('data-adown'), 1); }; });
    c.querySelectorAll('[data-adel]').forEach(function (b) {
      b.onclick = function () {
        var a = s.albums.filter(function (x) { return x.id === b.getAttribute('data-adel'); })[0];
        UI.confirm('Delete the album “' + a.title + '”?', 'Its ' + G.plural(a.photos.length, 'photo') + ' will be removed from the site.', 'Delete album', true).then(function (ok) {
          if (ok) { s.albums.splice(s.albums.indexOf(a), 1); touch(); keepScroll(renderAll); }
        });
      };
    });
    c.querySelector('#al-add').onclick = function () {
      var t = c.querySelector('#al-new').value.trim();
      if (!t) { UI.toast('Give the album a title first.', true); c.querySelector('#al-new').focus(); return; }
      var slug = G.slugify(t), n = 2, base = slug;
      while (s.albums.some(function (a) { return a.slug === slug; })) slug = base + '-' + (n++);
      var a = { id: G.uid('a'), slug: slug, title: t, categoryId: c.querySelector('#al-cat').value, description: '', cover: '', photos: [] };
      s.albums.push(a); touch();
      location.hash = '#/admin/section/' + s.id + '/album/' + a.id;
    };
  }

  function viewAlbum(c) {
    var s = findSection(S.route[1]);
    var a = s && s.albums.filter(function (x) { return x.id === S.route[3]; })[0];
    if (!a) { c.innerHTML = '<h1>Album not found</h1><p><a href="#/admin/sections">Back to sections</a></p>'; return; }
    var catSel = nid();
    c.innerHTML = '<p class="crumb"><a href="#/admin/section/' + s.id + '">' + esc(s.title) + '</a> / Album</p>' +
      '<h1>' + esc(a.title) + '</h1><p class="lead"><a href="#/' + esc(s.slug) + '/' + esc(a.slug) + '" target="_blank" rel="noopener">See the live album ↗</a></p>' +
      panel('Album details', '<div class="grid2">' + F('text', 'Album title', 'title') +
        '<div class="f"><label for="' + catSel + '">Category</label><select id="' + catSel + '" class="al-catsel">' + catOptions(s, a.categoryId) + '</select></div></div>' +
        F('textarea', 'Description (optional)', 'description', { rows: 2 })) +
      panel('Photos', photosEd(a, { cover: true, title: a.title }));
    bind(c, a, function (p) { if (p === 'title') { c.querySelector('h1').textContent = a.title; } });
    c.querySelector('.al-catsel').addEventListener('change', function (e) { a.categoryId = e.target.value; touch(); });
    wirePhotosEd(c.querySelector('.photos-ed'), a, { cover: true, title: a.title });
  }

  /* Photo list editor, used by gallery albums and by pages that hold their own pictures.
     o.cover: show "Make cover"; o.title: offered as the description for photos without one. */
  function photosEd(a, o) {
    var photos = a.photos || []; // read only: opening the editor must not count as a change
    var missing = photos.filter(function (p) { return !p.alt; }).length;
    return '<div class="photos-ed"><div class="drop" tabindex="0" role="button" aria-label="Add photos: choose files or drop them here"><strong>Add photos</strong><span>Drop photos here, or click to choose. You can pick many at once; they\'re resized automatically.</span></div>' +
        '<p class="upload-status" role="status" aria-live="polite"></p>' +
        (missing ? '<div class="notice"><p><strong>' + G.plural(missing, 'photo') + ' without a description.</strong> Descriptions help visitors using screen readers, and help people find the photos on Google.</p>' +
          '<button type="button" class="btn-sec btn-sm" id="fill-alt">Use “' + esc(o.title) + '” for the empty ones</button></div>' : '') +
        '<ul class="photo-ed-grid">' + photos.map(function (p, i) {
          var x = nid(), y = nid();
          return '<li class="photo-ed" data-i="' + i + '"><div class="pe-img"><img data-ref="' + esc(p.src) + '" data-size="thumb" alt="">' +
            (o.cover && (a.cover === p.id || (!a.cover && !i)) ? '<span class="badge">Cover</span>' : '') + '</div>' +
            '<label for="' + x + '">Description</label><input id="' + x + '" data-alt="' + i + '" value="' + esc(p.alt) + '" placeholder="What\'s in the photo?">' +
            '<label for="' + y + '">Caption (optional)</label><input id="' + y + '" data-cap="' + i + '" value="' + esc(p.caption) + '">' +
            '<span class="row-btns"><button type="button" class="btn-icon" data-left="' + i + '" aria-label="Move photo ' + (i + 1) + ' earlier"' + (i ? '' : ' disabled') + '>←</button>' +
            '<button type="button" class="btn-icon" data-right="' + i + '" aria-label="Move photo ' + (i + 1) + ' later"' + (i < photos.length - 1 ? '' : ' disabled') + '>→</button>' +
            (o.cover ? '<button type="button" class="btn-ghost btn-sm" data-cover="' + i + '">Make cover</button>' : '') +
            '<button type="button" class="btn-ghost btn-sm" data-phdel="' + i + '" aria-label="Delete photo ' + (i + 1) + '">Delete</button></span></li>';
        }).join('') + '</ul>' + (photos.length ? '' : '<p class="muted">No photos yet.</p>') + '</div>';
  }
  function wirePhotosEd(c, a, o) {
    c.querySelectorAll('[data-alt]').forEach(function (inp) { inp.addEventListener('input', function () { a.photos[+inp.getAttribute('data-alt')].alt = inp.value; touch(); }); });
    c.querySelectorAll('[data-cap]').forEach(function (inp) { inp.addEventListener('input', function () { a.photos[+inp.getAttribute('data-cap')].caption = inp.value; touch(); }); });
    c.querySelectorAll('[data-left]').forEach(function (b) { b.onclick = function () { if (move(a.photos, +b.getAttribute('data-left'), -1)) { touch(); keepScroll(renderAll); } }; });
    c.querySelectorAll('[data-right]').forEach(function (b) { b.onclick = function () { if (move(a.photos, +b.getAttribute('data-right'), 1)) { touch(); keepScroll(renderAll); } }; });
    c.querySelectorAll('[data-cover]').forEach(function (b) { b.onclick = function () { a.cover = a.photos[+b.getAttribute('data-cover')].id; touch(); keepScroll(renderAll); UI.toast('Cover photo set.'); }; });
    c.querySelectorAll('[data-phdel]').forEach(function (b) {
      b.onclick = function () {
        var i = +b.getAttribute('data-phdel');
        UI.confirm('Delete this photo?', 'It will be removed from ' + (o.cover ? 'the album.' : 'this page.'), 'Delete photo', true).then(function (ok) {
          if (!ok) return;
          var p = a.photos.splice(i, 1)[0];
          if (o.cover && a.cover === p.id) a.cover = a.photos[0] ? a.photos[0].id : '';
          touch(); keepScroll(renderAll);
        });
      };
    });
    var fill = c.querySelector('#fill-alt');
    if (fill) fill.onclick = function () { a.photos.forEach(function (p) { if (!p.alt) p.alt = o.title; }); touch(); keepScroll(renderAll); };
    function addFiles(files) {
      files = files.filter(function (f) { return /^image\//.test(f.type); });
      if (!files.length) return;
      var st = c.querySelector('.upload-status'), done = 0;
      st.textContent = 'Adding ' + G.plural(files.length, 'photo') + '…';
      files.reduce(function (p, f) {
        return p.then(function () {
          return G.saveImage(f).then(function (ref) {
            return G.imageSize(ref).then(function (dim) {
              (a.photos = a.photos || []).push({ id: G.uid('p'), src: ref, alt: '', caption: '', w: dim ? dim.w : 0, h: dim ? dim.h : 0 });
              done++; st.textContent = 'Added ' + done + ' of ' + files.length + '…';
            });
          }, function () { /* skip files that aren't images */ });
        });
      }, Promise.resolve()).then(function () {
        if (o.cover && !a.cover && a.photos[0]) a.cover = a.photos[0].id;
        touch(); saveNow(); keepScroll(renderAll);
        UI.toast('Added ' + G.plural(done, 'photo') + '.');
      });
    }
    var drop = c.querySelector('.drop');
    drop.addEventListener('click', function () { pickFiles(true).then(addFiles); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickFiles(true).then(addFiles); } });
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); addFiles(Array.prototype.slice.call(e.dataTransfer.files || [])); });
  }

  function viewSettings(c) {
    var st = S.draft.settings;
    c.innerHTML = '<h1>Site settings</h1><p class="lead">Details that appear across the whole site.</p>' +
      panel('The basics', F('text', 'Site name', 'siteTitle', { hint: 'Shown next to the logo, in the footer and in browser tabs.' }) +
        F('textarea', 'Description for search engines', 'seoDescription', { rows: 3, max: 160, hint: 'One or two sentences. Google often shows this under the site\'s name in search results.' }) +
        F('email', 'Contact email', 'contactEmail', { hint: 'For your records only; it isn\'t shown to visitors. Contact-form messages go to the address the form service (Web3Forms) was set up with.' })) +
      panel('Footer', '<div class="grid2">' + F('text', 'Footer link text', 'footerLink.label') + F('url', 'Footer link address', 'footerLink.url') + '</div>' +
        '<p class="hint">The artist profile link appears under the home page buttons and in the footer. Clear the address to hide it.</p><div class="grid2">' +
        F('text', 'Artist profile link text', 'artistLink.label') + F('url', 'Artist profile link address', 'artistLink.url') + '</div>' +
        '<p class="hint">Social links appear in the footer when filled in.</p><div class="grid3">' +
        F('url', 'YouTube', 'social.youtube', { placeholder: 'https://' }) + F('url', 'Instagram', 'social.instagram', { placeholder: 'https://' }) +
        F('url', 'Facebook', 'social.facebook', { placeholder: 'https://' }) + '</div>') +
      panel('Your content', '<p class="hint">Save a copy of everything (text and photos) as one file, or load a copy back in. This is also how the content can move to the real site later.</p>' +
        '<div class="row-btns"><button type="button" class="btn-sec" id="exp">Download a copy</button><button type="button" class="btn-sec" id="imp">Load a copy…</button>' +
        '<button type="button" class="btn-ghost" id="reset">Reset to the demo content</button></div>');
    bind(c, st, function (p) { if (p === 'siteTitle') renderSide(); });
    c.querySelector('#exp').onclick = exportAll;
    c.querySelector('#imp').onclick = importAll;
    var reset = c.querySelector('#reset');
    if (MODE === 'github') reset.remove(); // on the live site, "Discard changes" goes back to what's published
    else reset.onclick = function () {
      UI.confirm('Reset everything to the original content?', 'All your text and photos in this browser will be replaced. Download a copy first if you want to keep them.', 'Reset', true).then(function (ok) {
        if (!ok) return;
        Promise.all([G.store.clear('kv'), G.store.clear('images')]).then(function () { S.loaded = false; G.setPublished(null); return A.open(['home']); }).then(function () { UI.toast('Reset to the original content.'); });
      });
    };
  }
  function blobToData(b) { return new Promise(function (r) { var f = new FileReader(); f.onload = function () { r(f.result); }; f.readAsDataURL(b); }); }
  /* One file with all the text and photos (published photos are fetched from the website), for safekeeping. */
  function exportAll() {
    saveNow().then(function () {
      var ids = Object.keys(refsIn([S.draft, JSON.parse(S.pubJSON)]));
      return Promise.all(ids.map(function (id) {
        return G.store.get('images', id).then(function (rec) {
          if (rec) return Promise.all([blobToData(rec.full), blobToData(rec.thumb)]).then(function (d) { return [id, { full: d[0], thumb: d[1], w: rec.w, h: rec.h }]; });
          var full = G.mediaURL(id, 'full');
          if (!full) return null;
          var get = function (u) { return fetch(u).then(function (x) { if (!x.ok) throw new Error('missing'); return x.blob(); }).then(blobToData); };
          return Promise.all([get(full), get(G.mediaURL(id, 'thumb'))]).then(function (d) { return [id, { full: d[0], thumb: d[1], w: G.media[id].w, h: G.media[id].h }]; }, function () { return null; });
        });
      })).then(function (imgs) {
        var out = { kind: 'gambal-site', exported: new Date().toISOString(), draft: S.draft, published: JSON.parse(S.pubJSON), images: {} };
        imgs.forEach(function (x) { if (x) out.images[x[0]] = x[1]; });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' }));
        a.download = 'gambal-site-content-' + G.today() + '.json';
        document.body.appendChild(a); a.click(); a.remove();
      });
    });
  }
  /* Loads a downloaded copy. On the live editor it becomes the draft (press Publish to put it online);
     in practice mode it replaces everything in this browser, as before. */
  function importAll() {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.onchange = function () {
      var f = inp.files[0];
      if (!f) return;
      f.text().then(function (txt) {
        var d = JSON.parse(txt);
        if (d.kind !== 'gambal-site' || !d.draft) throw new Error('bad');
        var live = MODE === 'github';
        return UI.confirm('Load this copy?', live ? 'It replaces your draft. Nothing changes on the website until you press Publish.' : 'It replaces what\'s in this browser now.', 'Load copy', true).then(function (ok) {
          if (!ok) return;
          var jobs = Object.keys(d.images || {}).map(function (id) {
            var r = d.images[id];
            return Promise.all([fetch(r.full).then(function (x) { return x.blob(); }), fetch(r.thumb).then(function (x) { return x.blob(); })]).then(function (b) {
              return G.store.put('images', id, { full: b[0], thumb: b[1], w: r.w, h: r.h });
            });
          });
          return Promise.all(jobs).then(function () {
            if (!live) return Promise.all([G.store.put('kv', 'draft', d.draft), G.store.put('kv', 'published', d.published || d.draft)]).then(function () { G.setPublished(d.published || d.draft); });
            var pub = JSON.parse(S.pubJSON), draft = d.draft;
            draft.rev = pub.rev; // a draft of what's live now
            draft.media = Object.assign({}, pub.media || {}, draft.media || {});
            return G.store.put('kv', 'draft', draft);
          }).then(function () { S.loaded = false; return A.open(['home']); }).then(function () { UI.toast(live ? 'Copy loaded as a draft. Press Publish to put it online.' : 'Copy loaded.'); });
        });
      }).catch(function () { UI.toast('That file isn\'t a copy of this site\'s content.', true); });
    };
    inp.click();
  }

  /* ---------- signing in ---------- */
  var SIGNIN_ERRORS = {
    this_account_cannot_edit: 'That GitHub account isn\'t allowed to edit this site. Sign in with the account that owns it.',
    access_denied: 'Sign-in was cancelled.'
  };
  function showSignIn(note) {
    app = document.getElementById('app');
    var err = sget(ERROR_KEY);
    sset(ERROR_KEY, null);
    document.title = 'Sign in · Site editor';
    var msg = err ? (SIGNIN_ERRORS[err] || 'Sign-in didn\'t work (' + err + '). Please try again.') : (note || '');
    app.innerHTML = '<main class="adm-gate"><div class="panel">' + G.logo({ height: 48 }) +
      '<h1>Site editor</h1><p>Sign in with GitHub to edit the website.</p>' +
      (msg ? '<p class="adm-gate-msg" role="alert">' + esc(msg) + '</p>' : '') +
      (configured ? '' : '<p class="adm-gate-msg" role="alert">Sign-in isn\'t set up yet: fill in assets/config.js (see AGENTS.md).</p>') +
      '<div class="row-btns">' + (configured ? '<button type="button" class="btn-pri" data-act="signin">Sign in with GitHub</button>' : '') +
      (LOCAL ? '<button type="button" class="btn-sec" data-act="practice">Practice without signing in</button>' : '') + '</div>' +
      (LOCAL ? '<p class="hint">Practice mode is only offered on this computer\'s test copy. It saves in this browser and never publishes.</p>' : '') +
      '<p><a href="' + esc(G.base || '#/') + '">← Back to the website</a></p></div></main>';
    var b = app.querySelector('[data-act="signin"]');
    if (b) { b.onclick = signIn; b.focus(); }
    var p = app.querySelector('[data-act="practice"]');
    if (p) p.onclick = function () { sset(PRACTICE_KEY, '1'); location.reload(); };
    return Promise.resolve();
  }
  function showLoadError(e) {
    app.innerHTML = '<main class="adm-gate"><div class="panel">' + G.logo({ height: 48 }) +
      '<h1>Couldn\'t open the editor</h1><p class="adm-gate-msg" role="alert">' +
      esc(e && e.status === 404 ? 'GitHub couldn\'t find the site\'s repository. Check owner and repo in assets/config.js, and that the sign-in app is installed on that repository.'
        : e && e.status === 403 ? 'This GitHub account can\'t read the site\'s repository.'
          : 'The site\'s content couldn\'t be loaded from GitHub. Check the internet connection.') + '</p>' +
      '<div class="row-btns"><button type="button" class="btn-pri" data-act="retry">Try again</button><button type="button" class="btn-sec" data-act="signout">Sign out</button></div></div></main>';
    app.querySelector('[data-act="retry"]').onclick = function () { location.reload(); };
    app.querySelector('[data-act="signout"]').onclick = signOut;
  }

  /* ---------- entry points ---------- */
  var A = {};
  A.open = function (route) {
    app = document.getElementById('app');
    if (MODE === 'signed-out') return showSignIn();
    var prev = S.route.join('/');
    S.route = route || [];
    var first = !S.loaded;
    var load = S.loaded ? Promise.resolve() : G.loadContent().then(function (c) {
      S.draft = c.draft; S.pubJSON = JSON.stringify(c.published); S.loaded = true;
    });
    return load.then(function () {
      document.title = 'Site editor · ' + (S.draft.settings.siteTitle || 'David Gambal');
      if (!app.querySelector('.adm')) {
        app.innerHTML = shell();
        app.querySelector('[data-act="publish"]').onclick = publish;
        app.querySelector('[data-act="discard"]').onclick = discard;
        app.querySelector('[data-act="preview"]').onclick = function () {
          saveNow().then(function () { window.open(location.pathname + '#/?preview', '_blank'); });
        };
        var so = app.querySelector('[data-act="signout"]');
        if (so) so.onclick = function () { A.flush().then(signOut); };
      }
      renderAll();
      if (prev !== S.route.join('/')) {
        window.scrollTo(0, 0);
        var h = app.querySelector('#adm-content h1');
        if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      }
      if (first && G.staleDraft) UI.toast('The site was published from another device, so the editor opened the live version instead of the older unpublished changes on this device.', true);
      if (G.storageWarning) UI.toast('This browser won\'t let the editor save drafts. Try another browser, or turn off private browsing.', true);
    }, function (e) {
      if (window.console) console.error(e);
      if (e && e.status === 401) return showSignIn('Your sign-in has run out. Please sign in again.');
      showLoadError(e);
    });
  };
  A.flush = function () {
    if (!S.loaded) return Promise.resolve();
    return (S.timer ? saveNow() : S.saving).then(function () { S.loaded = false; });
  };
  window.ADMIN = A;
})();
