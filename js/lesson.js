import { LESSONS, LESSON_BY_ID, MODULE_BY_ID, PROJECTS } from './content/index.js';
import { renderMarkdown } from './md.js';
import { mountViz } from './viz.js';
import { createEditor } from './editor.js';
import { checkExercise, runRust, playgroundUrl } from './runner.js';
import { get, update, addXP, todayKey } from './store.js';
import { enroll } from './srs.js';
import { confetti, floatXP, chime, toast } from './fx.js';
import { esc, ytEmbed, ytLink, fmtMin, toSec } from './ui.js';
import { readMinutes, fmtTime } from './planner.js';

export const actDone = (id) => !!get().activities[id]?.done;

export function markAct(id, minutes = 0, xp = 0) {
  if (actDone(id)) return false;
  update((s) => { s.activities[id] = { done: true, at: todayKey() }; });
  if (xp) addXP(xp, minutes);
  return true;
}

export function lessonActivities(l) {
  const ids = [`${l.id}:read`];
  l.videos.forEach((v, i) => v.core && ids.push(`${l.id}:video:${i}`));
  if (l.quiz?.length) ids.push(`${l.id}:quiz`);
  l.exercises.forEach((x) => x.kind !== 'demo' && ids.push(`${l.id}:ex:${x.id}`));
  return ids;
}

export function lessonProgress(l) {
  const ids = lessonActivities(l);
  const done = ids.filter(actDone).length;
  return { done, total: ids.length, complete: done === ids.length };
}

function celebrate(el, xp) {
  confetti(el);
  floatXP(el, `+${xp} XP`);
  chime(get().settings.sound);
}

function checkLessonComplete(l, root) {
  const p = lessonProgress(l);
  if (p.complete && !get().activities[`${l.id}:complete`]) {
    update((s) => { s.activities[`${l.id}:complete`] = { done: true, at: todayKey() }; });
    enroll(l.allCards);
    addXP(50);
    const banner = root.querySelector('.lesson-complete');
    if (banner) { banner.hidden = false; celebrate(banner, 50); }
    toast(`Lesson complete. ${l.allCards.length} cards added to your review deck.`, 'good');
  }
  const bar = root.querySelector('.lesson-progress .fill');
  if (bar) bar.style.width = `${(p.done / p.total) * 100}%`;
}

export function renderLesson(root, id) {
  const l = LESSON_BY_ID[id];
  if (!l) { root.innerHTML = `<div class="empty">Lesson not found. <a href="#/learn">Back to the course</a></div>`; return; }
  const m = MODULE_BY_ID[l.moduleId];
  const idx = LESSONS.indexOf(l);
  const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  const warm = l.quiz?.[0];
  const p = lessonProgress(l);
  const projectsAfter = l === m.lessons[m.lessons.length - 1] ? PROJECTS.filter((x) => x.after === m.id) : [];

  root.innerHTML = `
  <article class="lesson">
    <header class="lesson-head">
      <a class="crumb" href="#/learn#${m.id}">${m.icon || ''} Module ${m.index} · ${esc(m.title)}</a>
      <h1>${esc(l.title)}</h1>
      <div class="lesson-meta">
        <span>📖 ${readMinutes(l)} min read</span>
        ${l.videos.some((v) => v.core) ? `<span>🎬 ${fmtMin(l.videos.filter((v) => v.core).reduce((t, v) => t + (toSec(v.end) - toSec(v.start)) / 60, 0))} video</span>` : ''}
        ${l.exercises.length ? `<span>⌨️ ${l.exercises.length} exercise${l.exercises.length > 1 ? 's' : ''}</span>` : ''}
      </div>
      <div class="lesson-progress"><div class="fill" style="width:${(p.done / p.total) * 100}%"></div></div>
    </header>

    ${l.goals?.length ? `<section class="card goals"><h2>By the end you can</h2><ul>${l.goals.map((g) => `<li>${esc(g)}</li>`).join('')}</ul></section>` : ''}

    ${warm ? `<section class="card warmup" data-warm>
      <div class="eyebrow">🧠 Predict first</div>
      <p class="muted small">Guess before you read. Getting it wrong now helps you remember the answer later.</p>
      <div class="warm-q">${renderMarkdown(warm.q)}</div>
      <div class="options">${warm.options.map((o, i) => `<button class="opt" data-i="${i}">${renderInline(o)}</button>`).join('')}</div>
      <p class="warm-after muted small" hidden>Hold that thought: the answer is in the lesson, and you will meet this question again in the quiz.</p>
    </section>` : ''}

    ${l.videos.length ? `<section class="videos">
      ${l.videos.map((v, i) => videoCard(l, v, i)).join('')}
    </section>` : ''}

    <section class="card prose" data-read>
      ${renderMarkdown(l.body || '')}
      ${l.python ? `<details class="py-box"><summary>🐍 If you know Python</summary>${renderMarkdown(l.python.replace(/^>\s?🐍\s?/gm, '').replace(/^>\s?/gm, ''))}</details>` : ''}
      <div class="read-done">
        <button class="btn ${actDone(`${l.id}:read`) ? 'btn-done' : 'btn-primary'}" data-mark-read>${actDone(`${l.id}:read`) ? '✓ Read' : 'I have read this'}</button>
      </div>
    </section>

    ${l.quiz?.length ? `<section class="card quiz" data-quiz>
      <h2>Check yourself</h2>
      <p class="muted small">Retrieval practice: answering from memory strengthens it more than rereading.</p>
      ${l.quiz.map((q, qi) => `<div class="q" data-q="${qi}">
        <div class="q-text"><span class="q-num">${qi + 1}</span>${renderMarkdown(q.q)}</div>
        <div class="options">${q.options.map((o, i) => `<button class="opt" data-i="${i}">${renderInline(o)}</button>`).join('')}</div>
        <div class="why" hidden></div>
      </div>`).join('')}
    </section>` : ''}

    ${l.exercises.map((x) => exerciseShell(l, x)).join('')}

    <section class="card skills">
      <h2>💼 Job-ready skills from this module</h2>
      <ul>${(m.skills || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      ${m.practice?.length ? `<div class="practice"><strong>Extra practice:</strong> ${m.practice.map((r) => `<a href="${r.url}" target="_blank" rel="noopener">${esc(r.title)}</a>`).join(' · ')}</div>` : ''}
      <a class="small" href="#/career">How these map to real job adverts →</a>
    </section>

    ${projectsAfter.length ? `<section class="card project-callout"><div class="eyebrow">🏗️ Milestone unlocked</div>
      ${projectsAfter.map((pj) => `<a class="proj-link" href="#/project/${pj.id}"><strong>${esc(pj.title)}</strong><span>${pj.hours} h · portfolio project</span></a>`).join('')}</section>` : ''}

    <div class="lesson-complete card" ${p.complete ? '' : 'hidden'}>🎉 Lesson complete. Its cards are in your <a href="#/review">review deck</a>.</div>

    <nav class="lesson-nav">
      ${prev ? `<a class="btn btn-ghost" href="#/lesson/${prev.id}">← ${esc(prev.title)}</a>` : '<span></span>'}
      ${next ? `<a class="btn btn-primary" href="#/lesson/${next.id}">${esc(next.title)} →</a>` : '<a class="btn btn-primary" href="#/projects">Projects →</a>'}
    </nav>
  </article>`;

  root.querySelectorAll('.viz-slot').forEach((el) => mountViz(el, el.dataset.viz));
  wireCopy(root);

  // Warm-up (pretest): no grading pressure, just commit to a guess.
  root.querySelector('[data-warm]')?.querySelectorAll('.opt').forEach((b) =>
    b.addEventListener('click', () => {
      const box = b.closest('[data-warm]');
      box.querySelectorAll('.opt').forEach((o) => (o.disabled = true));
      b.classList.add('picked');
      box.querySelector('.warm-after').hidden = false;
    })
  );

  root.querySelector('[data-mark-read]').addEventListener('click', (e) => {
    if (markAct(`${l.id}:read`, readMinutes(l), 10)) { floatXP(e.target, '+10 XP'); }
    e.target.textContent = '✓ Read'; e.target.className = 'btn btn-done';
    checkLessonComplete(l, root);
  });

  root.querySelectorAll('[data-watched]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = +b.dataset.watched;
      const v = l.videos[i];
      if (markAct(`${l.id}:video:${i}`, (toSec(v.end) - toSec(v.start)) / 60, 15)) floatXP(b, '+15 XP');
      b.textContent = '✓ Watched'; b.className = 'btn btn-done btn-sm';
      checkLessonComplete(l, root);
    })
  );
  root.querySelectorAll('[data-load-video]').forEach((b) =>
    b.addEventListener('click', () => {
      const frame = b.closest('.video-card').querySelector('.video-frame');
      frame.innerHTML = `<iframe src="${b.dataset.src}" title="${esc(b.dataset.title)}" loading="lazy" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    })
  );

  wireQuiz(l, root);
  l.exercises.forEach((x) => wireExercise(l, x, root));
  checkLessonComplete(l, root);
}

function renderInline(s) {
  return renderMarkdown(s).replace(/^<p>|<\/p>$/g, '');
}

function videoCard(l, v, i) {
  const id = `${l.id}:video:${i}`;
  const s = toSec(v.start), e = v.end ? toSec(v.end) : null;
  const len = e ? fmtMin((e - s) / 60) : '';
  return `<div class="video-card card ${v.core ? 'core' : 'extra'}">
    <div class="video-frame">
      <button class="video-poster" data-load-video data-src="${ytEmbed(v)}" data-title="${esc(v.title)}" style="background-image:url(https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg)">
        <span class="play">▶</span>
        ${e ? `<span class="clip-badge">Clip ${fmtTime(s)} → ${fmtTime(e)}</span>` : ''}
      </button>
    </div>
    <div class="video-info">
      <div class="video-tag">${v.core ? (v.repeat ? 'Same chapter as before' : 'Core clip') : 'Go deeper'}</div>
      <strong>${esc(v.series ? `${v.series}: ${v.title}` : v.title)}</strong>
      <div class="muted small">by ${esc(v.creator)}${len ? ` · ${len}` : ''}</div>
      <p class="small">${esc(v.why || '')}</p>
      <div class="video-actions">
        <a class="btn btn-ghost btn-sm" href="${ytLink(v)}" target="_blank" rel="noopener">Open on YouTube ↗</a>
        ${v.core ? `<button class="btn btn-sm ${actDone(id) ? 'btn-done' : 'btn-secondary'}" data-watched="${i}">${actDone(id) ? '✓ Watched' : 'Mark watched'}</button>` : ''}
      </div>
    </div>
  </div>`;
}

function wireQuiz(l, root) {
  const box = root.querySelector('[data-quiz]');
  if (!box) return;
  let answered = 0, correct = 0;
  const qs = box.querySelectorAll('.q');
  qs.forEach((qEl) => {
    const q = l.quiz[+qEl.dataset.q];
    const prior = get().quiz[q.id];
    const reveal = (pick) => {
      qEl.querySelectorAll('.opt').forEach((o, i) => {
        o.disabled = true;
        if (i === q.answer) o.classList.add('right');
        else if (i === pick) o.classList.add('wrong');
      });
      const why = qEl.querySelector('.why');
      why.hidden = false;
      why.innerHTML = `<strong>${pick === q.answer ? 'Correct.' : 'Not quite.'}</strong> ${renderInline(q.why || '')}`;
    };
    if (prior) { reveal(prior.pick); answered++; if (prior.correct) correct++; }
    qEl.querySelectorAll('.opt').forEach((b) =>
      b.addEventListener('click', () => {
        const pick = +b.dataset.i;
        const ok = pick === q.answer;
        update((s) => { s.quiz[q.id] = { correct: ok, pick }; });
        reveal(pick);
        answered++; if (ok) { correct++; addXP(10, 0.5); floatXP(b, '+10'); }
        else b.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 250 });
        if (answered === qs.length) {
          markAct(`${l.id}:quiz`, l.quiz.length, correct === qs.length ? 20 : 5);
          if (correct === qs.length) celebrate(box, 20);
          checkLessonComplete(l, root);
        }
      })
    );
  });
}

function exerciseShell(l, x) {
  const st = get().exercises[x.id];
  const passed = st?.passed;
  return `<section class="card exercise ${passed ? 'passed' : ''}" data-ex="${x.id}">
    <div class="ex-head">
      <div><div class="eyebrow">${x.kind === 'demo' ? '▶️ Try it' : '⌨️ Your turn'} · ${x.minutes} min</div><h2>${esc(x.title)}</h2></div>
      <span class="ex-status">${passed ? '✓ Passed' : ''}</span>
    </div>
    <div class="prose">${renderMarkdown(x.prompt || '')}</div>
    <div class="editor-host"></div>
    <div class="ex-actions">
      ${x.kind === 'demo' ? '<button class="btn btn-primary" data-run>▶ Run</button>' : '<button class="btn btn-primary" data-check>✓ Check</button><button class="btn btn-ghost" data-run>▶ Run only</button>'}
      ${x.hints?.length ? '<button class="btn btn-ghost" data-hint>💡 Hint</button>' : ''}
      <button class="btn btn-ghost" data-reset title="Reset to the starting code">↺ Reset</button>
      <a class="btn btn-ghost" data-pg target="_blank" rel="noopener">Open in Playground ↗</a>
      ${x.solution ? '<button class="btn btn-ghost" data-solution hidden>Show a solution</button>' : ''}
    </div>
    <div class="hints"></div>
    <div class="result" aria-live="polite"></div>
  </section>`;
}

function wireExercise(l, x, root) {
  const box = root.querySelector(`[data-ex="${x.id}"]`);
  const saved = get().exercises[x.id]?.code;
  let hintN = 0;
  const run = () => (x.kind === 'demo' ? doRun() : doCheck());
  const ed = createEditor(box.querySelector('.editor-host'), saved ?? x.starter ?? '', { onRun: run });
  let saveT;
  ed.onChange((code) => {
    clearTimeout(saveT);
    saveT = setTimeout(() => update((s) => { (s.exercises[x.id] ||= {}).code = code; }), 400);
  });
  const pg = box.querySelector('[data-pg]');
  pg.addEventListener('mousedown', () => (pg.href = playgroundUrl(ed.get())));
  pg.addEventListener('focus', () => (pg.href = playgroundUrl(ed.get())));
  const resultEl = box.querySelector('.result');
  const solBtn = box.querySelector('[data-solution]');
  const attempts = () => get().exercises[x.id]?.attempts || 0;
  if (solBtn && attempts() >= 3) solBtn.hidden = false;

  async function doRun() {
    resultEl.innerHTML = '<div class="running"><span class="spinner"></span> Compiling on the Rust Playground…</div>';
    const r = await runRust(ed.get());
    resultEl.innerHTML = outputBlock(r.stdout, r.stderr, r.success);
  }

  async function doCheck() {
    const btn = box.querySelector('[data-check]');
    btn.disabled = true;
    resultEl.innerHTML = '<div class="running"><span class="spinner"></span> Compiling and running the checks…</div>';
    const v = await checkExercise(x, ed.get());
    btn.disabled = false;
    if (v.raw.offline) { resultEl.innerHTML = outputBlock('', v.raw.stderr, false); return; }
    update((s) => { const e = (s.exercises[x.id] ||= {}); e.attempts = (e.attempts || 0) + 1; e.code = ed.get(); });
    if (solBtn && attempts() >= 3) solBtn.hidden = false;
    const checks = x.kind === 'tests' ? v.checks.map((c) => `<li class="${c.ok ? 'ok' : 'bad'}">${c.ok ? '✓' : '✗'} ${esc(c.name)}${c.msg ? `<div class="check-msg">${esc(c.msg)}</div>` : ''}</li>`).join('') : '';
    const diff = x.kind === 'stdout' && !v.ok && v.compiled ? `<div class="diff"><div><div class="label">Expected</div><pre>${esc(x.expected)}</pre></div><div><div class="label">Your output</div><pre>${esc(v.raw.stdout)}</pre></div></div>` : '';
    const tips = v.tips?.length ? `<div class="tips"><strong>What the error means</strong><ul>${v.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '';
    resultEl.innerHTML = `<div class="verdict ${v.ok ? 'pass' : 'fail'}">
        <span class="verdict-icon">${v.ok ? '✓' : '✗'}</span>
        <div><strong>${v.ok ? pickPraise() : 'Not yet.'}</strong> <span class="muted">${esc(v.summary)}</span></div>
      </div>
      ${checks ? `<ul class="checks">${checks}</ul>` : ''}${diff}${tips}
      ${!v.ok || v.raw.stderr.includes('warning') ? outputBlock(x.kind === 'stdout' ? v.raw.stdout : '', v.raw.stderr, v.raw.success, true) : ''}`;
    if (v.ok) {
      const first = !get().exercises[x.id]?.passed;
      update((s) => { s.exercises[x.id].passed = true; });
      box.classList.add('passed');
      box.querySelector('.ex-status').textContent = '✓ Passed';
      if (first) { markAct(`${l.id}:ex:${x.id}`, x.minutes, 30); celebrate(box.querySelector('.verdict'), 30); }
      else confetti(box.querySelector('.verdict'));
      checkLessonComplete(l, root);
    }
  }

  box.querySelector('[data-check]')?.addEventListener('click', doCheck);
  box.querySelector('[data-run]')?.addEventListener('click', doRun);
  box.querySelector('[data-reset]').addEventListener('click', () => { if (confirm('Reset to the starting code? Your current code will be replaced.')) ed.set(x.starter || ''); });
  box.querySelector('[data-hint]')?.addEventListener('click', (e) => {
    if (hintN >= x.hints.length) return;
    box.querySelector('.hints').insertAdjacentHTML('beforeend', `<div class="hint">💡 ${renderInline(x.hints[hintN])}</div>`);
    hintN++;
    if (hintN >= x.hints.length) e.target.disabled = true;
  });
  solBtn?.addEventListener('click', () => {
    resultEl.insertAdjacentHTML('beforeend', `<details class="solution" open><summary>One possible solution</summary><div class="codeblock"><pre><code>${esc(x.solution)}</code></pre></div><p class="small muted">Type it in yourself rather than pasting: generating it helps you remember.</p></details>`);
    solBtn.hidden = true;
  });
}

const PRAISE = ['Nailed it!', 'Compiles and passes. Lovely.', 'The borrow checker approves.', 'Clean pass!', 'Ferris is proud of you. 🦀', 'Spot on.'];
const pickPraise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];

function outputBlock(stdout, stderr, success, compact = false) {
  return `<div class="output ${compact ? 'compact' : ''}">
    ${stdout ? `<div class="label">Output</div><pre class="stdout">${esc(stdout)}</pre>` : ''}
    ${stderr && (!success || compact) ? `<details ${success ? '' : 'open'}><summary class="label">Compiler messages</summary><pre class="stderr">${esc(stderr)}</pre></details>` : ''}
    ${!stdout && !stderr ? '<div class="muted small">No output.</div>' : ''}
  </div>`;
}

export function wireCopy(root) {
  root.querySelectorAll('[data-copy]').forEach((b) =>
    b.addEventListener('click', async () => {
      const code = b.parentElement.querySelector('code').innerText;
      try { await navigator.clipboard.writeText(code); b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1200); } catch { /* clipboard blocked */ }
    })
  );
}
