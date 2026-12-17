// Reglas de «Contra el Máster» (batalla 4): todos los números del juego están aquí para poder
// ajustarlos sin tocar el resto. El diseño completo está en DISENO.md.

/** Fases internas: los jugadores no las ven, solo notan que se les abren mejoras y salen cartas. */
export const FASES = 10;

// ---------- El Máster: una sola barra de vida para toda la batalla ----------

/**
 * Vida de cada fase del Máster, que es de todos: crece con la fase y con los jugadores, porque cada
 * uno suma su propio daño. `ajuste` la corrige según lo rápido que cayó la fase anterior (ver
 * `ajusteTrasFase`): así la partida dura lo mismo con pocos o muchos jugadores, con buenas o malas
 * compras y con dedos rápidos o lentos.
 */
export const vidaMaster = (fase: number, jugadores = 1, ajuste = 1) =>
  Math.max(1, Math.round(VIDA_BASE[fase - 1] * Math.max(1, jugadores) * ajuste));
/**
 * Vida de cada fase para un jugador. No es una curva simple: se ha calibrado con simulaciones para
 * seguir lo que de verdad se vuelve más fuerte el jugador cuando se le abre algo (el auto-ataque,
 * las manos, el crítico), de modo que cada fase dure más o menos lo mismo.
 */
export const VIDA_BASE: number[] = [30, 113, 288, 592, 1069, 5904, 414861, 6541514, 30193368, 87628365];
/** Lo que debe durar luchar cada fase (s). Con unos 6 s de cartas entre fases, 10 fases ≈ 9 minutos. */
export const OBJETIVO_FASE = [28, 40, 48, 50, 50, 50, 50, 50, 50, 50];
/** Una fase nunca cuenta como más corta que esto (s) al corregir, para que un golpe de suerte no dispare la vida. */
export const FASE_MIN = 6;
/** Límites del ajuste acumulado y cuánto se corrige cada vez (1 = del todo, menos = más suave). */
export const AJUSTE_MIN = 0.001, AJUSTE_MAX = 100, AJUSTE_FUERZA = 0.6;
/**
 * Ayuda si una fase se atasca (por ejemplo, nadie ha comprado el auto-ataque): pasado
 * AYUDA_DESDE × su objetivo, la vida que queda baja un AYUDA_RITMO por segundo. Así la barra nunca
 * se queda parada, aunque se juegue sin comprar nada.
 */
export const AYUDA_DESDE = 1.6, AYUDA_RITMO = 0.2;
/** Nuevo ajuste después de una fase que ha durado `segundos` luchando. */
export const ajusteTrasFase = (ajuste: number, fase: number, segundos: number) =>
  Math.min(AJUSTE_MAX, Math.max(AJUSTE_MIN, ajuste * (OBJETIVO_FASE[fase - 1] / Math.max(FASE_MIN, segundos)) ** AJUSTE_FUERZA));
/** La barra que ven todos (1 = llena, 0 = vacía): cada fase vale 1/FASES de la barra, haya el daño que haya. */
export const barraMaster = (fase: number, vida: number, vidaMax: number) =>
  Math.max(0, 1 - (fase - 1 + (1 - Math.max(0, vida) / vidaMax)) / FASES);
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
  { id: 'auto', nombre: 'Auto-ataque', desde: 3, max: 40, desc: (n) => (n === 1 ? 'Golpea solo, con tu mismo daño, crítico y dinero' : `${n} golpes automáticos a la vez`), coste: (n) => (n === 0 ? 80 : Math.round(60 * 1.3 ** (n - 1))) },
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

