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

/** Al acabar una batalla la música baja para que se oigan bien los sonidos de victoria. */
const VOLUMEN_BAJO = 0.2;
let musicaBaja = false;
export function bajarMusica(baja: boolean) {
  if (musicaBaja === baja) return;
  musicaBaja = baja; aplicarVolumen();
}

function aplicarVolumen() {
  if (!ac || !salidaMusica || !salidaEfectos) return;
  const t = ac.currentTime;
  salidaMusica.gain.setTargetAtTime(ajustes.silencio ? 0 : ajustes.musica * (musicaBaja ? VOLUMEN_BAJO : 1), t, musicaBaja ? 0.3 : 0.05);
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
// En public/assets/musica/. En el menú suenan sus canciones enteras, en orden al azar (sin repetir la
// que acaba de sonar) y encadenadas: la siguiente empieza mientras se apaga la anterior. Si solo hay
// una, vuelve a empezar desde el principio. En cada batalla, su bucle sin corte. Va con Web Audio
// para encadenar al milisegundo.

export type Pista = '' | 'menu' | 'b1' | 'b2' | 'b3' | 'b4';
/** Archivos de cada pista. Para añadir una canción al menú, basta con ponerla aquí. */
const ARCHIVOS: Record<Exclude<Pista, ''>, string[]> = {
  menu: ['menu-1', 'menu-2', 'menu-3', 'menu-4'],
  b1: ['b1-loop'], b2: ['b2-loop'], b3: ['b3-loop'], b4: ['b4-loop'],
};
/** Fundido al cambiar de pista, y cuánto se solapan dos canciones del menú (las MP3 acaban en un fundido de 4 s). */
const FUNDIDO = 1.2, CRUCE = 4;
const cargados = new Map<string, Promise<AudioBuffer>>();
interface Sonando { pista: Pista; fuentes: AudioBufferSourceNode[]; volumen: GainNode; espera?: ReturnType<typeof setTimeout> }
let sonando: Sonando | undefined;
let pedida: Pista = '';
/** La última canción de cada pista, para no repetirla seguida. */
const ultima = new Map<Pista, number>();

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

/** Elige la siguiente canción de una pista: al azar, sin repetir la última. */
function elegir(pista: Exclude<Pista, ''>) {
  const n = ARCHIVOS[pista].length, antes = ultima.get(pista);
  if (n === 1) return 0;
  let i: number;
  do i = Math.floor(Math.random() * n); while (i === antes);
  return i;
}
const proxima = new Map<Pista, number>();
const siguienteDe = (pista: Exclude<Pista, ''>) => {
  if (!proxima.has(pista)) proxima.set(pista, elegir(pista));
  return proxima.get(pista)!;
};

/** Descarga una pista antes de que haga falta. */
export function precargarMusica(pista: Pista) {
  if (pista) cargar(ARCHIVOS[pista][siguienteDe(pista)])?.catch(() => { /* ya se reintentará */ });
}

/** Pone una pista (con fundido), o la quita con ''. */
export function musica(pista: Pista) {
  pedida = pista;
  if (sonando?.pista === pista) return;
  if (sonando && ac) {
    const { fuentes, volumen, espera } = sonando, t = ac.currentTime;
    clearTimeout(espera);
    volumen.gain.cancelScheduledValues(t);
    volumen.gain.setValueAtTime(volumen.gain.value, t);
    volumen.gain.linearRampToValueAtTime(0, t + FUNDIDO);
    for (const f of fuentes) { try { f.stop(t + FUNDIDO + 0.05); } catch { /* aún no empezaba */ } }
  }
  sonando = undefined;
  if (!pista || !ac || !salidaMusica) return;
  const volumen = ac.createGain(), t = ac.currentTime;
  volumen.gain.setValueAtTime(0, t);
  volumen.gain.linearRampToValueAtTime(1, t + FUNDIDO);
  volumen.connect(salidaMusica);
  const s: Sonando = { pista, fuentes: [], volumen };
  sonando = s;
  encadenar(s, pista, 0);
}

/** Pasa a la siguiente canción de la pista que suena (si tiene varias, como el menú). */
export function siguienteCancion() {
  const pista = sonando?.pista;
  if (!pista || ARCHIVOS[pista].length < 2) return;
  musica('');
  musica(pista);
}

/**
 * Pone la siguiente canción de la pista en `cuando` (reloj de audio; 0 = ya). Con una sola canción,
 * en bucle. Con varias, deja preparada la siguiente para que empiece CRUCE segundos antes del final.
 */
function encadenar(s: Sonando, pista: Exclude<Pista, ''>, cuando: number) {
  const lista = ARCHIVOS[pista], i = siguienteDe(pista);
  cargar(lista[i])?.then((buf) => {
    if (!ac || sonando !== s) return;
    proxima.delete(pista);
    ultima.set(pista, i);
    const fuente = ac.createBufferSource(), inicio = Math.max(cuando, ac.currentTime + 0.05);
    fuente.buffer = buf;
    fuente.loop = lista.length === 1;
    fuente.connect(s.volumen);
    fuente.start(inicio);
    fuente.onended = () => { s.fuentes = s.fuentes.filter((f) => f !== fuente); };
    s.fuentes.push(fuente);
    if (lista.length === 1) return;
    // La siguiente se descarga ya, y se programa un poco antes de que haga falta.
    const entra = inicio + buf.duration - CRUCE;
    cargar(lista[siguienteDe(pista)])?.catch(() => {});
    s.espera = setTimeout(() => encadenar(s, pista, entra), Math.max(0, (entra - ac.currentTime - 8) * 1000));
  }).catch(() => {
    // Si una no carga, se prueba con otra al rato.
    if (sonando === s) { proxima.delete(pista); s.espera = setTimeout(() => encadenar(s, pista, 0), 5000); }
  });
}
