// Animaciones hechas con código: inicio del cómic, presentación provisional y fin de cada batalla.
//
// La tele NO las pinta en directo: se graban a vídeo con `npm run videos` (ver
// scripts/grabar-videos.mjs) y la tele solo reproduce el MP4, que en un Firestick va por hardware.

export interface Animacion {
  /** Segundos. */
  duracion: number;
  /** Sonidos de cine.js en su segundo: [segundo, nombre]. Se graban con el vídeo. */
  sonidos?: [number, string][];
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
    sonidos: [[1, 'magic'], [2.2, 'sparkle'], [3.6, 'sparkle'], [5.5, 'dice'], [8, 'magic'], [8.4, 'boing']],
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
    sonidos: [[0, 'whoosh'], [0.45, 'thud'], [1.4, 'whip'], [3.7, 'fanfare']],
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

/** Fin de una batalla: cada una con lo suyo, y a seguir leyendo. */
export function finBatalla(n: number, pagina: number | undefined): Animacion {
  const fin = FINALES[n] ?? FINALES[1];
  const dur = 9;
  return {
    duracion: dur,
    sonidos: [[0.2, 'whoosh'], [0.6, 'thud'], ...fin.sonidos, [3.2, 'sparkle']],
    pintar(ctx, t) {
      fondoDegradado(ctx, fin.colores[0], fin.colores[1]);
      trama(ctx, t, '#ffffff', 0.1);
      rayos(ctx, t * 0.4, 'rgba(255,255,255,.1)', 'rgba(255,255,255,0)');
      fin.escena(ctx, t);
      rotulo(ctx, fin.titulo[0], W / 2, H * 0.2, 170, '#fff', rebote(tramo(t, 0.2, 0.6)), -0.05);
      rotulo(ctx, fin.titulo[1], W / 2, H * 0.36, 170, fin.acento, rebote(tramo(t, 0.6, 1)), 0.04);
      if (pagina) rotulo(ctx, `📖 Seguid leyendo en la página ${pagina}`, W / 2, H * 0.9, 70, '#fff', rebote(tramo(t, 3.4, 3.8)));
      texto(ctx, `Batalla ${n} superada`, W / 2, H * 0.06, 38, tramo(t, 0.5, 1));
      fundido(ctx, t, dur, 0.4, 1);
    },
  };
}

interface Final {
  titulo: [string, string];
  colores: [string, string];
  acento: string;
  sonidos: [number, string][];
  escena(ctx: CanvasRenderingContext2D, t: number): void;
}

const FINALES: Record<number, Final> = {
  // Batalla 1 · Escape room: el candado se abre y las 4 fichas vuelan a su casa del tablero.
  1: {
    titulo: ['¡HABÉIS', 'ESCAPADO!'],
    colores: ['#7a2230', '#1c0a14'],
    acento: '#ffcf1f',
    sonidos: [[1.4, 'zap'], [2.2, 'dice'], [2.5, 'dice'], [2.8, 'dice'], [3.1, 'dice'], [3.4, 'fanfare']],
    escena(ctx, t) {
      const cx = W / 2, cy = H * 0.64;
      tablero(ctx, cx, cy, 190, 0, tramo(t, 1.8, 2.2));
      // Candado que salta.
      const abre = tramo(t, 1.3, 1.6), cae = tramo(t, 1.6, 2.4);
      ctx.save();
      ctx.globalAlpha = 1 - cae;
      ctx.translate(cx, cy - cae * 120);
      ctx.rotate(cae * 0.6);
      ctx.strokeStyle = '#ddd';
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.arc(0, -90 - abre * 50, 60, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#f4c430';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(-95, -95, 190, 150, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(0, -30, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Las fichas vuelan desde fuera a cada cuarto del tablero.
      for (let i = 0; i < 4; i++) {
        const k = tramo(t, 2.1 + i * 0.3, 2.6 + i * 0.3);
        if (k <= 0) continue;
        const ang = (i + 0.5) * (Math.PI / 2);
        const x = lerp(cx + Math.cos(ang) * 900, cx + Math.cos(ang) * 120, k);
        const y = lerp(cy + Math.sin(ang) * 700, cy + Math.sin(ang) * 120, k) - Math.sin(k * Math.PI) * 160;
        ficha(ctx, x, y, 34, COLORES[i]);
      }
      if (t > 3.4) confeti(ctx, t, 90, 3.4);
    },
  },
  // Batalla 2 · Lluvia de recursos: llueven recursos y se llena la cesta con el contador.
  2: {
    titulo: ['¡COSECHA', 'COMPLETA!'],
    colores: ['#1f5fb8', '#0b1c3d'],
    acento: '#8ee05f',
    sonidos: [[1.2, 'magic'], [2, 'splat'], [2.6, 'splat'], [3.2, 'fanfare']],
    escena(ctx, t) {
      const recursos = ['🪵', '🌾', '🧱', '🐑', '⛏️', '💎'];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 46; i++) {
        const inicio = 1 + azar(i) * 2.2;
        const k = (t - inicio) / 1.1;
        if (k < 0 || k > 1) continue;
        const x = W / 2 + (azar(i + 7) - 0.5) * 900 * (1 - k);
        const y = lerp(-80, H * 0.66, k * k);
        ctx.font = `${70 + azar(i + 3) * 30}px system-ui, "Noto Color Emoji", sans-serif`;
        ctx.fillText(recursos[i % recursos.length], x, y);
      }
      // Cesta.
      const cx = W / 2, cy = H * 0.7;
      ctx.fillStyle = '#b5712c';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx - 260, cy - 60);
      ctx.lineTo(cx + 260, cy - 60);
      ctx.lineTo(cx + 200, cy + 110);
      ctx.lineTo(cx - 200, cy + 110);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (let i = 1; i < 4; i++) linea(ctx, { x: cx - 250 + i * 8, y: cy - 60 + i * 42 }, { x: cx + 250 - i * 8, y: cy - 60 + i * 42 });
      const total = Math.floor(999 * tramo(t, 1.2, 3.4));
      rotulo(ctx, `${total}`, cx, cy + 25, 90, '#ffcf1f', 1 + 0.05 * Math.sin(t * 12) * (t < 3.4 ? 1 : 0));
    },
  },
  // Batalla 3 · Plataformas en equipo: todos suben saltando de plataforma en plataforma a la bandera.
  3: {
    titulo: ['¡CIMA', 'ALCANZADA!'],
    colores: ['#2bb673', '#0d3a22'],
    acento: '#ffcf1f',
    sonidos: [[1.2, 'boing'], [1.6, 'boing'], [2, 'boing'], [2.4, 'boing'], [2.9, 'fanfare']],
    escena(ctx, t) {
      const plats = [[300, 960], [620, 860], [940, 760], [1260, 660], [1580, 560]];
      plats.forEach(([x, y], i) => {
        const k = rebote(tramo(t, 0.8 + i * 0.1, 1.1 + i * 0.1));
        ctx.fillStyle = '#8b5a2b';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(x - 120 * k, y, 240 * k, 34, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5fd35f';
        ctx.fillRect(x - 120 * k, y, 240 * k, 12);
      });
      // Bandera en la última.
      const [bx, by] = plats[4];
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 8;
      linea(ctx, { x: bx + 70, y: by }, { x: bx + 70, y: by - 220 });
      const ondea = Math.sin(t * 6) * 12;
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.moveTo(bx + 74, by - 220);
      ctx.quadraticCurveTo(bx + 150, by - 200 + ondea, bx + 220, by - 190);
      ctx.lineTo(bx + 74, by - 150);
      ctx.fill();
      ctx.stroke();
      // Tres amigos que saltan de una a otra, uno detrás de otro.
      ['#ff6fae', '#5ec8ff', '#ffcf1f'].forEach((c, j) => {
        const s = clamp01((t - 1.1 - j * 0.25) / 2.2) * (plats.length - 1);
        const i = Math.min(plats.length - 2, Math.floor(s)), f = s - i;
        const [x0, y0] = plats[i], [x1, y1] = plats[i + 1];
        const x = lerp(x0, x1, f) + (j - 1) * 50, y = lerp(y0, y1, f) - Math.sin(f * Math.PI) * 140;
        ctx.fillStyle = c;
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(x - 24, y - 90, 48, 90, 18);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe0c2';
        ctx.beginPath();
        ctx.arc(x, y - 112, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      if (t > 2.9) confeti(ctx, t, 80, 2.9);
    },
  },
  // Batalla 4 · La batalla final: un contador gigante que se dispara, corona y fuegos.
  4: {
    titulo: ['¡VICTORIA', 'FINAL!'],
    colores: ['#ff2e88', '#2a0a3a'],
    acento: '#ffcf1f',
    sonidos: [[1, 'riser'], [1.5, 'dice'], [2, 'dice'], [2.5, 'dice'], [3, 'zap'], [3.3, 'fanfare'], [4.5, 'sparkle'], [5.5, 'sparkle']],
    escena(ctx, t) {
      const k = tramo(t, 1, 3.2);
      const n = Math.floor(Math.pow(k, 3) * 9999999);
      rotulo(ctx, n.toLocaleString('es-ES'), W / 2, H * 0.7, 170, '#fff', 1 + (k < 1 ? 0.03 * Math.sin(t * 30) : 0));
      // Corona que cae al llegar al máximo.
      const c = rebote(tramo(t, 3.2, 3.6));
      if (c > 0) {
        ctx.save();
        ctx.translate(W / 2, H * 0.7 - 160);
        ctx.scale(c * 0.8, c * 0.8);
        ctx.fillStyle = '#ffcf1f';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(-130, 60);
        ctx.lineTo(-150, -50);
        ctx.lineTo(-70, 10);
        ctx.lineTo(0, -80);
        ctx.lineTo(70, 10);
        ctx.lineTo(150, -50);
        ctx.lineTo(130, 60);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Fuegos artificiales.
      for (let f = 0; f < 5; f++) {
        const t0 = 3.4 + f * 0.7, e = t - t0;
        if (e < 0 || e > 1.6) continue;
        const fx = 300 + azar(f + 50) * (W - 600), fy = 200 + azar(f + 60) * 300;
        ctx.globalAlpha = 1 - e / 1.6;
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2, r = e * 260;
          ctx.fillStyle = COLORES[(i + f) % 4];
          ctx.beginPath();
          ctx.arc(fx + Math.cos(a) * r, fy + Math.sin(a) * r + e * e * 60, 9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    },
  },
};

function ficha(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#111';
  ctx.lineWidth = r * 0.18;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function linea(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

/** Ajusta el lienzo y deja el contexto en coordenadas de 1920 × 1080. */
export function ajustar(lienzo: HTMLCanvasElement) {
  const w = lienzo.width, h = lienzo.height;
  const ctx = lienzo.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.setTransform(w / W, 0, 0, h / H, 0, 0);
  return ctx;
}
