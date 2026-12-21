// node finish.mjs <lesson>: copies the render to ../../../videos, writes the WebVTT captions from timeline.json.
import fs from "node:fs";
const name = process.argv[2], tl = JSON.parse(fs.readFileSync(`public/${name}/timeline.json`, "utf8"));
const ts = (f) => { const s = f / tl.fps; return `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}:${(s % 60).toFixed(3).padStart(6, "0")}`; };
const cues = tl.scenes.flatMap((s) => s.sentences.map((x, i) => `${ts(x.f0)} --> ${ts(x.f1)}\n${x.c}\n`));
fs.writeFileSync(`../../../videos/${name}.vtt`, ["WEBVTT", "", ...cues].join("\n"));
fs.copyFileSync(`out/${name}.mp4`, `../../../videos/${name}.mp4`);
