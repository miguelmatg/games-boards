import type { DefPersonaje } from './tipos.ts';

// Personajes del escape room. Para poner sprites, añade `sprite` con la hoja de fotogramas
// (ver public/assets/escape/LEEME.md). Sin sprite se pinta un placeholder del color indicado.

export const madre: DefPersonaje = {
  id: 'madre',
  nombre: 'María',
  altura: 1.65,
  radio: 0.3,
  color: '#ff6fae',
  // 6 fotogramas andando y el 7.º (índice 6) quieto.
  sprite: {
    src: 'assets/escape/madre.webp',
    frameAncho: 224, frameAlto: 288, frames: 6, fps: 5, quieto: 6,
    filas: { abajo: 0, arriba: 1, derecha: 2 },
  },
};

export const lucas: DefPersonaje = {
  id: 'lucas',
  nombre: 'Lucas',
  altura: 1.05,
  radio: 0.22,
  color: '#5ec8ff',
  // 6 fotogramas andando y el 7.º (índice 6) quieto.
  sprite: {
    src: 'assets/escape/lucas.webp',
    frameAncho: 224, frameAlto: 288, frames: 6, fps: 5, quieto: 6,
    filas: { abajo: 0, arriba: 1, derecha: 2 },
  },
};

/**
 * Cómo sigue Lucas a la madre. Se pueden tocar en vivo desde la tele con la tecla T.
 * - retardo: segundos de retraso del rastro que sigue (no va a donde está ella, sino a donde estuvo).
 * - distancia: a esta distancia (m) de ella deja de acercarse y frena.
 * - aceleracion: m/s² con que cambia su velocidad. Más bajo = más pesado, tarda en arrancar y frenar.
 * - velMax: velocidad máxima (m/s). Un poco más que la madre para que la alcance.
 */
export const seguimientoLucas = {
  retardo: 0.35,
  distancia: 1.0,
  aceleracion: 7,
  velMax: 3.6,
};

/** Cómo se mueve la madre con el joystick. */
export const movimientoMadre = {
  velMax: 3.0,
  aceleracion: 14,
};
