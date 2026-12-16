import type { Color } from './tipos.ts';

// Los acertijos del escape room: soluciones, pistas y cómo se juega cada uno.
// Todo lo que se puede cambiar (códigos, palabras, órdenes, textos de las pistas) está aquí.
//
// Hay dos clases:
// - De panel: la protagonista los abre al usarlos y se juegan en su móvil; la tele los enseña.
// - De suelo: las casillas de la alfombra y el camino verde se juegan pisando con María.

export const COLOR_HEX: Record<Color, string> = { roja: '#e63946', azul: '#2a7de1', verde: '#2bb673', amarilla: '#f4c430' };

// ---------- Soluciones ----------
// Los números, órdenes y el camino cambian en cada partida nueva (si se reinicia, hay que volver a
// pensar). La palabra CUADRO es fija porque es la que lleva al cuadro de la habitación azul.

/** Orden de los colores alrededor del tablero de parchís (llaves, puzle de la pared y tablero). */
export const ORDEN_PARCHIS: Color[] = ['amarilla', 'azul', 'roja', 'verde'];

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

/** Texto de los objetos de pista que dependen de la partida (cuadros, dados). */
export function textoPista(id: string, p: Partida): string | undefined {
  const cara = (n: number) => `${['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][n - 1]} ${n}`;
  if (id === 'roja-cuadros')
    return `Cuatro cuadros, de izquierda a derecha: ${p.cuadros.map((c) => `${CUADRO_DE[c].emoji} ${CUADRO_DE[c].nombre}`).join(', ')}.`;
  if (id === 'roja-escritorio') return `Bajo la mesa hay un dado. Marca un ${cara(p.dadoMesa)}.`;
  if (id === 'roja-dado') return `Un dado tirado en el suelo. Marca un ${cara(p.dadoSuelo)}.`;
  return undefined;
}

// ---------- Pistas ----------

/**
 * Pistas repartidas: cada ayudante recibe en su móvil algunas de las de la habitación en la que
 * están (se reparten por turnos). Si no hay ayudantes, las ve la protagonista.
 */
export const PISTAS_AYUDANTES: Record<Color, string[]> = {
  roja: [
    'Cada cuadro de la pared es un color. Pisad las casillas de la alfombra en el orden de los cuadros, de izquierda a derecha.',
    'En un dado, las caras opuestas siempre suman 7.',
    'El candado del cofre: primero el dado de la mesa y luego el del suelo. De cada dado, la cara que se ve y la de debajo.',
  ],
  azul: [
    'Cada libro lleva un dado en el lomo. Ordenadlos del 1 al 6 y saldrá una palabra.',
    'La palabra de los libros dice dónde está escondida la ficha.',
    'Los dados del cuadro están unidos: al girar uno, gira también el de su derecha. Empezad por la izquierda.',
  ],
  verde: [
    'El puzle de la pared es un tablero de parchís visto desde arriba: amarillo arriba a la izquierda y, como las agujas del reloj, azul, rojo y verde.',
    'Al terminar el puzle aparece un camino de cuadros verdes. Pisad solo los verdes: si pisáis el agua, vuelta a empezar.',
  ],
  amarilla: [
    'Las llaves van en el orden de los colores del parchís: amarillo, azul, rojo y verde.',
    'Con la moneda se puede rascar algo que esté pintado de negro.',
    'La caja fuerte se abre girando el dado a los números que salgan al rascar, en orden.',
    'Al final, cada ficha va a la casa de su color en el tablero.',
  ],
};

/** Pista general en la tele si pasa un rato sin avanzar: primero una suave y luego otra más clara. */
export function pistasTele(id: string, p: Partida): [string, string] | undefined {
  const colores = (cs: Color[]) => cs.map((c) => NOMBRE_COLOR[c]).join(', ');
  const pistas: Record<string, [string, string]> = {
    'roja-alfombra': ['Mirad los cuadros de la pared: cada uno es un color.', `Pisad las casillas en este orden: ${colores(p.cuadros)}.`],
    'roja-cofre': ['Hay dos dados en la habitación, y las caras opuestas de un dado suman 7.', `El código del candado es ${codigoCofre(p).join(' ')}.`],
    'azul-estanteria': ['Ordenad los libros por el dado de su lomo, del 1 al 6.', `La palabra es ${PALABRA}.`],
    'azul-cuadro': ['Al girar un dado gira también el de su derecha: empezad por el de la izquierda.', `Poned el primero en ${ICONO}, luego el segundo, y así hasta el último.`],
    'verde-puzle': ['Es un tablero de parchís: cada esquina, de su color.', 'Amarillo arriba a la izquierda, azul arriba a la derecha, rojo abajo a la derecha y verde abajo a la izquierda.'],
    'verde-camino': ['Solo se pisan los cuadros verdes.', 'El camino va en zigzag: id despacio de un cuadro verde al siguiente.'],
    'amarilla-llaves': ['Las llaves van en el orden de los colores del parchís.', `${colores(ORDEN_PARCHIS)}.`],
    'amarilla-rascar': ['La moneda de las llaves sirve para rascar el cuadro de la pared.', 'Acercaos al cuadro y rascad la esquina negra con el dedo.'],
    'amarilla-caja': ['Los números del cuadro rascado son la combinación.', `Pulsad ${p.secuencia.join(', ')}.`],
    tablero: ['Cada ficha va a la casa de su color.', 'Tocad una ficha y luego la casa de su mismo color.'],
  };
  return pistas[id];
}

/** Segundos sin avanzar hasta la primera y la segunda pista de la tele. */
export const ESPERA_PISTAS = [90, 180];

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
  /** Tablero final: qué ficha hay en cada casa y cuál está elegida. */
  | { tipo: 'tablero'; casas: (Color | null)[]; sel?: Color };

export type AccionPanel =
  | { a: 'rueda'; i: number; d: 1 | -1 }
  | { a: 'tocar'; i: number }
  | { a: 'rascado' }
  | { a: 'numero'; n: number }
  | { a: 'ficha'; c: Color };

const dadoTxt = (n: number) => ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][n - 1];

/** Estado inicial del panel de cada acertijo (desordenado, pero siempre igual). */
export function panelInicial(id: string, partida: Partida): Panel | undefined {
  switch (id) {
    case 'roja-cofre':
      return { tipo: 'candado', ruedas: [1, 1, 1, 1] };
    case 'azul-estanteria': {
      const orden = [3, 0, 5, 1, 4, 2];
      return {
        tipo: 'orden', cols: 6, pregunta: 'Toca dos libros para cambiarlos de sitio',
        piezas: orden.map((i) => ({ k: PALABRA[i], txt: PALABRA[i], sub: dadoTxt(i + 1), color: ['#7b4fd6', '#2a7de1', '#e07a2b', '#2bb673', '#e63946', '#c89b2b'][i] })),
      };
    }
    case 'azul-cuadro':
      return { tipo: 'dados', caras: [...partida.dadosInicio] };
    case 'verde-puzle': {
      // 3 × 3: esquinas de colores, cruz blanca y el centro con la meta.
      const sol = puzleSolucion();
      const orden = [8, 4, 6, 1, 0, 3, 2, 7, 5];
      return { tipo: 'orden', cols: 3, pregunta: 'Toca dos piezas para cambiarlas de sitio', piezas: orden.map((i) => sol[i]) };
    }
    case 'amarilla-llaves':
      return {
        tipo: 'orden', cols: 4, pregunta: 'Toca dos llaves para cambiarlas de sitio',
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
  if (id === 'amarilla-llaves') return ks.join() === ORDEN_PARCHIS.join();
  if (id === 'verde-puzle') return ks.join() === puzleSolucion().map((x) => x.k).join();
  return false;
}

/** Lo que se dice al resolver cada acertijo (si no da ficha). */
export function alResolver(id: string, p: Partida): string | undefined {
  return {
    'roja-alfombra': '¡Clic! Algo se ha abierto en el cofre… solo falta el candado',
    'azul-estanteria': `Los libros dicen ${PALABRA}: ¿qué cuadro habrá en esta habitación?`,
    'verde-puzle': 'El puzle encaja y aparece un camino de cuadros verdes sobre el agua',
    'amarilla-llaves': '🪙 Las llaves abren un cajón con una moneda',
    'amarilla-rascar': `Debajo de lo negro aparecen unos números: ${p.secuencia.join(' · ')}`,
  }[id];
}
