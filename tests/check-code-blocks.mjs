// Compiles every ```rust,check block in content/*.md and tools/video/lessons/*.json (std only, edition 2021).
//   ```rust,check       a whole program (with fn main) that must compile and run without panicking
//   ```rust,check-fail  a whole program that must NOT compile (used to show a compiler error on purpose)
// In video scripts, a scene with "program": "<rust source>" is checked the same way ("programFails": true for the second kind).
// Run: node tests/check-code-blocks.mjs [file ...]
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { tmpdir, cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'rgu-blocks-'));
const args = process.argv.slice(2);
const files = args.length ? args : [
  ...readdirSync(join(root, 'content')).filter((f) => f.endsWith('.md')).map((f) => join(root, 'content', f)),
  ...readdirSync(join(root, 'tools/video/lessons')).filter((f) => f.endsWith('.json')).map((f) => join(root, 'tools/video/lessons', f)),
];

const blocks = [];
for (const f of files) {
  const txt = readFileSync(f, 'utf8');
  if (f.endsWith('.json')) {
    const j = JSON.parse(txt);
    (j.scenes || []).forEach((sc, k) => { if (sc.program) blocks.push({ where: `${basename(f)} scene ${sc.id || k}`, code: sc.program, fail: !!sc.programFails }); });
    continue;
  }
  const lines = txt.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^```rust,(check|check-fail)\s*$/);
    if (!m) continue;
    const start = i + 1, buf = [];
    for (i++; i < lines.length && !/^```/.test(lines[i]); i++) buf.push(lines[i]);
    blocks.push({ where: `${basename(f)}:${start}`, code: buf.join('\n'), fail: m[1] === 'check-fail' });
  }
}

const sh = (cmd, a, timeout) => new Promise((res) => {
  const p = spawn(cmd, a, { timeout }); let err = '';
  p.stderr.on('data', (d) => (err += d)); p.stdout.on('data', () => {});
  p.on('close', (status) => res({ status, err })); p.on('error', (e) => res({ status: -1, err: String(e) }));
});

let bad = 0, n = 0, i = 0;
await Promise.all(Array.from({ length: Math.max(2, Math.min(8, cpus().length)) }, async () => {
  while (i < blocks.length) {
    const b = blocks[i]; const k = i++;
    const src = join(dir, `b${k}.rs`), bin = join(dir, `b${k}`);
    writeFileSync(src, b.code);
    const c = await sh('rustc', ['--edition', '2021', '-A', 'warnings', '-o', bin, src], 60000);
    n++;
    if (b.fail) { if (c.status === 0) { bad++; console.log(`✘ ${b.where}: expected a compile error, but it compiled`); } continue; }
    if (c.status !== 0) { bad++; console.log(`✘ ${b.where}: does not compile\n${c.err.split('\n').slice(0, 12).join('\n')}`); continue; }
    const r = await sh(bin, [], 10000);
    if (r.status !== 0) { bad++; console.log(`✘ ${b.where}: compiled but failed when run\n${r.err.split('\n').slice(0, 6).join('\n')}`); }
  }
}));
console.log(`${n - bad}/${n} checked code blocks OK`);
process.exit(bad ? 1 : 0);
