import { BOCA_Y, type Motor } from './motor.ts';
import { SPRITES, SUELO_Y, type Sprite } from './recursos.ts';
import { DEF_AYUDA, PEDIDOS, reglas, type Recurso } from './reglas.ts';

// Pinta Lluvia de recursos. Se pinta a 1280 × 720 (el navegador lo escala a la tele) con
// coordenadas de 1920 × 1080. Los textos se pintan una vez y luego solo se copian: escribir
// texto en cada fotograma es lo que más cuesta en un Firestick.

const ANCHO_LIENZO = 1280, ALTO_LIENZO = 720, K = ANCHO_LIENZO / 1920;
const TINTA = '#1d1230';
const FUENTE = 'Bangers, Impact, system-ui, sans-serif';

// ---------- Imágenes ----------

const imagenes = new Map<string, HTMLImageElement>();
function imagen(s: Sprite): HTMLImageElement | undefined {
  let img = imagenes.get(s.src);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = import.meta.env.BASE_URL + s.src;
    imagenes.set(s.src, img);
  }
  return img.complete && img.naturalWidth ? img : undefined;
}

/** Empieza a descargar todas las imágenes (al abrir la tele, para que estén al llegar). */
export function precargar() {
  for (const s of Object.values(SPRITES)) imagen(s);
  // La fuente del cómic: cuando llega, se vuelven a pintar los textos guardados.
  const f = new FontFace('Bangers', `url(${import.meta.env.BASE_URL}assets/fuentes/bangers.woff2)`);
  f.load().then((cargada) => { document.fonts.add(cargada); textos.clear(); }).catch(() => { /* sin fuente: Impact */ });
}

/**
 * Pinta un sprite con el centro abajo en (x, y). `fotograma` elige el de la tira; `espejo`
 * le da la vuelta. Si la imagen aún no ha llegado, no pinta nada.
 */
function sprite(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, op: { fotograma?: number; espejo?: boolean; ancho?: number; giro?: number } = {}) {
  const img = imagen(s);
  if (!img) return;
  const frames = s.frames ?? 1, fw = img.naturalWidth / frames, f = (op.fotograma ?? 0) % frames;
  const w = op.ancho ?? s.ancho, h = s.alto;
  if (!op.espejo && !op.giro) {
    ctx.drawImage(img, f * fw, 0, fw, img.naturalHeight, x - w / 2, y - h, w, h);
    return;
  }
  ctx.save();
  ctx.translate(x, y - h / 2);
  if (op.giro) ctx.rotate(op.giro);
  if (op.espejo) ctx.scale(-1, 1);
  ctx.drawImage(img, f * fw, 0, fw, img.naturalHeight, -w / 2, -h / 2, w, h);
  ctx.restore();
}

// ---------- Textos guardados ----------

const textos = new Map<string, HTMLCanvasElement>();
type Alinear = 'left' | 'center' | 'right';

/** Texto de cómic con borde. Se pinta una vez y luego se copia. */
function texto(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, tam: number, color: string, alinear: Alinear = 'center', escala = 1) {
  const clave = `${tam}|${color}|${t}`;
  let c = textos.get(clave);
  if (!c) {
    const fuente = `${tam}px ${FUENTE}`, borde = Math.max(4, tam * 0.14);
    const m = document.createElement('canvas').getContext('2d')!;
    m.font = fuente;
    const w = m.measureText(t).width + borde * 2 + 4, h = tam * 1.35 + borde * 2;
    c = document.createElement('canvas');
    c.width = Math.ceil(w * K);
    c.height = Math.ceil(h * K);
    const g = c.getContext('2d')!;
    g.scale(K, K);
    g.font = fuente;
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = borde;
    g.strokeStyle = TINTA;
    g.fillStyle = color;
    g.strokeText(t, borde + 2, h / 2);
    g.fillText(t, borde + 2, h / 2);
    textos.set(clave, c);
  }
  const w = (c.width / K) * escala, h = (c.height / K) * escala;
  const x0 = alinear === 'left' ? x : alinear === 'right' ? x - w : x - w / 2;
  ctx.drawImage(c, x0, y - h / 2, w, h);
}

/** Cartel oscuro con un mensaje, abajo del todo. */
function mensaje(ctx: CanvasRenderingContext2D, t: string) {
  const clave = `msg|${t}`;
  let c = textos.get(clave);
  if (!c) {
    const tam = 40, fuente = `700 ${tam}px system-ui, sans-serif`;
    const m = document.createElement('canvas').getContext('2d')!;
    m.font = fuente;
    const w = m.measureText(t).width + 70, h = 74;
    c = document.createElement('canvas');
    c.width = Math.ceil(w * K);
    c.height = Math.ceil(h * K);
    const g = c.getContext('2d')!;
    g.scale(K, K);
    g.fillStyle = 'rgba(20,10,45,.82)';
    g.beginPath();
    g.roundRect(0, 0, w, h, 22);
    g.fill();
    g.font = fuente;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillText(t, w / 2, h / 2 + 2);
    textos.set(clave, c);
  }
  ctx.drawImage(c, 960 - c.width / K / 2, 1080 - 64 - c.height / K / 2, c.width / K, c.height / K);
}

// ---------- Escena ----------

export function dibujar(lienzo: HTMLCanvasElement, m: Motor) {
  if (lienzo.width !== ANCHO_LIENZO || lienzo.height !== ALTO_LIENZO) {
    lienzo.width = ANCHO_LIENZO;
    lienzo.height = ALTO_LIENZO;
  }
  const ctx = lienzo.getContext('2d', { alpha: false })!;
  ctx.setTransform(K, 0, 0, K, 0, 0);
  const fondo = imagen(SPRITES.fondo);
  if (fondo) ctx.drawImage(fondo, 0, 0, 1920, 1080);
  else { ctx.fillStyle = '#8fd3ff'; ctx.fillRect(0, 0, 1920, 1080); }

  // Cartas cayendo. Con el imán, las que sirven brillan.
  const faltan = m.activa.iman > 0 ? m.faltan() : [];
  for (const c of m.cartas) {
    const s = SPRITES[c.k];
    if (c.k !== 'ladron' && faltan.includes(c.k)) {
      ctx.fillStyle = 'rgba(255,106,213,.45)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, s.alto * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
    sprite(ctx, s, c.x, c.y + s.alto / 2, { giro: c.giro });
  }

  // María empuja el carro y Lucas va dentro.
  const sx = m.x + (m.sacudida > 0 ? Math.sin(m.reloj * 60) * 10 : 0), ancho = m.anchoCarro;
  const anda = Math.abs(m.destino - m.x) > 4;
  const fotograma = anda ? Math.floor(m.reloj * (SPRITES.maria.fps ?? 8)) : 0;
  const lado = m.mira >= 0 ? -1 : 1;
  sprite(ctx, SPRITES.maria, sx + lado * (ancho / 2 + SPRITES.maria.ancho * 0.35), SUELO_Y, { fotograma, espejo: m.mira < 0 });
  sprite(ctx, SPRITES.lucas, sx, BOCA_Y + SPRITES.lucas.alto * 0.17);
  sprite(ctx, SPRITES.carro, sx, SUELO_Y, { ancho });

  // El perro cruza la pantalla.
  if (m.activa.perro > 0) {
    const p = 1 - m.activa.perro / DEF_AYUDA.perro.dura;
    sprite(ctx, SPRITES.perro, -200 + p * 2320, SUELO_Y, { fotograma: Math.floor(m.reloj * (SPRITES.perro.fps ?? 8)) });
    texto(ctx, '¡GUAU!', 960, 330, 110, '#fff');
  }

  pedido(ctx, m);
  carro(ctx, m);
  texto(ctx, `${m.puntos} / ${reglas.meta} PT`, 1880, 110, 78, '#ffe66d', 'right');
  const s = Math.ceil(m.tiempo);
  texto(ctx, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, 1880, 190, 60, s <= 20 ? '#ff5a4a' : '#fff', 'right');
  if (m.tMensaje > 0 && m.fase === 'juego') mensaje(ctx, m.mensaje);

  if (m.fase === 'victoria') titulo(ctx, '¡ISLA CONSTRUIDA!', '#ffcf1f', m.t);
  if (m.fase === 'otraVez') {
    titulo(ctx, '¡SE ACABÓ EL TIEMPO!', '#ff6a5a', m.t);
    if (m.t > 0.8) texto(ctx, `${m.puntos} puntos. ¡Otra vez, con más tiempo!`, 960, 640, 64, '#fff');
  }
}

/** El pedido de arriba a la izquierda: qué se construye y qué cartas faltan. */
function pedido(ctx: CanvasRenderingContext2D, m: Motor) {
  const pd = PEDIDOS[m.pedido];
  const tam = 1 + Math.max(0, m.construido) * 0.25;
  ctx.save();
  ctx.translate(40, 34);
  ctx.scale(tam, tam);
  const w = 230 + pd.cartas.length * 92;
  ctx.fillStyle = '#fff3c2';
  ctx.strokeStyle = TINTA;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, 150, 22);
  ctx.fill();
  ctx.stroke();
  texto(ctx, pd.nombre.toUpperCase(), 22, 52, 58, '#ffe66d', 'left');
  texto(ctx, `+${pd.puntos} PT`, 22, 112, 40, '#fff', 'left');
  // Se marcan de izquierda a derecha las que ya están en el carro.
  const enCarro = [...m.mano];
  pd.cartas.forEach((r, i) => {
    const j = enCarro.indexOf(r), tiene = j >= 0;
    if (tiene) enCarro.splice(j, 1);
    ctx.globalAlpha = tiene ? 1 : 0.4;
    miniCarta(ctx, r, 230 + i * 92 + 40, 75, 0.48);
    ctx.globalAlpha = 1;
    if (tiene) texto(ctx, '✓', 230 + i * 92 + 62, 118, 44, '#4ad66d');
  });
  ctx.restore();
}

/** Lo que llevan en el carro, debajo del pedido. */
function carro(ctx: CanvasRenderingContext2D, m: Motor) {
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.strokeStyle = TINTA;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(40, 210, reglas.mano * 76 + 24, 110, 18);
  ctx.fill();
  ctx.stroke();
  m.mano.forEach((r, i) => miniCarta(ctx, r, 40 + 50 + i * 76, 265, 0.42));
  texto(ctx, `EN EL CARRO ${m.mano.length}/${reglas.mano}`, 44, 350, 34, '#fff', 'left');
}

function miniCarta(ctx: CanvasRenderingContext2D, r: Recurso, x: number, y: number, escala: number) {
  const s = SPRITES[r], img = imagen(s);
  if (img) ctx.drawImage(img, x - (s.ancho * escala) / 2, y - (s.alto * escala) / 2, s.ancho * escala, s.alto * escala);
}

/** Título grande que entra rebotando. */
function titulo(ctx: CanvasRenderingContext2D, t: string, color: string, tiempo: number) {
  ctx.fillStyle = 'rgba(20,10,45,.35)';
  ctx.fillRect(0, 0, 1920, 1080);
  const p = Math.min(1, tiempo / 0.4), rebote = 1 + Math.sin(p * Math.PI) * 0.25;
  texto(ctx, t, 960, 480, 150, color, 'center', p * rebote);
}
