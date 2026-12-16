import type { Video } from './reproductor.ts';

// Datos de cada batalla para la tele: nombre y vídeos.
// Los vídeos están en public/assets/videos/ y se graban con `npm run videos` a partir de las
// animaciones de src/animaciones/. Para usar uno hecho a mano, basta con sustituir el MP4.

export interface DatosBatalla {
  nombre: string;
  presentacion: Video;
  fin: Video;
}

export const videoInicio: Video = { src: 'assets/videos/inicio.mp4' };

const batalla = (n: number, nombre: string): DatosBatalla => ({
  nombre,
  presentacion: { src: `assets/videos/b${n}-presentacion.mp4` },
  fin: { src: `assets/videos/b${n}-fin.mp4` },
});

export const batallas: Record<1 | 2 | 3 | 4, DatosBatalla> = {
  1: batalla(1, 'El escape room'),
  2: batalla(2, 'Lluvia de recursos'),
  3: batalla(3, 'Plataformas en equipo'),
  4: batalla(4, 'La batalla final'),
};
