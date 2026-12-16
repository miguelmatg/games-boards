import type { Rol } from './protocolo.ts';

// Iconos dibujados que sustituyen a los emojis. Miden lo mismo que el texto que los rodea (1em),
// así que su tamaño se cambia con font-size, como si fueran una letra.

/** `src`: ruta dentro de public/. `alt`: lo que se lee si la imagen no carga. */
export const icono = (src: string, alt = '') =>
  `<img class="icono" src="${import.meta.env.BASE_URL}${src}" alt="${alt}" draggable="false">`;

export const iconoRol = (rol: Rol) => icono(`assets/menu/icono-${rol}.webp`);
