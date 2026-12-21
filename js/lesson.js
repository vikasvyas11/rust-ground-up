import { LESSONS, LESSON_BY_ID, MODULE_BY_ID, PROJECTS, MAX_CLIP } from './content/index.js';
import { renderMarkdown } from './md.js';
import { mountViz } from './viz.js';
import { createEditor } from './editor.js';
import { checkExercise, runRust, playgroundUrl } from './runner.js';
import { get, update, addXP, todayKey } from './store.js';
import { enroll } from './srs.js';
import { confetti, floatXP, chime, toast } from './fx.js';
import { esc, ytLink, fmtMin, toSec } from './ui.js';
import { mountClip, toggleBig } from './clip.js';
import { readMinutes, fmtTime } from './planner.js';
import { lessonPracticeCard } from './gym.js';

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

export function celebrate(el, xp) {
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

    ${ownVideoCard(l)}

    ${l.videos.length ? `<section class="videos">
      ${clipGroups(l).filter((g) => g.core).map((g) => clipCard(l, g)).join('')}
      ${optionalVideos(l)}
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

    ${lessonPracticeCard(l)}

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

  root.querySelectorAll('[data-clipcard]').forEach((card) => wireClipCard(l, card, root));
  root.querySelectorAll('[data-autocard]').forEach((card) => wireAutoCard(l, card));
  wireOwnVideo(l, root);

  wireQuiz(l, root);
  l.exercises.forEach((x) => wireExercise(l, x, root));
  checkLessonComplete(l, root);
}

function renderInline(s) {
  return renderMarkdown(s).replace(/^<p>|<\/p>$/g, '');
}

// Consecutive clips cut from one chapter form one card with a part picker.
function clipGroups(l) {
  const groups = [];
  l.videos.forEach((v, i) => {
    if (v.auto || !v.end) return;
    const last = groups[groups.length - 1];
    if (last && last.key === `${v.yt}#${v.group}`) last.items.push({ v, i });
    else groups.push({ key: `${v.yt}#${v.group}`, core: !!v.core, items: [{ v, i }] });
  });
  return groups;
}

function clipCard(l, g) {
  const first = g.items.find(({ i }) => !actDone(`${l.id}:video:${i}`)) || g.items[0];
  const v = first.v;
  const total = g.items.reduce((t, { v }) => t + (toSec(v.end) - toSec(v.start)), 0);
  const many = g.items.length > 1;
  return `<div class="video-card card ${v.core ? 'core' : 'optional'}" data-clipcard data-items="${g.items.map(({ i }) => i).join(',')}" data-current="${first.i}">
    <div class="video-frame"><button class="video-poster" data-start-clip style="background-image:url(https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg)"><span class="play">▶</span><span class="clip-badge"></span></button></div>
    <div class="video-info">
      <div class="video-tag">${v.core ? '' : 'Optional · '}${many ? `${g.items.length} short clips · ${fmtMin(total / 60)} in all` : `Short clip · ${fmtMin(total / 60)}`}</div>
      <strong>${esc(`${v.series}: ${v.group}`)}</strong>
      <div class="muted small">by ${esc(v.creator)}</div>
      ${many ? `<div class="part-chips" role="tablist">${g.items.map(({ v: p, i }) => `<button class="part-chip ${actDone(`${l.id}:video:${i}`) ? 'done' : ''}" data-part="${i}" title="${fmtTime(toSec(p.start))} → ${fmtTime(toSec(p.end))}">${actDone(`${l.id}:video:${i}`) ? '✓ ' : ''}Part ${p.part}<small>${fmtMin((toSec(p.end) - toSec(p.start)) / 60)}</small></button>`).join('')}</div>` : ''}
      <p class="small clip-range"></p>
      <div class="video-actions">
        <button class="btn btn-sm btn-secondary" data-watched>Mark this clip watched</button>
        <a class="btn btn-ghost btn-sm" data-yt target="_blank" rel="noopener">Open on YouTube ↗</a>
      </div>
    </div>
  </div>`;
}

// rust-ground-up's own animated lessons (made with tools/video/render.py), played by the browser itself.
function ownVideo(l) {
  if (!l.ownvideo) return null;
  const [src, title, sec] = l.ownvideo.split('|').map((x) => x.trim());
  return { src, title, sec: +sec || 0 };
}
function ownVideoCard(l) {
  const v = ownVideo(l);
  if (!v) return '';
  const done = actDone(`${l.id}:own`);
  return `<section class="video-card card own-card" data-own>
    <div class="video-frame own">
      <video controls preload="metadata" playsinline poster="${v.src}.jpg"><source src="${v.src}.mp4" type="video/mp4"><track kind="captions" src="${v.src}.vtt" srclang="en" label="English" default></video>
      <button class="clip-btn own-big" data-big aria-label="Big player" title="Big player (Esc to close)">⤢</button>
    </div>
    <div class="video-info">
      <div class="video-tag">🎬 rust-ground-up original · ${fmtMin(v.sec / 60)}</div>
      <strong>${esc(v.title)}</strong>
      <div class="muted small">An animated lesson made for this course, with captions. Watch it first, then read on.</div>
      <div class="video-actions"><button class="btn btn-sm ${done ? 'btn-done' : 'btn-secondary'}" data-own-done>${done ? '✓ Watched' : 'Mark watched'}</button></div>
    </div>
  </section>`;
}
function wireOwnVideo(l, root) {
  const card = root.querySelector('[data-own]');
  if (!card) return;
  const v = ownVideo(l);
  const mark = () => { if (markAct(`${l.id}:own`, v.sec / 60, 15)) floatXP(card.querySelector('[data-own-done]'), '+15 XP'); const b = card.querySelector('[data-own-done]'); b.textContent = '✓ Watched'; b.className = 'btn btn-sm btn-done'; };
  card.querySelector('video').addEventListener('ended', mark);
  card.querySelector('[data-own-done]').addEventListener('click', mark);
  card.querySelector('[data-big]').addEventListener('click', () => toggleBig(card.querySelector('.video-frame')));
}

// Optional videos are clipped as well: topic sections where the video's chapter list is known,
// and 8-minute parts worked out from the video's length for the rest. None of them is in the plan.
function optionalVideos(l) {
  const groups = clipGroups(l).filter((g) => !g.core);
  const autos = l.videos.filter((v) => v.auto);
  if (!groups.length && !autos.length) return '';
  return `<div class="opt-head"><h3>📺 Go deeper (optional)</h3><p class="muted small">Short clips from other teachers, cut to this lesson's topic. They are extra, so they are not in your plan.</p></div>
    ${groups.map((g) => clipCard(l, g)).join('')}
    ${autos.map((v) => autoCard(l, v)).join('')}`;
}

const DUR_KEY = 'rust-ground-up:durations';
const durations = () => { try { return JSON.parse(localStorage.getItem(DUR_KEY) || '{}'); } catch { return {}; } };
const saveDuration = (yt, d) => { try { localStorage.setItem(DUR_KEY, JSON.stringify({ ...durations(), [yt]: Math.floor(d) })); } catch {} };

/** This lesson's parts of an auto-clipped video, or null until its length is known. */
function autoParts(v) {
  const dur = durations()[v.yt];
  if (!dur) return null;
  const start = toSec(v.start), total = dur - start;
  const n = Math.max(1, Math.ceil(total / MAX_CLIP));
  const all = Array.from({ length: n }, (_, k) => ({ part: k + 1, of: n, from: Math.round(start + (total * k) / n), to: Math.round(start + (total * (k + 1)) / n) }));
  const per = Math.ceil(n / (v.shareN || 1));
  const mine = all.slice((v.shareK || 0) * per, ((v.shareK || 0) + 1) * per);
  return mine.length ? mine : all.slice(-1);
}
const autoId = (l, v, p) => `${l.id}:extra:${v.yt}:${p.part}`;

function autoCard(l, v) {
  return `<div class="video-card card optional" data-autocard data-yt="${v.yt}">
    <div class="video-frame"><button class="video-poster" data-start-clip style="background-image:url(https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg)"><span class="play">▶</span><span class="clip-badge"></span></button></div>
    <div class="video-info">
      <div class="video-tag" data-auto-tag>Optional · short clips</div>
      <strong>${esc(v.series || v.title)}</strong>
      <div class="muted small">by ${esc(v.creator)}</div>
      <div class="small">${esc(v.why || '')}</div>
      <div class="part-chips" role="tablist" data-auto-chips></div>
      <p class="small clip-range"></p>
      <div class="video-actions">
        <button class="btn btn-sm btn-secondary" data-watched>Mark this clip watched</button>
        <a class="btn btn-ghost btn-sm" data-yt target="_blank" rel="noopener">Open on YouTube ↗</a>
      </div>
    </div>
  </div>`;
}

function wireAutoCard(l, card) {
  const v = l.videos.find((x) => x.auto && x.yt === card.dataset.yt);
  let player = null, cur = 0;
  // Until the length is known, the first part is a plain 8-minute window from the start.
  const guess = () => [{ part: 1, of: 0, from: toSec(v.start), to: toSec(v.start) + MAX_CLIP }];
  const parts = () => autoParts(v) || guess();
  const draw = () => {
    const ps = parts();
    cur = Math.min(cur, ps.length - 1);
    const p = ps[cur];
    const known = !!autoParts(v);
    card.querySelector('[data-auto-tag]').textContent = known ? `Optional · ${ps.length} short clip${ps.length > 1 ? 's' : ''} · ${fmtMin(ps.reduce((t, q) => t + q.to - q.from, 0) / 60)} in all` : 'Optional · short clips';
    card.querySelector('[data-auto-chips]').innerHTML = known && ps.length > 1 ? ps.map((q, k) => `<button class="part-chip ${k === cur ? 'on' : ''} ${actDone(autoId(l, v, q)) ? 'done' : ''}" data-k="${k}" title="${fmtTime(q.from)} → ${fmtTime(q.to)}">${actDone(autoId(l, v, q)) ? '✓ ' : ''}Part ${q.part}<small>${fmtMin((q.to - q.from) / 60)}</small></button>`).join('') : '';
    card.querySelector('.clip-range').textContent = known ? `Plays ${fmtTime(p.from)} → ${fmtTime(p.to)} of the full video, then stops (${fmtMin((p.to - p.from) / 60)}).` : 'Press play: the video is cut into clips of 8 minutes or less as soon as it loads.';
    const badge = card.querySelector('.clip-badge'); if (badge) badge.textContent = known ? `Part ${p.part} · ${fmtTime(p.to - p.from)}` : 'Part 1';
    card.querySelector('[data-yt]').href = ytLink(v, p.from);
    const done = actDone(autoId(l, v, p));
    const b = card.querySelector('[data-watched]');
    b.textContent = done ? '✓ Watched' : 'Mark this clip watched';
    b.className = `btn btn-sm ${done ? 'btn-done' : 'btn-secondary'}`;
    card.querySelectorAll('[data-k]').forEach((c) => c.addEventListener('click', () => { cur = +c.dataset.k; draw(); if (player) play(); }));
  };
  const mark = (auto) => {
    const p = parts()[cur];
    if (markAct(autoId(l, v, p), (p.to - p.from) / 60, 15)) floatXP(card.querySelector('[data-watched]'), '+15 XP');
    draw();
    if (auto && parts()[cur + 1]) toast(`Clip done. Part ${parts()[cur + 1].part} is next when you're ready.`, 'good');
  };
  const play = () => {
    const p = parts()[cur];
    player?.destroy();
    player = mountClip(card.querySelector('.video-frame'), {
      yt: v.yt, from: p.from, to: p.to, title: v.series || v.title, autoplay: true, onEnd: () => mark(true),
      onDuration: (d) => {
        const first = !durations()[v.yt];
        saveDuration(v.yt, d);
        if (!first) return;
        // Now the real parts are known: switch to this lesson's first part with its exact end.
        cur = 0; draw(); play();
      },
    });
  };
  card.querySelector('[data-start-clip]')?.addEventListener('click', play);
  card.querySelector('[data-watched]').addEventListener('click', () => mark(false));
  draw();
}

function wireClipCard(l, card, root) {
  let player = null;
  const setPart = (i, play) => {
    card.dataset.current = i;
    const v = l.videos[i];
    const s = toSec(v.start), e = toSec(v.end);
    card.querySelector('.clip-range').textContent = `Plays ${fmtTime(s)} → ${fmtTime(e)} of the full ${v.core ? 'course ' : ''}video, then stops (${fmtMin((e - s) / 60)}).`;
    card.querySelector('.clip-badge') && (card.querySelector('.clip-badge').textContent = `Part ${v.part} · ${fmtTime(e - s)}`);
    card.querySelector('[data-yt]').href = ytLink(v);
    const done = actDone(`${l.id}:video:${i}`);
    const btn = card.querySelector('[data-watched]');
    btn.textContent = done ? '✓ Watched' : 'Mark this clip watched';
    btn.className = `btn btn-sm ${done ? 'btn-done' : 'btn-secondary'}`;
    card.querySelectorAll('.part-chip').forEach((c) => c.classList.toggle('on', +c.dataset.part === i));
    if (play || player) {
      player?.destroy();
      player = mountClip(card.querySelector('.video-frame'), { yt: v.yt, from: s, to: e, title: v.title, autoplay: true, onEnd: () => markClip(i, true) });
    }
  };
  const markClip = (i, auto) => {
    const v = l.videos[i];
    if (markAct(`${l.id}:video:${i}`, (toSec(v.end) - toSec(v.start)) / 60, 15)) floatXP(card.querySelector('[data-watched]'), '+15 XP');
    const chip = card.querySelector(`.part-chip[data-part="${i}"]`);
    if (chip && !chip.classList.contains('done')) { chip.classList.add('done'); chip.insertAdjacentText('afterbegin', '✓ '); }
    if (+card.dataset.current === i) { const b = card.querySelector('[data-watched]'); b.textContent = '✓ Watched'; b.className = 'btn btn-sm btn-done'; }
    checkLessonComplete(l, root);
    if (auto) {
      const items = card.dataset.items.split(',').map(Number);
      const next = items[items.indexOf(i) + 1];
      if (next !== undefined) toast(`Clip done. Part ${l.videos[next].part} is next when you're ready.`, 'good');
    }
  };
  card.querySelector('[data-start-clip]')?.addEventListener('click', () => setPart(+card.dataset.current, true));
  card.querySelectorAll('.part-chip').forEach((c) => c.addEventListener('click', () => setPart(+c.dataset.part, !!player)));
  card.querySelector('[data-watched]').addEventListener('click', () => markClip(+card.dataset.current, false));
  setPart(+card.dataset.current, false);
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

export function exerciseShell(l, x, opts = {}) {
  const st = get().exercises[x.id];
  const passed = st?.passed;
  return `<section class="card exercise ${passed ? 'passed' : ''}" data-ex="${x.id}">
    <div class="ex-head">
      <div><div class="eyebrow">${opts.eyebrow || `${x.kind === 'demo' ? '▶️ Try it' : '⌨️ Your turn'} · ${x.minutes} min`}</div><h2>${esc(x.title)}</h2></div>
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

export function wireExercise(l, x, root, opts = {}) {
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
    const failedRules = (v.structure || []).filter((c) => !c.ok);
    const method = failedRules.length ? `<div class="method ${v.methodOnly ? 'method-only' : ''}">
        <strong>${v.methodOnly ? '🎯 Your output is right, but the method is not the one this exercise teaches.' : '🎯 Method checks'}</strong>
        <ul>${failedRules.map((c) => `<li>${esc(c.msg)}</li>`).join('')}</ul>
        ${v.methodOnly ? '<p class="small muted">Getting the right answer the intended way is what builds the skill, so this counts once the method matches.</p>' : ''}
      </div>` : '';
    if (failedRules.length) rememberMistakes(l, x, failedRules);
    const diff = x.kind === 'stdout' && !v.outputOk && v.compiled ? `<div class="diff"><div><div class="label">Expected</div><pre>${esc(x.expected)}</pre></div><div><div class="label">Your output</div><pre>${esc(v.raw.stdout)}</pre></div></div>` : '';
    const tips = v.tips?.length ? `<div class="tips"><strong>What the error means</strong><ul>${v.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '';
    resultEl.innerHTML = `<div class="verdict ${v.ok ? 'pass' : 'fail'}">
        <span class="verdict-icon">${v.ok ? '✓' : '✗'}</span>
        <div><strong>${v.ok ? pickPraise() : 'Not yet.'}</strong> <span class="muted">${esc(v.summary)}</span></div>
      </div>
      ${method}${checks && !v.methodOnly ? `<ul class="checks">${checks}</ul>` : ''}${diff}${tips}
      ${(!v.ok && !v.methodOnly) || v.raw.stderr.includes('warning') ? outputBlock(x.kind === 'stdout' ? v.raw.stdout : '', v.raw.stderr, v.raw.success, true) : ''}`;
    if (!v.ok) {
      // Adaptive help: from the second miss, release the next hint automatically.
      if (attempts() >= 2 && hintN < (x.hints?.length || 0)) box.querySelector('[data-hint]')?.click();
    }
    if (v.ok) {
      const first = !get().exercises[x.id]?.passed;
      update((s) => { s.exercises[x.id].passed = true; });
      box.classList.add('passed');
      box.querySelector('.ex-status').textContent = '✓ Passed';
      const xp = opts.xp ?? 30;
      if (first) { markAct(opts.actId || `${l.id}:ex:${x.id}`, x.minutes, xp); celebrate(box.querySelector('.verdict'), xp); }
      else confetti(box.querySelector('.verdict'));
      if (opts.onPass) opts.onPass(first); else checkLessonComplete(l, root);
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

// A method you missed becomes a flashcard, so it comes back in spaced review.
function rememberMistakes(l, x, failed) {
  update((s) => {
    s.customCards ||= {};
    failed.forEach((c) => {
      const id = `${x.id}:method:${(x.rules || []).findIndex((r) => r.msg === c.msg)}`;
      if (!s.customCards[id]) {
        s.customCards[id] = { id, lessonId: l.id, moduleId: l.moduleId, front: `In "${x.title}", what is the right way to do it?`, back: c.msg };
        s.cards[id] ||= { box: 0, due: todayKey(), reviews: 0, lapses: 0 };
      }
    });
  });
}

const PRAISE = ['Nailed it!', 'Compiles and passes. Lovely.', 'The borrow checker approves.', 'Clean pass!', 'Ferris is proud of you. 🦀', 'Spot on.'];
const pickPraise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];

export function outputBlock(stdout, stderr, success, compact = false) {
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
