// Reglas de «Contra el Máster» (batalla 4): todos los números del juego están aquí para poder
// ajustarlos sin tocar el resto. El diseño completo está en DISENO.md.

export const FASES = 10;

/** Toques por segundo que cuentan a mano sin mejoras de velocidad, y el máximo con ellas. */
export const TOQUES_BASE = 4, TOQUES_TOPE = 12;
/** Golpes por segundo del auto-ataque con velocidad ×1. */
export const AUTO_BASE = 1;
/**
 * Vida del Máster, que es de todos, en cada fase: crece un 35 % cada fase y se multiplica por los
 * jugadores, porque cada uno suma su propio daño. `ajuste` la corrige según lo rápido que ha
 * caído el Máster anterior (ver `ajusteTrasFase`): así la partida dura lo mismo con pocos o muchos
 * jugadores, con buenas o malas cartas y con dedos rápidos o lentos.
 */
export const vidaMaster = (fase: number, jugadores = 1, ajuste = 1) =>
  Math.round(300 * 1.9 ** (fase - 1) * Math.max(1, jugadores) * ajuste);
/** Lo que debe durar luchar cada fase (s). Con unos 6 s de cartas entre fases, 10 fases ≈ 9 minutos. */
export const OBJETIVO_FASE = 43;
/** Una fase nunca cuenta como más corta que esto (s) al corregir, para que un golpe de suerte no dispare la vida. */
export const FASE_MIN = 8;
/** Límites del ajuste acumulado y cuánto se corrige cada vez (1 = del todo, menos = más suave). */
export const AJUSTE_MIN = 0.4, AJUSTE_MAX = 10, AJUSTE_FUERZA = 0.8;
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

// ---------- Mejoras: se compran con el dinero que dan los golpes, las que cada uno quiera ----------

export interface Mejora {
  id: 'auto' | 'fuerza' | 'vel' | 'crit';
  icono: string;
  nombre: string;
  /** Qué hace con el nivel que tendrá al comprarla. */
  desc(siguiente: number): string;
  /** Precio del nivel `nivel + 1`. */
  coste(nivel: number): number;
  /** Nivel máximo (sin tope si no se pone). */
  max?: number;
  /** Mejora que hay que tener antes (nivel 1 o más). */
  requiere?: Mejora['id'];
}

export const MEJORAS: readonly Mejora[] = [
  { id: 'auto', icono: '🤖', nombre: 'Auto-ataque', desc: () => 'Golpea solo 1 vez por segundo.', coste: () => 40, max: 1 },
  { id: 'fuerza', icono: '👊', nombre: 'Fuerza', desc: (n) => `Daño por golpe: ${1 + n}`, coste: (n) => Math.round(8 * 1.45 ** n) },
  { id: 'vel', icono: '⚡', nombre: 'Velocidad', desc: (n) => `Velocidad de golpeo: +${n * 20} %`, coste: (n) => Math.round(25 * 1.5 ** n) },
  { id: 'crit', icono: '🎯', nombre: 'Crítico', desc: (n) => `Crítico: ${n * 4} % (x${CRIT_X})`, coste: (n) => Math.round(30 * 1.55 ** n), max: 12 },
];
export const mejora = (id: string) => MEJORAS.find((m) => m.id === id);
/** Velocidad extra por nivel de «Velocidad», y crítico extra por nivel de «Crítico». */
export const VEL_NIVEL = 0.2, CRIT_NIVEL = 0.04;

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

