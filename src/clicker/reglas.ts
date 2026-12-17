// Reglas de «Contra el Máster» (batalla 4): todos los números del juego están aquí para poder
// ajustarlos sin tocar el resto. El diseño completo está en DISENO.md.

export const FASES = 10;

/** Máximo de toques por segundo que cuentan a mano (evita que un dedo «turbo» rompa el equilibrio). */
export const TOQUES_MAX = 8;
/** Golpes por segundo del auto-ataque sin mejoras de velocidad. */
export const AUTO_BASE = 1;
/**
 * Vida del Máster, que es de todos, en cada fase: crece un 50 % cada fase y se multiplica por los
 * jugadores, porque cada uno suma su propio daño. Así dura lo mismo juegue quien juegue.
 * Está equilibrada para un jugador: una partida suya no pasa de 10 minutos.
 */
export const vidaMaster = (fase: number, jugadores = 1) => Math.round(40 * 1.5 ** (fase - 1) * Math.max(1, jugadores) ** 1.15);
/** Segundos que se espera, como mucho, a que todos elijan carta entre fases. */
export const ESPERA_CARTAS = 30;
/** El Máster solo se cura si lleva este tiempo (s) sin recibir un golpe: obliga a no parar. */
export const PAUSA_CURA = 1.2;
/** Lo que se cura el Máster por segundo: una fracción de su vida, que sube un poco cada fase. */
export const regenMaster = (fase: number, jugadores = 1) => vidaMaster(fase, jugadores) * (0.012 + 0.002 * (fase - 1));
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
  /** Daño por segundo continuo, sin golpear. */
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

/** Las cartas: todas se acumulan sin límite, salvo el auto-ataque, que solo se coge una vez. */
export const CARTAS: readonly Carta[] = [
  { id: 'auto', icono: '🤖', nombre: 'Auto-ataque', desc: 'Golpea solo 1 vez por segundo. Sigue valiendo tocar.', peso: 0, aplicar: (b) => { b.auto = true; } },
  { id: 'plano', icono: '💪', nombre: 'Puño de hierro', desc: '+1 de daño por golpe.', peso: 3, aplicar: (b) => { b.plano += 1; } },
  { id: 'pct', icono: '🥊', nombre: 'Guantes pesados', desc: '+30 % de daño.', peso: 3, aplicar: (b) => { b.pct += 0.3; } },
  { id: 'vel', icono: '⚡', nombre: 'Manos rápidas', desc: '+35 % de velocidad del auto-ataque.', peso: 2, aplicar: (b) => { b.vel += 0.35; } },
  { id: 'crit', icono: '🎯', nombre: 'Ojo de lince', desc: '+12 % de probabilidad de golpe crítico (x2).', peso: 2, aplicar: (b) => { b.crit += 0.12; } },
  { id: 'sangrado', icono: '🩸', nombre: 'Sangrado', desc: '+1 de daño por segundo sin hacer nada.', peso: 2, aplicar: (b) => { b.sangrado += 1; } },
  { id: 'gran', icono: '🔨', nombre: 'Martillo', desc: '+3 de daño por golpe.', peso: 1, aplicar: (b) => { b.plano += 3; } },
];

export const carta = (id: string) => CARTAS.find((c) => c.id === id);
