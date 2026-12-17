import type { JuegoTele, JugadorTele, Sesion } from '../sesion/tele.ts';
import { dibujar, precargar } from './dibujo.ts';
import { Motor } from './motor.ts';
import { AYUDAS, DEF_AYUDA, PEDIDOS, reglas, type Ayuda } from './reglas.ts';
import { REPITE_DIR_MS, type EstadoLluvia, type MensajeMovil, type MensajeTele } from './tipos.ts';

// Lluvia de recursos en la tele: la protagonista mueve el carro y cada ayudante tiene una ayuda.

const $ = (id: string) => document.getElementById(id)!;

export function crearLluviaTele(sesion: Sesion): JuegoTele {
  const lienzo = $('lienzo') as HTMLCanvasElement;
  let m = new Motor();
  let activo = false, avisado = false, pintura = 0, envio = 0;
  /** Hacia dónde empuja la protagonista desde su móvil y hasta cuándo vale (si el móvil calla, se para). */
  let dirMovil = 0, dirHasta = 0, dirAntes = 0;
  /** La ayuda de cada ayudante (se reparte al llegar y no cambia) y cuándo puede volver a usarla. */
  const ayudas = new Map<string, Ayuda>();
  const listo = new Map<string, number>();
  const ultimos = new Map<string, string>();
  precargar();

  // Teclado para probar sin móvil: flechas mueven el carro; 1, 2 y 3 usan las ayudas.
  const teclas = new Set<string>();
  addEventListener('keydown', (e) => {
    if (!activo) return;
    teclas.add(e.key);
    const n = ['1', '2', '3'].indexOf(e.key);
    if (n >= 0) m.ayudar(AYUDAS[n], 'Tele');
  });
  addEventListener('keyup', (e) => teclas.delete(e.key));
  addEventListener('blur', () => teclas.clear());

  /** A cada ayudante nuevo, la ayuda que menos gente tenga. */
  function ayudaDe(j: JugadorTele): Ayuda | undefined {
    if (j.rol !== 'ayudante') return undefined;
    let a = ayudas.get(j.id);
    if (!a) {
      const cuenta = (x: Ayuda) => [...ayudas.values()].filter((y) => y === x).length;
      a = [...AYUDAS].sort((x, y) => cuenta(x) - cuenta(y))[0];
      ayudas.set(j.id, a);
    }
    return a;
  }

  function estado(j: JugadorTele): EstadoLluvia {
    const e: EstadoLluvia = {
      puntos: m.puntos, meta: reglas.meta, tiempo: Math.ceil(m.tiempo), pedido: PEDIDOS[m.pedido].nombre, fase: m.fase,
    };
    const a = ayudaDe(j);
    if (a) { e.ayuda = a; e.espera = Math.max(0, Math.ceil((listo.get(j.id) ?? 0) - m.reloj)); }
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
      listo.clear();
    },
    salir() {
      activo = false;
      teclas.clear();
      dirMovil = 0;
    },
    alUnirse(j) {
      mandar(j, true);
    },
    recibir(j, dato) {
      const msg = dato as MensajeMovil;
      if (msg.t === 'dir' && j.rol === 'protagonista') {
        dirMovil = Math.sign(Number(msg.d) || 0);
        dirHasta = performance.now() + REPITE_DIR_MS * 3;
      }
      if (msg.t === 'ayuda') {
        const a = ayudaDe(j);
        if (!a || m.fase !== 'juego' || (listo.get(j.id) ?? 0) > m.reloj) return;
        listo.set(j.id, m.reloj + DEF_AYUDA[a].espera);
        m.ayudar(a, j.nombre);
        mandar(j);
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
      if (pintura >= 1 / 31) { pintura = 0; dibujar(lienzo, m); }
      // Al ganar, un momento de celebración y la tele pasa a la animación de fin de batalla.
      if (m.fase === 'victoria' && m.t > 2.2 && !avisado) { avisado = true; sesion.terminar(); }
      envio += dt;
      if (envio > 0.25) {
        envio = 0;
        for (const j of sesion.jugadores()) mandar(j);
      }
    },
  };
}
