import type { Ayuda } from './reglas.ts';

// Mensajes entre la tele y los móviles en Lluvia de recursos.

export type MensajeMovil =
  /** La protagonista arrastra el dedo: dx en anchos de la pantalla del móvil. */
  | { t: 'mover'; dx: number }
  /** Un ayudante usa su ayuda. */
  | { t: 'ayuda' };

export interface EstadoLluvia {
  puntos: number;
  meta: number;
  /** Segundos que quedan. */
  tiempo: number;
  pedido: string;
  fase: 'juego' | 'otraVez' | 'victoria';
  /** Solo ayudantes: su ayuda y los segundos que faltan para poder usarla otra vez. */
  ayuda?: Ayuda;
  espera?: number;
}

export type MensajeTele = { t: 'estado'; e: EstadoLluvia } | { t: 'aviso'; texto: string };
