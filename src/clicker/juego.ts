import { AUTO_BASE, carta, CRIT_MAX, CRIT_NIVEL, CRIT_X, mejora, MEJORAS, multiplicadoresVacios, TOQUES_BASE, TOQUES_TOPE, VEL_NIVEL, CARTAS, type Multiplicadores } from './reglas.ts';

// El incremental personal de un jugador: dinero, mejoras y cartas. Es lógica pura (sin pantalla ni
// red). El Máster y su vida son de todos y los lleva la tele; aquí solo se calcula cuánto daño
// hace este jugador, cuánto dinero gana y en qué lo gasta.

/** Lo que se guarda en la tele por si el móvil se recarga. */
export interface Guardado { cartas: string[]; niveles: Record<string, number>; dinero: number }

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
  private autoT = 0;
  private toques: number[] = [];
  private azar: () => number;

  constructor(azar: () => number = Math.random) { this.azar = azar; }

  nivel(id: string) { return this.niveles[id] ?? 0; }
  /** Daño de un golpe normal, a mano o automático. */
  get golpe() { return (1 + this.nivel('fuerza')) * this.mult.dano; }
  get critico() { return Math.min(CRIT_MAX, this.nivel('crit') * CRIT_NIVEL); }
  /** Velocidad de golpeo: mejora y cartas. */
  get velocidad() { return (1 + this.nivel('vel') * VEL_NIVEL) * this.mult.vel; }
  get auto() { return this.nivel('auto') > 0; }
  /** Golpes por segundo del auto-ataque (0 si aún no lo hay). */
  get autoPorSeg() { return this.auto ? AUTO_BASE * this.velocidad : 0; }
  /** Toques por segundo que cuentan a mano. */
  get toquesMax() { return Math.min(TOQUES_TOPE, TOQUES_BASE * this.velocidad); }

  private golpear() {
    const critico = this.azar() < this.critico;
    const dano = this.golpe * (critico ? CRIT_X : 1);
    this.golpes++; this.dano += dano;
    // El dinero es el daño hecho, multiplicado por la carta de dinero.
    this.dinero += dano * this.mult.dinero;
    return { dano, critico };
  }

  /** Un toque del jugador. Devuelve el daño hecho (0 si no cuenta) y si fue crítico. */
  tocar(ahora: number): { dano: number; critico: boolean } {
    this.toques = this.toques.filter((t) => ahora - t < 1000);
    if (this.toques.length >= this.toquesMax) return { dano: 0, critico: false };
    this.toques.push(ahora);
    return this.golpear();
  }

  /** Avanza el tiempo mientras se lucha: auto-ataque. Devuelve los golpes automáticos y el daño total. */
  tick(dt: number): { golpes: { dano: number; critico: boolean }[]; dano: number } {
    const golpes: { dano: number; critico: boolean }[] = [];
    let dano = 0;
    if (this.autoPorSeg) {
      this.autoT += dt * this.autoPorSeg;
      while (this.autoT >= 1) { this.autoT -= 1; const g = this.golpear(); golpes.push(g); dano += g.dano; }
    }
    return { golpes, dano };
  }

  // ---- Mejoras ----
  precio(id: string) { const m = mejora(id); return m ? m.coste(this.nivel(id)) : Infinity; }
  /** Si se puede comprar ahora: hay dinero, no está al máximo y se tiene lo que requiere. */
  puede(id: string) {
    const m = mejora(id);
    if (!m || (m.max !== undefined && this.nivel(id) >= m.max)) return false;
    if (m.requiere && !this.nivel(m.requiere)) return false;
    return this.dinero >= this.precio(id);
  }
  comprar(id: string) {
    if (!this.puede(id)) return false;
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
