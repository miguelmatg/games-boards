import { findBattle } from '../battles.ts';
import { finBatalla, inicioComic, presentacionBatalla, type Animacion } from './animaciones.ts';

// Datos de cada batalla para la tele: nombre, color y animaciones.
// Las presentaciones usan las cinemáticas de cine.js. Para cambiar cualquier animación por un
// vídeo, pon su ruta en `video` (dentro de public/), por ejemplo:
// fin: () => ({ ...finBatalla(1, 18), video: 'assets/cine/fin-b1.mp4' }).

export interface DatosBatalla {
  nombre: string;
  color: string;
  presentacion: () => Animacion;
  fin: () => Animacion;
}

const batalla = (n: number, nombre: string, color: string): DatosBatalla => ({
  nombre,
  color,
  // La cinemática n−1 de cine.js; si no carga, la provisional hecha con código.
  presentacion: () => ({ ...presentacionBatalla(n, nombre, color), cine: n - 1 }),
  fin: () => finBatalla(n, findBattle(n)?.continuePage),
});

export const animacionInicio = (): Animacion => inicioComic();

export const batallas: Record<1 | 2 | 3 | 4, DatosBatalla> = {
  1: batalla(1, 'El escape room', '#e63946'),
  2: batalla(2, 'Lluvia de recursos', '#2a7de1'),
  3: batalla(3, 'Plataformas en equipo', '#2bb673'),
  4: batalla(4, 'La batalla final', '#f4c430'),
};
