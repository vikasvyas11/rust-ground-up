// Shared by the browser app and the Node verification script (tests/verify-exercises.mjs).
// It turns a learner's code plus an exercise definition into one Rust program,
// and reads the program's output back into a pass/fail result.

export const PASS_MARK = '__RGU_RESULT__';

/**
 * Build the full Rust source that gets compiled.
 * - kind "stdout": the learner writes a whole program; we compare what it prints.
 * - kind "tests":  the learner writes functions/types; we append a hidden `main`
 *                  that runs each check inside catch_unwind and reports results.
 */
export function buildProgram(exercise, userCode) {
  if (exercise.kind !== 'tests') return userCode;
  const checks = exercise.tests
    .map(
      (t) =>
        `        (${JSON.stringify(t.name)}, (|| { ${t.code} }) as fn()),`
    )
    .join('\n');
  return `${userCode}

// ----- hidden checker added by rust-ground-up -----
#[allow(dead_code, unused_imports)]
fn main() {
    let checks: Vec<(&str, fn())> = vec![
${checks}
    ];
    std::panic::set_hook(Box::new(|_| {}));
    let mut passed = 0;
    for (name, check) in &checks {
        match std::panic::catch_unwind(*check) {
            Ok(_) => { passed += 1; println!("PASS {}", name); }
            Err(e) => {
                let msg = if let Some(s) = e.downcast_ref::<String>() { s.clone() }
                    else if let Some(s) = e.downcast_ref::<&str>() { s.to_string() }
                    else { String::from("check failed") };
                println!("FAIL {} :: {}", name, msg.replace('\\n', " "));
            }
        }
    }
    println!("${PASS_MARK} {}/{}", passed, checks.len());
}
`;
}

const norm = (s) =>
  (s || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .trim();

/**
 * Judge the result of running the program.
 * Returns { ok, checks: [{name, ok, msg}], summary }.
 */
export function judge(exercise, { success, stdout, stderr }) {
  if (exercise.kind === 'tests') {
    const lines = (stdout || '').split('\n');
    const checks = [];
    let total = exercise.tests.length;
    let passed = 0;
    for (const l of lines) {
      if (l.startsWith('PASS ')) checks.push({ name: l.slice(5), ok: true });
      else if (l.startsWith('FAIL ')) {
        const [name, msg] = l.slice(5).split(' :: ');
        checks.push({ name, ok: false, msg });
      } else if (l.startsWith(PASS_MARK)) {
        const m = l.match(/(\d+)\/(\d+)/);
        if (m) { passed = +m[1]; total = +m[2]; }
      }
    }
    const ran = lines.some((l) => l.startsWith(PASS_MARK));
    const ok = ran && passed === total;
    return {
      ok,
      compiled: ran || !!success,
      checks,
      summary: ran ? `${passed}/${total} checks passed` : 'The program did not finish. Read the compiler message below.',
    };
  }
  const got = norm(stdout);
  const want = norm(exercise.expected);
  const ok = !!success && got === want;
  return {
    ok,
    compiled: !!success,
    checks: [{ name: 'Output matches', ok, msg: ok ? '' : `expected:\n${want}\n\ngot:\n${got}` }],
    summary: ok ? 'Output matches exactly' : success ? 'It ran, but the output is different' : 'It did not compile or it crashed',
  };
}

/** Explain common compiler errors in plain words, for beginners. */
export function explainError(stderr) {
  const tips = [];
  const s = stderr || '';
  const add = (code, text) => { if (s.includes(code)) tips.push(text); };
  add('E0382', 'E0382 "use of moved value": a value was moved to a new owner and then used again. Borrow it with & or call .clone().');
  add('E0384', 'E0384 "cannot assign twice to immutable variable": add mut, as in let mut x = ...');
  add('E0502', 'E0502: you hold a shared borrow (&) while also trying to change the value. Finish using the & before you change it.');
  add('E0499', 'E0499: only one &mut borrow may exist at a time.');
  add('E0308', 'E0308 "mismatched types": the value has a different type from what is expected. Check the function signature and any ; at the end of a returning line.');
  add('E0425', 'E0425 "cannot find value": a name is misspelled, or used outside the block where it was made.');
  add('E0106', 'E0106 "missing lifetime specifier": a returned reference needs a lifetime like <\'a>.');
  add('E0599', 'E0599 "no method found": the type has no method by that name. Check spelling, or whether you need .iter() first.');
  add('E0277', 'E0277 "trait bound not satisfied": the type does not implement a trait the code needs (for example Display or Copy).');
  add('E0596', 'E0596: borrowing as mutable needs the variable itself to be mut.');
  add('E0601', 'E0601: no main function. For this exercise kind, write fn main() { ... }.');
  add('E0428', 'E0428 "defined multiple times": this exercise supplies its own main. Remove your fn main.');
  add('unused', '');
  return tips.filter(Boolean);
}
