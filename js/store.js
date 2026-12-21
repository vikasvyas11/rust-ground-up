// Progress lives in this browser's localStorage. Export/import moves it between devices.
const KEY = 'rust-ground-up:v1';

export const DEFAULT_SETTINGS = {
  theme: 'system',
  minutes: 20,
  days: [1, 2, 3, 4, 5], // 0 = Sunday ... 6 = Saturday
  startDate: '2026-12-21',
  countVideos: true,
  includeProjects: true,
  reviewShare: 0.15,
  sound: false,
};

const fresh = () => ({
  version: 1,
  settings: { ...DEFAULT_SETTINGS },
  activities: {},
  exercises: {},
  quiz: {},
  cards: {},
  projects: {},
  xp: 0,
  log: {},
  badges: {},
  customCards: {},
  lastBackup: null,
});

let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const s = JSON.parse(raw);
    const f = fresh();
    return { ...f, ...s, settings: { ...f.settings, ...(s.settings || {}) } };
  } catch {
    return fresh();
  }
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or private mode */ }
  listeners.forEach((fn) => fn(state));
}

export const get = () => state;
export const onChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));

export function update(fn) {
  fn(state);
  save();
}

export function todayKey(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function addXP(points, minutes = 0) {
  update((s) => {
    s.xp += points;
    const k = todayKey();
    const day = (s.log[k] ||= { xp: 0, min: 0 });
    day.xp += points;
    day.min += minutes;
  });
}

export function streak() {
  const s = state;
  let n = 0;
  const d = new Date();
  // Today counts if active; otherwise the streak can still be alive from yesterday.
  if (!s.log[todayKey(d)]) d.setDate(d.getDate() - 1);
  // Counts active study days; a scheduled day with no activity ends the streak,
  // rest days (not in your plan) are skipped over and do not break it.
  for (let i = 0; i < 400; i++) {
    const k = todayKey(d);
    const scheduled = s.settings.days.includes(d.getDay());
    if (s.log[k]) n++;
    else if (scheduled) break;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function exportProgress() {
  return JSON.stringify({ app: 'rust-ground-up', exportedAt: new Date().toISOString(), state }, null, 2);
}

export function importProgress(text) {
  const parsed = JSON.parse(text);
  if (parsed.app !== 'rust-ground-up' || !parsed.state) throw new Error('This is not a rust-ground-up progress file.');
  state = mergeStates(state, { ...fresh(), ...parsed.state });
  save();
}

/**
 * Combine progress from two devices without losing either: anything finished on
 * either side stays finished, cards keep the one reviewed more, XP keeps the larger total.
 */
export function mergeStates(a, b) {
  const out = { ...fresh(), ...a };
  const newer = (x, y) => ((x?.at || '') >= (y?.at || '') ? x : y);
  out.activities = { ...a.activities };
  for (const [k, v] of Object.entries(b.activities || {})) {
    const cur = out.activities[k];
    if (!cur) out.activities[k] = v;
    else {
      const clips = { ...(cur.clips || {}), ...(v.clips || {}) };
      out.activities[k] = { ...newer(cur, v), done: !!(cur.done || v.done), clips };
    }
  }
  out.exercises = { ...a.exercises };
  for (const [k, v] of Object.entries(b.exercises || {})) {
    const cur = out.exercises[k] || {};
    out.exercises[k] = { ...cur, ...v, passed: !!(cur.passed || v.passed), attempts: Math.max(cur.attempts || 0, v.attempts || 0), code: v.code ?? cur.code };
  }
  out.quiz = { ...b.quiz, ...a.quiz };
  out.cards = { ...a.cards };
  for (const [k, v] of Object.entries(b.cards || {})) {
    const cur = out.cards[k];
    out.cards[k] = !cur || (v.reviews || 0) > (cur.reviews || 0) ? v : cur;
  }
  out.projects = { ...a.projects };
  for (const [k, v] of Object.entries(b.projects || {})) {
    const steps = { ...(out.projects[k]?.steps || {}) };
    for (const [i, done] of Object.entries(v.steps || {})) steps[i] = !!(steps[i] || done);
    out.projects[k] = { steps };
  }
  out.log = { ...a.log };
  for (const [k, v] of Object.entries(b.log || {})) {
    const cur = out.log[k];
    out.log[k] = !cur || v.xp > cur.xp ? v : cur;
  }
  out.customCards = { ...(b.customCards || {}), ...(a.customCards || {}) };
  out.xp = Math.max(a.xp || 0, b.xp || 0);
  out.settings = { ...a.settings };
  return out;
}

// ----- sync link: the whole progress, compressed into the link's #fragment -----
// The fragment never leaves the browser (it is not sent to GitHub's servers).
const b64url = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export async function makeSyncCode() {
  const json = new TextEncoder().encode(JSON.stringify({ app: 'rust-ground-up', state }));
  if (typeof CompressionStream === 'undefined') return 'j' + b64url(json);
  return 'z' + b64url(await pipe(json, new CompressionStream('deflate-raw')));
}

export async function readSyncCode(code) {
  code = code.trim().replace(/^.*#\/sync\//, '');
  const kind = code[0], body = fromB64url(code.slice(1));
  const bytes = kind === 'z' ? await pipe(body, new DecompressionStream('deflate-raw')) : body;
  return new TextDecoder().decode(bytes);
}

export function markBackedUp() { update((s) => { s.lastBackup = new Date().toISOString(); }); }

/** Ask the browser not to clear this site's storage when space runs low. */
export async function persistStorage() {
  try { return navigator.storage?.persist ? await navigator.storage.persist() : false; } catch { return false; }
}

export function resetProgress() {
  const settings = state.settings;
  state = fresh();
  state.settings = settings;
  save();
}
