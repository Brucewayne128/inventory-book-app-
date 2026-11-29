// Inventory Book storage. Books and their photos are kept on this device (IndexedDB).
(function () {
  'use strict';
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open('inventory-book', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('books', { keyPath: 'id' });
        const photos = db.createObjectStore('photos', { keyPath: 'key' });
        photos.createIndex('book', 'book');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { dbp = null; reject(req.error); };
    });
    // Ask the phone to keep our data when space runs low
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
    return dbp;
  }

  // Runs one request in its own transaction and resolves with its result
  function run(store, mode, makeRequest) {
    return open().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = makeRequest(tx.objectStore(store));
      let result;
      req.onsuccess = () => { result = req.result; };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    }));
  }

  const keyOf = (bookId, page) => bookId + '|' + page;

  window.DB = {
    listBooks: () => run('books', 'readonly', (s) => s.getAll()),
    getBook: (id) => run('books', 'readonly', (s) => s.get(id)),
    putBook: (book) => run('books', 'readwrite', (s) => s.put(book)),
    listPhotos: (bookId) => run('photos', 'readonly', (s) => s.index('book').getAll(bookId)),
    getPhoto: (bookId, page) => run('photos', 'readonly', (s) => s.get(keyOf(bookId, page))),
    putPhoto: (bookId, page, full, thumb) => run('photos', 'readwrite', (s) =>
      s.put({ key: keyOf(bookId, page), book: bookId, page, full, thumb })),
    deletePhoto: (bookId, page) => run('photos', 'readwrite', (s) => s.delete(keyOf(bookId, page))),
    // Removes a book and every photo in it, in one transaction
    deleteBook: (bookId) => open().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(['books', 'photos'], 'readwrite');
      tx.objectStore('books').delete(bookId);
      const photos = tx.objectStore('photos');
      const keys = photos.index('book').getAllKeys(IDBKeyRange.only(bookId));
      keys.onsuccess = () => keys.result.forEach((k) => photos.delete(k));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    })),
  };
})();
