// Interactive memory diagrams: step through code and watch the stack and heap change.
// Pictures plus words together help memory (dual coding; Mayer's multimedia principle).
import { highlightRust } from './md.js';

const S = (n, v, extra = {}) => ({ n, v, ...extra });
const H = (id, v, extra = {}) => ({ id, v, ...extra });

export const SCENARIOS = {
  'stack-heap': {
    title: 'Stack and heap',
    code: ['fn main() {', '    let age = 31;', '    let name = String::from("Ferry");', '}'],
    steps: [
      { line: 0, stack: [], heap: [], note: 'A function starts. Its local values will live on the stack: fast, fixed-size, cleaned up automatically.' },
      { line: 1, stack: [S('age', '31')], heap: [], note: 'An i32 has a known, fixed size (4 bytes), so the whole value sits right on the stack.' },
      { line: 2, stack: [S('age', '31'), S('name', 'ptr | len 5 | cap 5', { to: 'h1' })], heap: [H('h1', '"Ferry"')], note: 'A String can grow, so its text lives on the heap. The stack holds a small "handle": pointer, length and capacity.' },
      { line: 3, stack: [], heap: [H('h1', '"Ferry"', { freed: true })], note: 'At the closing brace, name goes out of scope. Rust calls drop and frees the heap memory. No garbage collector needed.' },
    ],
  },
  'ownership-move': {
    title: 'Move',
    code: ['let s1 = String::from("hi");', 'let s2 = s1;', 'println!("{}", s1);'],
    steps: [
      { line: 0, stack: [S('s1', 'ptr', { to: 'h1' })], heap: [H('h1', '"hi"')], note: 's1 owns the heap text "hi". Every value has exactly one owner.' },
      { line: 1, stack: [S('s1', 'ptr', { moved: true }), S('s2', 'ptr', { to: 'h1' })], heap: [H('h1', '"hi"')], note: 'let s2 = s1 copies only the handle and MOVES ownership. s1 is no longer valid, so the text is never freed twice.' },
      { line: 2, stack: [S('s1', 'moved', { moved: true, error: true }), S('s2', 'ptr', { to: 'h1' })], heap: [H('h1', '"hi"')], error: 'error[E0382]: borrow of moved value: `s1`', note: 'Using s1 after the move is a compile error. The compiler caught a bug before the program ever ran.' },
    ],
  },
  'ownership-clone': {
    title: 'Clone',
    code: ['let s1 = String::from("hi");', 'let s2 = s1.clone();', 'println!("{} {}", s1, s2);'],
    steps: [
      { line: 0, stack: [S('s1', 'ptr', { to: 'h1' })], heap: [H('h1', '"hi"')], note: 's1 owns "hi".' },
      { line: 1, stack: [S('s1', 'ptr', { to: 'h1' }), S('s2', 'ptr', { to: 'h2' })], heap: [H('h1', '"hi"'), H('h2', '"hi"', { fresh: true })], note: '.clone() makes a deep copy: new heap memory, new owner. It costs time and memory, so Rust makes you ask for it.' },
      { line: 2, stack: [S('s1', 'ptr', { to: 'h1' }), S('s2', 'ptr', { to: 'h2' })], heap: [H('h1', '"hi"'), H('h2', '"hi"')], note: 'Both are valid. Each will be dropped on its own at the end of scope.' },
    ],
  },
  'ownership-copy': {
    title: 'Copy types',
    code: ['let x = 5;', 'let y = x;', 'println!("{} {}", x, y);'],
    steps: [
      { line: 0, stack: [S('x', '5')], heap: [], note: 'Integers live entirely on the stack.' },
      { line: 1, stack: [S('x', '5'), S('y', '5', { fresh: true })], heap: [], note: 'Small fixed-size types implement Copy: the bits are duplicated and both stay valid. No move happens.' },
      { line: 2, stack: [S('x', '5'), S('y', '5')], heap: [], note: 'Copy types: integers, floats, bool, char, and tuples of Copy types.' },
    ],
  },
  borrow: {
    title: 'Borrowing',
    code: ['let s = String::from("data");', 'let r1 = &s;', 'let r2 = &s;', 'println!("{} {}", r1, r2);', 'let m = &mut s; // needs `let mut s`'],
    steps: [
      { line: 0, stack: [S('s', 'ptr', { to: 'h1' })], heap: [H('h1', '"data"')], note: 's owns the text.' },
      { line: 1, stack: [S('s', 'ptr', { to: 'h1' }), S('r1', '&s', { ref: 's' })], heap: [H('h1', '"data"')], note: 'r1 BORROWS s: a reference that points at s without taking ownership.' },
      { line: 2, stack: [S('s', 'ptr', { to: 'h1' }), S('r1', '&s', { ref: 's' }), S('r2', '&s', { ref: 's' })], heap: [H('h1', '"data"')], note: 'Any number of shared (&) borrows may exist at once. Many readers are fine.' },
      { line: 3, stack: [S('s', 'ptr', { to: 'h1' }), S('r1', '&s', { ref: 's' }), S('r2', '&s', { ref: 's' })], heap: [H('h1', '"data"')], note: 'After this line r1 and r2 are no longer used, so their borrows end here.' },
      { line: 4, stack: [S('s', 'ptr', { to: 'h1' }), S('m', '&mut s', { ref: 's', mut: true })], heap: [H('h1', '"data"')], note: 'A &mut borrow is exclusive: while it is alive, no other borrow may exist. One writer OR many readers, never both.' },
    ],
  },
  'drop-scope': {
    title: 'Scope and drop',
    code: ['let outer = String::from("A");', '{', '    let inner = String::from("B");', '}', 'println!("{}", outer);'],
    steps: [
      { line: 0, stack: [S('outer', 'ptr', { to: 'h1' })], heap: [H('h1', '"A"')], note: 'outer is created.' },
      { line: 2, stack: [S('outer', 'ptr', { to: 'h1' }), S('inner', 'ptr', { to: 'h2' })], heap: [H('h1', '"A"'), H('h2', '"B"')], note: 'Inside the block, inner is created.' },
      { line: 3, stack: [S('outer', 'ptr', { to: 'h1' })], heap: [H('h1', '"A"'), H('h2', '"B"', { freed: true })], note: 'The block ends: inner goes out of scope and "B" is freed right here, at a point you can see in the code.' },
      { line: 4, stack: [S('outer', 'ptr', { to: 'h1' })], heap: [H('h1', '"A"')], note: 'outer is still alive until the end of its own scope.' },
    ],
  },
};

export function mountViz(el, name) {
  const sc = SCENARIOS[name];
  if (!sc) return;
  let i = 0;
  el.classList.add('viz');
  el.innerHTML = `
    <div class="viz-head"><span class="viz-badge">Memory view</span><strong>${sc.title}</strong></div>
    <div class="viz-body">
      <pre class="viz-code">${sc.code.map((l, n) => `<div class="viz-line" data-n="${n}">${highlightRust(l) || ' '}</div>`).join('')}</pre>
      <svg class="viz-svg" viewBox="0 0 640 260" role="img" aria-label="Stack and heap diagram"></svg>
    </div>
    <p class="viz-note" aria-live="polite"></p>
    <div class="viz-controls">
      <button class="btn btn-ghost" data-prev>◀ Back</button>
      <div class="viz-dots"></div>
      <button class="btn btn-primary" data-next>Step ▶</button>
    </div>`;
  const svg = el.querySelector('svg');
  const dots = el.querySelector('.viz-dots');
  dots.innerHTML = sc.steps.map(() => '<span></span>').join('');
  const render = () => {
    const st = sc.steps[i];
    el.querySelectorAll('.viz-line').forEach((l) => l.classList.toggle('active', +l.dataset.n === st.line));
    [...dots.children].forEach((d, n) => d.classList.toggle('on', n <= i));
    el.querySelector('.viz-note').innerHTML = (st.error ? `<span class="viz-err">${st.error}</span><br>` : '') + st.note;
    svg.innerHTML = draw(st);
    el.querySelector('[data-prev]').disabled = i === 0;
    el.querySelector('[data-next]').textContent = i === sc.steps.length - 1 ? '↺ Restart' : 'Step ▶';
  };
  el.querySelector('[data-next]').onclick = () => { i = i === sc.steps.length - 1 ? 0 : i + 1; render(); };
  el.querySelector('[data-prev]').onclick = () => { i = Math.max(0, i - 1); render(); };
  render();
}

function draw(st) {
  const rowY = (k) => 52 + k * 50;
  const pos = {};
  const parts = [
    `<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor"/></marker></defs>`,
    `<text x="44" y="26" class="viz-col">STACK</text><text x="380" y="26" class="viz-col">HEAP</text>`,
    `<line x1="332" y1="14" x2="332" y2="250" class="viz-divider"/>`,
  ];
  st.heap.forEach((h, k) => {
    const y = rowY(k);
    pos[h.id] = { x: 380, y: y + 17 };
    parts.push(`<g class="viz-heap ${h.freed ? 'freed' : ''} ${h.fresh ? 'fresh' : ''}"><rect x="380" y="${y}" width="230" height="34" rx="9"/><text x="395" y="${y + 22}">${h.v}${h.freed ? '  ✕ freed' : ''}</text></g>`);
  });
  st.stack.forEach((s, k) => {
    const y = rowY(k);
    pos['s:' + s.n] = { x: 44, y: y + 17 };
    const cls = ['viz-stack', s.moved && 'moved', s.error && 'error', s.fresh && 'fresh', s.mut && 'mut'].filter(Boolean).join(' ');
    parts.push(`<g class="${cls}"><rect x="44" y="${y}" width="240" height="34" rx="9"/><text x="58" y="${y + 22}" class="viz-name">${s.n}</text><text x="128" y="${y + 22}" class="viz-val">${s.v}</text></g>`);
    if (s.to && pos[s.to]) {
      parts.push(`<path class="viz-arrow" d="M284,${y + 17} C330,${y + 17} 330,${pos[s.to].y} ${pos[s.to].x - 2},${pos[s.to].y}" marker-end="url(#arr)"/>`);
    }
    if (s.ref && pos['s:' + s.ref]) {
      const t = pos['s:' + s.ref];
      parts.push(`<path class="viz-arrow viz-ref ${s.mut ? 'mut' : ''}" d="M44,${y + 17} C10,${y + 17} 10,${t.y} 42,${t.y}" marker-end="url(#arr)"/>`);
    }
  });
  return parts.join('');
}
