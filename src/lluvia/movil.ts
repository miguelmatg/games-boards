import type { Rol } from '../sesion/protocolo.ts';
import { iconoRol } from '../sesion/iconos.ts';
import { vibrar } from '../sesion/vibrar.ts';
import { SPRITES, SUELO_Y } from './recursos.ts';
import { COLORES, RECURSOS } from './reglas.ts';
import { REPITE_DIR_MS, type Campo, type EstadoLluvia, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El mando de Lluvia de recursos. La protagonista mantiene pulsada la mitad izquierda o derecha
// del móvil para mover el carro y esquivar a los ladrones. Cada ayudante ve en su móvil lo que cae
// y toca los ladrones de su color para destruirlos antes de que lleguen al suelo o al carro.

const $ = (id: string) => document.getElementById(id)!;

export function montarMandoLluvia(enviar: (m: MensajeMovil) => void) {
  let rol: Rol | undefined, ultimo: EstadoLluvia | undefined;
  const campo = montarCampo((id) => { enviar({ t: 'romper', id }); vibrar(30); });

  function pintar(e: EstadoLluvia) {
    $('lluviaRotulo').innerHTML = `${rol === 'protagonista' ? `${iconoRol('protagonista')} Protagonista` : `${iconoRol('ayudante')} Ayudante`}<small>Pedido: ${e.pedido}</small>`;
    $('lluviaPuntos').textContent = `${e.puntos} / ${e.meta} pt · ${Math.floor(e.tiempo / 60)}:${String(e.tiempo % 60).padStart(2, '0')}`;
    $('lluviaMaria').hidden = rol !== 'protagonista';
    $('lluviaAyuda').hidden = rol !== 'ayudante';
    if (rol === 'ayudante' && e.color !== undefined) {
      const c = COLORES[e.color];
      $('ayudaColor').innerHTML = `Tu color: <b style="color:${c.css}">${c.emoji} ${c.nombre}</b>` +
        '<small>Toca los ladrones de tu color antes de que lleguen al carro o al suelo: si no, vacían el carro.</small>';
      campo.color(e.color);
    }
  }

  montarMandoCarro((d) => enviar({ t: 'dir', d }));

  return {
    rol(r: Rol | null) {
      rol = r ?? undefined;
      if (ultimo) pintar(ultimo);
    },
    recibir(m: MensajeTele) {
      if (m.t === 'estado') pintar((ultimo = m.e));
      if (m.t === 'campo') campo.recibir(m.f);
    },
  };
}

/**
 * Lo que cae, en el móvil del ayudante: el campo de la tele estirado a la pantalla, con los
 * ladrones de su color resaltados y lo demás apagado. Entre mensaje y mensaje de la tele, las
 * cartas siguen cayendo solas para que se vean suaves.
 */
function montarCampo(alRomper: (id: number) => void) {
  const lienzo = $('campoAyuda') as HTMLCanvasElement;
  const ctx = lienzo.getContext('2d')!;
  let campo: Campo = { c: [], x: 960 }, llegada = 0, miColor = -1, pintando = false;
  /** Las que ya ha tocado (hasta que la tele deja de mandarlas). */
  const rotas = new Set<number>();
  const estallidos: { x: number; y: number; t: number }[] = [];
  const cargar = (src: string) => {
    const i = new Image();
    i.src = import.meta.env.BASE_URL + src;
    return i;
  };
  const imgs = [...RECURSOS.map((r) => SPRITES[r].src), SPRITES.ladron.src].map(cargar);
  const carro = cargar(SPRITES.carro.src);
  const SUELO = 46;

  const medidas = () => {
    const w = lienzo.clientWidth, h = lienzo.clientHeight, cw = Math.min(w * 0.17, 78);
    return { w, h, cw, ch: cw * 1.4, sx: w / 1920, sy: (h - SUELO) / SUELO_Y };
  };
  /** Dónde se ve cada carta ahora (centro, en píxeles del lienzo). */
  const posiciones = () => {
    const { sx, sy } = medidas(), dt = Math.min(0.4, (performance.now() - llegada) / 1000);
    return campo.c.map(([id, x, y, vy, k, color]) => ({ id, k, color, x: x * sx, y: (y + vy * dt) * sy }));
  };

  function pintar() {
    // Solo se pinta mientras se ve (si no, se para hasta el siguiente mensaje).
    if (lienzo.offsetParent === null) { pintando = false; return; }
    requestAnimationFrame(pintar);
    const { w, h, cw, ch, sx } = medidas(), dpr = devicePixelRatio || 1;
    if (lienzo.width !== Math.round(w * dpr) || lienzo.height !== Math.round(h * dpr)) {
      lienzo.width = Math.round(w * dpr);
      lienzo.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const color = COLORES[miColor]?.css ?? '#fff';
    // El suelo, del color del ayudante: ahí no puede llegar ninguno de sus ladrones.
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.3;
    ctx.fillRect(0, h - SUELO, w, SUELO);
    ctx.globalAlpha = 1;
    if (carro.complete && carro.naturalWidth) ctx.drawImage(carro, campo.x * sx - 45, h - SUELO - 24, 90, 45);
    for (const c of posiciones()) {
      if (rotas.has(c.id)) continue;
      const mia = c.color === miColor;
      ctx.globalAlpha = mia ? 1 : 0.25;
      if (mia) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(c.x - cw / 2 - 7, c.y - ch / 2 - 7, cw + 14, ch + 14, 12);
        ctx.fill();
      }
      const img = imgs[c.k];
      if (img?.complete && img.naturalWidth) ctx.drawImage(img, c.x - cw / 2, c.y - ch / 2, cw, ch);
    }
    const ahora = performance.now();
    while (estallidos.length && ahora - estallidos[0].t > 400) estallidos.shift();
    ctx.fillStyle = color;
    for (const e of estallidos) {
      const p = (ahora - e.t) / 400;
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 20 + p * 50, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Un toque destruye el ladrón de su color más cercano al dedo (con margen, que caen deprisa).
  lienzo.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const r = lienzo.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const { cw, ch } = medidas();
    let mejor: { id: number; x: number; y: number } | undefined, dist = Infinity;
    for (const c of posiciones()) {
      if (c.color !== miColor || rotas.has(c.id)) continue;
      const d = Math.hypot(Math.max(0, Math.abs(px - c.x) - cw / 2), Math.max(0, Math.abs(py - c.y) - ch / 2));
      if (d < 36 && d < dist) { dist = d; mejor = c; }
    }
    if (!mejor) return;
    rotas.add(mejor.id);
    estallidos.push({ x: mejor.x, y: mejor.y, t: performance.now() });
    alRomper(mejor.id);
  });
  lienzo.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    color(c: number) { miColor = c; },
    recibir(f: Campo) {
      campo = f;
      llegada = performance.now();
      const vivas = new Set(f.c.map((c) => c[0]));
      for (const id of rotas) if (!vivas.has(id)) rotas.delete(id);
      if (!pintando) { pintando = true; requestAnimationFrame(pintar); }
    },
  };
}

/**
 * Dos mitades: mientras se mantiene pulsada la izquierda el carro va a la izquierda, y la derecha,
 * a la derecha. Manda la dirección al cambiar y la repite mientras se mantiene, para que la tele
 * pare el carro si se pierde un mensaje o el móvil se queda sin red. Si hay dos dedos, manda el último.
 */
function montarMandoCarro(alCambiar: (d: -1 | 0 | 1) => void) {
  const zona = $('mandoCarro');
  const dedos = new Map<number, -1 | 1>();
  let actual: -1 | 0 | 1 = 0, repetir: ReturnType<typeof setInterval> | undefined;
  const pintar = () => {
    const d = [...dedos.values()].at(-1) ?? 0;
    zona.querySelector('[data-d="-1"]')!.classList.toggle('activo', d === -1);
    zona.querySelector('[data-d="1"]')!.classList.toggle('activo', d === 1);
    if (d === actual) return;
    actual = d;
    alCambiar(d);
    if (d) vibrar(15);
    clearInterval(repetir);
    repetir = d ? setInterval(() => alCambiar(actual), REPITE_DIR_MS) : undefined;
  };
  const ladoDe = (e: PointerEvent): -1 | 1 => {
    const r = zona.getBoundingClientRect();
    return e.clientX < r.left + r.width / 2 ? -1 : 1;
  };
  zona.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    zona.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, ladoDe(e));
    pintar();
  });
  // Si el dedo se desliza a la otra mitad sin levantarlo, cambia de lado.
  zona.addEventListener('pointermove', (e) => {
    if (!dedos.has(e.pointerId) || dedos.get(e.pointerId) === ladoDe(e)) return;
    dedos.delete(e.pointerId);
    dedos.set(e.pointerId, ladoDe(e));
    pintar();
  });
  const soltar = (e: PointerEvent) => { dedos.delete(e.pointerId); pintar(); };
  zona.addEventListener('pointerup', soltar);
  zona.addEventListener('pointercancel', soltar);
  zona.addEventListener('lostpointercapture', soltar);
  zona.addEventListener('contextmenu', (e) => e.preventDefault());
  const todo = () => { dedos.clear(); pintar(); };
  addEventListener('blur', todo);
  document.addEventListener('visibilitychange', todo);
}
