import type { JuegoTele, JugadorTele, Sesion } from '../sesion/tele.ts';
import { ECO_MAL } from '../juntos/tipos.ts';
import { pitido, volumenEfectos } from '../sesion/sonidos.ts';
import { sonarVictoria } from './efectos.ts';
import { formato } from './formato.ts';
import { barraTotal, carta, ESPERA_CARTAS, FASES, HP_INICIAL, hpSiguiente, proyectar, VENTANA_FASE } from './reglas.ts';
import type { Guardado } from './juego.ts';
import { ALTO_BARRA, ALTO_CARTEL, ARTE, HUECO_BARRA, iconoCarta, rutaArte, TEXTO_CARTEL } from './arte.ts';
import { MUNDO_S, type EstadoMaster, type MensajeMovil, type MensajeTele } from './tipos.ts';

// «Contra el Máster» en la tele. El Máster es de todos: aquí está su vida, una sola barra que baja con el daño
// que mandan los móviles, en una sola barra para todo el combate (cada fase interna vale una décima).
// Entre fases espera a que todos elijan carta.
// Su vida crece con los jugadores, así que dura lo mismo sean los que sean. Cada móvil lleva su
// propio incremental (cartas y mejoras); la tele solo recuerda sus cartas por si se recarga.

const ANCHO = 1280, ALTO = 720;
const $ = (id: string) => document.getElementById(id)!;
const FUENTE = 'Bangers, Impact, sans-serif';

/** Imágenes ya pedidas: devuelve la imagen solo cuando ha llegado (si no, se pinta sin ella). */
const imagenes = new Map<string, HTMLImageElement>();
function img(src: string) {
  let i = imagenes.get(src);
  if (!i) { i = new Image(); i.decoding = 'async'; i.src = src; imagenes.set(src, i); }
  return i.complete && i.naturalWidth ? i : undefined;
}
const arte = (nombre: string) => img(rutaArte(nombre));
/** Pinta una imagen centrada en (x, y) con ese ancho (y su alto proporcional), si ha llegado. */
function centrada(g: CanvasRenderingContext2D, i: HTMLImageElement | undefined, x: number, y: number, w: number, h = w * (i ? i.naturalHeight / i.naturalWidth : 1)) {
  if (i) g.drawImage(i, x - w / 2, y - h / 2, w, h);
}

/** Un estallido sobre el Máster al llegar daño: dónde, cuándo y si era crítico. */
interface Impacto { x: number; y: number; t: number; critico: boolean }

interface Datos {
  cartas: string[]; dano: number; elegida: boolean; guardado?: Guardado;
  /** Su dinero, como lo cuenta su móvil, y el daño de los últimos segundos (para el daño por segundo). */
  dinero: number; recientes: { t: number; d: number }[];
}
/** Ventana (s) con la que se calcula el daño por segundo de cada jugador. */
const VENTANA_DPS = 4;

export function crearClickerTele(sesion: Sesion): JuegoTele {
  const lienzo = $('lienzo') as HTMLCanvasElement;
  const datos = new Map<string, Datos>();
  const redes = new Map<string, { ms: number; servidor: boolean; t: number }>();
  let fase = 1, estado: EstadoMaster = 'luchando', n = 1, esperaCartas = 0;
  /**
   * La vida es una sola para todo el combate. `hecho` es el daño acumulado de todos (dividido entre
   * los jugadores que había al hacerlo, para que con más gente aguante más) y `inicioFase`, el daño al
   * empezar la fase interna actual. Cada fase termina al sumar su parte de la vida; entonces salen las
   * cartas, sin avisar de que ha acabado una fase.
   */
  let hecho = 0, inicioFase = 0;
  /** Vida de las fases ya empezadas (se calcula al llegar a cada una) y segundos que lleva la actual luchando. */
  let hp = [HP_INICIAL], tiempoFase = 0;
  /** El daño de todos (ya dividido entre los jugadores) de los últimos segundos, para medir el daño por segundo. */
  const golpesEquipo: { t: number; d: number }[] = [];
  let activo = false, avisado = false, pintura = 0, envio = 0, victoria = 0, reloj = 0, golpe = 0;
  const impactos: Impacto[] = [];

  const jugadores = () => sesion.jugadores().filter((j) => j.rol === 'protagonista' || j.rol === 'ayudante');
  const dato = (id: string) => { let d = datos.get(id); if (!d) datos.set(id, (d = { cartas: [], dano: 0, elegida: false, dinero: 0, recientes: [] })); return d; };
  /** Dónde acaba la fase actual y cuánto vale todo el combate, en daño acumulado. */
  const finFase = () => inicioFase + hp[fase - 1];
  const total = () => { let t = inicioFase; for (const v of proyectar(hp, fase).slice(fase - 1)) t += v; return t; };
  /** Daño por segundo del equipo en los últimos segundos (dividido entre los jugadores). */
  const dpsEquipo = () => golpesEquipo.filter((g) => g.t >= reloj - VENTANA_FASE).reduce((s, g) => s + g.d, 0) / Math.min(VENTANA_FASE, Math.max(1, reloj - (golpesEquipo[0]?.t ?? reloj)));
  const barra = () => barraTotal(hecho, total());
  /** Daño por segundo de un jugador en los últimos segundos. */
  const dps = (d: Datos) => { const desde = reloj - VENTANA_DPS; return d.recientes.filter((r) => r.t >= desde).reduce((s, r) => s + r.d, 0) / VENTANA_DPS; };

  /** El sonido de la victoria en la tele: el archivo `victoria.mp3` si existe y, si no, unas notas. */
  const fanfarria = () => sonarVictoria(volumenEfectos(), () => pitido([523, 659, 784, 1047, 784, 1047, 1319], 0.13));

  /** Si el daño ha llegado al final de la fase: gana el combate o se abren las cartas de premio. */
  function comprobarFase() {
    if (hecho < finFase() || estado !== 'luchando') return;
    hecho = finFase();
    if (fase >= FASES) { estado = 'ganada'; fanfarria(); }
    else { hp.push(hpSiguiente(fase + 1, dpsEquipo(), hp[fase - 1])); estado = 'cartas'; esperaCartas = 0; for (const x of datos.values()) x.elegida = false; }
    sesion.aTodos(mundo());
  }

  /** Cuántos juegan: el daño cuenta dividido entre ellos, así con más gente el Máster aguanta más. */
  function ajustarJugadores() { n = Math.max(1, jugadores().length); }

  function mundo() {
    const lista = jugadores();
    return {
      t: 'mundo', fase, estado, barra: Math.round(barra() * 1000) / 1000,
      elegidos: lista.filter((j) => dato(j.id).elegida).length, total: lista.length,
    } satisfies MensajeTele;
  }

  function empezarFase() {
    inicioFase = finFase(); fase++; estado = 'luchando'; tiempoFase = 0;
    for (const d of datos.values()) d.elegida = false;
  }

  function reiniciar() {
    fase = 1; estado = 'luchando'; tiempoFase = 0; n = Math.max(1, jugadores().length); hecho = 0; inicioFase = 0; hp = [HP_INICIAL]; golpesEquipo.length = 0; datos.clear();
  }

  function dibujar() {
    if (lienzo.width !== ANCHO || lienzo.height !== ALTO) { lienzo.width = ANCHO; lienzo.height = ALTO; }
    const g = lienzo.getContext('2d', { alpha: false })!;
    const fondo = arte(ARTE.fondo);
    if (fondo) g.drawImage(fondo, 0, 0, ANCHO, ALTO);
    else { g.fillStyle = '#2a0e5c'; g.fillRect(0, 0, ANCHO, ALTO); }
    g.textBaseline = 'middle'; g.textAlign = 'center';
    // Arriba, el cartel con la fase.
    const cw = 640, ch = cw * ALTO_CARTEL;
    centrada(g, arte(ARTE.cartel), ANCHO / 2, 8 + ch / 2, cw, ch);
    g.fillStyle = '#2a0e5c'; g.font = `44px ${FUENTE}`;
    g.fillText('¡Contra el Máster!', ANCHO / 2, 8 + ch * TEXTO_CARTEL + 2);
    // El Máster, a la izquierda, con su vida debajo. Siempre es el mismo: solo cambia su estado.
    const cx = 330, cy = 300, f = barra();
    const cara = estado === 'ganada' ? ARTE.masterDerrotado : golpe > .3 ? ARTE.masterGolpe : f < .3 ? ARTE.masterRoto : ARTE.master;
    const m = arte(cara) ?? arte(ARTE.master);
    g.save(); g.translate(cx, cy);
    if (estado === 'luchando') { g.rotate(Math.sin(reloj * 5) * .05); g.scale(1 - golpe * .06, 1 - golpe * .06); }
    if (m) centrada(g, m, 0, 0, 330);
    else { g.font = '230px system-ui, sans-serif'; g.fillText(estado === 'ganada' ? '😵' : '🎩', 0, 0); }
    g.restore();
    for (const im of impactos) {
      const e = (reloj - im.t) / .35;
      g.globalAlpha = Math.max(0, 1 - e);
      centrada(g, arte(im.critico ? ARTE.critico : ARTE.golpe), im.x, im.y, (im.critico ? 190 : 130) * (.7 + e * .5));
    }
    g.globalAlpha = 1;
    // La barra: el relleno va en el hueco y el marco (con el dado) por encima.
    const bx = 60, bw = 540, bh = bw * ALTO_BARRA, by = 470;
    const hx = bx + bw * HUECO_BARRA.x0, hw = bw * (HUECO_BARRA.x1 - HUECO_BARRA.x0), hy = by + bh * HUECO_BARRA.y0, hh = bh * (HUECO_BARRA.y1 - HUECO_BARRA.y0);
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(hx, hy, hw, hh);
    if (f > 0) { g.fillStyle = f < .25 ? '#ff6b6b' : f < .6 ? '#ffe66d' : '#5ff0a0'; g.fillRect(hx, hy, hw * f, hh); }
    const marco = arte(ARTE.barra);
    if (marco) g.drawImage(marco, bx, by, bw, bh);
    const lista = jugadores();
    g.font = '600 22px system-ui, sans-serif'; g.globalAlpha = .85;
    g.fillText(estado === 'cartas' ? `🃏 Eligiendo carta: ${lista.filter((j) => dato(j.id).elegida).length}/${lista.length}` : '', 330, 550);
    g.globalAlpha = 1;
    // Los jugadores, a la derecha: su daño y sus cartas.
    const total = lista.reduce((s, j) => s + dato(j.id).dano, 0) || 1;
    const alto = Math.min(84, (ALTO - 170) / Math.max(1, lista.length)), x0 = 680, y0 = 110;
    lista.forEach((j, i) => {
      const d = dato(j.id), y = y0 + i * alto, h = alto - 10, cy = y + h / 2;
      g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.roundRect(x0, y, 560, h, 14); g.fill();
      g.fillStyle = 'rgba(255,230,109,.22)'; g.beginPath(); g.roundRect(x0, y, Math.max(14, 560 * d.dano / total), h, 14); g.fill();
      // Nombre y, debajo, lo que más importa: el dinero, en grande; y a su lado el daño por segundo y el % del total.
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `${Math.min(26, h * .36)}px ${FUENTE}`;
      g.fillText(`${j.nombre}${estado === 'cartas' && d.elegida ? ' ✅' : ''}`, x0 + 16, y + h * .27, 170);
      g.fillStyle = '#ffe66d'; g.font = `${Math.min(44, h * .55)}px ${FUENTE}`;
      const moneda = arte(ARTE.moneda), mt = Math.min(40, h * .5);
      if (moneda) centrada(g, moneda, x0 + 16 + mt / 2, y + h * .72, mt); else g.fillText('💰', x0 + 16, y + h * .72);
      g.fillText(formato(d.dinero), x0 + 22 + mt, y + h * .72, 150);
      g.font = '700 19px system-ui, sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center';
      g.fillText(`⚔ ${formato(dps(d))}/s`, x0 + 305, y + h * .36);
      g.fillStyle = '#ffe66d'; g.font = '600 16px system-ui, sans-serif';
      g.fillText(`${Math.round(100 * d.dano / total)} % del daño`, x0 + 305, y + h * .7);
      // Sus cartas, pequeñas, de derecha a izquierda (las raras, con un aro dorado).
      const tam = Math.min(24, h * .38), cabe = Math.floor(190 / tam);
      (d.guardado?.cartas ?? d.cartas).slice(-cabe).reverse().forEach((id, k) => {
        const c = carta(id);
        if (!c) return;
        const ix = x0 + 544 - tam / 2 - k * tam;
        if (id.endsWith('+')) { g.strokeStyle = '#ffd23f'; g.lineWidth = 2; g.beginPath(); g.arc(ix, cy, tam * .48, 0, Math.PI * 2); g.stroke(); }
        const ic = img(iconoCarta(c.tipo));
        if (ic) centrada(g, ic, ix, cy, tam * .82);
        else { g.font = `${tam * .7}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(c.icono, ix, cy + 2); }
      });
    });
    if (!lista.length) { g.textAlign = 'center'; g.font = '600 24px system-ui, sans-serif'; g.fillText('Esperando jugadores…', x0 + 280, 200); }
    const mala = lista.flatMap((j) => {
      const r = redes.get(j.id);
      return r && performance.now() - r.t < 3000 && r.ms >= ECO_MAL ? [`${j.nombre}: ${r.ms} ms${r.servidor ? ' (por internet)' : ''}`] : [];
    });
    if (mala.length) {
      g.textAlign = 'left'; g.fillStyle = '#ff6b6b'; g.font = '700 18px system-ui, sans-serif';
      g.fillText(`📶 Mala conexión: ${mala.join(' · ')}`, 24, ALTO - 24);
    }
    if (victoria) {
      g.fillStyle = 'rgba(11,6,32,.7)'; g.fillRect(0, 0, ANCHO, ALTO);
      const t = Math.min(1, victoria * 2.5);
      centrada(g, arte(ARTE.trofeo), ANCHO / 2, ALTO / 2 - 90, 280 * (.6 + .4 * t));
      g.textAlign = 'center'; g.fillStyle = '#ffe66d'; g.font = `100px ${FUENTE}`;
      g.fillText('¡Máster derrotado!', ANCHO / 2, ALTO / 2 + 120);
    }
  }

  return {
    entrar() {
      // Se piden ya todas las imágenes, para que estén al hacer falta.
      for (const n of Object.values(ARTE)) arte(n);
      for (const t of ['dano', 'vel', 'dinero'] as const) img(iconoCarta(t));
      activo = true; avisado = false; victoria = 0;
      // Si se vuelve tras acabarla, empieza una partida nueva; si no, sigue donde se dejó.
      if (estado === 'ganada') { reiniciar(); sesion.aTodos({ t: 'nueva' } satisfies MensajeTele); }
      ajustarJugadores();
    },
    salir() { activo = false; },
    alUnirse(j: JugadorTele) {
      ajustarJugadores();
      const d = datos.get(j.id);
      if (d?.guardado) sesion.enviar(j, { t: 'restaurar', g: d.guardado } satisfies MensajeTele);
      sesion.enviar(j, mundo());
    },
    recibir(j: JugadorTele, dato_: unknown) {
      const m = dato_ as MensajeMovil;
      const juega = j.rol === 'protagonista' || j.rol === 'ayudante';
      if (m.t === 'dano' && juega && estado === 'luchando') {
        // Un móvil no puede hacer más de lo que cabe en un lote: se recorta lo absurdo.
        const d = Math.min(Math.max(0, Number(m.d) || 0), total() * 2 * n);
        const dj = dato(j.id);
        dj.dano += d; hecho += d / n; golpe = 1;
        golpesEquipo.push({ t: reloj, d: d / n });
        dj.recientes.push({ t: reloj, d });
        if (Number.isFinite(m.dinero)) dj.dinero = Math.max(0, Number(m.dinero));
        // Un estallido por lote (crítico si en el lote hubo alguno), en un punto al azar del Máster.
        if (d > 0) {
          impactos.push({ x: 330 + (Math.random() - .5) * 220, y: 290 + (Math.random() - .5) * 200, t: reloj, critico: (Number(m.criticos) || 0) > 0 });
          if (impactos.length > 8) impactos.shift();
        }
        comprobarFase();
      }
      if (m.t === 'guardar' && juega && m.g && Array.isArray(m.g.cartas)) {
        const g = m.g, d = dato(j.id);
        d.guardado = {
          cartas: g.cartas.filter((c) => typeof c === 'string' && carta(c)).slice(0, 3 * FASES),
          niveles: Object.fromEntries(Object.entries(g.niveles ?? {}).filter(([, v]) => Number.isFinite(v)).map(([k, v]) => [k, Number(v)])),
          dinero: Math.max(0, Number(g.dinero) || 0),
        };
        d.dinero = d.guardado.dinero;
      }
      if (m.t === 'carta' && juega && estado === 'cartas' && Number(m.fase) === fase && typeof m.id === 'string' && carta(m.id)) {
        const d = dato(j.id);
        if (!d.elegida) { d.elegida = true; d.cartas.push(m.id); }
      }
      if (m.t === 'eco') {
        sesion.enviar(j, { t: 'eco', n: Number(m.n) } satisfies MensajeTele);
        if (Number.isFinite(m.ms)) redes.set(j.id, { ms: Number(m.ms), servidor: m.servidor === true, t: performance.now() });
      }
    },
    frame(dt: number) {
      reloj += dt; golpe = Math.max(0, golpe - dt * 8);
      while (impactos.length && reloj - impactos[0].t > .35) impactos.shift();
      ajustarJugadores();
      const lista = jugadores();
      if (estado === 'luchando') {
        tiempoFase += dt;
        while (golpesEquipo.length && golpesEquipo[0].t < reloj - VENTANA_FASE) golpesEquipo.shift();
        for (const d of datos.values()) while (d.recientes.length && d.recientes[0].t < reloj - VENTANA_DPS) d.recientes.shift();
        comprobarFase();
      } else if (estado === 'cartas') {
        // Sigue cuando todos han elegido, o tras ESPERA_CARTAS (los que no eligen, se quedan sin carta).
        esperaCartas += dt;
        if (!lista.length || lista.every((j) => dato(j.id).elegida) || esperaCartas > ESPERA_CARTAS) { empezarFase(); sesion.aTodos(mundo()); }
      } else if (activo && !avisado) {
        victoria += dt;
        if (victoria > 3) { avisado = true; sesion.terminar(); }
      }
      // Se pinta como mucho a 30 por segundo.
      pintura += dt;
      if (pintura >= 1 / 31) { pintura = 0; dibujar(); }
      envio += dt;
      if (envio > MUNDO_S) { envio = 0; sesion.aTodos(mundo()); }
    },
  };
}
