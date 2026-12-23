// Optional accounts: an email or a username, plus a password, with progress synced through Firebase
// (Auth for sign-in, Firestore for one progress document per account).
// Nothing here runs until js/firebase-config.js holds a real config, so the app
// keeps working exactly as before without it.
import { firebaseConfig, USERNAME_DOMAIN, FIREBASE_VERSION } from './firebase-config.js';
import { get, update, onChange, mergeStates } from './store.js';

export const enabled = !!firebaseConfig.apiKey && !/^PASTE/i.test(firebaseConfig.apiKey);

export const USERNAME_RULE = /^[a-z0-9_-]{3,24}$/;
const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 8;
export const MAX_NAME = 40;
const DIRTY_KEY = 'rust-ground-up:sync-dirty';
const MAX_DOC_CHARS = 900_000; // a Firestore document holds up to about 1 MB

let fb = null;          // loaded SDK pieces
let user = null;        // Firebase user, or null when signed out
let ready = !enabled;   // true once we know whether someone is signed in
let status = { state: 'idle', at: null, error: '' };
let applying = false;   // true while we write merged progress into the store
let timer = null;
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn(account()));
export const onAccountChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));

export function account() {
  return { enabled, ready, signedIn: !!user, username: user ? displayName(user) : '', name: user?.displayName || '', kind: user ? kindOf(user) : '', status: { ...status } };
}

// Username accounts sign in to Firebase with a private address on USERNAME_DOMAIN that is never mailed.
const isUsernameEmail = (email) => String(email || '').toLowerCase().endsWith(`@${USERNAME_DOMAIN}`);
const kindOf = (u) => (isUsernameEmail(u.email) ? 'username' : 'email');
const displayName = (u) => (kindOf(u) === 'username' ? u.email.split('@')[0] : u.email || '');
export const normaliseUsername = (name) => String(name || '').trim().toLowerCase();
/** An email signs in as itself; anything without @ is a username. */
export const isEmail = (id) => String(id || '').includes('@');
const emailFor = (id) => (isEmail(id) ? String(id).trim().toLowerCase() : `${normaliseUsername(id)}@${USERNAME_DOMAIN}`);

const setDirty = (v) => { try { v ? localStorage.setItem(DIRTY_KEY, '1') : localStorage.removeItem(DIRTY_KEY); } catch {} };
const isDirty = () => { try { return localStorage.getItem(DIRTY_KEY) === '1'; } catch { return false; } };

async function load() {
  if (fb) return fb;
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
  const [app, auth, store] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-auth.js`),
    import(`${base}/firebase-firestore.js`),
  ]);
  const a = app.initializeApp(firebaseConfig);
  fb = { auth, store, authInst: auth.getAuth(a), db: store.getFirestore(a) };
  return fb;
}

/** Start listening for sign-in state. Safe to call when accounts are off. */
export async function initAccount() {
  if (!enabled) return;
  try {
    const { auth, authInst } = await load();
    auth.onAuthStateChanged(authInst, (u) => {
      user = u; ready = true;
      status = { state: u ? 'syncing' : 'idle', at: null, error: '' };
      emit();
      if (u) syncNow();
    });
  } catch {
    ready = true;
    status = { state: 'error', at: null, error: 'Could not reach the account service. Your progress is still saved in this browser.' };
    emit();
  }
  // Any local change gets pushed a few seconds later.
  onChange(() => {
    if (applying || !user) return;
    setDirty(true);
    clearTimeout(timer);
    timer = setTimeout(syncNow, 4000);
  });
  document.addEventListener('visibilitychange', () => { if (user && (document.visibilityState === 'visible' || isDirty())) syncNow(); });
  window.addEventListener('online', () => { if (user) syncNow(); });
}

export function checkUsername(name) {
  const n = normaliseUsername(name);
  if (!USERNAME_RULE.test(n)) return 'Usernames are 3 to 24 characters: letters, numbers, _ and - only.';
  return '';
}

export function checkEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!EMAIL_RULE.test(e) || isUsernameEmail(e)) return 'Enter a full email address, like name@example.com.';
  return '';
}

/** Check a sign-up or sign-in name: an email if it has @, otherwise a username. */
export const checkId = (id) => (isEmail(id) ? checkEmail(id) : checkUsername(id));

const MESSAGES = {
  'auth/email-already-in-use': 'That email or username already has an account. Sign in instead, or pick another.',
  'auth/invalid-credential': 'Those details do not match an account. Check the email or username and the password.',
  'auth/wrong-password': 'Those details do not match an account. Check the email or username and the password.',
  'auth/user-not-found': 'Those details do not match an account. Check the email or username and the password.',
  'auth/invalid-email': 'That email or username is not valid.',
  'auth/missing-email': 'Enter the email address you signed up with.',
  'auth/weak-password': `Use a password of at least ${MIN_PASSWORD} characters.`,
  'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No connection to the account service. Check your internet and try again.',
  'auth/operation-not-allowed': 'Accounts are not switched on for this site yet.',
  'auth/user-disabled': 'This account has been switched off.',
};
const friendly = (err) => MESSAGES[err?.code] || 'Something went wrong. Please try again.';

/** Tidy a display name: single spaces, no control characters, at most MAX_NAME characters. */
export const cleanName = (n) => String(n || '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);

/** Set or clear the name shown for this account. It lives on the Firebase account, so every device sees it. */
export async function setName(name) {
  if (!user) throw new Error('Sign in first.');
  const { auth } = await load();
  try { await auth.updateProfile(user, { displayName: cleanName(name) || null }); }
  catch (err) { throw new Error(friendly(err)); }
  emit();
}

export async function signUp(name, password, displayName = '') {
  const bad = checkId(name);
  if (bad) throw new Error(bad);
  if (String(password).length < MIN_PASSWORD) throw new Error(`Use a password of at least ${MIN_PASSWORD} characters.`);
  const { auth, authInst } = await load();
  let cred;
  try { cred = await auth.createUserWithEmailAndPassword(authInst, emailFor(name), password); }
  catch (err) { throw new Error(friendly(err)); }
  const n = cleanName(displayName);
  if (n) { try { await auth.updateProfile(cred.user, { displayName: n }); emit(); } catch { /* the name can be added later in Settings */ } }
}

export async function signIn(name, password) {
  if (checkId(name)) throw new Error(MESSAGES['auth/invalid-credential']);
  const { auth, authInst } = await load();
  try { await auth.signInWithEmailAndPassword(authInst, emailFor(name), password); }
  catch (err) { throw new Error(friendly(err)); }
}

/** Email accounts only: Firebase emails a reset link from its own address (free plan, no email service). */
export async function resetPassword(email) {
  const bad = checkEmail(email);
  if (bad) throw new Error(isEmail(email) ? bad : 'Username accounts cannot reset a password. Only accounts made with an email can.');
  const { auth, authInst } = await load();
  try { await auth.sendPasswordResetEmail(authInst, String(email).trim().toLowerCase()); }
  catch (err) { if (err?.code !== 'auth/user-not-found') throw new Error(friendly(err)); }
}

export async function signOutAccount() {
  if (!fb) return;
  if (user && isDirty()) { try { await syncNow(); } catch {} }
  clearTimeout(timer);
  await fb.auth.signOut(fb.authInst);
  setDirty(false);
}

// ----- sync -----
let running = null, again = false;

/** Pull the account's copy, merge it with this device, then save the result to both. */
export function syncNow() {
  if (!user) return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => {
    do {
      again = false;
      await syncOnce();
    } while (again && user);
  })().finally(() => { running = null; });
  return running;
}

async function syncOnce() {
  const { store, db } = await load();
  const u = user;
  if (!u) return;
  status = { ...status, state: 'syncing', error: '' }; emit();
  try {
    const ref = store.doc(db, 'progress', u.uid);
    const snap = await store.getDoc(ref);
    const local = get();
    const dirty = isDirty();
    let merged = local, remoteText = '';
    if (snap.exists()) {
      remoteText = snap.data().data || '';
      const remote = JSON.parse(remoteText || '{}');
      merged = mergeStates(local, remote);
      // Plan settings follow the most recent edit: this device's if it changed something since the last sync.
      merged.settings = dirty ? local.settings : { ...local.settings, ...(remote.settings || {}) };
      merged.lastBackup = [local.lastBackup, remote.lastBackup].filter(Boolean).sort().pop() || null;
    }
    if (user !== u) return; // signed out meanwhile
    const mergedText = JSON.stringify(merged);
    if (mergedText !== JSON.stringify(local)) {
      applying = true;
      try { update((s) => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, merged); }); }
      finally { applying = false; }
    }
    let upload = mergedText;
    if (upload.length > MAX_DOC_CHARS) upload = JSON.stringify(slim(merged));
    if (upload !== remoteText) {
      const who = kindOf(u) === 'username' ? { username: displayName(u) } : {};
      await store.setDoc(ref, { app: 'rust-ground-up', v: 1, kind: kindOf(u), ...who, data: upload, updatedAt: store.serverTimestamp() });
    }
    setDirty(false);
    status = { state: 'synced', at: new Date().toISOString(), error: '' };
  } catch (err) {
    status = { ...status, state: 'error', error: err?.code === 'permission-denied' ? 'The account service refused to save. The site owner needs to check its security rules.' : 'Could not sync just now. Your progress is safe in this browser and will sync next time.' };
  }
  emit();
}

// Very large progress: leave out saved exercise code (results and scores are kept).
function slim(state) {
  const exercises = {};
  for (const [k, v] of Object.entries(state.exercises || {})) { const { code, ...rest } = v; exercises[k] = rest; }
  return { ...state, exercises };
}
