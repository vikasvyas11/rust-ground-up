import React from "react";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

export const SANS = loadInter().fontFamily;
export const MONO = loadMono().fontFamily;
export const C = {
  bg: "#14131b", card: "#201f2b", ink: "#eceaf4", muted: "#a19eb2", accent: "#ff6a2b", teal: "#2dd4bf",
  violet: "#a78bfa", bad: "#f87171", good: "#4ade80", stack: "#38bdf8", heap: "#fbbf24", line: "#3c3a50",
};
export const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

const KW = new Set(["fn", "let", "mut", "println!", "String", "from", "clone", "struct", "impl", "return", "if", "else", "for", "in", "match", "use"]);

/** One line of Rust with light syntax colours; upto = characters shown (typing effect). */
export const CodeLine: React.FC<{ x: number; y: number; text: string; size?: number; upto?: number }> = ({ x, y, text, size = 30, upto }) => {
  const s = upto === undefined ? text : text.slice(0, Math.max(0, Math.floor(upto)));
  const toks: [string, string][] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '"') { let j = s.indexOf('"', i + 1); j = j < 0 ? s.length : j + 1; toks.push([s.slice(i, j), C.good]); i = j; }
    else if (/[A-Za-z_]/.test(ch)) { let j = i; while (j < s.length && /[A-Za-z0-9_!]/.test(s[j])) j++; const t = s.slice(i, j); toks.push([t, KW.has(t) ? C.accent : C.ink]); i = j; }
    else if (s.startsWith("//", i)) { toks.push([s.slice(i), C.muted]); i = s.length; }
    else { toks.push([ch, C.ink]); i++; }
  }
  return (
    <text x={x} y={y} fontFamily={MONO} fontSize={size} dominantBaseline="text-before-edge" xmlSpace="preserve" style={{ whiteSpace: "pre" }}>
      {toks.map(([t, c], k) => <tspan key={k} fill={c}>{t}</tspan>)}
    </text>
  );
};

export const Box: React.FC<{ x0: number; y0: number; x1: number; y1: number; fill: string; stroke?: string; r?: number }> = ({ x0, y0, x1, y1, fill, stroke, r = 14 }) => (
  <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={r} fill={fill} stroke={stroke} strokeWidth={stroke ? 2 : 0} />
);

export const Arrow: React.FC<{ a: [number, number]; b: [number, number]; col: string; grow?: number }> = ({ a, b, col, grow = 1 }) => {
  const e: [number, number] = [a[0] + (b[0] - a[0]) * grow, a[1] + (b[1] - a[1]) * grow];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 14;
  const p = (d: number): string => `${e[0] - L * Math.cos(ang + d)},${e[1] - L * Math.sin(ang + d)}`;
  return (<g opacity={Math.min(1, grow * 3)}><line x1={a[0]} y1={a[1]} x2={e[0]} y2={e[1]} stroke={col} strokeWidth={4} strokeLinecap="round" /><polygon points={`${e[0]},${e[1]} ${p(-0.45)} ${p(0.45)}`} fill={col} /></g>);
};

export const T: React.FC<{ x: number; y: number; size: number; fill: string; font?: string; weight?: number; anchor?: "start" | "middle" | "end"; mid?: boolean; children: React.ReactNode }> =
  ({ x, y, size, fill, font = SANS, weight = 400, anchor = "start", mid, children }) => (
    <text x={x} y={y} fontSize={size} fill={fill} fontFamily={font} fontWeight={weight} textAnchor={anchor} dominantBaseline={mid ? "central" : "text-before-edge"}>{children}</text>
  );
