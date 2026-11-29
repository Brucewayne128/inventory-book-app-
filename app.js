// Inventory Book: a photo book you flip through sideways.
(function () {
  'use strict';

  // ---------- setup and small helpers ----------
  const $ = (id) => document.getElementById(id);
  const root = $('root');
  const START_PAGES = 50;
  const MAX_NAME = 60;
  const PAGE_RATIO = 0.72;               // page width ÷ page height
  const LAST_KEY = 'inventory-book-last';
  const SHARED_ID = new URLSearchParams(location.search).get('book');
  const VIEW_ONLY = Boolean(SHARED_ID);  // a link someone shared with you

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const COLORS = ['#7A3B2E', '#2E5E4E', '#2F4B7C', '#6B4E8B', '#8C5A1F', '#2E6F73', '#8B2F4F', '#4F5D2F'];
  function colorFor(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return COLORS[h % COLORS.length];
  }
  function toast(text, ms) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), ms || 1800);
  }
  function rememberBook(id) { try { localStorage.setItem(LAST_KEY, id); } catch (e) { /* private mode */ } }
  function lastBookId() { try { return localStorage.getItem(LAST_KEY); } catch (e) { return null; } }

  // ---------- sideways layout ----------
  // Android locks the screen sideways. On an iPhone held upright, the app turns itself,
  // so it reads correctly when the phone is held sideways (even with rotation lock on).
  let rotated = false;
  function layout() {
    const w = window.innerWidth, h = window.innerHeight;
    rotated = h > w * 1.05;
    root.classList.toggle('rotated', rotated);
    root.style.width = (rotated ? h : w) + 'px';
    root.style.height = (rotated ? w : h) + 'px';
    root.style.transform = rotated ? 'translateX(' + w + 'px) rotate(90deg)' : '';
    sizeBook();
  }
  // A finger position in the app's own (sideways) coordinates
  function local(e) {
    return rotated ? { x: e.clientY, y: window.innerWidth - e.clientX } : { x: e.clientX, y: e.clientY };
  }
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 250));

  // ---------- dialogs and the on-screen keyboard ----------
  let modalResolve = null;
  let modalIsInput = false;
  const kb = { shift: true, nums: false };
  const ROWS_LETTERS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['⇧', 'z', 'x', 'c', 'v', 'b', 'n', 'm', '⌫'],
    ['123', 'space', 'Done'],
  ];
  const ROWS_NUMBERS = [
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    ['-', '/', ':', ';', '(', ')', '&', '@', '"', '#'],
    ['.', ',', '?', '!', "'", '+', '⌫'],
    ['ABC', 'space', 'Done'],
  ];

  // Shows a dialog. Resolves with the typed text (input dialogs), true (OK), or null (cancel).
  function modal(opts) {
    const o = Object.assign({ title: '', text: '', input: false, value: '', placeholder: '', ok: 'OK', cancel: 'Cancel', danger: false }, opts);
    modalIsInput = o.input;
    $('modalTitle').textContent = o.title;
    $('modalText').textContent = o.text;
    $('modalOk').textContent = o.ok;
    $('modalOk').className = 'btn ' + (o.danger ? 'danger' : 'primary');
    $('modalCancel').textContent = o.cancel;
    const field = $('modalInput');
    field.value = o.value;
    field.placeholder = o.placeholder;
    const ownKeyboard = o.input && rotated;
    field.hidden = !o.input || ownKeyboard;
    $('fakeInput').hidden = !ownKeyboard;
    $('kbd').hidden = !ownKeyboard;
    $('modal').classList.toggle('withkbd', ownKeyboard);
    $('modal').hidden = false;
    if (ownKeyboard) {
      kb.shift = !o.value;
      kb.nums = false;
      drawKeys();
      showFake();
    } else if (o.input) {
      setTimeout(() => { field.focus(); field.select(); }, 60);
    }
    return new Promise((resolve) => { modalResolve = resolve; });
  }
  function closeModal(result) {
    stopRepeat();
    $('modal').hidden = true;
    $('modalInput').blur();
    const resolve = modalResolve;
    modalResolve = null;
    if (resolve) resolve(result);
  }
  $('modalOk').addEventListener('click', () => closeModal(modalIsInput ? $('modalInput').value : true));
  $('modalCancel').addEventListener('click', () => closeModal(null));
  $('modalInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('modalOk').click(); });

  function showFake() { $('fakeText').textContent = $('modalInput').value; }
  function drawKeys() {
    const keys = $('kbd');
    keys.replaceChildren();
    (kb.nums ? ROWS_NUMBERS : ROWS_LETTERS).forEach((rowKeys) => {
      const row = el('div', 'row');
      rowKeys.forEach((key) => {
        const b = el('button');
        b.type = 'button';
        let label = key;
        if (/^[a-z]$/.test(key)) label = kb.shift ? key.toUpperCase() : key;
        if (key === 'space') label = 'space';
        if (key === '⇧' && kb.shift) b.classList.add('on');
        b.textContent = label;
        if (key === 'space') b.className = 'space';
        else if (key === 'Done') b.className = 'done';
        else if (['⇧', '⌫', '123', 'ABC'].includes(key)) b.className = 'wide';
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(key); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => b.addEventListener(t, stopRepeat));
        row.appendChild(b);
      });
      keys.appendChild(row);
    });
  }
  let repeatDelay = null, repeatTimer = null;
  function stopRepeat() { clearTimeout(repeatDelay); clearInterval(repeatTimer); repeatDelay = repeatTimer = null; }
  function press(key) {
    const input = $('modalInput');
    if (key === 'Done') return $('modalOk').click();
    if (key === '⇧') { kb.shift = !kb.shift; return drawKeys(); }
    if (key === '123') { kb.nums = true; return drawKeys(); }
    if (key === 'ABC') { kb.nums = false; return drawKeys(); }
    if (key === '⌫') {
      const del = () => { input.value = input.value.slice(0, -1); showFake(); };
      del();
      stopRepeat();
      repeatDelay = setTimeout(() => { repeatTimer = setInterval(del, 70); }, 420);
      return;
    }
    if (input.value.length >= MAX_NAME) return;
    let ch = key === 'space' ? ' ' : key;
    if (kb.shift && /^[a-z]$/.test(ch)) ch = ch.toUpperCase();
    input.value += ch;
    showFake();
    if (kb.shift && ch !== ' ') { kb.shift = false; drawKeys(); }
  }

  // ---------- screens ----------
  function show(id) {
    ['home', 'shelf', 'reader'].forEach((s) => { $(s).hidden = s !== id; });
    if (id === 'reader') sizeBook();
  }

  async function showHome() {
    show('home');
    const books = await DB.listBooks();
    $('savedBooksBtn').textContent = books.length ? 'Saved books (' + books.length + ')' : 'Saved books';
    const last = books.find((b) => b.id === lastBookId());
    const c = $('continueBtn');
    c.hidden = !last;
    if (last) {
      c.textContent = 'Keep going: ' + last.name + ' ›';
      c.onclick = () => openBook(last.id);
    }
  }

  async function newBook() {
    const name = await modal({ title: 'Name your new book', input: true, placeholder: 'e.g. Kitchen tools', ok: 'Create book' });
    if (name === null) return;
    const now = Date.now();
    const book = { id: uid(), name: name.trim() || 'My book', pages: START_PAGES, count: 0, cover: null, created: now, updated: now };
    await DB.putBook(book);
    openBook(book.id);
    toast('Tap ＋ to add a photo · swipe to turn pages', 3000);
  }

  async function renameBook(b) {
    const name = await modal({ title: 'Rename book', input: true, value: b.name, ok: 'Save' });
    if (name === null || !name.trim()) return;
    b.name = name.trim();
    b.updated = Date.now();
    await DB.putBook(b);
  }

  async function deleteBook(b) {
    const ok = await modal({
      title: 'Delete “' + b.name + '”?',
      text: 'The book and all ' + plural(b.count || 0, 'photo') + ' in it will be gone for good.',
      ok: 'Delete', danger: true,
    });
    if (!ok) return;
    await DB.deleteBook(b.id);
    toast('Book deleted');
    showShelf();
  }

  // ---------- saved books ----------
  let shelfUrls = [];
  async function showShelf() {
    show('shelf');
    shelfUrls.forEach((u) => URL.revokeObjectURL(u));
    shelfUrls = [];
    const list = $('shelfList');
    list.replaceChildren();
    const books = (await DB.listBooks()).sort((a, b) => b.updated - a.updated);
    if (!books.length) {
      list.appendChild(el('div', 'empty', 'No books yet.\nTap “＋ New book” to start one.'));
      return;
    }
    books.forEach((b) => list.appendChild(bookCard(b)));
  }

  function bookCard(b) {
    const card = el('div', 'bookcard');
    const cover = el('div', 'cover');
    cover.style.background = colorFor(b.id);
    cover.append(el('span', 'initial', (b.name.trim()[0] || '?').toUpperCase()), el('span', 'stripe'));
    if (b.cover != null) {
      DB.getPhoto(b.id, b.cover).then((p) => {
        if (!p || !card.isConnected) return;
        const url = URL.createObjectURL(p.thumb);
        shelfUrls.push(url);
        const img = el('img');
        img.src = url;
        img.alt = '';
        cover.replaceChildren(img);
      });
    }
    const tools = el('div', 'tools');
    tools.append(
      toolButton('Share', () => shareBook(b)),
      toolButton('Rename', () => renameBook(b).then(showShelf)),
      toolButton('Delete', () => deleteBook(b)),
    );
    card.append(cover, el('div', 'name', b.name), el('div', 'meta', plural(b.count || 0, 'photo') + ' · ' + b.pages + ' pages'), tools);
    card.addEventListener('click', () => openBook(b.id));
    return card;
  }
  function toolButton(label, action) {
    const b = el('button', null, label);
    b.addEventListener('click', (e) => { e.stopPropagation(); action(); });
    return b;
  }

  // ---------- reading a book ----------
  let book = null;          // the open book
  let photos = new Map();   // page -> { full, thumb } object URLs
  let spread = 0;           // left page = 2*spread, right page = 2*spread + 1
  // Page 0 is the title page. Pages 1..N hold photos. Page N+1 is the "need more pages" page.
  const lastSpread = () => (book.pages + 2) / 2 - 1;

  function clearPhotos() {
    photos.forEach((p) => { URL.revokeObjectURL(p.full); URL.revokeObjectURL(p.thumb); });
    photos = new Map();
  }
  function urlsFor(record) {
    return { full: URL.createObjectURL(record.full), thumb: URL.createObjectURL(record.thumb) };
  }

  async function openBook(id) {
    const b = await DB.getBook(id);
    if (!b) { toast('That book is gone'); return showShelf(); }
    clearPhotos();
    book = b;
    if (book.pages % 2) book.pages++; // keep pages in pairs
    for (const record of await DB.listPhotos(id)) photos.set(record.page, urlsFor(record));
    rememberBook(id);
    spread = 0;
    show('reader');
    render();
  }

  // Size the two-page spread to fit the stage
  function sizeBook() {
    const stage = $('stage');
    if (!stage.clientWidth) return;
    const availW = stage.clientWidth - 2 * 58 - 16;
    const availH = stage.clientHeight - 16;
    const ph = Math.max(120, Math.floor(Math.min(availH, (availW / 2) / PAGE_RATIO)));
    const pw = Math.floor(ph * PAGE_RATIO);
    const bookEl = $('book');
    bookEl.style.setProperty('--pw', pw + 'px');
    bookEl.style.setProperty('--ph', ph + 'px');
  }

  // Builds one page
  function pageEl(p) {
    const page = el('div', 'page ' + (p % 2 === 0 ? 'left' : 'right'));
    if (p === 0) return titlePage(page);
    if (p === book.pages + 1) return VIEW_ONLY ? endPage(page) : morePagesPage(page);
    if (p > book.pages + 1) return page; // blank
    const well = el('div', 'well');
    const ph = photos.get(p);
    if (ph) {
      const box = el('div', 'photo');
      box.dataset.act = 'view';
      box.dataset.page = p;
      const img = el('img');
      img.src = ph.full;
      img.alt = 'Photo on page ' + p;
      img.draggable = false;
      box.appendChild(img);
      well.appendChild(box);
      if (!VIEW_ONLY) {
        const x = el('button', 'x', '✕');
        x.dataset.act = 'del';
        x.dataset.page = p;
        x.setAttribute('aria-label', 'Delete photo on page ' + p);
        page.appendChild(x);
      }
    } else if (VIEW_ONLY) {
      if (book.pendingPages && book.pendingPages.has(p)) well.appendChild(el('div', 'loadingph', 'Loading…'));
    } else {
      const add = el('div', 'add');
      add.dataset.act = 'add';
      add.dataset.page = p;
      add.append(el('div', 'plus', '＋'), el('div', null, 'Add photo'));
      well.appendChild(add);
    }
    page.append(well, el('div', 'num', String(p)));
    return page;
  }

  function titlePage(page) {
    const t = el('div', 'titlepage');
    const name = el('div', 'bname', book.name);
    if (!VIEW_ONLY) name.dataset.act = 'rename';
    const count = VIEW_ONLY ? book.count : photos.size;
    t.append(name, el('div', 'rule'), el('div', 'small', plural(count, 'photo') + ' · ' + book.pages + ' pages'));
    if (VIEW_ONLY) t.append(el('div', 'small sharedtag', 'A shared copy · view only'));
    t.append(el('div', 'hint', 'Swipe to turn the page →'));
    page.appendChild(t);
    return page;
  }

  function morePagesPage(page) {
    const m = el('div', 'morepage');
    const row = el('div', 'row');
    [2, 10].forEach((n) => {
      const b = el('button', 'btn small primary', '＋ ' + n + ' pages');
      b.dataset.act = 'more';
      b.dataset.n = n;
      row.appendChild(b);
    });
    m.append(el('div', 'bigplus', '＋'), el('div', 't', 'Need more pages?'), row);
    page.appendChild(m);
    return page;
  }

  function endPage(page) {
    const m = el('div', 'morepage');
    m.append(el('div', 't', 'The end'), el('div', null, 'Made with Inventory Book'));
    page.appendChild(m);
    return page;
  }

  function fill(slot, p) { slot.replaceChildren(pageEl(p)); }

  function render() {
    if (!book) return;
    spread = Math.max(0, Math.min(spread, lastSpread()));
    const L = 2 * spread, R = L + 1, N = book.pages;
    fill($('leftSlot'), L);
    fill($('rightSlot'), R);
    $('leaf').hidden = true;
    $('leafFront').replaceChildren();
    $('leafBack').replaceChildren();
    $('prevBtn').disabled = spread === 0;
    $('nextBtn').disabled = spread === lastSpread();
    let info;
    if (spread === 0) info = '1 / ' + N;
    else if (R > N) info = N + ' / ' + N;
    else info = L + '–' + R + ' / ' + N;
    $('pageInfo').textContent = info;
  }

  // ---------- turning pages ----------
  let flip = null;          // { dir, progress, finishing }
  let justDragged = false;

  function startFlip(dir) {
    if (flip) return false;
    if (dir > 0 && spread >= lastSpread()) return false;
    if (dir < 0 && spread <= 0) return false;
    const s = spread;
    const leaf = $('leaf'), front = $('leafFront'), back = $('leafBack');
    front.replaceChildren();
    back.replaceChildren();
    if (dir > 0) {
      // the right page lifts and turns over onto the left
      fill($('rightSlot'), 2 * s + 3);
      front.appendChild(pageEl(2 * s + 1));
      back.appendChild(pageEl(2 * s + 2));
      leaf.className = 'leaf fwd';
    } else {
      // the left page lifts and turns back over onto the right
      fill($('leftSlot'), 2 * s - 2);
      front.appendChild(pageEl(2 * s));
      back.appendChild(pageEl(2 * s - 1));
      leaf.className = 'leaf bwd';
    }
    front.appendChild(el('div', 'shade'));
    back.appendChild(el('div', 'shade'));
    leaf.hidden = false;
    flip = { dir, progress: 0, finishing: false };
    setFlip(0);
    return true;
  }

  function setFlip(p) {
    flip.progress = p;
    $('leaf').style.transform = 'rotateY(' + (180 * p * (flip.dir > 0 ? -1 : 1)) + 'deg)';
    $('leafFront').querySelector('.shade').style.opacity = Math.min(1, p * 1.6);
    $('leafBack').querySelector('.shade').style.opacity = Math.min(1, (1 - p) * 1.6);
  }

  function finishFlip(complete) {
    const f = flip;
    if (!f || f.finishing) return;
    f.finishing = true;
    const from = f.progress, to = complete ? 1 : 0;
    const t0 = performance.now();
    const dur = Math.max(80, 380 * Math.abs(to - from));
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      setFlip(from + (to - from) * eased);
      if (k < 1) return requestAnimationFrame(step);
      if (complete) spread += f.dir;
      flip = null;
      render();
    };
    requestAnimationFrame(step);
  }

  function turn(dir) {
    if (startFlip(dir)) finishFlip(true);
  }
  $('prevBtn').addEventListener('click', () => turn(-1));
  $('nextBtn').addEventListener('click', () => turn(1));
  document.addEventListener('keydown', (e) => {
    if ($('reader').hidden || !$('modal').hidden) return;
    if (e.key === 'ArrowRight') turn(1);
    if (e.key === 'ArrowLeft') turn(-1);
  });

  // Swiping across the book turns the page with your finger
  const stage = $('stage');
  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (flip || e.button > 0) return;
    const p = local(e);
    drag = { id: e.pointerId, x: p.x, y: p.y, lastX: p.x, lastT: performance.now(), v: 0, started: false, dir: 0 };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = local(e);
    const dx = p.x - drag.x, dy = p.y - drag.y;
    if (!drag.started) {
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy)) return;
      drag.dir = dx < 0 ? 1 : -1;
      if (!startFlip(drag.dir)) { drag = null; return; }
      drag.started = true;
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    const now = performance.now();
    drag.v = (p.x - drag.lastX) / Math.max(1, now - drag.lastT);
    drag.lastX = p.x;
    drag.lastT = now;
    const pw = $('leftSlot').offsetWidth || 200;
    setFlip(Math.max(0, Math.min(1, (-dx * drag.dir) / (pw * 1.6))));
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.started || !flip) return;
    justDragged = true;
    setTimeout(() => { justDragged = false; }, 50);
    const fling = -d.v * d.dir;
    finishFlip(e.type !== 'pointercancel' && (flip.progress > 0.3 || fling > 0.35));
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  // Taps on the pages
  $('book').addEventListener('click', (e) => {
    if (justDragged || flip) return;
    const t = e.target.closest('[data-act]');
    if (!t) return;
    switch (t.dataset.act) {
      case 'add': openSheet(Number(t.dataset.page)); break;
      case 'view': openViewer(Number(t.dataset.page)); break;
      case 'del': confirmDelete(Number(t.dataset.page)); break;
      case 'rename': renameBook(book).then(render); break;
      case 'more': addPages(Number(t.dataset.n)); break;
    }
  });

  async function addPages(n) {
    book.pages += n;
    book.updated = Date.now();
    await DB.putBook(book);
    toast('Added ' + n + ' pages · now ' + book.pages + ' pages', 2500);
    render();
  }

  // ---------- adding and removing photos ----------
  let pendingPage = 0;
  function openSheet(page) {
    pendingPage = page;
    $('sheetTitle').textContent = 'Add a photo to page ' + page;
    $('sheet').hidden = false;
  }
  $('sheetCancel').addEventListener('click', () => { $('sheet').hidden = true; });
  $('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) $('sheet').hidden = true; });
  $('camBtn').addEventListener('click', () => { $('sheet').hidden = true; $('camIn').click(); });
  $('galBtn').addEventListener('click', () => { $('sheet').hidden = true; $('galIn').click(); });
  ['camIn', 'galIn'].forEach((id) => $(id).addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []).filter((f) => !f.type || f.type.startsWith('image/'));
    e.target.value = '';
    if (files.length) addPhotos(pendingPage, files);
  }));

  // Makes a photo smaller so books stay light and flip smoothly
  function shrink(file, maxSide, quality) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * s));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * s));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not read photo'))), 'image/jpeg', quality);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read photo')); };
      img.src = url;
    });
  }

  // The first photo goes on the page you tapped; extra photos fill the next empty pages
  async function addPhotos(startPage, files) {
    if (!book) return;
    const targets = [startPage];
    let p = startPage + 1;
    while (targets.length < files.length) {
      if (p > book.pages) book.pages += 2;
      if (!photos.has(p)) targets.push(p);
      p++;
    }
    if (files.length > 1) toast('Adding ' + files.length + ' photos…', 60000);
    let done = 0, failed = 0;
    for (let i = 0; i < files.length; i++) {
      try {
        const full = await shrink(files[i], 1600, 0.85);
        const thumb = await shrink(files[i], 320, 0.75);
        const page = targets[i];
        await DB.putPhoto(book.id, page, full, thumb);
        const old = photos.get(page);
        if (old) { URL.revokeObjectURL(old.full); URL.revokeObjectURL(old.thumb); }
        photos.set(page, urlsFor({ full, thumb }));
        done++;
      } catch (err) {
        failed++;
        if (err && err.name === 'QuotaExceededError') { toast('Your phone is out of space for photos', 4000); break; }
      }
    }
    await saveBookInfo();
    if (!flip) render();
    if (failed && done) toast('Added ' + plural(done, 'photo') + ' (' + failed + ' couldn’t be read)', 3000);
    else if (failed) toast('Couldn’t read that photo', 3000);
    else if (files.length > 1) toast('Added ' + files.length + ' photos (pages ' + targets[0] + '–' + targets[targets.length - 1] + ')', 3000);
  }

  async function saveBookInfo() {
    book.count = photos.size;
    book.cover = photos.size ? Math.min(...photos.keys()) : null;
    book.updated = Date.now();
    await DB.putBook(book);
  }

  async function confirmDelete(page) {
    const ok = await modal({
      title: 'Delete this photo?',
      text: 'Page ' + page + ' will be empty again so you can add a new photo.',
      ok: 'Delete', danger: true,
    });
    if (!ok) return;
    await DB.deletePhoto(book.id, page);
    const old = photos.get(page);
    if (old) { URL.revokeObjectURL(old.full); URL.revokeObjectURL(old.thumb); }
    photos.delete(page);
    await saveBookInfo();
    render();
    toast('Photo deleted');
  }

  // ---------- full-screen photo with pinch zoom ----------
  const viewer = $('viewer'), viewerImg = $('viewerImg');
  const MAX_ZOOM = 6;
  let zoom = { s: 1, x: 0, y: 0 };
  const pointers = new Map();
  let gesture = null, moved = false, downAt = 0, lastTap = 0, tapTimer = null;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) || 1;
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  function applyZoom(smooth) {
    viewerImg.style.transition = smooth ? 'transform .22s ease-out' : 'none';
    viewerImg.style.transform = 'translate(' + zoom.x + 'px,' + zoom.y + 'px) scale(' + zoom.s + ')';
  }
  function resetZoom(smooth) { zoom = { s: 1, x: 0, y: 0 }; applyZoom(smooth); }
  // Keeps the zoomed photo covering the screen instead of sliding away
  function keepInView() {
    const w = viewerImg.offsetWidth * zoom.s, h = viewerImg.offsetHeight * zoom.s;
    const mx = Math.max(0, (w - viewer.clientWidth) / 2), my = Math.max(0, (h - viewer.clientHeight) / 2);
    zoom.x = Math.min(mx, Math.max(-mx, zoom.x));
    zoom.y = Math.min(my, Math.max(-my, zoom.y));
  }

  function openViewer(page) {
    const ph = photos.get(page);
    if (!ph) return;
    viewerImg.src = ph.full;
    $('viewerLabel').textContent = book.name + ' · page ' + page + '  ·  pinch to zoom';
    resetZoom(false);
    viewer.hidden = false;
  }
  function closeViewer() {
    clearTimeout(tapTimer);
    pointers.clear();
    gesture = null;
    viewer.hidden = true;
    resetZoom(false);
  }

  viewer.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#viewerClose')) return;
    e.preventDefault();
    try { viewer.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    pointers.set(e.pointerId, local(e));
    if (pointers.size === 1) {
      moved = false;
      downAt = performance.now();
      gesture = { type: 'pan', start: local(e), zx: zoom.x, zy: zoom.y };
    } else if (pointers.size === 2) {
      const [a, b] = pointers.values();
      gesture = { type: 'pinch', d0: dist(a, b), s0: zoom.s, m0: mid(a, b), zx: zoom.x, zy: zoom.y };
      moved = true;
    }
  });
  viewer.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, local(e));
    if (!gesture) return;
    if (gesture.type === 'pinch' && pointers.size >= 2) {
      const [a, b] = pointers.values();
      zoom.s = Math.min(MAX_ZOOM, Math.max(0.8, gesture.s0 * dist(a, b) / gesture.d0));
      const m = mid(a, b);
      zoom.x = gesture.zx + m.x - gesture.m0.x;
      zoom.y = gesture.zy + m.y - gesture.m0.y;
      applyZoom(false);
    } else if (gesture.type === 'pan' && pointers.size === 1) {
      const p = pointers.get(e.pointerId);
      const dx = p.x - gesture.start.x, dy = p.y - gesture.start.y;
      if (Math.hypot(dx, dy) > 8) moved = true;
      if (zoom.s > 1.01) {
        zoom.x = gesture.zx + dx;
        zoom.y = gesture.zy + dy;
        applyZoom(false);
      }
    }
  });
  function pointerEnd(e) {
    if (!pointers.has(e.pointerId)) return;
    const wasPinch = gesture && gesture.type === 'pinch';
    pointers.delete(e.pointerId);
    if (pointers.size === 1) {
      // one finger lifted from a pinch: carry on dragging with the other
      gesture = { type: 'pan', start: [...pointers.values()][0], zx: zoom.x, zy: zoom.y };
      return;
    }
    if (pointers.size > 0) return;
    const tap = !wasPinch && e.type !== 'pointercancel' && !moved && performance.now() - downAt < 350;
    gesture = null;
    if (zoom.s < 1.02) resetZoom(true);
    else { keepInView(); applyZoom(true); }
    if (!tap) return;
    // Double-tap zooms in or out; a single tap closes (when not zoomed in)
    const now = performance.now();
    clearTimeout(tapTimer);
    if (now - lastTap < 320) {
      lastTap = 0;
      if (zoom.s > 1.02) resetZoom(true);
      else { zoom.s = 2.5; applyZoom(true); }
      return;
    }
    lastTap = now;
    tapTimer = setTimeout(() => { if (zoom.s <= 1.02) closeViewer(); }, 330);
  }
  viewer.addEventListener('pointerup', pointerEnd);
  viewer.addEventListener('pointercancel', pointerEnd);
  $('viewerClose').addEventListener('click', closeViewer);
  // Stop Safari from zooming the whole page instead of the photo
  ['gesturestart', 'gesturechange'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault()));

  // ---------- jump to a page ----------
  function openGrid() {
    const list = $('gridList');
    list.replaceChildren();
    $('gridSub').textContent = plural(photos.size, 'photo');
    for (let p = 1; p <= book.pages; p++) {
      const tile = el('button', 'tile' + (Math.floor(p / 2) === spread ? ' here' : ''));
      const ph = photos.get(p);
      if (ph) {
        const img = el('img');
        img.src = ph.thumb;
        img.alt = '';
        img.loading = 'lazy';
        tile.append(img, el('span', 'n', String(p)));
      } else {
        tile.textContent = String(p);
      }
      tile.addEventListener('click', () => { spread = Math.floor(p / 2); $('grid').hidden = true; render(); });
      list.appendChild(tile);
    }
    $('grid').hidden = false;
    const here = list.querySelector('.here');
    if (here) here.scrollIntoView({ block: 'center' });
  }
  $('pagesBtn').addEventListener('click', openGrid);
  $('gridClose').addEventListener('click', () => { $('grid').hidden = true; });

  // ---------- buttons on the home and shelf screens ----------
  $('newBookBtn').addEventListener('click', newBook);
  $('shelfNew').addEventListener('click', newBook);
  $('savedBooksBtn').addEventListener('click', showShelf);
  $('shelfHome').addEventListener('click', showHome);
  $('readerBack').addEventListener('click', () => { clearPhotos(); book = null; showShelf(); });
  $('shareBtn').addEventListener('click', () => { if (book && !VIEW_ONLY) shareBook(book); });

  // ---------- sharing one book (view only for whoever gets the link) ----------
  async function shareBook(b) {
    if (!window.Share || !Share.configured()) {
      await modal({
        title: 'Sharing isn’t set up yet',
        text: 'Follow “Turning on sharing” in the README once, then try again.',
        ok: 'OK', cancel: 'Close',
      });
      return;
    }
    const items = await DB.listPhotos(b.id);
    if (!items.length) { toast('Add some photos before sharing'); return; }
    const ok = await modal({
      title: 'Share “' + b.name + '”?',
      text: 'This makes a link to a copy of this book as it is right now. Anyone with the link can flip through it, ' +
        'but can’t change it. Changes you make later won’t show up in their copy.',
      ok: 'Make link',
    });
    if (!ok) return;
    let id;
    try {
      const prepared = [];
      for (let i = 0; i < items.length; i++) {
        toast('Getting photo ' + (i + 1) + ' of ' + items.length + ' ready…', 60000);
        prepared.push({ page: items[i].page, blob: await shrink(items[i].full, 1200, 0.8) });
      }
      id = await Share.create(b, prepared, (n, total) => toast('Uploading photo ' + n + ' of ' + total + '…', 60000));
    } catch (err) {
      const msg = String((err && (err.code || err.message)) || '');
      toast(/permission/i.test(msg) ? 'Sharing isn’t switched on yet (Firebase rules)' : 'Couldn’t upload. Check your internet and try again.', 4000);
      return;
    }
    const link = location.origin + location.pathname + '?book=' + id;
    toast('Link ready!', 1500);
    const useShareSheet = await modal({ title: 'Your link is ready', text: link, ok: 'Share link', cancel: 'Copy link' });
    if (useShareSheet && navigator.share) {
      try { await navigator.share({ title: b.name, text: 'Flip through my book “' + b.name + '”', url: link }); } catch (e) { /* cancelled */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      toast('Link copied');
    } catch (e) {
      await modal({ title: 'Copy this link', text: link, ok: 'Done', cancel: 'Close' });
    }
  }

  // Opening a shared link: shows the frozen copy, view only
  async function openShared(id) {
    show('reader');
    clearPhotos();
    book = { id: 'shared', name: 'Loading…', pages: 2, count: 0, pendingPages: new Set() };
    render();
    try {
      const meta = await Share.meta(id);
      if (!meta) { book.name = 'This link doesn’t work'; render(); return; }
      const list = String(meta.list || '').split(',').filter(Boolean).map(Number);
      book = { id: 'shared', name: meta.name, pages: meta.pages, count: meta.count || list.length, pendingPages: new Set(list) };
      document.title = meta.name + ' · Inventory Book';
      render();
      // Photos arrive in the background, closest to the open pages first
      const queue = list.slice().sort((a, b) => Math.abs(a - 2 * spread) - Math.abs(b - 2 * spread));
      const worker = async () => {
        while (queue.length) {
          const page = queue.shift();
          try {
            const url = await Share.photo(id, page);
            if (url) photos.set(page, { full: url, thumb: url });
          } catch (e) { /* skip this photo */ }
          book.pendingPages.delete(page);
          if (!flip && Math.floor(page / 2) === spread) render();
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      if (!flip) render();
    } catch (e) {
      book.name = 'Couldn’t open this book';
      render();
      toast('Check your internet connection and reload', 5000);
    }
  }

  // ---------- start ----------
  layout();
  if (VIEW_ONLY) {
    document.body.classList.add('viewonly');
    openShared(SHARED_ID);
  } else {
    showHome().catch(() => toast('This browser can’t save books. Try Safari.', 5000));
  }
})();
