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

export const MODULES = RAW.map((m, mi) => ({
  ...m,
  index: mi,
  practice: (m.practice || []).map((k) => READING[k]).filter(Boolean),
  lessons: m.lessons.map((l, li) => {
    const videos = resolveVideos(l.videoSpec);
    // One chapter can serve two lessons; only the first lesson counts it in the plan.
    const quizCards = (l.quiz || []).map((q) => ({
      id: `${q.id}:card`, front: q.q, back: `${q.options[q.answer]}${q.why ? `\n\n${q.why}` : ''}`,
    }));
    return { ...l, videos, moduleId: m.id, moduleIndex: mi, index: li, allCards: [...(l.cards || []), ...quizCards] };
  }),
}));

// Avoid planning the same clip twice when two lessons share a chapter.
const seenClips = new Set();
for (const m of MODULES) for (const l of m.lessons) for (const v of l.videos) {
  if (!v.core) continue;
  const key = `${v.yt}@${v.start}`;
  if (seenClips.has(key)) v.core = false, v.repeat = true;
  else seenClips.add(key);
}

export { PROJECTS };
export const LESSONS = MODULES.flatMap((m) => m.lessons);
export const LESSON_BY_ID = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]));
export const ALL_CARDS = LESSONS.flatMap((l) => l.allCards.map((c) => ({ ...c, lessonId: l.id, moduleId: l.moduleId })));
export const EXERCISES = LESSONS.flatMap((l) => l.exercises.map((x) => ({ ...x, lessonId: l.id })));
