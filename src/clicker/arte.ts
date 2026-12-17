import type { Tipo } from './reglas.ts';

// Imágenes de «Contra el Máster» (public/assets/clicker/). Para cambiar un dibujo basta con
// sustituir el archivo por otro con el mismo nombre y la misma proporción (ver LEEME.md allí).

export const ARTE = {
  fondo: 'fondo', fondoMovil: 'fondo-movil', cartel: 'cartel', barra: 'barra', trofeo: 'trofeo',
  master: 'master', masterRoto: 'master-roto', masterGolpe: 'master-golpe', masterCura: 'master-cura', masterDerrotado: 'master-derrotado',
  golpe: 'golpe', critico: 'critico', cura: 'cura',
  carta: 'carta', cartaRara: 'carta-rara', reverso: 'carta-reverso',
  moneda: 'moneda', monedas: 'monedas', boton: 'boton', tienda: 'tienda',
} as const;

/** Dirección de una imagen por su nombre de archivo (sin extensión). */
export const rutaArte = (nombre: string) => `${import.meta.env.BASE_URL}assets/clicker/${nombre}.webp`;
/** Icono de cada tipo de carta y de cada mejora de la tienda. */
export const iconoCarta = (tipo: Tipo) => rutaArte(`carta-${tipo}-icono`);
/** «Más manos» usa el icono del auto-ataque y «Ganancia» la moneda, mientras no tengan dibujo propio. */
export const iconoMejora = (id: string) => rutaArte(({ manos: 'mejora-auto', ganancia: 'moneda' } as Record<string, string>)[id] ?? `mejora-${id}`);

/**
 * Hueco de la barra de vida dentro de su marco (barra.webp), en fracciones del dibujo: el
 * relleno se pinta ahí, por debajo del marco. A la izquierda queda el dado.
 */
export const HUECO_BARRA = { x0: 145 / 1728, x1: 1695 / 1728, y0: 42 / 144, y1: 103 / 144 } as const;
/** Proporción (alto / ancho) de la barra y del cartel de fase, y altura del texto dentro del cartel. */
export const ALTO_BARRA = 144 / 1728, ALTO_CARTEL = 368 / 2208, TEXTO_CARTEL = 147 / 368;
