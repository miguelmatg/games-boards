import { ALTO, ANCHO, COLS, dadosMaster, EN_ASCENSOR, FILAS, fisica, NIVELES, T, type Nivel } from './niveles.ts';

// Motor de «Juntos hasta la puerta»: plataformas cooperativo. Cada jugador mueve su muñeco
// (María la protagonista, Lucas el primer ayudante y fichas de parchís los demás). Los muñecos
// chocan entre sí, así que se puede subir uno encima de otro. Solo María coge la llave; con la
// puerta abierta, el nivel se pasa cuando han entrado todos.

export type Tipo = 'maria' | 'lucas' | 'ficha';

interface Caja { x: number; y: number; w: number; h: number }

export interface Muneco extends Caja {
  /** Quién lo mueve: 'maria', 'lucas' o el id del ayudante. */
  clave: string;
  nombre: string;
  tipo: Tipo;
  /** Solo fichas: índice de COLORES. */
  color: number;
  sx: number; sy: number; vy: number;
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
}

interface Dado extends Caja { vy: number; estado: 'cae' | 'bloque' | 'fuera'; vida: number; n: number }
interface Boton extends Caja { pisado: boolean; cambia: boolean }
export interface Efecto { x: number; y: number; t: number; texto: string }

const MEDIDAS: Record<Tipo, { w: number; h: number }> = {
  maria: { w: 22, h: 50 }, lucas: { w: 20, h: 36 }, ficha: { w: 20, h: 32 },
};

const choca = (a: Caja, b: Caja) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const esMuneco = (c: Caja | null): c is Muneco => !!c && 'clave' in c;

export interface Entra { clave: string; nombre: string; tipo: Tipo; color?: number }

export class Motor {
  n = 0;
  nivel!: Nivel;
  rejilla: string[][] = [];
  fase: 'juego' | 'superado' | 'victoria' = 'juego';
  /** Segundos desde que empezó el nivel (o desde que se superó). */
  t = 0;
  reloj = 0;
  msg = ''; msgT = 0;
  munecos: Muneco[] = [];
  botones: Boton[] = [];
  escalon = false; reja = false; abierta = false; puente = false;
  llave!: Caja & { vy: number; lleva: Muneco | null; hx: number; hy: number };
  puerta!: Caja;
  fardo: (Caja & { vy: number; cae: boolean }) | null = null;
  fardoDx = 0; pesa = 0;
  ascensor: (Caja & { abajo: number; arriba: number; n: number; va: 'abajo' | 'arriba' }) | null = null;
  dados: Dado[] = [];
  aviso: { x: number; t: number } | null = null;
  masterT = 3.5; mx = 400; my = 62;
  efectos: Efecto[] = [];
  /** Dónde sale cada tipo en este nivel. */
  private salida = { M: { x: 0, y: 0 }, L: { x: 0, y: 0 } };
  private dichos = new Set<string>();
  private quienes: Entra[] = [];

  constructor(n = 0) { this.cargar(n); }

  decir(m: string, s = 2.5) { this.msg = m; this.msgT = s; }

  cargar(n: number) {
    this.n = n;
    this.nivel = NIVELES[n];
    this.rejilla = this.nivel.mapa.map((f) => f.split(''));
    this.fase = 'juego'; this.t = 0; this.msgT = 0;
    this.botones = []; this.escalon = this.reja = this.abierta = this.puente = false;
    this.fardo = null; this.ascensor = null; this.dados = []; this.aviso = null; this.masterT = 3.5; this.efectos = [];
    this.dichos.clear();
    this.rejilla.forEach((fila, r) => fila.forEach((ch, c) => {
      const x = c * T, y = r * T;
      if (ch === 'M' || ch === 'L') { this.salida[ch] = { x: x + 2, y: y + T }; fila[c] = '.'; }
      else if (ch === 'K') { this.llave = { x: x + 2, y: y + T - 14, w: 20, h: 14, vy: 0, lleva: null, hx: x + 2, hy: y + T - 14 }; fila[c] = '.'; }
      else if (ch === 'D') { this.puerta = { x, y: y + T - 60, w: 40, h: 60 }; fila[c] = '.'; }
      else if (ch === 'b') { this.botones.push({ x: x + 1, y: y + T - 7, w: 23, h: 7, pisado: false, cambia: false }); fila[c] = '.'; }
      else if (ch === 'B') { this.fardo = { x, y, w: 150, h: 50, vy: 0, cae: false }; fila[c] = '.'; }
    }));
    const a = this.nivel.ascensor;
    if (a) this.ascensor = { x: a.x, y: a.abajo, w: a.w, h: 14, abajo: a.abajo, arriba: a.arriba, n: 0, va: 'abajo' };
    this.munecos = [];
    this.ponerMunecos(this.quienes);
  }

  /** Quién juega ahora. Los que llegan salen al principio; los que se van desaparecen. */
  ponerMunecos(lista: Entra[]) {
    this.quienes = lista;
    this.munecos = this.munecos.filter((m) => lista.some((e) => e.clave === m.clave && e.tipo === m.tipo));
    for (const e of lista) {
      const viejo = this.munecos.find((m) => m.clave === e.clave);
      if (viejo) { viejo.nombre = e.nombre; continue; }
      const { w, h } = MEDIDAS[e.tipo];
      const base = e.tipo === 'maria' ? this.salida.M : this.salida.L;
      const { x: sx, y: sy } = e.tipo === 'ficha' ? this.hueco(w, h) : { x: base.x, y: base.y - h };
      const m: Muneco = {
        clave: e.clave, nombre: e.nombre, tipo: e.tipo, color: e.color ?? -1, w, h, sx, sy, x: sx, y: sy, vy: 0, mira: 1,
        dentro: false, mareo: 0, inv: 0, aire: 0, salto: 0, dx: 0, sobre: null, anda: false, dir: 0,
      };
      // Si sale encima de otro, se pone de pie sobre él.
      for (const o of this.munecos) if (!o.dentro && choca(m, o)) m.y = Math.min(m.y, o.y - m.h);
      this.munecos.push(m);
    }
    // María, Lucas y las fichas, siempre en ese orden.
    const orden: Record<Tipo, number> = { maria: 0, lucas: 1, ficha: 2 };
    this.munecos.sort((a, b) => orden[a.tipo] - orden[b.tipo]);
  }

  /**
   * Dónde sale una ficha nueva: la casilla libre con suelo debajo más cerca de Lucas, a su
   * derecha antes que a su izquierda. Si no hay ninguna, encima de Lucas.
   */
  private hueco(w: number, h: number) {
    const L = this.salida.L, c0 = Math.floor(L.x / T), fila = Math.floor((L.y - 1) / T);
    for (let d = 1; d < COLS; d++) for (const c of [c0 + d + 1, c0 - d]) {
      if (c < 0 || c >= COLS) continue;
      const r = { x: c * T + (T - w) / 2, y: L.y - h, w, h };
      const pisa = this.macizo(this.casilla(c, fila + 1));
      if (pisa && !this.golpes(r, null).length && !this.munecos.some((o) => choca(r, o))) return r;
    }
    return { x: L.x, y: L.y - h };
  }

  muneco(clave: string) { return this.munecos.find((m) => m.clave === clave); }
  mover(clave: string, d: -1 | 0 | 1) { const m = this.muneco(clave); if (m) m.dir = d; }
  saltar(clave: string) { const m = this.muneco(clave); if (m) m.salto = fisica.colchonSalto; }
  reiniciar() { if (this.fase === 'juego') { this.cargar(this.n); this.decir('¡Otra vez desde el principio!'); } }
  fuera() { return this.munecos.filter((m) => !m.dentro); }

  // ---------- Choques ----------

  private casilla(c: number, r: number) { return c < 0 || c >= COLS ? '#' : r < 0 || r >= FILAS ? '.' : this.rejilla[r][c]; }
  macizo(ch: string, mojado = false) {
    return ch === '#' || (ch === 'S' && this.escalon) || (ch === 'G' && !this.reja) || (mojado && ch === 'W');
  }
  esCasilla(c: number, r: number) { return this.casilla(c, r); }

  private golpes(r: Caja, yo: Caja | null): Caja[] {
    const out: Caja[] = [], mojado = yo === this.fardo || yo === this.llave;
    const c0 = Math.floor(r.x / T), c1 = Math.floor((r.x + r.w - 0.001) / T), r0 = Math.floor(r.y / T), r1 = Math.floor((r.y + r.h - 0.001) / T);
    for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++)
      if (this.macizo(this.casilla(cc, rr), mojado)) out.push({ x: cc * T, y: rr * T, w: T, h: T });
    if (this.fardo && yo !== this.fardo && choca(r, this.fardo)) out.push(this.fardo);
    if (this.ascensor && yo !== this.ascensor && choca(r, this.ascensor)) out.push(this.ascensor);
    for (const d of this.dados) if (d !== yo && d.estado === 'bloque' && choca(r, d)) out.push(d);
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
    return golpe;
  }

  private dirDe(p: Muneco) { return p.mareo > 0 || p.dentro || this.fase !== 'juego' ? 0 : p.dir; }

  // ---------- Llave, caídas y dados ----------

  private soltarLlave(p: Muneco, lanzar: boolean) {
    const K = this.llave;
    if (K.lleva !== p) return;
    K.lleva = null;
    if (lanzar) { K.vy = -260; K.x = Math.max(4, Math.min(ANCHO - 24, K.x - p.mira * 24)); }
    else { K.x = K.hx; K.y = K.hy; K.vy = 0; }
  }

  private volver(p: Muneco, por: string) {
    this.soltarLlave(p, false);
    p.x = p.sx; p.y = p.sy; p.vy = 0; p.inv = 1.5; p.mareo = 0;
    for (const q of this.munecos) if (q !== p && !q.dentro && choca(p, q)) p.y = q.y - p.h;
    this.decir(por, 3);
  }

  private marear(p: Muneco) {
    p.mareo = 1.3; p.inv = 2.4; p.vy = -220;
    const tenia = this.llave.lleva === p;
    this.soltarLlave(p, true);
    this.efectos.push({ x: p.x + p.w / 2, y: p.y, t: 0, texto: '¡PLAF!' });
    this.decir(tenia ? `¡Dadazo! ${p.nombre} ha soltado la llave` : `¡Dadazo! ${p.nombre} se ha mareado`);
  }

  private una(clave: string, m: string, s = 3) {
    if (this.dichos.has(clave)) return;
    this.dichos.add(clave);
    this.decir(m, s);
  }

  // ---------- Partes que se mueven ----------

  private moverAscensor(dt: number) {
    const A = this.ascensor;
    if (!A) return;
    // Los que van encima, también los que están de pie sobre otro que va encima.
    const R = new Set<Muneco>();
    for (let crece = true; crece;) {
      crece = false;
      for (const p of this.munecos) {
        if (p.dentro || R.has(p)) continue;
        const pies = { x: p.x, y: p.y + p.h, w: p.w, h: 1 };
        if (choca(pies, A) || [...R].some((q) => choca(pies, q))) { R.add(p); crece = true; }
      }
    }
    A.n = R.size;
    const hacen = Math.min(EN_ASCENSOR, this.fuera().length);
    const abajo = this.munecos.some((p) => !p.dentro && !R.has(p) && p.y + p.h > 300);
    if (R.size >= hacen) A.va = 'arriba';
    else if (R.size === 0 && abajo) A.va = 'abajo';
    const meta = A.va === 'arriba' ? A.arriba : A.abajo;
    let dy = Math.max(-95 * dt, Math.min(95 * dt, meta - A.y));
    if (dy > 0 && this.munecos.some((p) => !p.dentro && !R.has(p) && choca({ x: A.x, y: A.y + dy, w: A.w, h: A.h }, p))) dy = 0;
    if (dy) { A.y += dy; for (const p of R) p.y += dy; }
    if (A.va === 'arriba' && A.y <= A.arriba + 0.5) this.una('arriba', '¡Arriba! La puerta está a la derecha', 2.5);
  }

  private moverFardo(dt: number) {
    const B = this.fardo;
    this.fardoDx = 0;
    if (!B) return;
    if (!this.golpes({ x: B.x + 4, y: B.y + B.h, w: B.w - 8, h: 1 }, B).length) {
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
    for (const d of [1, -1] as const) {
      const pegado = (q: Muneco, s: Caja) => this.dirDe(q) === d && q.y < s.y + s.h && q.y + q.h > s.y + 2 &&
        Math.abs(d > 0 ? q.x + q.w - s.x : s.x + s.w - q.x) < 2;
      const grupo = new Set(this.munecos.filter((p) => !p.dentro && p.aire < 0.1 && pegado(p, B)));
      for (let crece = grupo.size > 0; crece;) {
        crece = false;
        for (const q of this.munecos) if (!q.dentro && !grupo.has(q) && [...grupo].some((s) => pegado(q, s))) { grupo.add(q); crece = true; }
      }
      if (grupo.size >= 2) { const x0 = B.x; this.mv(B, d * fisica.paso * 0.55 * dt, 0); this.fardoDx = B.x - x0; }
      else if (grupo.size === 1) this.pesa = 0.5;
    }
  }

  private moverMuneco(p: Muneco, dt: number) {
    if (p.dentro) return;
    p.mareo = Math.max(0, p.mareo - dt); p.inv = Math.max(0, p.inv - dt); p.salto = Math.max(0, p.salto - dt);
    // Si algo macizo le ha caído encima (el escalón, la reja), se le sube.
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
    const c0 = Math.floor((p.x + 3) / T), c1 = Math.floor((p.x + p.w - 3) / T), rb = Math.floor((p.y + p.h - 2) / T);
    if (p.y > ALTO + 10 || [c0, c1].some((c) => this.casilla(c, rb) === 'W')) this.volver(p, `¡Al agua! ${p.nombre} vuelve al principio`);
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
      if (p.tipo !== 'maria') { this.una(`llave-${p.clave}`, `La llave solo la puede coger María`, 2.5); continue; }
      K.lleva = p;
      this.decir(`${p.nombre} tiene la llave. ¡A la puerta!`);
      break;
    }
  }

  private moverMaster(dt: number) {
    if (!this.ascensor) return;
    this.masterT -= dt;
    if (this.aviso) {
      this.aviso.t -= dt;
      if (this.aviso.t <= 0) {
        this.dados.push({ x: this.aviso.x - 15, y: this.my + 24, w: 30, h: 30, vy: 0, estado: 'cae', vida: 4, n: 1 + Math.floor(Math.random() * 6) });
        this.aviso = null;
      }
    } else if (this.masterT <= 0) {
      const vis = this.fuera();
      if (vis.length) {
        const p = vis[Math.floor(Math.random() * vis.length)];
        let x = p.x + p.w / 2 + (Math.random() * 50 - 25);
        // Nunca encima del ascensor.
        const A = this.ascensor;
        if (x > A.x - 15 && x < A.x + A.w + 15) x = x < A.x + A.w / 2 ? A.x - 22 : A.x + A.w + 22;
        this.aviso = { x: Math.max(20, Math.min(ANCHO - 20, x)), t: dadosMaster.aviso };
      }
      this.masterT = dadosMaster.cada + Math.random() * dadosMaster.azar;
    }
    const tx = this.aviso ? this.aviso.x : 400 + Math.sin(this.t * 0.7) * 200;
    this.mx += (tx - this.mx) * Math.min(1, dt * 4);
    for (const d of this.dados) {
      if (d.estado === 'cae') {
        d.vy = Math.min(800, d.vy + fisica.gravedad * 0.7 * dt);
        const n = Math.ceil((d.vy * dt) / 8);
        for (let i = 0; i < n && d.estado === 'cae'; i++) {
          d.y += (d.vy * dt) / n;
          const le = this.munecos.find((p) => !p.dentro && p.inv <= 0 && choca(p, d));
          if (le) { d.estado = 'fuera'; this.marear(le); break; }
          const hs = this.golpes(d, d);
          if (hs.length) {
            if (hs.includes(this.ascensor)) { d.estado = 'fuera'; this.efectos.push({ x: d.x + 15, y: d.y, t: 0, texto: '¡POF!' }); }
            else { d.y = Math.min(...hs.map((h) => h.y)) - d.h; d.estado = 'bloque'; }
          }
        }
        if (d.y > ALTO + 10) d.estado = 'fuera';
      } else if (d.estado === 'bloque') {
        d.vida -= dt;
        if (d.vida <= 0) d.estado = 'fuera';
      }
    }
    this.dados = this.dados.filter((d) => d.estado !== 'fuera');
  }

  /** Altura del suelo debajo de x (para la sombra del dado que va a caer). */
  sueloEn(x: number) {
    for (let y = this.my + 40; y < ALTO; y += 4) if (this.golpes({ x: x - 2, y, w: 4, h: 4 }, null).length) return y;
    return ALTO;
  }

  actualizar(dt: number) {
    this.t += dt; this.reloj += dt;
    this.msgT = Math.max(0, this.msgT - dt); this.pesa = Math.max(0, this.pesa - dt);
    for (const f of this.efectos) f.t += dt;
    this.efectos = this.efectos.filter((f) => f.t < 0.9);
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
    this.moverLlave(dt);
    this.moverMaster(dt);
    for (const b of this.botones) {
      const antes = b.pisado;
      b.pisado = this.munecos.some((p) => !p.dentro && p.x < b.x + b.w && p.x + p.w > b.x && p.y + p.h >= b.y - 1 && p.y + p.h <= b.y + b.h + 1);
      b.cambia = b.pisado !== antes;
    }
    if (this.nivel.tema === 'parchis') {
      this.escalon = this.botones[0].pisado;
      if (this.escalon) this.una('escalon', '¡Ha salido un escalón amarillo junto al pilar!');
    }
    if (this.nivel.tema === 'isla' && !this.reja) {
      if (this.botones.every((b) => b.pisado)) {
        this.reja = true;
        const c = this.rejilla[0].indexOf('G');
        this.efectos.push({ x: c * T + T / 2, y: 200, t: 0, texto: '¡CRAAC!' });
        this.decir('¡Los dos botones a la vez! La reja se abre', 3);
      } else if (this.botones.some((b) => b.pisado && b.cambia)) this.decir('Un botón no basta: hay que pisar los dos a la vez');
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
    const lleva = !!this.llave.lleva;
    if (this.nivel.tema === 'parchis') {
      if (!lleva) return 'Subíos uno encima de otro para que María coja la llave';
      if (!this.escalon && this.fuera().some((p) => p.x < 300)) return 'Para pasar el pilar, que alguien pise el botón rojo';
      return 'María, lleva la llave a la puerta';
    }
    if (this.nivel.tema === 'isla') {
      if (!this.puente) return 'El fardo de lana pesa: empujadlo entre dos al agua';
      if (!lleva) return 'La llave está arriba: uno encima de otro';
      if (!this.reja) return 'Pisad los dos botones a la vez para abrir la reja';
      return 'María, lleva la llave a la puerta';
    }
    if (!lleva) return 'La llave está en la repisa: uno encima de otro';
    if (this.ascensor && this.ascensor.y > this.ascensor.arriba + 1) return `El ascensor solo sube con ${EN_ASCENSOR} encima`;
    return 'María, lleva la llave a la puerta. ¡Ojo con los dados!';
  }
}

/** «A», «A y B», «A, B y C». */
export const lista = (n: string[]) => n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`;
