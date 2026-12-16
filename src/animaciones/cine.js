// Motor de cinemáticas de las batallas (v2): viñetas del cómic a pantalla completa con cámara
// continua, cortes al ritmo de una música propia por nivel, golpes de zoom, partículas,
// bocadillos, onomatopeyas y postproceso (brillo, viñeteado, grano, franjas de cine).
// Uso: unlockAudio() en un toque del usuario; luego playCinematic(canvas, CINEMATICS[n], { onDone }).

// En el sitio, las imágenes y canciones están en public/assets/cine/.
const BASE = import.meta.env.BASE_URL + 'assets/cine/img/';
const SONGS_BASE = import.meta.env.BASE_URL + 'assets/cine/songs/';

// ---------- Guiones ----------
// Tiempos en pulsos de la música. Plano: img, beats, tr (transición de entrada: cut|flash|whip|fade|zoom),
// cam: {from:[x,y,zoom], to:[x,y,zoom]} (x,y = punto de la viñeta al que mira, 0..1).
// ev: { b: pulso dentro del plano, say/who/x/y | cap | sfx/x/y/rot/big | fx | shake | punch | flash | lines | snd }
export const CINEMATICS = [
  {
    title: 'NIVEL 1', name: 'EL PARCHÍS', color: '#ffcf1f', color2: '#e5262b', end: '¡A JUGAR!', bpm: 128, song: 'parchis',
    track: { src: 'b1-anim.mp3', t0: 0.069, bpm: 129.59, endBeat: 40, hits: [14.5, 19.5, 20.5, 21.5, 24.5, 27, 27.5, 40] },
    shots: [
      { img: 'p13-v1', beats: 6, tr: 'flash', cam: { from: [0.38, 0.45, 1.35], to: [0.34, 0.6, 1.1] },
        ev: [
          { b: 0, snd: 'thud', shake: 16, punch: 0.08, fx: { type: 'dust', x: 0.3, y: 0.9, n: 22 } },
          { b: 0.2, sfx: '¡PLOF!', x: 0.76, y: 0.68, rot: -8, big: 1 },
          { b: 0.5, fx: { type: 'confetti', n: 70 } },
        ] },
      { img: 'p13-v2', beats: 6, tr: 'whip', cam: { from: [0.45, 0.5, 1.1], to: [0.56, 0.36, 1.45] },
        ev: [
          { b: 0, snd: 'fanfare', fx: { type: 'sparkle', x: 0.56, y: 0.3, n: 30 } },
          { b: 0.75, say: '¡Bieeenvenidos al PARCHÍS!', who: 'master', x: 0.27, y: 0.14 },
        ] },
      { img: 'p14-v2', beats: 4, tr: 'zoom', cam: { from: [0.5, 0.4, 1.15], to: [0.5, 0.5, 1.0] },
        ev: [
          { b: 0, snd: 'boing', sfx: '¡BOING!', x: 0.22, y: 0.25, rot: -12, punch: 0.06 },
          { b: 1, snd: 'boing', sfx: '¡BOING!', x: 0.78, y: 0.3, rot: 10, punch: 0.06 },
          { b: 2, snd: 'sparkle', lines: 1, punch: 0.12, flash: 0.5, fx: { type: 'sparkle', x: 0.5, y: 0.45, n: 40 } },
          { b: 2, sfx: '¡CINCO!', x: 0.5, y: 0.82, rot: -4, big: 1 },
        ] },
      { img: 'p15-v4', beats: 6, tr: 'flash', cam: { from: [0.45, 0.42, 1.35], to: [0.46, 0.5, 1.05] },
        ev: [
          { b: 0, snd: 'chomp', shake: 20, punch: 0.14, lines: 1, fx: { type: 'pixels', x: 0.45, y: 0.85, n: 110, color: ['#e5262b', '#ff5a3c', '#b8141a', '#ffd23f'] } },
          { b: 0.1, sfx: '¡CHOMP!', x: 0.8, y: 0.6, rot: 8, big: 1 },
          { b: 1.5, say: '¡ME COMO UNA Y CUENTO VEINTE!', who: 'maria', x: 0.25, y: 0.14 },
        ] },
      { img: 'p17-v1', beats: 9, tr: 'fade', cam: { from: [0.42, 0.62, 1.05], to: [0.56, 0.5, 1.4] },
        ev: [
          { b: 0, snd: 'rumble', shake: 8 },
          { b: 0.5, say: '¡Una BARRERA! ¡Por aquí no pasa nadie!', who: 'master', x: 0.72, y: 0.12 },
          { b: 4.5, say: 'Eso ya lo veremos.', who: 'maria', x: 0.22, y: 0.4 },
        ] },
    ],
  },
  {
    title: 'NIVEL 2', name: 'LA ISLA DE LAS OVEJAS', color: '#8ee05f', color2: '#2b7de9', end: '¡A JUGAR!', bpm: 112, song: 'isla',
    track: { src: 'b2-anim.mp3', t0: 0.841, bpm: 113.96, endBeat: 38.5, hits: [1, 14.5, 16.5, 18, 19.5, 24, 35, 38.5] },
    shots: [
      { img: 'p18-v1', beats: 7, tr: 'flash', cam: { from: [0.78, 0.38, 1.55], to: [0.38, 0.58, 1.05] },
        ev: [
          { b: 0, snd: 'whoosh', fx: { type: 'sparkle', x: 0.12, y: 0.85, n: 30 } },
          { b: 1, cap: 'Siguiente trozo robado del mundo: la sierra de Javi.' },
        ] },
      { img: 'p18-v2', beats: 6, tr: 'whip', cam: { from: [0.38, 0.5, 1.1], to: [0.3, 0.42, 1.4] },
        ev: [
          { b: 0, snd: 'fanfare' },
          { b: 0.5, say: '¡Bieeenvenidos a LA ISLA DE LAS OVEJAS!', who: 'master', x: 0.66, y: 0.12 },
        ] },
      { img: 'p19-v4', beats: 5, tr: 'zoom', cam: { from: [0.5, 0.55, 1.05], to: [0.46, 0.5, 1.3] },
        ev: [
          { b: 0, snd: 'bleat', sfx: '¡BEEE!', x: 0.2, y: 0.22, rot: -10, punch: 0.06 },
          { b: 0.5, fx: { type: 'hearts', x: 0.5, y: 0.3, n: 20 } },
          { b: 2, snd: 'bleat', sfx: '¡BEEEE!', x: 0.8, y: 0.26, rot: 8, punch: 0.06 },
        ] },
      { img: 'p21-v3', beats: 6, tr: 'whip', cam: { from: [0.58, 0.42, 1.35], to: [0.5, 0.5, 1.05] },
        ev: [
          { b: 0.3, say: 'Pues te robo una... ¡PUAJ!', who: 'master', x: 0.72, y: 0.1 },
          { b: 1.5, snd: 'splat', shake: 12, punch: 0.1, fx: { type: 'drops', x: 0.52, y: 0.5, n: 34 } },
          { b: 3, snd: 'giggle', sfx: '¡JIJIJI!', x: 0.22, y: 0.42, rot: -8 },
        ] },
      { img: 'p22-v1', beats: 8, tr: 'fade', cam: { from: [0.5, 0.78, 1.35], to: [0.45, 0.4, 1.1] },
        ev: [
          { b: 0.5, snd: 'bleat' },
          { b: 1.5, say: 'Muy bien, chicas. Vamos a construir.', who: 'maria', x: 0.7, y: 0.12 },
        ] },
    ],
  },
  {
    title: 'NIVEL 3', name: 'LA CONQUISTA TOTAL', color: '#ff6a3c', color2: '#ffd23f', end: '¡A JUGAR!', bpm: 120, song: 'conquista',
    track: { src: 'b3-anim.mp3', t0: 0.97, bpm: 127.83, endBeat: 44, hits: [2.5, 4.5, 5.5, 11, 12, 27.5, 30.5, 37.5, 41, 44] },
    shots: [
      { img: 'p23-v2', beats: 6, tr: 'flash', cam: { from: [0.5, 0.62, 1.1], to: [0.5, 0.36, 1.4] },
        ev: [
          { b: 0, snd: 'fanfare', fx: { type: 'sparkle', x: 0.5, y: 0.6, n: 24 } },
          { b: 0.75, say: '¡Bieeenvenidos a LA CONQUISTA TOTAL!', who: 'master', x: 0.27, y: 0.1 },
        ] },
      { img: 'p24-v1', beats: 6, tr: 'whip', cam: { from: [0.82, 0.6, 1.45], to: [0.55, 0.55, 1.1] },
        ev: [
          { b: 0, snd: 'march', shake: 6 },
          { b: 0, sfx: '¡TRAM!', x: 0.55, y: 0.3, rot: -6, punch: 0.04 },
          { b: 1, sfx: '¡TRAM!', x: 0.76, y: 0.46, rot: 6, shake: 8, punch: 0.05 },
          { b: 2, sfx: '¡TRAM!', x: 0.6, y: 0.7, rot: -4, shake: 10, punch: 0.06 },
        ] },
      { img: 'p24-v3', beats: 5, tr: 'zoom', cam: { from: [0.5, 0.62, 1.35], to: [0.5, 0.42, 1.1] },
        ev: [
          { b: 0.5, snd: 'magic', flash: 0.9, punch: 0.1, fx: { type: 'spiral', x: 0.5, y: 0.5, n: 80 } },
          { b: 0.6, sfx: '¡FLASH!', x: 0.78, y: 0.2, rot: 8, big: 1 },
        ] },
      { img: 'p25-v3', beats: 6, tr: 'whip', cam: { from: [0.72, 0.4, 1.5], to: [0.45, 0.45, 1.05] },
        ev: [
          { b: 0, sfx: 'Aaa... aaa...', x: 0.74, y: 0.16, rot: 0 },
          { b: 2, snd: 'sneeze', shake: 24, punch: 0.16, lines: 1, flash: 0.7, fx: { type: 'web', x: 0.2, y: 0.35, n: 1 } },
          { b: 2.1, sfx: '¡¡ACHÍS!!', x: 0.5, y: 0.75, rot: -6, big: 1 },
        ] },
      { img: 'p27-v2', beats: 8, tr: 'fade', cam: { from: [0.5, 0.55, 1.05], to: [0.55, 0.45, 1.4] },
        ev: [
          { b: 0.75, say: 'Lucas: dados.', who: 'maria', x: 0.22, y: 0.1 },
          { b: 3, snd: 'dice', punch: 0.05, fx: { type: 'sparkle', x: 0.52, y: 0.5, n: 26 } },
        ] },
    ],
  },
  {
    title: 'JEFE FINAL', name: 'EL MÁSTER DESATADO', color: '#ff2e88', color2: '#ffd23f', end: '¡ÚLTIMA TIRADA!', bpm: 140, song: 'jefe',
    track: { src: 'b4-anim.mp3', t0: 0.479, bpm: 144.02, endBeat: 49, hits: [11.5, 18, 29.5, 40.5, 44, 46, 49] },
    shots: [
      { img: 'p28-v1', beats: 10, tr: 'flash', cam: { from: [0.5, 0.2, 1.05], to: [0.5, 0.85, 1.0] },
        ev: [
          { b: 0, snd: 'rumble', shake: 18, punch: 0.1, fx: { type: 'pixels', x: 0.5, y: 0.35, n: 70, color: ['#ff2e2e', '#ffd23f', '#ff7a00'] } },
          { b: 1, say: '¡NUEVA REGLA: GANO YO!', who: 'master', x: 0.5, y: 0.08 },
          { b: 6, shake: 12, snd: 'rumble', punch: 0.05 },
        ] },
      { img: 'p29-v3', beats: 6, tr: 'whip', cam: { from: [0.42, 0.5, 1.4], to: [0.52, 0.45, 1.05] },
        ev: [
          { b: 0, snd: 'zap', lines: 1, punch: 0.1, sfx: '¡ZASSS!', x: 0.2, y: 0.7, rot: -10, big: 1 },
          { b: 1.5, say: '¡Agárrate, Lucas!', who: 'maria', x: 0.75, y: 0.1 },
        ] },
      { img: 'p30-v2', beats: 6, tr: 'cut', cam: { from: [0.6, 0.6, 1.15], to: [0.62, 0.7, 1.5] },
        ev: [
          { b: 0.3, snd: 'shout', shake: 12, punch: 0.08, say: '¡María! ¡Es un DADO!', who: 'javi', x: 0.3, y: 0.1 },
        ] },
      { img: 'p31-v2', beats: 6, tr: 'zoom', cam: { from: [0.32, 0.55, 1.5], to: [0.5, 0.45, 1.05] },
        ev: [
          { b: 1, snd: 'sneeze', shake: 28, punch: 0.18, lines: 1, flash: 0.8, fx: { type: 'web', x: 0.25, y: 0.55, n: 1 } },
          { b: 1.1, sfx: '¡¡¡ACHÍÍÍS!!!', x: 0.55, y: 0.8, rot: -5, big: 1 },
        ] },
      { img: 'p32-v2', beats: 9, tr: 'flash', cam: { from: [0.62, 0.5, 1.1], to: [0.55, 0.45, 1.35] },
        ev: [
          { b: 1, say: 'Que te puedo TIRAR.', who: 'maria', x: 0.22, y: 0.12 },
          { b: 4, snd: 'sparkle', fx: { type: 'sparkle', x: 0.85, y: 0.5, n: 30 } },
        ] },
    ],
  },
];

const TITLE_BEATS = 5, END_BEATS = 6;

// ---------- Utilidades ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t, c = 1.70158) => 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const FONT = '"Bangers","Luckiest Guy","Arial Black","Impact",sans-serif';
let VK = 1; // escala de textos según la pantalla

const cache = new Map();
export function preload(cine) { if (cine.track) loadTrack(cine.track.src); return Promise.all(cine.shots.map((s) => loadImg(s.img))); }
const trackCache = new Map();
function loadTrack(src) {
  if (!trackCache.has(src)) trackCache.set(src, fetch(SONGS_BASE + src).then((r) => { if (!r.ok) throw new Error('song'); return r.arrayBuffer(); }));
  return trackCache.get(src);
}
function decode(ab) {
  return new Promise((res, rej) => { const p = AC.decodeAudioData(ab.slice(0), res, rej); if (p && p.then) p.then(res, rej); });
}
function loadImg(name) {
  if (cache.has(name)) return cache.get(name);
  const p = new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res({ im });
    im.onerror = rej;
    im.src = BASE + name + '.webp';
  });
  cache.set(name, p);
  return p;
}

// ---------- Audio ----------
let AC = null, OUT = null;
/** Toca uno de los sonidos de las cinemáticas (thud, boing, sparkle, fanfare, dice…). */
export function playSound(name) { unlockAudio(); if (AC && SOUNDS[name]) SOUNDS[name](); }

/** Para grabar a vídeo: todo lo que suena sale también por este MediaStream. */
export function grabarAudio() {
  unlockAudio();
  const dest = AC.createMediaStreamDestination();
  OUT.connect(dest);
  return dest.stream;
}
/** Reloj del audio (segundos), para alinear la grabación. */
export function relojAudio() { return AC ? AC.currentTime : 0; }

export function unlockAudio() {
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      const comp = AC.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 4;
      OUT = AC.createGain(); OUT.gain.value = 0.9;
      OUT.connect(comp).connect(AC.destination);
    }
    if (AC.state === 'suspended') AC.resume();
  } catch (e) { AC = null; }
}
function env(g, t, a, d, vol) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function osc(type, f0, f1, t, dur, vol, dest = OUT, a = 0.005) {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, a, dur, vol); o.connect(g).connect(dest); o.start(t); o.stop(t + a + dur + 0.05);
}
let NOISE = null;
function noiseBuf() {
  if (NOISE) return NOISE;
  NOISE = AC.createBuffer(1, AC.sampleRate * 1.5, AC.sampleRate);
  const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return NOISE;
}
function nz(t, dur, vol, type, f0, f1 = f0, q = 1, dest = OUT) {
  const s = AC.createBufferSource(); s.buffer = noiseBuf();
  const f = AC.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = AC.createGain(); env(g, t, 0.003, dur, vol);
  s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
const now = () => AC.currentTime + 0.01;
const SOUNDS = {
  thud: () => { const t = now(); osc('sine', 160, 38, t, 0.45, 0.9); nz(t, 0.3, 0.5, 'lowpass', 900, 120); },
  boing: () => { const t = now(); osc('triangle', 160, 620, t, 0.22, 0.5); osc('sine', 620, 240, t + 0.18, 0.25, 0.35); },
  chomp: () => { const t = now(); nz(t, 0.1, 0.8, 'bandpass', 1400, 300, 1.5); osc('square', 240, 70, t, 0.16, 0.3); nz(t + 0.13, 0.1, 0.7, 'bandpass', 1200, 250, 1.5); osc('sine', 120, 40, t, 0.3, 0.7); },
  fanfare: () => { const t = now(); [523, 659, 784, 1047].forEach((f, i) => { osc('sawtooth', f, f, t + i * 0.09, 0.22, 0.12); osc('square', f * 2, f * 2, t + i * 0.09, 0.15, 0.04); }); },
  sparkle: () => { const t = now(); for (let i = 0; i < 8; i++) osc('sine', 1600 + i * 180, 1700 + i * 200, t + i * 0.04, 0.18, 0.1); },
  rumble: () => { const t = now(); nz(t, 1.4, 0.9, 'lowpass', 160, 60, 0.7); osc('sawtooth', 48, 36, t, 1.2, 0.3); },
  whoosh: () => { const t = now(); nz(t, 0.55, 0.6, 'bandpass', 250, 3000, 0.9); },
  whip: () => { const t = now(); nz(t, 0.22, 0.5, 'bandpass', 600, 4000, 1.2); },
  bleat: () => { const t = now(); const o = AC.createOscillator(), g = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain();
    o.type = 'sawtooth'; o.frequency.value = 420; l.frequency.value = 9; lg.gain.value = 25; l.connect(lg).connect(o.frequency);
    const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 2;
    env(g, t, 0.03, 0.5, 0.5); o.connect(f).connect(g).connect(OUT); o.start(t); l.start(t); o.stop(t + 0.6); l.stop(t + 0.6); },
  splat: () => { const t = now(); nz(t, 0.35, 0.9, 'lowpass', 1500, 150, 1); osc('sine', 300, 50, t, 0.3, 0.5); },
  giggle: () => { const t = now(); [880, 990, 930, 1100, 1040].forEach((f, i) => osc('sine', f, f * 0.8, t + i * 0.1, 0.08, 0.25)); },
  march: () => { const t = now(); for (let i = 0; i < 8; i++) { osc('sine', 100, 40, t + i * 0.25, 0.2, 0.7); nz(t + i * 0.25, 0.1, 0.4, 'bandpass', 600, 300); } },
  magic: () => { const t = now(); for (let i = 0; i < 14; i++) osc('sine', 500 + i * 110, 700 + i * 130, t + i * 0.035, 0.3, 0.09); nz(t, 0.8, 0.25, 'highpass', 3000, 8000); },
  sneeze: () => { const t = now(); osc('sine', 280, 520, t, 0.3, 0.15); nz(t + 0.28, 0.8, 1, 'bandpass', 3500, 500, 0.6); osc('sine', 90, 40, t + 0.28, 0.4, 0.6); },
  dice: () => { const t = now(); for (let i = 0; i < 6; i++) nz(t + i * 0.06 + Math.random() * 0.02, 0.04, 0.7, 'bandpass', 2800, 2000, 5); },
  zap: () => { const t = now(); osc('sawtooth', 1500, 70, t, 0.4, 0.3); nz(t, 0.35, 0.5, 'bandpass', 5000, 600, 1); },
  shout: () => { const t = now(); osc('sawtooth', 240, 330, t, 0.5, 0.15); osc('sawtooth', 360, 500, t, 0.5, 0.08); },
  hit: () => { const t = now(); osc('sine', 120, 35, t, 0.5, 1); nz(t, 0.25, 0.7, 'lowpass', 3000, 200); nz(t, 1.2, 0.18, 'highpass', 4000, 4000); },
  riser: () => { const t = now(); nz(t, 1.0, 0.35, 'bandpass', 300, 5000, 1.5); osc('sawtooth', 200, 800, t, 1.0, 0.05); },
};

// Música: patrones por nivel, programados con el reloj de audio.
const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
const SONGS = {
  parchis: { chords: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], lead: 'square', bass: 'triangle', swing: 0, arp: [0, 1, 2, 1, 0, 2, 1, 2], drums: 'pop' },
  isla: { chords: [[53, 57, 60], [48, 52, 55], [50, 53, 57], [46, 50, 53]], lead: 'triangle', bass: 'sine', swing: 0.12, arp: [0, 2, 1, 2, 0, 2, 1, 2], drums: 'soft' },
  conquista: { chords: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]], lead: 'sawtooth', bass: 'sawtooth', swing: 0, arp: [0, 0, 2, 0, 1, 0, 2, 1], drums: 'march' },
  jefe: { chords: [[52, 55, 59], [48, 52, 55], [50, 54, 57], [47, 51, 54]], lead: 'sawtooth', bass: 'sawtooth', swing: 0, arp: [0, 1, 2, 1, 2, 1, 0, 1], drums: 'rock' },
};
function makeMusic(songName, bpm) {
  if (!AC) return null;
  const S = SONGS[songName], spb = 60 / bpm;
  const bus = AC.createGain(); bus.gain.value = 0.55; bus.connect(OUT);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.connect(bus);
  let next = 0, step = 0, t0 = 0, stopAt = Infinity;
  function play(t, s) {
    const bar = Math.floor(s / 16) % S.chords.length, ch = S.chords[bar], i = s % 16, D = S.drums;
    const kick = D === 'soft' ? i % 8 === 0 : D === 'rock' ? i % 4 === 0 || i === 10 : i % 4 === 0;
    if (kick) osc('sine', 150, 42, t, 0.28, D === 'soft' ? 0.5 : 0.85, lp);
    if ((i === 4 || i === 12) && D !== 'soft') nz(t, 0.16, D === 'rock' ? 0.55 : 0.4, 'bandpass', 1800, 1200, 0.8, lp);
    if (D === 'march' && (i === 14 || i === 15)) nz(t, 0.08, 0.3, 'bandpass', 2000, 1500, 1, lp);
    if (i % 2 === 0 || D === 'rock') nz(t, 0.03, D === 'soft' ? 0.08 : 0.14, 'highpass', 8000, 8000, 1, lp);
    if (i % 4 === 0 || (D === 'rock' && i % 2 === 0)) osc(S.bass, N(ch[0] - 24), N(ch[0] - 24), t, spb * (D === 'rock' ? 0.45 : 0.9), S.bass === 'sawtooth' ? 0.16 : 0.35, lp);
    if (i % 2 === 0) { const n = ch[S.arp[(i / 2) % 8]] + 12; osc(S.lead, N(n), N(n), t, spb * 0.35, S.lead === 'sawtooth' ? 0.045 : 0.07, lp); }
    if (i === 0) ch.forEach((n) => osc('triangle', N(n), N(n), t, spb * 3.8, 0.05, lp, 0.08));
  }
  return {
    start(at) { t0 = at; next = at; step = 0; },
    tick() {
      if (!AC) return;
      const ahead = AC.currentTime + 0.15, st = spb / 4;
      while (next < ahead && next < stopAt) {
        const sw = (step % 2) ? S.swing * st : 0;
        play(next + sw, step); step++; next = t0 + step * st;
      }
    },
    fadeOut(at, dur = 0.8) { bus.gain.setValueAtTime(0.55, at); bus.gain.linearRampToValueAtTime(0.0001, at + dur); stopAt = at + dur; },
    stop() { stopAt = 0; try { bus.disconnect(); } catch (e) {} },
  };
}

// ---------- Partículas (en coordenadas de pantalla) ----------
function spawn(P, fx, R) {
  const cx = R.x + (fx.x ?? 0.5) * R.w, cy = R.y + (fx.y ?? 0.5) * R.h, k = Math.min(R.w, R.h) / 560;
  for (let i = 0; i < fx.n; i++) {
    const a = rnd(0, Math.PI * 2), sp = rnd(140, 600) * k;
    const p = { x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(0.8, 1.6), age: 0,
      size: rnd(6, 14) * k, rot: rnd(0, 6.28), vr: rnd(-8, 8), g: 700 * k, type: fx.type, color: '#fff', z: rnd(0.6, 1.4) };
    if (fx.type === 'confetti') { p.x = R.x + rnd(0, R.w); p.y = R.y - rnd(0, 80 * k); p.vx = rnd(-60, 60) * k; p.vy = rnd(60, 240) * k; p.g = 160 * k; p.color = pick(['#e5262b', '#ffcf1f', '#2b7de9', '#28b463', '#ffffff']); p.life = rnd(1.8, 3); p.size *= p.z; }
    if (fx.type === 'pixels') { p.color = pick(fx.color); p.vy -= 300 * k; p.size = rnd(7, 18) * k * p.z; }
    if (fx.type === 'dust') { p.vy = -Math.abs(p.vy) * 0.35; p.vx *= 1.5; p.g = -30 * k; p.color = 'rgba(255,250,235,0.35)'; p.size = rnd(12, 26) * k; }
    if (fx.type === 'sparkle') { p.g = 0; p.vx *= 0.6; p.vy *= 0.6; p.color = pick(['#fff6b0', '#ffd23f', '#ffffff']); }
    if (fx.type === 'hearts') { p.vy = -rnd(80, 240) * k; p.vx = rnd(-100, 100) * k; p.g = -30 * k; p.color = pick(['#ff4f8b', '#ff7aa8']); p.size = rnd(14, 26) * k; p.life = rnd(1.4, 2.4); }
    if (fx.type === 'drops') { p.vy = -rnd(50, 260) * k; p.color = '#9df07a'; p.size = rnd(6, 12) * k; }
    if (fx.type === 'spiral') { p.r = rnd(20, 60) * k; p.a = a; p.vr = rnd(3, 6); p.g = 0; p.color = pick(['#ffd23f', '#fff6b0', '#ffa500']); p.life = rnd(1.2, 2.2); p.k = k; }
    if (fx.type === 'web') { p.life = 2.6; p.cx = cx; p.cy = cy; p.R = Math.max(R.w, R.h) * 0.9; }
    P.push(p);
  }
}
function stepParticles(ctx, P, dt) {
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.age += dt;
    if (p.age > p.life) { P.splice(i, 1); continue; }
    const a = 1 - p.age / p.life;
    ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6);
    if (p.type === 'web') { drawWeb(ctx, p); ctx.restore(); continue; }
    if (p.type === 'spiral') { p.a += p.vr * dt; p.r += 150 * dt * p.k; }
    else { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; p.vy *= 0.995; }
    p.rot += p.vr * dt;
    let x = p.x, y = p.y;
    if (p.type === 'spiral') { x = p.x + Math.cos(p.a) * p.r; y = p.y + Math.sin(p.a) * p.r * 0.6 - p.age * 90 * p.k; }
    ctx.translate(x, y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
    if (p.type === 'sparkle' || p.type === 'spiral') { ctx.shadowColor = p.color; ctx.shadowBlur = 10; }
    if (p.type === 'confetti') { ctx.scale(1, Math.cos(p.age * 9 + p.rot)); ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); }
    else if (p.type === 'pixels' || p.type === 'spiral') ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    else if (p.type === 'dust') { ctx.beginPath(); ctx.arc(0, 0, p.size * (1 + p.age * 1.5), 0, 7); ctx.fill(); }
    else if (p.type === 'sparkle') star(ctx, p.size * (0.6 + 0.6 * Math.sin(p.age * 12)));
    else if (p.type === 'hearts') heart(ctx, p.size);
    else { ctx.beginPath(); ctx.ellipse(0, 0, p.size * 0.6, p.size, 0, 0, 7); ctx.fill(); }
    ctx.restore();
  }
}
function star(ctx, s) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.28 : s; const a = i * Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fill();
}
function heart(ctx, s) {
  ctx.beginPath(); ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s, -s * 0.3, -s * 0.4, -s, 0, -s * 0.4);
  ctx.bezierCurveTo(s * 0.4, -s, s, -s * 0.3, 0, s * 0.35); ctx.fill();
}
function drawWeb(ctx, p) {
  const t = clamp(p.age / 0.45, 0, 1), R = p.R * easeOutBack(t, 1.2);
  ctx.strokeStyle = 'rgba(225,255,215,0.95)'; ctx.lineWidth = 3; ctx.shadowColor = '#9dff7a'; ctx.shadowBlur = 14;
  const spokes = 16;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(p.cx, p.cy); ctx.lineTo(p.cx + Math.cos(a) * R, p.cy + Math.sin(a) * R); ctx.stroke();
  }
  for (let r = 0.1; r < 1; r += 0.1) {
    ctx.beginPath();
    for (let i = 0; i <= spokes; i++) {
      const a = (i / spokes) * Math.PI * 2, rr = R * r * (i % 2 ? 0.93 : 1);
      ctx.lineTo(p.cx + Math.cos(a) * rr, p.cy + Math.sin(a) * rr);
    }
    ctx.stroke();
  }
}

// ---------- Textos de cómic ----------
function wrap(ctx, text, maxW) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function bubble(ctx, b, R, age, left) {
  const fs = Math.round(clamp(30 * VK, 16, 48));
  const s = easeOutBack(clamp(age / 0.3, 0, 1), 2.2);
  const out = clamp(left / 0.2, 0, 1);
  if (s <= 0 || out <= 0) return;
  ctx.save(); ctx.font = `${fs}px ${FONT}`;
  const lines = wrap(ctx, b.text, Math.min(R.w * 0.62, fs * 16));
  const lw = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const padX = fs * 0.75, padY = fs * 0.5, w = lw + padX * 2, h = lines.length * fs * 1.12 + padY * 2;
  let x = R.x + b.x * R.w - w / 2, y = R.y + b.y * R.h;
  x = clamp(x, R.x + 10, R.x + R.w - w - 10); y = clamp(y, R.y + 10, R.y + R.h - h - fs * 1.4);
  const cx = x + w / 2, cy = y + h / 2, bob = Math.sin(age * 3) * fs * 0.06;
  ctx.globalAlpha = out;
  ctx.translate(cx, cy + bob); ctx.scale(s, s); ctx.rotate((b.x > 0.5 ? 1 : -1) * 0.015); ctx.translate(-cx, -cy);
  const pal = { master: ['#16092e', '#ffd23f', '#ffd23f'], maria: ['#ffffff', '#141414', '#141414'], javi: ['#fff6cf', '#141414', '#141414'] };
  const [bg, fg, line] = pal[b.who] || pal.maria;
  const lwid = Math.max(3, fs * 0.13), r = Math.min(h / 2, fs * 0.9);
  const tx = cx + (b.x > 0.5 ? -w * 0.18 : w * 0.18), dir = b.x > 0.5 ? -1 : 1;
  const tail = () => { ctx.beginPath(); ctx.moveTo(tx - fs * 0.45, y + h - 2); ctx.quadraticCurveTo(tx, y + h + fs * 0.3, tx + dir * fs * 1.1, y + h + fs * 1.1); ctx.quadraticCurveTo(tx + dir * fs * 0.2, y + h + fs * 0.25, tx + fs * 0.45, y + h - 2); ctx.closePath(); };
  ctx.save(); ctx.translate(fs * 0.18, fs * 0.22); ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, x, y, w, h, r); ctx.fill(); tail(); ctx.fill(); ctx.restore();
  ctx.lineWidth = lwid; ctx.strokeStyle = line; ctx.fillStyle = bg; ctx.lineJoin = 'round';
  tail(); ctx.fill(); ctx.stroke();
  roundRect(ctx, x, y, w, h, r); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(tx - fs * 0.45 + lwid, y + h - lwid / 2); ctx.lineTo(tx + fs * 0.45 - lwid, y + h - lwid / 2); ctx.lineWidth = lwid * 1.4; ctx.strokeStyle = bg; ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, cx, y + padY + fs * 0.58 + i * fs * 1.12));
  ctx.restore();
}
function caption(ctx, c, R, age, left) {
  const fs = Math.round(clamp(24 * VK, 14, 38));
  const a = clamp(age / 0.35, 0, 1) * clamp(left / 0.25, 0, 1);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = `${fs}px ${FONT}`;
  const lines = wrap(ctx, c.text, Math.min(R.w * 0.7, fs * 20));
  const lw = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const pad = fs * 0.55, w = lw + pad * 2, h = lines.length * fs * 1.2 + pad * 1.3;
  const x = R.x + fs * 0.8 - (1 - easeOutCubic(clamp(age / 0.4, 0, 1))) * 60, y = R.y + fs * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x + 5, y + 6, w, h);
  ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
  ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#111'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, x + pad, y + pad * 0.75 + i * fs * 1.2));
  ctx.restore();
}
function sfxText(ctx, s, R, age, c1, c2) {
  let fs = Math.round((s.big ? 100 : 66) * VK);
  ctx.save(); ctx.font = `${fs}px ${FONT}`;
  let tw = ctx.measureText(s.sfx).width;
  if (tw * 1.25 > R.w * 0.86) { fs = Math.floor(fs * (R.w * 0.86) / (tw * 1.25)); ctx.font = `${fs}px ${FONT}`; tw = ctx.measureText(s.sfx).width; }
  const a = age > 1.4 ? clamp(1 - (age - 1.4) / 0.35, 0, 1) : 1;
  if (a <= 0) { ctx.restore(); return; }
  const half = tw * 0.62;
  ctx.globalAlpha = a;
  ctx.translate(clamp(R.x + s.x * R.w, R.x + half, R.x + R.w - half), clamp(R.y + s.y * R.h, R.y + fs, R.y + R.h - fs * 0.7));
  ctx.rotate((s.rot || 0) * Math.PI / 180);
  const grow = 1 + age * 0.06; ctx.scale(grow, grow);
  if (s.big && age < 0.6) ctx.translate(rnd(-1, 1) * fs * 0.03, rnd(-1, 1) * fs * 0.03);
  ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const chars = [...s.sfx]; let x = -tw / 2;
  const grad = ctx.createLinearGradient(0, -fs * 0.5, 0, fs * 0.5);
  grad.addColorStop(0, '#fffbe0'); grad.addColorStop(0.35, c1); grad.addColorStop(1, c2);
  chars.forEach((ch, i) => {
    const cw = ctx.measureText(ch).width, la = age - i * 0.03;
    if (la > 0) {
      const sc = la < 0.16 ? easeOutBack(la / 0.16, 3) : 1;
      ctx.save(); ctx.translate(x + cw / 2, 0); ctx.scale(sc, sc); ctx.rotate(Math.sin(i * 2.3) * 0.08);
      ctx.fillStyle = '#111'; ctx.fillText(ch, -cw / 2 + fs * 0.07, fs * 0.09);
      ctx.lineWidth = fs * 0.2; ctx.strokeStyle = '#111'; ctx.strokeText(ch, -cw / 2, 0);
      ctx.fillStyle = grad; ctx.fillText(ch, -cw / 2, 0);
      ctx.restore();
    }
    x += cw;
  });
  ctx.restore();
}
function speedLines(ctx, R, age) {
  const a = clamp(1 - age / 0.7, 0, 1); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a * 0.8; ctx.fillStyle = '#fff';
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2, r0 = Math.min(R.w, R.h) * (0.34 + age * 0.2), r1 = Math.hypot(R.w, R.h);
  for (let i = 0; i < 56; i++) {
    const ang = (i / 56) * Math.PI * 2 + Math.sin(i * 7.3) * 0.05, wdt = 0.008 + (i % 3) * 0.005, rr = r0 + (i % 5) * 22;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang - wdt) * r1, cy + Math.sin(ang - wdt) * r1);
    ctx.lineTo(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr);
    ctx.lineTo(cx + Math.cos(ang + wdt) * r1, cy + Math.sin(ang + wdt) * r1);
    ctx.fill();
  }
  ctx.restore();
}

// Cuadra cortes y golpes con los acentos de la canción (en pulsos desde el inicio de la cartela).
function snapToHits(shots, hits) {
  const near = (b, r, used) => { let best = null; for (const h of hits) if (Math.abs(h - b) <= r && !(used && used.has(h)) && (best === null || Math.abs(h - b) < Math.abs(best - b))) best = h; return best; };
  // 1) cortes sobre los acentos cercanos (±2 pulsos), sin dejar planos de menos de 2 pulsos
  const bounds = [TITLE_BEATS]; for (const s of shots) bounds.push(bounds[bounds.length - 1] + s.beats);
  const fixed = bounds.slice();
  for (let i = 1; i < bounds.length - 1; i++) {
    const h = near(bounds[i], 2);
    if (h !== null && h - fixed[i - 1] >= 2 && bounds[i + 1] - h >= 2) fixed[i] = h;
  }
  const used = new Set(fixed);
  shots.forEach((s, i) => {
    const start = fixed[i], end = fixed[i + 1], scale = (end - start) / s.beats;
    s.beats = end - start;
    s.ev = s.ev.map((e) => {
      const b = e.b * scale;
      const impact = e.punch || e.flash || e.lines || (e.shake && e.shake >= 10) || e.big;
      if (!impact || b < 0.05) return { ...e, b }; // el golpe del corte ya cae en el acento
      const h = near(start + b, 1.5, used);
      if (h !== null && h > start + 0.2 && h < end - 0.5) { used.add(h); return { ...e, b: h - start }; }
      return { ...e, b };
    });
  });
}

// ---------- Reproductor ----------
export function playCinematic(canvas, cine, opts = {}) {
  const ctx = canvas.getContext('2d');
  const track = cine.track;
  const spb = 60 / (track ? track.bpm : cine.bpm);
  // con canción: los planos se estiran (en pulsos enteros) para llenar hasta el golpe final
  let shots = cine.shots;
  if (track) {
    const orig = shots.reduce((a, s) => a + s.beats, 0), avail = track.endBeat - TITLE_BEATS, f = avail / orig;
    let cum = 0, prev = 0;
    shots = shots.map((s) => { cum += s.beats; const end = Math.round(cum * f), b = end - prev; prev = end; return { ...s, beats: b, ev: s.ev.map((e) => ({ ...e, b: e.b * f })) }; });
    if (track.hits) snapToHits(shots, track.hits);
  }
  const titleHitBeat = (track && track.hits && track.hits.find((h) => h >= 0.5 && h <= TITLE_BEATS - 1)) ?? 1.5;
  const starts = []; let acc = TITLE_BEATS * spb;
  for (const s of shots) { starts.push(acc); acc += s.beats * spb; }
  const endStart = acc, total = acc + END_BEATS * spb;
  let imgs = null, raf = 0, last = 0, T = 0, stopped = false, music = null, audioT0 = 0, song = null, songGain = null;
  const P = []; const fired = new Set();
  const st = { shake: 0, punchAt: -9, punch: 0, lines: -9, flash: -9, flashA: 0, says: [], caps: [], sfx: [], lastShot: -1, titleHit: false, endHit: false };
  const glow = document.createElement('canvas'), gctx = glow.getContext('2d');
  const grain = document.createElement('canvas'); grain.width = grain.height = 160;
  { const g = grain.getContext('2d'), id = g.createImageData(160, 160);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    g.putImageData(id, 0, 0); }
  let vign = null, vignKey = '', grainPat = null;

  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { W: w, H: h };
  }

  function frame(nowMs) {
    if (stopped) return;
    const dt = last ? Math.min(0.05, (nowMs - last) / 1000) : 1 / 60; last = nowMs;
    if (AC && song) T = AC.currentTime - audioT0; else if (AC && music) { T = AC.currentTime - audioT0; music.tick(); } else T += dt;
    draw(Math.max(0, T), dt);
    if (T >= total) { stopped = true; music && music.stop(); stopSong(); opts.onDone && opts.onDone(); return; }
    raf = requestAnimationFrame(frame);
  }

  function shotIndex(t) { let i = 0; while (i + 1 < starts.length && t >= starts[i + 1]) i++; return i; }

  // dibuja una viñeta a pantalla completa con su cámara; la cámara sigue moviéndose fuera de 0..1
  function drawShot(i, t, R, alpha = 1, offX = 0, zoomMul = 1, blurX = 0) {
    const shot = shots[i], d = imgs[i], dur = shot.beats * spb;
    const p = t / dur;
    const [fx0, fy0, z0] = shot.cam.from, [fx1, fy1, z1] = shot.cam.to;
    const e = p < 0 || p > 1 ? p : easeInOut(p) * 0.5 + p * 0.5;
    const z = Math.max(1.0, lerp(z0, z1, e) * zoomMul), fx = lerp(fx0, fx1, e), fy = lerp(fy0, fy1, e);
    const iw = d.im.width, ih = d.im.height, ra = R.w / R.h;
    let bw = iw, bh = iw / ra; if (bh > ih) { bh = ih; bw = ih * ra; }
    const sw = bw / z, sh = bh / z;
    const sx = clamp(fx * iw - sw / 2, 0, iw - sw), sy = clamp(fy * ih - sh / 2, 0, ih - sh);
    ctx.save(); ctx.globalAlpha = alpha;
    if (blurX) {
      const n = 6; ctx.globalAlpha = alpha / 2.2;
      for (let k = 0; k < n; k++) ctx.drawImage(d.im, sx, sy, sw, sh, R.x + offX + (k / (n - 1) - 0.5) * blurX, R.y, R.w, R.h);
    } else ctx.drawImage(d.im, sx, sy, sw, sh, R.x + offX, R.y, R.w, R.h);
    ctx.restore();
  }

  function fire(i, ts, R) {
    shots[i].ev.forEach((e, k) => {
      const key = i + ':' + k;
      if (ts >= e.b * spb && !fired.has(key)) {
        fired.add(key);
        if (AC && e.snd && SOUNDS[e.snd]) SOUNDS[e.snd]();
        if (e.shake) st.shake = Math.max(st.shake, e.shake);
        if (e.punch) { st.punchAt = T; st.punch = e.punch; }
        if (e.fx) spawn(P, e.fx, R);
        if (e.say) st.says.push({ ...e, text: e.say, at: T, shot: i });
        if (e.cap) st.caps.push({ text: e.cap, at: T, shot: i });
        if (e.sfx) st.sfx.push({ ...e, at: T, shot: i });
        if (e.lines) st.lines = T;
        if (e.flash) { st.flash = T; st.flashA = e.flash; }
      }
    });
  }

  function draw(T, dt) {
    const { W, H } = size();
    VK = clamp(Math.min(W, H) / 560, 0.6, 2.2);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const barH = W / H > 1.25 ? Math.round(H * 0.075) : Math.max(0, Math.round((H - W / 0.8) / 2));
    const R = { x: 0, y: barH, w: W, h: H - barH * 2 };

    if (T < starts[0]) { titleCard(W, H, T); post(W, H); bars(W, H, barH, T); return; }

    const i = shotIndex(T), ts = T - starts[i], shot = shots[i];
    if (i !== st.lastShot) {
      st.lastShot = i; st.caps = []; st.sfx = []; st.says = [];
      if (AC && i > 0 && shot.tr === 'whip') SOUNDS.whip();
      if (shot.tr === 'flash') { st.flash = T; st.flashA = 0.85; }
    }
    fire(i, ts, R);

    st.shake *= Math.pow(0.015, dt);
    const pk = T - st.punchAt, punch = pk >= 0 ? st.punch * Math.exp(-pk * 7) * (pk < 0.05 ? pk / 0.05 : 1) : 0;
    const shx = (Math.random() - 0.5) * st.shake, shy = (Math.random() - 0.5) * st.shake;
    const rot = (Math.random() - 0.5) * st.shake * 0.0012;

    ctx.save();
    ctx.beginPath(); ctx.rect(R.x, R.y, R.w, R.h); ctx.clip();
    ctx.translate(W / 2 + shx, H / 2 + shy); ctx.rotate(rot); ctx.scale(1.03, 1.03); ctx.translate(-W / 2, -H / 2);
    const TR = 0.32;
    if (i > 0 && ts < TR && (shot.tr === 'fade' || shot.tr === 'whip' || shot.tr === 'zoom')) {
      const q = ts / TR, prev = i - 1, pts = T - starts[prev];
      if (shot.tr === 'fade') { drawShot(prev, pts, R); drawShot(i, ts, R, easeInOut(q)); }
      else if (shot.tr === 'whip') {
        const e = easeInOut(q), blur = Math.sin(q * Math.PI) * W * 0.25;
        drawShot(prev, pts, R, 1, -e * W, 1, blur); drawShot(i, ts, R, 1, (1 - e) * W, 1, blur);
      } else { drawShot(prev, pts, R, 1, 0, 1 + q * q * 1.2); drawShot(i, ts, R, easeInOut(q), 0, 1.35 - 0.35 * easeOutCubic(q)); }
    } else drawShot(i, ts, R, 1, 0, 1 + punch);
    speedLines(ctx, R, T - st.lines);
    stepParticles(ctx, P, dt);
    ctx.restore();

    const shotLeft = starts[i] + shot.beats * spb - T;
    for (const c of st.caps) caption(ctx, c, R, T - c.at, shotLeft);
    for (const b of st.says) bubble(ctx, b, R, T - b.at, shotLeft);
    for (const s of st.sfx) sfxText(ctx, s, R, T - s.at, cine.color, cine.color2);

    post(W, H);
    if (T > endStart) endCard(W, H, T - endStart);
    flashOverlay(W, H);
    bars(W, H, barH, T);
  }

  function flashOverlay(W, H) {
    const fa = st.flashA * clamp(1 - (T - st.flash) / 0.35, 0, 1);
    if (fa > 0) { ctx.fillStyle = `rgba(255,255,255,${fa})`; ctx.fillRect(0, 0, W, H); }
  }
  // brillo, tono de color, viñeteado y grano
  function post(W, H) {
    const gw = 96, gh = Math.max(1, Math.round(96 * H / W));
    if (glow.width !== gw || glow.height !== gh) { glow.width = gw; glow.height = gh; }
    gctx.drawImage(canvas, 0, 0, gw, gh);
    ctx.save();
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.25; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(glow, 0, 0, W, H);
    ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.15; ctx.fillStyle = cine.color; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    const key = W + 'x' + H;
    if (vignKey !== key) {
      vignKey = key; vign = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
      vign.addColorStop(0, 'rgba(0,0,0,0)'); vign.addColorStop(1, 'rgba(0,0,0,0.5)');
    }
    ctx.fillStyle = vign; ctx.fillRect(0, 0, W, H);
    grainPat = grainPat || ctx.createPattern(grain, 'repeat');
    ctx.save(); ctx.globalAlpha = 0.06; ctx.globalCompositeOperation = 'overlay';
    const ox = (Math.random() * 160) | 0, oy = (Math.random() * 160) | 0;
    ctx.translate(-ox, -oy); ctx.fillStyle = grainPat; ctx.fillRect(0, 0, W + 160, H + 160);
    ctx.restore();
  }
  function bars(W, H, barH, T) {
    if (!barH) return;
    const h = barH * easeOutCubic(clamp(T / 0.6, 0, 1));
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h);
    if (T > starts[0] && T < endStart) {
      const fs = Math.round(Math.min(barH * 0.48, 26 * VK));
      ctx.save(); ctx.font = `${fs}px ${FONT}`; ctx.textBaseline = 'middle'; ctx.globalAlpha = 0.9;
      ctx.fillStyle = cine.color; ctx.fillText(cine.title, fs, H - barH / 2);
      const w1 = ctx.measureText(cine.title + '  ').width;
      ctx.fillStyle = '#fff'; ctx.fillText(cine.name, fs + w1, H - barH / 2);
      ctx.restore();
    }
  }
  function titleCard(W, H, t) {
    const beat = spb;
    const R = { x: 0, y: 0, w: W, h: H };
    drawShot(0, -3 + t * 0.5, R, 0.45, 0, 1.3);
    ctx.fillStyle = 'rgba(10,6,24,0.5)'; ctx.fillRect(0, 0, W, H);
    const bw = Math.max(W, H) * 0.22;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.22);
    [[cine.color, -0.6, 0], ['#111', 0.25, 0.08], [cine.color2, 0.62, 0.16]].forEach(([c, off, del]) => {
      const e = easeOutCubic(clamp((t - del) / (beat * 1.1), 0, 1));
      ctx.fillStyle = c; ctx.globalAlpha = 0.92;
      ctx.fillRect(-W * 1.5 + (1 - e) * (off > 0 ? W * 2 : -W * 2), off * bw - bw * 0.22, W * 3, bw * 0.44);
    });
    ctx.restore();
    const hitT = beat * titleHitBeat;
    if (t >= hitT && !st.titleHit) { st.titleHit = true; st.shake = 22; if (AC) SOUNDS.hit(); st.flash = T; st.flashA = 0.6; }
    const fs = Math.min(W * 0.12, H * 0.17);
    const nfs = Math.min(fs, (W * 0.88) / (cine.name.length * 0.5));
    ctx.save(); ctx.translate(W / 2 + (Math.random() - 0.5) * st.shake, H / 2 + (Math.random() - 0.5) * st.shake);
    st.shake *= 0.9;
    ctx.rotate(-0.06); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const se = easeOutCubic(clamp((t - beat * 0.4) / (beat * 0.8), 0, 1));
    ctx.globalAlpha = se; ctx.font = `${fs * 0.42}px ${FONT}`;
    ctx.lineWidth = fs * 0.1; ctx.strokeStyle = '#111'; ctx.strokeText(cine.title, -(1 - se) * W * 0.3, -nfs * 0.85);
    ctx.fillStyle = '#fff'; ctx.fillText(cine.title, -(1 - se) * W * 0.3, -nfs * 0.85);
    ctx.globalAlpha = 1;
    if (t >= hitT - 0.12) {
      const q = clamp((t - (hitT - 0.12)) / 0.12, 0, 1), sc = lerp(3.2, 1, easeOutCubic(q)) * (1 + 0.015 * Math.sin(t * 6));
      ctx.scale(sc, sc); ctx.globalAlpha = q;
      ctx.font = `${nfs}px ${FONT}`;
      ctx.fillStyle = '#111'; ctx.fillText(cine.name, nfs * 0.06, nfs * 0.1);
      ctx.lineWidth = nfs * 0.18; ctx.strokeStyle = '#111'; ctx.strokeText(cine.name, 0, 0);
      const g = ctx.createLinearGradient(0, -nfs * 0.5, 0, nfs * 0.5);
      g.addColorStop(0, '#fffbe0'); g.addColorStop(0.4, cine.color); g.addColorStop(1, cine.color2);
      ctx.fillStyle = g; ctx.fillText(cine.name, 0, 0);
      const sw = (t - hitT - 0.25) / 0.6;
      if (sw > 0 && sw < 1) {
        const tw = ctx.measureText(cine.name).width, x = lerp(-tw, tw, sw);
        const sg = ctx.createLinearGradient(x - nfs, 0, x + nfs, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg; ctx.fillText(cine.name, 0, 0);
      }
    }
    ctx.restore();
    flashOverlay(W, H);
    const out = clamp((t - (starts[0] - 0.2)) / 0.2, 0, 1);
    if (out > 0) { ctx.fillStyle = `rgba(255,255,255,${out})`; ctx.fillRect(0, 0, W, H); }
  }
  function endCard(W, H, t) {
    if (!st.endHit) { st.endHit = true; st.shake = 18; if (AC) { SOUNDS.hit(); SOUNDS.fanfare(); music && music.fadeOut(AC.currentTime + END_BEATS * spb - 0.9, 0.9); if (songGain) { const t = AC.currentTime + END_BEATS * spb; songGain.gain.setValueAtTime(1, t - 1.4); songGain.gain.linearRampToValueAtTime(0.0001, t); } } }
    ctx.save(); ctx.fillStyle = `rgba(10,6,24,${clamp(t / 0.3, 0, 0.7)})`; ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2); ctx.globalAlpha = 0.3 * clamp(t / 0.3, 0, 1); ctx.rotate(t * 0.25); ctx.fillStyle = cine.color;
    for (let k = 0; k < 18; k += 2) { ctx.beginPath(); ctx.moveTo(0, 0); const a = (k / 18) * Math.PI * 2; ctx.arc(0, 0, Math.hypot(W, H), a, a + Math.PI / 9); ctx.fill(); }
    ctx.restore();
    const q = clamp(t / 0.14, 0, 1), sc = lerp(3, 1, easeOutCubic(q)) * (1 + 0.03 * Math.sin(t * 7));
    const fs = Math.min(W * 0.14, H * 0.2, (W * 0.88) / (cine.end.length * 0.5));
    ctx.save(); ctx.translate(W / 2 + (Math.random() - 0.5) * st.shake, H / 2); ctx.rotate(-0.06); ctx.scale(sc, sc); ctx.globalAlpha = q;
    ctx.font = `${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.fillStyle = '#111'; ctx.fillText(cine.end, fs * 0.07, fs * 0.1);
    ctx.lineWidth = fs * 0.2; ctx.strokeStyle = '#111'; ctx.strokeText(cine.end, 0, 0);
    const g = ctx.createLinearGradient(0, -fs * 0.5, 0, fs * 0.5);
    g.addColorStop(0, '#fffbe0'); g.addColorStop(0.4, cine.color); g.addColorStop(1, cine.color2);
    ctx.fillStyle = g; ctx.fillText(cine.end, 0, 0);
    ctx.restore();
    st.shake *= 0.92;
    const out = clamp((t - (END_BEATS * spb - 0.5)) / 0.5, 0, 1);
    if (out > 0) { ctx.fillStyle = `rgba(0,0,0,${out})`; ctx.fillRect(0, 0, W, H); }
  }

  function stopSong() { if (song) { try { song.stop(); } catch (e) {} song = null; } }
  async function startAudio() {
    if (!AC) return;
    if (track) {
      try {
        const buf = await decode(await loadTrack(track.src));
        if (stopped) return;
        song = AC.createBufferSource(); song.buffer = buf;
        songGain = AC.createGain(); songGain.gain.value = 1; song.connect(songGain).connect(OUT);
        const at = AC.currentTime + 0.08; song.start(at); audioT0 = at + track.t0;
        return;
      } catch (e) { /* si falla la canción, música sintetizada */ }
    }
    music = makeMusic(cine.song, cine.bpm); audioT0 = AC.currentTime + 0.08; music.start(audioT0); SOUNDS.riser();
  }
  preload(cine).then(async (d) => {
    if (stopped) return;
    imgs = d;
    await startAudio();
    if (stopped) { stopSong(); return; }
    raf = requestAnimationFrame(frame);
  });

  return {
    stop() { stopped = true; cancelAnimationFrame(raf); music && music.stop(); stopSong(); },
    // grabación a vídeo: prepara el dibujo fotograma a fotograma, sin reloj ni sonido
    async prepararGrabacion() {
      stopped = true; cancelAnimationFrame(raf); music && music.stop(); stopSong();
      imgs = imgs || await preload(cine);
      T = 0; fired.clear(); P.length = 0; st.lastShot = -1; st.titleHit = st.endHit = false;
    },
    // avanza el dibujo hasta el instante t (en pasos de 1/30 s) sin volver a empezar
    avanzarHasta(t) {
      const was = AC; AC = null; const step = 1 / 30;
      while (T < t - 1e-6) { T += step; draw(T, step); }
      AC = was;
    },
    // momento del reloj de audio en el que T = 0 (para alinear el sonido grabado)
    inicioAudio() { return audioT0; },
    // pruebas: dibuja el instante t sin reloj ni sonido
    async seek(t) {
      stopped = true; music && music.stop();
      imgs = imgs || await preload(cine);
      const was = AC; AC = null; const step = 1 / 30; T = 0; fired.clear(); P.length = 0; st.lastShot = -1; st.titleHit = st.endHit = false;
      while (T < t) { T += step; draw(T, step); }
      AC = was;
    },
    total,
  };
}
