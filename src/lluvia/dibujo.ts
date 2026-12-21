import { APARECE_S, BOCA_Y, LEVANTA_S, type Asalto, type Motor } from './motor.ts';
import { SPRITES, SUELO_Y, type Sprite } from './recursos.ts';
import { COLORES, PEDIDOS, reglas, type Recurso } from './reglas.ts';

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
function sprite(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, op: { fotograma?: number; espejo?: boolean; ancho?: number; giro?: number; escala?: number } = {}) {
  const img = imagen(s);
  if (!img) return;
  const frames = s.frames ?? 1, fw = img.naturalWidth / frames, f = (op.fotograma ?? 0) % frames;
  const e = op.escala ?? 1, w = (op.ancho ?? s.ancho) * e, h = s.alto * e;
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

/** Los ayudantes que juegan, para la leyenda de colores de la tele. */
export interface AyudanteVisto { nombre: string; color: number }

export function dibujar(lienzo: HTMLCanvasElement, m: Motor, ayudantes: AyudanteVisto[] = []) {
  if (lienzo.width !== ANCHO_LIENZO || lienzo.height !== ALTO_LIENZO) {
    lienzo.width = ANCHO_LIENZO;
    lienzo.height = ALTO_LIENZO;
  }
  const ctx = lienzo.getContext('2d', { alpha: false })!;
  ctx.setTransform(K, 0, 0, K, 0, 0);
  const fondo = imagen(SPRITES.fondo);
  if (fondo) ctx.drawImage(fondo, 0, 0, 1920, 1080);
  else { ctx.fillStyle = '#8fd3ff'; ctx.fillRect(0, 0, 1920, 1080); }

  // Cartas cayendo. Los ladrones con color llevan un marco grueso del color de su ayudante, que late.
  for (const c of m.cartas) {
    const s = SPRITES[c.k];
    if (c.color !== undefined) marcoColor(ctx, c.x, c.y, c.giro, COLORES[c.color].css, m.reloj);
    sprite(ctx, s, c.x, c.y + s.alto / 2, { giro: c.giro });
  }

  // María empuja el carro y Lucas va dentro.
  const sx = m.x + (m.sacudida > 0 ? Math.sin(m.reloj * 60) * 10 : 0), ancho = m.anchoCarro;
  const anda = Math.abs(m.destino - m.x) > 4;
  const fotograma = anda ? Math.floor(m.reloj * (SPRITES.maria.fps ?? 8)) : 0;
  // María empuja desde detrás; pegada a un borde, si no cabe detrás, tira del carro desde delante.
  const separa = ancho / 2 + SPRITES.maria.ancho * 0.35;
  let lado = m.mira >= 0 ? -1 : 1;
  const mx = sx + lado * separa;
  if (mx - SPRITES.maria.ancho / 2 < 0 || mx + SPRITES.maria.ancho / 2 > 1920) lado = -lado;
  sprite(ctx, SPRITES.maria, sx + lado * separa, SUELO_Y, { fotograma, espejo: m.mira < 0 });
  sprite(ctx, SPRITES.lucas, sx, BOCA_Y + SPRITES.lucas.alto * 0.17);
  // El ladrón que ha caído en el carro se levanta desde dentro.
  for (const a of m.asaltos) if (a.estado === 'levanta') ladron(ctx, a, m.reloj, sx);
  sprite(ctx, SPRITES.carro, sx, SUELO_Y, { ancho });
  for (const a of m.asaltos) if (a.estado !== 'levanta') ladron(ctx, a, m.reloj, sx);
  for (const e of m.estallidos) estallido(ctx, e.x, e.y, COLORES[e.color].css, e.t);

  pedido(ctx, m);
  carro(ctx, m);
  texto(ctx, `${m.puntos} / ${reglas.meta} PT`, 1880, 110, 78, '#ffe66d', 'right');
  const s = Math.ceil(m.tiempo);
  texto(ctx, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, 1880, 190, 60, s <= 20 ? '#ff5a4a' : '#fff', 'right');
  leyenda(ctx, ayudantes);
  if (m.tMensaje > 0 && m.fase === 'juego') mensaje(ctx, m.mensaje);

  if (m.fase === 'victoria') titulo(ctx, '¡ISLA CONSTRUIDA!', '#ffcf1f', m.t);
  if (m.fase === 'otraVez') {
    titulo(ctx, '¡SE ACABÓ EL TIEMPO!', '#ff6a5a', m.t);
    if (m.t > 0.8) texto(ctx, `${m.puntos} puntos. ¡Otra vez, con más tiempo!`, 960, 640, 64, '#fff');
  }
}

/** Marco del color del ayudante alrededor de una carta (centrada en x, y). */
function marcoColor(ctx: CanvasRenderingContext2D, x: number, y: number, giro: number, color: string, reloj: number) {
  const s = SPRITES.madera, late = 1 + Math.sin(reloj * 10) * 0.04;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  ctx.scale(late, late);
  ctx.fillStyle = color;
  ctx.strokeStyle = TINTA;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(-s.ancho / 2 - 16, -s.alto / 2 - 16, s.ancho + 32, s.alto + 32, 22);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Un ladrón del suelo: aparece en una nube, corre al carro (o se levanta de él) y huye con la bolsa. */
function ladron(ctx: CanvasRenderingContext2D, a: Asalto, reloj: number, carroX: number) {
  const s = SPRITES.ladronAnda, fotograma = Math.floor(reloj * (s.fps ?? 8));
  if (a.estado === 'aparece') {
    const p = Math.min(1, a.t / APARECE_S);
    ctx.fillStyle = `rgba(235,235,245,${0.9 * (1 - p * 0.6)})`;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2, r = 40 + p * 70;
      ctx.beginPath();
      ctx.arc(a.x + Math.cos(ang) * r, SUELO_Y - 90 + Math.sin(ang) * r * 0.6, 50 + p * 20, 0, Math.PI * 2);
      ctx.fill();
    }
    sprite(ctx, s, a.x, SUELO_Y, { escala: p, espejo: a.dir < 0 });
    if (p > 0.3) texto(ctx, '¡PUF!', a.x, SUELO_Y - 270, 70, '#fff');
    return;
  }
  if (a.estado === 'levanta') {
    const p = Math.min(1, a.t / LEVANTA_S);
    sprite(ctx, s, carroX, BOCA_Y + s.alto * (1 - p) * 0.9 + 20, { espejo: a.dir < 0 });
    return;
  }
  sprite(ctx, s, a.x, SUELO_Y, { fotograma, espejo: a.dir < 0 });
  if (a.estado === 'huye' && a.bolsa.length) texto(ctx, `+${a.bolsa.length}`, a.x, SUELO_Y - 250, 56, '#ff6a5a');
}

/** Un ladrón destruido por su ayudante: estrella de su color que se abre y se desvanece. */
function estallido(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, t: number) {
  const p = t / 0.6, r = 60 + p * 120;
  ctx.save();
  ctx.globalAlpha = 1 - p;
  ctx.fillStyle = color;
  ctx.strokeStyle = TINTA;
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2, rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (p < 0.8) texto(ctx, '¡ZAS!', x, y, 64, '#fff');
}

/** Quién es cada color, arriba a la derecha, debajo del tiempo. */
function leyenda(ctx: CanvasRenderingContext2D, ayudantes: AyudanteVisto[]) {
  ayudantes.slice(0, 8).forEach((a, i) => {
    const y = 262 + i * 52;
    ctx.fillStyle = COLORES[a.color].css;
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(1846, y - 18, 34, 36, 8);
    ctx.fill();
    ctx.stroke();
    texto(ctx, a.nombre, 1830, y, 40, '#fff', 'right');
  });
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
