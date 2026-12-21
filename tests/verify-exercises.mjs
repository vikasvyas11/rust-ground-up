// Compiles every exercise's reference solution with the same hidden checker the app uses,
// and fails if any solution does not pass. Also checks that starters do NOT already pass,
// that "refactor" starters fail only on method, and that "predict" programs print what the key says.
// Run: node tests/verify-exercises.mjs                 (all lesson and practice exercises; needs rustc)
//      node tests/verify-exercises.mjs some-id         (only ids containing "some-id")
//      node tests/verify-exercises.mjs --file content/practice/m04.md   (one practice file, nothing written)
import { buildProgram, judge } from '../js/runner-core.js';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir, cpus } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'rgu-'));
const args = process.argv.slice(2);
const fileArg = args.includes('--file') ? args[args.indexOf('--file') + 1] : null;
const only = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--file');

let MODULES;
if (fileArg) {
  const out = join(dir, 'parsed.json');
  const b = spawnSync('node', [join(root, 'tools/build-content.mjs'), '--file', fileArg, '--emit', out], { encoding: 'utf8' });
  if (b.status !== 0) { console.log(b.stdout, b.stderr); process.exit(1); }
  MODULES = JSON.parse(readFileSync(out, 'utf8')).modules;
} else {
  MODULES = (await import('../js/content/curriculum.js')).MODULES;
  const { PRACTICE } = await import('../js/content/practice.js');
  for (const m of MODULES) for (const l of m.lessons) l.practice = PRACTICE[l.id] || [];
}

const sh = (cmd, a, timeout) => new Promise((res) => {
  const p = spawn(cmd, a, { timeout });
  let stdout = '', stderr = '';
  p.stdout.on('data', (d) => (stdout += d));
  p.stderr.on('data', (d) => (stderr += d));
  p.on('close', (status) => res({ status, stdout, stderr }));
  p.on('error', (e) => res({ status: -1, stdout, stderr: String(e) }));
});

let seq = 0;
async function run(src) {
  const k = seq++;
  const file = join(dir, `p${k}.rs`), bin = join(dir, `p${k}`);
  writeFileSync(file, src);
  const c = await sh('rustc', ['--edition', '2021', '-A', 'warnings', '-o', bin, file], 60000);
  if (c.status !== 0) return { success: false, stdout: '', stderr: c.stderr };
  const r = await sh(bin, [], 10000);
  return { success: r.status === 0, stdout: r.stdout, stderr: r.stderr };
}
const norm = (s) => (s || '').replace(/\r\n/g, '\n').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();

async function verify(ex) {
  const errs = [];
  if (ex.kind === 'predict') {
    const r = await run(ex.code);
    if (!r.success) errs.push(`the program does not compile or run:\n${r.stderr.split('\n').slice(0, 12).join('\n')}`);
    else if (norm(r.stdout) !== norm(ex.expected)) errs.push(`@expected is wrong.\n  expected key:\n${norm(ex.expected)}\n  real output:\n${norm(r.stdout)}`);
    return { errs, wrong: 0 };
  }
  const res = await run(buildProgram(ex, ex.solution));
  const v = judge(ex, res, ex.solution);
  if (!v.ok) {
    errs.push(`solution fails: ${v.summary}`);
    if (res.stderr) errs.push(res.stderr.split('\n').slice(0, 15).join('\n'));
    v.checks.filter((c) => !c.ok).forEach((c) => errs.push(`   ${c.name} ${c.msg || ''}`));
    v.structure.filter((c) => !c.ok).forEach((c) => errs.push(`    rule: ${c.msg}`));
    return { errs, wrong: 0 };
  }
  const st = judge(ex, await run(buildProgram(ex, ex.starter || '')), ex.starter || '');
  if (st.ok) errs.push('the starter code already passes');
  if (ex.type === 'refactor' && !st.methodOnly) errs.push(`a refactor starter must give the right output and fail only on method (${st.summary})`);
  let wrong = 0;
  for (const [k, w] of (ex.wrong || []).entries()) {
    const wv = judge(ex, await run(buildProgram(ex, w)), w);
    if (wv.ok) errs.push(`wrong-method sample ${k} was accepted`);
    else if (!wv.methodOnly) errs.push(`wrong-method sample ${k} should give the right output and fail only on method (${wv.summary})`);
    else wrong++;
  }
  return { errs, wrong };
}

const all = [];
for (const m of MODULES) for (const l of m.lessons) for (const ex of [...l.exercises, ...(l.practice || [])]) {
  if (ex.kind === 'demo') continue;
  if (only && !ex.id.includes(only)) continue;
  if (fileArg && !(l.practice || []).includes(ex)) continue;
  all.push({ ex, l });
}

let ok = 0, bad = 0, wrongSamples = 0, i = 0;
const pool = Math.max(2, Math.min(8, cpus().length));
await Promise.all(Array.from({ length: pool }, async () => {
  while (i < all.length) {
    const { ex, l } = all[i++];
    const r = await verify(ex);
    wrongSamples += r.wrong;
    if (r.errs.length) { bad++; console.log(`✘ ${l.id} ${ex.id}:\n  ${r.errs.join('\n  ')}`); } else ok++;
  }
}));
console.log(`\n${ok}/${all.length} exercises verified; ${wrongSamples} right-output-wrong-method samples correctly rejected`);
process.exit(bad ? 1 : 0);
