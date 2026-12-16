import { COLOR_HEX } from './acertijos.ts';
import { salas } from './salas.ts';
import type { DefObjeto, EstadoMovil } from './tipos.ts';

// Mini mapa del móvil de la protagonista: la habitación vista desde arriba (el fondo arriba, como
// en la tele). Se ve dónde está cada cosa; lo que María alcanza brilla y se usa con un toque. Al
// tocar algo lejano o el suelo, María va andando sola hasta allí.

const RADIO_TOQUE = 0.3;

export function montarMinimapa(lienzo: HTMLCanvasElement, alTocar: (m: { t: 'objeto'; id: string } | { t: 'ir'; x: number; z: number }) => void) {
  let ultimo: EstadoMovil | undefined;
  /** Conversión de metros a píxeles del lienzo (se recalcula al pintar). */
  let k = 1, ox = 0, oy = 0;

  const aMapa = (x: number, z: number, fondo: number) => ({ x: ox + x * k, y: oy + (fondo - z) * k });

  /** Rectángulo de un objeto en metros: los planos ocupan su ancho × fondo; los muebles, una franja. */
  const caja = (o: DefObjeto) => {
    const prof = o.plano ? o.alto : 0.6;
    return { x0: o.x - o.ancho / 2, x1: o.x + o.ancho / 2, z0: o.z - prof / 2, z1: o.z + prof / 2 };
  };

  function pintar(e: EstadoMovil) {
    ultimo = e;
    const sala = salas[e.sala], mapa = e.mapa;
    const r = lienzo.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
    const g = lienzo.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    const pad = 14 * dpr;
    k = Math.min((w - pad * 2) / sala.ancho, (h - pad * 2) / sala.fondoM);
    ox = (w - sala.ancho * k) / 2;
    oy = (h - sala.fondoM * k) / 2;
    const P = (x: number, z: number) => aMapa(x, z, sala.fondoM);

    // Suelo y paredes.
    g.fillStyle = sala.colorSuelo;
    g.fillRect(ox, oy, sala.ancho * k, sala.fondoM * k);
    g.strokeStyle = sala.colorPared;
    g.lineWidth = 6 * dpr;
    g.strokeRect(ox, oy, sala.ancho * k, sala.fondoM * k);

    const cercanos = new Set(mapa?.cercanos ?? []), resueltos = new Set(mapa?.resueltos ?? []);
    // Primero lo plano (alfombra, camino) y encima los muebles.
    const objetos = [...sala.objetos].sort((a, b) => Number(!!b.plano) - Number(!!a.plano));
    for (const o of objetos) {
      const c = caja(o), a = P(c.x0, c.z1), b = P(c.x1, c.z0);
      const ancho = b.x - a.x, alto = b.y - a.y;
      if (o.id === 'roja-alfombra' && mapa?.alfombra) { casillas(g, a.x, a.y, ancho, alto, mapa.alfombra, mapa.pisadas ?? [], resueltos.has(o.id), dpr); continue; }
      if (o.id === 'verde-camino') { camino(g, a.x, a.y, ancho, alto, mapa?.camino, dpr); if (mapa?.camino) continue; }
      const cerca = cercanos.has(o.id) && o.tipo !== 'decorado';
      g.fillStyle = cerca ? 'rgba(255,230,109,.45)' : o.tipo === 'decorado' ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.18)';
      g.beginPath();
      g.roundRect(a.x, a.y, ancho, alto, 6 * dpr);
      g.fill();
      if (cerca) { g.strokeStyle = '#ffe66d'; g.lineWidth = 3 * dpr; g.stroke(); }
      const tam = Math.max(14 * dpr, Math.min(30 * dpr, Math.min(ancho, alto) * 0.8));
      g.font = `${tam}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#fff'; // los emojis salen con la transparencia del relleno
      const abierta = o.tipo === 'puerta' && e.fichas.includes(e.sala);
      g.fillText(abierta ? '🚪' : o.emoji, a.x + ancho / 2, a.y + alto / 2);
      if (resueltos.has(o.id)) { g.font = `900 ${16 * dpr}px system-ui`; g.fillStyle = '#4ad66d'; g.fillText('✔', b.x - 6 * dpr, a.y + 8 * dpr); }
    }

    // Lucas y María.
    if (mapa) {
      for (const [pos, color, radio] of [[mapa.l, '#5ec8ff', 7], [mapa.m, '#ff6fae', 10]] as const) {
        const q = P(pos[0], pos[1]);
        g.beginPath();
        g.arc(q.x, q.y, radio * dpr, 0, Math.PI * 2);
        g.fillStyle = color;
        g.fill();
        g.lineWidth = 3 * dpr;
        g.strokeStyle = '#fff';
        g.stroke();
      }
    }
  }

  // Un toque (no un arrastre) en el mapa.
  let inicio: { x: number; y: number } | undefined;
  lienzo.addEventListener('pointerdown', (ev) => { inicio = { x: ev.clientX, y: ev.clientY }; });
  lienzo.addEventListener('pointerup', (ev) => {
    if (!inicio || !ultimo || Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y) > 15) return;
    inicio = undefined;
    const sala = salas[ultimo.sala], b = lienzo.getBoundingClientRect(), dpr = lienzo.width / b.width;
    const x = ((ev.clientX - b.left) * dpr - ox) / k, z = sala.fondoM - ((ev.clientY - b.top) * dpr - oy) / k;
    // Muebles antes que lo plano; en las casillas y el camino ya abiertos, el toque es para andar.
    const mapa = ultimo.mapa;
    const tocado = [...sala.objetos]
      .filter((o) => o.tipo !== 'decorado')
      .sort((a, c) => Number(!!a.plano) - Number(!!c.plano))
      .find((o) => {
        const c = caja(o);
        return x > c.x0 - RADIO_TOQUE && x < c.x1 + RADIO_TOQUE && z > c.z0 - RADIO_TOQUE && z < c.z1 + RADIO_TOQUE;
      });
    const paraAndar = tocado && ((tocado.id === 'roja-alfombra' && mapa?.alfombra) || (tocado.id === 'verde-camino' && mapa?.camino));
    if (tocado && !paraAndar) alTocar({ t: 'objeto', id: tocado.id });
    else alTocar({ t: 'ir', x, z });
  });

  return { pintar, repintar: () => ultimo && pintar(ultimo) };
}

function casillas(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colores: string[], pisadas: string[], resuelto: boolean, dpr: number) {
  // Índices: 0 delante-izq, 1 delante-der, 2 fondo-izq, 3 fondo-der (el fondo, arriba).
  colores.forEach((c, i) => {
    const cx = x + (i % 2) * (w / 2), cy = y + (i < 2 ? h / 2 : 0);
    g.globalAlpha = resuelto || pisadas.includes(c) ? 1 : 0.5;
    g.fillStyle = COLOR_HEX[c as keyof typeof COLOR_HEX];
    g.fillRect(cx + 2 * dpr, cy + 2 * dpr, w / 2 - 4 * dpr, h / 2 - 4 * dpr);
  });
  g.globalAlpha = 1;
}

function camino(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, columnas: number[] | undefined, dpr: number) {
  g.fillStyle = '#2f8fd0';
  g.fillRect(x, y, w, h);
  if (!columnas) return;
  const cw = w / 3, fh = h / columnas.length;
  g.fillStyle = '#4ad66d';
  // Fila 0 = la de delante (abajo en el mapa).
  columnas.forEach((col, fila) => g.fillRect(x + col * cw + 2 * dpr, y + h - (fila + 1) * fh + 2 * dpr, cw - 4 * dpr, fh - 4 * dpr));
}
