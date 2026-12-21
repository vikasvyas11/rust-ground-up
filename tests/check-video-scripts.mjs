// Checks every video script in tools/video/lessons/*.json so it renders cleanly on the PC:
// known scene kinds with the data they need, captions short enough for two lines, code that fits the card.
// Run: node tests/check-video-scripts.mjs [file ...]
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const vdir = join(root, 'tools/video/lessons');
const files = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(vdir).filter((f) => f.endsWith('.json')).map((f) => join(vdir, f));
const lessonIds = new Set([...readdirSync(join(root, 'content')).filter((f) => f.endsWith('.md'))
  .flatMap((f) => [...readFileSync(join(root, 'content', f), 'utf8').matchAll(/^## LESSON\s+(\S+)/gm)].map((m) => m[1]))]);
const CUSTOM = new Set(['title', 'owner', 'move', 'error', 'clone', 'borrow', 'copy', 'rules']); // hand-drawn scenes of the pilot

let bad = 0, total = 0;
const err = (f, msg) => { bad++; console.log(`✘ ${basename(f)}: ${msg}`); };
const len = (s) => [...(s || '')].length;
const lines = (f, where, arr, max, width) => {
  if (!Array.isArray(arr) || !arr.length) return err(f, `${where}: needs lines`);
  if (arr.length > max) err(f, `${where}: ${arr.length} lines, at most ${max}`);
  arr.forEach((l) => { if (len(l) > width) err(f, `${where}: line longer than ${width} characters: ${l}`); });
};

for (const f of files) {
  total++;
  let j;
  try { j = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { err(f, `not valid JSON: ${e.message}`); continue; }
  const name = basename(f, '.json');
  if (j.name !== name) err(f, `"name" must be "${name}"`);
  if (!j.title) err(f, 'needs a title');
  if (j.lesson && !lessonIds.has(j.lesson)) err(f, `unknown lesson ${j.lesson}`);
  const ids = new Set();
  let words = 0;
  for (const [k, sc] of (j.scenes || []).entries()) {
    const w = `scene ${sc.id || k}`;
    if (!sc.id || ids.has(sc.id)) err(f, `${w}: needs a unique id`);
    ids.add(sc.id);
    if (!sc.sentences?.length || sc.sentences.length > 4) err(f, `${w}: needs 1 to 4 sentences`);
    for (const s of sc.sentences || []) {
      if (!s.c) err(f, `${w}: sentence without "c"`);
      if (len(s.c) > 170) err(f, `${w}: caption over 170 characters (two lines on screen): ${s.c}`);
      words += (s.s || s.c || '').split(/\s+/).length;
    }
    const d = sc.data || {};
    switch (sc.kind) {
      case undefined: if (!CUSTOM.has(sc.id)) err(f, `${w}: needs a "kind"`); break;
      case 'title': if (!d.title || len(d.title) > 40) err(f, `${w}: title of 1 to 40 characters`); if (len(d.subtitle) > 70) err(f, `${w}: subtitle over 70`); break;
      case 'code': lines(f, w, d.lines, 9, 60); if (len(d.note) > 70) err(f, `${w}: note over 70 characters`); break;
      case 'compare': lines(f, `${w} left`, d.left?.lines, 9, 40); lines(f, `${w} right`, d.right?.lines, 9, 40); if (!d.left?.label || !d.right?.label) err(f, `${w}: both sides need a label`); break;
      case 'output': lines(f, w, d.lines, 8, 56); break;
      case 'error': lines(f, w, d.lines, 7, 60); if (!d.error || len(d.error) > 60) err(f, `${w}: error line of 1 to 60 characters`); if (len(d.detail) > 70) err(f, `${w}: detail over 70`); break;
      case 'memory': if (!(d.stack || []).length || d.stack.length > 4 || (d.heap || []).length > 3) err(f, `${w}: 1 to 4 stack slots and at most 3 heap blocks`); break;
      case 'bullets': if (!d.heading || !(d.items || []).length || d.items.length > 5 || d.items.some((x) => len(x) > 60)) err(f, `${w}: heading and 1 to 5 items of at most 60 characters`); break;
      case 'flow': if (!(d.steps || []).length || d.steps.length > 5 || d.steps.some((x) => len(x) > 40)) err(f, `${w}: 1 to 5 steps of at most 40 characters`); break;
      default: err(f, `${w}: unknown kind ${sc.kind}`);
    }
  }
  const sec = Math.round(words / 2.5); // about 150 spoken words a minute
  if (sec < 45 || sec > 330) err(f, `about ${sec} s of speech; aim for 60 to 300`);
}
console.log(`${total} scripts checked, ${bad} problems`);
process.exit(bad ? 1 : 0);
