import { type Efecto, type Motor, type Muneco } from './motor.ts';
import { ALTO, ANCHO, crearNivel, LUCAS, MARIA, NIVELES, OTROS, T, type Aspecto, type Bloque } from './niveles.ts';

// Pinta «Juntos hasta la puerta». El mundo mide 800 × 450 y se pinta en un lienzo de 1280 × 720
// (el navegador lo estira a la tele). Lo que no se mueve (fondo y suelo) se pinta una vez por
// nivel, y los textos una vez y luego solo se copian: así va bien también en un Firestick.

const ANCHO_LIENZO = 1280, ALTO_LIENZO = 720, K = ANCHO_LIENZO / ANCHO;
const TINTA = '#161616';
const FUENTE = 'Bangers, Impact, system-ui, sans-serif';
const PAL = ['#e4312b', '#ffcf1f', '#2fa84f', '#2b6cd8'];

// ---------- Los muñecos: los dibujos a mano (public/assets/juntos/) ----------

/** Los ayudantes son el elfo, cada uno con la ropa de su color (en el orden de OTROS). */
const COLORES_ELFO = ['rojo', 'verde', 'morado', 'naranja'];
const dibujos = new Map<string, HTMLImageElement>();
function dibujoDe(nombre: string) {
  let img = dibujos.get(nombre);
  if (!img) {
    img = new Image(); img.decoding = 'async';
    img.src = `${import.meta.env.BASE_URL}assets/juntos/${nombre}.webp`;
    dibujos.set(nombre, img);
  }
  return img.complete && img.naturalWidth ? img : undefined;
}
/** Fondos, suelos y agua pintados (los que aún no tienen imagen se pintan con formas). */
const FONDOS: Partial<Record<string, string>> = { parchis: 'fondo-parchis', isla: 'fondo-isla', oca: 'fondo-oca', colonos: 'fondo-colonos', conquista: 'fondo-torre' };
const BLOQUES: Partial<Record<string, string>> = {
  parchis: 'bloque-parchis',
  isla: 'bloque-isla',
  oca: 'bloque-oca',
  colonos: 'bloque-colonos',
  conquista: 'bloque-torre',
};
/** Como dibujoDe, pero al llegar la imagen se vuelve a pintar la capa fija (fondo y suelo). */
function decorado(nombre: string | undefined) {
  if (!nombre) return undefined;
  if (!dibujos.has(nombre)) { const img = dibujoDe(nombre); if (!img) dibujos.get(nombre)!.addEventListener('load', () => { fijo = undefined; }); }
  return dibujoDe(nombre);
}
/** Los objetos pintados del nivel (los que aún no tienen imagen se pintan con formas). */
const OBJETOS = ['boton-rojo', 'boton-rojo-pisado', 'boton-azul', 'boton-azul-pisado', 'bascula', 'fardo', 'reja', 'llave', 'puerta-cerrada', 'puerta-abierta', 'puente', 'balsa', 'ascensor', 'ascensor-cuerdas', 'wifi-lento'];
const nombreDibujo = (p: Muneco) => p.tipo === 'maria' ? 'maria' : p.tipo === 'lucas' ? 'lucas' : `elfo-${COLORES_ELFO[p.aspecto] ?? 'rojo'}`;

export function precargar() {
  for (const n of ['maria', 'lucas', 'master', ...COLORES_ELFO.map((c) => `elfo-${c}`), 'agua', ...OBJETOS]) dibujoDe(n);
  for (const n of [...Object.values(FONDOS), ...Object.values(BLOQUES)]) decorado(n);
  const f = new FontFace('Bangers', `url(${import.meta.env.BASE_URL}assets/fuentes/bangers.woff2)`);
  f.load().then((cargada) => { document.fonts.add(cargada); textos.clear(); }).catch(() => { /* sin fuente: Impact */ });
}

// ---------- Textos guardados ----------

const textos = new Map<string, HTMLCanvasElement>();

/** Texto de cómic con borde, centrado en (x, y) en coordenadas del mundo. */
function texto(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, tam: number, color = '#fff', fuente = FUENTE) {
  const clave = `${tam}|${color}|${fuente}|${t}`;
  let c = textos.get(clave);
  if (!c) {
    const f = `${tam}px ${fuente}`, borde = Math.max(2.5, tam * 0.16);
    const m = document.createElement('canvas').getContext('2d')!;
    m.font = f;
    const w = m.measureText(t).width + borde * 2 + 4, h = tam * 1.35 + borde * 2;
    c = document.createElement('canvas');
    c.width = Math.ceil(w * K); c.height = Math.ceil(h * K);
    const g = c.getContext('2d')!;
    g.scale(K, K);
    g.font = f; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = borde; g.strokeStyle = TINTA; g.fillStyle = color;
    g.strokeText(t, borde + 2, h / 2); g.fillText(t, borde + 2, h / 2);
    textos.set(clave, c);
  }
  ctx.drawImage(c, x - c.width / K / 2, y - c.height / K / 2, c.width / K, c.height / K);
}

/** Cartel de arriba con lo que hay que hacer. */
function cartel(ctx: CanvasRenderingContext2D, t: string) {
  const clave = `cartel|${t}`;
  let c = textos.get(clave);
  if (!c) {
    const f = '700 17px system-ui, sans-serif';
    const m = document.createElement('canvas').getContext('2d')!;
    m.font = f;
    const w = m.measureText(t).width + 34, h = 34;
    c = document.createElement('canvas');
    c.width = Math.ceil(w * K); c.height = Math.ceil(h * K);
    const g = c.getContext('2d')!;
    g.scale(K, K);
    g.fillStyle = 'rgba(20,10,45,.82)';
    g.beginPath(); g.roundRect(0, 0, w, h, 12); g.fill();
    g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.fillText(t, w / 2, h / 2 + 1);
    textos.set(clave, c);
  }
  ctx.drawImage(c, ANCHO / 2 - c.width / K / 2, 26 - c.height / K / 2, c.width / K, c.height / K);
}

// ---------- Fondo y suelo, una vez por nivel ----------

let fijo: { nivel: object; c: HTMLCanvasElement } | undefined;

function pintarFondo(g: CanvasRenderingContext2D, m: Motor) {
  const tema = m.nivel.tema, imagen = decorado(FONDOS[tema]);
  if (imagen) g.drawImage(imagen, 0, 0, ANCHO, ALTO);
  else if (tema === 'parchis') {
    g.fillStyle = '#fff6dc'; g.fillRect(0, 0, ANCHO, ALTO);
    g.globalAlpha = 0.16;
    ([[0, 0, 0], [620, 0, 1], [620, 220, 2], [0, 220, 3]] as const).forEach(([x, y, i]) => { g.fillStyle = PAL[i]; g.fillRect(x, y, 180, 180); });
    g.fillStyle = TINTA;
    for (let x = 200; x < 600; x += 40) for (let y = 0; y < 400; y += 40) if ((x / 40 + y / 40) % 2 === 0) g.fillRect(x, y, 40, 40);
    g.globalAlpha = 1;
  } else if (tema === 'isla') {
    const gr = g.createLinearGradient(0, 0, 0, ALTO);
    gr.addColorStop(0, '#8fd3ff'); gr.addColorStop(1, '#dff4ff');
    g.fillStyle = gr; g.fillRect(0, 0, ANCHO, ALTO);
    g.fillStyle = '#ffe36b'; g.beginPath(); g.arc(90, 70, 34, 0, 7); g.fill();
    g.fillStyle = '#ffffffcc';
    for (const [x, y] of [[260, 60], [520, 90], [690, 40]]) { g.beginPath(); g.ellipse(x, y, 46, 16, 0, 0, 7); g.ellipse(x + 30, y - 10, 30, 16, 0, 0, 7); g.fill(); }
    g.fillStyle = '#9fd58a';
    g.beginPath(); g.moveTo(0, 330); g.quadraticCurveTo(180, 230, 380, 320); g.quadraticCurveTo(560, 240, 800, 310); g.lineTo(800, 450); g.lineTo(0, 450); g.fill();
    oveja(g, 95, 262, 0.7, 1); oveja(g, 700, 282, 0.7, -1);
  } else if (tema === 'oca') {
    // Un tablero de la Oca: casillas en espiral con alguna oca.
    g.fillStyle = '#e8f6d8'; g.fillRect(0, 0, ANCHO, ALTO);
    g.globalAlpha = 0.35; g.lineWidth = 2; g.strokeStyle = '#4c7a3a';
    let k = 1;
    for (const [x0, y0, dx, dy, n] of [[40, 40, 1, 0, 14], [740, 40, 0, 1, 6], [740, 340, -1, 0, 14], [40, 340, 0, -1, 5], [100, 100, 1, 0, 11], [640, 100, 0, 1, 4], [640, 300, -1, 0, 11]] as const) {
      for (let i = 0; i < n; i++, k++) {
        const x = x0 + dx * i * 50 - 22, y = y0 + dy * i * 50 - 22;
        g.fillStyle = k % 9 === 0 ? '#ffcf1f' : k % 2 ? '#fffbe8' : '#cfe9b8'; g.fillRect(x, y, 44, 44); g.strokeRect(x, y, 44, 44);
      }
    }
    g.globalAlpha = 1;
    oca(g, 150, 180, 1); oca(g, 520, 190, -1);
  } else if (tema === 'colonos') {
    // Losetas de hexágono de los colonos: trigo, bosque, piedra y barro.
    g.fillStyle = '#cfe8f5'; g.fillRect(0, 0, ANCHO, ALTO);
    g.globalAlpha = 0.4; g.lineWidth = 3; g.strokeStyle = '#7a5a30';
    const cols = ['#f2c94c', '#2f8f4e', '#9aa4b2', '#c0643b', '#a8d66b'];
    for (let fila = 0; fila < 5; fila++) for (let c = 0; c < 10; c++) {
      const cx = c * 90 + (fila % 2) * 45, cy = fila * 78 + 20, r = 50;
      g.fillStyle = cols[(c * 3 + fila * 2) % cols.length]; g.beginPath();
      for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.closePath(); g.fill(); g.stroke();
    }
    g.globalAlpha = 1;
  } else {
    g.fillStyle = '#efe2c0'; g.fillRect(0, 0, ANCHO, ALTO);
    g.globalAlpha = 0.25; g.lineWidth = 3; g.strokeStyle = '#7a5a30';
    const zonas: [string, number[][]][] = [
      ['#e4312b', [[40, 40], [230, 20], [260, 150], [90, 180]]], ['#2b6cd8', [[260, 30], [470, 50], [450, 170], [270, 150]]],
      ['#2fa84f', [[480, 40], [760, 30], [740, 160], [460, 170]]], ['#ffcf1f', [[100, 190], [300, 170], [330, 300], [120, 320]]]];
    for (const [col, pts] of zonas) {
      g.fillStyle = col; g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath(); g.fill(); g.stroke();
    }
    g.globalAlpha = 1;
  }
  // Con la cuerda, los hoyos no tienen fondo: abajo, oscuro.
  if (m.nivel.cuerda) {
    const gr = g.createLinearGradient(0, m.nivel.sueloSalida, 0, ALTO);
    gr.addColorStop(0, '#5a4630'); gr.addColorStop(1, '#120c06');
    g.fillStyle = gr; g.fillRect(0, m.nivel.sueloSalida, ANCHO, ALTO - m.nivel.sueloSalida);
  }
  // El suelo y las paredes, casilla a casilla.
  for (const b of m.nivel.bloques) {
    if (b.k === 'agua') { if (!dibujoDe('agua')) { g.fillStyle = '#2f7fd6'; g.fillRect(b.x, b.y, b.w, b.h); } continue; }
    if (b.k !== 'suelo') continue;
    g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
    for (let y = b.y; y < b.y + b.h; y += T) for (let x = b.x; x < b.x + b.w; x += T) casilla(g, tema, x, y, y === b.y, Math.round(x / T), Math.round(y / T));
    g.restore();
    g.strokeStyle = TINTA; g.lineWidth = 2; g.strokeRect(b.x, b.y, b.w, b.h);
  }
}

function casilla(g: CanvasRenderingContext2D, tema: string, x: number, y: number, arriba: boolean, c: number, r: number) {
  g.lineWidth = 2; g.strokeStyle = TINTA;
  const img = decorado(BLOQUES[tema]);
  if (img) {
    // Arriba, la casilla entera (con su franja de superficie); debajo, solo la parte de tierra.
    const W = img.naturalWidth, H = img.naturalHeight;
    if (arriba) g.drawImage(img, x, y, T, T);
    else g.drawImage(img, 0, H * 0.35, W, H * 0.65, x, y, T, T);
  } else if (tema === 'parchis') {
    g.fillStyle = arriba ? PAL[(c + r) % 4] : '#f4e6c4'; g.fillRect(x, y, T, T); g.strokeRect(x + 1, y + 1, T - 2, T - 2);
    if (arriba) { g.fillStyle = '#ffffff88'; g.beginPath(); g.arc(x + 12.5, y + 12.5, 5, 0, 7); g.fill(); }
  } else if (tema === 'isla') {
    g.fillStyle = '#8a5a30'; g.fillRect(x, y, T, T); g.fillStyle = '#6e4423'; g.fillRect(x + 5 + ((c * 7) % 12), y + 8 + ((r * 5) % 10), 4, 4);
    if (arriba) { g.fillStyle = '#5cc35c'; g.fillRect(x, y, T, 8); g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x + T, y + 8); g.stroke(); }
  } else if (tema === 'oca') {
    g.fillStyle = arriba ? ((c + r) % 2 ? '#3fa66a' : '#ffcf1f') : '#a7d38c'; g.fillRect(x, y, T, T); g.strokeRect(x + 1, y + 1, T - 2, T - 2);
  } else if (tema === 'colonos') {
    g.fillStyle = arriba ? '#e9c46a' : '#b98a4e'; g.fillRect(x, y, T, T);
    g.fillStyle = arriba ? '#c99a3a' : '#9b6f3a'; g.fillRect(x + 4 + ((c * 7) % 12), y + 6 + ((r * 5) % 10), 5, 3);
    g.strokeStyle = '#7a5a30'; g.strokeRect(x + 1, y + 1, T - 2, T - 2);
  } else {
    g.fillStyle = arriba ? '#b39b7f' : '#8d7b68'; g.fillRect(x, y, T, T); g.strokeStyle = '#5a4a3a'; g.strokeRect(x + 1, y + 1, T - 2, T - 2);
  }
}

function oveja(g: CanvasRenderingContext2D, x: number, y: number, s: number, f: number) {
  g.save(); g.translate(x, y); g.scale(s * f, s); g.strokeStyle = TINTA; g.lineWidth = 3;
  g.fillStyle = '#333'; g.fillRect(-14, 8, 6, 16); g.fillRect(9, 8, 6, 16);
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 24, 15, 0, 0, 7); g.fill(); g.stroke();
  for (const [a, b] of [[-16, -8], [-4, -12], [8, -10], [18, -4], [-20, 4]]) { g.beginPath(); g.arc(a, b, 7, 0, 7); g.fill(); }
  g.fillStyle = '#333'; g.beginPath(); g.ellipse(26, -6, 9, 7, 0.2, 0, 7); g.fill();
  g.restore();
}

function oca(g: CanvasRenderingContext2D, x: number, y: number, f: number) {
  g.save(); g.translate(x, y); g.scale(f, 1); g.strokeStyle = TINTA; g.lineWidth = 3; g.globalAlpha = 0.55;
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 26, 16, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(18, -6); g.quadraticCurveTo(28, -30, 22, -42); g.lineWidth = 8; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke();
  g.strokeStyle = TINTA; g.lineWidth = 3; g.beginPath(); g.arc(24, -44, 7, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(30, -46); g.lineTo(40, -43); g.lineTo(30, -40); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = TINTA; g.beginPath(); g.arc(26, -46, 1.6, 0, 7); g.fill();
  g.restore();
}

function capaFija(m: Motor) {
  if (fijo?.nivel === m.nivel) return fijo.c;
  const c = fijo?.c ?? document.createElement('canvas');
  c.width = ANCHO_LIENZO; c.height = ALTO_LIENZO;
  const g = c.getContext('2d')!;
  g.setTransform(K, 0, 0, K, 0, 0);
  pintarFondo(g, m);
  fijo = { nivel: m.nivel, c };
  return c;
}

// ---------- Lo que se mueve ----------

function partes(ctx: CanvasRenderingContext2D, m: Motor) {
  const t = m.reloj;
  for (const b of m.nivel.bloques) {
    if (b.k === 'reja' && !m.reja) reja(ctx, b);
    else if (b.k === 'agua' && dibujoDe('agua')) {
      // El agua pintada, que se mueve despacio hacia un lado y sube y baja un poco.
      const img = dibujoDe('agua')!, h = b.h + 6, w = h * img.naturalWidth / img.naturalHeight;
      const y = b.y - 6 + Math.sin(t * 2) * 1.5, x0 = b.x - ((t * 12) % w);
      ctx.save(); ctx.beginPath(); ctx.rect(b.x, b.y - 8, b.w, b.h + 8); ctx.clip();
      for (let x = x0; x < b.x + b.w; x += w - 0.5) ctx.drawImage(img, x, y, w, h);
      ctx.restore();
    } else if (b.k === 'agua') {
      ctx.strokeStyle = '#bfe3ff'; ctx.lineWidth = 3; ctx.beginPath();
      for (let i = 0; i <= b.w; i += 5) ctx.lineTo(b.x + i, b.y + 3 + Math.sin(t * 4 + (b.x + i) * 0.15) * 2.5);
      ctx.stroke();
    }
  }
  for (const b of m.nivel.bloques) if (b.k === 'puente') puente(ctx, b, m.pasarela);
  for (const b of [...m.botones, ...m.azules]) {
    const azul = m.azules.includes(b);
    const img = dibujoDe(`boton-${azul ? 'azul' : 'rojo'}${b.pisado ? '-pisado' : ''}`);
    if (img) {
      // Apoyado en el suelo, un poco más ancho que la caja con la que se pisa.
      const w = b.w + 6, h = w * img.naturalHeight / img.naturalWidth;
      ctx.drawImage(img, b.x - 3, b.y + b.h - h + 1, w, h);
      continue;
    }
    ctx.fillStyle = '#9aa4b2'; ctx.strokeStyle = TINTA; ctx.lineWidth = 2; ctx.fillRect(b.x - 2, b.y + b.h - 3, b.w + 4, 3);
    ctx.fillStyle = azul ? (b.pisado ? '#9cc4ff' : '#2b6cd8') : b.pisado ? '#ff8a80' : '#e4312b';
    ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, b.y + b.h - 3, b.w / 2 - 1, b.pisado ? 2.5 : 7, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
  }
  const S = m.bascula;
  const imgS = dibujoDe('bascula');
  if (S && imgS) {
    // Medio hundida en el suelo: la tabla de arriba queda a la altura de los pies.
    const h = S.w * imgS.naturalHeight / imgS.naturalWidth;
    ctx.drawImage(imgS, S.x, S.y - 4, S.w, h);
    const todos = m.fuera().length;
    if (!m.reja) texto(ctx, `BÁSCULA ${Math.min(S.n, todos)}/${todos}`, S.x + S.w / 2, S.y + 24, 16, S.n ? '#ffcf1f' : '#fff');
  } else if (S) {
    ctx.fillStyle = '#9aa4b2'; ctx.strokeStyle = TINTA; ctx.lineWidth = 2;
    ctx.fillStyle = m.reja ? '#5ff0a0' : '#ffcf1f'; ctx.fillRect(S.x, S.y - 3, S.w, 5); ctx.strokeRect(S.x, S.y - 3, S.w, 5);
    const todos = m.fuera().length;
    if (!m.reja) texto(ctx, `BÁSCULA ${Math.min(S.n, todos)}/${todos}`, S.x + S.w / 2, S.y + 24, 16, S.n ? '#ffcf1f' : '#fff');
  }
  if (!m.reja && m.botones.length) {
    // Cuántos están pisados, debajo, en el suelo.
    const n = m.botones.filter((b) => b.pisado).length, xs = m.botones.map((b) => b.x + b.w / 2);
    texto(ctx, `BOTONES ${n}/${m.botones.length}`, (Math.min(...xs) + Math.max(...xs)) / 2, m.botones[0].y + 30, 16, n ? '#ff8a80' : '#fff');
  }
  const B = m.fardo;
  const imgB = dibujoDe('fardo');
  if (B && imgB) {
    ctx.drawImage(imgB, B.x - 4, B.y - 2, B.w + 8, B.h + 4);
    if (m.pesa > 0) texto(ctx, `¡Pesa mucho! Empujan ${m.empujan} de ${m.empujanFalta()}`, B.x + B.w / 2, B.y - 22, 16, '#fff3c2');
  } else if (B) {
    ctx.fillStyle = '#fbf7ee'; ctx.strokeStyle = TINTA; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(B.x + 1, B.y + 1, B.w - 2, B.h - 2, 12); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#c9bfa8';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(B.x + 14 + i * 15, B.y + 16 + (i % 2) * 14, 6, 0.5, 5); ctx.stroke(); }
    ctx.fillStyle = '#a0682f'; ctx.fillRect(B.x + 30, B.y + 2, 8, B.h - 4); ctx.fillRect(B.x + B.w - 38, B.y + 2, 8, B.h - 4);
    texto(ctx, 'LANA', B.x + B.w / 2, B.y + B.h / 2, 22, '#fbf7ee');
    if (m.pesa > 0) texto(ctx, `¡Pesa mucho! Empujan ${m.empujan} de ${m.empujanFalta()}`, B.x + B.w / 2, B.y - 22, 16, '#fff3c2');
  }
  const A = m.ascensor;
  const imgA = A && dibujoDe(A.eje === 'x' ? 'balsa' : 'ascensor'), cuerdas = dibujoDe('ascensor-cuerdas');
  if (A && imgA && (A.eje === 'x' || cuerdas)) {
    const todos = m.fuera().length, n = Math.min(A.n, todos);
    if (A.eje === 'x') {
      // La balsa: los troncos (el 45 % de abajo del dibujo) a la altura de los pies, algo más gruesos
      // que en el dibujo para que se vean flotando; la vela asoma arriba.
      const w = A.w + 6, h = 1.4 * w * imgA.naturalHeight / imgA.naturalWidth;
      ctx.drawImage(imgA, A.x - 3, A.y - h * 0.55, w, h);
      texto(ctx, `BALSA ${n}/${todos}`, A.x + A.w / 2, A.y + 32, 18, n >= todos ? '#5ff0a0' : '#fff');
    } else {
      // El ascensor: la plataforma y, encima, sus cuerdas repetidas hasta arriba del todo.
      const w = A.w, h = w * imgA.naturalHeight / imgA.naturalWidth, y = A.y - h * 0.08;
      const hc = w * cuerdas!.naturalHeight / cuerdas!.naturalWidth;
      for (let yc = y - hc + 2; yc > -hc; yc -= hc - 1) ctx.drawImage(cuerdas!, A.x, yc, w, hc);
      ctx.drawImage(imgA, A.x, y, w, h);
      texto(ctx, `${n}/${todos}`, A.x + A.w / 2, A.y + 32, 20, n >= todos ? '#5ff0a0' : '#fff');
    }
  } else if (A?.eje === 'x') {
    // La balsa: troncos atados.
    ctx.strokeStyle = TINTA; ctx.lineWidth = 2.5;
    for (let x = A.x; x < A.x + A.w - 2; x += 13) {
      ctx.fillStyle = '#a0682f'; ctx.beginPath(); ctx.roundRect(x, A.y, Math.min(13, A.x + A.w - x), A.h + 2, 5); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#e9c46a'; ctx.fillRect(A.x + 6, A.y + 4, A.w - 12, 3); ctx.strokeRect(A.x + 6, A.y + 4, A.w - 12, 3);
    const todos = m.fuera().length, n = Math.min(A.n, todos);
    texto(ctx, `BALSA ${n}/${todos}`, A.x + A.w / 2, A.y + 32, 18, n >= todos ? '#5ff0a0' : '#fff');
  } else if (A) {
    ctx.strokeStyle = '#555'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(A.x + 8, 0); ctx.lineTo(A.x + 8, A.y); ctx.moveTo(A.x + A.w - 8, 0); ctx.lineTo(A.x + A.w - 8, A.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffcf1f'; ctx.strokeStyle = TINTA; ctx.lineWidth = 3; ctx.fillRect(A.x, A.y, A.w, A.h); ctx.strokeRect(A.x, A.y, A.w, A.h);
    ctx.fillStyle = TINTA; for (let i = 0; i < 5; i++) ctx.fillRect(A.x + 4 + i * 15, A.y + 3, 7, A.h - 6);
    const todos = m.fuera().length, n = Math.min(A.n, todos);
    texto(ctx, `${n}/${todos}`, A.x + A.w / 2, A.y + 32, 20, n >= todos ? '#5ff0a0' : '#fff');
  }
  puerta(ctx, m);
  if (!m.abierta) llave(ctx, m.llave.x, m.llave.y + (m.llave.lleva ? 0 : Math.sin(t * 3) * 2));
}

/** El puente de los botones azules: macizo, o solo su silueta si nadie pisa un botón. */
function puente(ctx: CanvasRenderingContext2D, b: Bloque, puesto: boolean) {
  ctx.strokeStyle = TINTA; ctx.lineWidth = 2;
  if (!puesto) {
    ctx.setLineDash([5, 5]); ctx.strokeStyle = '#2b6cd8'; ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2); ctx.setLineDash([]);
    texto(ctx, 'PUENTE', b.x + b.w / 2, b.y - 12, 14, '#9cc4ff');
    return;
  }
  const img = dibujoDe('puente');
  if (img) {
    // El tablero (el 55 % de abajo del dibujo) ocupa el bloque; la barandilla queda por encima.
    const h = b.h / 0.55, w = h * img.naturalWidth / img.naturalHeight, y = b.y - h * 0.45;
    ctx.save(); ctx.beginPath(); ctx.rect(b.x, y, b.w, h); ctx.clip();
    for (let x = b.x; x < b.x + b.w; x += w - 1) ctx.drawImage(img, x, y, w, h);
    ctx.restore();
    return;
  }
  for (let x = b.x; x < b.x + b.w; x += 16) {
    ctx.fillStyle = (x / 16) % 2 ? '#c08a4a' : '#a87436'; ctx.fillRect(x, b.y, Math.min(16, b.x + b.w - x), b.h); ctx.strokeRect(x, b.y, Math.min(16, b.x + b.w - x), b.h);
  }
}

function reja(ctx: CanvasRenderingContext2D, b: Bloque) {
  const img = dibujoDe('reja');
  if (img) {
    // Trozos de reja apilados desde el suelo hacia arriba.
    const h = b.w * img.naturalHeight / img.naturalWidth;
    ctx.save(); ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.clip();
    for (let y = b.y + b.h - h; y > b.y - h; y -= h - 1) ctx.drawImage(img, b.x, y, b.w, h);
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#4a5568'; ctx.fillRect(b.x + 3, b.y, b.w - 6, b.h);
  ctx.fillStyle = '#718096'; ctx.fillRect(b.x + 7, b.y, 4, b.h); ctx.fillRect(b.x + 15, b.y, 4, b.h);
  ctx.strokeStyle = TINTA; ctx.lineWidth = 2; ctx.strokeRect(b.x + 3, b.y, b.w - 6, b.h);
}

function llave(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const img = dibujoDe('llave');
  if (img) { const w = 22; ctx.drawImage(img, x - 1, y, w, w * img.naturalHeight / img.naturalWidth); return; }
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#ffcf1f'; ctx.strokeStyle = TINTA; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(5, 7, 5.5, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillRect(10, 5, 10, 4); ctx.strokeRect(10, 5, 10, 4); ctx.fillRect(15, 9, 3, 4); ctx.strokeRect(15, 9, 3, 4);
  ctx.fillStyle = TINTA; ctx.beginPath(); ctx.arc(5, 7, 1.8, 0, 7); ctx.fill();
  ctx.restore();
}

function puerta(ctx: CanvasRenderingContext2D, m: Motor) {
  const D = m.puerta;
  const img = dibujoDe(m.abierta ? 'puerta-abierta' : 'puerta-cerrada');
  if (img) {
    // El dibujo trae el arco de piedra, así que es algo mayor que el hueco por el que se entra.
    const h = D.h + 16, w = h * img.naturalWidth / img.naturalHeight;
    ctx.drawImage(img, D.x + D.w / 2 - w / 2, D.y + D.h - h, w, h);
    const n = m.munecos.filter((p) => p.dentro).length;
    if (m.abierta && n) texto(ctx, `dentro: ${n}/${m.munecos.length}`, D.x + 20, D.y - 30, 15);
    return;
  }
  ctx.fillStyle = '#5a3218'; ctx.strokeStyle = TINTA; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(D.x - 4, D.y - 4, D.w + 8, D.h + 4, [14, 14, 0, 0]); ctx.fill(); ctx.stroke();
  if (m.abierta) {
    ctx.fillStyle = TINTA; ctx.beginPath(); ctx.roundRect(D.x, D.y, D.w, D.h, [10, 10, 0, 0]); ctx.fill();
    const gl = ctx.createRadialGradient(D.x + 20, D.y + 40, 2, D.x + 20, D.y + 40, 30);
    gl.addColorStop(0, '#ffe680'); gl.addColorStop(1, '#ffe68000'); ctx.fillStyle = gl; ctx.fillRect(D.x, D.y, D.w, D.h);
    ctx.fillStyle = '#a0682f'; ctx.beginPath(); ctx.moveTo(D.x, D.y + 2); ctx.lineTo(D.x - 12, D.y + 8); ctx.lineTo(D.x - 12, D.y + D.h); ctx.lineTo(D.x, D.y + D.h); ctx.fill(); ctx.stroke();
    const n = m.munecos.filter((p) => p.dentro).length;
    if (n) texto(ctx, `dentro: ${n}/${m.munecos.length}`, D.x + 20, D.y - 14, 15);
  } else {
    ctx.fillStyle = '#a0682f'; ctx.beginPath(); ctx.roundRect(D.x, D.y, D.w, D.h, [10, 10, 0, 0]); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(D.x + 13, D.y + 6); ctx.lineTo(D.x + 13, D.y + D.h); ctx.moveTo(D.x + 27, D.y + 6); ctx.lineTo(D.x + 27, D.y + D.h); ctx.stroke();
    ctx.fillStyle = '#ffcf1f'; ctx.strokeStyle = TINTA; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(D.x + 12, D.y + 28, 16, 13, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(D.x + 20, D.y + 28, 5, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = TINTA; ctx.fillRect(D.x + 19, D.y + 32, 2, 5);
  }
}

/** Alto del Máster en el mundo (los muñecos miden 46). */
const ALTO_MASTER = 74;
let masterHecho: HTMLCanvasElement | undefined;

/**
 * El Máster: el robot dibujado a mano (public/assets/juntos/master.webp, el dibujo tal cual, sin
 * retocar). Se reduce una sola vez a su tamaño en la tele y luego solo se copia. Levita: sube y
 * baja despacio y se inclina un poco hacia donde va.
 */
function master(ctx: CanvasRenderingContext2D, m: Motor) {
  const img = dibujoDe('master');
  if (!img) return;
  const h = ALTO_MASTER, w = h * img.naturalWidth / img.naturalHeight;
  if (!masterHecho) {
    masterHecho = document.createElement('canvas');
    masterHecho.width = Math.ceil(w * K * 2); masterHecho.height = Math.ceil(h * K * 2);
    const g = masterHecho.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, masterHecho.width, masterHecho.height);
  }
  const t = m.reloj, flota = Math.sin(t * 2.2), x = m.mx, y = m.my + flota * 6;
  // Hacia dónde va (la derivada de su vuelta), para inclinarse un poco.
  const va = Math.cos(t * 0.45);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(va * 0.09 + Math.sin(t * 1.3) * 0.03);
  ctx.drawImage(masterHecho, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function aspectoDe(p: Muneco): Aspecto {
  return p.tipo === 'maria' ? MARIA : p.tipo === 'lucas' ? LUCAS : OTROS[p.aspecto] ?? OTROS[0];
}

/**
 * Cada postura de cada muñeco se pinta una sola vez en un lienzo pequeño y luego solo se copia:
 * pintar las formas en cada fotograma es lo que más cuesta en una tele lenta.
 */
const posturas = new Map<string, HTMLCanvasElement>();
const FASES = 8, CAJA = { w: 44, h: 60, pie: 54 };

function postura(a: Aspecto, mira: 1 | -1, fase: number, aire: boolean) {
  const clave = `${a.nombre}|${mira}|${fase}|${aire}`;
  let c = posturas.get(clave);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = Math.ceil(CAJA.w * K); c.height = Math.ceil(CAJA.h * K);
  const ctx = c.getContext('2d')!;
  ctx.scale(K, K); ctx.translate(CAJA.w / 2, CAJA.pie); if (mira < 0) ctx.scale(-1, 1);
  const andar = fase < 0 ? 0 : Math.sin((fase / FASES) * Math.PI * 2);
  ctx.lineWidth = 2; ctx.strokeStyle = TINTA; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Piernas y zapatos.
  for (const [k, dx] of [[-1, -4], [1, 4]] as const) {
    const sw = andar * 4 * k, enAire = aire ? (k > 0 ? -3 : 2) : 0;
    ctx.strokeStyle = TINTA; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(dx * 0.5, -12); ctx.lineTo(dx * 0.5 + sw + enAire, -3); ctx.stroke();
    ctx.fillStyle = TINTA; ctx.beginPath(); ctx.ellipse(dx * 0.5 + sw + enAire + 2, -2, 4, 2.5, 0, 0, 7); ctx.fill();
  }
  // Cuerpo.
  ctx.lineWidth = 2; ctx.fillStyle = a.ropa;
  ctx.beginPath(); ctx.roundRect(-8, -24, 16, 14, 5); ctx.fill(); ctx.stroke();
  if (a.detalle === 'melena') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-7, -19); ctx.lineTo(7, -19); ctx.moveTo(-7, -15); ctx.lineTo(7, -15); ctx.stroke(); ctx.strokeStyle = TINTA; }
  // Brazo, que se balancea al andar.
  ctx.lineWidth = 3.5; ctx.strokeStyle = a.piel; ctx.beginPath(); ctx.moveTo(1, -21); ctx.lineTo(3 - andar * 4, -13); ctx.stroke();
  // Cabeza.
  ctx.lineWidth = 2; ctx.strokeStyle = TINTA;
  if (a.detalle === 'melena') { ctx.fillStyle = a.pelo; ctx.beginPath(); ctx.roundRect(-11, -36, 13, 20, 6); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = a.piel; ctx.beginPath(); ctx.arc(0, -32, 9, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = a.pelo; ctx.beginPath(); ctx.arc(0, -33, 9, Math.PI * 0.95, Math.PI * 2.02); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (a.detalle === 'flequillo') { ctx.beginPath(); ctx.moveTo(2, -40); ctx.quadraticCurveTo(9, -38, 8, -33); ctx.lineTo(3, -36); ctx.closePath(); ctx.fill(); }
  // Ojo y boca.
  ctx.fillStyle = TINTA; ctx.beginPath(); ctx.arc(4.5, -31, 1.6, 0, 7); ctx.fill();
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(5, -27.5, 2, 0.2, 1.6); ctx.stroke();
  ctx.fillStyle = '#ff9aa244'; ctx.beginPath(); ctx.arc(1, -28.5, 2.2, 0, 7); ctx.fill();
  ctx.lineWidth = 2;
  if (a.detalle === 'gorra') {
    ctx.fillStyle = a.ropa; ctx.beginPath(); ctx.arc(0, -35, 9, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(4, -37, 10, 3, 1.5); ctx.fill(); ctx.stroke();
  } else if (a.detalle === 'gafas') {
    ctx.fillStyle = '#ffffffaa'; ctx.beginPath(); ctx.arc(4.5, -31, 3.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1, -31); ctx.lineTo(-6, -32); ctx.stroke();
  } else if (a.detalle === 'lazo') {
    ctx.fillStyle = a.ropa; ctx.beginPath(); ctx.moveTo(-6, -41); ctx.lineTo(-12, -45); ctx.lineTo(-12, -37); ctx.closePath(); ctx.moveTo(-6, -41); ctx.lineTo(0, -46); ctx.lineTo(0, -38); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (a.detalle === 'gorro') {
    ctx.fillStyle = a.ropa; ctx.beginPath(); ctx.moveTo(-9, -35); ctx.quadraticCurveTo(-2, -50, 9, -35); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-1, -46, 3, 0, 7); ctx.fill(); ctx.stroke();
  }
  posturas.set(clave, c);
  return c;
}

/** Alto del dibujo en el mundo (la caja del muñeco mide 40: la cabeza sobresale un poco). */
const ALTO_DIBUJO = 46;

/** Si está empujando el fardo: andando, en el suelo y pegado a él por el lado al que mira. */
function empuja(p: Muneco, m: Motor) {
  const B = m.fardo;
  if (!B || !p.anda || p.aire > 0 || p.y >= B.y + B.h || p.y + p.h <= B.y + 2) return false;
  return Math.abs(p.mira > 0 ? p.x + p.w - B.x : B.x + B.w - p.x) < 3;
}

/**
 * Un muñeco: su dibujo entero, que se balancea como un muñeco de papel. Al andar se apoya en un
 * pie y luego en el otro; al saltar se estira, al empujar se inclina hacia delante y mareado se
 * tambalea. Para ir hacia el otro lado, el dibujo se voltea.
 */
function muneco(ctx: CanvasRenderingContext2D, p: Muneco, t: number, m: Motor) {
  if (p.dentro) return;
  if (p.inv > 0 && p.mareo <= 0 && Math.floor(t * 10) % 2) ctx.globalAlpha = 0.45;
  const cx = p.x + p.w / 2, pie = p.y + p.h, aire = p.aire > 0;
  const img = dibujoDe(nombreDibujo(p));
  if (!img) {
    // Mientras llega el dibujo, el muñeco de formas.
    const fase = p.anda && !aire ? Math.floor((t * 16) / (Math.PI * 2) * FASES) % FASES : -1;
    ctx.drawImage(postura(aspectoDe(p), p.mira, fase, aire), cx - CAJA.w / 2, pie - CAJA.pie, CAJA.w, CAJA.h);
  } else {
    const h = ALTO_DIBUJO, w = h * img.naturalWidth / img.naturalHeight;
    // Cada uno con su propio paso, para que no anden todos a la vez.
    const desfase = [...p.clave].reduce((a, c) => a + c.charCodeAt(0), 0) % 7;
    const s = Math.sin(t * 9 + desfase);
    let ang = 0, px = 0, sube = 0, ex = 1, ey = 1;
    if (p.mareo > 0) ang = Math.sin(t * 7) * 0.17;
    else if (aire) { const arriba = p.vy < 0; ang = 0.08; ex = arriba ? 0.95 : 1.02; ey = arriba ? 1.07 : 0.97; }
    else if (empuja(p, m)) { px = w * 0.25; ang = 0.2 + s * 0.04; sube = Math.abs(s) * 0.8; }
    else if (p.anda) { px = (s > 0 ? -0.2 : 0.2) * w; ang = -s * 0.14; sube = Math.abs(s) * 1.2; ey = 1 - 0.03 * (1 - Math.abs(s)); }
    else ey = 1 + 0.015 * Math.sin(t * 3 + desfase);
    ctx.save();
    ctx.translate(cx, pie - sube); ctx.scale(p.mira, 1);
    ctx.translate(px, 0); ctx.rotate(ang); ctx.translate(-px, 0);
    ctx.scale(ex, ey);
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (p.mareo > 0) {
    ctx.fillStyle = '#ffcf1f'; ctx.strokeStyle = TINTA; ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { const an = t * 6 + k * 2.1; estrella(ctx, cx + Math.cos(an) * 14, p.y - 12 + Math.sin(an) * 4, 5); }
  }
}

/** Nombre encima de cada muñeco, y una flecha en el que mueve la protagonista cuando juega sola. */
function nombre(ctx: CanvasRenderingContext2D, p: Muneco, m: Motor, tuyo: boolean) {
  if (p.dentro) return;
  // Si tiene otro muñeco muy cerca a la misma altura, uno de los dos nombres va más arriba.
  const i = m.munecos.indexOf(p);
  const pegado = m.munecos.some((q, k) => k < i && !q.dentro && Math.abs(q.x - p.x) < 40 && Math.abs(q.y - p.y) < 10 && k % 2 === 0);
  const cx = p.x + p.w / 2, y = p.y - (m.llave.lleva === p ? 30 : 14) - (pegado && i % 2 ? 13 : 0);
  const color = aspectoDe(p).ropa;
  if (tuyo) {
    ctx.fillStyle = '#ffcf1f'; ctx.strokeStyle = TINTA; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cx - 8, y - 14); ctx.lineTo(cx + 8, y - 14); ctx.lineTo(cx, y - 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    texto(ctx, p.nombre, cx, y - 26, 15, color);
  } else texto(ctx, p.nombre, cx, y - 8, 12, color);
}

/** Arriba a la izquierda, debajo del nivel, solo cuando algún móvil va mal: el icono de la wifi en rojo y su ping. */
function red(ctx: CanvasRenderingContext2D, lineas: string[]) {
  const x = 204, y = 62;
  ctx.fillStyle = 'rgba(20,10,45,.82)';
  ctx.beginPath(); ctx.roundRect(x - 190, y - 14, 190, 30 + lineas.length * 18, 10); ctx.fill();
  const img = dibujoDe('wifi-lento');
  if (img) ctx.drawImage(img, x - 186, y - 9, 28, 28 * img.naturalHeight / img.naturalWidth);
  else {
    ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (const r of [4, 9, 14]) { ctx.beginPath(); ctx.arc(x - 172, y + 6, r, -Math.PI * 0.75, -Math.PI * 0.25); ctx.stroke(); }
    ctx.fillStyle = '#ff6b6b'; ctx.beginPath(); ctx.arc(x - 172, y + 6, 2, 0, 7); ctx.fill();
    ctx.strokeStyle = TINTA; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 182, y - 6); ctx.lineTo(x - 162, y + 10); ctx.stroke();
  }
  ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffd0d0';
  ctx.fillText('Conexión lenta', x - 155, y + 1);
  lineas.forEach((l, i) => ctx.fillText(l, x - 182, y + 22 + i * 18, 176));
  ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
}

/** La cuerda que ata a cada uno con el siguiente: tensa en línea recta y, floja, colgando. */
function cuerda(ctx: CanvasRenderingContext2D, m: Motor) {
  const fila = m.fuera().sort((a, b) => a.x - b.x || b.y - a.y), L = m.nivel.cuerda ?? 0;
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i + 1 < fila.length; i++) {
    const a = fila[i], b = fila[i + 1];
    const ax = a.x + a.w / 2, ay = a.y + 22, bx = b.x + b.w / 2, by = b.y + 22;
    const d = Math.hypot(bx - ax, by - ay), cuelga = Math.max(0, (L - d) * 0.45);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + cuelga, bx, by); ctx.stroke();
  }
}

function estrella(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
}

function efecto(ctx: CanvasRenderingContext2D, f: Efecto) {
  const k = f.t / 0.9;
  ctx.globalAlpha = 1 - k;
  texto(ctx, f.texto, f.x, f.y - 10 - k * 24, 28, '#ffcf1f');
  ctx.globalAlpha = 1;
}

/**
 * Pinta la escena. `solo`: la clave del muñeco que mueve ahora la protagonista cuando juega
 * sola (lleva flecha); si no, null.
 */
export function dibujar(lienzo: HTMLCanvasElement, m: Motor, solo: string | null, malaRed: string[] = []) {
  if (lienzo.width !== ANCHO_LIENZO || lienzo.height !== ALTO_LIENZO) { lienzo.width = ANCHO_LIENZO; lienzo.height = ALTO_LIENZO; }
  const ctx = lienzo.getContext('2d', { alpha: false })!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(capaFija(m), 0, 0);
  ctx.setTransform(K, 0, 0, K, 0, 0);
  const t = m.reloj;
  master(ctx, m);
  partes(ctx, m);
  if (m.nivel.cuerda) cuerda(ctx, m);
  for (const p of m.munecos) muneco(ctx, p, t, m);
  for (const p of m.munecos) nombre(ctx, p, m, p.clave === solo);
  for (const f of m.efectos) efecto(ctx, f);
  cartel(ctx, m.pista());
  texto(ctx, `NIVEL ${m.n + 1} DE ${NIVELES.length}`, 76, 26, 22);
  if (malaRed.length) red(ctx, malaRed);
  if (m.fase === 'juego' && m.t < 2.4) {
    ctx.globalAlpha = Math.min(1, (2.4 - m.t) * 2);
    texto(ctx, `NIVEL ${m.n + 1}`, ANCHO / 2, 170, 70, '#ffcf1f');
    texto(ctx, m.nivel.nombre, ANCHO / 2, 232, 28);
    ctx.globalAlpha = 1;
  }
  if (m.fase !== 'juego') {
    ctx.fillStyle = '#16161688'; ctx.fillRect(0, 0, ANCHO, ALTO);
    const fin = m.fase === 'victoria';
    texto(ctx, fin ? '¡HABÉIS GANADO AL MÁSTER!' : '¡NIVEL SUPERADO!', ANCHO / 2, 190, fin ? 56 : 70, '#ffcf1f');
    if (!fin) texto(ctx, `Ahora, el nivel ${m.n + 2}: ${crearNivel(m.n + 1, m.hechoPara).nombre}`, ANCHO / 2, 250, 26);
  }
}
