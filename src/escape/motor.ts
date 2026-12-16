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
  /** Se añade al mensaje de victoria (por ejemplo, la página del cómic donde se sigue). */
  textoFinal = '';

  constructor() {
    this.entrarEn('roja');
  }

  entrarEn(id: Color) {
    this.sala = salas[id];
    const { x, z } = this.sala.inicio;
    Object.assign(this.madre, { x, z, vx: 0, vz: 0, dir: 'derecha' });
    Object.assign(this.lucas, { x: Math.max(0.4, x - 0.9), z: z - 0.3, vx: 0, vz: 0, dir: 'derecha' });
    this.seguidor.reiniciar();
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
    this.entrarEn('roja');
    this.decir('¡Encontrad la ficha roja para salir!');
  }

  /** Objeto más cercano a la madre con el que se puede hacer algo. */
  cerca(): DefObjeto | undefined {
    let mejor: DefObjeto | undefined, dMejor = DIST_USAR;
    for (const o of this.sala.objetos) {
      if (o.tipo === 'decorado') continue;
      // Distancia al borde del objeto, no a su centro, para que los muebles grandes se alcancen.
      const dx = Math.max(0, Math.abs(this.madre.x - o.x) - o.ancho / 2);
      const dz = Math.max(0, Math.abs(this.madre.z - o.z) - (o.plano ? o.alto / 2 : 0.3));
      const d = Math.hypot(dx, dz);
      if (d < dMejor) { dMejor = d; mejor = o; }
    }
    return mejor;
  }

  private faltan(o: DefObjeto) {
    return (o.requiere ?? []).filter((id) => !this.resueltos.has(id));
  }

  private nombreDe(id: string) {
    return this.sala.objetos.find((o) => o.id === id)?.nombre ?? id;
  }

  /** La madre usa lo que tiene delante. */
  usar() {
    if (this.fase !== 'juego') return;
    const o = this.cerca();
    if (!o) return this.decir('Aquí no hay nada');
    const faltan = this.faltan(o);
    switch (o.tipo) {
      case 'pista':
        return this.decir(`${o.emoji} ${o.texto ?? o.nombre}`, 5);
      case 'acertijo':
        if (this.resueltos.has(o.id)) return this.decir(`${o.nombre}: ya está resuelto`);
        if (faltan.length) return this.decir(`${o.nombre}: primero, ${this.nombreDe(faltan[0]).toLowerCase()}`);
        return this.decir(`${o.emoji} ${o.nombre}: acertijo pendiente. Pulsa «Resolver (prueba)».`, 5);
      case 'puerta': {
        const id = this.sala.id;
        if (!this.fichas.has(id)) return this.decir(`🔒 Hace falta la ficha ${NOMBRE_FICHA[id]}`);
        if (this.sala.siguiente) this.irA(this.sala.siguiente);
        return;
      }
      case 'tablero': {
        const faltanFichas = COLORES.filter((c) => !this.fichas.has(c));
        if (faltanFichas.length) return this.decir(`Faltan fichas: ${faltanFichas.join(', ')}`);
        this.fase = 'victoria';
        return this.decir(`🏆 ¡Habéis escapado! ${this.textoFinal}`.trim(), 999);
      }
    }
  }

  /** Botón de prueba: da por resuelto el acertijo que hay delante. */
  resolver() {
    if (this.fase !== 'juego') return;
    const o = this.cerca();
    if (!o || o.tipo !== 'acertijo' || this.resueltos.has(o.id) || this.faltan(o).length) return;
    this.resueltos.add(o.id);
    if (o.da) {
      this.fichas.add(o.da);
      this.decir(`✨ ¡Ficha ${NOMBRE_FICHA[o.da]} conseguida! Ve a la puerta.`, 4);
    } else this.decir(`✔ ${o.nombre}: resuelto`);
  }

  /** Atajo de prueba: salta a una sala con las fichas de las anteriores. */
  saltarA(id: Color) {
    this.fase = 'juego';
    const i = COLORES.indexOf(id);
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

    const quieta = this.fase !== 'juego' || this.salaPendiente !== undefined;
    let { x: ix, y: iy } = quieta ? { x: 0, y: 0 } : this.entrada;
    const n = Math.hypot(ix, iy);
    if (n > 1) { ix /= n; iy /= n; }
    acelerarHacia(this.madre, ix * movimientoMadre.velMax, iy * movimientoMadre.velMax, movimientoMadre.aceleracion, dt);
    this.seguidor.actualizar(dt, this.t, this.madre, this.lucas);

    for (const c of [this.madre, this.lucas]) this.mover(c, dt);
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
    };
  }
}
