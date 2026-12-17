// Mensajes entre la tele y los móviles en Lluvia de recursos.

export type MensajeMovil =
  /**
   * La protagonista mantiene pulsada una mitad del móvil: -1 izquierda, 1 derecha, 0 suelta.
   * Mientras la mantiene, el móvil lo repite cada poco; si deja de llegar, el carro se para.
   */
  | { t: 'dir'; d: -1 | 0 | 1 }
  /** Un ayudante toca una carta de su color para destruirla. */
  | { t: 'romper'; id: number };

/** Cada cuánto repite el móvil la dirección mientras se mantiene pulsado. */
export const REPITE_DIR_MS = 150;

export interface EstadoLluvia {
  puntos: number;
  meta: number;
  /** Segundos que quedan. */
  tiempo: number;
  pedido: string;
  fase: 'juego' | 'otraVez' | 'victoria';
  /** Solo ayudantes: su color (índice de COLORES). */
  color?: number;
}

/**
 * Lo que cae, para que cada ayudante lo vea en su móvil: [id, x, y, vy, carta, color], con
 * carta 0–3 un recurso y 4 el ladrón, y color −1 si no tiene. `x` es el carro. Posiciones en el
 * lienzo de 1920 × 1080. El móvil sigue moviendo las cartas hasta el siguiente.
 */
export interface Campo {
  c: [number, number, number, number, number, number][];
  x: number;
}

export type MensajeTele = { t: 'estado'; e: EstadoLluvia } | { t: 'campo'; f: Campo } | { t: 'aviso'; texto: string };
