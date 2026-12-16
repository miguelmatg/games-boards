import type { JuegoTele, JugadorTele, Sesion } from '../sesion/tele.ts';
import { dibujar } from './dibujo.ts';
import { Motor } from './motor.ts';
import { seguimientoLucas } from './personajes.ts';
import { COLORES, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El escape room en la tele: simula, pinta y manda el estado a los móviles de la sesión.

const $ = (id: string) => document.getElementById(id)!;

export function crearEscapeTele(sesion: Sesion): JuegoTele {
  const lienzo = $('lienzo') as HTMLCanvasElement;
  let m = new Motor();
  let activo = false, avisado = false, pintura = 0, depurar = false, ultimoEstado = '', envio = 0, usaTeclado = false;
  const enviar = (j: JugadorTele, msg: MensajeTele) => sesion.enviar(j, msg);

  // ---- Teclado para probar sin móvil ----
  const teclas = new Set<string>();
  addEventListener('keydown', (e) => {
    if (!activo) return;
    const k = e.key.toLowerCase();
    teclas.add(k);
    if (k === 'e' || k === 'enter') m.usar();
    if (k === 'r') m.resolver();
    if (k === 'd' && e.shiftKey) depurar = !depurar;
    if (k === 't') $('ajustes').hidden = !$('ajustes').hidden;
    if (['1', '2', '3', '4'].includes(k)) m.saltarA(COLORES[Number(k) - 1]);
  });
  addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
  addEventListener('blur', () => teclas.clear());
  const ejeTeclado = () => ({
    x: (teclas.has('arrowright') || teclas.has('d') ? 1 : 0) - (teclas.has('arrowleft') || teclas.has('a') ? 1 : 0),
    y: (teclas.has('arrowup') || teclas.has('w') ? 1 : 0) - (teclas.has('arrowdown') || teclas.has('s') ? 1 : 0),
  });
  montarAjustes();

  return {
    entrar() {
      activo = true;
      // Se empieza al llegar; si se vuelve a esta batalla sin acabarla, se sigue donde se dejó.
      if (m.fase === 'victoria') m = new Motor();
      if (m.fase === 'lobby') m.empezar();
      avisado = false;
      ultimoEstado = '';
    },
    salir() {
      activo = false;
      teclas.clear();
      m.entrada = { x: 0, y: 0 };
      $('ajustes').hidden = true;
    },
    alUnirse(j) {
      // El estado solo se manda cuando cambia: al que llega se le manda ya.
      enviar(j, { t: 'estado', e: m.estadoMovil() });
    },
    recibir(j, dato) {
      const msg = dato as MensajeMovil;
      // Por ahora solo la protagonista mueve a María y toca. Las ayudas de los demás están por decidir.
      if (j.rol !== 'protagonista') return;
      if (msg.t === 'mover') m.entrada = { x: limitar(msg.x), y: limitar(msg.y) };
      if (msg.t === 'usar') m.usar();
      if (msg.t === 'resolver') m.resolver();
    },
    frame(dt) {
      const tk = ejeTeclado();
      if (tk.x || tk.y) { m.entrada = tk; usaTeclado = true; }
      else if (usaTeclado) { m.entrada = { x: 0, y: 0 }; usaTeclado = false; }
      m.actualizar(dt);
      // Se simula en cada fotograma pero se pinta como mucho a 30 por segundo: en una tele
      // lenta se nota más pintar de más que ir a 30.
      pintura += dt;
      if (pintura >= 1 / 31) { pintura = 0; dibujar(lienzo, m, { depurar }); }
      // Al ganar, la tele pasa a la animación de fin de batalla.
      if (m.fase === 'victoria' && !avisado) { avisado = true; sesion.terminar(); }
      envio += dt;
      if (envio > 0.1) {
        envio = 0;
        const e = m.estadoMovil(), json = JSON.stringify(e);
        if (json !== ultimoEstado) {
          ultimoEstado = json;
          for (const j of sesion.jugadores()) enviar(j, { t: 'estado', e });
        }
      }
    },
  };
}

/** Deslizadores para ajustar en vivo cómo sigue Lucas (tecla T). */
function montarAjustes() {
  const caja = $('ajustes');
  const rangos: [keyof typeof seguimientoLucas, string, number, number, number][] = [
    ['retardo', 'Retardo (s)', 0, 1.5, 0.05],
    ['distancia', 'Distancia (m)', 0.4, 3, 0.1],
    ['aceleracion', 'Aceleración (m/s²)', 1, 30, 0.5],
    ['velMax', 'Velocidad máx. (m/s)', 1, 8, 0.1],
  ];
  caja.innerHTML = '<b>Lucas sigue a María</b>' + rangos
    .map(([k, txt, min, max, paso]) =>
      `<label>${txt} <output id="v-${k}">${seguimientoLucas[k]}</output>` +
      `<input type="range" data-k="${k}" min="${min}" max="${max}" step="${paso}" value="${seguimientoLucas[k]}"></label>`)
    .join('');
  caja.querySelectorAll<HTMLInputElement>('input').forEach((inp) =>
    inp.addEventListener('input', () => {
      const k = inp.dataset.k as keyof typeof seguimientoLucas;
      seguimientoLucas[k] = Number(inp.value);
      $(`v-${k}`).textContent = inp.value;
    }),
  );
}

const limitar = (v: unknown) => Math.max(-1, Math.min(1, Number(v) || 0));
