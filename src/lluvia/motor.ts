import { SPRITES, SUELO_Y } from './recursos.ts';
import { DEF_AYUDA, PEDIDOS, RECURSOS, reglas, type Ayuda, type Recurso } from './reglas.ts';

// La simulación de Lluvia de recursos: sin nada de pantalla ni de red, para poder probarla sola.
// Las posiciones están en el lienzo de referencia de 1920 × 1080.

export const ANCHO = 1920;

export interface Carta {
  k: Recurso | 'ladron';
  x: number;
  y: number;
  vy: number;
  giro: number;
}

export type Fase = 'juego' | 'otraVez' | 'victoria';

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
  /** Posición del carro y a dónde va. */
  x = ANCHO / 2;
  destino = ANCHO / 2;
  /** Hacia dónde mira María: 1 derecha, -1 izquierda. */
  mira = 1;
  /** Segundos que le quedan a cada ayuda activa. */
  activa: Record<Ayuda, number> = { perro: 0, grande: 0, iman: 0 };
  mensaje = '';
  tMensaje = 0;
  /** Sacudida al robar el ladrón y brillo al construir. */
  sacudida = 0;
  construido = 0;
  private siguiente = 0.6;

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
    this.pedido = Math.floor(Math.random() * PEDIDOS.length);
    this.activa = { perro: 0, grande: 0, iman: 0 };
    this.siguiente = 0.6;
    this.avisar(this.intentos ? `¡Otra vez! Ahora con ${this.tiempo} segundos` : 'Coged lo que pide el pedido', 2.5);
  }

  get anchoCarro() {
    return SPRITES.carro.ancho * (this.activa.grande > 0 ? 1.7 : 1);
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

  /** La protagonista arrastra el dedo (dx en anchos de su pantalla, como en un trackpad). */
  mover(dx: number) {
    if (this.fase !== 'juego') return;
    this.destino += dx * ANCHO * reglas.sensibilidad;
    this.limitarDestino();
  }

  /** Teclado de la tele, para probar: -1, 0 o 1. */
  empujar(dir: number) {
    if (this.fase !== 'juego' || !dir) return;
    this.destino = this.x + dir * 120;
    this.limitarDestino();
  }

  private limitarDestino() {
    // Deja sitio a María, que va al lado del carro empujando.
    const m = this.anchoCarro / 2 + SPRITES.maria.ancho * 0.9;
    this.destino = Math.max(m, Math.min(ANCHO - m, this.destino));
  }

  /** Un ayudante usa su ayuda. */
  ayudar(a: Ayuda, quien: string) {
    if (this.fase !== 'juego') return;
    this.activa[a] = DEF_AYUDA[a].dura;
    if (a === 'perro') {
      const n = this.cartas.filter((c) => c.k === 'ladron').length;
      this.cartas = this.cartas.filter((c) => c.k !== 'ladron');
      this.avisar(n ? `¡Guau! El perro de ${quien} espanta ${n > 1 ? `a ${n} ladrones` : 'al ladrón'}` : `¡Guau! ${quien} saca al perro`);
    }
    if (a === 'grande') this.avisar(`${quien}: ¡carro grande!`);
    if (a === 'iman') this.avisar(`${quien}: ¡imán! Las cartas que sirven vienen solas`);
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
    if (this.fase === 'otraVez') {
      if (this.t > 3.5) { this.intentos++; this.reiniciar(); }
      return;
    }
    if (this.fase !== 'juego') return;
    for (const a of Object.keys(this.activa) as Ayuda[]) if (this.activa[a] > 0) this.activa[a] -= dt;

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
      const ladron = Math.random() < entre(reglas.ladron);
      this.cartas.push({
        k: ladron ? 'ladron' : RECURSOS[Math.floor(Math.random() * RECURSOS.length)],
        x: 100 + Math.random() * (ANCHO - 200),
        y: -SPRITES.madera.alto,
        vy: entre(reglas.caida) * (0.85 + Math.random() * 0.3),
        giro: (Math.random() - 0.5) * 0.5,
      });
    }

    const faltan = this.faltan(), medio = this.anchoCarro / 2, mitadCarta = SPRITES.madera.alto / 2;
    const quedan: Carta[] = [];
    for (const c of this.cartas) {
      c.y += c.vy * dt;
      if (this.activa.iman > 0 && c.k !== 'ladron' && faltan.includes(c.k))
        c.x += Math.max(-700 * dt, Math.min(700 * dt, this.x - c.x));
      const abajo = c.y + mitadCarta;
      if (abajo >= BOCA_Y && abajo < BOCA_Y + 60 && Math.abs(c.x - this.x) < medio + 30) {
        this.coger(c);
        continue;
      }
      if (c.y - mitadCarta < 1080) quedan.push(c);
    }
    this.cartas = quedan;
  }

  private coger(c: Carta) {
    if (c.k === 'ladron') {
      const n = Math.min(reglas.roba, this.mano.length);
      for (let i = 0; i < n; i++) this.mano.splice(Math.floor(Math.random() * this.mano.length), 1);
      this.sacudida = 0.5;
      this.avisar(n ? `¡El ladrón os roba ${n > 1 ? `${n} cartas` : '1 carta'}!` : 'El ladrón no encuentra nada que robar');
      return;
    }
    this.mano.push(c.k);
    if (this.mano.length > reglas.mano) {
      this.mano.shift();
      this.avisar('Carro lleno: se cae la carta más antigua', 1.4);
    }
    this.construir();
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
