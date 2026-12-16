import type { JuegoTele, JugadorTele, Sesion } from '../sesion/tele.ts';
import { PISTAS_AYUDANTES } from './acertijos.ts';
import { dibujar } from './dibujo.ts';
import { htmlPanel } from './paneles.ts';
import { Motor } from './motor.ts';
import { seguimientoLucas } from './personajes.ts';
import { COLORES, type EstadoMovil, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El escape room en la tele: simula, pinta y manda el estado a los móviles de la sesión.

const $ = (id: string) => document.getElementById(id)!;

export function crearEscapeTele(sesion: Sesion): JuegoTele {
  const lienzo = $('lienzo') as HTMLCanvasElement;
  let m = new Motor();
  let activo = false, avisado = false, pintura = 0, depurar = false, envio = 0, usaTeclado = false, ultimaTele = '';
  const ultimos = new Map<string, string>();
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
  // Con ?prueba en la dirección, la consola puede tocar el motor (para probar sin andar).
  if (new URLSearchParams(location.search).has('prueba')) Object.assign(window, { motorEscape: () => m });

  /**
   * Manda a cada móvil su estado (solo si ha cambiado). Las pistas de la habitación se reparten
   * por turnos entre los ayudantes; si no hay ayudantes, las ve la protagonista.
   */
  function mandarEstados() {
    const base = m.estadoMovil();
    pintarTele(base);
    const pistas = m.fase === 'juego' ? PISTAS_AYUDANTES[m.sala.id] : [];
    const jugadores = sesion.jugadores(), ayudantes = jugadores.filter((j) => j.rol === 'ayudante');
    for (const j of jugadores) {
      let mias: string[] = [];
      if (!ayudantes.length && j.rol === 'protagonista') mias = pistas;
      const k = ayudantes.indexOf(j);
      if (k >= 0 && pistas.length)
        mias = ayudantes.length <= pistas.length ? pistas.filter((_, i) => i % ayudantes.length === k) : [pistas[k % pistas.length]];
      // El mini mapa (que cambia al andar) solo le hace falta a la protagonista.
      const e: EstadoMovil = { ...base, misPistas: mias, mapa: j.rol === 'protagonista' ? base.mapa : undefined };
      const json = JSON.stringify(e);
      if (ultimos.get(j.id) === json) continue;
      ultimos.set(j.id, json);
      enviar(j, { t: 'estado', e });
    }
  }

  /** En la tele: el panel del acertijo abierto (para que todos lo vean) y la pista general. */
  function pintarTele(e: EstadoMovil) {
    const clave = JSON.stringify([e.abierto, e.pista, e.fichas]);
    if (clave === ultimaTele) return;
    ultimaTele = clave;
    $('pistaTele').hidden = !e.pista;
    $('pistaTele').textContent = e.pista ?? '';
    $('panelTele').hidden = !e.abierto;
    if (!e.abierto) return;
    $('panelTeleTitulo').textContent = e.abierto.nombre;
    const cuerpo = $('panelTeleCuerpo');
    cuerpo.innerHTML = htmlPanel(e.abierto.panel, { resuelto: e.abierto.resuelto, fichas: e.fichas, secuencia: e.abierto.secuencia });
    cuerpo.classList.toggle('resuelto', e.abierto.resuelto);
  }

  return {
    entrar() {
      activo = true;
      // Se empieza al llegar; si se vuelve a esta batalla sin acabarla, se sigue donde se dejó.
      if (m.fase === 'victoria') m = new Motor();
      if (m.fase === 'lobby') m.empezar();
      avisado = false;
      ultimos.clear();
      ultimaTele = '';
    },
    salir() {
      activo = false;
      teclas.clear();
      m.entrada = { x: 0, y: 0 };
      $('ajustes').hidden = true;
      $('panelTele').hidden = true;
      $('pistaTele').hidden = true;
    },
    alUnirse(j) {
      // El estado solo se manda cuando cambia: al que llega se le manda ya.
      ultimos.delete(j.id);
      mandarEstados();
    },
    recibir(j, dato) {
      const msg = dato as MensajeMovil;
      // Por ahora solo la protagonista mueve a María y toca. Las ayudas de los demás están por decidir.
      if (j.rol !== 'protagonista') return;
      if (msg.t === 'mover') m.entrada = { x: limitar(msg.x), y: limitar(msg.y) };
      if (msg.t === 'usar') m.usar();
      if (msg.t === 'resolver') m.resolver();
      if (msg.t === 'panel' && msg.ac && typeof msg.ac === 'object') m.accion(msg.ac);
      if (msg.t === 'cerrar') m.cerrar();
      if (msg.t === 'objeto' && typeof msg.id === 'string') m.tocarObjeto(msg.id);
      if (msg.t === 'ir') m.caminarA(Number(msg.x), Number(msg.z));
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
      if (envio > 0.1) { envio = 0; mandarEstados(); }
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
