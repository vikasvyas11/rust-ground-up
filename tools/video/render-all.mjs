// Render every lesson script that has no video yet: voice (Kokoro) -> Remotion 1080p -> finish.mjs.
// Run from the repo root on the PC:  node tools/video/render-all.mjs [--dry-run] [name ...]
// Env: PYTHON (default "python"), KOKORO_DIR (model folder for narrate_kokoro.py).
import { readdirSync, existsSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const only = args.filter((a) => !a.startsWith('--'));
const names = readdirSync(join(here, 'lessons')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const todo = (only.length ? only : names).filter((n) => only.length || !existsSync(join(root, 'videos', n + '.mp4')));
console.log(`${todo.length} to render: ${todo.join(' ')}`);
if (dry) process.exit(0);

const run = (cmd, cwd) => {
  console.log(`\n> ${cmd}`);
  const r = spawnSync(cmd, { cwd, stdio: 'inherit', shell: true });
  if (r.status !== 0) throw new Error(`failed (${r.status}): ${cmd}`);
};
const py = process.env.PYTHON || 'python';
const remotion = join(here, 'remotion');
if (!existsSync(join(remotion, 'node_modules'))) run('npm install', remotion);
const failed = [];
for (const n of todo) {
  try {
    run(`${py} narrate_kokoro.py ${n} --voice am_puck --speed 1.05`, here);
    writeFileSync(join(remotion, 'props.json'), JSON.stringify({ lesson: n }) + '\n');
    run(`npx remotion render src/index.ts Lesson out/${n}.mp4 --props=./props.json --crf=18 --audio-codec=aac --audio-bitrate=192k`, remotion);
    run(`node finish.mjs ${n}`, remotion);
  } catch (e) { console.error(String(e.message)); failed.push(n); }
}
writeFileSync(join(remotion, 'props.json'), JSON.stringify({ lesson: 'move-clone-copy' }) + '\n');
run('node tools/build-content.mjs', root);
console.log(`\nDone: ${todo.length - failed.length} rendered${failed.length ? `, failed: ${failed.join(' ')}` : ''}. Commit videos/ and js/content/curriculum.js, then push.`);
