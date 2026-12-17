import { AUTO_BASE, bonosVacios, carta, CARTAS, CRIT_MAX, CRIT_X, TOQUES_MAX, type Bonos } from './reglas.ts';

// El incremental personal de un jugador: sus cartas y lo que golpea. Es lógica pura (sin pantalla ni
// red). El Máster y su vida son de todos y los lleva la tele; aquí solo se calcula cuánto daño
// hace este jugador y qué cartas tiene.

export class Partida {
  /** Cartas elegidas, en orden. */
  cartas: string[] = [];
  bonos: Bonos = bonosVacios();
  /** Las 3 cartas que se ofrecen entre fases (vacío si no toca elegir). */
  oferta: string[] = [];
  golpes = 0;
  dano = 0;
  private autoT = 0;
  private toques: number[] = [];
  private azar: () => number;

  constructor(azar: () => number = Math.random) { this.azar = azar; }

  /** Daño de un golpe normal. */
  get golpe() { return (1 + this.bonos.plano) * (1 + this.bonos.pct); }
  get critico() { return Math.min(CRIT_MAX, this.bonos.crit); }
  /** Golpes por segundo del auto-ataque (0 si aún no lo hay). */
  get autoPorSeg() { return this.bonos.auto ? AUTO_BASE * (1 + this.bonos.vel) : 0; }

  private golpear() {
    const critico = this.azar() < this.critico;
    const dano = this.golpe * (critico ? CRIT_X : 1);
    this.golpes++; this.dano += dano;
    return { dano, critico };
  }

  /** Un toque del jugador. Devuelve el daño hecho (0 si no cuenta) y si fue crítico. */
  tocar(ahora: number): { dano: number; critico: boolean } {
    // Solo cuentan TOQUES_MAX por segundo.
    this.toques = this.toques.filter((t) => ahora - t < 1000);
    if (this.toques.length >= TOQUES_MAX) return { dano: 0, critico: false };
    this.toques.push(ahora);
    return this.golpear();
  }

  /** Avanza el tiempo mientras se lucha: auto-ataque y sangrado. Devuelve los golpes automáticos y el daño total. */
  tick(dt: number): { golpes: { dano: number; critico: boolean }[]; dano: number } {
    const golpes: { dano: number; critico: boolean }[] = [];
    let dano = 0;
    if (this.autoPorSeg) {
      this.autoT += dt * this.autoPorSeg;
      while (this.autoT >= 1) { this.autoT -= 1; const g = this.golpear(); golpes.push(g); dano += g.dano; }
    }
    if (this.bonos.sangrado) { const d = this.bonos.sangrado * this.golpe * dt; this.dano += d; dano += d; }
    return { golpes, dano };
  }

  /** 3 cartas distintas al azar. La primera vez siempre sale el auto-ataque. */
  ofrecer() {
    const sale: string[] = [];
    if (!this.bonos.auto) sale.push('auto');
    const resto = CARTAS.filter((c) => c.peso > 0 && !sale.includes(c.id));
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

  private poner(id: string) { this.cartas.push(id); carta(id)?.aplicar(this.bonos); }

  /** Vuelve a unas cartas guardadas (el móvil se recargó). */
  restaurar(cartas: string[]) {
    this.cartas = []; this.bonos = bonosVacios(); this.oferta = [];
    for (const id of cartas) if (carta(id)) this.poner(id);
  }
}
