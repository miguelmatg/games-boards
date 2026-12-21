import { AGUA, ORDEN_PARCHIS } from './acertijos.ts';
import type { Motor } from './motor.ts';
import { salas } from './salas.ts';
import { crearProyeccion, type Proyeccion } from './perspectiva.ts';
import type { Cuerpo, DefObjeto, DibujoFijo, DefSala } from './tipos.ts';

// Pinta la escena en un lienzo de referencia de 1920 × 1080, escalado a la pantalla.
// Con imágenes (fondo, sprites) las usa; si faltan o no han cargado, pinta placeholders.

export const ANCHO_REF = 1920;
export const ALTO_REF = 1080;

const imagenes = new Map<string, HTMLImageElement>();
/** Imagen ya cargada o undefined (y empieza a cargarla). Rutas relativas a public/. */
function imagen(src?: string): HTMLImageElement | undefined {
  if (!src) return undefined;
  let img = imagenes.get(src);
  if (!img) {
    img = new Image();
    img.src = import.meta.env.BASE_URL + src;
    imagenes.set(src, img);
  }
  return img.complete && img.naturalWidth ? img : undefined;
}

const proyecciones = new WeakMap<DefSala, Proyeccion>();
function proyeccion(sala: DefSala) {
  let p = proyecciones.get(sala);
  if (!p) proyecciones.set(sala, (p = crearProyeccion(sala)));
  return p;
}

export interface OpcionesDibujo {
  /** Muestra el rastro de Lucas y el área de choque (tecla D). */
  depurar?: boolean;
}

/**
 * Resolución interna del lienzo. Se pinta siempre a 1280 × 720 y el navegador lo escala a la
 * pantalla: en un Firestick o una tele antigua, pintar a 1080p (o al doble por la densidad de
 * píxeles) es lo que más cuesta.
 */
export const ANCHO_LIENZO = 1280;
export const ALTO_LIENZO = 720;
const K = ANCHO_LIENZO / ANCHO_REF;

/** El fondo de cada sala (decorado o imagen) se pinta una vez y se guarda. */
const fondos = new Map<DefSala, HTMLCanvasElement>();
function fondoDeSala(sala: DefSala, p: Proyeccion) {
  let c = fondos.get(sala);
  if (c) return c;
  const img = imagen(sala.fondo);
  if (sala.fondo && !img) return undefined; // la imagen aún no ha cargado: se pinta en directo
  c = document.createElement('canvas');
  c.width = ANCHO_LIENZO;
  c.height = ALTO_LIENZO;
  const g = c.getContext('2d')!;
  g.setTransform(K, 0, 0, K, 0, 0);
  if (img) g.drawImage(img, 0, 0, ANCHO_REF, ALTO_REF);
  else decorado(g, sala, p);
  parchisPared(g);
  fondos.set(sala, c);
  return c;
}

export function dibujar(lienzo: HTMLCanvasElement, m: Motor, op: OpcionesDibujo = {}) {
  if (lienzo.width !== ANCHO_LIENZO || lienzo.height !== ALTO_LIENZO) {
    lienzo.width = ANCHO_LIENZO;
    lienzo.height = ALTO_LIENZO;
  }
  const ctx = lienzo.getContext('2d', { alpha: false })!;
  const sala = m.sala, p = proyeccion(sala);
  // El fondo de la sala siguiente se va cargando para que no aparezca tarde al cruzar la puerta.
  if (sala.siguiente) imagen(salas[sala.siguiente].fondo);
  const fondo = fondoDeSala(sala, p);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (fondo) ctx.drawImage(fondo, 0, 0);
  ctx.setTransform(K, 0, 0, K, 0, 0);
  ctx.save();
  if (!fondo) { decorado(ctx, sala, p); parchisPared(ctx); }

  // Lo cercano no brilla ni dice su nombre: hay que tocarlo para descubrir qué es.
  // Lo plano (alfombras, casillas) va pegado al suelo, debajo de todo.
  for (const o of sala.objetos) {
    if (!o.plano) continue;
    if (o.id === 'roja-alfombra' && m.alfombraLevantada) casillasAlfombra(ctx, p, o, m);
    else if (o.id === 'verde-camino') caminoVerde(ctx, p, o, m);
    else objetoPlano(ctx, p, o, m.resueltos.has(o.id));
  }

  // La puerta es parte de la pared: todo lo demás pasa por delante.
  for (const o of sala.objetos) {
    if (!o.enPared) continue;
    imagen(o.enPared.abierta.src);
    dibujoFijo(ctx, m.fichas.has(sala.id) ? o.enPared.abierta : o.enPared.cerrada);
  }

  // El resto, del fondo hacia delante para que lo cercano tape lo lejano.
  type Pieza = { z: number; pintar: () => void };
  const piezas: Pieza[] = sala.objetos
    .filter((o) => !o.plano && !o.enPared)
    .map((o) => ({ z: o.z, pintar: () => objeto(ctx, p, o, m.resueltos.has(o.id)) }));
  for (const c of [m.madre, m.lucas]) piezas.push({ z: c.z, pintar: () => personaje(ctx, p, c) });
  piezas.sort((a, b) => b.z - a.z).forEach((x) => x.pintar());

  if (op.depurar) depuracion(ctx, p, m);
  hud(ctx, m);

  if (m.fundido > 0) {
    ctx.fillStyle = `rgba(0,0,0,${m.fundido})`;
    ctx.fillRect(0, 0, ANCHO_REF, ALTO_REF);
  }
  ctx.restore();
}

// ---------- Decorado placeholder ----------

function decorado(ctx: CanvasRenderingContext2D, s: DefSala, p: Proyeccion) {
  const [fi, fd, dd, di] = s.suelo;
  const techo = 90;
  // Paredes laterales y techo.
  ctx.fillStyle = sombra(s.colorPared, -0.25);
  ctx.fillRect(0, 0, ANCHO_REF, ALTO_REF);
  ctx.fillStyle = sombra(s.colorPared, -0.4);
  poligono(ctx, [{ x: 0, y: 0 }, { x: ANCHO_REF, y: 0 }, { x: fd.x, y: techo }, { x: fi.x, y: techo }]);
  // Pared del fondo.
  ctx.fillStyle = s.colorPared;
  ctx.fillRect(fi.x, techo, fd.x - fi.x, fi.y - techo);
  // Suelo con baldosas en perspectiva.
  ctx.fillStyle = s.colorSuelo;
  poligono(ctx, [fi, fd, dd, di]);
  ctx.strokeStyle = 'rgba(0,0,0,.18)';
  ctx.lineWidth = 2;
  for (let x = 1; x < s.ancho; x++) linea(ctx, p.aPantalla(x, 0), p.aPantalla(x, s.fondoM));
  for (let z = 1; z < s.fondoM; z++) linea(ctx, p.aPantalla(0, z), p.aPantalla(s.ancho, z));
  // Aristas de la habitación.
  ctx.strokeStyle = 'rgba(0,0,0,.45)';
  ctx.lineWidth = 4;
  linea(ctx, fi, { x: fi.x, y: techo });
  linea(ctx, fd, { x: fd.x, y: techo });
  linea(ctx, fi, di);
  linea(ctx, fd, dd);
  linea(ctx, { x: fi.x, y: techo }, { x: 0, y: 0 });
  linea(ctx, { x: fd.x, y: techo }, { x: ANCHO_REF, y: 0 });
  // Rótulo de la sala en la pared.
  ctx.fillStyle = s.color;
  ctx.globalAlpha = 0.25;
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(s.nombre.toUpperCase(), (fi.x + fd.x) / 2, techo + 90);
  ctx.globalAlpha = 1;
}

/** El parchís del juego colgado en la pared del fondo, para saber cómo van sus colores (↻ = agujas del reloj). */
function parchisPared(ctx: CanvasRenderingContext2D, x = 1255, y = 150, lado = 100) {
  const m = lado / 2, [a, b, c, d] = ORDEN_PARCHIS.map((k) => HEX[k]);
  ctx.fillStyle = '#f4efe2';
  ctx.fillRect(x - 5, y - 5, lado + 10, lado + 10);
  ([[a, 0, 0], [b, m, 0], [c, m, m], [d, 0, m]] as const).forEach(([col, dx, dy]) => {
    ctx.fillStyle = col;
    ctx.fillRect(x + dx + 2, y + dy + 2, m - 4, m - 4);
  });
  ctx.strokeStyle = 'rgba(0,0,0,.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 5, y - 5, lado + 10, lado + 10);
  ctx.font = `900 ${Math.round(lado * 0.6)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#000';
  ctx.strokeText('↻', x + m, y + m + 2);
  ctx.fillStyle = '#fff';
  ctx.fillText('↻', x + m, y + m + 2);
  ctx.textBaseline = 'alphabetic';
}

// ---------- Caché de dibujos ----------
// Los objetos, emojis y textos no cambian de un fotograma a otro: se pintan una vez en un lienzo
// aparte y luego solo se copian. Escribir texto y emojis en cada fotograma es lo que más cuesta
// en una tele lenta.

const cache = new Map<string, HTMLCanvasElement>();

/** Pinta (una sola vez) lo que hay en el rectángulo x, y, w, h (coordenadas de 1920 × 1080). */
function cacheado(ctx: CanvasRenderingContext2D, clave: string, x: number, y: number, w: number, h: number, pintar: (g: CanvasRenderingContext2D) => void) {
  let c = cache.get(clave);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * K));
    c.height = Math.max(1, Math.ceil(h * K));
    const g = c.getContext('2d')!;
    g.setTransform(K, 0, 0, K, -x * K, -y * K);
    pintar(g);
    cache.set(clave, c);
  }
  ctx.drawImage(c, x, y, w, h);
}

const medidas = new Map<string, number>();
let medidor: CanvasRenderingContext2D | null = null;

/** Ancho de un texto con una fuente (se mide una sola vez). */
function medir(texto: string, fuente: string): number {
  const clave = fuente + '|' + texto;
  let w = medidas.get(clave);
  if (w === undefined) {
    medidor ??= document.createElement('canvas').getContext('2d')!;
    medidor.font = fuente;
    w = medidor.measureText(texto).width;
    medidas.set(clave, w);
  }
  return w;
}

/** Cartel con un texto (los mensajes de la habitación). */
function cartel(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tam: number, color: string) {
  const w = Math.ceil(medir(texto, `700 ${tam}px system-ui, sans-serif`) + tam * 1.4), h = Math.ceil(tam * 1.7);
  cacheado(ctx, `cartel|${tam}|${color}|${texto}`, x - w / 2, y - h / 2, w, h, (c) => {
    c.fillStyle = 'rgba(10,5,30,.85)';
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, h / 3.5);
    c.fill();
    c.font = `700 ${tam}px system-ui, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(texto, x, y + 1);
  });
}

// ---------- Objetos ----------

function dibujoFijo(ctx: CanvasRenderingContext2D, d?: DibujoFijo) {
  const img = imagen(d?.src);
  if (!d || !img) return false;
  ctx.drawImage(img, d.x, d.y, d.ancho, d.alto);
  return true;
}

function objetoPlano(ctx: CanvasRenderingContext2D, p: Proyeccion, o: DefObjeto, resuelto: boolean) {
  if (dibujoFijo(ctx, o.enSuelo)) return;
  const a = o.ancho / 2, b = o.alto / 2;
  const esquinas = [p.aPantalla(o.x - a, o.z + b), p.aPantalla(o.x + a, o.z + b), p.aPantalla(o.x + a, o.z - b), p.aPantalla(o.x - a, o.z - b)];
  const xs = esquinas.map((q) => q.x), ys = esquinas.map((q) => q.y);
  const x0 = Math.min(...xs) - 8, y0 = Math.min(...ys) - 8, w = Math.max(...xs) + 8 - x0, h = Math.max(...ys) + 8 - y0;
  const c = p.aPantalla(o.x, o.z), tam = p.escala(o.x, o.z) * 0.6;
  cacheado(ctx, `plano|${o.id}|${resuelto}`, x0, y0, w, h, (g) => {
    g.fillStyle = resuelto ? 'rgba(80,220,120,.55)' : 'rgba(255,255,255,.16)';
    poligono(g, esquinas);
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 3;
    g.stroke();
    emoji(g, o.emoji, c.x, c.y, tam);
  });
}

// ---------- Acertijos de suelo ----------

const HEX: Record<string, string> = { roja: '#e63946', azul: '#2a7de1', verde: '#2bb673', amarilla: '#f4c430' };

/** Cuadrilátero de una celda del suelo, de (x0, z0) a (x1, z1) en metros. */
function celda(ctx: CanvasRenderingContext2D, p: Proyeccion, x0: number, z0: number, x1: number, z1: number, relleno: string, borde?: string) {
  ctx.fillStyle = relleno;
  poligono(ctx, [p.aPantalla(x0, z1), p.aPantalla(x1, z1), p.aPantalla(x1, z0), p.aPantalla(x0, z0)]);
  if (borde) { ctx.strokeStyle = borde; ctx.lineWidth = 4; ctx.stroke(); }
}

/**
 * La alfombra levantada: debajo, un trozo del camino del parchís con 3 casillas. Se ven las fichas
 * que la protagonista va poniendo en el panel; al resolverlo, las casillas brillan.
 */
function casillasAlfombra(ctx: CanvasRenderingContext2D, p: Proyeccion, o: DefObjeto, m: Motor) {
  const resuelto = m.resueltos.has(o.id), panel = m.paneles.get(o.id);
  const huecos = panel?.tipo === 'huecos' ? panel.huecos : [null, null, null];
  const x0 = o.x - o.ancho / 2, z0 = o.z - o.alto / 2, w = o.ancho / huecos.length;
  // Debajo, una base oscura para que no se transparente el suelo pintado.
  celda(ctx, p, x0, z0 + o.alto * 0.2, x0 + o.ancho, z0 + o.alto * 0.8, '#2b1d1a');
  huecos.forEach((c, i) => {
    const cx = x0 + i * w;
    celda(ctx, p, cx + 0.08, z0 + o.alto * 0.25, cx + w - 0.08, z0 + o.alto * 0.75,
      c ? HEX[c] : '#f4efe2', resuelto ? '#fff' : 'rgba(0,0,0,.45)');
  });
}

/**
 * El agua de la habitación verde, con su cuadrícula apenas marcada. El camino no se ve: solo se
 * ven los nenúfares que María ya ha pisado bien (quien tiene las huellas la guía hablando).
 * Una vez cruzada, el camino entero queda a la vista para poder volver.
 */
function caminoVerde(ctx: CanvasRenderingContext2D, p: Proyeccion, o: DefObjeto, m: Motor) {
  const x0 = o.x - o.ancho / 2, z0 = o.z - o.alto / 2, w = o.ancho / AGUA.columnas, h = o.alto / AGUA.carriles;
  if (!imagen(m.sala.fondo)) celda(ctx, p, x0, z0, x0 + o.ancho, z0 + o.alto, '#2f8fd0', 'rgba(0,0,0,.35)');
  ctx.strokeStyle = 'rgba(255,255,255,.3)';
  ctx.lineWidth = 2;
  for (let c = 1; c < AGUA.columnas; c++) linea(ctx, p.aPantalla(x0 + c * w, z0), p.aPantalla(x0 + c * w, z0 + o.alto));
  for (let f = 1; f < AGUA.carriles; f++) linea(ctx, p.aPantalla(x0, z0 + f * h), p.aPantalla(x0 + o.ancho, z0 + f * h));
  const hoja = imagen('assets/escape/nenufar.webp');
  const nenufares = m.resueltos.has(o.id) ? m.partida.camino : m.pisadasAgua;
  for (const k of nenufares) {
    const cx = x0 + k.c * w, cz = z0 + k.f * h;
    if (hoja) tumbado(ctx, p, hoja, cx + w / 2, cz + h / 2, w, w);
    else celda(ctx, p, cx + 0.08, cz + 0.1, cx + w - 0.08, cz + h - 0.1, '#4ad66d', '#1d6b3a');
  }
}

/** Imagen vista desde arriba, tumbada en el suelo con centro en (x, z). Vale para cosas pequeñas. */
function tumbado(ctx: CanvasRenderingContext2D, p: Proyeccion, img: HTMLImageElement, x: number, z: number, ancho: number, fondo: number) {
  const c = p.aPantalla(x, z);
  const i = p.aPantalla(x - ancho / 2, z), d = p.aPantalla(x + ancho / 2, z);
  const a = p.aPantalla(x, z + fondo / 2), b = p.aPantalla(x, z - fondo / 2);
  ctx.save();
  ctx.transform(d.x - i.x, d.y - i.y, b.x - a.x, b.y - a.y, c.x, (a.y + b.y) / 2);
  ctx.drawImage(img, -0.5, -0.5, 1, 1);
  ctx.restore();
}

function objeto(ctx: CanvasRenderingContext2D, p: Proyeccion, o: DefObjeto, resuelto: boolean) {
  if (dibujoFijo(ctx, o.enSuelo)) return;
  const base = p.aPantalla(o.x, o.z), e = p.escala(o.x, o.z);
  const ancho = o.ancho * e, y = base.y - (o.elevacion ?? 0) * e;
  // El dibujo ya resuelto se pide desde el principio, para que no tarde en aparecer.
  const abierto = imagen(o.imagen?.resuelto?.src), cambia = resuelto && !!abierto;
  const def = cambia ? o.imagen?.resuelto : o.imagen, img = cambia ? abierto : imagen(def?.src);
  if (img && def) {
    if (!o.elevacion) sombraSuelo(ctx, base.x, base.y, ancho * 0.55, ancho * 0.12);
    const w = def.ancho * e, h = (w * img.naturalHeight) / img.naturalWidth;
    ctx.drawImage(img, base.x - w / 2, y - h, w, h);
    if (resuelto) marcaResuelto(ctx, base.x + w / 2 - 14, y - h + 14);
    return;
  }
  const alto = o.alto * e, tam = Math.min(alto, ancho) * 0.6;
  const x0 = base.x - ancho * 0.6 - 6, y0 = y - alto - 6, w = ancho * 1.2 + 12, h = base.y + ancho * 0.12 + 6 - y0;
  cacheado(ctx, `obj|${o.id}|${resuelto}`, x0, y0, w, h, (g) => {
    if (!o.elevacion) sombraSuelo(g, base.x, base.y, ancho * 0.55, ancho * 0.12);
    g.fillStyle = resuelto ? '#3d8a5a' : 'rgba(250,240,220,.92)';
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(base.x - ancho / 2, y - alto, ancho, alto, Math.min(14, ancho / 6));
    g.fill();
    g.stroke();
    emoji(g, o.emoji, base.x, y - alto / 2, tam);
  });
}

/** Un ✓ verde en la esquina de lo que ya está resuelto. */
function marcaResuelto(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const r = 24;
  cacheado(ctx, `hecho|${Math.round(x)}|${Math.round(y)}`, x - r - 4, y - r - 4, r * 2 + 8, r * 2 + 8, (g) => {
    g.fillStyle = '#2bb673';
    g.strokeStyle = '#29221c';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = '#fff';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x - 11, y + 1);
    g.lineTo(x - 3, y + 9);
    g.lineTo(x + 12, y - 9);
    g.stroke();
  });
}

// ---------- Personajes ----------

function personaje(ctx: CanvasRenderingContext2D, p: Proyeccion, c: Cuerpo) {
  const pie = p.aPantalla(c.x, c.z), e = p.escala(c.x, c.z);
  const alto = c.def.altura * e;
  sombraSuelo(ctx, pie.x, pie.y, c.def.radio * e * 1.3, c.def.radio * e * 0.4);
  const sp = c.def.sprite, img = imagen(sp?.src);
  if (sp && img) {
    const fila = c.dir === 'izquierda' ? (sp.filas.izquierda ?? sp.filas.derecha) : sp.filas[c.dir];
    const espejo = c.dir === 'izquierda' && sp.filas.izquierda === undefined;
    const frame = c.paso > 0 ? Math.floor(c.paso * sp.fps * 2) % sp.frames : (sp.quieto ?? 0);
    const w = (alto * sp.frameAncho) / sp.frameAlto;
    ctx.save();
    ctx.translate(pie.x, pie.y);
    if (espejo) ctx.scale(-1, 1);
    ctx.drawImage(img, frame * sp.frameAncho, fila * sp.frameAlto, sp.frameAncho, sp.frameAlto, -w / 2, -alto, w, alto);
    ctx.restore();
    return;
  }
  // Placeholder: cuerpo y cabeza. Rebota un poco al andar.
  const bote = c.paso > 0 ? Math.abs(Math.sin(c.paso * 9)) * alto * 0.04 : 0;
  const y = pie.y - bote, cuerpoA = alto * 0.62, cabeza = alto * 0.19, ancho = alto * 0.34;
  ctx.fillStyle = c.def.color;
  ctx.strokeStyle = 'rgba(0,0,0,.6)';
  ctx.lineWidth = Math.max(2, e * 0.03);
  ctx.beginPath();
  ctx.roundRect(pie.x - ancho / 2, y - cuerpoA, ancho, cuerpoA, ancho / 2.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe0c2';
  ctx.beginPath();
  ctx.arc(pie.x, y - cuerpoA - cabeza * 0.9, cabeza, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Ojos hacia donde mira.
  const mx = c.dir === 'derecha' ? 0.4 : c.dir === 'izquierda' ? -0.4 : 0;
  if (c.dir !== 'arriba') {
    ctx.fillStyle = '#222';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(pie.x + (mx + s * 0.32) * cabeza, y - cuerpoA - cabeza, cabeza * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---------- HUD ----------

function hud(ctx: CanvasRenderingContext2D, m: Motor) {
  // Fichas conseguidas, arriba a la izquierda.
  const colores = { roja: '#e63946', azul: '#2a7de1', verde: '#2bb673', amarilla: '#f4c430' } as const;
  (Object.keys(colores) as (keyof typeof colores)[]).forEach((c, i) => {
    const img = imagen(`assets/escape/ficha-${c}.webp`);
    if (img) {
      // Sin conseguir, solo se adivina.
      const h = 88, w = (h * img.naturalWidth) / img.naturalHeight;
      ctx.globalAlpha = m.fichas.has(c) ? 1 : 0.28;
      ctx.drawImage(img, 60 + i * 70 - w / 2, 20, w, h);
      ctx.globalAlpha = 1;
      return;
    }
    ctx.beginPath();
    ctx.arc(60 + i * 70, 60, 26, 0, Math.PI * 2);
    ctx.fillStyle = m.fichas.has(c) ? colores[c] : 'rgba(255,255,255,.12)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = colores[c];
    ctx.stroke();
  });
  if (m.mensaje) cartel(ctx, m.mensaje, ANCHO_REF / 2, 155, 38, '#fff');
}

function depuracion(ctx: CanvasRenderingContext2D, p: Proyeccion, m: Motor) {
  ctx.strokeStyle = '#0ff';
  ctx.lineWidth = 2;
  for (const c of [m.madre, m.lucas]) {
    const a = p.aPantalla(c.x - c.def.radio, c.z), b = p.aPantalla(c.x + c.def.radio, c.z), q = p.aPantalla(c.x, c.z);
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, (b.x - a.x) / 2, (b.x - a.x) / 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#0ff';
  ctx.font = '600 24px ui-monospace, monospace';
  ctx.textAlign = 'left';
  const v = Math.hypot(m.lucas.vx, m.lucas.vz).toFixed(2);
  const d = Math.hypot(m.madre.x - m.lucas.x, m.madre.z - m.lucas.z).toFixed(2);
  ctx.fillText(`Lucas: v=${v} m/s · distancia=${d} m`, 30, ALTO_REF - 30);
}

// ---------- Utilidades ----------

function emoji(ctx: CanvasRenderingContext2D, e: string, x: number, y: number, tam: number) {
  if (!e || tam <= 4) return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${tam}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.fillText(e, x, y);
  ctx.textBaseline = 'alphabetic';
}

function sombraSuelo(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function poligono(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]) {
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
  ctx.closePath();
  ctx.fill();
}

function linea(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

/** Aclara (k > 0) u oscurece (k < 0) un color #rrggbb. */
function sombra(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
