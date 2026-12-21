// Spaced repetition with Leitner boxes. Each correct recall moves a card to a box
// with a longer gap; a miss sends it back to box 0. Gaps grow roughly 2x, in line
// with the spacing research cited on the Science page (Cepeda et al., 2006; 2008).
import { get, update, todayKey, addXP } from './store.js';

export const INTERVALS = [0, 1, 3, 7, 16, 35, 80]; // days until next review, by box

function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return todayKey(dt);
}

/** Put a lesson's cards into the deck (first review is tomorrow: a spaced gap). */
export function enroll(cards) {
  update((s) => {
    for (const c of cards) {
      if (!s.cards[c.id]) s.cards[c.id] = { box: 0, due: addDays(todayKey(), 1), reviews: 0, lapses: 0 };
    }
  });
}

export function dueCards(allCards, limit = 30) {
  const s = get();
  const today = todayKey();
  const due = allCards.filter((c) => s.cards[c.id] && s.cards[c.id].due <= today);
  // Interleave: shuffle so topics mix instead of arriving in blocks (Rohrer & Taylor, 2007).
  for (let i = due.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [due[i], due[j]] = [due[j], due[i]];
  }
  return due.slice(0, limit);
}

/** grade: 0 = again, 1 = hard, 2 = good, 3 = easy */
export function grade(cardId, g) {
  update((s) => {
    const c = s.cards[cardId];
    if (!c) return;
    c.reviews++;
    if (g === 0) { c.box = 0; c.lapses++; }
    else if (g === 1) c.box = Math.max(1, c.box);
    else if (g === 2) c.box = Math.min(INTERVALS.length - 1, c.box + 1);
    else c.box = Math.min(INTERVALS.length - 1, c.box + 2);
    const gap = g === 0 ? 0 : Math.max(1, INTERVALS[c.box]);
    c.due = addDays(todayKey(), g === 0 ? 0 : gap);
  });
  addXP(5, 0.5);
}

export function deckStats(allCards) {
  const s = get();
  const today = todayKey();
  let enrolled = 0, due = 0, mature = 0;
  for (const c of allCards) {
    const st = s.cards[c.id];
    if (!st) continue;
    enrolled++;
    if (st.due <= today) due++;
    if (st.box >= 4) mature++;
  }
  return { enrolled, due, mature };
}
