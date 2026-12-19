import { ALTO, ANCHO, crearNivel, fisica, MUNECO, NIVELES, T, type Bloque, type Nivel } from './niveles.ts';

// Motor de «Juntos hasta la puerta»: plataformas cooperativo. Cada jugador mueve su muñeco
// (María la protagonista, Lucas el primer ayudante y los demás, el suyo). Los muñecos chocan
// entre sí, así que se suben unos encima de otros. Los niveles se construyen según cuántos son,
// para que hagan falta todos. Solo María coge la llave; con la puerta abierta, el nivel se pasa
// cuando han entrado todos.

export type Tipo = 'maria' | 'lucas' | 'otro';

export interface Caja { x: number; y: number; w: number; h: number }

export interface Muneco extends Caja {
  /** Quién lo mueve: 'maria', 'lucas' o el id del ayudante. */
  clave: string;
  nombre: string;
  tipo: Tipo;
  /** Solo los otros: índice de OTROS. */
  aspecto: number;
  vy: number;
  mira: 1 | -1;
  dentro: boolean;
  /** Segundos que le quedan mareado (por un dado) y sin poder recibir otro. */
  mareo: number; inv: number;
  /** Segundos en el aire (0 en el suelo) y salto pulsado que aún vale. */
  aire: number; salto: number;
  dx: number;
  sobre: Caja | null;
  anda: boolean;
  dir: -1 | 0 | 1;
  /** Dónde vuelve si cae al agua. */
  sale: number;
}

interface Boton extends Caja { pisado: boolean; cambia: boolean }
export interface Efecto { x: number; y: number; t: number; texto: string }

const choca = (a: Caja, b: Caja) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const esMuneco = (c: Caja | null): c is Muneco => !!c && 'clave' in c;

export interface Entra { clave: string; nombre: string; tipo: Tipo; aspecto?: number }

export class Motor {
  n = 0;
  /** Para cuántos muñecos está hecho el nivel. */
  hechoPara = 0;
  nivel!: Nivel;
  fase: 'juego' | 'superado' | 'victoria' = 'juego';
  /** Segundos desde que empezó el nivel (o desde que se superó). */
  t = 0;
  reloj = 0;
  msg = ''; msgT = 0;
  munecos: Muneco[] = [];
  botones: Boton[] = [];
  /** Botones azules y si el puente está puesto (alguien pisa alguno). */
  azules: Boton[] = [];
  pasarela = false;
  reja = false; abierta = false; puente = false;
  llave!: Caja & { vy: number; lleva: Muneco | null; hx: number; hy: number };
  puerta!: Caja;
  fardo: (Caja & { vy: number; cae: boolean }) | null = null;
  fardoDx = 0; pesa = 0; empujan = 0;
  /**
   * La protagonista juega sola y mueve a María o a Lucas, uno cada vez: lo que pide moverse a la
   * vez (empujar el fardo) basta con uno.
   */
  solo = false;
    /** Báscula: cuántos hay encima. */
  bascula: (Caja & { n: number }) | null = null;
  /** Ascensor (eje y) o balsa (eje x): `abajo` y `arriba` son dónde empieza y dónde acaba. */
  ascensor: (Caja & { eje: 'x' | 'y'; abajo: number; arriba: number; n: number; va: 'abajo' | 'arriba' }) | null = null;
  mx = 400; my = 92;
  efectos: Efecto[] = [];
  private dichos = new Set<string>();
  private quienes: Entra[] = [];

  constructor(n = 0, quienes: Entra[] = []) { this.quienes = quienes; this.cargar(n); }

  decir(m: string, s = 2.5) { this.msg = m; this.msgT = s; }

  /** Empieza el nivel n hecho para los que juegan ahora. */
  cargar(n: number) {
    this.n = n;
    this.hechoPara = Math.max(2, this.quienes.length);
    const N = (this.nivel = crearNivel(n, this.hechoPara));
    this.fase = 'juego'; this.t = 0; this.msgT = 0;
    this.reja = this.abierta = this.puente = this.pasarela = false;
    this.efectos = [];
    this.dichos.clear();
    this.llave = { x: N.llave.x, y: N.llave.y, w: 20, h: 14, vy: 0, lleva: null, hx: N.llave.x, hy: N.llave.y };
    this.puerta = { x: N.puerta.x, y: N.puerta.y - 60, w: 40, h: 60 };
    const boton = (b: { x: number; y: number }) => ({ x: b.x, y: b.y - 7, w: 23, h: 7, pisado: false, cambia: false });
    this.botones = N.botones.map(boton);
    this.azules = (N.azules ?? []).map(boton);
    this.bascula = N.bascula ? { x: N.bascula.x, y: N.bascula.y - 1, w: N.bascula.w, h: 2, n: 0 } : null;
    this.fardo = N.fardo ? { x: N.fardo.x, y: N.fardo.y, w: 150, h: 50, vy: 0, cae: false } : null;
    const a = N.ascensor;
    this.ascensor = a ? { eje: a.eje, x: a.eje === 'x' ? a.abajo : a.x, y: a.eje === 'y' ? a.abajo : a.y, w: a.w, h: 14, abajo: a.abajo, arriba: a.arriba, n: 0, va: 'abajo' } : null;
    this.munecos = [];
    this.ponerMunecos(this.quienes);
    if (N.cuerda) this.decir('¡Estáis atados con una cuerda! Si uno cae, los demás lo sujetan', 5);
  }

  /**
   * Quién juega ahora. Los que llegan salen al principio y los que se van desaparecen. Si cambia
   * cuántos son, el nivel se vuelve a empezar hecho para ellos.
   */
  ponerMunecos(lista: Entra[]) {
    this.quienes = lista;
    if (this.fase === 'juego' && Math.max(2, lista.length) !== this.hechoPara) {
      this.cargar(this.n);
      this.decir(`Ahora sois ${lista.length}: el nivel empieza otra vez, hecho para todos`, 3.5);
      return;
    }
    this.munecos = this.munecos.filter((m) => lista.some((e) => e.clave === m.clave && e.tipo === m.tipo));
    lista.forEach((e, i) => {
      const viejo = this.muneco(e.clave);
      if (viejo) { viejo.nombre = e.nombre; viejo.aspecto = e.aspecto ?? -1; return; }
      const sale = this.nivel.salidas[Math.min(i, this.nivel.salidas.length - 1)];
      const m: Muneco = {
        clave: e.clave, nombre: e.nombre, tipo: e.tipo, aspecto: e.aspecto ?? -1, ...MUNECO, x: sale, y: this.nivel.sueloSalida - MUNECO.h,
        vy: 0, mira: 1, dentro: false, mareo: 0, inv: 0, aire: 0, salto: 0, dx: 0, sobre: null, anda: false, dir: 0, sale,
      };
      this.ponerDePie(m);
      this.munecos.push(m);
    });
  }

  /** Si sale encima de otro, se pone de pie sobre él. */
  private ponerDePie(p: Muneco) {
    for (let otra = true; otra;) {
      otra = false;
      for (const q of this.munecos) if (q !== p && !q.dentro && choca(p, q)) { p.y = q.y - p.h; otra = true; }
    }
  }

  muneco(clave: string) { return this.munecos.find((m) => m.clave === clave); }
  saltar(clave: string) { const m = this.muneco(clave); if (m) m.salto = fisica.colchonSalto; }
  reiniciar() { if (this.fase === 'juego') { this.cargar(this.n); this.decir('¡Otra vez desde el principio!'); } }
  fuera() { return this.munecos.filter((m) => !m.dentro); }

  // ---------- Choques ----------

  macizo(b: Bloque, mojado = false) {
    return b.k === 'suelo' || (b.k === 'reja' && !this.reja) || (b.k === 'puente' && this.pasarela) || (mojado && b.k === 'agua');
  }

  private golpes(r: Caja, yo: Caja | null): Caja[] {
    const out: Caja[] = [], mojado = yo === this.fardo || yo === this.llave;
    for (const b of this.nivel.bloques) if (this.macizo(b, mojado) && choca(r, b)) out.push(b);
    if (this.fardo && yo !== this.fardo && choca(r, this.fardo)) out.push(this.fardo);
    if (this.ascensor && yo !== this.ascensor && choca(r, this.ascensor)) out.push(this.ascensor);
    if (esMuneco(yo)) for (const q of this.munecos) if (q !== yo && !q.dentro && choca(r, q)) out.push(q);
    return out;
  }

  private mv(e: Caja, dx: number, dy: number): Caja | null {
    let golpe: Caja | null = null;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8));
    for (let i = 0; i < n && !golpe; i++) {
      if (dx) {
        e.x += dx / n;
        const hs = this.golpes(e, e);
        if (hs.length) { e.x = dx > 0 ? Math.min(...hs.map((h) => h.x)) - e.w : Math.max(...hs.map((h) => h.x + h.w)); golpe = hs[0]; }
      }
      if (dy) {
        e.y += dy / n;
        const hs = this.golpes(e, e);
        if (hs.length) { e.y = dy > 0 ? Math.min(...hs.map((h) => h.y)) - e.h : Math.max(...hs.map((h) => h.y + h.h)); golpe = hs[0]; }
      }
    }
    // Sin salirse por los lados.
    e.x = Math.max(0, Math.min(ANCHO - e.w, e.x));
    return golpe;
  }

  private dirDe(p: Muneco) { return p.mareo > 0 || p.dentro || this.fase !== 'juego' ? 0 : p.dir; }

  // ---------- Llave y caídas ----------

  private soltarLlave(p: Muneco, lanzar: boolean) {
    const K = this.llave;
    if (K.lleva !== p) return;
    K.lleva = null;
    if (lanzar) { K.vy = -260; K.x = Math.max(4, Math.min(ANCHO - 24, K.x - p.mira * 24)); }
    else { K.x = K.hx; K.y = K.hy; K.vy = 0; }
  }

  private volver(p: Muneco, por: string) {
    // Atados con la cuerda, si cae uno vuelven todos.
    if (this.nivel.cuerda) {
      for (const q of this.fuera()) if (q !== p) { this.soltarLlave(q, false); q.x = q.sale; q.y = this.nivel.sueloSalida - q.h; q.vy = 0; q.inv = 1.5; }
      por = `¡${p.nombre} se ha caído! Atados, volvéis todos al principio`;
    }
    this.soltarLlave(p, false);
    p.x = p.sale; p.y = this.nivel.sueloSalida - p.h; p.vy = 0; p.inv = 1.5; p.mareo = 0;
    this.ponerDePie(p);
    this.decir(por, 3);
  }

  private una(clave: string, m: string, s = 3) {
    if (this.dichos.has(clave)) return;
    this.dichos.add(clave);
    this.decir(m, s);
  }

  // ---------- Partes que se mueven ----------

  /** Los que están encima de algo, también los que están de pie sobre otro que está encima. */
  private encima(c: Caja) {
    const R = new Set<Muneco>();
    for (let crece = true; crece;) {
      crece = false;
      for (const p of this.munecos) {
        if (p.dentro || R.has(p)) continue;
        const pies = { x: p.x, y: p.y + p.h, w: p.w, h: 1 };
        if (choca(pies, c) || [...R].some((q) => choca(pies, q))) { R.add(p); crece = true; }
      }
    }
    return R;
  }

  private moverAscensor(dt: number) {
    const A = this.ascensor;
    if (!A) return;
    const R = this.encima(A);
    A.n = R.size;
    const todos = this.fuera().length, X = A.eje === 'x';
    // Alguien espera donde empieza: abajo del ascensor o en la orilla de la balsa.
    const espera = (p: Muneco) => X ? p.x + p.w / 2 < (A.abajo + A.arriba + A.w) / 2 : p.y + p.h > A.arriba + 60;
    const abajo = this.munecos.some((p) => !p.dentro && !R.has(p) && espera(p));
    if (todos && R.size >= todos) A.va = 'arriba';
    else if (R.size === 0 && abajo) A.va = 'abajo';
    const meta = A.va === 'arriba' ? A.arriba : A.abajo, ahora = X ? A.x : A.y;
    let d = Math.max(-95 * dt, Math.min(95 * dt, meta - ahora));
    // No aplasta a nadie que no vaya encima.
    const tras = X ? { x: A.x + d, y: A.y, w: A.w, h: A.h } : { x: A.x, y: A.y + d, w: A.w, h: A.h };
    if ((X || d > 0) && this.munecos.some((p) => !p.dentro && !R.has(p) && choca(tras, p))) d = 0;
    if (d) {
      if (X) { A.x += d; for (const p of R) p.x += d; } else { A.y += d; for (const p of R) p.y += d; }
    }
    if (A.va === 'arriba' && Math.abs(ahora + d - A.arriba) < 0.5) this.una('arriba', X ? '¡Al otro lado del río!' : '¡Arriba! La puerta está a la derecha', 2.5);
  }

  private moverFardo(dt: number) {
    const B = this.fardo;
    this.fardoDx = 0;
    if (!B) return;
    if (!this.golpes({ x: B.x + 4, y: B.y + B.h, w: B.w - 8, h: 1 }, B).length) {
      // Al empezar a caer se ajusta a la casilla, para que entre justo en el hueco del agua.
      if (!B.cae) { B.cae = true; B.x = Math.round(B.x / T) * T; }
      B.vy = Math.min(900, B.vy + fisica.gravedad * dt);
      if (this.mv(B, 0, B.vy * dt)) {
        B.vy = 0; B.cae = false;
        if (!this.puente && B.y > 340) {
          this.puente = true;
          this.efectos.push({ x: B.x + B.w / 2, y: B.y, t: 0, texto: '¡CHOF!' });
          this.decir('¡El fardo flota! Ya podéis cruzar por encima', 3);
        }
      }
      return;
    }
    this.empujan = 0;
    for (const d of [1, -1] as const) {
      const pegado = (q: Muneco, s: Caja) => this.dirDe(q) === d && q.y < s.y + s.h && q.y + q.h > s.y + 2 &&
        Math.abs(d > 0 ? q.x + q.w - s.x : s.x + s.w - q.x) < 2;
      const grupo = new Set(this.munecos.filter((p) => !p.dentro && p.aire < 0.1 && pegado(p, B)));
      for (let crece = grupo.size > 0; crece;) {
        crece = false;
        for (const q of this.munecos) if (!q.dentro && !grupo.has(q) && q.aire < 0.1 && [...grupo].some((s) => pegado(q, s))) { grupo.add(q); crece = true; }
      }
      // Solo se mueve si empujan todos (jugando sola, basta con uno: no puede mover a dos a la vez).
      if (grupo.size >= this.empujanFalta()) {
        const x0 = B.x;
        this.mv(B, d * fisica.paso * 0.55 * dt, 0);
        this.fardoDx = B.x - x0;
      } else if (grupo.size) { this.pesa = 0.5; this.empujan = grupo.size; }
    }
  }

  /** Cuántos tienen que empujar el fardo a la vez. */
  empujanFalta() { return this.solo ? 1 : this.fuera().length; }

  private moverMuneco(p: Muneco, dt: number) {
    if (p.dentro) return;
    p.mareo = Math.max(0, p.mareo - dt); p.inv = Math.max(0, p.inv - dt); p.salto = Math.max(0, p.salto - dt);
    // Si algo macizo le ha aparecido encima, se le sube.
    const dentroDe = this.golpes(p, p).filter((h) => !esMuneco(h));
    if (dentroDe.length) p.y = Math.min(...dentroDe.map((h) => h.y)) - p.h;
    const x0 = p.x;
    // Lo que lleva debajo lo arrastra: otro muñeco que anda o el fardo.
    if (esMuneco(p.sobre) && p.sobre.dx) this.mv(p, p.sobre.dx, 0);
    if (p.sobre === this.fardo && this.fardoDx) this.mv(p, this.fardoDx, 0);
    const d = this.dirDe(p);
    if (d) p.mira = d;
    p.anda = !!d;
    if (d) this.mv(p, d * fisica.paso * dt, 0);
    if (p.salto > 0 && p.aire < fisica.coyote && p.mareo <= 0) { p.vy = -fisica.salto; p.salto = 0; p.aire = 1; }
    p.vy = Math.min(900, p.vy + fisica.gravedad * dt);
    if (this.mv(p, 0, p.vy * dt)) p.vy = 0;
    const debajo = this.golpes({ x: p.x, y: p.y + p.h, w: p.w, h: 1 }, p);
    p.sobre = debajo.find((q) => !esMuneco(q)) ?? debajo[0] ?? null;
    p.aire = p.sobre ? 0 : p.aire + dt;
    p.dx = p.x - x0;
    const pies = { x: p.x + 3, y: p.y + p.h - 2, w: p.w - 6, h: 2 };
    if (p.y > ALTO + 10 || this.nivel.bloques.some((b) => b.k === 'agua' && choca(pies, b))) this.volver(p, `¡Al agua! ${p.nombre} vuelve al principio`);
  }

  private moverLlave(dt: number) {
    const K = this.llave;
    if (this.abierta) return;
    if (K.lleva) {
      const h = K.lleva;
      K.x = h.x + h.w / 2 - 10; K.y = h.y - 20;
      if (choca(h, this.puerta)) {
        this.abierta = true;
        this.efectos.push({ x: this.puerta.x + 20, y: this.puerta.y, t: 0, texto: '¡CLIC!' });
        this.decir('¡Puerta abierta! Ahora entrad todos', 3);
      }
      return;
    }
    K.vy = Math.min(700, K.vy + fisica.gravedad * dt);
    if (this.mv(K, 0, K.vy * dt)) K.vy = 0;
    if (K.y > ALTO + 10) { K.x = K.hx; K.y = K.hy; K.vy = 0; }
    const zona = { x: K.x - 4, y: K.y - 4, w: K.w + 8, h: K.h + 8 };
    for (const p of this.munecos) {
      if (p.dentro || p.mareo > 0 || !choca(p, zona)) continue;
      // Solo María puede coger la llave.
      if (p.tipo !== 'maria') { this.una(`llave-${p.clave}`, 'La llave solo la puede coger María', 2.5); continue; }
      K.lleva = p;
      this.decir(`${p.nombre} tiene la llave. ¡A la puerta!`);
      break;
    }
  }

  /**
   * El Máster (el robot dibujado a mano) da vueltas por arriba en todos los niveles: recorre de un
   * lado a otro una vuelta ovalada y ancha por encima de todos. Solo mira; no tira nada. Se mueve
   * con el reloj del juego, que sigue entre niveles, para que no salte al empezar uno.
   */
  private moverMaster() {
    const a = this.reloj * 0.45;
    this.mx = 400 + Math.sin(a) * 300;
    this.my = 96 + Math.cos(a) * 14;
  }

  /**
   * La cuerda del último nivel: ata a cada uno con el que tiene al lado (de izquierda a derecha) y
   * no se pueden separar más de lo que da. El de más arriba sujeta: si uno está en el aire o más
   * abajo (en el hueco), la cuerda tira de él y lo sube por la pared hasta el borde. Si los dos
   * están a la misma altura, se arrastran el uno al otro.
   */
  private cuerda() {
    const L = this.nivel.cuerda;
    if (!L) return;
    // De izquierda a derecha; si están en la misma x (apilados en el hueco), el de más arriba después.
    const fila = this.fuera().sort((a, b) => a.x - b.x || b.y - a.y);
    for (let vuelta = 0; vuelta < 3; vuelta++) for (let i = 0; i + 1 < fila.length; i++) {
      const a = fila[i], b = fila[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d <= L) continue;
      const sobra = d - L, ux = dx / d, uy = dy / d;
      const pisaA = a.aire === 0, pisaB = b.aire === 0;
      // Cuánto se mueve a (el resto, b): el que está en el aire o más abajo.
      const ka = pisaA !== pisaB ? (pisaA ? 0 : 1) : !pisaA ? 0.5 : dy < -20 ? 1 : dy > 20 ? 0 : 0.5;
      this.tirar(a, ux * sobra * ka, uy * sobra * ka);
      this.tirar(b, -ux * sobra * (1 - ka), -uy * sobra * (1 - ka));
    }
  }

  /** La cuerda mueve a uno: en el suelo, de lado; contra una pared tirando hacia arriba, lo sube por ella. */
  private tirar(p: Muneco, dx: number, dy: number) {
    const pared = dx ? this.mv(p, dx, 0) : null;
    if (pared && !esMuneco(pared) && (p.aire > 0 || dy < 0)) {
      this.mv(p, 0, -Math.min(3, Math.max(Math.abs(dx), -dy)));
      if (p.vy > 0) p.vy = 0;
      return;
    }
    if (!dy || p.aire === 0) return;
    this.mv(p, 0, dy);
    if (dy < 0 && p.vy > 0) { p.vy = 0; p.aire = 0; }
  }

  actualizar(dt: number) {
    this.t += dt; this.reloj += dt;
    this.msgT = Math.max(0, this.msgT - dt); this.pesa = Math.max(0, this.pesa - dt);
    for (const f of this.efectos) f.t += dt;
    this.efectos = this.efectos.filter((f) => f.t < 0.9);
    // El Máster sigue dando vueltas también mientras se celebra un nivel.
    this.moverMaster();
    if (this.fase === 'superado') {
      // Un momento de celebración y al siguiente nivel.
      if (this.t > 2.8) this.cargar(this.n + 1);
      return;
    }
    if (this.fase !== 'juego') return;
    this.moverAscensor(dt);
    this.moverFardo(dt);
    // De abajo arriba: así el de debajo se mueve antes que el que lleva encima.
    [...this.munecos].sort((a, b) => b.y + b.h - (a.y + a.h)).forEach((p) => this.moverMuneco(p, dt));
    this.cuerda();
    this.moverLlave(dt);
    for (const b of [...this.botones, ...this.azules]) {
      const antes = b.pisado;
      b.pisado = this.munecos.some((p) => !p.dentro && p.x < b.x + b.w && p.x + p.w > b.x && p.y + p.h >= b.y - 1 && p.y + p.h <= b.y + b.h + 1);
      b.cambia = b.pisado !== antes;
    }
    const puesto = this.pasarela;
    this.pasarela = this.azules.some((b) => b.pisado);
    if (this.pasarela && !puesto) this.una('puente', '¡Puente puesto! Mientras alguien pise el botón azul', 2.5);
    const r = this.nivel.bloques.find((b) => b.k === 'reja');
    const abrir = (por: string) => {
      this.reja = true;
      if (r) this.efectos.push({ x: r.x + r.w / 2, y: 200, t: 0, texto: '¡CRAAC!' });
      this.decir(por, 3);
    };
    if (this.bascula && !this.reja) {
      const antes = this.bascula.n;
      this.bascula.n = this.encima(this.bascula).size;
      if (this.bascula.n >= this.fuera().length) abrir('¡Todos en la báscula! La reja se abre');
      else if (this.bascula.n > antes) this.decir(`En la báscula: ${this.bascula.n} de ${this.fuera().length}. ¡Faltan más!`);
    }
    if (this.botones.length && !this.reja) {
      if (this.botones.every((b) => b.pisado)) abrir('¡Todos los botones a la vez! La reja se abre');
      else if (this.botones.some((b) => b.pisado && b.cambia)) {
        const n = this.botones.filter((b) => b.pisado).length;
        this.decir(`Botones pisados: ${n} de ${this.botones.length}. ¡Hay que pisarlos todos a la vez!`);
      }
    }
    if (this.abierta) for (const p of this.fuera()) {
      const cx = p.x + p.w / 2, D = this.puerta;
      if (cx > D.x + 6 && cx < D.x + 34 && Math.abs(p.y + p.h - (D.y + D.h)) < 6 && p.mareo <= 0) {
        p.dentro = true;
        this.soltarLlave(p, false);
        const faltan = this.fuera().map((q) => q.nombre);
        if (faltan.length) this.decir(`${p.nombre} ya está dentro. ¡Falta${faltan.length > 1 ? 'n' : ''} ${lista(faltan)}!`, 3);
      }
    }
    if (this.munecos.length && this.munecos.every((p) => p.dentro)) {
      this.fase = this.n + 1 < NIVELES.length ? 'superado' : 'victoria';
      this.t = 0;
    }
  }

  /** Qué hay que hacer ahora, para el cartel de abajo. */
  pista(): string {
    if (this.fase === 'victoria') return '¡Habéis ganado al Máster!';
    if (this.fase === 'superado') return '¡Nivel superado!';
    if (this.msgT > 0) return this.msg;
    const dentro = this.munecos.filter((p) => p.dentro), faltan = this.fuera().map((p) => p.nombre);
    if (dentro.length) return `¡Falta${faltan.length > 1 ? 'n' : ''} ${lista(faltan)} por entrar!`;
    if (this.abierta) return 'Puerta abierta: entrad todos';
    const lleva = !!this.llave.lleva, torre = 'La llave está alta: que María se suba encima de alguien';
    if (this.nivel.tema === 'parchis') {
      if (!lleva) return this.munecos.length > 2
        ? 'Haced una escalera con todos, cada uno medio cuerpo más a la derecha, y que María suba a la llave'
        : torre;
      if (!this.reja) return 'La reja se abre con todos encima de la báscula';
      return 'María, lleva la llave a la puerta';
    }
    if (this.nivel.tema === 'isla') {
      if (!this.puente) return this.solo ? 'Empuja el fardo de lana hasta el agua' : 'El fardo de lana pesa mucho: empujadlo todos a la vez hasta el agua';
      if (!this.reja) return `Pisad los ${this.botones.length} botones rojos a la vez para abrir la reja`;
      if (!lleva) return torre;
      return 'María, lleva la llave a la puerta';
    }
    const P = this.nivel.bloques.find((b) => b.k === 'puente');
    const sinCruzar = P && this.fuera().some((p) => p.x + p.w / 2 < P.x + P.w / 2);
    const puente = 'Uno pisa el botón azul y el puente sale. Al otro lado hay otro, para que pase el último';
    if (this.nivel.tema === 'oca') {
      if (!lleva) return torre;
      if (sinCruzar) return puente;
      if (!this.reja) return 'La reja se abre con todos encima de la báscula';
      return 'María, lleva la llave a la puerta';
    }
    const A = this.ascensor;
    if (this.nivel.tema === 'colonos') {
      if (A && this.fuera().some((p) => p.x + p.w < A.abajo + 4)) return 'La balsa solo cruza el río con todos encima';
      if (!lleva) return this.munecos.length > 2
        ? 'Otra escalera con todos, cada uno medio cuerpo más a la derecha, para que María llegue a la llave'
        : torre;
      return 'María, lleva la llave a la puerta';
    }
    if (this.nivel.cuerda) {
      if (!lleva) return torre;
      const otroLado = this.nivel.bloques.find((b) => b.k === 'suelo' && b.y < this.nivel.sueloSalida - 20 && b.x > 100)!;
      const arriba = this.fuera().filter((p) => p.x + p.w / 2 > otroLado.x && p.y + p.h <= otroLado.y + 2);
      if (!arriba.length) return this.munecos.length > 2
        ? 'Escalera de todos al borde del hueco, cada uno medio cuerpo más a la derecha, y que el de arriba salte al otro lado'
        : 'Uno encima del otro al borde del hueco, y que el de arriba salte al otro lado';
      if (arriba.length < this.fuera().length) return `Los demás, saltad al hueco: ${lista(arriba.map((p) => p.nombre))} os ${arriba.length > 1 ? 'suben' : 'sube'} con la cuerda andando hacia la puerta`;
      return 'María, lleva la llave a la puerta';
    }
    if (!lleva) return torre;
    if (sinCruzar) return puente;
    if (A && A.y > A.arriba + 1) return 'El ascensor solo sube con todos encima';
    return 'María, lleva la llave a la puerta';
  }
}

/** «A», «A y B», «A, B y C». */
export const lista = (n: string[]) => n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`;
