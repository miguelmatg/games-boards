import { CINEMATICS, playCinematic, type Reproduccion } from './cine.js';

// Animaciones de la tele: inicio del cómic, presentación de cada batalla y fin de batalla.
//
// Las presentaciones de batalla son las cinemáticas de cine.js (viñetas del cómic y música).
// El inicio y el fin son provisionales, hechos con código. Cualquiera se cambia en batallas.ts:
// con `cine` (una cinemática de cine.js) o con `video` (un vídeo dentro de public/).

export interface Animacion {
  /** Segundos. */
  duracion: number;
  /** Vídeo que la sustituye (ruta dentro de public/). */
  video?: string;
  /** Cinemática de cine.js que la sustituye (índice en CINEMATICS). */
  cine?: number;
  pintar(ctx: CanvasRenderingContext2D, t: number): void;
}

const W = 1920, H = 1080;
const FUENTE = 'Bangers, Impact, "Arial Black", sans-serif';
const COLORES = ['#e63946', '#2a7de1', '#2bb673', '#f4c430'];

// Fuente de cómic (Bangers, licencia OFL).
const fuente = new FontFace('Bangers', `url(${import.meta.env.BASE_URL}assets/fuentes/bangers.woff2)`);
fuente.load().then((f) => document.fonts.add(f)).catch(() => {});

// ---------- Utilidades ----------

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** 0 → 1 entre a y b, suavizado. */
const tramo = (t: number, a: number, b: number) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Rebote al aparecer (pasa un poco de 1 y vuelve). */
const rebote = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2));
/** Pseudoaleatorio estable a partir de un número. */
const azar = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function rotulo(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tam: number, color: string, escala = 1, giro = 0, alfa = 1) {
  if (alfa <= 0 || escala <= 0) return;
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.translate(x, y);
  ctx.rotate(giro);
  ctx.scale(escala, escala);
  ctx.font = `${tam}px ${FUENTE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#111';
  ctx.fillText(texto, tam * 0.06, tam * 0.07); // sombra de cómic
  ctx.lineWidth = tam * 0.09;
  ctx.strokeStyle = '#111';
  ctx.strokeText(texto, 0, 0);
  ctx.fillStyle = color;
  ctx.fillText(texto, 0, 0);
  ctx.restore();
}

function texto(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, tam: number, alfa: number) {
  if (alfa <= 0) return;
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.font = `600 ${tam}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(t, x, y);
  ctx.restore();
}

function fondoDegradado(ctx: CanvasRenderingContext2D, a: string, b: string) {
  const g = ctx.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H / 2, W * 0.7);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** Trama de puntos de cómic que se desplaza despacio. */
function trama(ctx: CanvasRenderingContext2D, t: number, color: string, alfa: number) {
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.fillStyle = color;
  const paso = 46, dx = (t * 12) % paso;
  for (let y = -paso; y < H + paso; y += paso)
    for (let x = -paso; x < W + paso; x += paso) {
      const r = 4 + 3 * Math.sin((x + y) * 0.004 + t * 0.6);
      ctx.beginPath();
      ctx.arc(x + dx + ((y / paso) % 2) * paso * 0.5, y + dx * 0.5, r, 0, Math.PI * 2);
      ctx.fill();
    }
  ctx.restore();
}

/** Rayos de explosión de cómic desde el centro. */
function rayos(ctx: CanvasRenderingContext2D, t: number, a: string, b: string) {
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(t * 0.25);
  const n = 22;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? a : b;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, W, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Líneas de velocidad hacia el centro. */
function lineasVelocidad(ctx: CanvasRenderingContext2D, t: number, alfa: number) {
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.strokeStyle = '#fff';
  ctx.translate(W / 2, H / 2);
  for (let i = 0; i < 70; i++) {
    const ang = azar(i) * Math.PI * 2, r0 = 380 + azar(i + 9) * 300 + ((t * 900 + azar(i + 3) * 500) % 500);
    ctx.lineWidth = 2 + azar(i + 5) * 6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
    ctx.lineTo(Math.cos(ang) * (r0 + 260), Math.sin(ang) * (r0 + 260));
    ctx.stroke();
  }
  ctx.restore();
}

/** Tablero de parchís sencillo, para decorar. */
function tablero(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, giro: number, alfa: number) {
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.translate(x, y);
  ctx.rotate(giro);
  COLORES.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
    ctx.closePath();
    ctx.fill();
  });
  ctx.lineWidth = r * 0.04;
  ctx.strokeStyle = '#111';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fffaf1';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function dado(ctx: CanvasRenderingContext2D, x: number, y: number, lado: number, giro: number, cara: number, alfa = 1) {
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.translate(x, y);
  ctx.rotate(giro);
  ctx.fillStyle = '#fffaf1';
  ctx.strokeStyle = '#111';
  ctx.lineWidth = lado * 0.06;
  ctx.beginPath();
  ctx.roundRect(-lado / 2, -lado / 2, lado, lado, lado * 0.18);
  ctx.fill();
  ctx.stroke();
  const p = lado * 0.26, puntos: Record<number, [number, number][]> = {
    1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  };
  ctx.fillStyle = cara === 1 ? '#e63946' : '#111';
  for (const [a, b] of puntos[cara] ?? []) {
    ctx.beginPath();
    ctx.arc(a * p, b * p, lado * 0.085, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function confeti(ctx: CanvasRenderingContext2D, t: number, n: number, desde: number) {
  const k = t - desde;
  if (k < 0) return;
  for (let i = 0; i < n; i++) {
    const x = azar(i) * W + Math.sin(k * 2 + i) * 40;
    const y = -60 + ((k * (180 + azar(i + 1) * 220) + azar(i + 2) * H) % (H + 120));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(k * (2 + azar(i + 4) * 4) + i);
    ctx.fillStyle = COLORES[i % 4];
    ctx.fillRect(-9, -5, 18, 10);
    ctx.restore();
  }
}

function fundido(ctx: CanvasRenderingContext2D, t: number, dur: number, entrada = 0.6, salida = 0.7) {
  const a = Math.max(1 - t / entrada, (t - (dur - salida)) / salida);
  if (a <= 0) return;
  ctx.fillStyle = `rgba(0,0,0,${clamp01(a)})`;
  ctx.fillRect(0, 0, W, H);
}

// ---------- Animaciones ----------

/** Inicio del cómic: tranquila, para dar pie a la lectura. */
export function inicioComic(): Animacion {
  const dur = 14;
  const titulo = 'EL TABLERO DE MARÍA';
  return {
    duracion: dur,
    pintar(ctx, t) {
      fondoDegradado(ctx, '#3a1f7a', '#0b0620');
      trama(ctx, t, '#ffffff', 0.05);
      // Tablero que gira muy despacio detrás.
      tablero(ctx, W / 2, H * 0.5, 330, t * 0.08, 0.18 * tramo(t, 0.5, 3));
      // Dados flotando.
      for (let i = 0; i < 6; i++) {
        const x = lerp(160, W - 160, azar(i + 20)), y = H * 0.5 + Math.sin(t * 0.7 + i * 1.7) * 30 + (azar(i + 30) - 0.5) * H * 0.75;
        dado(ctx, x, y, 70 + azar(i) * 40, Math.sin(t * 0.4 + i) * 0.5, 1 + (i % 6), 0.55 * tramo(t, 1 + i * 0.3, 2.5 + i * 0.3));
      }
      // El título aparece letra a letra.
      ctx.font = `150px ${FUENTE}`;
      const ancho = ctx.measureText(titulo).width;
      let x = W / 2 - ancho / 2;
      [...titulo].forEach((letra, i) => {
        const w = ctx.measureText(letra).width;
        const k = tramo(t, 2 + i * 0.12, 2.6 + i * 0.12);
        rotulo(ctx, letra, x + w / 2, H * 0.42 - (1 - k) * 60 + Math.sin(t * 1.5 + i * 0.4) * 6, 150, '#ffcf1f', rebote(k), 0, k);
        x += w;
      });
      texto(ctx, 'Un cómic para jugar entre todos', W / 2, H * 0.56, 44, tramo(t, 5.5, 6.5));
      const k = tramo(t, 8, 9);
      rotulo(ctx, '📖 ¡Abrid el cómic y empezad a leer!', W / 2, H * 0.74, 70, '#fff', 0.9 + 0.1 * rebote(k), 0, k);
      fundido(ctx, t, dur, 1.2, 1);
    },
  };
}

/** Presentación de una batalla, antes de jugar. */
export function presentacionBatalla(n: number, nombre: string, color: string): Animacion {
  const dur = 6;
  return {
    duracion: dur,
    pintar(ctx, t) {
      rayos(ctx, t, color, '#111');
      lineasVelocidad(ctx, t, 0.35);
      // Temblor al caer el rótulo.
      const golpe = Math.max(0, 1 - (t - 0.45) * 4) * (t > 0.45 ? 1 : 0);
      ctx.save();
      ctx.translate((azar(Math.floor(t * 60)) - 0.5) * 30 * golpe, (azar(Math.floor(t * 60) + 1) - 0.5) * 30 * golpe);
      rotulo(ctx, `BATALLA ${n}`, W / 2, H * 0.4, 230, '#ffcf1f', rebote(tramo(t, 0.15, 0.55)) * (1 + Math.sin(t * 3) * 0.02), -0.05);
      ctx.restore();
      rotulo(ctx, nombre.toUpperCase(), W / 2, H * 0.6, 100, '#fff', rebote(tramo(t, 1.3, 1.7)), 0.03);
      rotulo(ctx, '¡A JUGAR!', W / 2, H * 0.8, 120, color, rebote(tramo(t, 3.6, 4)), -0.04);
      // Destello blanco al empezar.
      if (t < 0.25) { ctx.fillStyle = `rgba(255,255,255,${1 - t / 0.25})`; ctx.fillRect(0, 0, W, H); }
      fundido(ctx, t, dur, 0.01, 0.5);
    },
  };
}

/** Fin de una batalla: celebración y a seguir leyendo. */
export function finBatalla(n: number, pagina: number | undefined): Animacion {
  const dur = 8;
  return {
    duracion: dur,
    pintar(ctx, t) {
      fondoDegradado(ctx, '#ffcf1f', '#e5262b');
      trama(ctx, t, '#ffffff', 0.12);
      rayos(ctx, t * 0.5, 'rgba(255,255,255,.12)', 'rgba(255,255,255,0)');
      confeti(ctx, t, 140, 0.3);
      rotulo(ctx, '¡BATALLA', W / 2, H * 0.3, 200, '#fff', rebote(tramo(t, 0.2, 0.6)), -0.06);
      rotulo(ctx, 'SUPERADA!', W / 2, H * 0.5, 200, '#fff', rebote(tramo(t, 0.7, 1.1)), 0.04);
      for (let i = 0; i < 4; i++) {
        const k = rebote(tramo(t, 1.6 + i * 0.25, 2 + i * 0.25));
        if (k <= 0) continue;
        ctx.save();
        ctx.translate(W / 2 + (i - 1.5) * 150, H * 0.66);
        ctx.scale(k, k);
        ctx.fillStyle = COLORES[i];
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, 0, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (pagina) rotulo(ctx, `📖 Seguid leyendo en la página ${pagina}`, W / 2, H * 0.85, 76, '#fff', rebote(tramo(t, 3, 3.4)));
      texto(ctx, `Batalla ${n}`, W / 2, H * 0.12, 40, tramo(t, 0.5, 1));
      fundido(ctx, t, dur, 0.4, 1);
    },
  };
}

// ---------- Reproductor ----------

/** Reproduce animaciones en un lienzo (o un vídeo, si la animación lo trae). */
export class Reproductor {
  private actual?: { anim: Animacion; t: number; alAcabar: () => void };
  private lienzo: HTMLCanvasElement;
  private video: HTMLVideoElement;
  private lienzoCine: HTMLCanvasElement;
  private cine?: Reproduccion;

  constructor(lienzo: HTMLCanvasElement, video: HTMLVideoElement, lienzoCine: HTMLCanvasElement) {
    this.lienzo = lienzo;
    this.video = video;
    this.lienzoCine = lienzoCine;
  }

  get activa() {
    return !!this.actual;
  }

  reproducir(anim: Animacion, alAcabar: () => void) {
    this.parar();
    this.actual = { anim, t: 0, alAcabar };
    if (anim.cine !== undefined && CINEMATICS[anim.cine]) {
      // Cinemática con viñetas del cómic y música (cine.js). Pinta en su propio lienzo.
      this.lienzoCine.hidden = false;
      this.cine = playCinematic(this.lienzoCine, CINEMATICS[anim.cine], { onDone: () => this.saltar() });
      return;
    }
    this.lienzo.hidden = !!anim.video;
    this.video.hidden = !anim.video;
    if (anim.video) {
      this.video.src = import.meta.env.BASE_URL + anim.video;
      this.video.onended = () => this.saltar();
      this.video.onerror = () => { this.video.hidden = true; this.lienzo.hidden = false; anim.video = undefined; };
      this.video.play().catch(() => {});
    }
  }

  /** Termina la animación ya (botón de saltar). */
  saltar() {
    const a = this.actual;
    if (!a) return;
    this.parar();
    a.alAcabar();
  }

  parar() {
    this.actual = undefined;
    this.cine?.stop();
    this.cine = undefined;
    this.lienzoCine.hidden = true;
    this.video.pause();
    this.video.removeAttribute('src');
    this.lienzo.hidden = true;
    this.video.hidden = true;
  }

  frame(dt: number) {
    const a = this.actual;
    if (!a || a.anim.video || this.cine) return;
    a.t += dt;
    if (a.t >= a.anim.duracion) return this.saltar();
    const ctx = ajustar(this.lienzo);
    a.anim.pintar(ctx, a.t);
  }
}

/** Ajusta el lienzo a la pantalla y deja el contexto en coordenadas de 1920 × 1080. */
function ajustar(lienzo: HTMLCanvasElement) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = Math.round(lienzo.clientWidth * dpr), h = Math.round(lienzo.clientHeight * dpr);
  if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
  const ctx = lienzo.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  const k = Math.min(w / W, h / H);
  ctx.setTransform(k, 0, 0, k, (w - W * k) / 2, (h - H * k) / 2);
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  return ctx;
}
