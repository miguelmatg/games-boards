// Sonidos del móvil en «Contra el Máster»: golpes, monedas, compras, cartas y victoria. Se generan
// por código con Web Audio (osciladores y un poco de ruido), así que no hay archivos ni licencias
// de por medio. Cada móvil los oye solo en el suyo y los puede quitar en ⚙️ Ajustes.

const CLAVE = 'sonidoMovil';
export const sonidoMovilActivo = () => { try { return localStorage.getItem(CLAVE) !== 'no'; } catch { return true; } };
export const ponerSonidoMovil = (si: boolean) => { try { localStorage.setItem(CLAVE, si ? 'si' : 'no'); } catch { /* sin guardar */ } };

let ac: AudioContext | undefined, salida: GainNode | undefined, ruido: AudioBuffer | undefined;
/** Cuándo (s) sonó por última vez cada efecto con límite, para que no se amontonen. */
const ultimo = new Map<string, number>();

/** El audio solo puede empezar tras un toque: se prepara en el primero que haga el jugador. */
function preparar() {
  if (ac) { if (ac.state === 'suspended') void ac.resume(); return ac; }
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return undefined;
  ac = new Ctx();
  salida = ac.createGain();
  salida.gain.value = 0.5;
  // Un compresor suave evita que muchos sonidos juntos distorsionen.
  const comp = ac.createDynamicsCompressor();
  salida.connect(comp).connect(ac.destination);
  ruido = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
  const d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}
addEventListener('pointerdown', () => { if (sonidoMovilActivo()) preparar(); }, { passive: true });

/** Un tono con subida rápida y caída; `hasta` lo hace subir o bajar de nota mientras suena. */
function tono(f: number, dur: number, tipo: OscillatorType, vol: number, retraso = 0, hasta?: number) {
  if (!ac || !salida) return;
  const t = ac.currentTime + 0.005 + retraso, o = ac.createOscillator(), g = ac.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(f, t);
  if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(salida);
  o.start(t); o.stop(t + dur + 0.02);
}
/** Un soplido de ruido filtrado (golpes y barridos). */
function soplo(dur: number, vol: number, desde: number, hasta: number, retraso = 0) {
  if (!ac || !salida || !ruido) return;
  const t = ac.currentTime + 0.005 + retraso, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = ruido; f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(desde, t); f.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(salida);
  s.start(t); s.stop(t + dur + 0.02);
}
/** Ejecuta un efecto si el sonido está activo y no ha sonado hace menos de `min` segundos. */
function suena(clave: string, min: number, f: () => void) {
  if (!sonidoMovilActivo() || !preparar() || !ac) return;
  const ahora = ac.currentTime;
  if (ahora - (ultimo.get(clave) ?? -9) < min) return;
  ultimo.set(clave, ahora);
  f();
}

/**
 * Si existe `public/assets/clicker/victoria.mp3`, la victoria suena con ese archivo (por ejemplo, uno
 * hecho con Suno); si no está o no se puede reproducir, suena la versión generada por código.
 */
export const ARCHIVO_VICTORIA = `${import.meta.env.BASE_URL}assets/clicker/victoria.mp3`;
export function sonarVictoria(volumen: number, sintetica: () => void) {
  if (volumen <= 0) return;
  try {
    const a = new Audio(ARCHIVO_VICTORIA);
    a.volume = Math.min(1, volumen);
    a.addEventListener('error', sintetica, { once: true });
    a.play().catch(sintetica);
  } catch { sintetica(); }
}

const nota = (semitonos: number) => 440 * 2 ** (semitonos / 12);

export const efectos = {
  /** Golpe a mano: un «pum» corto con un poco de gracia al azar. */
  golpe() { suena('golpe', 0.04, () => { const v = 1 + Math.random() * 0.25; tono(190 * v, 0.11, 'square', 0.16, 0, 70); soplo(0.07, 0.25, 2500, 900); }); },
  /** Golpe automático: más suave y limitado, para que no sea un zumbido. */
  auto() { suena('auto', 0.11, () => { tono(260 * (1 + Math.random() * 0.2), 0.08, 'triangle', 0.08, 0, 120); }); },
  critico() { suena('critico', 0.06, () => { tono(140, 0.2, 'sawtooth', 0.2, 0, 50); soplo(0.18, 0.4, 4000, 500); tono(nota(15), 0.25, 'triangle', 0.14, 0.03); tono(nota(22), 0.3, 'triangle', 0.1, 0.07); }); },
  /** Moneda al ganar dinero: «ding» de dos notas. Más agudo si cae mucho seguido. */
  moneda(subida = 0) { suena('moneda', 0.07, () => { const b = nota(19 + subida); tono(b, 0.09, 'square', 0.07); tono(b * 1.5, 0.22, 'square', 0.07, 0.07); }); },
  /** Compra: caja registradora, tres notas subiendo y un tintineo. */
  compra() { suena('compra', 0.05, () => { [0, 4, 7, 12].forEach((s, i) => tono(nota(12 + s), 0.16, 'triangle', 0.2, i * 0.055)); soplo(0.16, 0.12, 7000, 9000, 0.2); }); },
  /** Ya se puede comprar algo (o sale algo nuevo): campanita. */
  aviso() { suena('aviso', 2, () => { tono(nota(24), 0.35, 'sine', 0.16); tono(nota(31), 0.5, 'sine', 0.12, 0.09); }); },
  /** Salen las cartas de premio. */
  cartas() { suena('cartas', 1, () => { soplo(0.45, 0.25, 300, 3500); [0, 4, 7].forEach((s, i) => tono(nota(12 + s), 0.3, 'triangle', 0.12, 0.2 + i * 0.07)); }); },
  /** Toca una carta para elegirla. */
  carta() { suena('carta', 0.05, () => { tono(nota(16), 0.08, 'triangle', 0.18); tono(nota(23), 0.14, 'triangle', 0.14, 0.05); }); },
  /** Confirma la carta. */
  confirma() { suena('confirma', 0.1, () => { [0, 4, 7, 12, 16].forEach((s, i) => tono(nota(12 + s), 0.2, 'square', 0.1, i * 0.06)); soplo(0.3, 0.2, 2000, 8000, 0.2); }); },
  /** Abre o cierra la tienda. */
  tienda() { suena('tienda', 0.1, () => { tono(nota(14), 0.06, 'triangle', 0.14); tono(nota(19), 0.1, 'triangle', 0.12, 0.05); }); },
  victoria() {
    if (!sonidoMovilActivo()) return;
    sonarVictoria(0.8, () => suena('victoria', 3, () => { [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => tono(nota(12 + s), 0.28, 'square', 0.11, i * 0.11)); tono(nota(31), 0.9, 'triangle', 0.16, 0.9); }));
  },
};
