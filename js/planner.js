// Turns the curriculum into a day-by-day plan for a daily time budget.
// Pure functions, so they also run in Node for tests (tests/planner.test.mjs).

export function parseTime(t) {
  if (typeof t === 'number') return t;
  if (!t) return 0;
  return t.split(':').map(Number).reduce((acc, n) => acc * 60 + n, 0);
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const z = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${z(m)}:${z(s)}` : `${m}:${z(s)}`;
}

export function readMinutes(lesson) {
  const text = (lesson.body || '') + (lesson.python || '');
  const words = text.split(/\s+/).filter(Boolean).length;
  const codeBlocks = (text.match(/```/g) || []).length / 2;
  return Math.max(3, Math.round(words / 130 + codeBlocks * 0.75));
}

/** Every plannable activity in course order. */
export function buildActivities(modules, projects, settings) {
  const acts = [];
  for (const m of modules) {
    for (const l of m.lessons) {
      const base = { lessonId: l.id, moduleId: m.id, lessonTitle: l.title };
      const rm = readMinutes(l);
      acts.push({ ...base, id: `${l.id}:read`, kind: 'read', label: `Read: ${l.title}`, min: rm, splittable: rm > 12 });
      (l.videos || []).forEach((v, i) => {
        if (!v.core || !settings.countVideos) return;
        const s = parseTime(v.start), e = v.end ? parseTime(v.end) : s + (v.minutes || 15) * 60;
        acts.push({
          ...base, id: `${l.id}:video:${i}`, kind: 'video', label: `Watch: ${v.title}`,
          min: Math.ceil((e - s) / 60), splittable: true, video: { ...v, s, e },
        });
      });
      if (l.quiz?.length) acts.push({ ...base, id: `${l.id}:quiz`, kind: 'quiz', label: `Quiz: ${l.title}`, min: Math.max(2, Math.ceil(l.quiz.length * 0.8)) });
      (l.exercises || []).forEach((x) =>
        acts.push({ ...base, id: `${l.id}:ex:${x.id}`, kind: 'exercise', label: `Code: ${x.title}`, min: x.minutes || 8 })
      );
    }
    if (settings.includeProjects) {
      for (const p of projects.filter((p) => p.after === m.id && !p.optional)) {
        acts.push({
          id: `proj:${p.id}`, kind: 'project', moduleId: m.id, projectId: p.id,
          label: `Project: ${p.title}`, min: Math.round(p.hours * 60), splittable: true,
        });
      }
    }
  }
  return acts;
}

function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  const z = (x) => String(x).padStart(2, '0');
  return `${dt.getFullYear()}-${z(dt.getMonth() + 1)}-${z(dt.getDate())}`;
}
const weekday = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };

/**
 * Pack remaining activities into study days.
 * progress: { [activityId]: { done, progressMin } }
 */
export function schedule(acts, settings, progress = {}, fromDate) {
  const B = Math.max(5, settings.minutes);
  const days = [];
  const start = fromDate && fromDate > settings.startDate ? fromDate : settings.startDate;
  const studyDays = settings.days.length ? settings.days : [1, 2, 3, 4, 5];
  const queue = acts
    .filter((a) => !progress[a.id]?.done)
    .map((a) => ({ a, left: Math.max(1, a.min - (progress[a.id]?.progressMin || 0)), offset: (progress[a.id]?.progressMin || 0) }));

  let date = start, guard = 0, dayIndex = 0;
  const moduleFinish = {};
  while (queue.length && guard++ < 5000) {
    if (!studyDays.includes(weekday(date))) { date = addDays(date, 1); continue; }
    // From the second study day, keep part of the session for spaced review.
    const review = dayIndex > 0 && B >= 15 ? Math.max(2, Math.round(B * settings.reviewShare)) : 0;
    let cap = B - review;
    const items = [];
    while (queue.length && cap > 0) {
      const q = queue[0];
      if (q.left <= cap) {
        items.push(part(q, q.left));
        cap -= q.left; queue.shift();
        moduleFinish[q.a.moduleId] = date;
      } else if (q.a.splittable && cap >= 4) {
        items.push(part(q, cap));
        q.offset += cap; q.left -= cap; cap = 0;
      } else if (!items.length) {
        // Too big to split and nothing else today: it takes the whole day (and may run over).
        items.push({ ...part(q, q.left), over: q.left > cap });
        moduleFinish[q.a.moduleId] = date;
        queue.shift(); cap = 0;
      } else break;
    }
    days.push({ date, items, review, minutes: items.reduce((t, i) => t + i.minutes, 0) + review });
    dayIndex++;
    date = addDays(date, 1);
  }
  const total = acts.reduce((t, a) => t + a.min, 0);
  const left = queue.length ? null : days.length ? days[days.length - 1].date : start;
  return { days, finishDate: left, totalMinutes: total, moduleFinish };

  function part(q, minutes) {
    const out = { id: q.a.id, act: q.a, minutes };
    if (q.a.kind === 'video') {
      const from = q.a.video.s + q.offset * 60;
      const to = Math.min(q.a.video.e, from + minutes * 60);
      out.clip = { from, to };
    }
    if (q.a.splittable && (q.offset > 0 || minutes < q.left)) out.partial = { fromMin: q.offset, toMin: q.offset + minutes, of: q.a.min };
    return out;
  }
}

export function weeksBetween(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
  return Math.max(1, Math.ceil((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / (7 * 864e5)));
}
