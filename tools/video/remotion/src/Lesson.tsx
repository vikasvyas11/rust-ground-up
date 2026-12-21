import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, SANS, ease } from "./kit";
import { SCENES } from "./scenes";
import { GENERIC } from "./generic";

export type Timeline = { name: string; title: string; fps: number; frames: number; scenes: { id: string; kind?: string; data?: any; from: number; frames: number; sentences: { c: string; f0: number; f1: number }[] }[] };

// A scene with a "kind" is drawn by the data-driven kit in generic.tsx; otherwise by its own drawing in scenes.tsx.
const SceneView: React.FC<{ id: string; kind?: string; data?: any; frames: number }> = ({ id, kind, data, frames }) => {
  const frame = useCurrentFrame(); const t = frame / Math.max(1, frames - 1);
  const G = kind ? GENERIC[kind] : undefined; const S = SCENES[id];
  return <svg viewBox="0 0 1280 720" width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>{G ? <G t={t} data={data || {}} /> : S ? <S t={t} /> : null}</svg>;
};

/** Shows the sentence being spoken; it stays up until the next one starts (or the scene ends). */
const Caption: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const f = useCurrentFrame();
  const all = tl.scenes.flatMap((s) => s.sentences.map((x, i) => ({ ...x, end: i + 1 < s.sentences.length ? s.sentences[i + 1].f0 : s.from + s.frames })));
  const cur = all.find((x) => f >= x.f0 - 3 && f < x.end);
  if (!cur) return null;
  const a = ease((f - (cur.f0 - 3)) / 8);
  return (<div style={{ position: "absolute", left: 135, right: 135, bottom: 40, display: "flex", justifyContent: "center", opacity: a, transform: `translateY(${8 * (1 - a)}px)` }}>
    <div style={{ background: "rgba(10,10,16,0.92)", color: C.ink, fontFamily: SANS, fontSize: 46, lineHeight: 1.35, fontWeight: 500, padding: "18px 38px", borderRadius: 24, textAlign: "center", maxWidth: 1650 }}>{cur.c}</div>
  </div>);
};

export const Lesson: React.FC<{ lesson: string; timeline: Timeline | null }> = ({ lesson, timeline }) => {
  if (!timeline) return null;
  return (<AbsoluteFill style={{ background: C.bg }}>
    {timeline.scenes.map((s) => <Sequence key={s.id} from={s.from} durationInFrames={s.frames}><SceneView id={s.id} kind={s.kind} data={s.data} frames={s.frames} /></Sequence>)}
    <div style={{ position: "absolute", top: 30, right: 36, fontFamily: SANS, fontWeight: 700, fontSize: 27, color: C.muted }}>rust-ground-up</div>
    <Caption tl={timeline} />
    <Audio src={staticFile(`${lesson}/voice.wav`)} />
  </AbsoluteFill>);
};
