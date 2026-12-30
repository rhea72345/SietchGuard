import { initialState } from './data.js';
import { demoState } from './demo.js';
import { firebaseConfig } from './config.js';


const DEMO = Boolean(sessionStorage.getItem('demo'));
export const ONLINE = Boolean(firebaseConfig.projectId) && !DEMO;
const KEY = DEMO ? 'sietchguard-demo' : 'sietchguard-state';
let fs, ref;

if (ONLINE) {
  const V = 'https://www.gstatic.com/firebasejs/13.5.0';
  const { initializeApp } = await import(`${V}/firebase-app.js`);
  fs = await import(`${V}/firebase-firestore.js`);
  const db = fs.getFirestore(initializeApp(firebaseConfig));
  ref = fs.doc(db, 'jalkavach', 'state');
  if (!(await fs.getDoc(ref)).exists()) await fs.setDoc(ref, initialState());
}

function readLocal() {
  return JSON.parse(localStorage.getItem(KEY)) || (DEMO ? demoState() : initialState());
}

export function subscribe(callback) {
  if (ONLINE) {
    fs.onSnapshot(ref, snap => callback(snap.data()),
      error => alert('Database error: ' + error.message));
  } else {
    const run = () => callback(readLocal());
    window.addEventListener('storage', run);
    window.addEventListener('local-change', run);
    run();
  }
}

export async function update(change) {
  if (ONLINE) {
    await fs.runTransaction(fs.getFirestore(), async tx => {
      const state = (await tx.get(ref)).data();
      await change(state);
      tx.set(ref, state);
    });
  } else {
    const state = readLocal();
    await change(state);
    localStorage.setItem(KEY, JSON.stringify(state));
    window.dispatchEvent(new Event('local-change'));
  }
}

export async function reset() {
  await update(state => Object.assign(state, initialState()));
}
