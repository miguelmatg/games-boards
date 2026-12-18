// Reglas de «Contra el Máster» (batalla 4): todos los números del juego están aquí para poder
// ajustarlos sin tocar el resto. El diseño completo está en DISENO.md.

/** Fases internas: los jugadores no las ven, solo notan que se les abren mejoras y salen cartas. */
export const FASES = 10;

// ---------- El Máster: una sola barra de vida para toda la batalla ----------

/**
 * El Máster tiene una vida fija (`VIDA_MASTER`, para un jugador) y la barra es simplemente lo que
 * queda: 1 - daño/vida. El daño de cada jugador se divide entre los que son, así que con más gente
 * el Máster aguanta más y dura lo mismo.
 *
 * Las fases ocultas (premios y mejoras) caen en puntos fijos de esa vida (`HITOS`, fracción del daño
 * total). La primera acaba tras `DANO_FASE_1` de daño y cada una multiplica la anterior por lo mismo hasta llegar a la vida entera: al principio el jugador hace poco daño por segundo y
 * al final mucho, así que las primeras fases son un trozo pequeño de la barra y las últimas, casi
 * toda, y aun así tardan más o menos lo mismo.
 */
export const VIDA_MASTER = 1200000, DANO_FASE_1 = 60;
/** Fracción acumulada de vida (0 a 1) a la que acaba cada fase. La última es 1. */
export const HITOS = Array.from({ length: FASES }, (_, k) => (DANO_FASE_1 * (VIDA_MASTER / DANO_FASE_1) ** (k / (FASES - 1))) / VIDA_MASTER);
/** Daño acumulado (por jugador) con el que acaba la fase `fase` (desde 1). */
export const finDeFase = (fase: number) => VIDA_MASTER * HITOS[Math.min(FASES, fase) - 1];
/** Barra que ven todos: 1 llena, 0 vacía. Proporción exacta de la vida que queda. */
export const barraTotal = (hecho: number) => Math.max(0, Math.min(1, 1 - hecho / VIDA_MASTER));
/** Segundos que se espera, como mucho, a que todos elijan carta entre fases. */
export const ESPERA_CARTAS = 30;

// ---------- El golpe: el mismo para la mano y para el auto-ataque ----------

/** Probabilidad máxima de crítico y lo que multiplica un crítico. */
export const CRIT_MAX = 0.75, CRIT_X = 2;
/** Segundos entre golpes con velocidad ×1: a mano y del auto-ataque. */
export const RECARGA_MANO = 0.8, RECARGA_AUTO = 1;
/** Lo más rápido que puede ir cada uno (s entre golpes). La mano tiene un tope; el auto, mucho más bajo. */
export const RECARGA_MANO_MIN = 0.25, RECARGA_AUTO_MIN = 0.05;
/** Dinero que da cada golpe (sin ganancia ni crítico): el dinero va por golpe, no por daño. */
export const DINERO_GOLPE = 1;
/** Velocidad extra por nivel, crítico extra por nivel, daño que multiplica cada nivel de fuerza y dinero extra por nivel. */
export const VEL_NIVEL = 0.25, CRIT_NIVEL = 0.04, FUERZA_X = 1.25, GANANCIA_NIVEL = 0.25;

// ---------- Mejoras: se compran con el dinero que dan los golpes, las que cada uno quiera ----------

export type IdMejora = 'fuerza' | 'vel' | 'auto' | 'crit' | 'ganancia';

export interface Mejora {
  id: IdMejora;
  nombre: string;
  /** Qué hace con el nivel que tendrá al comprarla. */
  desc(siguiente: number): string;
  /** Precio del nivel `nivel + 1`. */
  coste(nivel: number): number;
  /** Nivel máximo (sin tope si no se pone). */
  max?: number;
  /** Fase (interna) desde la que sale en la tienda: así cada tramo de la partida abre algo nuevo. */
  desde: number;
}

export const MEJORAS: readonly Mejora[] = [
  { id: 'fuerza', nombre: 'Fuerza', desde: 2, desc: (n) => `Daño de cada golpe ×${(FUERZA_X ** n).toFixed(2).replace('.', ',')}`, coste: (n) => Math.round(8 * 1.3 ** n) },
  { id: 'vel', nombre: 'Rapidez', desde: 2, max: 12, desc: (n) => `Golpeas ${Math.round(n * VEL_NIVEL * 100)} % más rápido`, coste: (n) => Math.round(25 * 1.4 ** n) },
  // El auto-ataque evoluciona: el nivel 1 lo activa y cada nivel siguiente añade una mano (un golpe más por tanda).
  { id: 'auto', nombre: 'Auto-ataque', desde: 3, max: 8, desc: (n) => (n === 1 ? 'Golpea solo, con tu mismo daño, crítico y dinero' : `${n} golpes automáticos a la vez`), coste: (n) => (n === 0 ? 80 : Math.round(60 * 1.3 ** (n - 1))) },
  { id: 'crit', nombre: 'Crítico', desde: 4, max: 12, desc: (n) => `Crítico ${n * 4} % (×${CRIT_X})`, coste: (n) => Math.round(50 * 1.35 ** n) },
  { id: 'ganancia', nombre: 'Ganancia', desde: 5, max: 20, desc: (n) => `Dinero por golpe +${n * 25} %`, coste: (n) => Math.round(40 * 1.4 ** n) },
];
export const mejora = (id: string) => MEJORAS.find((m) => m.id === id);

// ---------- Cartas: entre fases, multiplicadores simples de daño, velocidad o dinero ----------

export type Tipo = 'dano' | 'vel' | 'dinero';
export interface Multiplicadores { dano: number; vel: number; dinero: number }
export const multiplicadoresVacios = (): Multiplicadores => ({ dano: 1, vel: 1, dinero: 1 });

export interface Carta {
  id: string;
  icono: string;
  nombre: string;
  tipo: Tipo;
  /** Por cuánto multiplica (1.3 = ×1,3). Se multiplica con lo que ya haya. */
  x: number;
  /** Peso al sacar cartas al azar (las raras, menos). */
  peso: number;
}

const TIPOS: Record<Tipo, { icono: string; nombre: string }> = {
  dano: { icono: '💥', nombre: 'Daño' }, vel: { icono: '⚡', nombre: 'Velocidad' }, dinero: { icono: '💰', nombre: 'Dinero' },
};
const carta_ = (tipo: Tipo, x: number, peso: number, rara: boolean): Carta =>
  ({ id: `${tipo}${rara ? '+' : ''}`, icono: TIPOS[tipo].icono, nombre: `${TIPOS[tipo].nombre}${rara ? ' (rara)' : ''}`, tipo, x, peso });

/**
 * Todas valen para el golpe a mano y el automático. Entre fases salen 3 al azar (distintas) y se
 * eligen sin límite: se acumulan multiplicándose.
 */
export const CARTAS: readonly Carta[] = [
  carta_('dano', 1.3, 3, false), carta_('dano', 1.7, 1, true),
  carta_('vel', 1.25, 3, false), carta_('vel', 1.5, 1, true),
  carta_('dinero', 1.3, 3, false), carta_('dinero', 1.7, 1, true),
];
export const carta = (id: string) => CARTAS.find((c) => c.id === id);
export const textoCarta = (c: Carta) => `×${String(c.x).replace('.', ',')} de ${c.tipo === 'dano' ? 'daño' : c.tipo === 'vel' ? 'velocidad' : 'dinero'}`;

/** Segundos que las cartas no se pueden tocar al salir, para no elegir sin querer mientras se sigue golpeando. */
export const BLOQUEO_CARTAS = 1.5;

