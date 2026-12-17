import { AUTO_BASE, bonosVacios, carta, CARTAS, CRIT_MAX, CRIT_X, FASES, regenMaster, PAUSA_CURA, TOQUES_MAX, vidaMaster, type Bonos } from './reglas.ts';

// La partida individual de un jugador contra el Máster. Es lógica pura (sin pantalla ni red):
// la usa el móvil de cada jugador y se puede probar sola.

export type Estado = 'luchando' | 'cartas' | 'ganada';

/** Lo mínimo para guardar y restaurar una partida. */
export interface Guardado { fase: number; cartas: string[] }

export class Partida {
  fase = 1;
  estado: Estado = 'luchando';
  /** Cartas elegidas, en orden. */
  cartas: string[] = [];
  bonos: Bonos = bonosVacios();
  vida = vidaMaster(1);
  /** Las 3 cartas que se ofrecen entre fases. */
  oferta: string[] = [];
  /** Golpes totales y daño total, para enseñarlos al final. */
  golpes = 0;
  dano = 0;
  private autoT = 0;
  /** Segundos desde el último golpe: el Máster solo se cura si pasa de PAUSA_CURA. */
  private quieto = 0;
  private toques: number[] = [];

  private azar: () => number;

  constructor(azar: () => number = Math.random) { this.azar = azar; }

  get vidaMax() { return vidaMaster(this.fase); }
  /** Daño de un golpe normal. */
  get golpe() { return (1 + this.bonos.plano) * (1 + this.bonos.pct); }
  get critico() { return Math.min(CRIT_MAX, this.bonos.crit); }
  /** Golpes por segundo del auto-ataque (0 si aún no lo hay). */
  get autoPorSeg() { return this.bonos.auto ? AUTO_BASE * (1 + this.bonos.vel) : 0; }
  get regen() { return regenMaster(this.fase); }
  /** Daño aproximado por segundo del auto-ataque y el sangrado, sin contar lo que se toque a mano. */
  get dps() { return this.autoPorSeg * this.golpe * (1 + this.critico * (CRIT_X - 1)) + this.bonos.sangrado; }

  /** Un toque del jugador. Devuelve el daño hecho (0 si no cuenta) y si fue crítico. */
  tocar(ahora: number): { dano: number; critico: boolean } {
    if (this.estado !== 'luchando') return { dano: 0, critico: false };
    // Solo cuentan TOQUES_MAX por segundo.
    this.toques = this.toques.filter((t) => ahora - t < 1000);
    if (this.toques.length >= TOQUES_MAX) return { dano: 0, critico: false };
    this.toques.push(ahora);
    return this.golpear();
  }

  private golpear() {
    const critico = this.azar() < this.critico;
    const dano = this.golpe * (critico ? CRIT_X : 1);
    this.golpes++;
    this.quieto = 0;
    this.herir(dano);
    return { dano, critico };
  }

  private herir(d: number) {
    this.dano += d;
    this.vida = Math.max(0, this.vida - d);
    if (this.vida <= 0 && this.estado === 'luchando') this.vencer();
  }

  /** Avanza el tiempo: auto-ataque, sangrado y cura del Máster. Devuelve los golpes automáticos dados. */
  tick(dt: number): { dano: number; critico: boolean }[] {
    const hechos: { dano: number; critico: boolean }[] = [];
    if (this.estado !== 'luchando') return hechos;
    if (this.autoPorSeg) {
      this.autoT += dt * this.autoPorSeg;
      while (this.autoT >= 1 && this.estado === 'luchando') { this.autoT -= 1; hechos.push(this.golpear()); }
    }
    if (this.estado !== 'luchando') return hechos;
    if (this.bonos.sangrado) this.herir(this.bonos.sangrado * dt);
    this.quieto += dt;
    if (this.estado === 'luchando' && this.quieto > PAUSA_CURA) this.vida = Math.min(this.vidaMax, this.vida + this.regen * dt);
    return hechos;
  }

  private vencer() {
    if (this.fase >= FASES) { this.estado = 'ganada'; return; }
    this.estado = 'cartas';
    this.oferta = this.sacar();
  }

  /** 3 cartas distintas al azar. La primera vez siempre sale el auto-ataque. */
  private sacar(): string[] {
    const sale: string[] = [];
    if (!this.bonos.auto) sale.push('auto');
    const resto = CARTAS.filter((c) => c.peso > 0 && !sale.includes(c.id));
    while (sale.length < 3 && resto.length) {
      const total = resto.reduce((s, c) => s + c.peso, 0);
      let r = this.azar() * total, i = 0;
      while (i < resto.length - 1 && (r -= resto[i].peso) >= 0) i++;
      sale.push(resto.splice(i, 1)[0].id);
    }
    return sale;
  }

  /** El jugador elige una de las cartas ofrecidas y empieza la fase siguiente. */
  elegir(id: string) {
    if (this.estado !== 'cartas' || !this.oferta.includes(id)) return false;
    this.cartas.push(id);
    carta(id)?.aplicar(this.bonos);
    this.fase++;
    this.vida = this.vidaMax;
    this.oferta = [];
    this.autoT = 0;
    this.quieto = 0;
    this.estado = 'luchando';
    return true;
  }

  guardar(): Guardado { return { fase: this.fase, cartas: [...this.cartas] }; }

  /** Vuelve a una partida guardada (el móvil se recargó): fase y cartas; el Máster, con la vida llena. */
  restaurar(g: Guardado) {
    this.fase = Math.min(FASES, Math.max(1, Math.floor(g.fase) || 1));
    this.cartas = g.cartas.filter((id) => carta(id));
    this.bonos = bonosVacios();
    for (const id of this.cartas) carta(id)?.aplicar(this.bonos);
    this.vida = this.vidaMax;
    this.estado = 'luchando';
    this.oferta = [];
  }
}
