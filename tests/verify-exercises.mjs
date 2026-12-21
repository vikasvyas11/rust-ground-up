// Compiles every exercise's reference solution with the same hidden checker the app uses,
// and fails if any solution does not pass. Also checks that starters do NOT already pass.
// Run: node tests/verify-exercises.mjs   (needs rustc on PATH)
import { MODULES } from '../js/content/curriculum.js';
import { buildProgram, judge } from '../js/runner-core.js';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const dir = mkdtempSync(join(tmpdir(), 'rgu-'));
let ok = 0, bad = 0, n = 0, wrongSamples = 0;
const only = process.argv[2];

function run(ex, code, tag) {
  const src = buildProgram(ex, code);
  const file = join(dir, `${ex.id}-${tag}.rs`);
  const bin = join(dir, `${ex.id}-${tag}`);
  writeFileSync(file, src);
  const c = spawnSync('rustc', ['--edition', '2021', '-A', 'warnings', '-o', bin, file], { encoding: 'utf8' });
  if (c.status !== 0) return { success: false, stdout: '', stderr: c.stderr };
  const r = spawnSync(bin, [], { encoding: 'utf8', timeout: 10000 });
  return { success: r.status === 0, stdout: r.stdout, stderr: r.stderr };
}

for (const m of MODULES) for (const l of m.lessons) for (const ex of l.exercises) {
  if (ex.kind === 'demo') continue;
  if (only && !ex.id.includes(only)) continue;
  n++;
  const res = run(ex, ex.solution, 'sol');
  const v = judge(ex, res, ex.solution);
  if (!v.ok) {
    bad++;
    console.log(`✘ ${l.id} ${ex.id}: ${v.summary}`);
    console.log(res.stderr.split('\n').slice(0, 15).join('\n'));
    v.checks.filter((c) => !c.ok).forEach((c) => console.log('   ', c.name, c.msg || ''));
    v.structure.filter((c) => !c.ok).forEach((c) => console.log('    rule:', c.msg));
    continue;
  }
  const st = judge(ex, run(ex, ex.starter || '', 'start'), ex.starter || '');
  if (st.ok) { bad++; console.log(`✘ ${ex.id}: the starter code already passes`); continue; }
  let wrongOk = true;
  (ex.wrong || []).forEach((w, k) => {
    const wv = judge(ex, run(ex, w, `wrong${k}`), w);
    if (wv.ok) { wrongOk = false; console.log(`✘ ${ex.id}: wrong-method sample ${k} was accepted`); }
    else if (!wv.methodOnly) { wrongOk = false; console.log(`✘ ${ex.id}: wrong-method sample ${k} should give the right output and fail only on method (${wv.summary})`); }
    else wrongSamples++;
  });
  if (!wrongOk) { bad++; continue; }
  ok++;
}
console.log(`\n${ok}/${n} exercises verified; ${wrongSamples} right-output-wrong-method samples correctly rejected`);
process.exit(bad ? 1 : 0);
