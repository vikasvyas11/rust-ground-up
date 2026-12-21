// Builds js/content/curriculum.js from the Markdown files in content/.
// Run: node tools/build-content.mjs
// The app has no build step at runtime; this only regenerates the course data file.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'content');
const files = readdirSync(dir).filter((f) => f.endsWith('.md')).sort();

const modules = [];
const projects = [];
let mod = null, lesson = null, ex = null, proj = null, field = null, target = null;

const fence = (txt) => {
  const m = txt.match(/```[\w]*\n([\s\S]*?)\n```/);
  return m ? m[1] : txt.trim();
};
const list = (txt) => txt.split('\n').filter((l) => /^\s*-\s+/.test(l)).map((l) => l.replace(/^\s*-\s+/, '').trim());

function finishField() {
  if (!target || !field) return;
  const raw = target.__buf.join('\n').replace(/^\n+|\s+$/g, '');
  target.__buf = [];
  switch (field) {
    case 'starter': case 'solution': case 'expected': case 'example': target[field] = fence(raw); break;
    case 'goals': case 'skills': case 'hints': case 'stretch': case 'steps': case 'practice': case 'evidence': target[field] = list(raw); break;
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
  const lines = readFileSync(join(dir, f), 'utf8').replace(/\r/g, '').split('\n');
  let inFence = false;
  for (const line of lines) {
    if (line.startsWith('```')) inFence = !inFence;
    if (!inFence) {
      let m;
      if ((m = line.match(/^# MODULE\s+(\S+)\s*\|\s*(.+?)\s*\|\s*(.+)$/))) {
        finishField(); mod = { id: m[1], title: m[2], summary: m[3], lessons: [] }; modules.push(mod); lesson = null; open(mod); continue;
      }
      if ((m = line.match(/^# PROJECT\s+(\S+)\s*\|\s*(.+?)\s*\|\s*after=(\S+)\s*\|\s*hours=([\d.]+)/))) {
        finishField(); proj = { id: m[1], title: m[2], after: m[3], hours: +m[4] }; projects.push(proj); mod = null; lesson = null; open(proj); continue;
      }
      if ((m = line.match(/^## LESSON\s+(\S+)\s*\|\s*(.+)$/))) {
        finishField(); lesson = { id: m[1], title: m[2], videos: [], exercises: [] }; mod.lessons.push(lesson); open(lesson); continue;
      }
      if ((m = line.match(/^### EXERCISE\s+(\S+)\s*\|\s*(.+?)\s*\|\s*(stdout|tests|demo)\s*\|\s*(\d+)/))) {
        finishField(); ex = { id: m[1], title: m[2], kind: m[3], minutes: +m[4] }; lesson.exercises.push(ex); open(ex); continue;
      }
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

const strip = (o) => { if (o && typeof o === 'object') { delete o.__buf; Object.values(o).forEach(strip); } return o; };
strip(modules); strip(projects);

// Sanity checks so a typo fails the build instead of the app.
const ids = new Set();
for (const m of modules) for (const l of m.lessons) {
  if (ids.has(l.id)) throw new Error(`Duplicate lesson id ${l.id}`);
  ids.add(l.id);
  for (const x of l.exercises) {
    if (x.kind !== 'demo' && !x.solution) throw new Error(`Exercise ${x.id} has no solution`);
    if (x.kind === 'tests' && !(x.tests || []).length) throw new Error(`Exercise ${x.id} has no tests`);
    if (x.kind === 'stdout' && x.expected === undefined) throw new Error(`Exercise ${x.id} has no expected output`);
    if (x.kind !== 'demo' && !(x.rules || []).length) throw new Error(`Exercise ${x.id} has no method rules`);
  }
}

const out = `// GENERATED by tools/build-content.mjs from content/*.md. Edit the Markdown, then rebuild.\nexport const MODULES = ${JSON.stringify(modules, null, 1)};\nexport const PROJECTS = ${JSON.stringify(projects, null, 1)};\n`;
writeFileSync(join(root, 'js/content/curriculum.js'), out);
const lessonCount = modules.reduce((n, m) => n + m.lessons.length, 0);
const exCount = modules.reduce((n, m) => n + m.lessons.reduce((k, l) => k + l.exercises.length, 0), 0);
console.log(`Built ${modules.length} modules, ${lessonCount} lessons, ${exCount} exercises, ${projects.length} projects.`);
