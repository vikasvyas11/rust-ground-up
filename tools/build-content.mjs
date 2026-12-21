// Builds js/content/curriculum.js from the Markdown files in content/.
// Run: node tools/build-content.mjs
// The app has no build step at runtime; this only regenerates the course data file.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'content');
// Optional: --file <path> parses the core lessons plus that one practice file and writes nothing
// (each practice author can check a file alone). --no-write checks everything without writing.
const argv = process.argv.slice(2);
const onlyFile = argv.includes('--file') ? argv[argv.indexOf('--file') + 1] : null;
const noWrite = !!onlyFile || argv.includes('--no-write');
const pdir = join(dir, 'practice');
const coreFiles = readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => join(dir, f));
let practiceFiles = [];
try { practiceFiles = readdirSync(pdir).filter((f) => f.endsWith('.md')).sort().map((f) => join(pdir, f)); } catch {}
if (onlyFile) practiceFiles = [onlyFile];
const files = [...coreFiles, ...practiceFiles];
const practiceBlocks = [];

const modules = [];
const projects = [];
let mod = null, lesson = null, ex = null, proj = null, field = null, target = null;

const fence = (txt) => {
  const m = txt.match(/```[\w]*\n([\s\S]*?)\n```/);
  return m ? m[1] : txt.trim();
};
// @steps: "- " lines (outside code fences) are the steps; any other text (prose, code) is kept as stepsExtra.
const stepList = (txt) => {
  const items = [], extra = []; let fence = false;
  for (const l of txt.split('\n')) {
    if (/^\s*```/.test(l)) fence = !fence;
    if (!fence && /^\s*-\s+/.test(l)) items.push(l.replace(/^\s*-\s+/, '').trim()); else extra.push(l);
  }
  return { items, extra: extra.join('\n').trim() };
};
const list = (txt) => txt.split('\n').filter((l) => /^\s*-\s+/.test(l)).map((l) => l.replace(/^\s*-\s+/, '').trim());

function finishField() {
  if (!target || !field) return;
  const raw = target.__buf.join('\n').replace(/^\n+|\s+$/g, '');
  target.__buf = [];
  switch (field) {
    case 'starter': case 'solution': case 'expected': case 'example': case 'code': target[field] = fence(raw); break;
    case 'goals': case 'skills': case 'hints': case 'stretch': case 'practice': case 'evidence': case 'checks': case 'interview': target[field] = list(raw); break;
    case 'steps': { const { items, extra } = stepList(raw); target.steps = items; if (extra) target.stepsExtra = extra; break; }
    case 'tests':
      target.tests = raw.split('\n').filter((l) => l.includes('::')).map((l) => {
        const i = l.indexOf('::');
        return { name: l.slice(0, i).trim(), code: l.slice(i + 2).trim() };
      });
      break;
    case 'rules': target.rules = parseRules(raw, target.id); break;
    case 'wrong': (target.wrong ||= []).push(fence(raw)); break;
    case 'quiz': target.quiz = parseQuiz(raw, target.id); break;
    case 'cards': target.cards = parseCards(raw, target.id); break;
    default: target[field] = raw;
  }
  field = null;
}

function parseRules(raw, id) {
  return raw.split('\n').filter((l) => l.trim()).map((l) => {
    const i = l.indexOf(' :: ');
    if (i < 0) throw new Error(`Rule without message in ${id}: ${l}`);
    const head = l.slice(0, i).trim(), msg = l.slice(i + 4).trim();
    let m;
    if ((m = head.match(/^(has|not)\s+(.+)$/))) { new RegExp(m[2]); return { kind: m[1], re: m[2], msg }; }
    if ((m = head.match(/^count\s+(.+)\s+(>=|<=|==)\s*(\d+)$/))) { new RegExp(m[1]); return { kind: 'count', re: m[1], op: m[2], n: +m[3], msg }; }
    throw new Error(`Bad rule in ${id}: ${l}`);
  });
}

function parseQuiz(raw, lessonId) {
  const out = [];
  let q = null;
  for (const line of raw.split('\n')) {
    if (line.startsWith('? ')) { if (q) out.push(q); q = { q: line.slice(2), options: [], answer: -1, why: '' }; }
    else if (!q) continue;
    else if (line.startsWith('- ')) q.options.push(line.slice(2));
    else if (line.startsWith('+ ')) { q.answer = q.options.length; q.options.push(line.slice(2)); }
    else if (line.startsWith('= ')) q.why += (q.why ? ' ' : '') + line.slice(2);
    else if (q.options.length === 0) q.q += '\n' + line;
  }
  if (q) out.push(q);
  out.forEach((q, i) => {
    q.id = `${lessonId}:q${i}`;
    q.q = q.q.replace(/\s+$/, '');
    if (q.answer < 0) throw new Error(`Quiz without a correct answer in ${lessonId}: ${q.q}`);
  });
  return out;
}

function parseCards(raw, lessonId) {
  const out = [];
  let c = null;
  for (const line of raw.split('\n')) {
    if (line.startsWith('Q: ')) { if (c) out.push(c); c = { front: line.slice(3), back: '' }; }
    else if (line.startsWith('A: ') && c) c.back = line.slice(3);
    else if (c && line.trim()) { if (c.back) c.back += '\n' + line; else c.front += '\n' + line; }
  }
  if (c) out.push(c);
  return out.map((c, i) => ({ ...c, id: `${lessonId}:c${i}` }));
}

const open = (obj) => { finishField(); target = obj; obj.__buf ||= []; };

for (const f of files) {
  const lines = readFileSync(f, 'utf8').replace(/\r/g, '').split('\n');
  let inFence = false;
  for (const line of lines) {
    if (line.startsWith('```')) inFence = !inFence;
    if (!inFence) {
      let m;
      if ((m = line.match(/^# MODULE\s+(\S+)\s*\|\s*(.+?)\s*\|\s*(.+)$/))) {
        finishField(); mod = { id: m[1], title: m[2], summary: m[3], lessons: [] }; modules.push(mod); lesson = null; open(mod); continue;
      }
      if ((m = line.match(/^# PROJECT\s+(\S+)\s*\|\s*(.+?)\s*\|\s*after=(\S+)\s*\|\s*hours=([\d.]+)/))) {
        finishField(); proj = { id: m[1], title: m[2], after: m[3], hours: +m[4] };
        const extra = line.slice(m[0].length);
        const lv = extra.match(/level=(\d)/); if (lv) proj.level = +lv[1];
        const tier = extra.match(/tier=([\w-]+)/); if (tier) proj.tier = tier[1];
        if (/\boptional\b/.test(extra)) proj.optional = true;
        projects.push(proj); mod = null; lesson = null; open(proj); continue;
      }
      if ((m = line.match(/^## LESSON\s+(\S+)\s*\|\s*(.+)$/))) {
        finishField(); lesson = { id: m[1], title: m[2], videos: [], exercises: [] }; mod.lessons.push(lesson); open(lesson); continue;
      }
      if ((m = line.match(/^## PRACTICE\s+(\S+)\s*$/))) {
        finishField(); lesson = { practiceFor: m[1], exercises: [], file: f }; practiceBlocks.push(lesson); mod = null; open(lesson); continue;
      }
      if ((m = line.match(/^### EXERCISE\s+(\S+)\s*\|\s*(.+?)\s*\|\s*(stdout|tests|demo|predict)\s*\|\s*(\d+)((?:\s*\|\s*\w+=\S+)*)\s*$/))) {
        finishField(); ex = { id: m[1], title: m[2], kind: m[3], minutes: +m[4] };
        for (const kv of (m[5] || '').split('|').map((x) => x.trim()).filter(Boolean)) { const [k, v] = kv.split('='); ex[k] = k === 'level' ? +v : v; }
        if (!lesson) throw new Error(`Exercise ${ex.id} is outside a lesson or practice block`);
        lesson.exercises.push(ex); open(ex); continue;
      }
      if (/^### EXERCISE/.test(line)) throw new Error(`Bad exercise header in ${f}: ${line}`);
      if ((m = line.match(/^@(\w+)\s*(.*)$/))) {
        finishField();
        const key = m[1], rest = m[2].trim();
        if (key === 'videos') { lesson.videoSpec = rest; continue; }
        if (key === 'icon') { target.icon = rest; continue; }
        if (key === 'data') { target.data = rest; }
        field = key;
        if (rest && key !== 'data') target.__buf.push(rest);
        continue;
      }
    }
    if (target && field) target.__buf.push(line);
  }
  finishField();
}

// Project guides need the parts the app shows.
const pIds = new Set();
for (const p of projects) {
  if (pIds.has(p.id)) throw new Error(`Duplicate project id ${p.id}`);
  pIds.add(p.id);
  for (const k of ['summary', 'why', 'data', 'steps', 'skills']) if (!p[k] || (Array.isArray(p[k]) && !p[k].length)) throw new Error(`Project ${p.id} has no @${k}`);
  if (!modules.some((m) => m.id === p.after)) throw new Error(`Project ${p.id}: after=${p.after} is not a module`);
}

// Our own video lessons: a script in tools/video/lessons/<name>.json with "lesson": "<lesson id>" is shown in that
// lesson as soon as its rendered videos/<name>.mp4 exists (the PC renderer writes it with a .vtt and a .jpg).
{
  const vdir = join(root, 'tools/video/lessons');
  let scripts = [];
  try { scripts = readdirSync(vdir).filter((f) => f.endsWith('.json')); } catch {}
  const byId = Object.fromEntries(modules.flatMap((m) => m.lessons.map((l) => [l.id, l])));
  for (const f of scripts) {
    const j = JSON.parse(readFileSync(join(vdir, f), 'utf8'));
    const name = f.replace(/\.json$/, '');
    if (!j.lesson) continue;
    if (!byId[j.lesson]) throw new Error(`Video script ${f}: unknown lesson ${j.lesson}`);
    let vtt = '';
    try { vtt = readFileSync(join(root, 'videos', `${name}.vtt`), 'utf8'); readFileSync(join(root, 'videos', `${name}.mp4`)); } catch { continue; }
    const ends = [...vtt.matchAll(/--> (\d+):(\d+):([\d.]+)/g)].map((m) => +m[1] * 3600 + +m[2] * 60 + +m[3]);
    byId[j.lesson].ownvideo = `videos/${name} | ${j.title} | ${Math.round(Math.max(0, ...ends))}`;
  }
}

// Attach practice blocks to their lessons.
const lessonById = Object.fromEntries(modules.flatMap((m) => m.lessons.map((l) => [l.id, l])));
const TYPES = ['write', 'fix', 'predict', 'blank', 'refactor', 'challenge'];
for (const b of practiceBlocks) {
  const l = lessonById[b.practiceFor];
  if (!l) throw new Error(`PRACTICE block for unknown lesson ${b.practiceFor} in ${b.file}`);
  for (const x of b.exercises) {
    if (!(x.level >= 1 && x.level <= 5)) throw new Error(`Practice ${x.id} needs level=1..5`);
    if (!TYPES.includes(x.type)) throw new Error(`Practice ${x.id} needs type= one of ${TYPES.join(', ')}`);
    if (x.kind === 'predict' && (!x.code || x.expected === undefined)) throw new Error(`Predict ${x.id} needs @code and @expected`);
    if (x.kind === 'demo') throw new Error(`Practice ${x.id} cannot be a demo`);
  }
  (l.practice ||= []).push(...b.exercises);
}

const strip = (o) => { if (o && typeof o === 'object') { delete o.__buf; Object.values(o).forEach(strip); } return o; };
strip(modules); strip(projects);

// Sanity checks so a typo fails the build instead of the app.
const ids = new Set();
const exIds = new Set();
for (const m of modules) for (const l of m.lessons) {
  if (ids.has(l.id)) throw new Error(`Duplicate lesson id ${l.id}`);
  ids.add(l.id);
  for (const x of [...l.exercises, ...(l.practice || [])]) {
    if (exIds.has(x.id)) throw new Error(`Duplicate exercise id ${x.id}`);
    exIds.add(x.id);
    if (x.kind === 'predict') continue;
    if (x.kind !== 'demo' && !x.solution) throw new Error(`Exercise ${x.id} has no solution`);
    if (x.kind === 'tests' && !(x.tests || []).length) throw new Error(`Exercise ${x.id} has no tests`);
    if (x.kind === 'stdout' && x.expected === undefined) throw new Error(`Exercise ${x.id} has no expected output`);
    if (x.kind !== 'demo' && !(x.rules || []).length) throw new Error(`Exercise ${x.id} has no method rules`);
  }
}

// Practice problems go in their own file, loaded only when the practice pages open,
// so the course itself stays quick to load on a phone.
const practiceByLesson = {};
const slim = modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => {
  const { practice, ...rest } = l;
  if (practice?.length) practiceByLesson[l.id] = practice;
  return { ...rest, practiceCount: practice?.length || 0, practiceLevels: (practice || []).map((x) => x.level) };
}) }));
const out = `// GENERATED by tools/build-content.mjs from content/*.md. Edit the Markdown, then rebuild.\nexport const MODULES = ${JSON.stringify(slim)};\nexport const PROJECTS = ${JSON.stringify(projects)};\n`;
const outPractice = `// GENERATED by tools/build-content.mjs from content/practice/*.md. Edit the Markdown, then rebuild.\nexport const PRACTICE = ${JSON.stringify(practiceByLesson)};\n`;
if (!noWrite) { writeFileSync(join(root, 'js/content/curriculum.js'), out); writeFileSync(join(root, 'js/content/practice.js'), outPractice); }
const lessonCount = modules.reduce((n, m) => n + m.lessons.length, 0);
const exCount = modules.reduce((n, m) => n + m.lessons.reduce((k, l) => k + l.exercises.length, 0), 0);
const prCount = modules.reduce((n, m) => n + m.lessons.reduce((k, l) => k + (l.practice || []).length, 0), 0);
console.log(`${noWrite ? 'Checked' : 'Built'} ${modules.length} modules, ${lessonCount} lessons, ${exCount} lesson exercises, ${prCount} practice exercises, ${projects.length} projects.`);
if (argv.includes('--emit')) writeFileSync(argv[argv.indexOf('--emit') + 1], JSON.stringify({ modules, projects }));
