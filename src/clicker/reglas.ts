// Reglas de «Contra el Máster» (batalla 4): todos los números del juego están aquí para poder
// ajustarlos sin tocar el resto. El diseño completo está en DISENO.md.

export const FASES = 10;

/** Máximo de toques por segundo que cuentan a mano (evita que un dedo «turbo» rompa el equilibrio). */
export const TOQUES_MAX = 8;
/** Golpes por segundo del auto-ataque sin mejoras de velocidad. */
export const AUTO_BASE = 1;
/**
 * Vida del Máster, que es de todos, en cada fase: crece un 35 % cada fase y se multiplica por los
 * jugadores, porque cada uno suma su propio daño. `ajuste` la corrige según lo rápido que ha
 * caído el Máster anterior (ver `ajusteTrasFase`): así la partida dura lo mismo con pocos o muchos
 * jugadores, con buenas o malas cartas y con dedos rápidos o lentos.
 */
export const vidaMaster = (fase: number, jugadores = 1, ajuste = 1) =>
  Math.round(140 * 1.35 ** (fase - 1) * Math.max(1, jugadores) * ajuste);
/** Lo que debe durar luchar cada fase (s). Con unos 6 s de cartas entre fases, 10 fases ≈ 9 minutos. */
export const OBJETIVO_FASE = 43;
/** Una fase nunca cuenta como más corta que esto (s) al corregir, para que un golpe de suerte no dispare la vida. */
export const FASE_MIN = 8;
/** Límites del ajuste acumulado y cuánto se corrige cada vez (1 = del todo, menos = más suave). */
export const AJUSTE_MIN = 0.4, AJUSTE_MAX = 6, AJUSTE_FUERZA = 0.8;
/** Nuevo ajuste después de una fase que ha durado `segundos` luchando. */
export const ajusteTrasFase = (ajuste: number, segundos: number) =>
  Math.min(AJUSTE_MAX, Math.max(AJUSTE_MIN, ajuste * (OBJETIVO_FASE / Math.max(FASE_MIN, segundos)) ** AJUSTE_FUERZA));
/** Segundos que se espera, como mucho, a que todos elijan carta entre fases. */
export const ESPERA_CARTAS = 30;
/** El Máster solo se cura si lleva este tiempo (s) sin recibir un golpe: obliga a no parar. */
export const PAUSA_CURA = 1.2;
/** Lo que se cura el Máster por segundo: una fracción de su vida, que sube un poco cada fase. */
export const regenMaster = (fase: number, jugadores = 1, ajuste = 1) => vidaMaster(fase, jugadores, ajuste) * (0.012 + 0.002 * (fase - 1));
/** Probabilidad máxima de crítico y lo que multiplica un crítico. */
export const CRIT_MAX = 0.75, CRIT_X = 2;

/** Todo lo que suman las cartas. Cada carta toca uno o varios campos. */
export interface Bonos {
  /** Daño fijo extra por golpe. */
  plano: number;
  /** Daño extra en fracción (0.25 = +25 %). */
  pct: number;
  /** Velocidad extra del auto-ataque en fracción. */
  vel: number;
  /** Probabilidad de crítico. */
  crit: number;
  /** Daño continuo por segundo, en golpes: 0.4 = cada segundo, el 40 % de un golpe, sin tocar. */
  sangrado: number;
  /** Si ya hay auto-ataque. */
  auto: boolean;
}

export const bonosVacios = (): Bonos => ({ plano: 0, pct: 0, vel: 0, crit: 0, sangrado: 0, auto: false });

export interface Carta {
  id: string;
  icono: string;
  nombre: string;
  desc: string;
  /** Peso al sacar cartas al azar (más = sale más). */
  peso: number;
  aplicar(b: Bonos): void;
}

/**
 * Las cartas: todas se acumulan sin límite, salvo el auto-ataque, que solo se coge una vez.
 * Todas valen más o menos lo mismo (en torno a +30 % de daño total), para que la suerte con las
 * cartas importe poco.
 */
export const CARTAS: readonly Carta[] = [
  { id: 'auto', icono: '🤖', nombre: 'Auto-ataque', desc: 'Golpea solo 1 vez por segundo. Sigue valiendo tocar.', peso: 0, aplicar: (b) => { b.auto = true; } },
  { id: 'pct', icono: '🥊', nombre: 'Guantes pesados', desc: '+30 % de daño.', peso: 2, aplicar: (b) => { b.pct += 0.3; } },
  { id: 'gran', icono: '🔨', nombre: 'Martillo', desc: '+50 % de daño.', peso: 1, aplicar: (b) => { b.pct += 0.5; } },
  { id: 'vel', icono: '⚡', nombre: 'Manos rápidas', desc: '+35 % de velocidad del auto-ataque.', peso: 2, aplicar: (b) => { b.vel += 0.35; } },
  { id: 'crit', icono: '🎯', nombre: 'Ojo de lince', desc: '+20 % de probabilidad de golpe crítico (x2).', peso: 2, aplicar: (b) => { b.crit += 0.2; } },
  { id: 'sangrado', icono: '🩸', nombre: 'Sangrado', desc: 'Cada segundo, sin tocar, el 40 % de un golpe.', peso: 2, aplicar: (b) => { b.sangrado += 0.4; } },
];

export const carta = (id: string) => CARTAS.find((c) => c.id === id);
