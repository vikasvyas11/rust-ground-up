import React from "react";
import { C, MONO, SANS, ease, CodeLine, Box, Arrow, T } from "./kit";

// Data-driven scenes, so a lesson needs only a JSON script (tools/video/lessons/<name>.json), no new drawing code.
// Every scene draws on a 1280x720 grid (scaled to 1080p) and keeps the bottom 150 px free for captions.
// Kinds and their "data":
//   title    { title, subtitle?, tag? }
//   code     { file?, lines: string[], highlight?: number[], note?: string, tone?: "good"|"bad"|"teal"|"violet" }
//   compare  { left: { label, lines }, right: { label, lines } }            e.g. Python beside Rust
//   output   { command?, lines: string[], ok?: boolean }                    a terminal
//   error    { lines: string[], error: string, detail?: string }             code, then the compiler error
//   memory   { stack: [name, value, "moved"?][], heap: [id, text][], arrows: [from, to, colour?][] }
//   bullets  { heading, items: string[] }
//   flow     { heading?, steps: string[] }                                  boxes joined by arrows
type P = { t: number; data: any };
const tone = (k?: string) => (k === "bad" ? C.bad : k === "teal" ? C.teal : k === "violet" ? C.violet : C.good);
const typed = (lines: string[], t: number) => lines.reduce((n, l) => n + l.length + 1, 0) * ease(t);

const CodeCard: React.FC<{ x0: number; y0: number; x1: number; lines: string[]; shown: number; file?: string; highlight?: number[]; size?: number }> =
  ({ x0, y0, x1, lines, shown, file, highlight = [], size = 26 }) => {
    const lh = size * 1.75, y1 = y0 + 64 + lh * Math.max(1, lines.length);
    let left = shown;
    return (<g>
      <Box x0={x0} y0={y0} x1={x1} y1={y1} fill={C.card} stroke={C.line} />
      {file && <T x={x0 + 24} y={y0 + 14} size={18} fill={C.muted} font={MONO}>{file}</T>}
      {lines.map((ln, i) => {
        const y = y0 + 50 + lh * i, show = Math.max(0, left); left -= ln.length + 1;
        return (<g key={i}>
          {highlight.includes(i) && show >= ln.length && <rect x={x0 + 10} y={y - 6} width={x1 - x0 - 20} height={lh} rx={8} fill={C.accent} opacity={0.14} />}
          <CodeLine x={x0 + 24} y={y} text={ln} size={size} upto={show} />
        </g>);
      })}
    </g>);
  };

const TitleK: React.FC<P> = ({ t, data }) => {
  const a = ease(t * 3);
  return (<g opacity={a}>
    <T x={640} y={240 - 20 * (1 - a)} size={60} fill={C.ink} weight={700} anchor="middle" mid>{data.title}</T>
    {data.subtitle && <T x={640} y={322} size={28} fill={C.muted} anchor="middle" mid>{data.subtitle}</T>}
    {data.tag && <T x={640} y={392} size={24} fill={C.accent} weight={700} anchor="middle" mid>{data.tag}</T>}
  </g>);
};

const CodeK: React.FC<P> = ({ t, data }) => {
  const lines: string[] = data.lines || [];
  const size = lines.length > 8 ? 22 : 26;
  return (<g>
    <CodeCard x0={120} y0={70} x1={1160} lines={lines} shown={typed(lines, t * 1.6)} file={data.file} highlight={data.highlight} size={size} />
    {data.note && t > 0.62 && <g opacity={ease((t - 0.62) * 5)}>
      <Box x0={120} y0={500} x1={1160} y1={556} fill="#101018" stroke={tone(data.tone)} />
      <T x={146} y={528} size={24} fill={tone(data.tone)} weight={600} mid>{data.note}</T>
    </g>}
  </g>);
};

const CompareK: React.FC<P> = ({ t, data }) => {
  const L = data.left, R = data.right;
  return (<g>
    <T x={330} y={60} size={22} fill={C.muted} weight={700} anchor="middle">{L.label}</T>
    <T x={950} y={60} size={22} fill={C.accent} weight={700} anchor="middle">{R.label}</T>
    <CodeCard x0={40} y0={96} x1={620} lines={L.lines} shown={typed(L.lines, t * 2.2)} size={22} />
    <CodeCard x0={660} y0={96} x1={1240} lines={R.lines} shown={typed(R.lines, Math.max(0, t - 0.35) * 2.2)} size={22} />
  </g>);
};

const OutputK: React.FC<P> = ({ t, data }) => {
  const lines: string[] = data.lines || [];
  const n = Math.floor(lines.length * ease(t * 1.8) + 0.001);
  return (<g>
    <Box x0={160} y0={80} x1={1120} y1={540} fill="#0b0b10" stroke={C.line} />
    {["#f87171", "#fbbf24", "#4ade80"].map((c, i) => <circle key={i} cx={190 + 26 * i} cy={108} r={8} fill={c} />)}
    {data.command && <T x={190} y={140} size={24} fill={C.teal} font={MONO}>{`$ ${data.command}`}</T>}
    {lines.slice(0, n).map((l, i) => <T key={i} x={190} y={(data.command ? 186 : 146) + 38 * i} size={24} fill={data.ok === false ? C.bad : C.ink} font={MONO}>{l}</T>)}
  </g>);
};

const ErrorK: React.FC<P> = ({ t, data }) => {
  const lines: string[] = data.lines || [];
  return (<g>
    <CodeCard x0={120} y0={60} x1={1160} lines={lines} shown={typed(lines, t * 2)} size={24} />
    {t > 0.45 && <g opacity={ease((t - 0.45) * 5)}>
      <Box x0={120} y0={430} x1={1160} y1={data.detail ? 548 : 500} fill="#3c1418" stroke={C.bad} />
      <T x={146} y={446} size={24} fill={C.bad} font={MONO} weight={700}>{data.error}</T>
      {data.detail && <T x={146} y={490} size={20} fill={C.muted} font={MONO}>{data.detail}</T>}
    </g>}
  </g>);
};

const MemoryK: React.FC<P> = ({ t, data }) => {
  const stack: [string, string, string?][] = data.stack || [];
  const heap: [string, string][] = data.heap || [];
  const g = ease(t * 2.5);
  const slot: Record<string, [number, number]> = {}, blk: Record<string, [number, number]> = {};
  return (<g>
    <T x={120} y={70} size={22} fill={C.stack} weight={700}>STACK</T>
    <T x={120} y={300} size={22} fill={C.heap} weight={700}>HEAP</T>
    {stack.map(([name, val, st], i) => {
      const x0 = 120 + 230 * i, y0 = 104, dead = st === "moved"; slot[name] = [x0 + 100, y0 + 130];
      return (<g key={name} opacity={Math.min(1, g * 2 - i * 0.3)}>
        <Box x0={x0} y0={y0} x1={x0 + 200} y1={y0 + 130} fill={dead ? "#221e22" : "#18202e"} stroke={dead ? C.bad : C.stack} />
        <T x={x0 + 18} y={y0 + 14} size={30} fill={dead ? C.muted : C.ink} weight={700} font={MONO}>{name}</T>
        <T x={x0 + 18} y={y0 + 66} size={20} fill={C.muted} font={MONO}>{val}</T>
        {dead && <line x1={x0 + 12} y1={y0 + 118} x2={x0 + 188} y2={y0 + 12} stroke={C.bad} strokeWidth={5} />}
      </g>);
    })}
    {heap.map(([id, text], i) => {
      const x0 = 120 + 300 * i, y0 = 334; blk[id] = [x0 + 130, y0];
      return (<g key={id} opacity={g}>
        <Box x0={x0} y0={y0} x1={x0 + 260} y1={y0 + 96} fill="#2c2414" stroke={C.heap} />
        <T x={x0 + 130} y={y0 + 48} size={30} fill={C.heap} font={MONO} anchor="middle" mid>{text}</T>
      </g>);
    })}
    {(data.arrows || []).map(([a, b, col]: [string, string, string?], i: number) => {
      const from = slot[a], to = blk[b] || slot[b];
      if (!from || !to) return null;
      const c = col === "teal" ? C.teal : col === "violet" ? C.violet : col === "bad" ? C.bad : C.stack;
      return <Arrow key={i} a={from} b={to} col={c} grow={ease((t - 0.25) * 3)} />;
    })}
  </g>);
};

const BulletsK: React.FC<P> = ({ t, data }) => {
  const items: string[] = data.items || [];
  const cols = [C.accent, C.teal, C.violet, C.good, C.stack];
  return (<g>
    <T x={640} y={70} size={44} fill={C.ink} weight={700} anchor="middle" mid>{data.heading}</T>
    {items.map((it, i) => {
      if (t * (items.length + 0.5) < i * 0.9) return null;
      const y = 126 + 92 * i, a = ease((t * (items.length + 0.5) - i * 0.9) * 2);
      return (<g key={i} opacity={a}>
        <Box x0={150} y0={y} x1={1130} y1={y + 74} fill={C.card} stroke={cols[i % cols.length]} />
        <T x={182} y={y + 37} size={27} fill={C.ink} weight={500} mid>{it}</T>
      </g>);
    })}
  </g>);
};

const FlowK: React.FC<P> = ({ t, data }) => {
  const steps: string[] = data.steps || [];
  const n = steps.length, w = Math.min(230, (1100 - 40 * (n - 1)) / n), total = n * w + (n - 1) * 40, x0 = 640 - total / 2;
  return (<g>
    {data.heading && <T x={640} y={110} size={40} fill={C.ink} weight={700} anchor="middle" mid>{data.heading}</T>}
    {steps.map((s, i) => {
      const x = x0 + i * (w + 40), a = ease(t * (n + 1) - i);
      return (<g key={i} opacity={a}>
        <Box x0={x} y0={250} x1={x + w} y1={370} fill={C.card} stroke={[C.stack, C.teal, C.violet, C.accent, C.good][i % 5]} />
        <foreignObject x={x + 10} y={258} width={w - 20} height={104}>
          <div style={{ fontFamily: SANS, fontSize: 22, color: C.ink, height: "100%", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", lineHeight: 1.25 }}>{s}</div>
        </foreignObject>
        {i < n - 1 && a > 0.6 && <Arrow a={[x + w + 4, 310]} b={[x + w + 36, 310]} col={C.muted} />}
      </g>);
    })}
  </g>);
};

export const GENERIC: Record<string, React.FC<P>> = { title: TitleK, code: CodeK, compare: CompareK, output: OutputK, error: ErrorK, memory: MemoryK, bullets: BulletsK, flow: FlowK };
