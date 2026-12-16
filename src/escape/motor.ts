import {
  alResolver, aplicar, ESPERA_PISTAS, nuevaPartida, panelInicial, pistasTele, textoPista,
  type AccionPanel, type Panel, type Partida,
} from './acertijos.ts';
import { lucas, madre, movimientoMadre, seguimientoLucas } from './personajes.ts';
import { salas } from './salas.ts';
import { acelerarHacia, Seguidor } from './seguir.ts';
import { COLORES, type Color, type Cuerpo, type DefObjeto, type DefPersonaje, type DefSala, type EstadoMovil } from './tipos.ts';

// Estado y reglas del escape room. Solo lo simula la tele; los móviles mandan entradas.

const DIST_USAR = 1.4;
const NOMBRE_FICHA: Record<Color, string> = { roja: 'roja', azul: 'azul', verde: 'verde', amarilla: 'amarilla' };

function nuevoCuerpo(def: DefPersonaje, x: number, z: number): Cuerpo {
  return { def, x, z, vx: 0, vz: 0, dir: 'abajo', paso: 0 };
}

export class Motor {
  fase: EstadoMovil['fase'] = 'lobby';
  sala: DefSala = salas.roja;
  fichas = new Set<Color>();
  resueltos = new Set<string>();
  madre = nuevoCuerpo(madre, 0, 0);
  lucas = nuevoCuerpo(lucas, 0, 0);
  mensaje = '';
  private mensajeHasta = 0;
  /** Entrada de movimiento de la madre (-1..1). y > 0 es hacia el fondo. */
  entrada = { x: 0, y: 0 };
  /** 0..1: fundido a negro al cambiar de sala. */
  fundido = 0;
  private salaPendiente?: Color;
  private seguidor = new Seguidor(seguimientoLucas);
  t = 0;
  /** Panel de acertijo que tiene abierto la protagonista (y la tele enseña). */
  abierto?: string;
  /** Cuándo se cierra solo el panel después de resolverlo. */
  private cerrarEn = 0;
  paneles = new Map<string, Panel>();
  /** Números, órdenes y camino de esta partida (cambian en cada partida nueva). */
  partida: Partida = nuevaPartida();
  /** Casillas de la alfombra: si está levantada y los colores pisados bien hasta ahora. */
  alfombraLevantada = false;
  pisadas: string[] = [];
  private casillaAntes = -1;
  private casillaPisando = -1;
  private desdeCasilla = 0;
  /** Último avance (acertijo resuelto o sala nueva), para las pistas de la tele. */
  private ultimoAvance = 0;

  constructor() {
    this.entrarEn('roja');
  }

  entrarEn(id: Color) {
    this.sala = salas[id];
    const { x, z } = this.sala.inicio;
    Object.assign(this.madre, { x, z, vx: 0, vz: 0, dir: 'derecha' });
    Object.assign(this.lucas, { x: Math.max(0.4, x - 0.9), z: z - 0.3, vx: 0, vz: 0, dir: 'derecha' });
    this.seguidor.reiniciar();
    this.ultimoAvance = this.t;
    this.abierto = undefined;
    this.rumbo = undefined;
  }

  /** Cambio de sala con fundido. */
  irA(id: Color) {
    this.salaPendiente = id;
  }

  decir(texto: string, segundos = 3.5) {
    this.mensaje = texto;
    this.mensajeHasta = this.t + segundos;
  }

  empezar() {
    if (this.fase === 'juego') return;
    this.fase = 'juego';
    this.fichas.clear();
    this.resueltos.clear();
    this.reiniciarAcertijos();
    this.entrarEn('roja');
    this.decir('¡Encontrad la ficha roja para salir!');
  }

  /** Objeto más cercano a la madre con el que se puede hacer algo. */
  cerca(): DefObjeto | undefined {
    let mejor: DefObjeto | undefined, dMejor = DIST_USAR;
    for (const o of this.sala.objetos) {
      if (o.tipo === 'decorado') continue;
      const d = this.distancia(o);
      if (d < dMejor) { dMejor = d; mejor = o; }
    }
    return mejor;
  }

  /** Distancia de la madre al borde del objeto (no a su centro, para alcanzar los muebles grandes). */
  distancia(o: DefObjeto) {
    const dx = Math.max(0, Math.abs(this.madre.x - o.x) - o.ancho / 2);
    const dz = Math.max(0, Math.abs(this.madre.z - o.z) - (o.plano ? o.alto / 2 : 0.3));
    return Math.hypot(dx, dz);
  }

  /** Objetos que la madre alcanza desde donde está (se pueden tocar en el mini mapa). */
  alcanzables(): DefObjeto[] {
    return this.sala.objetos.filter((o) => o.tipo !== 'decorado' && this.distancia(o) < DIST_USAR);
  }

  // ---------- Mini mapa del móvil: tocar para ir o para usar ----------

  /** Destino al que va andando sola (al tocar el mini mapa) y, si es un objeto, cuál. */
  rumbo?: { x: number; z: number; objeto?: string };
  private atasco = { t: 0, x: 0, z: 0 };

  /** La protagonista toca un objeto en el mini mapa: si está cerca lo usa; si no, va hasta él. */
  tocarObjeto(id: string) {
    if (this.fase !== 'juego' || this.abierto || this.salaPendiente) return;
    const o = this.sala.objetos.find((x) => x.id === id);
    if (!o || o.tipo === 'decorado') return;
    if (this.distancia(o) < DIST_USAR) { this.rumbo = undefined; return this.usar(o); }
    // A los planos (alfombra, camino) se va al borde de delante; a los muebles, a ponerse delante.
    const z = o.plano ? o.z - o.alto / 2 - 0.35 : o.z - 0.8;
    this.empezarRumbo({ x: o.x, z, objeto: o.id });
  }

  /** La protagonista toca el suelo en el mini mapa: va andando hasta allí. */
  caminarA(x: number, z: number) {
    if (this.fase !== 'juego' || this.abierto || this.salaPendiente) return;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    this.empezarRumbo({ x, z });
  }

  private empezarRumbo(r: { x: number; z: number; objeto?: string }) {
    const m = this.madre.def.radio;
    this.rumbo = { ...r, x: Math.min(this.sala.ancho - m, Math.max(m, r.x)), z: Math.min(this.sala.fondoM - m, Math.max(m, r.z)) };
    this.atasco = { t: this.t, x: this.madre.x, z: this.madre.z };
  }

  /** Dirección hacia el rumbo (-1..1), o undefined si ya ha llegado o se ha atascado. */
  private seguirRumbo(): { x: number; y: number } | undefined {
    const r = this.rumbo;
    if (!r) return undefined;
    const o = r.objeto ? this.sala.objetos.find((x) => x.id === r.objeto) : undefined;
    if (o && this.distancia(o) < DIST_USAR * 0.7) { this.rumbo = undefined; this.usar(o); return undefined; }
    const dx = r.x - this.madre.x, dz = r.z - this.madre.z, d = Math.hypot(dx, dz);
    if (d < 0.12) { this.rumbo = undefined; if (o) this.usar(o); return undefined; }
    // Si en un segundo casi no avanza, es que algo se lo impide.
    if (this.t - this.atasco.t > 1) {
      if (Math.hypot(this.madre.x - this.atasco.x, this.madre.z - this.atasco.z) < 0.15) {
        this.rumbo = undefined;
        this.decir('Por ahí no se puede pasar', 2);
        return undefined;
      }
      this.atasco = { t: this.t, x: this.madre.x, z: this.madre.z };
    }
    const f = Math.min(1, d / 0.5) / d;
    return { x: dx * f, y: dz * f };
  }

  private faltan(o: DefObjeto) {
    return (o.requiere ?? []).filter((id) => !this.resueltos.has(id));
  }

  private nombreDe(id: string) {
    return this.sala.objetos.find((o) => o.id === id)?.nombre ?? id;
  }

  /** La madre usa lo que tiene delante. */
  usar(o = this.cerca()) {
    if (this.fase !== 'juego') return;
    if (!o) return this.decir('Aquí no hay nada');
    const faltan = this.faltan(o);
    switch (o.tipo) {
      case 'pista':
        return this.decir(`${o.emoji} ${textoPista(o.id, this.partida) ?? o.texto ?? o.nombre}`, 6);
      case 'acertijo':
        if (this.resueltos.has(o.id)) return this.decir(`${o.nombre}: ya está resuelto`);
        if (faltan.length) return this.decir(`${o.nombre}: primero, ${this.nombreDe(faltan[0]).toLowerCase()}`);
        if (o.id === 'roja-alfombra') {
          if (!this.alfombraLevantada) { this.alfombraLevantada = true; return this.decir('Debajo de la alfombra hay casillas de colores: hay que pisarlas en orden', 5); }
          return this.decir('Pisad las casillas de colores en el orden correcto', 4);
        }
        if (o.id === 'verde-camino') return this.decir('Cruzad pisando solo los cuadros verdes', 4);
        return this.abrir(o.id);
      case 'puerta': {
        const id = this.sala.id;
        if (!this.fichas.has(id)) return this.decir(`🔒 Hace falta la ficha ${NOMBRE_FICHA[id]}`);
        if (this.sala.siguiente) this.irA(this.sala.siguiente);
        return;
      }
      case 'tablero': {
        const faltanFichas = COLORES.filter((c) => !this.fichas.has(c));
        if (faltanFichas.length) return this.decir(`Faltan fichas: ${faltanFichas.join(', ')}`);
        return this.abrir('tablero');
      }
    }
  }

  private abrir(id: string) {
    if (!this.paneles.has(id)) {
      const p = panelInicial(id, this.partida);
      if (!p) return;
      this.paneles.set(id, p);
    }
    this.abierto = id;
    this.cerrarEn = 0;
  }

  /** La protagonista cierra el panel del acertijo. */
  cerrar() {
    this.abierto = undefined;
  }

  /** La protagonista toca algo en el panel del acertijo abierto. */
  accion(ac: AccionPanel) {
    const id = this.abierto, p = id && this.paneles.get(id);
    if (!id || !p || this.fase !== 'juego' || this.cerrarEn) return;
    if (aplicar(id, p, ac, [...this.fichas], this.partida)) {
      this.resolverAcertijo(id);
      // El panel se queda un momento enseñando que está resuelto.
      this.cerrarEn = this.t + (id === 'amarilla-rascar' ? 4 : 1.6);
    } else if (p.tipo === 'secuencia' && ac.a === 'numero' && !p.entrada.length) this.decir('Clac… la caja vuelve a empezar', 2);
  }

  private resolverAcertijo(id: string) {
    if (this.resueltos.has(id)) return;
    this.resueltos.add(id);
    this.ultimoAvance = this.t;
    if (id === 'tablero') {
      this.fase = 'victoria';
      return this.decir('🏆 ¡Las 4 fichas en su casa!', 999);
    }
    const o = this.sala.objetos.find((x) => x.id === id);
    if (o?.da) {
      this.fichas.add(o.da);
      this.decir(`✨ ¡Ficha ${NOMBRE_FICHA[o.da]} conseguida! Ve a la puerta.`, 5);
    } else this.decir(alResolver(id, this.partida) ?? `✔ ${o?.nombre ?? id}: resuelto`, 5);
  }

  /** Botón de prueba: da por resuelto el acertijo que hay delante (o el panel abierto). */
  resolver() {
    if (this.fase !== 'juego') return;
    if (this.abierto) { this.resolverAcertijo(this.abierto); this.abierto = undefined; return; }
    const o = this.cerca();
    if (!o || (o.tipo !== 'acertijo' && o.tipo !== 'tablero') || this.resueltos.has(o.id) || this.faltan(o).length) return;
    if (o.tipo === 'tablero' && this.fichas.size < 4) return;
    if (o.id === 'roja-alfombra') this.alfombraLevantada = true;
    this.resolverAcertijo(o.id);
  }

  private reiniciarAcertijos() {
    this.partida = nuevaPartida();
    this.paneles.clear();
    this.abierto = undefined;
    this.alfombraLevantada = false;
    this.pisadas = [];
    this.casillaAntes = -1;
  }

  /** Pista general para la tele si llevan un rato sin avanzar. */
  pistaTele(): string | undefined {
    if (this.fase !== 'juego') return undefined;
    const pendiente = this.sala.objetos.find((o) =>
      (o.tipo === 'acertijo' || o.tipo === 'tablero') && !this.resueltos.has(o.id) && !this.faltan(o).length &&
      (o.tipo !== 'tablero' || this.fichas.size === 4));
    const pistas = pendiente && pistasTele(pendiente.id, this.partida);
    if (!pistas) return undefined;
    const quieto = this.t - this.ultimoAvance;
    if (quieto > ESPERA_PISTAS[1]) return pistas[1];
    if (quieto > ESPERA_PISTAS[0]) return pistas[0];
    return undefined;
  }

  // ---------- Acertijos de suelo ----------

  /** Casillas de la alfombra (2 × 2): se pisan en el orden de los cuadros. */
  private pisarAlfombra() {
    const o = this.sala.objetos.find((x) => x.id === 'roja-alfombra');
    if (!o || !this.alfombraLevantada || this.resueltos.has(o.id)) return;
    const { x, z } = this.madre;
    const dentro = Math.abs(x - o.x) < o.ancho / 2 && Math.abs(z - o.z) < o.alto / 2;
    const casilla = dentro ? (z > o.z ? 2 : 0) + (x > o.x ? 1 : 0) : -1;
    // Una casilla cuenta como pisada si se queda en ella un momento: al cruzar otra de paso, no.
    if (casilla !== this.casillaPisando) { this.casillaPisando = casilla; this.desdeCasilla = this.t; return; }
    if (casilla < 0 || casilla === this.casillaAntes || this.t - this.desdeCasilla < 0.3) return;
    this.casillaAntes = casilla;
    const color = this.partida.casillas[casilla], orden = this.partida.cuadros;
    if (color === orden[this.pisadas.length]) {
      this.pisadas.push(color);
      if (this.pisadas.length === orden.length) this.resolverAcertijo(o.id);
    } else if (this.pisadas.length && color !== this.pisadas[this.pisadas.length - 1]) {
      this.pisadas = color === orden[0] ? [color] : [];
      this.decir('Clac… las casillas se apagan. Vuelta a empezar', 2.5);
    }
  }

  /** Camino verde (3 columnas × 5 filas): fuera de los cuadros verdes hay agua. */
  private pisarCamino() {
    const o = this.sala.objetos.find((x) => x.id === 'verde-camino');
    if (!o || this.resueltos.has(o.id)) return;
    const cel = celdaCamino(o, this.madre.x, this.madre.z), camino = this.partida.camino;
    if (!cel) return;
    const abierto = this.resueltos.has('verde-puzle');
    if (abierto && camino[cel.fila] === cel.col) {
      if (cel.fila === camino.length - 1) this.resolverAcertijo(o.id);
      return;
    }
    // ¡Al agua! Vuelta al principio del camino.
    const z = o.z - o.alto / 2 - 0.6;
    Object.assign(this.madre, { x: o.x - o.ancho / 3, z, vx: 0, vz: 0 });
    Object.assign(this.lucas, { x: o.x - o.ancho / 3 - 0.8, z: z - 0.2, vx: 0, vz: 0 });
    this.seguidor.reiniciar();
    this.decir(abierto ? '¡Plof! Al agua. Solo se pisan los cuadros verdes' : '¡Plof! Es agua: hace falta un camino para cruzar', 3);
  }

  /** Atajo de prueba: salta a una sala con las fichas de las anteriores. */
  saltarA(id: Color) {
    this.fase = 'juego';
    const i = COLORES.indexOf(id);
    this.reiniciarAcertijos();
    this.fichas = new Set(COLORES.slice(0, i));
    this.resueltos = new Set(
      COLORES.slice(0, i).flatMap((c) => salas[c].objetos.filter((o) => o.tipo === 'acertijo').map((o) => o.id)),
    );
    this.irA(id);
  }

  actualizar(dt: number) {
    this.t += dt;
    if (this.t > this.mensajeHasta) this.mensaje = '';

    // Fundido al cambiar de sala: a negro, cambiar, volver.
    if (this.salaPendiente) {
      this.fundido = Math.min(1, this.fundido + dt * 3);
      if (this.fundido >= 1) {
        this.entrarEn(this.salaPendiente);
        this.salaPendiente = undefined;
        this.decir(`${this.sala.nombre} · ${this.sala.ambiente}`);
      }
    } else this.fundido = Math.max(0, this.fundido - dt * 3);

    if (this.cerrarEn && this.t > this.cerrarEn) { this.cerrarEn = 0; this.abierto = undefined; }
    const quieta = this.fase !== 'juego' || this.salaPendiente !== undefined || this.abierto !== undefined;
    // El joystick manda; si no se toca, sigue el rumbo del mini mapa.
    if (this.entrada.x || this.entrada.y || quieta) this.rumbo = undefined;
    let { x: ix, y: iy } = quieta ? { x: 0, y: 0 } : (this.seguirRumbo() ?? this.entrada);
    const n = Math.hypot(ix, iy);
    if (n > 1) { ix /= n; iy /= n; }
    acelerarHacia(this.madre, ix * movimientoMadre.velMax, iy * movimientoMadre.velMax, movimientoMadre.aceleracion, dt);
    this.seguidor.actualizar(dt, this.t, this.madre, this.lucas);

    for (const c of [this.madre, this.lucas]) this.mover(c, dt);
    if (this.fase === 'juego' && !this.salaPendiente) {
      if (this.sala.id === 'roja') this.pisarAlfombra();
      if (this.sala.id === 'verde') this.pisarCamino();
    }
  }

  private mover(c: Cuerpo, dt: number) {
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    const r = c.def.radio, s = this.sala;
    // Choques con muebles sólidos (círculo contra caja).
    for (const o of s.objetos) {
      if (!o.solido) continue;
      const hx = o.ancho / 2 + r, hz = 0.35 + r;
      const dx = c.x - o.x, dz = c.z - o.z;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const px = hx - Math.abs(dx), pz = hz - Math.abs(dz);
        if (px < pz) { c.x += Math.sign(dx || 1) * px; c.vx = 0; } else { c.z += Math.sign(dz || 1) * pz; c.vz = 0; }
      }
    }
    c.x = Math.min(s.ancho - r, Math.max(r, c.x));
    c.z = Math.min(s.fondoM - r, Math.max(r, c.z));

    const v = Math.hypot(c.vx, c.vz);
    if (v > 0.15) {
      c.paso += dt * Math.min(1.5, v / 2);
      c.dir = Math.abs(c.vx) > Math.abs(c.vz) ? (c.vx > 0 ? 'derecha' : 'izquierda') : c.vz > 0 ? 'arriba' : 'abajo';
    } else c.paso = 0;
  }

  /** Lo que ven los móviles. */
  estadoMovil(): EstadoMovil {
    const o = this.cerca();
    return {
      fase: this.fase,
      sala: this.sala.id,
      salaNombre: this.sala.nombre,
      color: this.sala.color,
      fichas: COLORES.filter((c) => this.fichas.has(c)),
      cerca: o && {
        nombre: o.nombre,
        tipo: o.tipo,
        resoluble: o.tipo === 'acertijo' && !this.resueltos.has(o.id) && !this.faltan(o).length,
      },
      mensaje: this.mensaje,
      abierto: this.abierto ? {
        id: this.abierto,
        nombre: this.nombreDe(this.abierto),
        panel: this.paneles.get(this.abierto)!,
        resuelto: this.resueltos.has(this.abierto),
        secuencia: this.abierto === 'amarilla-rascar' ? this.partida.secuencia : undefined,
      } : undefined,
      pista: this.pistaTele(),
      mapa: {
        m: [redondear(this.madre.x), redondear(this.madre.z)],
        l: [redondear(this.lucas.x), redondear(this.lucas.z)],
        resueltos: [...this.resueltos],
        cercanos: this.alcanzables().map((o) => o.id),
        alfombra: this.sala.id === 'roja' && this.alfombraLevantada ? this.partida.casillas : undefined,
        pisadas: this.pisadas.length ? [...this.pisadas] : undefined,
        camino: this.sala.id === 'verde' && this.resueltos.has('verde-puzle') ? this.partida.camino : undefined,
      },
    };
  }
}

const FILAS_CAMINO = 5;
const redondear = (v: number) => Math.round(v * 10) / 10;

/** Celda del camino verde en la que está un punto (fila 0 = la de delante), o undefined. */
export function celdaCamino(o: DefObjeto, x: number, z: number) {
  const x0 = o.x - o.ancho / 2, z0 = o.z - o.alto / 2;
  if (x < x0 || x >= x0 + o.ancho || z < z0 || z >= z0 + o.alto) return undefined;
  return { col: Math.floor(((x - x0) / o.ancho) * 3), fila: Math.floor(((z - z0) / o.alto) * FILAS_CAMINO) };
}
