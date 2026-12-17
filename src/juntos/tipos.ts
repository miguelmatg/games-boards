// Mensajes entre la tele y los móviles en «Juntos hasta la puerta».

export type MensajeMovil =
  /**
   * Mantiene pulsada una mitad del móvil: -1 izquierda, 1 derecha, 0 suelta. Mientras la
   * mantiene, el móvil lo repite cada poco; si deja de llegar, el muñeco se para.
   */
  | { t: 'dir'; d: -1 | 0 | 1 }
  | { t: 'saltar' }
  /** Solo la protagonista cuando juega sola: pasa a mover a María o a Lucas. */
  | { t: 'cambiar' }
  /** La protagonista o el máster empiezan el nivel otra vez (si se ha quedado atascado). */
  | { t: 'reiniciar' }
  /** Eco para medir cuánto tarda un mensaje en ir a la tele y volver. */
  | { t: 'eco'; n: number };

/** Cada cuánto repite el móvil la dirección mientras se mantiene pulsado. */
export const REPITE_DIR_MS = 150;

export interface EstadoJuntos {
  /** Nivel, de 1 a `niveles`. */
  nivel: number;
  niveles: number;
  nombreNivel: string;
  /** El muñeco que mueve este móvil (null: ninguno, como el máster). */
  muneco: string | null;
  /** Color de su muñeco, para pintar el mando. */
  color: string;
  /** La protagonista juega sola y puede cambiar entre María y Lucas: a quién pasaría. */
  cambiarA: string | null;
  pista: string;
}

export type MensajeTele = { t: 'estado'; e: EstadoJuntos } | { t: 'eco'; n: number };
