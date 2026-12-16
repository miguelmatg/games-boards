import {
  AGUA, alResolver, aplicar, ESPERA_PISTAS, nuevaPartida, ordenAlfombra, panelInicial, panelPista, pistaOculta, pistasDe,
  significado, solucion,
  type AccionPanel, type Casilla, type Panel, type Partida,
} from './acertijos.ts';
import { lucas, madre, movimientoMadre, seguimientoLucas } from './personajes.ts';
import { salas } from './salas.ts';
import { acelerarHacia, Seguidor } from './seguir.ts';
import { COLORES, type Color, type Cuerpo, type DefObjeto, type DefPersonaje, type DefSala, type Direccion, type EstadoMovil } from './tipos.ts';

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
  /** Objetos ocultos encontrados, en el orden en que se encontraron (se reparten así entre los ayudantes). */
  encontrados: string[] = [];
  /** Lo avisa la tele, que sabe a quién le ha llegado. */
  alEncontrar?: (o: DefObjeto) => void;
  /** María dentro del agua verde: la casilla en la que está. Ahí se mueve con la cruceta. */
  enAgua?: Casilla;
  /** Casillas del camino que ya ha pisado en este intento (se ven iluminadas). */
  pisadasAgua: Casilla[] = [];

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
      // El agua ya cruzada no tapa a la puerta, que está al lado.
      if (o.id === 'verde-camino' && this.resueltos.has(o.id)) continue;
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
      case 'oculto':
        if (this.encontrados.includes(o.id)) return this.decir(`${o.emoji} Esto ya lo habéis encontrado`);
        if (!pistaOculta(o.id, this.partida)) return;
        this.encontrados.push(o.id);
        if (this.alEncontrar) this.alEncontrar(o);
        else this.decir('🔔 ¡Has encontrado algo!', 4);
        return;
      case 'pista':
        // Cuadros, dados…: se enseñan con imágenes en el móvil y en la tele.
        if (panelPista(o.id, this.partida)) return this.abrir(o.id);
        return this.decir(`${o.emoji} ${o.texto ?? o.nombre}`, 6);
      case 'acertijo':
        if (this.resueltos.has(o.id)) return this.decir(`${o.nombre}: ya está resuelto`);
        if (faltan.length) return this.decir(`${o.nombre}: primero, ${this.nombreDe(faltan[0]).toLowerCase()}`);
        if (o.id === 'roja-alfombra') {
          if (!this.alfombraLevantada) { this.alfombraLevantada = true; return this.decir('¡Hay algo debajo de la alfombra!', 4); }
          return this.decir('Casillas de colores…', 3);
        }
        if (o.id === 'verde-camino') return this.decir('Mucha agua…', 3);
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
      const p = panelInicial(id, this.partida) ?? panelPista(id, this.partida);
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
    this.pistaMaster = undefined;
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
    this.encontrados = [];
    this.enAgua = undefined;
    this.pisadasAgua = [];
  }

  // ---------- Pistas y máster ----------

  /** Hay un máster conectado: entonces las pistas las da él, no la tele sola. */
  conMaster = false;
  /** Pista que ha mandado el máster a la tele, y hasta cuándo se ve. */
  private pistaMaster?: { texto: string; hasta: number };

  /** El acertijo en el que están ahora (el primero de la sala que se puede hacer y no está hecho). */
  pendiente(): DefObjeto | undefined {
    return this.sala.objetos.find((o) => this.estadoDe(o) === 'pendiente');
  }

  private estadoDe(o: DefObjeto): 'hecho' | 'bloqueado' | 'pendiente' {
    if (this.resueltos.has(o.id)) return 'hecho';
    if (this.faltan(o).length || (o.tipo === 'tablero' && this.fichas.size < 4)) return 'bloqueado';
    return 'pendiente';
  }

  /** La pista que se ve en la tele: la del máster o, sin máster, una sola si pasa mucho rato. */
  pistaTele(): string | undefined {
    if (this.fase !== 'juego') return undefined;
    if (this.pistaMaster && this.t < this.pistaMaster.hasta) return this.pistaMaster.texto;
    if (this.conMaster) return undefined;
    const pendiente = this.pendiente(), pistas = pendiente ? pistasDe(pendiente.id, this.partida) : [];
    const quieto = this.t - this.ultimoAvance;
    if (quieto > ESPERA_PISTAS[1]) return pistas[1];
    if (quieto > ESPERA_PISTAS[0]) return pistas[0];
    return undefined;
  }

  /** El máster enseña una pista (o un mensaje suyo) en la tele un rato. */
  darPista(texto: string, segundos = 45) {
    this.pistaMaster = { texto: texto.slice(0, 200), hasta: this.t + segundos };
  }

  quitarPista() {
    this.pistaMaster = undefined;
  }

  /** El máster da por resuelto un acertijo de la sala. */
  resolverMaster(id: string) {
    const o = this.sala.objetos.find((x) => x.id === id);
    if (!o || this.fase !== 'juego' || this.resueltos.has(id) || (o.tipo !== 'acertijo' && o.tipo !== 'tablero')) return;
    if (id === 'roja-alfombra') this.alfombraLevantada = true;
    if (this.abierto === id) this.abierto = undefined;
    if (id === 'verde-camino') return this.salirDelAgua(1);
    this.resolverAcertijo(id);
  }

  /** El máster vuelve a empezar la partida (con números nuevos). */
  reiniciar() {
    this.fase = 'lobby';
    this.pistaMaster = undefined;
    this.empezar();
  }

  /** Lo que ve el máster: la sala, cada acertijo con su estado, su solución y sus pistas. */
  admin() {
    return {
      sala: this.sala.id,
      salaNombre: this.sala.nombre,
      fase: this.fase,
      fichas: COLORES.filter((c) => this.fichas.has(c)),
      /** Segundos sin avanzar. */
      quieto: Math.floor(this.t - this.ultimoAvance),
      pista: this.pistaTele(),
      abierto: this.abierto ? this.nombreDe(this.abierto) : undefined,
      acertijos: this.sala.objetos
        .filter((o) => o.tipo === 'acertijo' || o.tipo === 'tablero')
        .map((o) => ({ id: o.id, nombre: o.nombre, estado: this.estadoDe(o), solucion: solucion(o.id, this.partida), pistas: pistasDe(o.id, this.partida) })),
      ocultos: this.sala.objetos
        .filter((o) => o.tipo === 'oculto')
        .map((o) => ({ id: o.id, nombre: `${o.emoji} ${o.nombre}`, encontrado: this.encontrados.includes(o.id), significado: significado(o.id, this.partida) })),
    };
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
    const color = this.partida.casillas[casilla], orden = ordenAlfombra(this.partida);
    if (color === orden[this.pisadas.length]) {
      this.pisadas.push(color);
      if (this.pisadas.length === orden.length) this.resolverAcertijo(o.id);
    } else if (this.pisadas.length && color !== this.pisadas[this.pisadas.length - 1]) {
      this.pisadas = color === orden[0] ? [color] : [];
      this.decir('Clac… las casillas se apagan. Vuelta a empezar', 2.5);
    }
  }

  // ---------- Agua de la habitación verde ----------
  // Al meterse en el agua, María deja el joystick y va casilla a casilla con la cruceta
  // (sin diagonales). Fuera del camino, ¡plof!, vuelta a la orilla. Al otro lado está la puerta.

  private agua() {
    return this.sala.id === 'verde' ? this.sala.objetos.find((o) => o.id === 'verde-camino') : undefined;
  }

  /** Centro de una casilla del agua, en metros. */
  centroAgua(o: DefObjeto, k: Casilla) {
    const x0 = o.x - o.ancho / 2, z0 = o.z - o.alto / 2;
    return { x: x0 + ((k.c + 0.5) * o.ancho) / AGUA.columnas, z: z0 + ((k.f + 0.5) * o.alto) / AGUA.carriles };
  }

  private enCamino = (k: Casilla) => this.partida.camino.some((x) => x.c === k.c && x.f === k.f);

  /** María ha llegado andando al borde del agua: entra en la casilla de ese lado. */
  private entrarAgua() {
    const o = this.agua();
    if (!o || this.enAgua || this.fase !== 'juego') return;
    const { x, z } = this.madre;
    if (Math.abs(x - o.x) > o.ancho / 2 || Math.abs(z - o.z) > o.alto / 2) return;
    // Lo que quedara del joystick no sigue empujando al salir.
    this.entrada = { x: 0, y: 0 };
    const f = Math.min(AGUA.carriles - 1, Math.max(0, Math.floor(((z - (o.z - o.alto / 2)) / o.alto) * AGUA.carriles)));
    const k = { c: x < o.x ? 0 : AGUA.columnas - 1, f };
    // Desde la orilla de la puerta no se cae: si ahí no hay nenúfar, no deja entrar.
    if (k.c > 0 && !this.enCamino(k)) {
      Object.assign(this.madre, { x: o.x + o.ancho / 2 + 0.3, vx: 0, vz: 0 });
      this.decir('Ahí no hay nenúfar', 2);
      return;
    }
    this.pisar(k);
  }

  private pisar(k: Casilla) {
    if (!this.enCamino(k)) return this.caer();
    this.enAgua = k;
    if (!this.pisadasAgua.some((x) => x.c === k.c && x.f === k.f)) this.pisadasAgua.push(k);
  }

  /** Un toque en la cruceta: una casilla arriba (hacia el fondo), abajo, a la izquierda o a la derecha. */
  paso(d: Direccion) {
    const o = this.agua(), k = this.enAgua;
    if (!o || !k || this.fase !== 'juego') return;
    // Hasta que no llega a la casilla, no da otro paso.
    const c = this.centroAgua(o, k);
    if (Math.hypot(this.madre.x - c.x, this.madre.z - c.z) > 0.12) return;
    const sig = { c: k.c + (d === 'derecha' ? 1 : d === 'izquierda' ? -1 : 0), f: k.f + (d === 'arriba' ? 1 : d === 'abajo' ? -1 : 0) };
    if (sig.f < 0 || sig.f >= AGUA.carriles) return;
    if (sig.c >= AGUA.columnas) return this.salirDelAgua(1);
    if (sig.c < 0) return this.salirDelAgua(-1);
    this.pisar(sig);
  }

  /** Sale del agua a la orilla de la puerta (1) o a la de entrada (-1). */
  private salirDelAgua(lado: 1 | -1) {
    const o = this.agua();
    if (!o) return;
    const z = this.enAgua ? this.centroAgua(o, this.enAgua).z
      : lado === 1 ? this.centroAgua(o, { c: 0, f: AGUA.carrilPuerta }).z : this.madre.z;
    const x = o.x + lado * (o.ancho / 2 + 0.38);
    Object.assign(this.madre, { x, z, vx: 0, vz: 0 });
    Object.assign(this.lucas, { x: x + lado * 0.05, z: Math.max(0.3, z - 0.7), vx: 0, vz: 0 });
    this.seguidor.reiniciar();
    this.entrada = { x: 0, y: 0 };
    this.enAgua = undefined;
    this.pisadasAgua = [];
    if (lado === 1 && !this.resueltos.has(o.id)) this.resolverAcertijo(o.id);
  }

  /** ¡Plof! Fuera del camino: vuelta a la orilla de entrada. */
  private caer() {
    const o = this.agua();
    if (!o) return;
    const z = Math.min(o.z + o.alto / 2 - 0.4, Math.max(o.z - o.alto / 2 + 0.4, this.madre.z));
    const x = o.x - o.ancho / 2 - 0.5;
    Object.assign(this.madre, { x, z, vx: 0, vz: 0, dir: 'izquierda' });
    Object.assign(this.lucas, { x: x - 0.8, z: Math.max(0.3, z - 0.3), vx: 0, vz: 0 });
    this.seguidor.reiniciar();
    this.entrada = { x: 0, y: 0 };
    this.enAgua = undefined;
    this.pisadasAgua = [];
    this.decir('¡Plof! Al agua', 3);
  }

  /** En el agua, María va sola al centro de su casilla; Lucas espera en la orilla. */
  private moverEnAgua(o: DefObjeto, dt: number) {
    const c = this.centroAgua(o, this.enAgua!), dx = c.x - this.madre.x, dz = c.z - this.madre.z, d = Math.hypot(dx, dz);
    const v = d < 0.01 ? 0 : Math.min(2.6, d / dt);
    this.madre.vx = d ? (dx / d) * v : 0;
    this.madre.vz = d ? (dz / d) * v : 0;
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
    let { x: ix, y: iy } = quieta ? { x: 0, y: 0 } : this.entrada;
    const n = Math.hypot(ix, iy);
    if (n > 1) { ix /= n; iy /= n; }
    const agua = this.agua();
    if (this.enAgua && agua) this.moverEnAgua(agua, dt);
    else acelerarHacia(this.madre, ix * movimientoMadre.velMax, iy * movimientoMadre.velMax, movimientoMadre.aceleracion, dt);
    this.seguidor.actualizar(dt, this.t, this.madre, this.lucas);

    for (const c of [this.madre, this.lucas]) this.mover(c, dt);
    // Lucas no se mete en el agua: espera en la orilla.
    if (agua && Math.abs(this.lucas.x - agua.x) < agua.ancho / 2 + this.lucas.def.radio && Math.abs(this.lucas.z - agua.z) < agua.alto / 2) {
      this.lucas.x = this.lucas.x < agua.x ? agua.x - agua.ancho / 2 - this.lucas.def.radio : agua.x + agua.ancho / 2 + this.lucas.def.radio;
      this.lucas.vx = 0;
    }
    if (this.fase === 'juego' && !this.salaPendiente) {
      if (this.sala.id === 'roja') this.pisarAlfombra();
      if (this.sala.id === 'verde') this.entrarAgua();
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
      resoluble: !!o && o.tipo === 'acertijo' && !this.resueltos.has(o.id) && !this.faltan(o).length,
      cruceta: !!this.enAgua,
      mensaje: this.mensaje,
      abierto: this.abierto ? {
        id: this.abierto,
        nombre: this.nombreDe(this.abierto),
        panel: this.paneles.get(this.abierto)!,
        resuelto: this.resueltos.has(this.abierto),
        secuencia: this.abierto === 'amarilla-rascar' ? this.partida.secuencia : undefined,
      } : undefined,
      pista: this.pistaTele(),
    };
  }
}
