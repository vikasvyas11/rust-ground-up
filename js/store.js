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
  state = { ...fresh(), ...parsed.state };
  save();
}

export function resetProgress() {
  const settings = state.settings;
  state = fresh();
  state.settings = settings;
  save();
}
