// Pitidos cortos para los checks del menú de la tele, hechos con Web Audio (casi sin coste).

let ac: AudioContext | undefined;

/** Hay que llamarlo tras una tecla o un clic: sin eso el navegador no deja sonar. */
export function activarSonido() {
  try {
    ac ??= new AudioContext();
    if (ac.state === 'suspended') ac.resume();
    // Si la música se pidió antes del primer toque, empieza ahora.
    if (pedida && !sonando) musica(pedida);
  } catch { /* sin sonido */ }
}

/** Notas (Hz) que suenan seguidas. */
export function pitido(notas: number[], dur = 0.12) {
  if (!ac) return;
  const t0 = ac.currentTime + 0.02;
  notas.forEach((f, i) => {
    const o = ac!.createOscillator(), g = ac!.createGain(), t = t0 + i * dur;
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.6);
    o.connect(g).connect(ac!.destination);
    o.start(t);
    o.stop(t + dur * 1.8);
  });
}

// ---------- Banda sonora de cada batalla ----------
// Un bucle por batalla (public/assets/musica/bN-loop.mp3) mientras se juega. Va con Web Audio
// para que el bucle no tenga corte al volver a empezar.

const VOLUMEN_MUSICA = 0.45, FUNDIDO = 1.2;
const bucles = new Map<number, Promise<AudioBuffer>>();
let sonando: { n: number; fuente: AudioBufferSourceNode; volumen: GainNode } | undefined;
let pedida = 0;

function cargarBucle(n: number) {
  if (!ac) return undefined;
  if (!bucles.has(n)) {
    const p = fetch(`${import.meta.env.BASE_URL}assets/musica/b${n}-loop.mp3`)
      .then((r) => { if (!r.ok) throw new Error(`música b${n}`); return r.arrayBuffer(); })
      .then((ab) => ac!.decodeAudioData(ab));
    p.catch(() => bucles.delete(n));
    bucles.set(n, p);
  }
  return bucles.get(n);
}

/** Descarga la música de una batalla antes de que haga falta. */
export function precargarMusica(n: number) {
  cargarBucle(n)?.catch(() => { /* ya se reintentará */ });
}

/** Pone la música de la batalla n (con fundido), o la quita con 0. */
export function musica(n: number) {
  pedida = n;
  if (sonando?.n === n) return;
  if (sonando && ac) {
    const { fuente, volumen } = sonando, t = ac.currentTime;
    volumen.gain.cancelScheduledValues(t);
    volumen.gain.setValueAtTime(volumen.gain.value, t);
    volumen.gain.linearRampToValueAtTime(0, t + FUNDIDO);
    fuente.stop(t + FUNDIDO + 0.05);
  }
  sonando = undefined;
  if (!n) return;
  cargarBucle(n)?.then((buf) => {
    // Si mientras cargaba se ha pedido otra cosa, no suena.
    if (!ac || pedida !== n || sonando) return;
    const fuente = ac.createBufferSource(), volumen = ac.createGain(), t = ac.currentTime;
    fuente.buffer = buf;
    fuente.loop = true;
    volumen.gain.setValueAtTime(0, t);
    volumen.gain.linearRampToValueAtTime(VOLUMEN_MUSICA, t + FUNDIDO);
    fuente.connect(volumen).connect(ac.destination);
    fuente.start(t);
    sonando = { n, fuente, volumen };
  }).catch(() => { /* sin música */ });
}
