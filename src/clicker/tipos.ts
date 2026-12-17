import type { Guardado } from './juego.ts';

// Mensajes entre la tele y los móviles en «Contra el Máster». El Máster es de todos y lo lleva la
// tele: cada móvil le manda el daño que hace y las cartas que elige, y la tele le cuenta cómo va.

export type EstadoMaster = 'luchando' | 'cartas' | 'ganada';

export type MensajeMovil =
  /** Daño hecho desde el último mensaje (se manda en lotes, cada pocos ms). */
  | { t: 'dano'; d: number; golpes: number; criticos?: number; dinero?: number }
  /** Lo que lleva este jugador (mejoras, dinero y cartas), para devolvérselo si se recarga. */
  | { t: 'guardar'; g: Guardado }
  /** Carta elegida entre fases. */
  | { t: 'carta'; id: string; fase: number }
  /** Eco para medir el retraso con la tele (igual que en «Juntos hasta la puerta»). */
  | { t: 'eco'; n: number; ms?: number; servidor?: boolean };

/** El Máster compartido, tal y como lo ven los móviles. */
export interface Mundo {
  /** Fase interna (los móviles la usan para abrir la tienda; no se enseña). */
  fase: number;
  estado: EstadoMaster;
  /** La barra de vida de todo el combate: 1 llena, 0 vacía. */
  barra: number;
  /** Entre fases: cuántos han elegido ya carta, de cuántos. */
  elegidos: number;
  total: number;
}

export type MensajeTele =
  | ({ t: 'mundo' } & Mundo)
  /** Lo que ya tenía este jugador (si se recargó o volvió a entrar). */
  | { t: 'restaurar'; g: Guardado }
  /** Empieza una partida nueva desde cero. */
  | { t: 'nueva' }
  | { t: 'eco'; n: number };

/** Cada cuánto manda el móvil su daño a la tele y cada cuánto manda ella el estado del Máster. */
export const DANO_MS = 150, MUNDO_S = 0.2, GUARDAR_MS = 2000;
