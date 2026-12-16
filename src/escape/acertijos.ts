import type { Color } from './tipos.ts';

// Los acertijos del escape room: soluciones, pistas y cómo se juega cada uno.
// Todo lo que se puede cambiar (códigos, palabras, órdenes, textos de las pistas) está aquí.
//
// Hay dos clases:
// - De panel: la protagonista los abre al usarlos y se juegan en su móvil; la tele los enseña.
// - De suelo: las casillas de la alfombra y el camino verde se juegan pisando con María.
//
// Los paneles y los indicios (cuadros, dados…) se enseñan con imágenes, sin explicar la
// solución: la gracia es descubrirla. Las pistas las da el máster cuando quiere.

export const COLOR_HEX: Record<Color, string> = { roja: '#e63946', azul: '#2a7de1', verde: '#2bb673', amarilla: '#f4c430' };

// ---------- Soluciones ----------
// Los números, órdenes y el camino cambian en cada partida nueva (si se reinicia, hay que volver a
// pensar). La palabra CUADRO es fija porque es la que lleva al cuadro de la habitación azul.

/** Orden de los colores alrededor del tablero de parchís clásico, en el sentido de las agujas del reloj. */
export const ORDEN_PARCHIS: Color[] = ['amarilla', 'azul', 'roja', 'verde'];

/**
 * Los acertijos de ordenar colores (llaves y puzle de la pared) siguen una misma regla:
 * se empieza por el color de la habitación y se da la vuelta al parchís como marca el reloj de
 * la pared, que va hacia atrás (al revés que las agujas del reloj).
 */
export function ordenAlReves(desde: Color): Color[] {
  const al = [...ORDEN_PARCHIS].reverse(), i = al.indexOf(desde);
  return [...al.slice(i), ...al.slice(0, i)];
}

/** Azul: la palabra de los libros; cada letra lleva en el lomo el dado de su posición. */
export const PALABRA = 'CUADRO';
/** Icono de la cara especial de los dados del cuadro. */
export const ICONO = '🤖';

/** Roja: lo que pinta cada cuadro de la pared, según su color. */
export const CUADRO_DE: Record<Color, { emoji: string; nombre: string }> = {
  verde: { emoji: '🍏', nombre: 'una manzana' },
  amarilla: { emoji: '☀️', nombre: 'un sol' },
  roja: { emoji: '🍓', nombre: 'una fresa' },
  azul: { emoji: '🌊', nombre: 'el mar' },
};

const NOMBRE_COLOR: Record<Color, string> = { roja: 'rojo', azul: 'azul', verde: 'verde', amarilla: 'amarillo' };

export interface Partida {
  /** Roja: colores de los cuadros de la pared, de izquierda a derecha (= orden de las casillas). */
  cuadros: Color[];
  /** Roja: casillas bajo la alfombra (2 × 2): [delante-izq, delante-der, fondo-izq, fondo-der]. */
  casillas: Color[];
  /** Roja: lo que marcan el dado de la mesa y el del suelo. */
  dadoMesa: number;
  dadoSuelo: number;
  /** Azul: cara inicial de los 4 dados del cuadro (5 = el icono). */
  dadosInicio: number[];
  /** Verde: columna del cuadro verde en cada fila (3 columnas × 5 filas, de delante al fondo). */
  camino: number[];
  /** Amarilla: lo que sale al rascar = combinación de la caja fuerte. */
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

export function nuevaPartida(azar: () => number = Math.random): Partida {
  const dado = () => 1 + Math.floor(azar() * 6);
  const colores: Color[] = ['roja', 'azul', 'verde', 'amarilla'];
  // El camino va en zigzag: cada fila, una columna a la izquierda o a la derecha de la anterior.
  const camino = [Math.floor(azar() * 3)];
  while (camino.length < 5) {
    const c = camino[camino.length - 1];
    camino.push(c === 0 ? 1 : c === 2 ? 1 : azar() < 0.5 ? 0 : 2);
  }
  const dadosInicio = [0, 1, 2, 3].map(() => Math.floor(azar() * 5));
  return {
    cuadros: barajar(colores, azar),
    casillas: barajar(colores, azar),
    dadoMesa: dado(),
    dadoSuelo: dado(),
    dadosInicio,
    camino,
    secuencia: [dado(), dado(), dado()],
  };
}

export const codigoCofre = (p: Partida) => [p.dadoMesa, 7 - p.dadoMesa, p.dadoSuelo, 7 - p.dadoSuelo];

/** Lo que se ve al usar un objeto de pista: imágenes, sin explicaciones. */
export function panelPista(id: string, p: Partida): Panel | undefined {
  if (id === 'roja-cuadros') return { tipo: 'ver', piezas: p.cuadros.map((c) => ({ k: c, txt: CUADRO_DE[c].emoji })), marco: true };
  if (id === 'roja-escritorio') return { tipo: 'ver', piezas: [{ k: 'dado', txt: CARA_DADO[p.dadoMesa - 1] }], dado: true };
  if (id === 'roja-dado') return { tipo: 'ver', piezas: [{ k: 'dado', txt: CARA_DADO[p.dadoSuelo - 1] }], dado: true };
  return undefined;
}

export const CARA_DADO = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

// ---------- Pistas y soluciones (solo las ve el máster) ----------

const nombres = (cs: Color[]) => cs.map((c) => NOMBRE_COLOR[c]).join(', ');

/**
 * Pistas de cada acertijo, de la más suave a la más clara. El máster las ve todas y decide cuándo
 * y a quién darlas (a la tele o al móvil de un ayudante). Sin máster, la tele da las dos primeras
 * sola si pasa mucho rato sin avanzar.
 */
export function pistasDe(id: string, p: Partida): string[] {
  const pistas: Record<string, string[]> = {
    'roja-alfombra': ['¿Habéis mirado debajo de la alfombra?', 'Mirad bien los cuadros de la pared: cada uno tiene un color.', 'Pisad las casillas en el orden de los cuadros, de izquierda a derecha.', `Orden: ${nombres(p.cuadros)}.`],
    'roja-cofre': ['Hay dos dados escondidos en la habitación.', 'En un dado, las caras de arriba y de abajo siempre suman 7.', 'Candado: dado de la mesa, su cara de abajo, dado del suelo, su cara de abajo.', `Código: ${codigoCofre(p).join(' ')}.`],
    'azul-estanteria': ['Fijaos en el lomo de los libros.', 'Cada libro tiene un dado: ordenadlos del 1 al 6.', `La palabra es ${PALABRA}.`],
    'azul-cuadro': ['La palabra de los libros dice dónde mirar.', 'Los dados del cuadro están unidos: al girar uno, gira también el de su derecha.', `Empezad por la izquierda y poned cada dado en ${ICONO} antes de pasar al siguiente.`],
    'verde-puzle': ['Es un tablero de parchís visto desde arriba.', 'Toca una pieza y luego otra para cambiarlas de sitio. La meta 🏁 va en el centro y las blancas forman una cruz.', '¿Habéis visto el reloj? Va hacia atrás.', 'Empezad por el color de esta habitación arriba a la izquierda y seguid las esquinas al revés que las agujas del reloj.', `Esquinas: ${nombres(ordenAlReves('verde'))}, empezando arriba a la izquierda y bajando por la izquierda.`],
    'verde-camino': ['No todo el suelo aguanta.', 'Solo se pisan los cuadros verdes.', 'Id despacio: el camino va en zigzag.'],
    'amarilla-llaves': ['Las llaves tienen los colores del parchís.', '¿Habéis visto el reloj? Va hacia atrás, como en la habitación verde.', 'Empezad por el color de esta habitación y dad la vuelta al parchís al revés que las agujas del reloj.', `${nombres(ordenAlReves('amarilla'))}.`],
    'amarilla-rascar': ['La moneda sirve para algo de esta habitación.', 'Hay un cuadro con una esquina negra: rascadla.'],
    'amarilla-caja': ['Los números del cuadro rascado sirven para algo.', `Pulsad ${p.secuencia.join(', ')}.`],
    tablero: ['Cada ficha tiene su casa.', 'Cada ficha va a la casa de su color.'],
  };
  return pistas[id] ?? [];
}

/** La solución de cada acertijo en una línea, para el panel del máster. */
export function solucion(id: string, p: Partida): string {
  const cols = p.camino.map((c) => ['izquierda', 'centro', 'derecha'][c]).join(' → ');
  return ({
    'roja-alfombra': `Pisar: ${nombres(p.cuadros)}`,
    'roja-cofre': `${codigoCofre(p).join(' ')} (mesa ${p.dadoMesa}, suelo ${p.dadoSuelo})`,
    'azul-estanteria': PALABRA,
    'azul-cuadro': `Todos en ${ICONO}, de izquierda a derecha`,
    'verde-puzle': 'Meta en el centro, blancas en cruz; esquinas verde ↖, rojo ↙, azul ↘, amarillo ↗',
    'verde-camino': `De delante al fondo: ${cols}`,
    'amarilla-llaves': nombres(ordenAlReves('amarilla')),
    'amarilla-rascar': `Rascar la esquina: sale ${p.secuencia.join(' ')}`,
    'amarilla-caja': p.secuencia.join(' '),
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
  | { tipo: 'orden'; piezas: Pieza[]; cols: number; sel?: number; pregunta: string }
  /** Dados del cuadro: cara 0–5 de cada uno; la cara 5 es el icono. */
  | { tipo: 'dados'; caras: number[] }
  /** Cuadro con la esquina negra para rascar. */
  | { tipo: 'rascar'; rascado: boolean }
  /** Caja fuerte: los números del dado que se llevan metidos. */
  | { tipo: 'secuencia'; entrada: number[] }
  /** Solo mirar (cuadros, dados…): imágenes sin explicación. */
  | { tipo: 'ver'; piezas: Pieza[]; marco?: boolean; dado?: boolean }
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
    case 'roja-cofre':
      return { tipo: 'candado', ruedas: [1, 1, 1, 1] };
    case 'azul-estanteria': {
      const orden = [3, 0, 5, 1, 4, 2];
      return {
        tipo: 'orden', cols: 6, pregunta: '',
        piezas: orden.map((i) => ({ k: PALABRA[i], txt: PALABRA[i], sub: dadoTxt(i + 1), color: ['#7b4fd6', '#2a7de1', '#e07a2b', '#2bb673', '#e63946', '#c89b2b'][i] })),
      };
    }
    case 'azul-cuadro':
      return { tipo: 'dados', caras: [...partida.dadosInicio] };
    case 'verde-puzle': {
      // 3 × 3: esquinas de colores, cruz blanca y el centro con la meta.
      const sol = puzleSolucion();
      const orden = [8, 4, 6, 1, 0, 3, 2, 7, 5];
      return { tipo: 'orden', cols: 3, pregunta: '', piezas: orden.map((i) => sol[i]) };
    }
    case 'amarilla-llaves':
      return {
        tipo: 'orden', cols: 4, pregunta: '',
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

/**
 * El puzle está bien con la meta en el centro, las blancas en cruz y las esquinas empezando por
 * el verde (el color de la sala) arriba a la izquierda y siguiendo al revés que las agujas del
 * reloj (como el reloj de la pared): ↖ ↙ ↘ ↗. Es el tablero clásico, con el verde arriba.
 */
function puzleBueno(ks: string[]) {
  if (ks[4] !== 'meta' || [1, 3, 5, 7].some((i) => ks[i] !== 'cruz')) return false;
  return [0, 6, 8, 2].map((i) => ks[i]).join() === ordenAlReves('verde').join();
}

/** Casas del tablero final, en el mismo orden que el puzle: arriba-izq, arriba-der, abajo-der, abajo-izq. */
export const CASAS_TABLERO: Color[] = ['amarilla', 'azul', 'roja', 'verde'];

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
    return ordenBueno(id, p.piezas);
  }
  if (p.tipo === 'dados' && ac.a === 'tocar') {
    const i = ac.i | 0;
    if (i < 0 || i >= p.caras.length) return false;
    // Cubo de lógica: girar un dado gira también el de su derecha.
    for (const j of [i, i + 1]) if (j < p.caras.length) p.caras[j] = (p.caras[j] + 1) % 6;
    return p.caras.every((c) => c === 5);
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
    if (partida.secuencia[p.entrada.length - 1] !== n) { p.entrada = []; return false; }
    return p.entrada.length === partida.secuencia.length;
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

function ordenBueno(id: string, piezas: Pieza[]) {
  const ks = piezas.map((x) => x.k);
  if (id === 'azul-estanteria') return ks.join('') === PALABRA;
  if (id === 'amarilla-llaves') return ks.join() === ordenAlReves('amarilla').join();
  if (id === 'verde-puzle') return puzleBueno(ks);
  return false;
}

/** Lo que se dice al resolver cada acertijo (si no da ficha). Sin destripar lo siguiente. */
export function alResolver(id: string, p: Partida): string | undefined {
  return {
    'roja-alfombra': '¡Clic! Se ha oído algo…',
    'azul-estanteria': '📚 Los libros encajan',
    'verde-puzle': '🧩 ¡Clic! Algo ha cambiado en el agua',
    'amarilla-llaves': '🪙 ¡Una moneda!',
    'amarilla-rascar': `${p.secuencia.join(' · ')}`,
  }[id];
}
