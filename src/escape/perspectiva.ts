import type { DefSala, Punto } from './tipos.ts';

// Proyección 2,5D: el suelo de la sala (un rectángulo en metros) se lleva a las cuatro esquinas
// del suelo dibujado en el fondo con una homografía. Así sirve cualquier fondo pintado a mano:
// solo hay que marcar sus esquinas del suelo en `sala.suelo`.

export interface Proyeccion {
  /** De metros en el suelo a píxeles del lienzo de referencia. */
  aPantalla(x: number, z: number): Punto;
  /** Píxeles por metro a esa profundidad: escala de los personajes y objetos. */
  escala(x: number, z: number): number;
}

/** Homografía del cuadrado unidad a un cuadrilátero p0 (0,0), p1 (1,0), p2 (1,1), p3 (0,1). */
function homografia([p0, p1, p2, p3]: readonly Punto[]) {
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  let g = 0, h = 0;
  if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) {
    const det = dx1 * dy2 - dx2 * dy1;
    g = (dx3 * dy2 - dx2 * dy3) / det;
    h = (dx1 * dy3 - dx3 * dy1) / det;
  }
  const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + h * p3.x, c = p0.x;
  const d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + h * p3.y, f = p0.y;
  return (u: number, v: number): Punto => {
    const w = g * u + h * v + 1;
    return { x: (a * u + b * v + c) / w, y: (d * u + e * v + f) / w };
  };
}

export function crearProyeccion(sala: DefSala): Proyeccion {
  const h = homografia(sala.suelo);
  // u: 0 a la izquierda, 1 a la derecha. v: 0 al fondo, 1 delante (z = 0).
  const aPantalla = (x: number, z: number) => h(x / sala.ancho, 1 - z / sala.fondoM);
  return {
    aPantalla,
    escala(x, z) {
      const a = aPantalla(x - 0.5, z), b = aPantalla(x + 0.5, z);
      return Math.hypot(b.x - a.x, b.y - a.y);
    },
  };
}
