// Joins the generated course data with videos and reading lists, and derives flashcards.
import { MODULES as RAW, PROJECTS } from './curriculum.js';
import { fcc, VIDEOS, READING } from './sources.js';

function resolveVideos(spec) {
  if (!spec) return [];
  return spec.split(/,\s*(?=fcc:|v:)/).map((tok) => {
    tok = tok.trim();
    if (tok.startsWith('fcc:')) return fcc(tok.slice(4));
    if (tok.startsWith('v:')) {
      const v = VIDEOS[tok.slice(2)];
      if (!v) throw new Error(`Unknown video key ${tok}`);
      return { ...v };
    }
    throw new Error(`Bad video token ${tok}`);
  });
}

// Long chapters are cut into short clips (at most MAX_CLIP seconds each), played one at a time.
export const MAX_CLIP = 8 * 60;
const toSec = (t) => (typeof t === 'number' ? t : t.split(':').map(Number).reduce((a, n) => a * 60 + n, 0));
const fmt = (sec) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60; const z = (n) => String(n).padStart(2, '0'); return h ? `${h}:${z(m)}:${z(x)}` : `${m}:${z(x)}`; };
function splitClips(videos) {
  const out = [];
  for (const v of videos) {
    if (!v.end) { out.push(v); continue; }
    const s = toSec(v.start), e = toSec(v.end), len = e - s;
    const n = Math.max(1, Math.ceil(len / MAX_CLIP));
    if (n === 1) { out.push({ ...v, group: v.title, part: 1, parts: 1 }); continue; }
    for (let k = 0; k < n; k++) {
      const a = Math.round(s + (len * k) / n), b = Math.round(s + (len * (k + 1)) / n);
      out.push({ ...v, start: fmt(a), end: fmt(b), group: v.title, part: k + 1, parts: n });
    }
  }
  return out;
}

export const MODULES = RAW.map((m, mi) => ({
  ...m,
  index: mi,
  practice: (m.practice || []).map((k) => READING[k]).filter(Boolean),
  lessons: m.lessons.map((l, li) => {
    const videos = splitClips(resolveVideos(l.videoSpec));
    // One chapter can serve two lessons; only the first lesson counts it in the plan.
    const quizCards = (l.quiz || []).map((q) => ({
      id: `${q.id}:card`, front: q.q, back: `${q.options[q.answer]}${q.why ? `\n\n${q.why}` : ''}`,
    }));
    return { ...l, videos, moduleId: m.id, moduleIndex: mi, index: li, allCards: [...(l.cards || []), ...quizCards] };
  }),
}));

// When two lessons use the same chapter, give each lesson its own run of parts
// (first lesson gets the first parts, and so on) instead of repeating the chapter.
const users = new Map();
const keyOf = (v) => `${v.yt}#${v.group}`;
for (const m of MODULES) for (const l of m.lessons) for (const v of l.videos) {
  if (!v.group || !v.core) continue;
  const key = keyOf(v);
  if (!users.has(key)) users.set(key, []);
  const list = users.get(key);
  if (!list.includes(l)) list.push(l);
}
for (const [key, lessons] of users) {
  if (lessons.length < 2) continue;
  const parts = lessons[0].videos.filter((v) => keyOf(v) === key);
  const per = Math.ceil(parts.length / lessons.length);
  lessons.forEach((l, i) => {
    const mine = parts.slice(i * per, (i + 1) * per).map((v) => ({ ...v }));
    const at = Math.max(0, l.videos.findIndex((v) => keyOf(v) === key));
    const others = l.videos.filter((v) => keyOf(v) !== key);
    l.videos = [...others.slice(0, at), ...mine, ...others.slice(at)];
  });
}

export { PROJECTS };
export const LESSONS = MODULES.flatMap((m) => m.lessons);
export const LESSON_BY_ID = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]));
export const ALL_CARDS = LESSONS.flatMap((l) => l.allCards.map((c) => ({ ...c, lessonId: l.id, moduleId: l.moduleId })));
export const EXERCISES = LESSONS.flatMap((l) => l.exercises.map((x) => ({ ...x, lessonId: l.id })));
