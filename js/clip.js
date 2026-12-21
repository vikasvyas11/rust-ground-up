// A clip player: plays only [from, to] of a YouTube video and stops there.
// Uses YouTube's own IFrame Player API (the video stays on YouTube; nothing is downloaded).
// YouTube's controls are hidden so the full-length timeline never shows; our own bar covers only the clip.
import { fmtTime } from './planner.js';
import { ytEmbed } from './ui.js';

let apiPromise;
function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ||= new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = reject;
    document.head.appendChild(s);
    setTimeout(() => reject(new Error('timeout')), 12000);
  });
  return apiPromise;
}

const SPEEDS = [1, 1.25, 1.5, 2];

/**
 * Mount a clip into `host`. opts: { yt, from, to, title, autoplay, onEnd }
 * Returns { destroy }.
 */
export function mountClip(host, opts) {
  const { yt, from, to, title } = opts;
  const len = Math.max(1, to - from);
  host.innerHTML = `
    <div class="clip">
      <div class="clip-screen"><div class="clip-target"></div><div class="clip-cover" hidden><button class="clip-replay">↺ Replay clip</button></div></div>
      <div class="clip-bar" role="toolbar" aria-label="Clip controls">
        <button class="clip-btn" data-act="play" aria-label="Play">▶</button>
        <button class="clip-btn" data-act="back" aria-label="Back 10 seconds">↶10</button>
        <div class="clip-track" title="Seek within this clip"><div class="clip-fill"></div></div>
        <span class="clip-time">0:00 / ${fmtTime(len)}</span>
        <button class="clip-btn" data-act="fwd" aria-label="Forward 10 seconds">10↷</button>
        <button class="clip-btn" data-act="speed" aria-label="Playback speed">1×</button>
        <button class="clip-btn" data-big aria-label="Big player" title="Big player (Esc to close)">⤢</button>
      </div>
    </div>`;
  const q = (s) => host.querySelector(s);
  let player, timer, readyTimer, speedI = 0, destroyed = false, fellBack = false;

  const fallback = () => {
    if (destroyed || fellBack) return;
    fellBack = true;
    player = null;
    clearInterval(timer);
    const screen = q('.clip-screen');
    screen.querySelectorAll('iframe, .clip-target').forEach((n) => n.remove());
    q('.clip-cover').hidden = true;
    // API unavailable: the plain embed still honours start and end.
    screen.insertAdjacentHTML('afterbegin', `<iframe src="${ytEmbed({ yt }, from, to)}&autoplay=${opts.autoplay ? 1 : 0}" title="${title || 'Video clip'}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`);
    q('.clip-bar').innerHTML = `<span class="clip-time">Clip ${fmtTime(from)} → ${fmtTime(to)} (${fmtTime(len)}); the player stops at the end.</span><button class="clip-btn" data-big aria-label="Big player" title="Big player (Esc to close)">⤢</button>`;
  };

  const show = (t) => {
    const rel = Math.min(len, Math.max(0, t - from));
    q('.clip-fill').style.width = `${(rel / len) * 100}%`;
    q('.clip-time').textContent = `${fmtTime(rel)} / ${fmtTime(len)}`;
  };

  const finish = () => {
    player.pauseVideo();
    player.seekTo(from, true);
    show(to);
    q('.clip-cover').hidden = false;
    q('[data-act="play"]').textContent = '▶';
    opts.onEnd?.();
  };

  const tick = () => {
    if (!player?.getCurrentTime) return;
    const t = player.getCurrentTime();
    if (t >= to - 0.3) return finish();
    if (t < from - 1.5) player.seekTo(from, true);
    show(t);
  };

  // ?plainvideo=1 forces YouTube's plain embed (it still honours start and end).
  const plain = /[?&]plainvideo=1/.test(location.search);
  (plain ? Promise.reject(new Error('plain')) : loadApi())
    .then((YT) => {
      if (destroyed) return;
      readyTimer = setTimeout(() => { try { player?.destroy(); } catch {} fallback(); }, 15000);
      player = new YT.Player(q('.clip-target'), {
        host: 'https://www.youtube-nocookie.com',
        videoId: yt,
        playerVars: { start: Math.floor(from), end: Math.ceil(to), controls: 0, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3, disablekb: 1, autoplay: opts.autoplay ? 1 : 0 },
        events: {
          onReady: () => { clearTimeout(readyTimer); try { const d = player.getDuration(); if (d > 0) opts.onDuration?.(d); } catch {} },
          // A video that refuses the controlled player (error 101/150, region or
          // network blocks) gets YouTube's plain embed, which still stops at `to`.
          onError: () => { clearTimeout(readyTimer); clearInterval(timer); try { player.destroy(); } catch {} fallback(); },
          onStateChange: (e) => {
            const playing = e.data === YT.PlayerState.PLAYING;
            q('[data-act="play"]').textContent = playing ? '❚❚' : '▶';
            clearInterval(timer);
            if (playing) { q('.clip-cover').hidden = true; timer = setInterval(tick, 250); }
            if (e.data === YT.PlayerState.ENDED) finish();
          },
        },
      });
    })
    .catch(fallback);

  // Big player: the same frame grows to most of the screen inside the app; playback carries on.
  host.addEventListener('click', (e) => { if (e.target.closest('[data-big]')) toggleBig(host); });

  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act], .clip-replay, .clip-track');
    if (!b || !player?.getPlayerState) return;
    const t = player.getCurrentTime();
    if (b.classList.contains('clip-replay')) { player.seekTo(from, true); player.playVideo(); return; }
    if (b.classList.contains('clip-track')) {
      const r = b.getBoundingClientRect();
      player.seekTo(from + ((e.clientX - r.left) / r.width) * len, true);
      return;
    }
    switch (b.dataset.act) {
      case 'play': player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo(); break;
      case 'back': player.seekTo(Math.max(from, t - 10), true); break;
      case 'fwd': player.seekTo(Math.min(to - 1, t + 10), true); break;
      case 'speed': speedI = (speedI + 1) % SPEEDS.length; player.setPlaybackRate(SPEEDS[speedI]); b.textContent = `${SPEEDS[speedI]}×`; break;
    }
  });

  return { destroy() { destroyed = true; clearInterval(timer); clearTimeout(readyTimer); if (host.classList.contains('big')) toggleBig(host); player?.destroy?.(); } };
}

let bigHost = null;
export function toggleBig(host) {
  const on = !host.classList.contains('big');
  if (on && bigHost && bigHost !== host) toggleBig(bigHost);
  host.classList.toggle('big', on);
  document.body.classList.toggle('big-video', on);
  host.querySelectorAll('[data-big]').forEach((b) => { b.textContent = on ? '✕' : '⤢'; b.setAttribute('aria-label', on ? 'Close big player' : 'Big player'); });
  bigHost = on ? host : null;
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bigHost) toggleBig(bigHost); });
document.addEventListener('click', (e) => { if (bigHost && e.target.classList?.contains('big-backdrop')) toggleBig(bigHost); });
if (typeof document !== 'undefined' && !document.querySelector('.big-backdrop')) document.body?.insertAdjacentHTML('beforeend', '<div class="big-backdrop" aria-hidden="true"></div>');
