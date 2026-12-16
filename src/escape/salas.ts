import type { Color, DefSala, Punto } from './tipos.ts';

// Las 4 habitaciones. Cada una es solo datos: para cambiar el decorado, pon `fondo` con una
// imagen de 1920 × 1080 y ajusta `suelo` a las esquinas del suelo pintado en esa imagen.
// Los objetos se colocan en metros sobre el suelo. Cómo se juega cada acertijo, sus soluciones y
// sus pistas están en acertijos.ts.

/** Suelo por defecto: mismo encuadre en las 4 salas mientras no haya fondos. */
const SUELO: [Punto, Punto, Punto, Punto] = [
  { x: 520, y: 500 },
  { x: 1400, y: 500 },
  { x: 1860, y: 1060 },
  { x: 60, y: 1060 },
];
const ANCHO = 10;
const FONDO = 6;

/**
 * Puerta a la siguiente sala, encajada en la pared derecha (como la cerradura del boceto).
 * Está a ras de pared, así que no estorba al andar. Se abre al conseguir la ficha de la sala.
 */
const puerta = (siguiente: string) => ({
  id: 'puerta',
  nombre: `Puerta a la habitación ${siguiente}`,
  tipo: 'puerta' as const,
  emoji: '🔒',
  x: ANCHO - 0.15,
  z: 3.55,
  ancho: 0.3,
  alto: 3,
  enPared: {
    cerrada: { src: 'assets/escape/puerta.webp', x: 1439, y: 237, ancho: 175, alto: 498 },
    abierta: { src: 'assets/escape/puerta-abierta.webp', x: 1331, y: 237, ancho: 283, alto: 498 },
  },
});

/**
 * Dibujo de cada objeto: public/assets/escape/<id>.webp, con este ancho en metros (el alto sale de
 * la proporción de la imagen). Lo que no está aquí (alfombra, agua, tablero) se pinta por código.
 */
const ANCHOS: Record<string, number> = {
  'roja-cuadros': 3.3,
  'roja-escritorio': 2.7,
  'roja-estante': 1.45,
  'roja-dado': 0.55,
  'roja-cofre': 1.6,
  'roja-reloj': 0.95,
  'roja-cojin': 1.05,
  'roja-papelera': 0.85,
  'azul-estanteria': 3.5,
  'azul-cuadro': 2.4,
  'azul-mesa': 2.3,
  'azul-espejo': 1.1,
  'azul-maceta': 1.15,
  'verde-puzle': 2.7,
  'verde-arbusto': 1.75,
  'verde-regadera': 1.25,
  'verde-huellas': 1.1,
  'amarilla-reloj': 1.15,
  'amarilla-bote': 0.85,
  'amarilla-llaves': 1.25,
  'amarilla-rascar': 1.75,
  'amarilla-caja': 1.55,
};

/** Los que cambian de dibujo al resolverse: <id>-abierto.webp, con su ancho en metros. */
const ABIERTOS: Record<string, number> = { 'roja-cofre': 1.82 };

export const salas: Record<Color, DefSala> = {
  roja: {
    id: 'roja',
    nombre: 'Habitación roja',
    ambiente: 'Habitación normal con alfombra y escritorio',
    color: '#e63946',
    colorPared: '#5a1d24',
    colorSuelo: '#8a3a3a',
    fondo: 'assets/escape/sala-roja.webp',
    suelo: SUELO,
    ancho: ANCHO,
    fondoM: FONDO,
    inicio: { x: 1.5, z: 1.5 },
    siguiente: 'azul',
    objetos: [
      { id: 'roja-alfombra', nombre: 'Casillas bajo la alfombra', tipo: 'acertijo', emoji: '🟥',
        x: 4.9, z: 2.6, ancho: 4.4, alto: 2.75, plano: true,
        enSuelo: { src: 'assets/escape/alfombra.webp', x: 633, y: 618, ancho: 625, alto: 230 } },
      { id: 'roja-cuadros', nombre: 'Cuadros colgados', tipo: 'pista', emoji: '🖼️',
        x: 4.75, z: FONDO - 0.1, ancho: 3.3, alto: 0.9, elevacion: 2.1,
        texto: 'Cuatro cuadros.' },
      { id: 'roja-escritorio', nombre: 'Escritorio', tipo: 'pista', emoji: '🎲',
        x: 1.75, z: 4.7, ancho: 2.6, alto: 0.8, solido: true,
        texto: 'Bajo la mesa hay un dado.' },
      { id: 'roja-estante', nombre: 'Estante', tipo: 'pista', emoji: '🎲',
        x: 7.4, z: FONDO - 0.1, ancho: 1.4, alto: 0.6, elevacion: 2.2, texto: 'Un dado.' },
      { id: 'roja-dado', nombre: 'Dado en el suelo', tipo: 'pista', emoji: '🎲',
        x: 8.2, z: 0.9, ancho: 0.3, alto: 0.3, texto: 'Otro dado.' },
      { id: 'roja-cofre', nombre: 'Cofre con candado', tipo: 'acertijo', emoji: '🧰',
        x: 8.0, z: 4.9, ancho: 1.6, alto: 0.7, solido: true,
        requiere: ['roja-alfombra'], da: 'roja' },
      // Ocultos: parecen decorado; al tocarlos, la pista le llega a un ayudante.
      { id: 'roja-reloj', nombre: 'Reloj de la mesilla', tipo: 'oculto', emoji: '🕰️', x: 0.5, z: 2.8, ancho: 0.6, alto: 0.6 },
      { id: 'roja-cojin', nombre: 'Cojín', tipo: 'oculto', emoji: '🛋️', x: 2.3, z: 0.5, ancho: 0.6, alto: 0.6 },
      { id: 'roja-papelera', nombre: 'Papelera', tipo: 'oculto', emoji: '🗑️', x: 6.2, z: 0.7, ancho: 0.6, alto: 0.6 },
      puerta('azul'),
    ],
  },

  azul: {
    id: 'azul',
    nombre: 'Habitación azul',
    ambiente: 'Una especie de biblioteca',
    color: '#2a7de1',
    colorPared: '#1b2c55',
    colorSuelo: '#34507f',
    fondo: 'assets/escape/sala-azul.webp',
    suelo: SUELO,
    ancho: ANCHO,
    fondoM: FONDO,
    inicio: { x: 0.9, z: 3.2 },
    siguiente: 'verde',
    objetos: [
      { id: 'azul-estanteria', nombre: 'Estantería de seis libros', tipo: 'acertijo', emoji: '📚',
        x: 2.6, z: FONDO - 0.35, ancho: 3.5, alto: 2.2, solido: true },
      { id: 'azul-cuadro', nombre: 'Cuadro cerrado', tipo: 'acertijo', emoji: '🖼️',
        x: 6.6, z: FONDO - 0.1, ancho: 2.4, alto: 1.1, elevacion: 1.9,
        requiere: ['azul-estanteria'], da: 'azul' },
      { id: 'azul-mesa', nombre: 'Mesa de lectura', tipo: 'decorado', emoji: '📖',
        x: 4.8, z: 2.4, ancho: 2.2, alto: 0.8, solido: true },
      { id: 'azul-espejo', nombre: 'Perchero con espejo', tipo: 'oculto', emoji: '🪞', x: 0.6, z: 1.2, ancho: 0.6, alto: 0.6 },
      { id: 'azul-maceta', nombre: 'Maceta', tipo: 'oculto', emoji: '🪴', x: 8.2, z: 1.0, ancho: 0.6, alto: 0.6 },
      puerta('verde'),
    ],
  },

  verde: {
    id: 'verde',
    nombre: 'Habitación verde',
    ambiente: 'Una especie de jardín',
    color: '#2bb673',
    colorPared: '#1c4a33',
    colorSuelo: '#3f7d4f',
    // El agua está pintada en el fondo, en el sitio de `verde-camino`.
    fondo: 'assets/escape/sala-verde.webp',
    suelo: SUELO,
    ancho: ANCHO,
    fondoM: FONDO,
    inicio: { x: 0.9, z: 3.2 },
    siguiente: 'amarilla',
    objetos: [
      { id: 'verde-puzle', nombre: 'Puzle de la pared', tipo: 'acertijo', emoji: '🧩',
        x: 1.9, z: FONDO - 0.1, ancho: 2.7, alto: 1.2, elevacion: 1.9, da: 'verde' },
      // El agua corta la habitación de lado a lado antes de la puerta: se cruza con la cruceta,
      // casilla a casilla (AGUA en acertijos.ts), por un camino que no se ve.
      { id: 'verde-camino', nombre: 'Agua', tipo: 'acertijo', emoji: '🌊',
        x: 5.75, z: FONDO / 2, ancho: 5.5, alto: FONDO, plano: true },
      { id: 'verde-arbusto', nombre: 'Arbusto', tipo: 'decorado', emoji: '🌳',
        x: 1.3, z: 1.0, ancho: 1.0, alto: 1.4, solido: true },
      { id: 'verde-regadera', nombre: 'Regadera', tipo: 'oculto', emoji: '🚿', x: 0.8, z: 4.6, ancho: 0.6, alto: 0.6 },
      { id: 'verde-huellas', nombre: 'Barro', tipo: 'oculto', emoji: '🟫', x: 2.3, z: 0.5, ancho: 0.6, alto: 0.6 },
      puerta('amarilla'),
    ],
  },

  amarilla: {
    id: 'amarilla',
    nombre: 'Habitación amarilla',
    ambiente: 'Tipo sótano o mazmorra',
    color: '#f4c430',
    colorPared: '#3d3418',
    colorSuelo: '#6b5a2a',
    fondo: 'assets/escape/sala-amarilla.webp',
    suelo: SUELO,
    ancho: ANCHO,
    fondoM: FONDO,
    inicio: { x: 0.9, z: 3.2 },
    objetos: [
      { id: 'amarilla-reloj', nombre: 'Reloj de pared', tipo: 'oculto', emoji: '🕰️',
        x: 2.6, z: FONDO - 0.1, ancho: 1.1, alto: 0.7, elevacion: 2.4 },
      { id: 'amarilla-bote', nombre: 'Bote de pintura', tipo: 'oculto', emoji: '🪣', x: 0.7, z: 1.2, ancho: 0.6, alto: 0.6 },
      { id: 'amarilla-escalera', nombre: 'Escalera', tipo: 'oculto', emoji: '🪜', x: 9.5, z: 3.1, ancho: 0.9, alto: 0.6,
        enSuelo: { src: 'assets/escape/amarilla-escalera.webp', x: 1378, y: 237, ancho: 188, alto: 467 } },
      { id: 'amarilla-llaves', nombre: 'Cuatro llaves', tipo: 'acertijo', emoji: '🗝️',
        x: 2.2, z: 4.4, ancho: 1.2, alto: 1.0, solido: true },
      { id: 'amarilla-rascar', nombre: 'Cuadro con esquina negra', tipo: 'acertijo', emoji: '🪙',
        x: 5.0, z: FONDO - 0.1, ancho: 1.75, alto: 1.4, elevacion: 1.8,
        requiere: ['amarilla-llaves'] },
      { id: 'amarilla-caja', nombre: 'Caja fuerte del dado', tipo: 'acertijo', emoji: '🎲',
        x: 7.8, z: 4.7, ancho: 1.5, alto: 1.1, solido: true,
        requiere: ['amarilla-rascar'], da: 'amarilla' },
      // Abajo a la derecha, como en el boceto.
      { id: 'tablero', nombre: 'Tablero de las fichas', tipo: 'tablero', emoji: '🎯',
        x: 7.9, z: 1.3, ancho: 2.4, alto: 2.4, plano: true,
        enSuelo: { src: 'assets/escape/tablero.webp', x: 1176, y: 724, ancho: 498, alto: 315 } },
    ],
  },
};

for (const sala of Object.values(salas)) {
  for (const o of sala.objetos) {
    const ancho = ANCHOS[o.id];
    if (ancho) o.imagen = { src: `assets/escape/${o.id}.webp`, ancho };
    const abierto = ABIERTOS[o.id];
    if (o.imagen && abierto) o.imagen.resuelto = { src: `assets/escape/${o.id}-abierto.webp`, ancho: abierto };
  }
}
