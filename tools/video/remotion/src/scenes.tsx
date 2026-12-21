import React from "react";
import { Arrow, Box, C, CodeLine, MONO, SANS, T, ease } from "./kit";

type P = { t: number };

/** Code card on the left; shown = characters typed so far. */
const Panel: React.FC<{ lines: string[]; shown?: number }> = ({ lines, shown }) => {
  let left = shown;
  return (<g>
    <Box x0={60} y0={90} x1={640} y1={470} fill={C.card} stroke={C.line} />
    <T x={84} y={104} size={18} fill={C.muted} font={MONO}>main.rs</T>
    {lines.map((ln, i) => {
      if (left !== undefined && left <= 0) return null;
      const el = <CodeLine key={i} x={84} y={150 + 46 * i} text={ln} size={26} upto={left === undefined ? undefined : Math.max(0, left)} />;
      if (left !== undefined) left -= ln.length + 1;
      return el;
    })}
  </g>);
};

/** Stack frames on the right, heap blocks below, arrows from a stack slot to a heap block. */
const Memory: React.FC<{ vars: [string, string][]; heaps: [string, string][]; arrows: [string, string, string][]; faded?: string[]; grow?: number }> = ({ vars, heaps, arrows, faded = [], grow = 1 }) => {
  const slots: Record<string, [number, number]> = {}, blocks: Record<string, [number, number]> = {};
  vars.forEach(([n], i) => { slots[n] = [700 + 180 * i + 80, 244]; });
  heaps.forEach(([h], i) => { blocks[h] = [700 + 230 * i + 100, 330]; });
  return (<g>
    <T x={700} y={96} size={18} fill={C.stack} weight={700}>STACK</T>
    <T x={700} y={300} size={18} fill={C.heap} weight={700}>HEAP</T>
    {vars.map(([name, val], i) => {
      const x0 = 700 + 180 * i, y0 = 124, dead = faded.includes(name);
      return (<g key={name}>
        <Box x0={x0} y0={y0} x1={x0 + 160} y1={y0 + 120} fill={dead ? "#221e22" : "#181e2c"} stroke={dead ? C.bad : C.stack} />
        <T x={x0 + 14} y={y0 + 10} size={26} fill={dead ? C.muted : C.ink} weight={700}>{name}</T>
        <T x={x0 + 14} y={y0 + 52} size={18} fill={C.muted} font={MONO}>{val}</T>
        {dead && <><line x1={x0 + 10} y1={y0 + 110} x2={x0 + 150} y2={y0 + 10} stroke={C.bad} strokeWidth={4} strokeLinecap="round" />
          <T x={x0 + 80} y={y0 + 140} size={20} fill={C.bad} weight={700} anchor="middle">moved</T></>}
      </g>);
    })}
    {heaps.map(([hid, text], i) => {
      const x0 = 700 + 230 * i, y0 = 330;
      return (<g key={hid}><Box x0={x0} y0={y0} x1={x0 + 200} y1={y0 + 80} fill="#2c2414" stroke={C.heap} />
        <T x={x0 + 100} y={y0 + 40} size={28} fill={C.heap} font={MONO} anchor="middle" mid>{text}</T></g>);
    })}
    {arrows.map(([s, h, col], i) => slots[s] && blocks[h] ? <Arrow key={i} a={slots[s]} b={blocks[h]} col={(C as any)[col]} grow={grow} /> : null)}
  </g>);
};

const S1 = ['let a = String::from("hi");'];
const S2 = [...S1, "let b = a;"];
const S3 = [...S2, 'println!("{a}");   // error'];
const C1 = ['let a = String::from("hi");', "let b = a.clone();", 'println!("{a} {b}");'];
const B1 = ['let a = String::from("hi");', "let b = &a;", 'println!("{a} {b}");'];
const K1 = ["let x = 5;", "let y = x;", 'println!("{x} {y}");   // fine'];
const chars = (ls: string[]) => ls.reduce((n, l) => n + l.length + 1, 0);
const A = ["ptr len=2"];

export const Title: React.FC<P> = ({ t }) => {
  const a = ease(t * 3);
  return (<g opacity={a}>
    <T x={640} y={250 - 20 * (1 - a)} size={64} fill={C.ink} weight={700} anchor="middle" mid>Move, clone and copy</T>
    <T x={640} y={330} size={30} fill={C.muted} anchor="middle" mid>Who owns a String, and what happens when you assign it</T>
    <T x={640} y={400} size={24} fill={C.accent} weight={700} anchor="middle" mid>Module 4 · Ownership</T>
  </g>);
};

export const Owner: React.FC<P> = ({ t }) => (<g>
  <Panel lines={S1} shown={S1[0].length * ease(t * 1.6)} />
  {t > 0.4 && <Memory vars={[["a", A[0]]]} heaps={[["h", '"hi"']]} arrows={[["a", "h", "stack"]]} grow={ease((t - 0.4) * 4)} />}
</g>);

export const Move: React.FC<P> = ({ t }) => {
  const typed = S1[0].length + 1 + S2[1].length * ease(t * 2.2);
  return (<g>
    <Panel lines={S2} shown={typed} />
    {t < 0.5 ? <Memory vars={[["a", A[0]]]} heaps={[["h", '"hi"']]} arrows={[["a", "h", "stack"]]} />
      : <Memory vars={[["a", A[0]], ["b", A[0]]]} heaps={[["h", '"hi"']]} arrows={[["b", "h", "teal"]]} faded={["a"]} grow={ease((t - 0.5) * 4)} />}
  </g>);
};

export const ErrorScene: React.FC<P> = ({ t }) => (<g>
  <Panel lines={S3} />
  <Memory vars={[["a", A[0]], ["b", A[0]]]} heaps={[["h", '"hi"']]} arrows={[["b", "h", "teal"]]} faded={["a"]} />
  {t > 0.2 && <g opacity={ease((t - 0.2) * 5)}>
    <Box x0={60} y0={486} x1={1220} y1={560} fill="#3c1418" stroke={C.bad} />
    <T x={80} y={498} size={24} fill={C.bad} font={MONO}>error[E0382]: borrow of moved value: `a`</T>
    <T x={80} y={532} size={20} fill={C.muted} font={MONO}>value moved here: let b = a;</T>
  </g>}
</g>);

export const Clone: React.FC<P> = ({ t }) => (<g>
  <Panel lines={C1} shown={chars(C1) * ease(t * 1.8)} />
  {t > 0.5 && <Memory vars={[["a", A[0]], ["b", A[0]]]} heaps={[["h", '"hi"'], ["h2", '"hi"']]} arrows={[["a", "h", "stack"], ["b", "h2", "teal"]]} grow={ease((t - 0.5) * 4)} />}
</g>);

export const Borrow: React.FC<P> = ({ t }) => (<g>
  <Panel lines={B1} shown={chars(B1) * ease(t * 1.8)} />
  {t > 0.5 && <g opacity={ease((t - 0.5) * 4)}>
    <Memory vars={[["a", A[0]], ["b", "&a"]]} heaps={[["h", '"hi"']]} arrows={[["a", "h", "stack"]]} />
    <Arrow a={[880, 184]} b={[860, 184]} col={C.violet} />
    <T x={880} y={260} size={20} fill={C.violet}>b points at a</T>
  </g>}
</g>);

export const Copy: React.FC<P> = ({ t }) => (<g>
  <Panel lines={K1} shown={chars(K1) * ease(t * 1.8)} />
  {t > 0.5 && <g opacity={ease((t - 0.5) * 4)}><Memory vars={[["x", "5"], ["y", "5"]]} heaps={[]} arrows={[]} /></g>}
</g>);

export const Rules: React.FC<P> = ({ t }) => {
  const rules: [string, string, string][] = [
    ["Assigning a String moves it.", "The old name can no longer be used.", C.bad],
    [".clone() makes a second copy.", "Two owners, two heap blocks. It costs time and memory.", C.teal],
    ["&a borrows without moving.", "Small Copy types like i32 and bool are copied for free.", C.violet]];
  return (<g>
    <T x={640} y={110} size={48} fill={C.ink} weight={700} anchor="middle" mid>Three rules to remember</T>
    {rules.map(([a, b, col], i) => {
      const o = ease((t * 3 - i * 0.7) * 2); if (o <= 0) return null; const y = 190 + 130 * i;
      return (<g key={i} opacity={o} transform={`translate(0 ${12 * (1 - o)})`}>
        <Box x0={140} y0={y} x1={1140} y1={y + 104} fill={C.card} stroke={col} />
        <T x={176} y={y + 18} size={32} fill={col} weight={700}>{a}</T>
        <T x={176} y={y + 62} size={24} fill={C.muted}>{b}</T>
      </g>);
    })}
  </g>);
};

export const SCENES: Record<string, React.FC<P>> = { title: Title, owner: Owner, move: Move, error: ErrorScene, clone: Clone, borrow: Borrow, copy: Copy, rules: Rules };
