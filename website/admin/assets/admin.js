(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // Sidebar on mobile
  var side = $('#sidebar'), back = $('#sideBackdrop'), toggle = $('#menuToggle');
  var setSide = function (open) { side.classList.toggle('open', open); back.classList.toggle('open', open); };
  if (toggle) toggle.addEventListener('click', function () { setSide(!side.classList.contains('open')); });
  if (back) back.addEventListener('click', function () { setSide(false); });

  // Auto-hide success alerts
  $$('.alert-ok[data-autohide]').forEach(function (a) {
    setTimeout(function () { a.classList.add('hide'); setTimeout(function () { a.remove(); }, 400); }, 3500);
  });

  // Confirm before delete
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.dataset.confirm && !window.confirm(f.dataset.confirm)) { e.preventDefault(); return; }
    if (f.hasAttribute('data-dirty-check')) f.dataset.submitting = '1';
  }, true);

  // Warn before leaving with unsaved changes
  $$('form[data-dirty-check]').forEach(function (f) {
    f.addEventListener('input', function () { f.dataset.dirty = '1'; });
    f.addEventListener('change', function () { f.dataset.dirty = '1'; });
  });
  window.addEventListener('beforeunload', function (e) {
    var dirty = $$('form[data-dirty-check]').some(function (f) { return f.dataset.dirty && !f.dataset.submitting; });
    if (dirty) { e.preventDefault(); e.returnValue = ''; }
  });

  // Image preview before upload
  $$('[data-upload]').forEach(function (box) {
    var input = $('input[type=file]', box), prev = $('.upload-preview', box);
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (!file) return;
      var url = URL.createObjectURL(file);
      prev.innerHTML = '';
      var el;
      if (/^video\//.test(file.type)) { el = document.createElement('video'); el.muted = true; el.controls = true; el.playsInline = true; }
      else { el = new Image(); }
      el.src = url; prev.appendChild(el); prev.classList.add('has');
      var label = $('label.btn span', box); if (label) label.textContent = file.name.length > 22 ? file.name.slice(0, 20) + '…' : file.name;
    });
  });

  // Gallery preview
  $$('[data-gallery]').forEach(function (box) {
    var input = $('input[type=file]', box), add = $('.g-add', box);
    input.addEventListener('change', function () {
      $$('.g-new', box).forEach(function (n) { n.remove(); });
      Array.prototype.forEach.call(input.files, function (file) {
        var d = document.createElement('div'); d.className = 'g-item g-new';
        var img = new Image(); img.src = URL.createObjectURL(file); d.appendChild(img);
        add.parentNode.insertBefore(d, add);
      });
    });
  });

  // Large uploads (videos): send with a progress bar
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (e.defaultPrevented || f.enctype !== 'multipart/form-data' || !window.XMLHttpRequest || !window.FormData) return;
    var total = 0;
    $$('input[type=file]', f).forEach(function (i) { Array.prototype.forEach.call(i.files || [], function (x) { total += x.size; }); });
    if (total < 2 * 1024 * 1024) return;
    e.preventDefault();
    var fd;
    try { fd = new FormData(f, e.submitter); } catch (err) { fd = new FormData(f); if (e.submitter && e.submitter.name) fd.append(e.submitter.name, e.submitter.value); }
    var ov = document.createElement('div');
    ov.className = 'upload-overlay';
    ov.innerHTML = '<div class="upload-box"><strong>جاري رفع الملفات…</strong><div class="upload-bar"><span></span></div><small>0%</small></div>';
    document.body.appendChild(ov);
    var bar = $('.upload-bar span', ov), lbl = $('small', ov);
    var mb = function (b) { return (b / 1048576).toFixed(1) + ' MB'; };
    var xhr = new XMLHttpRequest();
    xhr.open('POST', f.getAttribute('action') || location.href);
    xhr.upload.onprogress = function (ev) {
      if (!ev.lengthComputable) return;
      var p = Math.round(ev.loaded / ev.total * 100);
      bar.style.width = p + '%';
      lbl.textContent = p + '% — ' + mb(ev.loaded) + ' من ' + mb(ev.total);
      if (p >= 100) lbl.textContent = 'تم الرفع، جاري الحفظ…';
    };
    xhr.onload = function () { f.dataset.submitting = '1'; location.href = xhr.responseURL || location.href; };
    xhr.onerror = function () { ov.remove(); alert('انقطع الاتصال أثناء الرفع، حاول مرة ثانية.'); };
    f.dataset.submitting = '1';
    xhr.send(fd);
  });

  // Color code
  $$('.color-field input').forEach(function (c) {
    c.addEventListener('input', function () { c.nextElementSibling.textContent = c.value; });
  });

  // Table search
  $$('[data-table-search]').forEach(function (inp) {
    var t = $(inp.dataset.tableSearch);
    inp.addEventListener('input', function () {
      var q = inp.value.trim().toLowerCase();
      $$('tbody tr', t).forEach(function (tr) { tr.hidden = q && tr.textContent.toLowerCase().indexOf(q) === -1; });
    });
  });
  $$('[data-list-search]').forEach(function (inp) {
    var l = $(inp.dataset.listSearch);
    inp.addEventListener('input', function () {
      var q = inp.value.trim().toLowerCase();
      Array.prototype.forEach.call(l.children, function (el) { el.hidden = q && el.textContent.toLowerCase().indexOf(q) === -1; });
    });
  });

  // Simple HTML editor
  $$('[data-editor]').forEach(function (ed) {
    var ta = $('textarea', ed), pv = $('.editor-preview', ed);
    var wrap = function (open, close, placeholder) {
      var s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || placeholder || '';
      var ins = open + sel + close;
      ta.setRangeText(ins, s, e, 'end');
      ta.focus();
      if (!ta.value.slice(s, e).length) { ta.selectionStart = s + open.length; ta.selectionEnd = s + open.length + sel.length; }
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    };
    $$('[data-wrap]', ed).forEach(function (b) {
      b.addEventListener('click', function () { var t = b.dataset.wrap; wrap('<' + t + '>', '</' + t + '>\n', 'نص'); });
    });
    var lb = $('[data-list]', ed);
    if (lb) lb.addEventListener('click', function () {
      var s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e);
      var items = (sel ? sel.split(/\n/) : ['عنصر 1', 'عنصر 2']).filter(Boolean).map(function (x) { return '  <li>' + x + '</li>'; }).join('\n');
      ta.setRangeText('<ul>\n' + items + '\n</ul>\n', s, e, 'end'); ta.focus();
    });
    var lk = $('[data-link]', ed);
    if (lk) lk.addEventListener('click', function () {
      var u = prompt('الصق الرابط:', 'https://'); if (!u) return;
      wrap('<a href="' + u.replace(/"/g, '&quot;') + '" target="_blank">', '</a>', 'نص الرابط');
    });
    var im = $('[data-img]', ed);
    if (im) im.addEventListener('click', function () {
      var u = prompt('رابط الصورة:', 'https://'); if (!u) return;
      wrap('<img src="' + u.replace(/"/g, '&quot;') + '" alt="">\n', '', '');
    });
    var pb = $('[data-preview]', ed);
    if (pb) pb.addEventListener('click', function () {
      var showing = !pv.hidden;
      if (!showing) {
        // Preview inside a sandboxed document (scripts never run)
        var doc = new DOMParser().parseFromString(ta.value, 'text/html');
        $$('script,iframe[srcdoc],object,embed', doc).forEach(function (n) { n.remove(); });
        $$('*', doc).forEach(function (n) { Array.prototype.slice.call(n.attributes).forEach(function (a) { if (/^on/i.test(a.name)) n.removeAttribute(a.name); }); });
        pv.innerHTML = doc.body.innerHTML;
      }
      pv.hidden = showing; ta.hidden = !showing; pb.classList.toggle('on', !showing);
    });
  });
})();

(function () {
  // Copy buttons (secret dashboard link)
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy-target]');
    if (!b) return;
    var el = document.querySelector(b.dataset.copyTarget), text = el ? el.textContent.trim() : '';
    var done = function () { var s = b.querySelector('span'); if (s) { var o = s.textContent; s.textContent = 'تم ✓'; setTimeout(function () { s.textContent = o; }, 1600); } };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () {});
    else { var r = document.createRange(); r.selectNodeContents(el); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); try { document.execCommand('copy'); done(); } catch (x) {} }
  });
})();

(function () {
  // Drag rows by their handle to reorder (mouse and touch). The row lifts and follows
  // the pointer; the other rows slide out of the way. Saves automatically.
  var body = document.querySelector('tbody[data-sortable]');
  if (!body) return;
  var toast = document.createElement('div'); toast.className = 'toast-mini'; document.body.appendChild(toast);
  var tt;
  var say = function (t, err) { toast.textContent = t; toast.classList.toggle('err', !!err); toast.classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { toast.classList.remove('show'); }, 1800); };
  var row = null, startY = 0, startOrder = '', lastY = 0;
  var order = function () { return Array.prototype.map.call(body.querySelectorAll('tr[data-id]'), function (r) { return r.dataset.id; }).join(','); };
  var mid = function (el) { var b = el.getBoundingClientRect(); return b.top + b.height / 2; };
  // Move a neighbour across the dragged row and animate it into its new place
  var slide = function (other, before) {
    var top0 = other.getBoundingClientRect().top;
    if (before) body.insertBefore(other, row); else body.insertBefore(other, row.nextSibling);
    var shift = top0 - other.getBoundingClientRect().top;
    startY += before ? other.offsetHeight : -other.offsetHeight;
    other.style.transition = 'none';
    other.style.transform = 'translateY(' + shift + 'px)';
    requestAnimationFrame(function () { other.style.transition = 'transform .22s cubic-bezier(.2,.7,.2,1)'; other.style.transform = ''; });
  };
  var follow = function () {
    row.style.transform = 'translateY(' + (lastY - startY) + 'px) scale(1.015)';
  };
  body.addEventListener('pointerdown', function (e) {
    var g = e.target.closest('.grip');
    if (!g || e.button > 0) return;
    e.preventDefault();
    row = g.closest('tr'); startOrder = order(); startY = lastY = e.clientY;
    row.style.transition = 'none';
    row.classList.add('dragging'); body.classList.add('sorting'); document.body.classList.add('is-sorting');
    follow();
  });
  document.addEventListener('pointermove', function (e) {
    if (!row) return;
    lastY = e.clientY;
    var next = row.nextElementSibling, prev = row.previousElementSibling;
    while (next && !next.hidden && lastY > mid(next)) { slide(next, true); next = row.nextElementSibling; }
    while (prev && !prev.hidden && lastY < mid(prev)) { slide(prev, false); prev = row.previousElementSibling; }
    follow();
    if (e.clientY < 70) window.scrollBy(0, -14); else if (e.clientY > window.innerHeight - 70) window.scrollBy(0, 14);
  });
  var end = function () {
    if (!row) return;
    var r = row; row = null;
    r.style.transition = 'transform .25s cubic-bezier(.2,.7,.2,1), box-shadow .25s';
    r.style.transform = '';
    setTimeout(function () { r.classList.remove('dragging'); r.style.transition = ''; }, 260);
    body.classList.remove('sorting'); document.body.classList.remove('is-sorting');
    var ids = order();
    if (ids === startOrder) return;
    r.classList.add('just-moved'); setTimeout(function () { r.classList.remove('just-moved'); }, 1200);
    var fd = new FormData(); fd.append('_csrf', body.dataset.csrf); fd.append('_do', 'reorder'); fd.append('ids', ids);
    fetch(location.href, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
      .then(function (res) { return res.json(); })
      .then(function (d) { say(d.message || 'تم'); })
      .catch(function () { say('ما انحفظ الترتيب، حدّث الصفحة وحاول مرة ثانية', true); });
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
})();

(function () {
  // Visual article editor: write and see the result, images with captions, colours, callouts.
  Array.prototype.forEach.call(document.querySelectorAll('[data-rich]'), function (ed) {
    var area = ed.querySelector('.rich-area'), src = ed.querySelector('.rich-src'), file = ed.querySelector('.rich-file');
    var figTools = ed.querySelector('.fig-tools'), status = ed.querySelector('.rich-status');
    var saved = null, curFig = null, sourceMode = false;
    area.innerHTML = src.value;
    var sync = function () { if (!sourceMode) src.value = area.innerHTML.replace(/<p><br><\/p>$/, '').trim(); };
    var mark = function () { var f = src.closest('form'); if (f) f.dataset.dirty = '1'; };
    var save = function () { var s = getSelection(); if (s.rangeCount && area.contains(s.getRangeAt(0).commonAncestorContainer)) saved = s.getRangeAt(0).cloneRange(); };
    var restore = function () { area.focus(); if (saved) { var s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
    var say = function (t, err) { status.textContent = t; status.classList.toggle('err', !!err); if (t) setTimeout(function () { if (status.textContent === t) status.textContent = ''; }, 3000); };
    var insertHTML = function (html) { restore(); document.execCommand('insertHTML', false, html); sync(); mark(); };
    var unwrap = function (el) { var p = el.parentNode; while (el.firstChild) p.insertBefore(el.firstChild, el); p.removeChild(el); };

    area.addEventListener('input', function () { sync(); mark(); });
    area.addEventListener('keyup', save); area.addEventListener('mouseup', save);
    area.addEventListener('paste', function (e) { // paste as clean text
      var t = (e.clipboardData || window.clipboardData).getData('text/plain');
      if (t) { e.preventDefault(); document.execCommand('insertText', false, t); }
    });
    ed.querySelector('.rich-bar').addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
    var form = src.closest('form'); if (form) form.addEventListener('submit', sync, true);

    var colour = function (cls) {
      restore();
      var s = getSelection(); if (!s.rangeCount || s.isCollapsed) { say('حدد النص أول', true); return; }
      var r = s.getRangeAt(0);
      var el = document.createElement(cls === 'mark' ? 'mark' : 'span'); if (cls !== 'mark') el.className = cls;
      el.appendChild(r.extractContents());
      Array.prototype.forEach.call(el.querySelectorAll(cls === 'mark' ? 'mark' : 'span[class^="c-"]'), unwrap);
      r.insertNode(el);
      var nr = document.createRange(); nr.selectNodeContents(el); s.removeAllRanges(); s.addRange(nr); save();
      sync(); mark();
    };

    ed.querySelector('.rich-bar').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (sourceMode && b.dataset.act !== 'source') { say('ارجع لوضع الكتابة أول', true); return; }
      if (b.dataset.block) { restore(); document.execCommand('formatBlock', false, b.dataset.block); sync(); mark(); }
      else if (b.dataset.cmd) {
        restore(); document.execCommand(b.dataset.cmd, false, null);
        if (b.dataset.cmd === 'removeFormat') { var s = getSelection(); if (s.rangeCount) Array.prototype.forEach.call(area.querySelectorAll('span[class^="c-"], mark'), function (x) { if (s.containsNode(x, true)) unwrap(x); }); }
        sync(); mark();
      }
      else if (b.dataset.color) colour(b.dataset.color);
      else if (b.dataset.insert === 'callout') insertHTML('<div class="callout"><p>💡 اكتب ملاحظتك المهمة هنا</p></div><p><br></p>');
      else if (b.dataset.insert === 'hr') insertHTML('<hr><p><br></p>');
      else if (b.dataset.act === 'link') { var u = prompt('الصق الرابط:', 'https://'); if (u && /^(https?:|mailto:|\/)/.test(u)) { restore(); document.execCommand('createLink', false, u); sync(); mark(); } }
      else if (b.dataset.act === 'video') {
        var v = prompt('الصق رابط فيديو يوتيوب:', 'https://'); if (!v) return;
        var m = v.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
        if (!m) { say('الرابط غير صحيح', true); return; }
        insertHTML('<figure class="fig-full fig-video"><iframe src="https://www.youtube-nocookie.com/embed/' + m[1] + '" allowfullscreen loading="lazy"></iframe></figure><p><br></p>');
      }
      else if (b.dataset.act === 'image') { save(); file.click(); }
      else if (b.dataset.act === 'source') {
        sourceMode = !sourceMode;
        if (sourceMode) { sync(); src.hidden = false; area.hidden = true; } else { area.innerHTML = src.value; src.hidden = true; area.hidden = false; }
        b.classList.toggle('on', sourceMode); figTools.hidden = true;
      }
    });

    file.addEventListener('change', function () {
      var f = file.files[0]; if (!f) return;
      var fd = new FormData(); fd.append('_csrf', ed.dataset.csrf); fd.append('file', f);
      say('جاري رفع الصورة…');
      fetch(ed.dataset.uploadUrl, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.ok) { say(d.message || 'فشل رفع الصورة', true); return; }
          insertHTML('<figure class="fig-full"><img src="' + d.url + '" alt=""><figcaption>اكتب وصف الصورة هنا</figcaption></figure><p><br></p>');
          say('تمت إضافة الصورة ✓ — اضغط عليها لتغيير حجمها ومكانها');
        })
        .catch(function () { say('فشل رفع الصورة', true); })
        .finally(function () { file.value = ''; });
    });

    // Image tools: click an image to change its size/position or remove it
    area.addEventListener('click', function (e) {
      var fig = e.target.closest('figure');
      if (!fig || e.target.tagName === 'FIGCAPTION') { figTools.hidden = true; curFig = null; return; }
      curFig = fig;
      var er = ed.getBoundingClientRect(), fr = fig.getBoundingClientRect();
      figTools.style.top = (fr.top - er.top + 10) + 'px'; figTools.style.right = (er.right - fr.right + 10) + 'px';
      figTools.hidden = false;
      Array.prototype.forEach.call(figTools.querySelectorAll('[data-fig]'), function (x) { x.classList.toggle('on', fig.classList.contains(x.dataset.fig)); });
    });
    figTools.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !curFig) return;
      if (b.dataset.fig === 'remove') { curFig.remove(); figTools.hidden = true; }
      else { curFig.classList.remove('fig-full', 'fig-center', 'fig-right', 'fig-left'); curFig.classList.add(b.dataset.fig); }
      sync(); mark();
      Array.prototype.forEach.call(figTools.querySelectorAll('[data-fig]'), function (x) { x.classList.toggle('on', curFig && curFig.classList.contains(x.dataset.fig)); });
    });
  });
})();

(function () {
  // Light / dark mode for the dashboard (remembered in this browser)
  var b = document.getElementById('adminTheme');
  if (!b) return;
  b.addEventListener('click', function () {
    var d = document.documentElement, t = d.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    d.setAttribute('data-theme', t);
    try { localStorage.setItem('hsn-admin-theme', t); } catch (e) {}
  });
})();

(function () {
  // Live preview of the homepage banner: shows unsaved changes (size, shape, image, texts)
  var box = document.getElementById('livePreview');
  if (!box) return;
  var form = document.querySelector('form[data-dirty-check]');
  var iframe = document.getElementById('lpIframe'), frame = document.getElementById('lpFrame'), stage = document.getElementById('lpStage');
  var device = 'desktop', imgUrl = null, ready = false;
  var val = function (n) { var el = form.elements[n]; if (!el) return null; return el.type === 'checkbox' ? el.checked : el.value; };
  var send = function () {
    if (!ready) return;
    iframe.contentWindow.postMessage({ heroPreview: {
      shape: val('hero_img_shape'), size: val('hero_img_size'), ring: val('hero_ring'),
      img: imgUrl, removeImg: !!val('hero_image__remove'),
      title: val('hero_title'), highlight: val('hero_highlight'), subtitle: val('hero_subtitle'),
      cta: val('hero_cta_text'), cta2: val('hero_cta2_text')
    } }, location.origin);
  };
  var fit = function () {
    var w = device === 'desktop' ? 1366 : 390, h = device === 'desktop' ? 820 : 760;
    var s = Math.min(1, (stage.clientWidth - 32) / w, (stage.clientHeight - 32) / h);
    frame.style.width = w + 'px'; frame.style.height = h + 'px'; frame.style.transform = 'scale(' + s + ')';
    frame.style.marginBottom = (h * s - h) + 'px'; frame.style.marginInline = ((w * s - w) / 2) + 'px';
    frame.classList.toggle('is-mobile', device === 'mobile');
  };
  var open = function () {
    box.hidden = false; document.body.style.overflow = 'hidden';
    if (!iframe.src) { iframe.src = iframe.dataset.src; } else { send(); }
    requestAnimationFrame(fit);
  };
  iframe.addEventListener('load', function () { ready = true; send(); });
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-open-preview]')) open();
    if (e.target.closest('[data-close-preview]')) { box.hidden = true; document.body.style.overflow = ''; }
    var d = e.target.closest('[data-device]');
    if (d) { device = d.dataset.device; box.querySelectorAll('[data-device]').forEach(function (x) { x.classList.toggle('on', x === d); }); fit(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden) { box.hidden = true; document.body.style.overflow = ''; } });
  window.addEventListener('resize', function () { if (!box.hidden) fit(); });
  form.addEventListener('input', send);
  form.addEventListener('change', function (e) {
    if (e.target.name === 'hero_image' && e.target.files && e.target.files[0]) {
      if (imgUrl) URL.revokeObjectURL(imgUrl);
      imgUrl = URL.createObjectURL(e.target.files[0]);
    }
    send();
  });
})();

(function () {
  // Drag & drop files onto any upload box (cover image, video, gallery)
  var accepts = function (input, file) {
    var a = (input.getAttribute('accept') || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (!a.length) return true;
    return a.some(function (t) { return t.slice(-2) === '/*' ? file.type.indexOf(t.slice(0, -1)) === 0 : file.type === t; });
  };
  var zones = document.querySelectorAll('[data-upload], [data-gallery]');
  Array.prototype.forEach.call(zones, function (zone) {
    var input = zone.querySelector('input[type=file]');
    if (!input) return;
    zone.classList.add('dropzone');
    var depth = 0;
    zone.addEventListener('dragenter', function (e) { e.preventDefault(); depth++; zone.classList.add('drag-over'); });
    zone.addEventListener('dragover', function (e) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    zone.addEventListener('dragleave', function () { if (--depth <= 0) { depth = 0; zone.classList.remove('drag-over'); } });
    zone.addEventListener('drop', function (e) {
      e.preventDefault(); depth = 0; zone.classList.remove('drag-over');
      var files = Array.prototype.filter.call(e.dataTransfer.files || [], function (f) { return accepts(input, f); });
      if (!files.length) { alert('نوع الملف غير مناسب لهذي الخانة.'); return; }
      var dt = new DataTransfer();
      if (input.multiple) {
        Array.prototype.forEach.call(input.files || [], function (f) { dt.items.add(f); });
        files.forEach(function (f) { dt.items.add(f); });
      } else {
        dt.items.add(files[0]);
      }
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
  // Dropping a file outside a box should not open it in the browser
  if (zones.length) {
    window.addEventListener('dragover', function (e) { if (!e.target.closest || !e.target.closest('.dropzone')) e.preventDefault(); });
    window.addEventListener('drop', function (e) { if (!e.target.closest || !e.target.closest('.dropzone')) e.preventDefault(); });
  }
})();

/* Mailbox sync: pull replies written in Webmail/phone + clients' emails into Messages */
(function () {
  var st = document.getElementById('syncStatus');
  var dash = document.querySelector('[data-mail-sync]');
  var el = st || dash;
  if (!el) return;
  var btn = document.getElementById('syncNow');
  function run(force) {
    var fd = new FormData();
    fd.append('_csrf', el.dataset.csrf); fd.append('_do', 'mail_sync');
    if (force) fd.append('force', '1'); else fd.append('gap', st ? '60' : '300');
    if (st) { st.classList.add('busy'); st.classList.remove('err'); st.lastElementChild.textContent = 'جاري المزامنة مع الإيميل…'; }
    if (btn) btn.disabled = true;
    return fetch(el.dataset.sync, { method: 'POST', body: fd, credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var badge = document.querySelector('.side-nav a[href*="p=messages"] .badge, a[href*="p=messages"] .badge');
        if (badge) { badge.textContent = d.unread; badge.hidden = !d.unread; }
        if (!st) return;
        st.classList.remove('busy');
        if (d.error) { st.classList.add('err'); st.lastElementChild.textContent = 'تعذّرت المزامنة: ' + d.error; }
        else if (d.new > 0) { st.lastElementChild.textContent = 'وصل ' + d.new + ' جديد — جاري التحديث…'; location.reload(); }
        else st.lastElementChild.textContent = 'متزامن مع الإيميل — الآن';
      })
      .catch(function () { if (st) { st.classList.remove('busy'); st.lastElementChild.textContent = 'تعذّرت المزامنة'; } })
      .finally(function () { if (btn) btn.disabled = false; });
  }
  if (btn) btn.addEventListener('click', function () { run(true); });
  run(false);
})();

/* Messages: expand long messages, open a conversation at its newest message */
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-expand]'); if (!b) return;
  var t = b.previousElementSibling; t.classList.remove('clamp'); b.remove();
});
(function () {
  var chat = document.querySelector('.chat'); if (!chat) return;
  var last = chat.lastElementChild;
  if (last && chat.children.length > 2) last.scrollIntoView({ block: 'center' });
})();

/* Copy a page's link (works, articles, products) to send to a client */
(function () {
  var toast;
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy-link]'); if (!b) return;
    var link = b.dataset.copyLink;
    var say = function () {
      if (!toast) { toast = document.createElement('div'); toast.className = 'toast-mini'; document.body.appendChild(toast); }
      toast.textContent = 'تم نسخ الرابط ✓ — أرسله لمين تبي'; toast.classList.add('show');
      clearTimeout(toast._t); toast._t = setTimeout(function () { toast.classList.remove('show'); }, 2200);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(link).then(say, function () { prompt('انسخ الرابط:', link); });
    else { var ta = document.createElement('textarea'); ta.value = link; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); say(); } catch (x) { prompt('انسخ الرابط:', link); } ta.remove(); }
  });
})();
