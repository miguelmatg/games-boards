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
  /**
   * Eco para medir cuánto tarda un mensaje en ir a la tele y volver. Lleva lo que ha medido el
   * móvil (la mediana de los últimos, en ms) y si la conexión va por un servidor de internet en vez
   * de directa por la wifi, para que la tele avise cuando va mal.
   */
  | { t: 'eco'; n: number; ms?: number; servidor?: boolean };

/** Cada cuánto manda el móvil un eco. Tan seguido también evita que la wifi del móvil se duerma. */
export const ECO_MS = 250;
/** A partir de cuántos ms va mal (en rojo en el móvil y con aviso en la tele). */
export const ECO_MAL = 200, ECO_REGULAR = 90;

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
