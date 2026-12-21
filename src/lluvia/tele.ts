import type { JuegoTele, JugadorTele, Sesion } from '../sesion/tele.ts';
import { dibujar, precargar, type AyudanteVisto } from './dibujo.ts';
import { Motor } from './motor.ts';
import { COLORES, PEDIDOS, RECURSOS, reglas } from './reglas.ts';
import { REPITE_DIR_MS, type Campo, type EstadoLluvia, type MensajeMovil, type MensajeTele } from './tipos.ts';

// Lluvia de recursos en la tele: la protagonista mueve el carro y esquiva a los ladrones; cada
// ayudante tiene un color y destruye desde su móvil las cartas de ese color antes de que lleguen al suelo.

const $ = (id: string) => document.getElementById(id)!;

export function crearLluviaTele(sesion: Sesion): JuegoTele {
  const lienzo = $('lienzo') as HTMLCanvasElement;
  let m = new Motor();
  let activo = false, avisado = false, pintura = 0, envio = 0, campo = 0;
  let ayudantes: AyudanteVisto[] = [];
  /** Hacia dónde empuja la protagonista desde su móvil y hasta cuándo vale (si el móvil calla, se para). */
  let dirMovil = 0, dirHasta = 0, dirAntes = 0;
  /** El color de cada ayudante: se reparte al llegar (el que menos gente tenga) y no cambia. */
  const colores = new Map<string, number>();
  const ultimos = new Map<string, string>();
  precargar();

  // Teclado para probar sin móvil: las flechas mueven el carro; 1–4 destruyen el ladrón de ese
  // color que esté más abajo.
  const teclas = new Set<string>();
  addEventListener('keydown', (e) => {
    if (!activo) return;
    teclas.add(e.key);
    const n = ['1', '2', '3', '4'].indexOf(e.key);
    const c = m.cartas.filter((x) => x.color === n).sort((a, b) => b.y - a.y)[0];
    if (n >= 0 && c) m.romper(c.id, n);
  });
  addEventListener('keyup', (e) => teclas.delete(e.key));
  addEventListener('blur', () => teclas.clear());

  function colorDe(j: JugadorTele): number | undefined {
    if (j.rol !== 'ayudante') return undefined;
    let c = colores.get(j.id);
    if (c === undefined) {
      const enJuego = sesion.jugadores().filter((x) => x.rol === 'ayudante' && x !== j).map((x) => colores.get(x.id));
      const cuenta = (k: number) => enJuego.filter((y) => y === k).length;
      c = COLORES.map((_, k) => k).sort((a, b) => cuenta(a) - cuenta(b) || a - b)[0];
      colores.set(j.id, c);
    }
    return c;
  }

  /** Los ayudantes que hay ahora y sus colores: solo caen cartas de esos colores. */
  function verAyudantes() {
    ayudantes = sesion.jugadores().filter((j) => j.rol === 'ayudante').map((j) => ({ nombre: j.nombre, color: colorDe(j)! }));
    m.ponerColores([...new Set(ayudantes.map((a) => a.color))]);
  }

  /** Lo que cae, para los móviles de los ayudantes. */
  function mandarCampo() {
    const f: Campo = {
      x: Math.round(m.x),
      c: m.cartas.map((c) => [c.id, Math.round(c.x), Math.round(c.y), m.fase === 'juego' ? Math.round(c.vy) : 0, c.k === 'ladron' ? 4 : RECURSOS.indexOf(c.k), c.color ?? -1]),
    };
    for (const j of sesion.jugadores()) if (j.rol === 'ayudante') sesion.enviar(j, { t: 'campo', f } satisfies MensajeTele);
  }

  function estado(j: JugadorTele): EstadoLluvia {
    const e: EstadoLluvia = {
      puntos: m.puntos, meta: reglas.meta, tiempo: Math.ceil(m.tiempo), pedido: PEDIDOS[m.pedido].nombre, fase: m.fase,
    };
    const c = colorDe(j);
    if (c !== undefined) e.color = c;
    return e;
  }

  function mandar(j: JugadorTele, forzar = false) {
    const e = estado(j), json = JSON.stringify(e);
    if (!forzar && ultimos.get(j.id) === json) return;
    ultimos.set(j.id, json);
    sesion.enviar(j, { t: 'estado', e } satisfies MensajeTele);
  }

  return {
    entrar() {
      activo = true;
      // Si se vuelve a esta batalla sin acabarla, se sigue donde se dejó.
      if (m.fase === 'victoria') m = new Motor();
      avisado = false;
      ultimos.clear();
      verAyudantes();
    },
    salir() {
      activo = false;
      teclas.clear();
      dirMovil = 0;
    },
    alUnirse(j) {
      verAyudantes();
      mandar(j, true);
    },
    recibir(j, dato) {
      const msg = dato as MensajeMovil;
      if (msg.t === 'dir' && j.rol === 'protagonista') {
        dirMovil = Math.sign(Number(msg.d) || 0);
        dirHasta = performance.now() + REPITE_DIR_MS * 3;
      }
      if (msg.t === 'romper') {
        const c = colorDe(j);
        if (c !== undefined) m.romper(Number(msg.id), c);
      }
    },
    frame(dt) {
      const dir = (teclas.has('ArrowRight') ? 1 : 0) - (teclas.has('ArrowLeft') ? 1 : 0) ||
        (performance.now() < dirHasta ? dirMovil : 0);
      if (dir) m.empujar(dir);
      else if (dirAntes) m.parar();
      dirAntes = dir;
      m.actualizar(dt);
      // Se simula en cada fotograma pero se pinta como mucho a 30 por segundo.
      pintura += dt;
      if (pintura >= 1 / 31) { pintura = 0; dibujar(lienzo, m, ayudantes); }
      campo += dt;
      if (campo > 0.1) { campo = 0; mandarCampo(); }
      // Al ganar, un momento de celebración y la tele pasa a la animación de fin de batalla.
      if (m.fase === 'victoria' && m.t > 2.2 && !avisado) { avisado = true; sesion.terminar(); }
      envio += dt;
      if (envio > 0.25) {
        envio = 0;
        verAyudantes();
        for (const j of sesion.jugadores()) mandar(j);
      }
    },
  };
}
