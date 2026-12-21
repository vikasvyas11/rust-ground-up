export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function ytEmbed(v, from, to) {
  const s = Math.floor(from ?? toSec(v.start));
  const e = to ?? (v.end ? toSec(v.end) : undefined);
  const params = new URLSearchParams({ start: String(s), rel: '0', modestbranding: '1', playsinline: '1' });
  if (e) params.set('end', String(Math.floor(e)));
  return `https://www.youtube-nocookie.com/embed/${v.yt}?${params}`;
}
export const ytLink = (v, from) => `https://www.youtube.com/watch?v=${v.yt}${from || v.start ? `&t=${Math.floor(from ?? toSec(v.start))}s` : ''}`;

export function toSec(t) {
  if (typeof t === 'number') return t;
  if (!t) return 0;
  return t.split(':').map(Number).reduce((a, n) => a * 60 + n, 0);
}

export function fmtDate(key, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, opts);
}

export function fmtMin(min) {
  min = Math.round(min);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function ring(pct, size = 44, stroke = 5, label = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(1, pct)));
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="${Math.round(pct * 100)}% complete">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    ${label ? `<text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" class="ring-text">${label}</text>` : ''}
  </svg>`;
}
