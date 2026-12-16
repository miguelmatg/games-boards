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

/** Puerta a la siguiente sala, en la pared derecha (como la cerradura del boceto). */
const puerta = (siguiente: string) => ({
  id: 'puerta',
  nombre: `Puerta a la habitación ${siguiente}`,
  tipo: 'puerta' as const,
  emoji: '🔒',
  x: ANCHO - 0.35,
  z: 3.6,
  ancho: 0.7,
  alto: 2.1,
  solido: true,
});

/**
 * Dibujo de cada objeto: public/assets/escape/<id>.webp, con este ancho en metros (el alto sale de
 * la proporción de la imagen). Lo que no está aquí (alfombra, agua, tablero) se pinta por código.
 */
const ANCHOS: Record<string, number> = {
  'roja-cuadros': 2.2,
  'roja-escritorio': 1.85,
  'roja-estante': 0.95,
  'roja-dado': 0.42,
  'roja-cofre': 1.1,
  'roja-reloj': 0.65,
  'roja-cojin': 0.75,
  'roja-papelera': 0.62,
  'azul-estanteria': 2.6,
  'azul-cuadro': 1.65,
  'azul-mesa': 1.6,
  'azul-espejo': 0.75,
  'azul-maceta': 0.8,
  'verde-puzle': 1.9,
  'verde-arbusto': 1.25,
  'verde-regadera': 0.95,
  'verde-huellas': 0.85,
  'amarilla-reloj': 0.75,
  'amarilla-bote': 0.6,
  'amarilla-escalera': 0.7,
  'amarilla-llaves': 0.85,
  'amarilla-rascar': 1.2,
  'amarilla-caja': 1.05,
  'puerta': 0.95,
};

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
        x: 4.5, z: 2.6, ancho: 3.2, alto: 2.0, plano: true,
        enSuelo: { src: 'assets/escape/alfombra.webp', x: 673, y: 642, ancho: 437, alto: 166 } },
      { id: 'roja-cuadros', nombre: 'Cuadros colgados', tipo: 'pista', emoji: '🖼️',
        x: 4.5, z: FONDO - 0.1, ancho: 2.2, alto: 0.8, elevacion: 1.7,
        texto: 'Cuatro cuadros.' },
      { id: 'roja-escritorio', nombre: 'Escritorio', tipo: 'pista', emoji: '🎲',
        x: 1.6, z: 4.6, ancho: 1.8, alto: 0.8, solido: true,
        texto: 'Bajo la mesa hay un dado.' },
      { id: 'roja-estante', nombre: 'Estante', tipo: 'pista', emoji: '🎲',
        x: 6.4, z: FONDO - 0.1, ancho: 0.9, alto: 0.45, elevacion: 1.6, texto: 'Un dado.' },
      { id: 'roja-dado', nombre: 'Dado en el suelo', tipo: 'pista', emoji: '🎲',
        x: 8.2, z: 0.9, ancho: 0.3, alto: 0.3, texto: 'Otro dado.' },
      { id: 'roja-cofre', nombre: 'Cofre con candado', tipo: 'acertijo', emoji: '🧰',
        x: 7.6, z: 4.8, ancho: 1.1, alto: 0.7, solido: true,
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
    suelo: SUELO,
    ancho: ANCHO,
    fondoM: FONDO,
    inicio: { x: 0.9, z: 3.2 },
    siguiente: 'verde',
    objetos: [
      { id: 'azul-estanteria', nombre: 'Estantería de seis libros', tipo: 'acertijo', emoji: '📚',
        x: 2.6, z: FONDO - 0.35, ancho: 2.6, alto: 2.2, solido: true },
      { id: 'azul-cuadro', nombre: 'Cuadro cerrado', tipo: 'acertijo', emoji: '🖼️',
        x: 6.6, z: FONDO - 0.1, ancho: 1.6, alto: 1.1, elevacion: 1.1,
        requiere: ['azul-estanteria'], da: 'azul' },
      { id: 'azul-mesa', nombre: 'Mesa de lectura', tipo: 'decorado', emoji: '📖',
        x: 4.8, z: 2.4, ancho: 1.6, alto: 0.8, solido: true },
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
    suelo: SUELO,
    ancho: ANCHO,
    fondoM: FONDO,
    inicio: { x: 0.9, z: 3.2 },
    siguiente: 'amarilla',
    objetos: [
      { id: 'verde-puzle', nombre: 'Puzle de la pared', tipo: 'acertijo', emoji: '🧩',
        x: 1.9, z: FONDO - 0.1, ancho: 1.8, alto: 1.2, elevacion: 1.0, da: 'verde' },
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
    suelo: SUELO,
    ancho: ANCHO,
    fondoM: FONDO,
    inicio: { x: 0.9, z: 3.2 },
    objetos: [
      { id: 'amarilla-reloj', nombre: 'Reloj de pared', tipo: 'oculto', emoji: '🕰️',
        x: 2.6, z: FONDO - 0.1, ancho: 0.7, alto: 0.7, elevacion: 1.7 },
      { id: 'amarilla-bote', nombre: 'Bote de pintura', tipo: 'oculto', emoji: '🪣', x: 0.7, z: 1.2, ancho: 0.6, alto: 0.6 },
      { id: 'amarilla-escalera', nombre: 'Escalera', tipo: 'oculto', emoji: '🪜', x: 9.4, z: 2.6, ancho: 0.6, alto: 0.6 },
      { id: 'amarilla-llaves', nombre: 'Cuatro llaves', tipo: 'acertijo', emoji: '🗝️',
        x: 2.2, z: 4.4, ancho: 1.2, alto: 1.0, solido: true },
      { id: 'amarilla-rascar', nombre: 'Cuadro con esquina negra', tipo: 'acertijo', emoji: '🪙',
        x: 5.0, z: FONDO - 0.1, ancho: 1.4, alto: 1.4, elevacion: 1.0,
        requiere: ['amarilla-llaves'] },
      { id: 'amarilla-caja', nombre: 'Caja fuerte del dado', tipo: 'acertijo', emoji: '🎲',
        x: 7.8, z: 4.7, ancho: 1.0, alto: 1.1, solido: true,
        requiere: ['amarilla-rascar'], da: 'amarilla' },
      // Abajo a la derecha, como en el boceto.
      { id: 'tablero', nombre: 'Tablero de las fichas', tipo: 'tablero', emoji: '🎯',
        x: 8.3, z: 0.9, ancho: 1.4, alto: 1.4, plano: true },
    ],
  },
};

for (const sala of Object.values(salas)) {
  for (const o of sala.objetos) {
    const ancho = ANCHOS[o.id];
    if (ancho) o.imagen = { src: `assets/escape/${o.id}.webp`, ancho };
  }
}
