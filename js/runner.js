// Runs Rust code through the official Rust Playground (play.rust-lang.org).
// The Playground compiles on its servers, so this needs an internet connection.
import { buildProgram, judge, explainError } from './runner-core.js';

const BASE = 'https://play.rust-lang.org';
const EDITION = '2021';

async function postJSON(url, body, timeoutMs = 45000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Playground answered ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

/** Compile and run a full Rust program. Returns { success, stdout, stderr }. */
export async function runRust(code, { mode = 'debug' } = {}) {
  try {
    const r = await postJSON(`${BASE}/execute`, {
      channel: 'stable',
      mode,
      edition: EDITION,
      crateType: 'bin',
      tests: false,
      code,
      backtrace: false,
    });
    return { success: !!r.success, stdout: r.stdout || '', stderr: r.stderr || '' };
  } catch (first) {
    // Fallback: the older endpoint that mdBook uses for runnable examples.
    try {
      const r = await postJSON(`${BASE}/evaluate.json`, {
        version: 'stable',
        optimize: '0',
        code,
        edition: EDITION,
      });
      const failed = !!r.error;
      return { success: !failed, stdout: failed ? '' : r.result || '', stderr: failed ? r.error : '' };
    } catch (second) {
      return {
        success: false,
        stdout: '',
        stderr: `Could not reach the Rust Playground (${first.message}). Check your connection, or use "Open in Playground".`,
        offline: true,
      };
    }
  }
}

/** Run a learner's attempt at an exercise and judge it. */
export async function checkExercise(exercise, userCode) {
  const program = buildProgram(exercise, userCode);
  const raw = await runRust(program);
  const verdict = judge(exercise, raw, userCode);
  return { ...verdict, raw, tips: explainError(raw.stderr) };
}

export function playgroundUrl(code) {
  return `${BASE}/?version=stable&mode=debug&edition=${EDITION}&code=${encodeURIComponent(code)}`;
}
