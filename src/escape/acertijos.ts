import type { Color } from './tipos.ts';

// Los acertijos del escape room: soluciones, pistas y cómo se juega cada uno.
// Todo lo que se puede cambiar (códigos, palabras, órdenes, textos de las pistas) está aquí.
//
// Hay dos clases:
// - De panel: la protagonista los abre al usarlos y se juegan en su móvil; la tele los enseña.
// - De suelo: el agua verde se cruza con la cruceta.
// Debajo de la alfombra roja hay un parchís pequeño que se juega como panel: ordenar sus fichas.
//
// Los paneles y los indicios (cuadros, dados…) se enseñan con imágenes, sin explicar la
// solución: la gracia es descubrirla. Las pistas las da el máster cuando quiere.

export const COLOR_HEX: Record<Color, string> = { roja: '#e63946', azul: '#2a7de1', verde: '#2bb673', amarilla: '#f4c430' };

// ---------- Soluciones ----------
// Cada sala tiene acertijos que la protagonista ve sencillos y objetos ocultos (parecen decorado)
// que, al tocarlos, mandan a un ayudante una pista con imágenes que les da la vuelta: el reloj dice
// el sentido, el dado volcado que se usa la cara de abajo… Sin esas pistas no se puede acertar.
// Todo cambia en cada partida nueva (si se reinicia, hay que volver a buscar).

/**
 * Orden de las casas del parchís del juego, en el sentido de las agujas del reloj desde arriba a la
 * izquierda: el del tablero dibujado (assets/escape/tablero.webp) y el parchís español (amarillo,
 * verde, rojo, azul; enfrente, amarillo con rojo y azul con verde). Se ve en la pared de cada sala
 * y en los paneles que lo usan, así que no hace falta saberse ningún parchís.
 */
export const ORDEN_PARCHIS: Color[] = ['amarilla', 'verde', 'roja', 'azul'];

/** Azul: la palabra que forman los libros bien ordenados; dice dónde mirar después. */
export const PALABRA = 'CUADRO';
/** Azul: los símbolos de las caras de los dados del cuadro. */
export const SIMBOLOS = ['🌙', '⭐', '☀️', '🍀', '❤️', '🤖'];

/** Roja: lo que pinta cada cuadro de la pared, según su color. */
export const CUADRO_DE: Record<Color, { emoji: string; nombre: string }> = {
  verde: { emoji: '🍏', nombre: 'una manzana' },
  amarilla: { emoji: '☀️', nombre: 'un sol' },
  roja: { emoji: '🍓', nombre: 'una fresa' },
  azul: { emoji: '🌊', nombre: 'el mar' },
};

const NOMBRE_COLOR: Record<Color, string> = { roja: 'rojo', azul: 'azul', verde: 'verde', amarilla: 'amarillo' };

/** 1: en el sentido de las agujas del reloj; -1: al revés. */
export type Sentido = 1 | -1;

export interface Partida {
  /** Roja: colores de los cuadros de la pared, de izquierda a derecha. */
  cuadros: Color[];
  /** Roja (cojín): el cuadro que no cuenta. */
  tachado: Color;
  /** Roja (reloj de la mesilla): horario, los cuadros se leen de izquierda a derecha; antihorario, al revés. */
  relojRoja: Sentido;
  /** Roja: los 3 dados de la habitación, de izquierda a derecha (escritorio, estante, suelo). */
  dados: number[];
  /** Roja (papelera): el candado usa la cara de abajo de cada dado (7 − la de arriba). */
  volcado: boolean;
  /** Azul (espejo): los libros van del 6 al 1 en vez del 1 al 6. */
  espejo: boolean;
  /** Azul (maceta): el símbolo (0–5) en el que hay que poner los 4 dados del cuadro. */
  simbolo: number;
  /** Azul: cara inicial de los 4 dados del cuadro. */
  dadosInicio: number[];
  /** Verde (regadera): el color que va arriba a la izquierda en el puzle. */
  arriba: Color;
  /** Verde (huellas): las casillas del camino del agua, de la orilla a la puerta (ver CaminoAgua). */
  camino: Casilla[];
  /** Amarilla (reloj): hacia dónde se da la vuelta al parchís con las llaves. */
  relojAmarilla: Sentido;
  /** Amarilla (bote de pintura): el color de la primera llave. */
  inicioLlaves: Color;
  /** Amarilla (escalera): a cada número del cuadro rascado se le suma 1 (sube) o se le resta 1. */
  sube: boolean;
  /** Amarilla: lo que sale al rascar. */
  secuencia: number[];
}

function barajar<T>(xs: T[], azar: () => number): T[] {
  const r = [...xs];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/**
 * Agua de la habitación verde: COLUMNAS casillas de la orilla (izquierda) a la puerta (derecha) y
 * CARRILES de delante (0) al fondo. En el agua María va casilla a casilla con la cruceta.
 */
export const AGUA = { columnas: 7, carriles: 4, carrilPuerta: 2 };
export interface Casilla { c: number; f: number }

const vecinas = (k: Casilla): Casilla[] =>
  [{ c: k.c + 1, f: k.f }, { c: k.c, f: k.f + 1 }, { c: k.c, f: k.f - 1 }, { c: k.c - 1, f: k.f }];

/**
 * Camino al azar de la orilla a la otra orilla, sin diagonales y con giros (también hacia atrás).
 * Cada casilla del camino toca por sus lados solo a la anterior y a la siguiente: nunca tres
 * vecinas del camino, así no hay bloques ni bifurcaciones que confundan. Solo pisa la primera
 * columna al entrar y la última al salir, justo delante de la puerta.
 */
function nuevoCamino(azar: () => number): Casilla[] {
  const { columnas, carriles } = AGUA;
  const dentro = (k: Casilla) => k.c >= 0 && k.c < columnas && k.f >= 0 && k.f < carriles;
  const igual = (a: Casilla, b: Casilla) => a.c === b.c && a.f === b.f;
  for (;;) {
    const camino: Casilla[] = [{ c: 0, f: Math.floor(azar() * carriles) }];
    // Paseo al azar con vuelta atrás (en profundidad), con un tope de intentos.
    let intentos = 0;
    const andar = (): boolean => {
      if (++intentos > 400) return false;
      const k = camino[camino.length - 1];
      // Se sale por delante de la puerta (su carril).
      if (k.c === columnas - 1) return k.f === AGUA.carrilPuerta;
      const opciones = vecinas(k).filter((s) => dentro(s)
        && !camino.some((x) => igual(x, s))
        && s.c > 0
        // La nueva casilla solo puede tocar a la actual.
        && vecinas(s).every((v) => igual(v, k) || !camino.some((x) => igual(x, v))));
      for (const s of barajar(opciones, azar)) {
        camino.push(s);
        if (andar()) return true;
        camino.pop();
      }
      return false;
    };
    if (!andar()) continue;
    const giros = camino.filter((x, i) => i && x.f !== camino[i - 1].f).length;
    if (camino.length >= columnas + 4 && giros >= 3) return camino;
  }
}

export function nuevaPartida(azar: () => number = Math.random): Partida {
  const entre = (a: number, b: number) => a + Math.floor(azar() * (b - a + 1));
  const sentido = (): Sentido => (azar() < 0.5 ? 1 : -1);
  const color = () => ORDEN_PARCHIS[entre(0, 3)];
  const camino = nuevoCamino(azar);
  const simbolo = entre(0, 5);
  let dadosInicio: number[];
  do dadosInicio = [0, 1, 2, 3].map(() => entre(0, 5)); while (dadosInicio.every((c) => c === simbolo));
  const sube = azar() < 0.5;
  return {
    cuadros: barajar(ORDEN_PARCHIS, azar),
    tachado: color(),
    relojRoja: sentido(),
    dados: [entre(1, 6), entre(1, 6), entre(1, 6)],
    volcado: azar() < 0.5,
    espejo: azar() < 0.5,
    simbolo,
    dadosInicio,
    arriba: color(),
    camino,
    relojAmarilla: sentido(),
    inicioLlaves: color(),
    sube,
    // Que al sumar o restar 1 siga siendo un dado (1–6).
    secuencia: [0, 0, 0].map(() => (sube ? entre(1, 5) : entre(2, 6))),
  };
}

/** Roja: las fichas del parchís de debajo de la alfombra, en orden (la del cuadro tachado sobra). */
export function ordenAlfombra(p: Partida): Color[] {
  const cuadros = p.relojRoja === 1 ? p.cuadros : [...p.cuadros].reverse();
  return cuadros.filter((c) => c !== p.tachado);
}

export const codigoCofre = (p: Partida) => p.dados.map((d) => (p.volcado ? 7 - d : d));

/** Una vuelta al parchís desde un color, en un sentido. */
export function vuelta(desde: Color, sentido: Sentido): Color[] {
  const o = sentido === 1 ? ORDEN_PARCHIS : [...ORDEN_PARCHIS].reverse(), i = o.indexOf(desde);
  return [...o.slice(i), ...o.slice(0, i)];
}

export const ordenLlaves = (p: Partida) => vuelta(p.inicioLlaves, p.relojAmarilla);
/** Verde: esquinas del puzle ↖ ↗ ↘ ↙ (el tablero clásico, con el color de la regadera arriba a la izquierda). */
export const esquinasPuzle = (p: Partida) => vuelta(p.arriba, 1);
export const codigoCaja = (p: Partida) => p.secuencia.map((n) => n + (p.sube ? 1 : -1));

/** Lo que se ve al usar un objeto de pista: imágenes, sin explicaciones. */
export function panelPista(id: string, p: Partida): Panel | undefined {
  if (id === 'roja-cuadros') return { tipo: 'ver', piezas: p.cuadros.map((c) => ({ k: c, txt: CUADRO_DE[c].emoji })), marco: true };
  const dado = ['roja-escritorio', 'roja-estante', 'roja-dado'].indexOf(id);
  if (dado >= 0) return { tipo: 'ver', piezas: [{ k: 'dado', txt: CARA_DADO[p.dados[dado] - 1] }], dado: true };
  return undefined;
}

export const CARA_DADO = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

// ---------- Objetos ocultos ----------

/** Lo que ve el ayudante al que le llega un objeto oculto: imágenes animadas, sin texto. */
export type PistaOculta =
  /** Reloj con las agujas girando en un sentido. */
  | { k: 'reloj'; sentido: Sentido }
  /** Un cuadro tachado: ese no cuenta. */
  | { k: 'tachado'; txt: string }
  /** Un dado que se da la vuelta (cara de abajo) o se queda como está (cara de arriba). */
  | { k: 'volcado'; abajo: boolean }
  /** Los dados del 1 al 6, o al revés en el espejo. */
  | { k: 'espejo'; desc: boolean }
  /** El símbolo que hay que buscar. */
  | { k: 'simbolo'; txt: string }
  /** Un tablero con la esquina de arriba a la izquierda pintada de un color. */
  | { k: 'arriba'; color: string }
  /** Mapa del camino del agua, con huellas. */
  | { k: 'huellas'; camino: Casilla[] }
  /** Bote de pintura de un color: por ahí se empieza. */
  | { k: 'empezar'; color: string }
  /** Escalera que sube (+1) o baja (−1). */
  | { k: 'escalera'; sube: boolean };

export function pistaOculta(id: string, p: Partida): PistaOculta | undefined {
  switch (id) {
    case 'roja-reloj': return { k: 'reloj', sentido: p.relojRoja };
    case 'roja-cojin': return { k: 'tachado', txt: CUADRO_DE[p.tachado].emoji };
    case 'roja-papelera': return { k: 'volcado', abajo: p.volcado };
    case 'azul-espejo': return { k: 'espejo', desc: p.espejo };
    case 'azul-maceta': return { k: 'simbolo', txt: SIMBOLOS[p.simbolo] };
    case 'verde-regadera': return { k: 'arriba', color: COLOR_HEX[p.arriba] };
    case 'verde-huellas': return { k: 'huellas', camino: p.camino };
    case 'amarilla-reloj': return { k: 'reloj', sentido: p.relojAmarilla };
    case 'amarilla-bote': return { k: 'empezar', color: COLOR_HEX[p.inicioLlaves] };
    case 'amarilla-escalera': return { k: 'escalera', sube: p.sube };
  }
  return undefined;
}

/** Qué significa cada objeto oculto en esta partida (para el máster). */
export function significado(id: string, p: Partida): string {
  return ({
    'roja-reloj': p.relojRoja === 1 ? 'horario: cuadros de izquierda a derecha' : 'antihorario: cuadros de derecha a izquierda',
    'roja-cojin': `no cuenta ${CUADRO_DE[p.tachado].emoji} (${NOMBRE_COLOR[p.tachado]})`,
    'roja-papelera': p.volcado ? 'cara de abajo de cada dado' : 'cara de arriba de cada dado',
    'azul-espejo': p.espejo ? 'libros del 6 al 1' : 'libros del 1 al 6',
    'azul-maceta': `todos en ${SIMBOLOS[p.simbolo]}`,
    'verde-regadera': `${NOMBRE_COLOR[p.arriba]} arriba a la izquierda`,
    'verde-huellas': 'el camino del agua',
    'amarilla-reloj': p.relojAmarilla === 1 ? 'horario' : 'antihorario',
    'amarilla-bote': `empezar por ${NOMBRE_COLOR[p.inicioLlaves]}`,
    'amarilla-escalera': p.sube ? 'sumar 1' : 'restar 1',
  } as Record<string, string>)[id] ?? '';
}

// ---------- Pistas y soluciones (solo las ve el máster) ----------

const nombres = (cs: Color[]) => cs.map((c) => NOMBRE_COLOR[c]).join(', ');

/**
 * Pistas de cada acertijo, de la más suave a la más clara. El máster las ve todas y decide cuándo
 * y a quién darlas (a la tele o al móvil de un ayudante). Sin máster, la tele da las dos primeras
 * sola si pasa mucho rato sin avanzar.
 */
export function pistasDe(id: string, p: Partida): string[] {
  const esq = esquinasPuzle(p);
  const pistas: Record<string, string[]> = {
    'roja-alfombra': ['¿Habéis mirado debajo de la alfombra?', 'Tocad todo lo de la habitación: hay cosas que les llegan a los ayudantes.', 'Los cuadros dicen en qué orden van las fichas; el reloj, en qué sentido se leen, y el cojín, cuál sobra.', `Fichas: ${nombres(ordenAlfombra(p))}.`],
    'roja-cofre': ['Hay tres dados en la habitación.', 'Una rueda por dado, de izquierda a derecha.', p.volcado ? 'La papelera: se usa la cara de abajo (suma 7 con la de arriba).' : 'La papelera: se usa la cara de arriba, tal cual.', `Código: ${codigoCofre(p).join(' ')}.`],
    'azul-estanteria': ['Los libros tienen un dado en el lomo.', 'Hay que ordenarlos por el dado, pero ¿hacia dónde?', p.espejo ? 'El espejo: del 6 al 1.' : 'El espejo: del 1 al 6.'],
    'azul-cuadro': ['La palabra de los libros dice dónde mirar.', 'Al girar un dado, gira también el de su derecha: empezad por la izquierda.', `La maceta dice el símbolo: ${SIMBOLOS[p.simbolo]}.`],
    'verde-puzle': ['Es un tablero de parchís visto desde arriba: el de la pared dice cómo van los colores.', 'Toca una pieza y luego otra para cambiarlas. La meta en el centro y las blancas en cruz.', `La regadera dice el color de arriba a la izquierda: ${NOMBRE_COLOR[p.arriba]}.`, `Esquinas: ↖ ${NOMBRE_COLOR[esq[0]]}, ↗ ${NOMBRE_COLOR[esq[1]]}, ↘ ${NOMBRE_COLOR[esq[2]]}, ↙ ${NOMBRE_COLOR[esq[3]]}.`],
    'verde-camino': ['El agua no se cruza a ciegas: alguien sabe el camino.', 'En el agua, María va casilla a casilla con las flechas.', 'Las huellas del barro dibujan el camino hasta la puerta.', `${caminoTxt(p)}.`],
    'amarilla-llaves': ['Las llaves tienen los colores del parchís.', 'El bote de pintura dice por qué color empezar; el reloj, hacia dónde dar la vuelta al parchís de la pared.', `${nombres(ordenLlaves(p))}.`],
    'amarilla-rascar': ['La moneda sirve para algo de esta habitación.', 'Hay un cuadro con una esquina negra: rascadla.'],
    'amarilla-caja': ['Los números del cuadro rascado son para la caja… casi.', p.sube ? 'La escalera sube: uno más a cada número.' : 'La escalera baja: uno menos a cada número.', `Pulsad ${codigoCaja(p).join(', ')}.`],
    tablero: ['Cada ficha tiene su casa.', 'Cada ficha va a la casa de su color.'],
  };
  return pistas[id] ?? [];
}

/** «Entrar por el carril 2; → ↑ → ← …»: los pasos de la cruceta (↑ = hacia el fondo). */
const caminoTxt = (p: Partida) => {
  const pasos = p.camino.slice(1).map((x, i) => {
    const a = p.camino[i];
    return x.c > a.c ? '→' : x.c < a.c ? '←' : x.f > a.f ? '↑' : '↓';
  });
  return `Entrar por el carril ${p.camino[0].f + 1} (1 = delante); ${[...pasos, '→'].join(' ')}`;
};

/** La solución de cada acertijo en una línea, para el panel del máster. */
export function solucion(id: string, p: Partida): string {
  const esq = esquinasPuzle(p).map((c) => NOMBRE_COLOR[c]);
  return ({
    'roja-alfombra': `Fichas: ${nombres(ordenAlfombra(p))}`,
    'roja-cofre': `${codigoCofre(p).join(' ')} (dados ${p.dados.join(' ')}${p.volcado ? ', cara de abajo' : ''})`,
    'azul-estanteria': p.espejo ? 'Libros del 6 al 1' : 'Libros del 1 al 6',
    'azul-cuadro': `Todos en ${SIMBOLOS[p.simbolo]}, de izquierda a derecha`,
    'verde-puzle': `Meta en el centro, blancas en cruz; ↖ ${esq[0]}, ↗ ${esq[1]}, ↘ ${esq[2]}, ↙ ${esq[3]}`,
    'verde-camino': caminoTxt(p),
    'amarilla-llaves': nombres(ordenLlaves(p)),
    'amarilla-rascar': `Rascar la esquina: sale ${p.secuencia.join(' ')}`,
    'amarilla-caja': `${codigoCaja(p).join(' ')} (rascado ${p.secuencia.join(' ')} ${p.sube ? '+1' : '−1'})`,
    tablero: 'Cada ficha en la casa de su color',
  } as Record<string, string>)[id] ?? '';
}

/** Sin máster: segundos sin avanzar hasta que la tele da la primera y la segunda pista. */
export const ESPERA_PISTAS = [180, 360];

// ---------- Paneles ----------

export interface Pieza {
  /** Lo que identifica a la pieza para comprobar el orden. */
  k: string;
  /** Texto grande (letra, emoji…). */
  txt: string;
  /** Texto pequeño (el dado del lomo…). */
  sub?: string;
  color?: string;
}

export type Panel =
  /** Candado de ruedas: cada rueda del 1 al 6. */
  | { tipo: 'candado'; ruedas: number[] }
  /** Piezas que se ordenan tocando dos para cambiarlas de sitio. `cols` = columnas de la rejilla. */
  | { tipo: 'orden'; piezas: Pieza[]; cols: number; sel?: number; pregunta: string; leyenda?: boolean }
  /** Dados del cuadro: el símbolo (0–5) de cada uno. */
  | { tipo: 'dados'; caras: number[] }
  /** Cuadro con la esquina negra para rascar. */
  | { tipo: 'rascar'; rascado: boolean }
  /** Caja fuerte: los números del dado que se llevan metidos. */
  | { tipo: 'secuencia'; entrada: number[] }
  /** Solo mirar (cuadros, dados…): imágenes sin explicación. */
  | { tipo: 'ver'; piezas: Pieza[]; marco?: boolean; dado?: boolean }
  /** Parchís de debajo de la alfombra: las fichas puestas en cada casilla del camino y la elegida. */
  | { tipo: 'huecos'; huecos: (Color | null)[]; sel?: Color }
  /** Tablero final: qué ficha hay en cada casa y cuál está elegida. */
  | { tipo: 'tablero'; casas: (Color | null)[]; sel?: Color };

export type AccionPanel =
  | { a: 'rueda'; i: number; d: 1 | -1 }
  | { a: 'tocar'; i: number }
  | { a: 'rascado' }
  | { a: 'numero'; n: number }
  | { a: 'ficha'; c: Color };

const dadoTxt = (n: number) => CARA_DADO[n - 1];

/** Estado inicial del panel de cada acertijo (desordenado, pero siempre igual). */
export function panelInicial(id: string, partida: Partida): Panel | undefined {
  switch (id) {
    case 'roja-alfombra':
      return { tipo: 'huecos', huecos: [null, null, null] };
    case 'roja-cofre':
      return { tipo: 'candado', ruedas: [1, 1, 1] };
    case 'azul-estanteria': {
      // La letra de cada libro no se ve hasta que están bien: solo el dado del lomo.
      const orden = [3, 0, 5, 1, 4, 2];
      return {
        tipo: 'orden', cols: 6, pregunta: '',
        piezas: orden.map((i) => {
          const n = partida.espejo ? 6 - i : i + 1;
          return { k: PALABRA[i], txt: dadoTxt(n), color: ['#7b4fd6', '#2a7de1', '#e07a2b', '#2bb673', '#e63946', '#c89b2b'][i] };
        }),
      };
    }
    case 'azul-cuadro':
      return { tipo: 'dados', caras: [...partida.dadosInicio] };
    case 'verde-puzle': {
      // 3 × 3: esquinas de colores, cruz blanca y el centro con la meta.
      const sol = puzleSolucion();
      const orden = [8, 4, 6, 1, 0, 3, 2, 7, 5];
      return { tipo: 'orden', cols: 3, pregunta: '', leyenda: true, piezas: orden.map((i) => sol[i]) };
    }
    case 'amarilla-llaves':
      return {
        tipo: 'orden', cols: 4, pregunta: '', leyenda: true,
        piezas: (['verde', 'roja', 'amarilla', 'azul'] as Color[]).map((c) => ({ k: c, txt: '🗝️', color: COLOR_HEX[c] })),
      };
    case 'amarilla-rascar':
      return { tipo: 'rascar', rascado: false };
    case 'amarilla-caja':
      return { tipo: 'secuencia', entrada: [] };
    case 'tablero':
      return { tipo: 'tablero', casas: [null, null, null, null] };
  }
  return undefined;
}

/** El puzle de la pared bien colocado (las piezas blancas de la cruz valen en cualquier brazo). */
function puzleSolucion(): Pieza[] {
  const esquina = (c: Color): Pieza => ({ k: c, txt: '', color: COLOR_HEX[c] });
  const cruz: Pieza = { k: 'cruz', txt: '', color: '#f4efe2' };
  return [
    esquina('amarilla'), cruz, esquina('azul'),
    cruz, { k: 'meta', txt: '🏁', color: '#f4efe2' }, cruz,
    esquina('verde'), cruz, esquina('roja'),
  ];
}

/** El puzle está bien con la meta en el centro, las blancas en cruz y las esquinas del tablero clásico con el color de la regadera arriba a la izquierda. */
function puzleBueno(ks: string[], partida: Partida) {
  if (ks[4] !== 'meta' || [1, 3, 5, 7].some((i) => ks[i] !== 'cruz')) return false;
  return [0, 2, 8, 6].map((i) => ks[i]).join() === esquinasPuzle(partida).join();
}

/** Casas del tablero final, en el mismo orden que el puzle: arriba-izq, arriba-der, abajo-der, abajo-izq. */
export const CASAS_TABLERO: Color[] = ORDEN_PARCHIS;

/** Aplica lo que toca la protagonista. Devuelve true si con eso queda resuelto. */
export function aplicar(id: string, p: Panel, ac: AccionPanel, fichas: Color[], partida: Partida): boolean {
  if (p.tipo === 'candado' && ac.a === 'rueda') {
    const i = ac.i | 0;
    if (i < 0 || i >= p.ruedas.length) return false;
    p.ruedas[i] = ((p.ruedas[i] - 1 + ac.d + 6) % 6) + 1;
    const codigo = codigoCofre(partida);
    return p.ruedas.every((v, j) => v === codigo[j]);
  }
  if (p.tipo === 'orden' && ac.a === 'tocar') {
    const i = ac.i | 0;
    if (i < 0 || i >= p.piezas.length) return false;
    if (p.sel === undefined) { p.sel = i; return false; }
    [p.piezas[p.sel], p.piezas[i]] = [p.piezas[i], p.piezas[p.sel]];
    p.sel = undefined;
    const bien = ordenBueno(id, p.piezas, partida);
    // Los libros bien ordenados enseñan su letra: la palabra dice dónde mirar.
    if (bien && id === 'azul-estanteria') p.piezas.forEach((x) => { x.sub = x.txt; x.txt = x.k; });
    return bien;
  }
  if (p.tipo === 'dados' && ac.a === 'tocar') {
    const i = ac.i | 0;
    if (i < 0 || i >= p.caras.length) return false;
    // Cubo de lógica: girar un dado gira también el de su derecha.
    for (const j of [i, i + 1]) if (j < p.caras.length) p.caras[j] = (p.caras[j] + 1) % 6;
    return p.caras.every((c) => c === partida.simbolo);
  }
  if (p.tipo === 'rascar' && ac.a === 'rascado') {
    p.rascado = true;
    return true;
  }
  if (p.tipo === 'secuencia' && ac.a === 'numero') {
    const n = ac.n | 0;
    if (n < 1 || n > 6) return false;
    p.entrada.push(n);
    // Si se equivoca, la caja hace clac y vuelve a empezar.
    const codigo = codigoCaja(partida);
    if (codigo[p.entrada.length - 1] !== n) { p.entrada = []; return false; }
    return p.entrada.length === codigo.length;
  }
  if (p.tipo === 'huecos') {
    // Se toca una ficha y luego una casilla. Una casilla con ficha, sin ficha elegida, la devuelve.
    if (ac.a === 'ficha' && ORDEN_PARCHIS.includes(ac.c)) { p.sel = p.sel === ac.c ? undefined : ac.c; return false; }
    if (ac.a !== 'tocar') return false;
    const i = ac.i | 0;
    if (i < 0 || i >= p.huecos.length) return false;
    if (!p.sel) { p.huecos[i] = null; return false; }
    for (let j = 0; j < p.huecos.length; j++) if (p.huecos[j] === p.sel) p.huecos[j] = null;
    p.huecos[i] = p.sel;
    p.sel = undefined;
    return p.huecos.join() === ordenAlfombra(partida).join();
  }
  if (p.tipo === 'tablero') {
    if (ac.a === 'ficha' && fichas.includes(ac.c)) { p.sel = ac.c; return false; }
    if (ac.a === 'tocar' && p.sel) {
      const i = ac.i | 0;
      if (i < 0 || i > 3) return false;
      for (let j = 0; j < 4; j++) if (p.casas[j] === p.sel) p.casas[j] = null;
      p.casas[i] = p.sel;
      p.sel = undefined;
      return p.casas.every((c, j) => c === CASAS_TABLERO[j]);
    }
  }
  return false;
}

function ordenBueno(id: string, piezas: Pieza[], partida: Partida) {
  const ks = piezas.map((x) => x.k);
  if (id === 'azul-estanteria') return ks.join('') === PALABRA;
  if (id === 'amarilla-llaves') return ks.join() === ordenLlaves(partida).join();
  if (id === 'verde-puzle') return puzleBueno(ks, partida);
  return false;
}

/** Lo que se dice al resolver cada acertijo (si no da ficha). Sin destripar lo siguiente. */
export function alResolver(id: string, p: Partida): string | undefined {
  return {
    'roja-alfombra': '¡Clic! Se ha oído algo…',
    'azul-estanteria': '📚 Los libros encajan',
    'amarilla-llaves': '🪙 ¡Una moneda!',
    'amarilla-rascar': `${p.secuencia.join(' · ')}`,
  }[id];
}
