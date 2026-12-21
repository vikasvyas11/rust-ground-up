// Practice gym: hundreds of extra problems per module, from level 1 (warm-up) to 5 (challenge).
// The problems live in js/content/practice.js, which is loaded only when a practice page opens.
import { MODULES, MODULE_BY_ID, LESSON_BY_ID } from './content/index.js';
import { renderMarkdown } from './md.js';
import { get, update } from './store.js';
import { esc } from './ui.js';
import { exerciseShell, wireExercise, markAct, celebrate, lessonProgress, outputBlock, wireCopy } from './lesson.js';
import { runRust } from './runner.js';
import { confetti } from './fx.js';

let PRACTICE = null;
const load = async () => (PRACTICE ||= (await import('./content/practice.js')).PRACTICE);

export const LEVELS = ['', 'Warm-up', 'Easy', 'Medium', 'Hard', 'Challenge'];
export const TYPES = {
  write: { label: 'Write it', icon: '✍️' },
  fix: { label: 'Fix the code', icon: '🔧' },
  predict: { label: 'Predict the output', icon: '🔮' },
  blank: { label: 'Fill the gaps', icon: '🧩' },
  refactor: { label: 'Make it idiomatic', icon: '✨' },
  challenge: { label: 'Challenge', icon: '🏆' },
};
const XP = [0, 10, 15, 20, 30, 40];
const memo = {}; // remembers the module filter while the app is open

const solved = (id) => !!get().exercises[id]?.passed;
const dots = (n) => `<span class="lvl lvl-${n}" title="Level ${n}: ${LEVELS[n]}">${'●'.repeat(n)}${'○'.repeat(5 - n)}</span>`;
const typeBadge = (t) => `<span class="type-badge type-${t}">${TYPES[t].icon} ${TYPES[t].label}</span>`;

function moduleProblems(P, m) {
  return m.lessons.flatMap((l) => (P[l.id] || []).map((x) => ({ x, l })));
}

/** Total practice counts for the dashboard, without loading the problems themselves. */
export function practiceTotals() {
  let total = 0;
  for (const m of MODULES) for (const l of m.lessons) total += l.practiceCount || 0;
  return total;
}

/** The next unsolved problem: lowest level first, in lessons you have finished (or the first module). */
export async function nextProblems(n = 3) {
  const P = await load();
  const finished = MODULES.flatMap((m) => m.lessons).filter((l) => lessonProgress(l).complete);
  const pool = (finished.length ? finished : MODULES[0].lessons).flatMap((l) => (P[l.id] || []).map((x) => ({ x, l })));
  return pool.filter(({ x }) => !solved(x.id)).sort((a, b) => a.x.level - b.x.level).slice(0, n);
}

export async function gymView(view, mid, xid) {
  view.innerHTML = '<div class="card"><span class="spinner"></span> Loading practice problems…</div>';
  let P;
  try { P = await load(); } catch { view.innerHTML = '<p class="card">The practice problems could not load. Check your connection and reload.</p>'; return; }
  if (xid) return problemView(view, P, mid, xid);
  if (mid && MODULE_BY_ID[mid]) return moduleView(view, P, MODULE_BY_ID[mid]);
  return overview(view, P);
}

function overview(view, P) {
  const all = MODULES.flatMap((m) => moduleProblems(P, m));
  const byLevel = [1, 2, 3, 4, 5].map((lv) => all.filter(({ x }) => x.level === lv));
  const done = all.filter(({ x }) => solved(x.id)).length;
  view.innerHTML = `
  <section class="page-head">
    <div class="eyebrow">🏋️ Practice gym</div>
    <h1>${all.length} practice problems</h1>
    <p class="muted">Extra problems for every lesson, checked by the real Rust compiler for both the output and the method. Each module climbs from level 1 (a two-minute warm-up) to level 5 (a challenge that mixes earlier topics). Little and often beats a long session: two or three a day is plenty.</p>
  </section>
  <section class="card gym-stats">
    <div class="gym-total"><strong>${done}</strong><span class="muted small">of ${all.length} solved</span></div>
    ${byLevel.map((list, i) => `<div class="gym-level">${dots(i + 1)}<span class="small">${LEVELS[i + 1]}</span><strong>${list.filter(({ x }) => solved(x.id)).length}/${list.length}</strong></div>`).join('')}
  </section>
  <section class="card" data-next><h2>Up next for you</h2><div class="muted small">Finding problems that match where you are…</div></section>
  <section class="gym-modules">
    ${MODULES.map((m) => {
      const list = moduleProblems(P, m);
      if (!list.length) return '';
      const d = list.filter(({ x }) => solved(x.id)).length;
      const kinds = Object.keys(TYPES).map((t) => [t, list.filter(({ x }) => x.type === t).length]).filter(([, n]) => n);
      return `<a class="card gym-module" href="#/practice/${m.id}">
        <div class="gym-module-head"><span class="mod-icon">${m.icon || '📘'}</span><div><div class="eyebrow">Module ${m.index}</div><strong>${esc(m.title)}</strong></div><span class="gym-count">${d}/${list.length}</span></div>
        <div class="bar"><div class="fill" style="width:${(d / list.length) * 100}%"></div></div>
        <div class="gym-kinds small muted">${kinds.map(([t, n]) => `${TYPES[t].icon} ${n}`).join(' · ')}</div>
      </a>`;
    }).join('')}
  </section>`;
  nextProblems(3).then((next) => {
    const box = view.querySelector('[data-next]');
    if (!box) return;
    box.innerHTML = `<h2>Up next for you</h2>${next.length ? `<div class="gym-list">${next.map(row).join('')}</div>` : '<p class="muted">You have solved every problem for the lessons you have finished. Finish another lesson to unlock more.</p>'}`;
  });
}

const row = ({ x, l }) => `<a class="gym-row ${solved(x.id) ? 'done' : ''}" href="#/practice/${l.moduleId}/${x.id}">
  <span class="gym-check">${solved(x.id) ? '✓' : ''}</span>
  ${dots(x.level)}
  <span class="gym-title">${esc(x.title)}</span>
  ${typeBadge(x.type)}
  <span class="muted small gym-min">${x.minutes} min</span>
</a>`;

function moduleView(view, P, m) {
  const list = moduleProblems(P, m);
  const filter = memo.filter || 'all';
  const draw = (f) => {
    memo.filter = f;
    view.querySelectorAll('.chip-filter').forEach((c) => c.classList.toggle('on', c.dataset.f === f));
    view.querySelector('[data-rows]').innerHTML = m.lessons.map((l) => {
      const mine = list.filter((r) => r.l === l && (f === 'all' || r.x.type === f || (f === 'todo' && !solved(r.x.id))));
      if (!mine.length) return '';
      const lp = lessonProgress(l);
      return `<section class="card" id="${l.id}"><div class="gym-lesson-head"><h2>${esc(l.title)}</h2>
        <a class="small" href="#/lesson/${l.id}">${lp.complete ? '✓ Lesson done' : 'Open the lesson'} →</a></div>
        <div class="gym-list">${mine.sort((a, b) => a.x.level - b.x.level).map(row).join('')}</div></section>`;
    }).join('') || '<p class="muted card">No problems match this filter.</p>';
  };
  const d = list.filter(({ x }) => solved(x.id)).length;
  view.innerHTML = `
  <section class="page-head">
    <a class="eyebrow" href="#/practice">🏋️ Practice gym</a>
    <h1>${m.icon || ''} ${esc(m.title)}</h1>
    <p class="muted">${d} of ${list.length} solved. Work down each list: the dots show the level, from ●○○○○ warm-up to ●●●●● challenge.</p>
    <div class="chips">
      <button class="chip-filter" data-f="all">All</button>
      <button class="chip-filter" data-f="todo">Not solved yet</button>
      ${Object.entries(TYPES).filter(([t]) => list.some(({ x }) => x.type === t)).map(([t, v]) => `<button class="chip-filter" data-f="${t}">${v.icon} ${v.label}</button>`).join('')}
    </div>
  </section>
  <div data-rows></div>
  <nav class="lesson-nav">
    ${MODULES[m.index - 1] ? `<a class="btn btn-ghost" href="#/practice/${MODULES[m.index - 1].id}">← ${esc(MODULES[m.index - 1].title)}</a>` : '<span></span>'}
    ${MODULES[m.index + 1] ? `<a class="btn btn-ghost" href="#/practice/${MODULES[m.index + 1].id}">${esc(MODULES[m.index + 1].title)} →</a>` : ''}
  </nav>`;
  view.querySelectorAll('.chip-filter').forEach((c) => c.addEventListener('click', () => draw(c.dataset.f)));
  draw(filter);
}

function problemView(view, P, mid, xid) {
  const m = MODULE_BY_ID[mid];
  const list = m ? moduleProblems(P, m).sort((a, b) => a.l.index - b.l.index || a.x.level - b.x.level) : [];
  const at = list.findIndex(({ x }) => x.id === xid);
  if (at < 0) { view.innerHTML = '<p class="card">That problem was not found. <a href="#/practice">Back to the practice gym</a></p>'; return; }
  const { x, l } = list[at];
  const prev = list[at - 1], next = list[at + 1];
  const eyebrow = `${TYPES[x.type].icon} ${TYPES[x.type].label} · Level ${x.level} ${LEVELS[x.level]} · ${x.minutes} min`;
  view.innerHTML = `
  <div class="crumbs small"><a href="#/practice">🏋️ Practice gym</a> › <a href="#/practice/${m.id}">${esc(m.title)}</a> › <span class="muted">${at + 1} of ${list.length}</span></div>
  ${x.kind === 'predict' ? predictShell(x, eyebrow) : exerciseShell(l, x, { eyebrow })}
  <p class="small muted">Practises: <a href="#/lesson/${l.id}">${esc(l.title)}</a> ${dots(x.level)}</p>
  <nav class="lesson-nav">
    ${prev ? `<a class="btn btn-ghost" href="#/practice/${m.id}/${prev.x.id}">← Previous</a>` : '<span></span>'}
    ${next ? `<a class="btn ${solved(x.id) ? 'btn-primary' : 'btn-ghost'}" data-next href="#/practice/${m.id}/${next.x.id}">Next: ${esc(next.x.title)} →</a>` : `<a class="btn btn-primary" href="#/practice/${m.id}">Back to the module</a>`}
  </nav>`;
  const onPass = () => view.querySelector('[data-next]')?.classList.replace('btn-ghost', 'btn-primary');
  if (x.kind === 'predict') wirePredict(l, x, view, onPass);
  else wireExercise(l, x, view, { actId: `practice:${x.id}`, xp: XP[x.level], onPass });
  wireCopy(view);
}

// ---------- predict the output ----------
function predictShell(x, eyebrow) {
  const passed = solved(x.id);
  return `<section class="card exercise predict ${passed ? 'passed' : ''}" data-ex="${x.id}">
    <div class="ex-head"><div><div class="eyebrow">${eyebrow}</div><h2>${esc(x.title)}</h2></div><span class="ex-status">${passed ? '✓ Passed' : ''}</span></div>
    <div class="prose">${renderMarkdown(x.prompt || 'Read the program and type exactly what it prints.')}</div>
    <div class="prose">${renderMarkdown('```rust\n' + x.code + '\n```')}</div>
    <label class="predict-label" for="ans-${x.id}">What does it print? Type every line exactly.</label>
    <textarea id="ans-${x.id}" class="predict-answer" rows="${Math.min(10, Math.max(3, x.expected.split('\n').length + 1))}" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Type the output here"></textarea>
    <div class="ex-actions">
      <button class="btn btn-primary" data-check>✓ Check my answer</button>
      ${x.hints?.length ? '<button class="btn btn-ghost" data-hint>💡 Hint</button>' : ''}
      <button class="btn btn-ghost" data-run hidden>▶ Run it to see</button>
    </div>
    <div class="hints"></div>
    <div class="result" aria-live="polite"></div>
  </section>`;
}

const norm = (s) => (s || '').replace(/\r\n/g, '\n').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();

function wirePredict(l, x, root, onPass) {
  const box = root.querySelector(`[data-ex="${x.id}"]`);
  const ta = box.querySelector('textarea');
  const resultEl = box.querySelector('.result');
  const runBtn = box.querySelector('[data-run]');
  const st = () => get().exercises[x.id] || {};
  ta.value = st().answer || '';
  let hintN = 0;
  ta.addEventListener('input', () => update((s) => { (s.exercises[x.id] ||= {}).answer = ta.value; }));
  if ((st().attempts || 0) >= 1 || st().passed) runBtn.hidden = false;
  const hintBtn = box.querySelector('[data-hint]');
  hintBtn?.addEventListener('click', () => {
    if (hintN >= x.hints.length) return;
    box.querySelector('.hints').insertAdjacentHTML('beforeend', `<div class="hint">💡 ${renderMarkdown(x.hints[hintN]).replace(/^<p>|<\/p>$/g, '')}</div>`);
    hintN++;
    if (hintN >= x.hints.length) hintBtn.disabled = true;
  });
  box.querySelector('[data-check]').addEventListener('click', () => {
    const got = norm(ta.value), want = norm(x.expected);
    update((s) => { const e = (s.exercises[x.id] ||= {}); e.attempts = (e.attempts || 0) + 1; });
    runBtn.hidden = false;
    if (got === want) {
      const first = !st().passed;
      update((s) => { s.exercises[x.id].passed = true; });
      box.classList.add('passed');
      box.querySelector('.ex-status').textContent = '✓ Passed';
      resultEl.innerHTML = '<div class="verdict pass"><span class="verdict-icon">✓</span><div><strong>Exactly right.</strong> <span class="muted">You read the code like the compiler does.</span></div></div>';
      if (first) { markAct(`practice:${x.id}`, x.minutes, XP[x.level]); celebrate(resultEl.querySelector('.verdict'), XP[x.level]); } else confetti(resultEl.querySelector('.verdict'));
      onPass?.(first);
      return;
    }
    const g = got.split('\n'), w = want.split('\n');
    const firstDiff = w.findIndex((line, i) => line !== g[i]);
    const lineNo = firstDiff < 0 ? w.length + 1 : firstDiff + 1;
    const tries = st().attempts;
    resultEl.innerHTML = `<div class="verdict fail"><span class="verdict-icon">✗</span><div><strong>Not yet.</strong> <span class="muted">${g.length !== w.length ? `The program prints ${w.length} line${w.length === 1 ? '' : 's'}; you typed ${g.length}. ` : ''}The first difference is on line ${lineNo}.</span></div></div>
      ${tries >= 3 ? `<details class="solution"><summary>Show the real output</summary><pre>${esc(x.expected)}</pre><p class="small muted">Now trace the code line by line to see why. That tracing is the skill.</p></details>` : '<p class="small muted">Trace the program one line at a time, keeping a note of each variable. Or press "Run it to see" and then work out why.</p>'}`;
    if (tries >= 2 && hintN < (x.hints?.length || 0)) hintBtn?.click();
  });
  runBtn.addEventListener('click', async () => {
    resultEl.insertAdjacentHTML('beforeend', '<div class="running"><span class="spinner"></span> Running it on the Rust Playground…</div>');
    const r = await runRust(x.code);
    resultEl.querySelector('.running')?.remove();
    resultEl.insertAdjacentHTML('beforeend', outputBlock(r.stdout, r.stderr, r.success));
  });
}

/** A small card for the end of a lesson: how many practice problems it has. */
export function lessonPracticeCard(l) {
  if (!l.practiceCount) return '';
  const levels = [1, 2, 3, 4, 5].map((n) => l.practiceLevels.filter((v) => v === n).length);
  return `<section class="card gym-callout">
    <div><div class="eyebrow">🏋️ Practice gym</div><h2>${l.practiceCount} more problems for this lesson</h2>
    <p class="muted small">From warm-ups to challenges: ${levels.map((n, i) => (n ? `${n} ${LEVELS[i + 1].toLowerCase()}` : '')).filter(Boolean).join(', ')}. Includes fix-the-code, predict-the-output and fill-the-gaps problems.</p></div>
    <a class="btn btn-primary" href="#/practice/${l.moduleId}#${l.id}">Practise →</a>
  </section>`;
}
