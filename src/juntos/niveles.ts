// Niveles y reglas de «Juntos hasta la puerta» (batalla 3). Todo lo que se puede ajustar está aquí.
//
// El mundo mide 800 × 450 (32 × 18 casillas de 25) y la tele lo pinta estirado a 1920 × 1080.
// En los mapas, cada letra es una casilla:
//   #  suelo o pared           .  aire
//   M  sale María              L  sale Lucas (los demás muñecos salen a su derecha)
//   K  la llave                D  la puerta
//   b  botón                   S  escalón que sale mientras alguien pisa el botón
//   B  fardo de lana           G  reja que se abre al pisar los dos botones a la vez
//   W  agua
//
// Abajo a la derecha (las 4 últimas columnas y las 5 últimas filas) la tele pone el QR para
// unirse: ahí no va nada importante.

export const T = 25, COLS = 32, FILAS = 18, ANCHO = COLS * T, ALTO = FILAS * T;

export const fisica = {
  /** Gravedad (px/s²). */
  gravedad: 1800,
  /** Velocidad al saltar (px/s). */
  salto: 520,
  /** Velocidad andando (px/s). */
  paso: 170,
  /** Segundos que vale un salto pulsado justo antes de tocar el suelo. */
  colchonSalto: 0.16,
  /** Segundos que se puede saltar después de dejar el suelo. */
  coyote: 0.09,
};

/** Segundos entre dado y dado del Máster en el nivel 3 (más un poco al azar). */
export const dadosMaster = { cada: 3.2, azar: 1.4, aviso: 1.1 };

export type Tema = 'parchis' | 'isla' | 'conquista';

export interface Nivel {
  nombre: string;
  tema: Tema;
  mapa: string[];
  /** Ascensor del nivel 3: x, ancho, y abajo y arriba. */
  ascensor?: { x: number; w: number; abajo: number; arriba: number };
}

const V = '................................', S = '################################';

export const NIVELES: readonly Nivel[] = [
  {
    nombre: 'El tablero del Parchís', tema: 'parchis', mapa: [V, V, V, V, V, V, V, V, V, V, V,
      '............K...................',
      '............##..................',
      '............##..................',
      '...........S##..................',
      '...M.L.....S##.......b...D......',
      S, S],
  },
  {
    nombre: 'La Isla de las Ovejas', tema: 'isla', mapa: [
      '.........................G......',
      '.........................G......',
      '.........................G......',
      '.........................G......',
      '.........................G......',
      '.........................G......',
      '.........................G......',
      '.........................G......',
      '.........................G......',
      '....................K....G......',
      '...................###...G......',
      '.........................G......',
      '.....B...................G......',
      '.M.L................b...bG.D....',
      '#############......#############',
      '#############......#############',
      '#############WWWWWW#############',
      '#############WWWWWW#############'],
  },
  {
    nombre: 'La torre del Máster', tema: 'conquista', ascensor: { x: 350, w: 75, abajo: 400, arriba: 175 }, mapa: [V, V, V, V, V, V,
      '.............................D..',
      '.................###############',
      V, V, V,
      '.K..............................',
      '####............................',
      V, V,
      '......M.L.......................',
      '##############...###############',
      S],
  },
];

/** Cuántos muñecos tienen que subirse al ascensor para que suba. */
export const EN_ASCENSOR = 2;

/**
 * Los muñecos de los ayudantes a partir del segundo: fichas de parchís de colores (el primer
 * ayudante lleva a Lucas).
 */
export const COLORES = [
  { nombre: 'Roja', css: '#e4312b', img: 'assets/escape/ficha-roja.webp' },
  { nombre: 'Azul', css: '#2b6cd8', img: 'assets/escape/ficha-azul.webp' },
  { nombre: 'Verde', css: '#2fa84f', img: 'assets/escape/ficha-verde.webp' },
  { nombre: 'Amarilla', css: '#ffcf1f', img: 'assets/escape/ficha-amarilla.webp' },
] as const;
