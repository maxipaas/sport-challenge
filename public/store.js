// Datenspeicher: Firestore, oder lokaler Demo-Speicher solange keine Config eingetragen ist.
import { firebaseConfig } from './config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';

export const isDemo = !firebaseConfig.apiKey;

export async function createStore() {
  return isDemo ? createLocalStore() : createFirestoreStore();
}

async function createFirestoreStore() {
  const { initializeApp } = await import(`${SDK}/firebase-app.js`);
  const {
    initializeFirestore, persistentLocalCache, collection, addDoc, deleteDoc, doc,
    onSnapshot, query, orderBy, serverTimestamp,
  } = await import(`${SDK}/firebase-firestore.js`);

  const app = initializeApp(firebaseConfig);
  const db = initializeFirestore(app, { localCache: persistentLocalCache() });
  const col = collection(db, 'workouts');

  return {
    subscribe(cb, onError) {
      const q = query(col, orderBy('createdAt', 'desc'));
      return onSnapshot(
        q,
        (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        onError,
      );
    },
    add(w) {
      return addDoc(col, { ...w, createdAt: serverTimestamp() });
    },
    remove(id) {
      return deleteDoc(doc(db, 'workouts', id));
    },
  };
}

function createLocalStore() {
  const KEY = 'demo-workouts';
  const listeners = new Set();
  const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  };
  const write = (list) => {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {}
    listeners.forEach((cb) => cb(read()));
  };
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) listeners.forEach((cb) => cb(read()));
  });

  return {
    subscribe(cb) {
      listeners.add(cb);
      cb(read());
      return () => listeners.delete(cb);
    },
    async add(w) {
      const id = Math.random().toString(36).slice(2);
      write([{ id, ...w, createdAt: Date.now() }, ...read()]);
    },
    async remove(id) {
      write(read().filter((w) => w.id !== id));
    },
  };
}
