import { SPRITES, SUELO_Y } from './recursos.ts';
import { PEDIDOS, RECURSOS, reglas, type Recurso } from './reglas.ts';

// La simulación de Lluvia de recursos: sin nada de pantalla ni de red, para poder probarla sola.
// Las posiciones están en el lienzo de referencia de 1920 × 1080.

export const ANCHO = 1920;

export interface Carta {
  id: number;
  k: Recurso | 'ladron';
  /** El color del ayudante que tiene que destruir este ladrón (índice de COLORES), si hay ayudantes. */
  color?: number;
  x: number;
  y: number;
  vy: number;
  giro: number;
}

export type Fase = 'juego' | 'otraVez' | 'victoria';

/**
 * Un ladrón en el suelo. Sale de un ladrón de color que llega al suelo (aparece y corre hasta el
 * carro) o de un ladrón que cae en el carro (se levanta). En los dos casos se lleva todas las
 * cartas del carro y huye con la bolsa.
 */
export interface Asalto {
  x: number;
  estado: 'aparece' | 'corre' | 'levanta' | 'huye';
  /** Segundos en el estado actual. */
  t: number;
  /** Hacia dónde mira: 1 derecha, -1 izquierda. */
  dir: number;
  /** Lo que lleva en la bolsa. */
  bolsa: Recurso[];
}

/** Un ladrón destruido por su ayudante: un estallido de su color. */
export interface Estallido { x: number; y: number; color: number; t: number }

/** Lo que tarda en aparecer un ladrón (nube) y en levantarse del carro. */
export const APARECE_S = 0.45, LEVANTA_S = 0.6;

/** Borde de arriba del carro: ahí se cogen las cartas. */
export const BOCA_Y = SUELO_Y - SPRITES.carro.alto * 0.78;

export class Motor {
  fase: Fase = 'juego';
  /** Segundos en la fase actual (para las animaciones de los títulos). */
  t = 0;
  /** Segundos de juego desde que empezó (para animar). */
  reloj = 0;
  intentos = 0;
  tiempoTotal = reglas.tiempo;
  tiempo = reglas.tiempo;
  puntos = 0;
  pedido = 0;
  mano: Recurso[] = [];
  cartas: Carta[] = [];
  asaltos: Asalto[] = [];
  estallidos: Estallido[] = [];
  /** Los colores de los ayudantes que están jugando. Sin ayudantes, los ladrones no tienen color. */
  colores: number[] = [];
  /** Posición del carro y a dónde va. */
  x = ANCHO / 2;
  destino = ANCHO / 2;
  /** Hacia dónde mira María: 1 derecha, -1 izquierda. */
  mira = 1;
  mensaje = '';
  tMensaje = 0;
  /** Sacudida al robar el ladrón y brillo al construir. */
  sacudida = 0;
  construido = 0;
  private siguiente = 0.6;
  private ids = 0;

  constructor() {
    this.reiniciar();
  }

  /** Empieza (o vuelve a empezar) la partida. Cada intento tiene un poco más de tiempo. */
  reiniciar() {
    this.tiempoTotal = this.tiempo = reglas.tiempo + reglas.tiempoExtra * this.intentos;
    this.fase = 'juego';
    this.t = 0;
    this.puntos = 0;
    this.mano = [];
    this.cartas = [];
    this.asaltos = [];
    this.estallidos = [];
    this.pedido = Math.floor(Math.random() * PEDIDOS.length);
    this.siguiente = 0.6;
    this.avisar(this.intentos ? `¡Otra vez! Ahora con ${this.tiempo} segundos` : 'Coged lo que pide el pedido', 2.5);
  }

  get anchoCarro() {
    return SPRITES.carro.ancho;
  }

  /** Cambian los ayudantes: los ladrones de un color que ya no está se quedan sin color. */
  ponerColores(colores: number[]) {
    this.colores = colores;
    for (const c of this.cartas) if (c.color !== undefined && !colores.includes(c.color)) c.color = undefined;
  }

  /** Cartas que aún faltan para el pedido con lo que hay en el carro. */
  faltan(): Recurso[] {
    const faltan = [...PEDIDOS[this.pedido].cartas];
    for (const c of this.mano) {
      const i = faltan.indexOf(c);
      if (i >= 0) faltan.splice(i, 1);
    }
    return faltan;
  }

  /** Mientras la protagonista mantiene un lado del móvil (o una flecha en la tele): -1, 0 o 1. */
  empujar(dir: number) {
    if (this.fase !== 'juego' || !dir) return;
    this.destino = this.x + dir * 120;
    this.limitarDestino();
  }

  /** Al soltar, el carro se queda donde está. */
  parar() {
    this.destino = this.x;
  }

  /**
   * Dónde cae una carta nueva. Si María juega sola, los ladrones no caen cerca de los bordes:
   * pegada a un borde está a salvo de ellos.
   */
  private xNueva(ladron: boolean) {
    const borde = ladron && !this.colores.length ? reglas.bordeSinLadron : 100;
    return borde + Math.random() * (ANCHO - 2 * borde);
  }

  private limitarDestino() {
    // El carro llega hasta el borde de la pantalla, para poder coger lo que cae pegado a él
    // (María se pone al otro lado del carro si no cabe).
    const m = this.anchoCarro / 2 + 10;
    this.destino = Math.max(m, Math.min(ANCHO - m, this.destino));
  }

  /** Un ayudante destruye un ladrón de su color. Devuelve si lo ha conseguido. */
  romper(id: number, color: number): boolean {
    if (this.fase !== 'juego') return false;
    const c = this.cartas.find((x) => x.id === id);
    if (!c || c.color !== color) return false;
    this.cartas.splice(this.cartas.indexOf(c), 1);
    this.estallidos.push({ x: c.x, y: c.y, color, t: 0 });
    return true;
  }

  private avisar(texto: string, s = 2) {
    this.mensaje = texto;
    this.tMensaje = s;
  }

  actualizar(dt: number) {
    this.t += dt;
    this.reloj += dt;
    if (this.tMensaje > 0) this.tMensaje -= dt;
    if (this.sacudida > 0) this.sacudida -= dt;
    if (this.construido > 0) this.construido -= dt;
    for (const e of this.estallidos) e.t += dt;
    this.estallidos = this.estallidos.filter((e) => e.t < 0.6);
    this.moverLadrones(dt);
    if (this.fase === 'otraVez') {
      if (this.t > 3.5) { this.intentos++; this.reiniciar(); }
      return;
    }
    if (this.fase !== 'juego') return;

    this.tiempo -= dt;
    if (this.tiempo <= 0) {
      this.tiempo = 0;
      this.fase = 'otraVez';
      this.t = 0;
      return;
    }

    // El carro va hacia donde lo lleva el dedo, con una velocidad máxima.
    this.limitarDestino();
    const paso = Math.max(-reglas.velCarro * dt, Math.min(reglas.velCarro * dt, this.destino - this.x));
    if (Math.abs(paso) > 0.5) this.mira = Math.sign(paso);
    this.x += paso;

    // Caen cartas, más a menudo, más deprisa y con más ladrones según pasa el tiempo.
    const p = 1 - this.tiempo / this.tiempoTotal;
    const entre = (r: [number, number]) => r[0] + (r[1] - r[0]) * p;
    this.siguiente -= dt;
    if (this.siguiente <= 0) {
      this.siguiente = entre(reglas.cadencia);
      // Con ayudantes, cada ladrón lleva el color de uno de ellos, que es quien lo destruye.
      const ayudantes = this.colores.length > 0;
      const ladron = Math.random() < entre(ayudantes ? reglas.ladronConAyudantes : reglas.ladron);
      const color = ladron && ayudantes ? this.colores[Math.floor(Math.random() * this.colores.length)] : undefined;
      this.cartas.push({
        id: ++this.ids,
        color,
        k: ladron ? 'ladron' : RECURSOS[Math.floor(Math.random() * RECURSOS.length)],
        x: this.xNueva(ladron),
        y: -SPRITES.madera.alto,
        vy: entre(reglas.caida) * (0.85 + Math.random() * 0.3),
        giro: (Math.random() - 0.5) * 0.5,
      });
    }

    const medio = this.anchoCarro / 2, mitadCarta = SPRITES.madera.alto / 2;
    const quedan: Carta[] = [];
    for (const c of this.cartas) {
      c.y += c.vy * dt;
      const abajo = c.y + mitadCarta;
      if (abajo >= BOCA_Y && abajo < BOCA_Y + 60 && Math.abs(c.x - this.x) < medio + (c.k === 'ladron' ? reglas.margenLadron : reglas.margen)) {
        this.coger(c);
        continue;
      }
      // Un ladrón de color que llega al suelo corre a por el carro.
      if (c.color !== undefined && abajo >= SUELO_Y) {
        this.asaltos.push({ x: c.x, estado: 'aparece', t: 0, dir: Math.sign(this.x - c.x) || 1, bolsa: [] });
        this.avisar('¡Un ladrón ha llegado al suelo!', 1.6);
        continue;
      }
      if (c.y - mitadCarta < 1080) quedan.push(c);
    }
    this.cartas = quedan;
  }

  private coger(c: Carta) {
    if (c.k === 'ladron') {
      // Se levanta dentro del carro y se lleva las cartas en su bolsa.
      this.asaltos.push({ x: this.x, estado: 'levanta', t: 0, dir: Math.random() < 0.5 ? -1 : 1, bolsa: [] });
      this.sacudida = 0.5;
      return;
    }
    this.mano.push(c.k);
    if (this.mano.length > reglas.mano) {
      this.mano.shift();
      this.avisar('Carro lleno: se cae la carta más antigua', 1.4);
    }
    this.construir();
  }

  /** Los ladrones del suelo: aparecen, van al carro, roban y huyen con la bolsa. */
  private moverLadrones(dt: number) {
    for (const a of this.asaltos) {
      a.t += dt;
      if (a.estado === 'aparece' && a.t >= APARECE_S) { a.estado = 'corre'; a.t = 0; }
      if (a.estado === 'corre') {
        const d = this.x - a.x;
        a.dir = Math.sign(d) || a.dir;
        a.x += Math.max(-reglas.velLadron * dt, Math.min(reglas.velLadron * dt, d));
        if (Math.abs(this.x - a.x) < 6) this.robar(a);
      }
      if (a.estado === 'levanta') {
        a.x = this.x;
        if (a.t >= LEVANTA_S) this.robar(a);
      }
      if (a.estado === 'huye') a.x += a.dir * reglas.velLadron * dt;
    }
    this.asaltos = this.asaltos.filter((a) => a.estado !== 'huye' || (a.x > -300 && a.x < ANCHO + 300));
  }

  private robar(a: Asalto) {
    const n = this.fase !== 'juego' ? 0 : this.mano.length;
    for (let i = 0; i < n; i++) a.bolsa.push(...this.mano.splice(Math.floor(Math.random() * this.mano.length), 1));
    this.sacudida = 0.5;
    if (this.fase === 'juego')
      this.avisar(n ? `¡El ladrón se lleva ${n > 1 ? `${n} cartas` : '1 carta'} en la bolsa!` : 'El ladrón no encuentra nada que robar');
    a.estado = 'huye';
    a.t = 0;
    // Huye por el borde más cercano.
    a.dir = a.x < ANCHO / 2 ? -1 : 1;
  }

  private construir() {
    if (this.faltan().length) return;
    const pd = PEDIDOS[this.pedido];
    for (const r of pd.cartas) this.mano.splice(this.mano.indexOf(r), 1);
    this.puntos += pd.puntos;
    this.construido = 0.6;
    this.avisar(`¡${pd.nombre} construido! +${pd.puntos}`);
    this.pedido = Math.floor(Math.random() * PEDIDOS.length);
    if (this.puntos >= reglas.meta) {
      this.fase = 'victoria';
      this.t = 0;
      return;
    }
    this.construir();
  }
}
