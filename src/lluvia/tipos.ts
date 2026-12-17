import type { Ayuda } from './reglas.ts';

// Mensajes entre la tele y los móviles en Lluvia de recursos.

export type MensajeMovil =
  /**
   * La protagonista mantiene pulsada una mitad del móvil: -1 izquierda, 1 derecha, 0 suelta.
   * Mientras la mantiene, el móvil lo repite cada poco; si deja de llegar, el carro se para.
   */
  | { t: 'dir'; d: -1 | 0 | 1 }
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

/** Cada cuánto repite el móvil la dirección mientras se mantiene pulsado. */
export const REPITE_DIR_MS = 150;

export type MensajeTele = { t: 'estado'; e: EstadoLluvia } | { t: 'aviso'; texto: string };
