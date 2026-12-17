import type { Estado, Guardado } from './juego.ts';

// Mensajes entre la tele y los móviles en «Contra el Máster». Cada móvil lleva su propia partida
// y le cuenta a la tele cómo va; la tele solo lo enseña y decide cuándo ha ganado todo el mundo.

/** Lo que cada móvil le cuenta a la tele de su partida. */
export interface Progreso {
  fase: number;
  estado: Estado;
  /** Vida del Máster, de 0 a 1. */
  vida: number;
  cartas: string[];
  golpes: number;
  dano: number;
}

export type MensajeMovil =
  | ({ t: 'estado' } & Progreso)
  /** Eco para medir el retraso con la tele (igual que en «Juntos hasta la puerta»). */
  | { t: 'eco'; n: number; ms?: number; servidor?: boolean };

export type MensajeTele =
  /** Si este móvil ya tenía partida (se recargó o volvió a entrar), cómo iba. */
  | { t: 'restaurar'; g: Guardado }
  /** Empieza una partida nueva desde cero. */
  | { t: 'nueva' }
  /** Cuántos jugadores han derrotado ya al Máster de la última fase, de cuántos. */
  | { t: 'resumen'; ganados: number; total: number }
  | { t: 'eco'; n: number };

/** Cada cuánto cuenta el móvil su progreso a la tele (también al cambiar de fase o de estado). */
export const PROGRESO_MS = 500;
