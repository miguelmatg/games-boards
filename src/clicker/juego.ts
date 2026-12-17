import {
  CARTAS, carta, DINERO_GOLPE, CRIT_MAX, CRIT_NIVEL, CRIT_X, FUERZA_X, GANANCIA_NIVEL, mejora, MEJORAS, multiplicadoresVacios, RECARGA_AUTO,
  RECARGA_AUTO_MIN, RECARGA_MANO, RECARGA_MANO_MIN, VEL_NIVEL, type Multiplicadores,
} from './reglas.ts';

// El incremental personal de un jugador: dinero, mejoras y cartas. Es lógica pura (sin pantalla ni
// red). El Máster y su vida son de todos y los lleva la tele; aquí solo se calcula cuánto daño
// hace este jugador, cuánto dinero gana y en qué lo gasta.
//
// El golpe a mano y el automático son iguales: el mismo daño, crítico y dinero por golpe, y la misma
// velocidad. La ventaja del auto-ataque es que golpea sin tocar, mucho más rápido (hasta su tope) y
// con varias manos a la vez.

/** Lo que se guarda en la tele por si el móvil se recarga. */
export interface Guardado { cartas: string[]; niveles: Record<string, number>; dinero: number }

export interface Golpes { dano: number; golpes: number; criticos: number }

export class Partida {
  /** Cartas elegidas, en orden. */
  cartas: string[] = [];
  mult: Multiplicadores = multiplicadoresVacios();
  niveles: Record<string, number> = {};
  dinero = 0;
  /** Las 3 cartas que se ofrecen entre fases (vacío si no toca elegir). */
  oferta: string[] = [];
  golpes = 0;
  dano = 0;
  /** Cuándo (ms) se puede volver a golpear a mano. */
  private listoMano = 0;
  private autoT = 0;
  private azar: () => number;

  constructor(azar: () => number = Math.random) { this.azar = azar; }

  nivel(id: string) { return this.niveles[id] ?? 0; }
  /** Daño de un golpe normal, a mano o automático. */
  get golpe() { return FUERZA_X ** this.nivel('fuerza') * this.mult.dano; }
  get critico() { return Math.min(CRIT_MAX, this.nivel('crit') * CRIT_NIVEL); }
  /** Velocidad de golpeo (mejora y cartas), igual para la mano y el auto-ataque. */
  get velocidad() { return (1 + this.nivel('vel') * VEL_NIVEL) * this.mult.vel; }
  /** Multiplicador del dinero de cada golpe. */
  get ganancia() { return (1 + this.nivel('ganancia') * GANANCIA_NIVEL) * this.mult.dinero; }
  get auto() { return this.nivel('auto') > 0; }
  /** Segundos entre golpes a mano y entre tandas del auto-ataque, con sus topes. */
  get recargaMano() { return Math.max(RECARGA_MANO_MIN, RECARGA_MANO / this.velocidad); }
  get recargaAuto() { return Math.max(RECARGA_AUTO_MIN, RECARGA_AUTO / this.velocidad); }
  /** Golpes automáticos por tanda. */
  get manos() { return Math.max(1, this.nivel('auto')); }
  /** Golpes automáticos por segundo (0 si aún no hay auto-ataque). */
  get autoPorSeg() { return this.auto ? this.manos / this.recargaAuto : 0; }

  /** Hace `n` golpes: suma daño y dinero. Con muchos a la vez, el crítico se calcula por término medio. */
  private golpear(n: number): Golpes {
    let criticos = 0;
    if (n <= 40) { for (let i = 0; i < n; i++) if (this.azar() < this.critico) criticos++; }
    else criticos = Math.round(n * this.critico);
    const dano = this.golpe * (n + criticos * (CRIT_X - 1));
    this.golpes += n; this.dano += dano;
    // El dinero va por golpe, no por daño: cada golpe da lo mismo (el crítico lo duplica) × la ganancia.
    this.dinero += DINERO_GOLPE * (n + criticos * (CRIT_X - 1)) * this.ganancia;
    return { dano, golpes: n, criticos };
  }

  /** Cuánto falta para poder golpear a mano otra vez, de 0 (listo) a 1 (acaba de golpear). */
  espera(ahora: number) { return Math.min(1, Math.max(0, (this.listoMano - ahora) / (this.recargaMano * 1000))); }

  /** Un toque del jugador: golpea solo si ya se ha recargado. */
  tocar(ahora: number): Golpes | null {
    if (ahora < this.listoMano) return null;
    this.listoMano = ahora + this.recargaMano * 1000;
    return this.golpear(1);
  }

  /** Avanza el tiempo mientras se lucha: auto-ataque. Devuelve lo que ha golpeado (null si nada). */
  tick(dt: number): Golpes | null {
    if (!this.auto) return null;
    this.autoT += dt / this.recargaAuto;
    const tandas = Math.floor(this.autoT);
    if (!tandas) return null;
    this.autoT -= tandas;
    return this.golpear(tandas * this.manos);
  }

  // ---- Mejoras ----
  precio(id: string) { const m = mejora(id); return m ? m.coste(this.nivel(id)) : Infinity; }
  /** Si ya sale en la tienda: desde la fase en que se abre y con lo que requiere. */
  visible(id: string, fase: number) {
    const m = mejora(id);
    return !!m && fase >= m.desde;
  }
  /** Si se puede comprar ahora: hay dinero y no está al máximo. */
  puede(id: string, fase: number) {
    const m = mejora(id);
    if (!m || !this.visible(id, fase) || (m.max !== undefined && this.nivel(id) >= m.max)) return false;
    return this.dinero >= this.precio(id);
  }
  comprar(id: string, fase: number) {
    if (!this.puede(id, fase)) return false;
    this.dinero -= this.precio(id);
    this.niveles[id] = this.nivel(id) + 1;
    return true;
  }

  // ---- Cartas ----
  /** 3 cartas distintas al azar. */
  ofrecer() {
    const resto = [...CARTAS], sale: string[] = [];
    while (sale.length < 3 && resto.length) {
      const total = resto.reduce((s, c) => s + c.peso, 0);
      let r = this.azar() * total, i = 0;
      while (i < resto.length - 1 && (r -= resto[i].peso) >= 0) i++;
      sale.push(resto.splice(i, 1)[0].id);
    }
    this.oferta = sale;
  }

  /** El jugador elige una de las cartas ofrecidas. */
  elegir(id: string) {
    if (!this.oferta.includes(id)) return false;
    this.poner(id);
    this.oferta = [];
    return true;
  }

  private poner(id: string) {
    const c = carta(id);
    if (!c) return;
    this.cartas.push(id);
    this.mult[c.tipo] *= c.x;
  }

  guardar(): Guardado { return { cartas: [...this.cartas], niveles: { ...this.niveles }, dinero: Math.floor(this.dinero) }; }

  /** Vuelve a lo guardado (el móvil se recargó). */
  restaurar(g: Guardado) {
    this.cartas = []; this.mult = multiplicadoresVacios(); this.oferta = [];
    for (const id of g.cartas) this.poner(id);
    this.niveles = {};
    for (const m of MEJORAS) { const n = Math.floor(Number(g.niveles?.[m.id])); if (n > 0) this.niveles[m.id] = Math.min(n, m.max ?? 99); }
    this.dinero = Math.max(0, Number(g.dinero) || 0);
  }
}
