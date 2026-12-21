// Run: node tests/planner.test.mjs
import assert from 'node:assert/strict';
import { MODULES, PROJECTS } from '../js/content/index.js';
import { buildActivities, schedule } from '../js/planner.js';
import { DEFAULT_SETTINGS } from '../js/store.js';

const s = { ...DEFAULT_SETTINGS };
const acts = buildActivities(MODULES, PROJECTS, s);
const plan = schedule(acts, s, {});
assert.equal(plan.days[0].date, '2026-12-21', 'starts on Monday 21 December 2026');
for (const d of plan.days) {
  const wd = new Date(d.date + 'T12:00:00').getDay();
  assert.ok(wd >= 1 && wd <= 5, `${d.date} is a weekday`);
  const over = d.items.some((i) => i.over);
  if (!over) assert.ok(d.minutes <= s.minutes + 0.01, `${d.date} fits in ${s.minutes} min (got ${d.minutes})`);
}
// every activity is scheduled exactly once in full
const got = {};
for (const d of plan.days) for (const i of d.items) got[i.id] = (got[i.id] || 0) + i.minutes;
for (const a of acts) assert.ok(got[a.id] >= a.min - 0.01, `${a.id} fully scheduled`);
// video clips stay inside the chapter
for (const d of plan.days) for (const i of d.items) if (i.clip) {
  assert.ok(i.clip.from >= i.act.video.s && i.clip.to <= i.act.video.e && i.clip.to > i.clip.from);
}
const longer = schedule(acts, { ...s, minutes: 60 }, {});
assert.ok(longer.days.length < plan.days.length, 'more minutes per day means fewer days');
const coreOnly = buildActivities(MODULES, PROJECTS, { ...s, includeProjects: false, countVideos: false });
const summary = (p, a) => `${p.days.length} study days, finish ${p.finishDate}, ${Math.round(a.reduce((t, x) => t + x.min, 0) / 60)} h total`;
console.log('20 min/day, Mon-Fri, everything:', summary(plan, acts));
console.log('60 min/day:', summary(longer, acts));
console.log('20 min/day, no videos or projects:', summary(schedule(coreOnly, s, {}), coreOnly));
for (const k of [10, 30, 120]) console.log(`${k} min/day:`, summary(schedule(acts, { ...s, minutes: k }, {}), acts));
console.log('planner tests passed');
