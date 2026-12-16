// Sonido de la tele: pitidos cortos (Web Audio, casi sin coste), la banda sonora y sus ajustes.

let ac: AudioContext | undefined;
let salidaMusica: GainNode | undefined, salidaEfectos: GainNode | undefined;

// ---------- Ajustes de sonido ----------
// Los guarda la tele. Se cambian en la tele (⚙️) o desde el móvil de la protagonista o del máster.

export interface AjustesSonido {
  /** Volumen de la música, de 0 a 1. */
  musica: number;
  /** Volumen de las animaciones y los pitidos, de 0 a 1. */
  efectos: number;
  /** Silencio total, sin perder los volúmenes. */
  silencio: boolean;
  /** Música del menú también mientras se lee el cómic. */
  leyendo: boolean;
}
const CLAVE = 'ajustesSonido';
const POR_DEFECTO: AjustesSonido = { musica: 0.6, efectos: 0.9, silencio: false, leyendo: true };
const entre01 = (v: unknown, def: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : def);

/** Deja unos ajustes que llegan de fuera (localStorage o un móvil) siempre válidos. */
export function limpiarAjustes(v: unknown, base: AjustesSonido = POR_DEFECTO): AjustesSonido {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<AjustesSonido>;
  return {
    musica: entre01(o.musica, base.musica),
    efectos: entre01(o.efectos, base.efectos),
    silencio: typeof o.silencio === 'boolean' ? o.silencio : base.silencio,
    leyendo: typeof o.leyendo === 'boolean' ? o.leyendo : base.leyendo,
  };
}

let ajustes: AjustesSonido = (() => {
  try { return limpiarAjustes(JSON.parse(localStorage.getItem(CLAVE) ?? 'null')); } catch { return { ...POR_DEFECTO }; }
})();
const alCambiar = new Set<(a: AjustesSonido) => void>();

export const ajustesSonido = () => ajustes;
/** Avisa cada vez que cambian los ajustes (para pintar los controles y el vídeo). */
export function siCambianAjustes(f: (a: AjustesSonido) => void) { alCambiar.add(f); f(ajustes); }

export function cambiarAjustes(cambio: Partial<AjustesSonido>) {
  const antes = ajustes;
  ajustes = limpiarAjustes({ ...ajustes, ...cambio }, antes);
  try { localStorage.setItem(CLAVE, JSON.stringify(ajustes)); } catch { /* sin guardar */ }
  aplicarVolumen();
  if (antes.leyendo !== ajustes.leyendo) alCambiarLeyendo?.();
  alCambiar.forEach((f) => f(ajustes));
}
/** La tele vuelve a elegir la música si cambia «música mientras se lee». */
let alCambiarLeyendo: (() => void) | undefined;
export const siCambiaLeyendo = (f: () => void) => { alCambiarLeyendo = f; };

/** Volumen de las animaciones (vídeos) y los pitidos. */
export const volumenEfectos = () => (ajustes.silencio ? 0 : ajustes.efectos);

function aplicarVolumen() {
  if (!ac || !salidaMusica || !salidaEfectos) return;
  const t = ac.currentTime;
  salidaMusica.gain.setTargetAtTime(ajustes.silencio ? 0 : ajustes.musica, t, 0.05);
  salidaEfectos.gain.setTargetAtTime(volumenEfectos(), t, 0.05);
}


/** Hay que llamarlo tras una tecla o un clic: sin eso el navegador no deja sonar. */
export function activarSonido() {
  try {
    if (!ac) {
      ac = new AudioContext();
      salidaMusica = ac.createGain();
      salidaEfectos = ac.createGain();
      salidaMusica.connect(ac.destination);
      salidaEfectos.connect(ac.destination);
      aplicarVolumen();
    }
    if (ac.state === 'suspended') ac.resume();
    // Si la música se pidió antes del primer toque, empieza ahora.
    if (pedida && !sonando) musica(pedida);
  } catch { /* sin sonido */ }
}

/** Notas (Hz) que suenan seguidas. */
export function pitido(notas: number[], dur = 0.12) {
  if (!ac || !salidaEfectos) return;
  const t0 = ac.currentTime + 0.02;
  notas.forEach((f, i) => {
    const o = ac!.createOscillator(), g = ac!.createGain(), t = t0 + i * dur;
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.6);
    o.connect(g).connect(salidaEfectos!);
    o.start(t);
    o.stop(t + dur * 1.8);
  });
}

// ---------- Banda sonora ----------
// En public/assets/musica/. En el menú suenan sus canciones enteras, una detrás de otra y vuelta a
// empezar (si solo hay una, se repite desde el principio). En cada batalla, su bucle sin corte.
// Va con Web Audio para que el bucle no tenga corte al volver a empezar.

export type Pista = '' | 'menu' | 'b1' | 'b2' | 'b3' | 'b4';
/** Archivos de cada pista. Para añadir una canción al menú, basta con ponerla aquí. */
const ARCHIVOS: Record<Exclude<Pista, ''>, string[]> = {
  menu: ['menu-1'],
  b1: ['b1-loop'], b2: ['b2-loop'], b3: ['b3-loop'], b4: ['b4-loop'],
};
const FUNDIDO = 1.2;
const cargados = new Map<string, Promise<AudioBuffer>>();
let sonando: { pista: Pista; fuente: AudioBufferSourceNode; volumen: GainNode } | undefined;
let pedida: Pista = '';
/** Por qué canción va el menú, para seguir con la siguiente. */
const turno = new Map<Pista, number>();

function cargar(archivo: string) {
  if (!ac) return undefined;
  if (!cargados.has(archivo)) {
    const p = fetch(`${import.meta.env.BASE_URL}assets/musica/${archivo}.mp3`)
      .then((r) => { if (!r.ok) throw new Error(`música ${archivo}`); return r.arrayBuffer(); })
      .then((ab) => ac!.decodeAudioData(ab));
    p.catch(() => cargados.delete(archivo));
    cargados.set(archivo, p);
  }
  return cargados.get(archivo);
}

/** Descarga una pista antes de que haga falta. */
export function precargarMusica(pista: Pista) {
  if (pista) cargar(ARCHIVOS[pista][turno.get(pista) ?? 0])?.catch(() => { /* ya se reintentará */ });
}

/** Pone una pista (con fundido), o la quita con ''. */
export function musica(pista: Pista) {
  pedida = pista;
  if (sonando?.pista === pista) return;
  if (sonando && ac) {
    const { fuente, volumen } = sonando, t = ac.currentTime;
    fuente.onended = null;
    volumen.gain.cancelScheduledValues(t);
    volumen.gain.setValueAtTime(volumen.gain.value, t);
    volumen.gain.linearRampToValueAtTime(0, t + FUNDIDO);
    fuente.stop(t + FUNDIDO + 0.05);
  }
  sonando = undefined;
  if (pista) tocar(pista, true);
}

function tocar(pista: Exclude<Pista, ''>, fundido: boolean) {
  const lista = ARCHIVOS[pista], i = (turno.get(pista) ?? 0) % lista.length;
  cargar(lista[i])?.then((buf) => {
    // Si mientras cargaba se ha pedido otra cosa, no suena.
    if (!ac || !salidaMusica || pedida !== pista || sonando) return;
    const fuente = ac.createBufferSource(), volumen = ac.createGain(), t = ac.currentTime;
    fuente.buffer = buf;
    // Una sola canción: en bucle. Varias: al acabar una, la siguiente.
    fuente.loop = lista.length === 1;
    volumen.gain.setValueAtTime(fundido ? 0 : 1, t);
    if (fundido) volumen.gain.linearRampToValueAtTime(1, t + FUNDIDO);
    fuente.connect(volumen).connect(salidaMusica);
    fuente.onended = () => {
      if (sonando?.fuente !== fuente) return;
      sonando = undefined;
      turno.set(pista, i + 1);
      tocar(pista, false);
    };
    fuente.start(t);
    sonando = { pista, fuente, volumen };
    // La siguiente, descargándose ya.
    if (lista.length > 1) cargar(lista[(i + 1) % lista.length])?.catch(() => {});
  }).catch(() => { /* sin música */ });
}
