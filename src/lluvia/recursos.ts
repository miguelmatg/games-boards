// Imágenes de Lluvia de recursos (batalla 2).
//
// Para poner el arte bueno basta con sustituir el archivo de public/assets/lluvia/ por otro con
// el mismo nombre: no hay que tocar código. Las de ahora son dibujos provisionales.
// Aquí solo se dice a qué tamaño se pinta cada una en la tele (en un lienzo de 1920 × 1080) y,
// en las animadas, cuántos fotogramas tiene la tira. La imagen se estira a ese tamaño, así que
// conviene que la nueva tenga la misma proporción (ver public/assets/lluvia/LEEME.md).

export interface Sprite {
  /** Ruta dentro de public/. */
  src: string;
  /** Tamaño al que se pinta, en píxeles del lienzo de 1920 × 1080. */
  ancho: number;
  alto: number;
  /** Tira horizontal de fotogramas del mismo tamaño (1 si es una imagen fija). */
  frames?: number;
  /** Fotogramas por segundo de la tira. */
  fps?: number;
}

const img = (nombre: string, ancho: number, alto: number, frames = 1, fps = 0): Sprite =>
  ({ src: `assets/lluvia/${nombre}.webp`, ancho, alto, frames, fps });

export const SPRITES = {
  /** Cielo, colinas y suelo. 1920 × 1080. El suelo debe quedar a la altura de SUELO_Y. */
  fondo: img('fondo', 1920, 1080),
  /** María andando: tira de 4 fotogramas mirando a la derecha (a la izquierda se pinta en espejo). */
  maria: img('maria', 150, 270, 4, 8),
  /** Lucas sentado dentro del carro. */
  lucas: img('lucas', 100, 130),
  /** El carro. Con la ayuda «Carro grande» se pinta más ancho. */
  carro: img('carro', 300, 150),
  /** El perro pastor cruzando la pantalla: tira de 2 fotogramas. */
  perro: img('perro', 220, 160, 2, 8),
  /** Carta del ladrón (el Máster enmascarado). */
  ladron: img('ladron', 130, 182),
  /** Cartas de recursos. */
  madera: img('carta-madera', 130, 182),
  piedra: img('carta-piedra', 130, 182),
  oveja: img('carta-oveja', 130, 182),
  trigo: img('carta-trigo', 130, 182),
} satisfies Record<string, Sprite>;

/** Altura del suelo en el fondo (donde apoyan las ruedas del carro y los pies de María). */
export const SUELO_Y = 1000;
