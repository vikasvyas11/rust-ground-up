import { MODULES, PROJECTS, LESSONS, LESSON_BY_ID, ALL_CARDS, EXERCISES } from './content/index.js';
import { RESEARCH, JOBS, PRIOR_ART, VIDEOS, FCC_CHAPTERS, READING } from './content/sources.js';
import { get, update, onChange, todayKey, streak, exportProgress, importProgress, resetProgress, addXP, makeSyncCode, readSyncCode, mergeStates, markBackedUp, persistStorage } from './store.js';
import { buildActivities, schedule, fmtTime } from './planner.js';
import { dueCards, grade, deckStats, INTERVALS } from './srs.js';
import { renderLesson, lessonProgress, actDone, markAct, wireCopy } from './lesson.js';
import { gymView, practiceTotals, nextProblems, LEVELS, TYPES } from './gym.js';
import { renderMarkdown } from './md.js';
import { mountClip } from './clip.js';
import { createEditor } from './editor.js';
import { runRust, playgroundUrl } from './runner.js';
import { confetti, toast, floatXP } from './fx.js';
import { enabled as accountsOn, account, initAccount, onAccountChange, signUp, signIn, signOutAccount, syncNow, resetPassword, setName, cleanName, MAX_NAME, checkId, isEmail, normaliseUsername, MIN_PASSWORD } from './account.js';
import { esc, ytEmbed, ytLink, fmtDate, fmtMin, ring, toSec } from './ui.js';

const $ = (sel, el = document) => el.querySelector(sel);
const view = $('#view');

// ---------- theme ----------
function applyTheme() {
  const t = get().settings.theme;
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('#theme-toggle').textContent = dark ? '☀️' : '🌙';
  $('#theme-toggle').title = dark ? 'Switch to light mode' : 'Switch to dark mode';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
// Hide or show the sidebar on wide screens; the choice is remembered on this device.
const NAV_KEY = 'rust-ground-up:nav-hidden';
const setNav = (hidden) => {
  document.body.classList.toggle('nav-hidden', hidden);
  const b = $('#nav-toggle');
  if (b) { b.setAttribute('aria-label', hidden ? 'Show the sidebar' : 'Hide the sidebar'); b.setAttribute('aria-pressed', String(hidden)); }
  try { localStorage.setItem(NAV_KEY, hidden ? '1' : ''); } catch {}
};
setNav((() => { try { return localStorage.getItem(NAV_KEY) === '1'; } catch { return false; } })());
$('#nav-toggle')?.addEventListener('click', () => setNav(!document.body.classList.contains('nav-hidden')));

$('#theme-toggle').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme === 'dark';
  update((s) => { s.settings.theme = dark ? 'light' : 'dark'; });
  applyTheme();
});

// ---------- derived data ----------
function plan() {
  const s = get();
  const today = todayKey();
  const acts = buildActivities(MODULES, PROJECTS, s.settings);
  const progress = {};
  for (const a of acts) {
    if (a.kind === 'project') {
      const p = PROJECTS.find((x) => x.id === a.projectId);
      const st = s.projects[a.projectId]?.steps || {};
      const frac = p.steps.length ? Object.values(st).filter(Boolean).length / p.steps.length : 0;
      progress[a.id] = { done: frac >= 1, progressMin: Math.floor(a.min * frac) };
    } else if (s.activities[a.id]) {
      // Work finished today stays on today's plan (shown ticked) instead of pulling new work in.
      const st = s.activities[a.id];
      const before = Object.entries(st.clips || {}).filter(([d]) => d < today).reduce((t, [, m]) => t + m, 0);
      progress[a.id] = { done: !!st.done && st.at < today, progressMin: before };
    }
  }
  return { acts, result: schedule(acts, s.settings, progress, today), progress };
}

function level(xp) {
  // Each level needs a little more XP than the last.
  let lvl = 1, need = 100, left = xp;
  while (left >= need) { left -= need; lvl++; need = Math.round(need * 1.15); }
  return { lvl, into: left, need };
}

function moduleProgress(m) {
  let d = 0, t = 0;
  for (const l of m.lessons) { const p = lessonProgress(l); d += p.done; t += p.total; }
  return t ? d / t : 0;
}

function nextLesson() {
  return LESSONS.find((l) => !lessonProgress(l).complete) || LESSONS[LESSONS.length - 1];
}

function updateChrome() {
  const s = get();
  const lv = level(s.xp);
  $('#hud-xp').textContent = `${s.xp} XP`;
  $('#hud-level').textContent = `Lv ${lv.lvl}`;
  $('#hud-streak').textContent = `🔥 ${streak()}`;
  const due = deckStats(allCards()).due;
  const badge = $('#review-badge');
  badge.textContent = due; badge.hidden = !due;
}

// ---------- views ----------
const routes = {
  '': dashboard,
  learn: learnView,
  lesson: (id) => renderLesson(view, id),
  today: todayView,
  plan: planView,
  review: reviewView,
  projects: projectsView,
  project: projectView,
  career: careerView,
  science: scienceView,
  play: playView,
  sources: sourcesView,
  settings: settingsView,
  sync: syncView,
  practice: (mid, xid) => gymView(view, mid, xid),
};

function route() {
  const [path, anchor] = location.hash.slice(1).split('#');
  const [, name = '', arg, arg2] = (path || '/').split('/');
  const fn = routes[name] || dashboard;
  document.querySelectorAll('.nav a, .tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.route === name || (name === 'lesson' && a.dataset.route === 'learn') || (name === 'project' && a.dataset.route === 'projects')));
  view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
  fn(arg ? decodeURIComponent(arg) : undefined, arg2 ? decodeURIComponent(arg2) : undefined);
  wireCopy(view);
  if (anchor) setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  else window.scrollTo({ top: 0 });
  updateChrome();
}
window.addEventListener('hashchange', route);

function dashboard() {
  const s = get();
  const { result } = plan();
  const today = todayKey();
  const todayPlan = result.days.find((d) => d.date === today);
  const upcoming = result.days.find((d) => d.date >= today);
  const lv = level(s.xp);
  const stats = deckStats(allCards());
  const doneLessons = LESSONS.filter((l) => lessonProgress(l).complete).length;
  const passed = EXERCISES.filter((x) => s.exercises[x.id]?.passed).length;
  const graded = EXERCISES.filter((x) => x.kind !== 'demo').length;
  const nl = nextLesson();
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  view.innerHTML = `
  <section class="hero card">
    <div>
      <div class="eyebrow">${hello} 👋</div>
      <h1>${doneLessons ? 'Welcome back to Rust.' : 'Learn Rust from the ground up.'}</h1>
      <p class="muted">${doneLessons ? `You have finished ${doneLessons} of ${LESSONS.length} lessons.` : `${LESSONS.length} lessons, ${graded} lesson exercises and ${practiceTotals()} practice problems checked by the real Rust compiler, and ${PROJECTS.length} portfolio projects. Plan: ${s.settings.minutes} minutes a day.`}</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg" href="#/today">${todayPlan ? "Start today's session" : 'Open my next session'} →</a>
        <a class="btn btn-ghost" href="#/lesson/${nl.id}">Continue: ${esc(nl.title)}</a>
      </div>
    </div>
    <div class="hero-crab" aria-hidden="true">🦀</div>
  </section>

  ${s.xp > 0 && (!s.lastBackup || Date.now() - Date.parse(s.lastBackup) > 7 * 864e5) ? `<a class="card nudge" href="#/settings#progress">💾 Your progress is saved in this browser. <strong>Make a sync link</strong> to carry it to your phone or laptop.</a>` : ''}
  <section class="stats-row">
    <div class="stat card"><div class="stat-num">🔥 ${streak()}</div><div class="stat-label">day streak</div></div>
    <div class="stat card"><div class="stat-num">Lv ${lv.lvl}</div><div class="stat-label">${s.xp} XP</div><div class="bar"><div class="fill" style="width:${(lv.into / lv.need) * 100}%"></div></div></div>
    <div class="stat card"><div class="stat-num">${passed}/${graded}</div><div class="stat-label">exercises passed</div></div>
    <a class="stat card link" href="#/review"><div class="stat-num">${stats.due}</div><div class="stat-label">cards due for review</div></a>
  </section>

  <section class="grid-2">
    <div class="card">
      <div class="card-head"><h2>${todayPlan ? 'Today' : upcoming ? `Next session · ${fmtDate(upcoming.date)}` : 'Plan'}</h2><a class="small" href="#/plan">Adjust plan</a></div>
      ${upcoming ? sessionList(todayPlan || upcoming, true) : '<p>Everything in your plan is done. 🎉</p>'}
      <p class="muted small">Estimated finish: <strong>${result.finishDate ? fmtDate(result.finishDate, { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</strong> at ${s.settings.minutes} min × ${s.settings.days.length} days a week.</p>
    </div>
    <div class="card">
      <div class="card-head"><h2>Activity</h2><span class="muted small">last 20 weeks</span></div>
      ${heatmap()}
    </div>
  </section>

  <section class="card">
    <div class="card-head"><h2>Your path</h2><a class="small" href="#/learn">All modules</a></div>
    <div class="path">${MODULES.map((m) => {
      const p = moduleProgress(m);
      return `<a class="path-node ${p >= 1 ? 'done' : p > 0 ? 'started' : ''}" href="#/learn#${m.id}" title="${esc(m.title)}">${ring(p, 52, 5, m.icon || m.index)}<span>${m.index}. ${esc(m.title)}</span></a>`;
    }).join('')}</div>
  </section>`;
}

function sessionList(day, compact = false) {
  const items = day.items.map((i) => {
    const icon = { read: '📖', video: '🎬', quiz: '❓', exercise: '⌨️', project: '🏗️' }[i.act.kind];
    const href = i.act.kind === 'project' ? `#/project/${i.act.projectId}` : `#/lesson/${i.act.lessonId}`;
    const sub = i.clip ? `clip ${fmtTime(i.clip.from)} → ${fmtTime(i.clip.to)}` : i.partial ? `part: ${i.partial.fromMin}–${i.partial.toMin} of ${i.partial.of} min` : '';
    const done = actDone(i.id);
    return `<li class="session-item ${done ? 'done' : ''}"><a href="${href}"><span class="si-icon">${icon}</span><span class="si-text">${esc(i.act.label)}${sub ? `<small>${sub}</small>` : ''}</span><span class="si-min">${i.minutes}′</span></a></li>`;
  });
  if (day.review) items.push(`<li class="session-item"><a href="#/review"><span class="si-icon">🔁</span><span class="si-text">Spaced review (mixed topics)</span><span class="si-min">${day.review}′</span></a></li>`);
  return `<ul class="session ${compact ? 'compact' : ''}">${items.join('')}</ul>`;
}

function heatmap() {
  const s = get();
  const weeks = 20, cells = [];
  const end = new Date(); const start = new Date(end); start.setDate(end.getDate() - weeks * 7 + 1);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // align to Monday
  const max = Math.max(1, ...Object.values(s.log).map((d) => d.xp));
  for (let d = new Date(start), i = 0; d <= end; d.setDate(d.getDate() + 1), i++) {
    const k = todayKey(d); const v = s.log[k]?.xp || 0;
    const lvl = v ? Math.min(4, 1 + Math.floor((v / max) * 3.99)) : 0;
    const col = Math.floor(i / 7), row = i % 7;
    cells.push(`<rect x="${col * 14}" y="${row * 14}" width="11" height="11" rx="3" class="hm hm-${lvl}"><title>${fmtDate(k)}: ${v} XP</title></rect>`);
  }
  return `<svg class="heatmap" viewBox="0 0 ${(weeks + 1) * 14} ${7 * 14}" role="img" aria-label="Daily activity">${cells.join('')}</svg>
    <div class="hm-legend small muted">Less <span class="hm-key hm-0"></span><span class="hm-key hm-1"></span><span class="hm-key hm-2"></span><span class="hm-key hm-3"></span><span class="hm-key hm-4"></span> More</div>`;
}

function learnView() {
  view.innerHTML = `<header class="page-head"><h1>The course</h1><p class="muted">Seventeen modules, from "what is a program" to Python extensions in Rust. Each lesson: a guess, a short read, a video clip, a quiz and a coding exercise checked by the compiler.</p></header>
  <div class="modules">${MODULES.map((m) => {
    const p = moduleProgress(m);
    const projs = PROJECTS.filter((x) => x.after === m.id);
    return `<section class="card module" id="${m.id}">
      <div class="module-head">${ring(p, 56, 6, m.icon || m.index)}<div><div class="eyebrow">Module ${m.index}</div><h2>${esc(m.title)}</h2><p class="muted">${esc(m.summary)}</p></div></div>
      <ol class="lesson-list">${m.lessons.map((l) => {
        const lp = lessonProgress(l);
        return `<li class="${lp.complete ? 'done' : lp.done ? 'started' : ''}"><a href="#/lesson/${l.id}"><span class="dot"></span><span>${esc(l.title)}</span><span class="muted small">${lp.done}/${lp.total}</span></a></li>`;
      }).join('')}</ol>
      ${projs.map((pj) => `<a class="proj-chip" href="#/project/${pj.id}">🏗️ Project: ${esc(pj.title)} · ${pj.hours} h</a>`).join('')}
      <details class="skills-mini"><summary>💼 Job-ready skills</summary><ul>${m.skills.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></details>
    </section>`;
  }).join('')}</div>`;
}

function todayView() {
  const { result } = plan();
  const today = todayKey();
  const day = result.days.find((d) => d.date === today) || result.days.find((d) => d.date > today);
  if (!day) { view.innerHTML = '<div class="card empty">Your plan is complete. Pick a project or review cards. 🎉</div>'; return; }
  const isToday = day.date === today;
  view.innerHTML = `<header class="page-head"><div class="eyebrow">${isToday ? 'Today' : 'Next study day'} · ${fmtDate(day.date, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    <h1>${day.minutes}-minute session</h1>
    <p class="muted">${isToday ? 'Work top to bottom. Each item opens the right place in the lesson.' : 'Today is a rest day in your plan. You can still get ahead: this is your next session.'}</p></header>
    <div class="today-list">${day.items.map((i) => todayItem(i)).join('')}
    ${day.review ? `<a class="card today-item" href="#/review"><span class="si-icon">🔁</span><div><strong>Spaced review · ${day.review} min</strong><p class="muted small">Mixed cards from everything you have finished. Mixing topics feels harder and works better.</p></div></a>` : ''}
    </div>
    <section class="card" data-gym-next><h2>🏋️ Extra practice (optional)</h2><p class="muted small">Finding problems at your level…</p></section>
    <p class="muted small">Tip: decide now when you will do tomorrow's session ("after breakfast at my desk"). Planning when and where roughly doubles follow-through in studies of implementation intentions.</p>`;
  nextProblems(3).then((next) => {
    const box = view.querySelector('[data-gym-next]');
    if (!box) return;
    box.innerHTML = `<h2>🏋️ Extra practice (optional)</h2><p class="muted small">If you have time left, try these. They match the lessons you have finished, easiest first.</p>
      ${next.length ? `<div class="gym-list">${next.map(({ x, l }) => `<a class="gym-row" href="#/practice/${l.moduleId}/${x.id}"><span class="gym-check"></span><span class="lvl lvl-${x.level}">${'●'.repeat(x.level)}${'○'.repeat(5 - x.level)}</span><span class="gym-title">${esc(x.title)}</span><span class="type-badge type-${x.type}">${TYPES[x.type].icon} ${TYPES[x.type].label}</span><span class="muted small gym-min">${x.minutes} min</span></a>`).join('')}</div>` : '<p class="muted">All caught up. <a href="#/practice">Browse the practice gym</a></p>'}`;
  }).catch(() => {});
  view.querySelectorAll('[data-today-clip]').forEach((f) =>
    f.querySelector('.video-poster').addEventListener('click', () =>
      mountClip(f, { yt: f.dataset.yt, from: +f.dataset.from, to: +f.dataset.to, autoplay: true })
    )
  );
  view.querySelectorAll('[data-clip-done]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset.clipDone, min = +b.dataset.min;
      update((s) => { const a = (s.activities[id] ||= {}); (a.clips ||= {})[todayKey()] = min; if (b.dataset.last === '1') { a.done = true; a.at = todayKey(); } });
      addXP(15, min); floatXP(b, '+15 XP'); confetti(b);
      b.textContent = '✓ Done'; b.disabled = true;
    })
  );
}

function todayItem(i) {
  const a = i.act;
  const icon = { read: '📖', video: '🎬', quiz: '❓', exercise: '⌨️', project: '🏗️' }[a.kind];
  const href = a.kind === 'project' ? `#/project/${a.projectId}` : `#/lesson/${a.lessonId}`;
  if (a.kind === 'video' && i.clip) {
    const v = a.video;
    const last = Math.abs(i.clip.to - v.e) < 1 ? 1 : 0;
    const doneToday = !!get().activities[i.id]?.clips?.[todayKey()] || actDone(i.id);
    return `<div class="card today-item video-today">
      <div class="video-frame" data-today-clip data-yt="${v.yt}" data-from="${i.clip.from}" data-to="${i.clip.to}"><button class="video-poster" style="background-image:url(https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg)"><span class="play">▶</span><span class="clip-badge">${fmtTime(i.clip.to - i.clip.from)} clip</span></button></div>
      <div><strong>${icon} ${esc(a.label)}</strong>
      <p class="muted small">by ${esc(v.creator)} · today's clip ${fmtTime(i.clip.from)} → ${fmtTime(i.clip.to)} (${i.minutes} min). <a href="${ytLink(v, i.clip.from)}" target="_blank" rel="noopener">Open on YouTube ↗</a></p>
      <button class="btn btn-secondary btn-sm" data-clip-done="${i.id}" data-min="${i.minutes}" data-last="${last}" ${doneToday ? 'disabled' : ''}>${doneToday ? '✓ Done' : "I've watched today's clip"}</button></div>
    </div>`;
  }
  return `<a class="card today-item ${actDone(i.id) ? 'done' : ''}" href="${href}"><span class="si-icon">${icon}</span><div><strong>${esc(a.label)}</strong><p class="muted small">${a.lessonTitle ? esc(a.lessonTitle) + ' · ' : ''}${i.minutes} min${i.partial ? ` (part ${i.partial.fromMin}–${i.partial.toMin} of ${i.partial.of})` : ''}</p></div><span class="go">→</span></a>`;
}

const MINUTE_STOPS = [10, 20, 30, 60, 120];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function planView() {
  const s = get();
  const { acts, result } = plan();
  const stopIdx = Math.max(0, MINUTE_STOPS.indexOf(s.settings.minutes));
  const totalMin = acts.reduce((t, a) => t + a.min, 0);
  const weeks = groupWeeks(result.days);
  const today = todayKey();

  view.innerHTML = `<header class="page-head"><h1>Weekly planner</h1><p class="muted">Set your daily time and days; the whole course re-plans instantly. Long videos and projects are cut into day-sized pieces with exact start and stop times.</p></header>
  <section class="card plan-controls">
    <label class="slider-label">Time per study day: <strong id="min-label">${s.settings.minutes} min</strong></label>
    <input type="range" min="0" max="${MINUTE_STOPS.length - 1}" step="1" value="${stopIdx}" id="min-slider" list="min-ticks" aria-label="Minutes per day">
    <div class="ticks">${MINUTE_STOPS.map((m) => `<span>${m < 60 ? m + 'm' : m / 60 + 'h'}</span>`).join('')}</div>
    <div class="day-picks" role="group" aria-label="Study days">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button class="day-pick ${s.settings.days.includes(d) ? 'on' : ''}" data-day="${d}">${DAY_NAMES[d]}</button>`).join('')}</div>
    <div class="plan-toggles">
      <label><input type="date" id="start-date" value="${s.settings.startDate}"> Start date</label>
      <label class="switch"><input type="checkbox" id="count-videos" ${s.settings.countVideos ? 'checked' : ''}><span></span> Include video clips</label>
      <label class="switch"><input type="checkbox" id="include-projects" ${s.settings.includeProjects ? 'checked' : ''}><span></span> Include portfolio projects</label>
    </div>
  </section>
  <section class="stats-row">
    <div class="stat card"><div class="stat-num">${fmtMin(totalMin)}</div><div class="stat-label">total course time</div></div>
    <div class="stat card"><div class="stat-num">${result.days.length}</div><div class="stat-label">study days left</div></div>
    <div class="stat card"><div class="stat-num">${weeks.length}</div><div class="stat-label">weeks left</div></div>
    <div class="stat card"><div class="stat-num">${result.finishDate ? fmtDate(result.finishDate, { month: 'short', year: 'numeric' }) : '—'}</div><div class="stat-label">estimated finish</div></div>
  </section>
  <section class="card"><h2>Timeline by module</h2>${timeline(result)}</section>
  <section class="weeks">${weeks.slice(0, 12).map((w) => `<div class="card week ${w.days.some((d) => d.date === today) ? 'current' : ''}">
      <div class="week-head"><strong>Week of ${fmtDate(w.monday, { day: 'numeric', month: 'short' })}</strong><span class="muted small">${fmtMin(w.days.reduce((t, d) => t + d.minutes, 0))}</span></div>
      ${w.days.map((d) => `<div class="plan-day ${d.date === today ? 'today' : ''}"><div class="pd-date">${fmtDate(d.date, { weekday: 'short', day: 'numeric' })}</div>${sessionList(d, true)}</div>`).join('')}
    </div>`).join('')}
    ${weeks.length > 12 ? `<p class="muted center">…and ${weeks.length - 12} more weeks. The plan updates as you finish things.</p>` : ''}
  </section>`;

  const slider = $('#min-slider');
  slider.addEventListener('input', () => { $('#min-label').textContent = `${MINUTE_STOPS[slider.value]} min`; });
  slider.addEventListener('change', () => { update((st) => { st.settings.minutes = MINUTE_STOPS[slider.value]; }); planView(); toast(`Plan updated for ${MINUTE_STOPS[slider.value]} minutes a day`); });
  view.querySelectorAll('.day-pick').forEach((b) => b.addEventListener('click', () => {
    const d = +b.dataset.day;
    update((st) => {
      const set = new Set(st.settings.days);
      set.has(d) ? set.delete(d) : set.add(d);
      if (!set.size) set.add(d);
      st.settings.days = [...set].sort();
    });
    planView();
  }));
  $('#start-date').addEventListener('change', (e) => { if (e.target.value) { update((st) => { st.settings.startDate = e.target.value; }); planView(); } });
  $('#count-videos').addEventListener('change', (e) => { update((st) => { st.settings.countVideos = e.target.checked; }); planView(); });
  $('#include-projects').addEventListener('change', (e) => { update((st) => { st.settings.includeProjects = e.target.checked; }); planView(); });
}

function groupWeeks(days) {
  const out = [];
  for (const d of days) {
    const [y, m, dd] = d.date.split('-').map(Number);
    const dt = new Date(y, m - 1, dd); dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
    const monday = todayKey(dt);
    let w = out[out.length - 1];
    if (!w || w.monday !== monday) out.push((w = { monday, days: [] }));
    w.days.push(d);
  }
  return out;
}

function timeline(result) {
  if (!result.days.length) return '<p class="muted">Nothing left to plan.</p>';
  const first = result.days[0].date, last = result.days[result.days.length - 1].date;
  const span = Math.max(1, dayDiff(first, last));
  const starts = {};
  for (const d of result.days) for (const i of d.items) starts[i.act.moduleId] ??= d.date;
  const rows = MODULES.filter((m) => starts[m.id]).map((m, r) => {
    const s = dayDiff(first, starts[m.id]) / span, e = dayDiff(first, result.moduleFinish[m.id] || starts[m.id]) / span;
    return `<g transform="translate(0 ${r * 22})"><text x="0" y="14" class="tl-label">${m.icon || ''} ${esc(m.title.length > 26 ? m.title.slice(0, 25) + '…' : m.title)}</text>
      <rect x="${200 + s * 560}" y="3" width="${Math.max(4, (e - s) * 560)}" height="14" rx="7" class="tl-bar tl-${r % 6}"><title>${esc(m.title)}: ${fmtDate(starts[m.id])} → ${fmtDate(result.moduleFinish[m.id] || starts[m.id])}</title></rect></g>`;
  });
  const h = rows.length * 22 + 26;
  const ticks = [];
  for (let k = 0; k <= 4; k++) {
    const [y, mo, d] = first.split('-').map(Number);
    const dt = new Date(y, mo - 1, d + Math.round((span * k) / 4));
    ticks.push(`<text x="${200 + k * 140}" y="${h - 4}" class="tl-tick" text-anchor="${k === 0 ? 'start' : k === 4 ? 'end' : 'middle'}">${dt.toLocaleDateString(undefined, { month: 'short', year: '2-digit' })}</text>`);
  }
  return `<div class="timeline-wrap"><svg class="timeline" viewBox="0 0 770 ${h}" role="img" aria-label="When each module happens">${rows.join('')}${ticks.join('')}</svg></div>`;
}
const dayDiff = (a, b) => { const p = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); };

const allCards = () => [...ALL_CARDS, ...Object.values(get().customCards || {})];

function reviewView() {
  const stats = deckStats(allCards());
  const queue = dueCards(allCards(), 25);
  if (!stats.enrolled) {
    view.innerHTML = `<header class="page-head"><h1>Spaced review</h1></header><div class="card empty">Finish a lesson and its key ideas become flashcards here. They come back after 1, 3, 7, 16, 35 and 80 days, just before you would forget them.</div>`;
    return;
  }
  if (!queue.length) {
    view.innerHTML = `<header class="page-head"><h1>Spaced review</h1></header><div class="card empty">✨ Nothing due right now. ${stats.enrolled} cards in your deck, ${stats.mature} well learned. Come back tomorrow.</div>${deckBoxes()}`;
    return;
  }
  let i = 0, right = 0;
  const show = () => {
    if (i >= queue.length) {
      view.innerHTML = `<header class="page-head"><h1>Review done</h1></header><div class="card empty">🎉 ${queue.length} cards reviewed, ${right} remembered first time. That's how memories get stronger.</div>${deckBoxes()}`;
      confetti($('.empty'));
      markReviewDone();
      return;
    }
    const c = queue[i];
    const l = LESSON_BY_ID[c.lessonId];
    view.innerHTML = `<header class="page-head"><h1>Spaced review</h1><p class="muted">Card ${i + 1} of ${queue.length} · mixed topics</p><div class="bar"><div class="fill" style="width:${(i / queue.length) * 100}%"></div></div></header>
    <div class="flash card" tabindex="0">
      <div class="flash-topic">${esc(l?.title || '')}</div>
      <div class="flash-front">${renderMarkdown(c.front)}</div>
      <div class="flash-back" hidden>${renderMarkdown(c.back)}</div>
      <button class="btn btn-primary" data-flip>Show answer <kbd>space</kbd></button>
      <div class="grades" hidden>
        <button class="btn grade g0" data-g="0">Again<small>forgot</small></button>
        <button class="btn grade g1" data-g="1">Hard<small>struggled</small></button>
        <button class="btn grade g2" data-g="2">Good<small>remembered</small></button>
        <button class="btn grade g3" data-g="3">Easy<small>instant</small></button>
      </div>
    </div>`;
    wireCopy(view);
    const flip = () => { $('.flash-back').hidden = false; $('[data-flip]').hidden = true; $('.grades').hidden = false; $('.flash').classList.add('flipped'); };
    $('[data-flip]').onclick = flip;
    view.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => {
      const g = +b.dataset.g;
      grade(c.id, g);
      if (g >= 2) right++;
      if (g === 0) queue.push(c); // see it again this session
      i++; show(); updateChrome();
    }));
    $('.flash').focus();
    $('.flash').onkeydown = (e) => {
      if (e.key === ' ' && !$('[data-flip]').hidden) { e.preventDefault(); flip(); }
      else if (['1', '2', '3', '4'].includes(e.key) && !$('.grades').hidden) view.querySelector(`[data-g="${+e.key - 1}"]`).click();
    };
  };
  show();
}

function markReviewDone() { update((s) => { (s.log[todayKey()] ||= { xp: 0, min: 0 }).review = true; }); }

function deckBoxes() {
  const s = get();
  const counts = INTERVALS.map(() => 0);
  for (const c of allCards()) if (s.cards[c.id]) counts[s.cards[c.id].box]++;
  const max = Math.max(1, ...counts);
  return `<section class="card"><h2>Your deck</h2><div class="boxes">${counts.map((n, b) => `<div class="box"><div class="box-bar" style="height:${(n / max) * 100}%"></div><strong>${n}</strong><span class="small muted">${b === 0 ? 'new' : `${INTERVALS[b]}d`}</span></div>`).join('')}</div><p class="muted small">Cards move right each time you remember them, and back to the start when you forget.</p></section>`;
}

const TIERS = { foundations: 'First programs with real data', 'data-eng': 'Data engineering', 'stats-ml': 'Statistics and classic machine learning', 'deep-learning': 'Deep learning and inference', 'llm': 'LLM and retrieval systems', 'mlops': 'Production, services and MLOps', 'python': 'Python interop for data scientists', 'capstone': 'Portfolio capstones' };
function projectCard(p, label) {
  const st = get().projects[p.id]?.steps || {};
  const done = p.steps.filter((_, k) => st[k]).length;
  return `<a class="card project-card" href="#/project/${p.id}">
      <div class="eyebrow">${label} · after module ${MODULES.find((m) => m.id === p.after)?.index} · ${p.hours} h${p.level ? ` · level ${p.level}/5` : ''}</div>
      <h2>${esc(p.title)}</h2><p class="muted">${esc(p.summary)}</p>
      <div class="bar"><div class="fill" style="width:${(done / p.steps.length) * 100}%"></div></div><span class="small muted">${done}/${p.steps.length} steps</span>
    </a>`;
}
function projectsView() {
  const core = PROJECTS.filter((p) => !p.optional), extra = PROJECTS.filter((p) => p.optional);
  const tiers = Object.entries(TIERS).map(([k, label]) => [label, extra.filter((p) => p.tier === k)]).filter(([, l]) => l.length);
  const untiered = extra.filter((p) => !TIERS[p.tier]);
  view.innerHTML = `<header class="page-head"><h1>Portfolio projects</h1><p class="muted">${PROJECTS.length} projects using real open data. The ${core.length} core projects are in your plan; the rest form a catalogue weighted to data, AI and ML work with Rust components. Each one ends with a GitHub repo you can show employers.</p></header>
  <h2>Core path</h2><div class="projects">${core.map((p, i) => projectCard(p, `Project ${i + 1}`)).join('')}</div>
  ${tiers.map(([label, list]) => `<h2>${esc(label)}</h2><div class="projects">${list.map((p) => projectCard(p, 'Catalogue')).join('')}</div>`).join('')}
  ${untiered.length ? `<h2>More projects</h2><div class="projects">${untiered.map((p) => projectCard(p, 'Catalogue')).join('')}</div>` : ''}`;
}

function projectView(id) {
  const p = PROJECTS.find((x) => x.id === id);
  if (!p) return projectsView();
  const st = get().projects[p.id]?.steps || {};
  view.innerHTML = `<article class="project">
    <a class="crumb" href="#/projects">← All projects</a>
    <h1>${esc(p.title)}</h1>
    <p class="lead">${renderMarkdown(p.summary)}</p>
    <p class="muted small">${p.hours} hours · after module ${MODULES.find((m) => m.id === p.after)?.index}${p.level ? ` · level ${p.level}/5` : ''}${p.optional ? ' · catalogue project (not in your plan)' : ''}</p>
    ${p.usecase ? `<section class="card"><h2>🏢 The real-world problem</h2>${renderMarkdown(p.usecase)}</section>` : ''}
    <div class="grid-2">
      <div class="card"><h2>Why it matters</h2>${renderMarkdown(p.why || '')}</div>
      <div class="card"><h2>Data</h2>${renderMarkdown(p.data || '')}</div>
    </div>
    ${p.layout ? `<section class="card"><h2>📁 Starting layout</h2>${renderMarkdown(p.layout)}</section>` : ''}
    <section class="card"><h2>Steps</h2><p class="muted small">Tick each step as you finish it. The planner counts your progress.</p>
      <ol class="steps">${p.steps.map((s, k) => `<li><label><input type="checkbox" data-step="${k}" ${st[k] ? 'checked' : ''}><span>${renderMarkdown(s).replace(/^<p>|<\/p>$/g, '')}</span></label></li>`).join('')}</ol>
      ${p.stepsExtra ? renderMarkdown(p.stepsExtra) : ''}
    </section>
    ${p.checks?.length ? `<section class="card"><h2>✅ You are done when</h2><ul>${p.checks.map((c) => `<li>${renderMarkdown(c).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul></section>` : ''}
    <div class="grid-2">
      <div class="card"><h2>Stretch goals</h2><ul>${(p.stretch || []).map((s) => `<li>${renderMarkdown(s).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul></div>
      <div class="card"><h2>💼 Skills it proves</h2><ul>${(p.skills || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ul><h3>README checklist</h3>${renderMarkdown(p.readme || '')}</div>
    </div>
    ${p.interview?.length || p.cv ? `<div class="grid-2">
      ${p.interview?.length ? `<div class="card"><h2>🎤 Interview questions it prepares you for</h2><ul>${p.interview.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></div>` : ''}
      ${p.cv ? `<div class="card"><h2>📄 CV line</h2>${renderMarkdown(p.cv)}</div>` : ''}
    </div>` : ''}
  </article>`;
  view.querySelectorAll('[data-step]').forEach((cb) => cb.addEventListener('change', () => {
    update((s) => { ((s.projects[p.id] ||= { steps: {} }).steps)[cb.dataset.step] = cb.checked; });
    if (cb.checked) {
      addXP(25, 0); floatXP(cb, '+25 XP');
      const all = p.steps.every((_, k) => get().projects[p.id].steps[k]);
      if (all) { addXP(200); confetti(cb); toast('Project complete! Push it to GitHub and add it to your CV. 🏆', 'good'); }
    }
    updateChrome();
  }));
}

function careerView() {
  const uk = JOBS.uk;
  const maxShare = Math.max(...uk.coSkills.map(([, v]) => v));
  view.innerHTML = `<header class="page-head"><h1>Rust and your career</h1><p class="muted">What employers ask for, gathered on ${JOBS.asOf}. Figures move; the links let you re-check.</p></header>
  <section class="stats-row">
    <div class="stat card"><div class="stat-num">${uk.ads}</div><div class="stat-label">UK permanent ads citing Rust (6 months)</div></div>
    <div class="stat card"><div class="stat-num">×${(uk.ads / uk.adsYearBefore).toFixed(1)}</div><div class="stat-label">vs ${uk.adsYearBefore} a year earlier</div></div>
    <div class="stat card"><div class="stat-num">${uk.median}</div><div class="stat-label">UK median salary (${uk.p10}–${uk.p90}, 10th–90th pct)</div></div>
    <div class="stat card"><div class="stat-num">72%</div><div class="stat-label">admire Rust, #1 in the Stack Overflow survey 2025</div></div>
  </section>
  <section class="grid-2">
    <div class="card"><h2>What else UK Rust ads ask for</h2>
      <div class="bars">${uk.coSkills.map(([k, v]) => `<div class="hbar"><span>${esc(k)}</span><div class="hbar-track"><div class="hbar-fill" style="width:${(v / maxShare) * 100}%"></div></div><strong>${v}%</strong></div>`).join('')}</div>
      <p class="small muted">Share of permanent UK Rust ads that also mention the skill. Source: <a href="${uk.source.url}" target="_blank" rel="noopener">${esc(uk.source.title)}</a>.</p>
    </div>
    <div class="card"><h2>India</h2><p>${esc(JOBS.india.notes)}</p>
      <p><strong>Example:</strong> <a href="${JOBS.india.example.url}" target="_blank" rel="noopener">${esc(JOBS.india.example.title)}</a>. ${esc(JOBS.india.example.asks)}</p>
      <p class="small muted">Source: <a href="${JOBS.india.source.url}" target="_blank" rel="noopener">${esc(JOBS.india.source.title)}</a>. Search Naukri, LinkedIn and Wellfound too; India listings for Rust are still few compared with Go or Java.</p>
      <h3>Data-tooling roles</h3>
      <ul>${JOBS.data.map((d) => `<li><a href="${d.url}" target="_blank" rel="noopener">${esc(d.title)}</a>: ${esc(d.asks)}</li>`).join('')}</ul>
    </div>
  </section>
  <section class="card prose">
    <h2>An honest view for a Python data scientist</h2>
    <p><strong>Rust is a strong second language, not a replacement for Python.</strong> Data-science and data-engineering job ads rarely require Rust today (<a href="${JOBS.view.url}" target="_blank" rel="noopener">SeattleDataGuy</a>), and most Rust roles want backend or systems experience, often 3–4+ years. But the tools data teams use are increasingly written in Rust (Polars, Ruff, uv, pydantic-core, DataFusion), and almost half of UK Rust adverts also ask for Python. The overlap of "strong Python + data + can write Rust" is small and valuable: data tooling, ML infrastructure, high-performance pipelines, Python libraries with Rust cores.</p>
    <h3>A sensible order of bets</h3>
    <ol>
      <li><strong>Keep compounding what already pays:</strong> Python, SQL, cloud, and shipping AI/LLM systems to production.</li>
      <li><strong>Add Rust steadily</strong> (this course, 20 minutes a day) and aim it at the overlap: Projects 3, 6 and 7 are the ones to pin on GitHub.</li>
      <li><strong>Publish one Rust-powered Python package</strong> (Project 6). It is concrete proof for data-tooling and ML-infra roles.</li>
      <li><strong>Contribute a small fix to Polars, Ruff or a PyO3 library.</strong> Open-source commits are the fastest credibility signal in the Rust hiring market.</li>
    </ol>
    <h3>Skills matrix: course module → what adverts ask</h3>
  </section>
  <section class="card"><div class="table-wrap"><table class="matrix"><thead><tr><th>Advert keyword</th><th>Where you learn it</th></tr></thead><tbody>
    ${[
      ['Ownership, borrowing, lifetimes (every Rust ad)', 'Modules 4, 5, 12'],
      ['Python + Rust (48% of UK ads)', 'Module 16, Project 6'],
      ['Test automation, CI', 'Module 10, Projects 3, 5, 7'],
      ['Async, Tokio, Actix/Axum, microservices', 'Module 15, Project 5'],
      ['Concurrency, performance, low latency', 'Modules 13, 14, Project 4'],
      ['Docker, Kubernetes, Linux', 'Project 5 (Docker), Project 7'],
      ['Arrow, DataFusion, Polars', 'Module 16, Projects 4, 7'],
      ['AI (29% of UK ads)', 'Project 6 (fast Python tooling); pair with your AI work'],
    ].map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}
  </tbody></table></div></section>`;
}

function scienceView() {
  view.innerHTML = `<header class="page-head"><h1>The learning science behind this app</h1><p class="muted">Each feature is here because research says it helps people remember and transfer what they learn.</p></header>
  <div class="research">${RESEARCH.map((r) => `<article class="card"><h2>${esc(r.finding)}</h2><p><strong>In this app:</strong> ${esc(r.used)}</p><p class="small muted">${esc(r.cite)} ${r.doi ? `<a href="${r.doi}" target="_blank" rel="noopener">Link</a>` : ''}</p></article>`).join('')}</div>`;
}

function playView() {
  const saved = localStorage.getItem('rust-ground-up:scratch') || 'fn main() {\n    let crab = "🦀";\n    for i in 1..=3 {\n        println!("{i} {crab}");\n    }\n}\n';
  view.innerHTML = `<header class="page-head"><h1>Scratchpad</h1><p class="muted">Try anything. Compiles on the official Rust Playground, which includes the 100 most popular crates (serde, rand, regex, tokio, itertools…). Ctrl/Cmd + Enter runs.</p></header>
  <section class="card"><div class="editor-host"></div><div class="ex-actions"><button class="btn btn-primary" data-run>▶ Run</button><a class="btn btn-ghost" data-pg target="_blank" rel="noopener">Open in Playground ↗</a></div><div class="result"></div></section>`;
  const run = async () => {
    const out = $('.result');
    out.innerHTML = '<div class="running"><span class="spinner"></span> Compiling…</div>';
    const r = await runRust(ed.get());
    out.innerHTML = `<div class="output">${r.stdout ? `<div class="label">Output</div><pre class="stdout">${esc(r.stdout)}</pre>` : ''}${r.stderr ? `<details ${r.success ? '' : 'open'}><summary class="label">Compiler messages</summary><pre class="stderr">${esc(r.stderr)}</pre></details>` : ''}</div>`;
    if (r.success) addXP(1, 0);
  };
  const ed = createEditor($('.editor-host'), saved, { onRun: run });
  ed.onChange((c) => localStorage.setItem('rust-ground-up:scratch', c));
  $('[data-run]').onclick = run;
  const pg = $('[data-pg]'); pg.onmousedown = pg.onfocus = () => (pg.href = playgroundUrl(ed.get()));
}

function sourcesView() {
  const used = new Map();
  for (const l of LESSONS) for (const v of l.videos) {
    const key = v.yt + (v.start || '');
    if (!used.has(key)) used.set(key, { v, lessons: [] });
    used.get(key).lessons.push(l);
  }
  view.innerHTML = `<header class="page-head"><h1>Sources and credits</h1><p class="muted">All videos play through YouTube's own player with credit and a link to the original. Nothing is downloaded or re-hosted, so creators keep their views. Lesson text, quizzes and exercises are original to this app.</p></header>
  <section class="card"><h2>Videos used, by creator</h2><div class="table-wrap"><table><thead><tr><th>Video</th><th>Creator</th><th>Used in</th></tr></thead><tbody>
  ${[...used.values()].map(({ v, lessons }) => `<tr><td><a href="${ytLink(v)}" target="_blank" rel="noopener">${esc(v.series ? `${v.series}: ${v.title}` : v.title)}</a>${v.end ? ` <span class="muted small">${fmtTime(toSec(v.start))}–${fmtTime(toSec(v.end))}</span>` : ''}</td><td>${esc(v.creator)}</td><td>${lessons.map((l) => `<a href="#/lesson/${l.id}">${esc(l.title)}</a>`).join(', ')}</td></tr>`).join('')}
  </tbody></table></div></section>
  <section class="card"><h2>Free reading</h2><ul>${Object.values(READING).map((r) => `<li><a href="${r.url}" target="_blank" rel="noopener">${esc(r.title)}</a> <span class="muted small">${esc(r.who)}</span></li>`).join('')}</ul></section>
  <section class="card"><h2>Open-source courses this app learned from</h2><ul>${PRIOR_ART.map((p) => `<li><a href="${p.url}" target="_blank" rel="noopener">${esc(p.name)}</a> (${esc(p.licence)}): ${esc(p.took)}</li>`).join('')}</ul><p class="small muted">Only structure and ideas were borrowed; no exercise text was copied.</p></section>
  <section class="card"><h2>How code runs</h2><p>Your code is sent to the official <a href="https://play.rust-lang.org" target="_blank" rel="noopener">Rust Playground</a>, compiled with stable Rust (2021 edition) and run there. Exercises add a hidden <code>main</code> with assertions, the same way Rustlings and Exercism use tests. Please be kind to this free community service: no loops that run forever.</p></section>`;
}

function settingsView() {
  const s = get();
  view.innerHTML = `<header class="page-head"><h1>Settings</h1></header>
  <section class="card">
    <h2>Look and feel</h2>
    <div class="seg" role="group" aria-label="Theme">${['system', 'light', 'dark'].map((t) => `<button class="${s.settings.theme === t ? 'on' : ''}" data-theme-set="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    <label class="switch"><input type="checkbox" id="sound" ${s.settings.sound ? 'checked' : ''}><span></span> Play a soft chime on success</label>
  </section>
  ${accountsOn ? '<section class="card" id="account"><div id="account-box"></div></section>' : ''}
  <section class="card" id="progress">
    <h2>💾 Your progress</h2>
    <p class="saved-line">✓ Saved automatically in this browser after every step. ${s.lastBackup ? `Last backup: ${new Date(s.lastBackup).toLocaleDateString()}.` : 'No backup made yet.'} <span id="persist-note" class="muted small"></span></p>
    <h3>Move it to your phone or laptop</h3>
    <p class="muted">Make a sync link here and open it on the other device. It adds this device's progress to that one, and nothing finished on either side is lost. The link holds your progress itself, so there is no account or server; anyone with the link could see your answers, so only send it to yourself.</p>
    <div class="ex-actions"><button class="btn btn-primary" id="sync-make">📲 Make a sync link</button><button class="btn btn-ghost" id="sync-share" hidden>Share…</button></div>
    <textarea id="sync-out" class="sync-out" rows="3" readonly hidden></textarea>
    <p class="small muted" id="sync-note"></p>
    <h3>Backup file</h3>
    <p class="muted">A file you can keep in Google Drive or email to yourself. Restoring merges it in, the same way as a sync link.</p>
    <div class="ex-actions"><button class="btn btn-secondary" id="export">⬇ Download backup</button><label class="btn btn-ghost">⬆ Restore from file<input type="file" id="import" accept="application/json" hidden></label></div>
  </section>
  <section class="card danger"><h2>Start over</h2><p class="muted">Clears lessons, exercises, cards and XP. Your plan settings stay.</p><button class="btn btn-danger" id="reset">Reset all progress</button></section>`;
  view.querySelectorAll('[data-theme-set]').forEach((b) => b.onclick = () => { update((st) => { st.settings.theme = b.dataset.themeSet; }); applyTheme(); settingsView(); });
  $('#sound').onchange = (e) => update((st) => { st.settings.sound = e.target.checked; });
  persistStorage().then((ok) => { const n = $('#persist-note'); if (n) n.textContent = ok ? 'This browser has agreed to keep it even when space is low.' : ''; });
  $('#sync-make').onclick = async () => {
    const code = await makeSyncCode();
    const link = `${location.origin}${location.pathname}#/sync/${code}`;
    const out = $('#sync-out');
    out.hidden = false; out.value = link; out.select();
    try { await navigator.clipboard.writeText(link); $('#sync-note').textContent = `Copied (${Math.round(link.length / 1024)} KB link). Paste it into a note or message to yourself and open it on the other device.`; }
    catch { $('#sync-note').textContent = 'Copy the link above and open it on the other device.'; }
    markBackedUp();
    if (navigator.share) { const b = $('#sync-share'); b.hidden = false; b.onclick = () => navigator.share({ title: 'rust-ground-up progress', url: link }).catch(() => {}); }
  };
  $('#export').onclick = () => {
    const blob = new Blob([exportProgress()], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `rust-ground-up-progress-${todayKey()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    markBackedUp();
  };
  $('#import').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { importProgress(await f.text()); toast('Backup merged into this device', 'good'); applyTheme(); route(); } catch (err) { toast(err.message, 'bad'); }
  };
  $('#reset').onclick = () => { if (confirm('Reset all progress? This cannot be undone.')) { resetProgress(); toast('Progress reset'); route(); } };
  renderAccount();
}

// ---------- account (optional; only shown once js/firebase-config.js is filled in) ----------
const NO_RECOVERY = `<div class="callout warn" role="note"><strong>⚠️ There is no way to recover or reset a forgotten password.</strong> Username accounts have no email address attached, so nobody can send you a reset link or get you back in, not even the site owner. Write your password down somewhere safe or keep it in a password manager. If you do lose it, the progress on this device stays here, and backup files still work.</div>`;
let accountTab = 'signup';
let signupKind = 'email';
let resetOpen = false;

function renderAccount() {
  const box = $('#account-box');
  if (!box) return;
  const a = account();
  if (!a.ready) { box.innerHTML = '<h2>👤 Account</h2><p class="muted">Checking whether you are signed in…</p>'; return; }
  if (a.signedIn) {
    const st = a.status;
    const line = st.state === 'syncing' ? 'Syncing…' : st.state === 'error' ? `⚠️ ${esc(st.error)}` : st.at ? `✓ Synced ${new Date(st.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '';
    const reminder = a.kind === 'username'
      ? 'Reminder: this is a username account, so a forgotten password cannot be recovered or reset. Keep it written down or in a password manager.'
      : 'If you ever forget your password, use Forgot password on the sign-in form and we will email you a reset link.';
    box.innerHTML = `<h2>👤 Account</h2>
      <p>Signed in as <strong>${esc(a.name || a.username)}</strong>${a.name ? ` <span class="muted">(${esc(a.username)})</span>` : ''}. Your progress is saved to your account and follows you to any device where you sign in.</p>
      <form id="acc-name" class="acc-form acc-name">
        <label>Your name <span class="muted small">(optional, shown at the top right)</span><input name="displayname" autocomplete="name" maxlength="${MAX_NAME}" value="${esc(a.name)}" placeholder="e.g. Ferris Crab"></label>
        <div class="ex-actions"><button class="btn btn-secondary btn-sm" type="submit">Save name</button><span class="small muted" id="acc-name-note" role="status"></span></div>
      </form>
      <p class="small ${st.state === 'error' ? 'bad-text' : 'muted'}" id="account-status">${line}</p>
      <div class="ex-actions"><button class="btn btn-secondary" id="acc-sync">🔄 Sync now</button><button class="btn btn-ghost" id="acc-out">Sign out</button></div>
      <p class="small muted">Signing out keeps a copy of your progress on this device. ${reminder}</p>`;
    $('#acc-name').onsubmit = async (e) => {
      e.preventDefault();
      const input = e.target.displayname, note = $('#acc-name-note'), btn = e.target.querySelector('[type=submit]');
      const n = cleanName(input.value);
      btn.disabled = true;
      try { await setName(n); toast(n ? `Name saved: ${n}` : 'Name removed', 'good'); document.activeElement?.blur(); renderAccount(); }
      catch (ex) { if (note) note.textContent = ex.message; btn.disabled = false; }
    };
    $('#acc-sync').onclick = () => syncNow();
    $('#acc-out').onclick = async () => { await signOutAccount(); toast('Signed out'); };
    return;
  }
  if (a.status.state === 'error' && a.status.error) { box.innerHTML = `<h2>👤 Account</h2><p class="bad-text">${esc(a.status.error)}</p>`; return; }
  const up = accountTab === 'signup';
  const byEmail = signupKind === 'email';
  let form;
  if (up) {
    form = `<div class="seg seg-sm" role="group" aria-label="Sign up with"><button type="button" class="${byEmail ? 'on' : ''}" aria-pressed="${byEmail}" data-acc-kind="email">With email</button><button type="button" class="${byEmail ? '' : 'on'}" aria-pressed="${!byEmail}" data-acc-kind="username">With a username</button></div>
      ${byEmail
        ? `<label>Email<input name="ident" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
           <p class="small muted">Used only to sign in and to send you a reset link if you forget your password. No newsletters, and no checking email needed.</p>`
        : `<label>Username<input name="ident" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="24"></label>
           <p class="small muted">3 to 24 characters: letters, numbers, _ and -. Not case-sensitive. Avoid using your full name.</p>`}
      <label>Your name <span class="muted small">(optional)</span><input name="displayname" autocomplete="name" maxlength="${MAX_NAME}" placeholder="Shown at the top right instead of your ${byEmail ? 'email' : 'username'}"></label>
      <label>Password<input name="password" type="password" autocomplete="new-password" required minlength="${MIN_PASSWORD}"></label>
      <label>Password again<input name="password2" type="password" autocomplete="new-password" required></label>
      ${byEmail ? '' : `${NO_RECOVERY}
      <p class="small muted">Want to be able to reset a forgotten password? <button type="button" class="linkish" data-acc-kind="email">Sign up with an email instead</button>.</p>
      <label class="check"><input type="checkbox" name="ack" required> I understand that a forgotten password cannot be recovered or reset.</label>`}`;
  } else if (resetOpen) {
    form = `<p class="muted">Enter the email you signed up with and we will send you a link to choose a new password. Check your spam folder if it does not arrive in a few minutes.</p>
      <label>Email<input name="ident" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>`;
  } else {
    form = `<label>Email or username<input name="ident" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
      <label>Password<input name="password" type="password" autocomplete="current-password" required></label>`;
  }
  const submit = up ? 'Create account' : resetOpen ? 'Send reset link' : 'Sign in';
  const after = up ? ''
    : resetOpen ? '<p class="small"><button type="button" class="linkish" id="acc-reset-back">Back to sign in</button></p>'
    : '<p class="small"><button type="button" class="linkish" id="acc-forgot">Forgot password?</button> <span class="muted">Only accounts made with an email can reset a password. A username account cannot be recovered, but you can make a new account and the progress on this device comes with you.</span></p>';
  box.innerHTML = `<h2>👤 Account</h2>
    <p class="muted">Optional. Make an account with your email or a username, plus a password, to keep your progress on all your devices. The progress already on this device is added to your account when you sign in.</p>
    <div class="seg" role="tablist" aria-label="Account"><button role="tab" aria-selected="${up}" class="${up ? 'on' : ''}" data-acc-tab="signup">Create account</button><button role="tab" aria-selected="${!up}" class="${up ? '' : 'on'}" data-acc-tab="signin">Sign in</button></div>
    <form id="acc-form" class="acc-form" novalidate>
      ${form}
      <p class="small bad-text" id="acc-err" role="alert"></p>
      <p class="small good-text" id="acc-ok" role="status"></p>
      <button class="btn btn-primary" type="submit">${submit}</button>
    </form>
    ${after}`;
  const keep = (fn) => () => { const v = box.querySelector('[name=ident]')?.value || ''; fn(); renderAccount(); const f = box.querySelector('[name=ident]'); if (f && v) f.value = v; };
  box.querySelectorAll('[data-acc-tab]').forEach((b) => b.onclick = keep(() => { accountTab = b.dataset.accTab; resetOpen = false; }));
  box.querySelectorAll('[data-acc-kind]').forEach((b) => b.onclick = () => { signupKind = b.dataset.accKind; renderAccount(); });
  const forgot = $('#acc-forgot'); if (forgot) forgot.onclick = keep(() => { resetOpen = true; });
  const back = $('#acc-reset-back'); if (back) back.onclick = keep(() => { resetOpen = false; });
  $('#acc-form').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, err = $('#acc-err'), ok = $('#acc-ok'), btn = f.querySelector('[type=submit]');
    const id = f.ident.value.trim(), pw = f.password?.value || '';
    err.textContent = ''; ok.textContent = '';
    if (up) {
      if (byEmail !== isEmail(id)) return (err.textContent = byEmail ? 'Enter a full email address, like name@example.com.' : 'Usernames cannot contain @. To sign up with an email, choose "With email" above.');
      const bad = checkId(id);
      if (bad) return (err.textContent = bad);
      if (pw.length < MIN_PASSWORD) return (err.textContent = `Use a password of at least ${MIN_PASSWORD} characters.`);
      if (pw !== f.password2.value) return (err.textContent = 'The two passwords do not match.');
      if (!byEmail && !f.ack.checked) return (err.textContent = 'Please tick the box to confirm you have read the warning about passwords.');
    } else if (!id || (!resetOpen && !pw)) return (err.textContent = resetOpen ? 'Enter the email you signed up with.' : 'Enter your email or username and your password.');
    btn.disabled = true;
    try {
      if (resetOpen && !up) {
        await resetPassword(id);
        ok.textContent = `If ${id} has an account, a reset link is on its way. Open it, choose a new password, then sign in here.`;
        btn.disabled = false;
        return;
      }
      const nm = up ? cleanName(f.displayname?.value) : '';
      await (up ? signUp(id, pw, nm) : signIn(id, pw));
      const shown = nm || account().name || (isEmail(id) ? id.toLowerCase() : normaliseUsername(id));
      toast(up ? `Account created for ${shown}` : `Signed in as ${shown}`, 'good');
    } catch (ex) { err.textContent = ex.message; btn.disabled = false; }
  };
}

function updateAccountChrome() {
  const pill = $('#hud-account');
  if (!pill || !accountsOn) return;
  const a = account();
  pill.hidden = !a.ready;
  const label = a.name || (a.kind === 'email' ? a.username.split('@')[0] : a.username);
  pill.textContent = a.signedIn ? `👤 ${label}${a.status.state === 'error' ? ' ⚠️' : ''}` : '👤 Sign in';
  pill.title = a.signedIn ? `Signed in as ${a.name ? `${a.name} (${a.username})` : a.username}` : 'Make an account or sign in to sync your progress';
}

onAccountChange(() => {
  updateAccountChrome();
  const box = $('#account-box');
  // Do not wipe a form the learner is typing into.
  const typing = box?.contains(document.activeElement) && document.activeElement.matches('input');
  if (box && !typing) renderAccount();
});

async function syncView(code) {
  let incoming;
  try { incoming = JSON.parse(await readSyncCode(code || '')); } catch { incoming = null; }
  if (!incoming || incoming.app !== 'rust-ground-up') {
    view.innerHTML = '<div class="card empty">This sync link is incomplete or damaged. Make a new one in Settings on the other device.</div>';
    return;
  }
  const other = incoming.state;
  const lessonsDone = (st) => LESSONS.filter((l) => st.activities?.[`${l.id}:complete`]?.done).length;
  const passed = (st) => Object.values(st.exercises || {}).filter((e) => e.passed).length;
  view.innerHTML = `<header class="page-head"><h1>Bring in progress from another device</h1><p class="muted">Both devices' progress will be combined. Nothing finished on either side is lost.</p></header>
  <div class="grid-2">
    <div class="card"><h2>From the link</h2><p>${lessonsDone(other)} lessons · ${passed(other)} exercises · ${other.xp || 0} XP</p></div>
    <div class="card"><h2>On this device</h2><p>${lessonsDone(get())} lessons · ${passed(get())} exercises · ${get().xp} XP</p></div>
  </div>
  <div class="ex-actions"><button class="btn btn-primary btn-lg" id="do-merge">Combine progress</button><a class="btn btn-ghost" href="#/">Cancel</a></div>`;
  $('#do-merge').onclick = () => {
    const merged = mergeStates(get(), { ...other, settings: get().settings });
    update((st) => Object.assign(st, merged));
    history.replaceState(null, '', `${location.pathname}#/`);
    toast('Progress combined', 'good');
    confetti($('#do-merge'));
    route();
  };
}

// ---------- boot ----------
onChange(updateChrome);
applyTheme();
route();
initAccount();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
