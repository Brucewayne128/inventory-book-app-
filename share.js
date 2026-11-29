// Sharing: uploads a frozen copy of one book to Firebase Realtime Database.
// Anyone with the link can flip through the copy (view only). Setup is in the README.
(function () {
  'use strict';
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const cfg = window.FIREBASE_CONFIG || {};
  let ready = null;

  function configured() {
    return Boolean(cfg.apiKey) && !String(cfg.apiKey).startsWith('PASTE') &&
      Boolean(cfg.databaseURL) && !String(cfg.databaseURL).startsWith('PASTE');
  }

  function loadScript(file) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SDK + file;
      s.onload = resolve;
      s.onerror = () => reject(new Error('offline'));
      document.head.appendChild(s);
    });
  }

  function init() {
    if (!ready) {
      ready = loadScript('firebase-app-compat.js')
        .then(() => Promise.all([loadScript('firebase-auth-compat.js'), loadScript('firebase-database-compat.js')]))
        .then(() => { if (!firebase.apps.length) firebase.initializeApp(cfg); })
        .catch((e) => { ready = null; throw e; });
    }
    return ready;
  }

  async function signIn() {
    await init();
    const auth = firebase.auth();
    if (!auth.currentUser) await auth.signInAnonymously();
    return auth.currentUser.uid;
  }

  function randomId() {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  }

  function toBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  // items: [{ page, blob }] with the photos already made smaller
  async function create(book, items, onProgress) {
    const owner = await signIn();
    const id = randomId();
    const ref = firebase.database().ref('shares/' + id);
    const sorted = items.slice().sort((a, b) => a.page - b.page);
    const last = sorted[sorted.length - 1].page;
    const pages = Math.max(2, last + (last % 2)); // leave off empty pages at the end
    await ref.child('meta').set({
      owner, name: book.name, pages, count: sorted.length,
      list: sorted.map((i) => i.page).join(','), created: Date.now(),
    });
    for (let i = 0; i < sorted.length; i++) {
      onProgress(i + 1, sorted.length);
      await ref.child('p/' + sorted[i].page).set(await toBase64(sorted[i].blob));
    }
    await ref.child('done').set(true);
    return id;
  }

  async function meta(id) {
    await init();
    return (await firebase.database().ref('shares/' + id + '/meta').get()).val();
  }

  // Returns an object URL for one shared page, or null
  async function photo(id, page) {
    await init();
    const b64 = (await firebase.database().ref('shares/' + id + '/p/' + page).get()).val();
    if (!b64) return null;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
  }

  window.Share = { configured, create, meta, photo };
})();
