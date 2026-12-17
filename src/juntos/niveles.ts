// Niveles y reglas de «Juntos hasta la puerta» (batalla 3). Todo lo que se puede ajustar está aquí.
//
// Los niveles se construyen según cuántos muñecos juegan (de 2 a 6) para que hagan falta todos:
// la báscula solo abre la reja con todos encima, el fardo solo se mueve si empujan todos, hay un
// botón por muñeco, la balsa solo cruza y el ascensor solo sube con todos encima. En los niveles 1
// y 4 la llave está tan alta que hace falta una escalera de todos; en los otros, a la altura de dos.
// En el nivel 3 hay un puente que solo está mientras alguien pisa un botón azul (hay uno a cada
// lado, para que pase también el último). En el nivel 5 van todos atados con una cuerda.
//
// El mundo mide 800 × 450 y la tele lo pinta estirado a 1920 × 1080. Abajo a la derecha
// (x > 717, y > 340) la tele pone el QR para unirse: ahí no va nada importante.

export const ANCHO = 800, ALTO = 450, T = 25;
export const MIN_MUNECOS = 2, MAX_MUNECOS = 6;

/** Todos los muñecos miden lo mismo. */
export const MUNECO = { w: 22, h: 40 };

export const fisica = {
  /** Gravedad (px/s²). */
  gravedad: 1800,
  /** Velocidad al saltar (px/s): con esta gravedad se sube unos 75 px. */
  salto: 520,
  /** Velocidad andando (px/s). */
  paso: 170,
  /** Segundos que vale un salto pulsado justo antes de tocar el suelo. */
  colchonSalto: 0.16,
  /** Segundos que se puede saltar después de dejar el suelo. */
  coyote: 0.09,
};

/**
 * Largo de la cuerda que ata a cada uno con el siguiente en el último nivel (px, de centro a
 * centro). Da para saltar un hoyo de uno en uno y, si uno cae, se queda colgando sin tocar el fondo.
 */
export const CUERDA = 140;

/**
 * Altura de la repisa de la llave sobre el suelo: saltando sola María no llega (sube unos 75 px);
 * subida encima de otro, sí (sobran unos 30 px).
 */
export const ALTURA_LLAVE = MUNECO.h + 45;

/**
 * Nivel 1: la llave está tan alta que hace falta una escalera con todos. Cada uno se pone encima
 * del anterior medio cuerpo más a la derecha, y así se sube de escalón en escalón (de uno a otro
 * hay un cuerpo, que sí se salta). Con n − 1 de escalera y María saltando arriba se llega (sobran
 * unos 20 px); con uno menos, no.
 */
export const alturaEscalera = (n: number) => (n - 1) * MUNECO.h + 50;

export type Tema = 'parchis' | 'isla' | 'oca' | 'colonos' | 'conquista';

/**
 * Piezas del mundo: suelo y paredes (macizos), reja (maciza hasta que se pisan todos los botones
 * o la báscula), puente (macizo solo mientras alguien pisa un botón azul) y agua (te devuelve al
 * principio; el fardo flota en ella).
 */
export interface Bloque { x: number; y: number; w: number; h: number; k: 'suelo' | 'reja' | 'agua' | 'puente' }

export interface Nivel {
  nombre: string;
  tema: Tema;
  bloques: Bloque[];
  /** Dónde salen los muñecos, de izquierda a derecha, y la altura de sus pies. */
  salidas: number[];
  sueloSalida: number;
  llave: { x: number; y: number };
  /** Puerta: x de su borde izquierdo y altura del suelo donde está. */
  puerta: { x: number; y: number };
  /** Botones (abren la reja si se pisan todos a la vez): x de su borde izquierdo y altura del suelo. */
  botones: { x: number; y: number }[];
  /** Báscula: abre la reja cuando están todos encima (también subidos unos en otros). */
  bascula?: { x: number; y: number; w: number };
  /** Botones azules: mientras se pisa alguno, el puente está puesto. */
  azules?: { x: number; y: number }[];
  fardo?: { x: number; y: number };
  /**
   * Ascensor (eje y: sube de `abajo` a `arriba`) o balsa (eje x: cruza de `abajo` a `arriba` a la
   * altura y). Solo se mueve con todos encima y vuelve cuando se queda vacío y alguien espera.
   */
  ascensor?: { eje: 'x' | 'y'; x: number; y: number; w: number; abajo: number; arriba: number };
  /** El Máster mira desde arriba (no tira nada). */
  master?: boolean;
  /** Todos atados con una cuerda de este largo, cada uno al siguiente. */
  cuerda?: number;
}

const salidas = (x0: number, n: number) => Array.from({ length: n }, (_, i) => x0 + i * 23);

/** Nivel 1: una escalera de todos para coger la llave; la báscula abre la reja con todos encima. */
function parchis(n: number): Nivel {
  const suelo = 400, reja = 600, H = alturaEscalera(n);
  const bloques: Bloque[] = [
    { x: 0, y: suelo, w: ANCHO, h: ALTO - suelo, k: 'suelo' },
    { x: 250, y: suelo - H, w: 75, h: 15, k: 'suelo' },
    { x: reja, y: 0, w: 25, h: suelo, k: 'reja' },
  ];
  const w = n * 26 + 14;
  return {
    nombre: 'El tablero del Parchís', tema: 'parchis', bloques, salidas: salidas(20, n), sueloSalida: suelo,
    llave: { x: 278, y: suelo - H - 14 }, puerta: { x: 650, y: suelo }, botones: [],
    bascula: { x: Math.round(470 - w / 2), y: suelo, w },
  };
}

/** Nivel 2: empujar entre todos el fardo al agua, un botón por muñeco y María encima de otro para la llave. */
function isla(n: number): Nivel {
  const H = ALTURA_LLAVE, suelo = 350, hueco = { x: 325, w: 150 }, reja = 600;
  const bloques: Bloque[] = [
    { x: 0, y: suelo, w: hueco.x, h: ALTO - suelo, k: 'suelo' },
    { x: hueco.x + hueco.w, y: suelo, w: ANCHO - hueco.x - hueco.w, h: ALTO - suelo, k: 'suelo' },
    { x: hueco.x, y: 400, w: hueco.w, h: ALTO - 400, k: 'agua' },
    // La repisa de la llave, pegada a la reja.
    { x: 540, y: suelo - H, w: reja - 540, h: 15, k: 'suelo' },
    { x: reja, y: 0, w: 25, h: suelo, k: 'reja' },
  ];
  // Los botones, repartidos por la orilla izquierda; los de la derecha quedan bajo el fardo.
  const botones = Array.from({ length: n }, (_, i) => ({ x: Math.round(15 + (i * (hueco.x - 50)) / (n - 1)), y: suelo }));
  return {
    nombre: 'La Isla de las Ovejas', tema: 'isla', bloques, salidas: salidas(8, n), sueloSalida: suelo,
    llave: { x: 562, y: suelo - H - 14 }, puerta: { x: 650, y: suelo }, botones, fardo: { x: 150, y: suelo - 50 },
  };
}

/** Nivel 3: el puente de los botones azules, la llave a la altura de dos y la báscula de todos. */
function oca(n: number): Nivel {
  const H = ALTURA_LLAVE, suelo = 400, rio = { x: 290, w: 130 }, reja = 635;
  const bloques: Bloque[] = [
    { x: 0, y: suelo, w: rio.x, h: ALTO - suelo, k: 'suelo' },
    { x: rio.x + rio.w, y: suelo, w: ANCHO - rio.x - rio.w, h: ALTO - suelo, k: 'suelo' },
    { x: rio.x, y: suelo + 14, w: rio.w, h: ALTO - suelo - 14, k: 'agua' },
    { x: rio.x, y: suelo, w: rio.w, h: 12, k: 'puente' },
    { x: 0, y: suelo - H, w: 60, h: 15, k: 'suelo' },
    { x: reja, y: 0, w: 25, h: suelo, k: 'reja' },
  ];
  const w = n * 26 + 14;
  return {
    nombre: 'El puente de la Oca', tema: 'oca', bloques, salidas: salidas(70, n), sueloSalida: suelo,
    llave: { x: 20, y: suelo - H - 14 }, puerta: { x: 670, y: suelo }, botones: [],
    azules: [{ x: rio.x - 45, y: suelo }, { x: rio.x + rio.w + 12, y: suelo }],
    bascula: { x: Math.round(548 - w / 2), y: suelo, w },
  };
}

/**
 * Nivel 4: una balsa que solo cruza el río con todos encima y, al otro lado, la llave tan alta que
 * hace falta una escalera de todos.
 */
function colonos(n: number): Nivel {
  const H = alturaEscalera(n), suelo = 400, rio = { x: 150, w: 340 }, aw = Math.max(75, n * 24 + 12);
  const bloques: Bloque[] = [
    { x: 0, y: suelo, w: rio.x, h: ALTO - suelo, k: 'suelo' },
    { x: rio.x + rio.w, y: suelo, w: ANCHO - rio.x - rio.w, h: ALTO - suelo, k: 'suelo' },
    { x: rio.x, y: suelo + 16, w: rio.w, h: ALTO - suelo - 16, k: 'agua' },
    { x: 600, y: suelo - H, w: 60, h: 15, k: 'suelo' },
  ];
  return {
    nombre: 'El río de los Colonos', tema: 'colonos', bloques, salidas: salidas(10, n), sueloSalida: suelo,
    llave: { x: 620, y: suelo - H - 14 }, puerta: { x: 678, y: suelo }, botones: [],
    ascensor: { eje: 'x', x: rio.x, y: suelo, w: aw, abajo: rio.x, arriba: rio.x + rio.w - aw },
  };
}

/**
 * Nivel 5: todos atados con una cuerda. La llave a la altura de dos, dos hoyos sin fondo que hay
 * que saltar juntos (si uno cae, los demás lo sujetan; si cae del todo, volvéis todos) y un
 * ascensor que solo sube con todos encima. El Máster mira desde arriba.
 */
function conquista(n: number): Nivel {
  const H = ALTURA_LLAVE, suelo = 320, arriba = 110, ax = 540, aw = Math.max(75, n * 24 + 12);
  const hoyos = [{ x: 220, w: 70 }, { x: 420, w: 70 }];
  const bloques: Bloque[] = [
    { x: 0, y: suelo, w: hoyos[0].x, h: ALTO - suelo, k: 'suelo' },
    { x: hoyos[0].x + hoyos[0].w, y: suelo, w: hoyos[1].x - hoyos[0].x - hoyos[0].w, h: ALTO - suelo, k: 'suelo' },
    { x: hoyos[1].x + hoyos[1].w, y: suelo, w: ax - hoyos[1].x - hoyos[1].w, h: ALTO - suelo, k: 'suelo' },
    { x: ax + aw, y: suelo, w: ANCHO - ax - aw, h: ALTO - suelo, k: 'suelo' },
    { x: ax + aw, y: arriba, w: ANCHO - ax - aw, h: 25, k: 'suelo' },
    { x: 0, y: suelo - H, w: 75, h: 25, k: 'suelo' },
  ];
  return {
    nombre: 'La torre del Máster', tema: 'conquista', bloques, salidas: salidas(70, n), sueloSalida: suelo,
    llave: { x: 25, y: suelo - H - 14 }, puerta: { x: ANCHO - 70, y: arriba }, botones: [],
    ascensor: { eje: 'y', x: ax, y: suelo, w: aw, abajo: suelo, arriba }, master: true, cuerda: CUERDA,
  };
}

export const NIVELES = [parchis, isla, oca, colonos, conquista] as const;
export const crearNivel = (i: number, munecos: number) =>
  NIVELES[i](Math.max(MIN_MUNECOS, Math.min(MAX_MUNECOS, munecos)));

/**
 * Aspecto de cada muñeco, todos en 2D de perfil y del mismo tamaño: María, Lucas (el primer
 * ayudante) y los demás ayudantes, cada uno con su color y un detalle para distinguirlos. Se
 * pintan con formas; se pueden cambiar por dibujos.
 */
export interface Aspecto { nombre: string; ropa: string; pelo: string; piel: string; detalle: 'melena' | 'flequillo' | 'gorra' | 'gafas' | 'lazo' | 'gorro' }
export const MARIA: Aspecto = { nombre: 'María', ropa: '#ff6fae', pelo: '#6b3a1e', piel: '#f6d2b5', detalle: 'melena' };
export const LUCAS: Aspecto = { nombre: 'Lucas', ropa: '#3d8bff', pelo: '#a8692e', piel: '#f8d9c0', detalle: 'flequillo' };
export const OTROS: readonly Aspecto[] = [
  { nombre: 'Rojo', ropa: '#e4312b', pelo: '#3b2414', piel: '#e9b98f', detalle: 'gorra' },
  { nombre: 'Verde', ropa: '#2fa84f', pelo: '#e0b04a', piel: '#f6d2b5', detalle: 'gafas' },
  { nombre: 'Morado', ropa: '#8a4fd8', pelo: '#1d1d1d', piel: '#c98d63', detalle: 'lazo' },
  { nombre: 'Naranja', ropa: '#ff8a1f', pelo: '#8a3b12', piel: '#f3c9a6', detalle: 'gorro' },
];
