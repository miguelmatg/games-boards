import { pitido } from '../sesion/sonidos.ts';
import type { JuegoTele, JugadorTele, Sesion } from '../sesion/tele.ts';
import { pistaOculta } from './acertijos.ts';
import { dibujar } from './dibujo.ts';
import { htmlPanel } from './paneles.ts';
import { Motor } from './motor.ts';
import { seguimientoLucas } from './personajes.ts';
import { COLORES, DIRECCIONES, SIN_MOVER_MS, type AccionMaster, type EstadoAdmin, type EstadoMovil, type MensajeMovil, type MensajeTele } from './tipos.ts';

type Ocultos = NonNullable<EstadoMovil['ocultos']>;

// El escape room en la tele: simula, pinta y manda el estado a los móviles de la sesión.

const $ = (id: string) => document.getElementById(id)!;

export function crearEscapeTele(sesion: Sesion): JuegoTele {
  const lienzo = $('lienzo') as HTMLCanvasElement;
  let m = new Motor();
  let activo = false, avisado = false, pintura = 0, depurar = false, envio = 0, usaTeclado = false, ultimaTele = '', moverHasta = 0;
  const ultimos = new Map<string, string>();
  /** Pistas que el máster ha mandado al móvil de cada jugador (la más nueva primero). */
  const pistasDe = new Map<string, string[]>();
  const enviar = (j: JugadorTele, msg: MensajeTele) => sesion.enviar(j, msg);

  /**
   * Reparto de los objetos ocultos de la sala: por turnos entre los ayudantes (si hay menos
   * ayudantes que objetos, alguno recibe varios); sin ayudantes, todos a la protagonista.
   * Se calcula cada vez, así que si alguien entra o se va, el reparto se rehace solo.
   */
  function repartoOcultos() {
    const jugadores = sesion.jugadores(), reparto = new Map<string, Ocultos>();
    const ayudantes = jugadores.filter((j) => j.rol === 'ayudante');
    const destino = ayudantes.length ? ayudantes : jugadores.filter((j) => j.rol === 'protagonista');
    const deLaSala = m.encontrados.filter((id) => m.sala.objetos.some((o) => o.id === id));
    deLaSala.forEach((id, i) => {
      const o = m.sala.objetos.find((x) => x.id === id)!, pista = pistaOculta(id, m.partida), j = destino[i % destino.length];
      if (!pista || !j) return;
      reparto.set(j.id, [{ id, nombre: `${o.emoji} ${o.nombre}`, pista }, ...(reparto.get(j.id) ?? [])]);
    });
    return reparto;
  }
  /** Al encontrar un objeto oculto: suena y la tele dice a quién le ha llegado. */
  const alEncontrar = (o: { id: string }) => {
    pitido([880, 1175, 1568], 0.1);
    const quien = [...repartoOcultos()].find(([, xs]) => xs.some((x) => x.id === o.id))?.[0];
    const j = sesion.jugadores().find((x) => x.id === quien);
    m.decir(!j ? '🔔 ¡Algo ha sonado!' : j.rol === 'protagonista' ? '🔔 ¡Mira tu móvil!' : `🔔 ¡A ${j.nombre} le ha llegado algo!`, 4);
  };
  m.alEncontrar = alEncontrar;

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
    // En el agua, las flechas dan pasos de casilla en casilla, como la cruceta del móvil.
    const flecha = ({ arrowup: 'arriba', arrowdown: 'abajo', arrowleft: 'izquierda', arrowright: 'derecha' } as const)[k as 'arrowup'];
    if (flecha && m.enAgua) m.paso(flecha);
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
   * Manda a cada móvil su estado (solo si ha cambiado): a cada uno, con las pistas que le ha dado
   * el máster; al máster, su panel con soluciones y pistas.
   */
  function mandarEstados() {
    const jugadores = sesion.jugadores();
    m.conMaster = jugadores.some((j) => j.rol === 'master');
    const base = m.estadoMovil();
    pintarTele(base);
    const ocultos = repartoOcultos();
    for (const j of jugadores) {
      const msg: MensajeTele = j.rol === 'master'
        ? { t: 'admin', a: { ...m.admin(), jugadores: jugadores.filter((x) => x.rol !== 'master').map((x) => ({ id: x.id, nombre: x.nombre, rol: x.rol })) } satisfies EstadoAdmin }
        : { t: 'estado', e: { ...base, misPistas: pistasDe.get(j.id) ?? [], ocultos: ocultos.get(j.id) ?? [] } };
      const json = JSON.stringify(msg);
      if (ultimos.get(j.id) === json) continue;
      ultimos.set(j.id, json);
      enviar(j, msg);
    }
  }

  function accionMaster(a: AccionMaster) {
    if (a.a === 'pista' && typeof a.texto === 'string' && a.texto.trim()) {
      const texto = a.texto.trim().slice(0, 200);
      if (a.para === 'tele') m.darPista(texto);
      else {
        const para = sesion.jugadores().filter((j) => (a.para === 'ayudantes' ? j.rol === 'ayudante' : j.id === a.para));
        for (const j of para) pistasDe.set(j.id, [texto, ...(pistasDe.get(j.id) ?? [])].slice(0, 8));
      }
    }
    if (a.a === 'quitarPista') m.quitarPista();
    if (a.a === 'resolver' && typeof a.id === 'string') m.resolverMaster(a.id);
    if (a.a === 'sala' && COLORES.includes(a.c)) m.saltarA(a.c);
    if (a.a === 'reiniciar') { m.reiniciar(); pistasDe.clear(); }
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
      if (m.fase === 'victoria') { m = new Motor(); m.alEncontrar = alEncontrar; }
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
      if (j.rol === 'master' && msg.t === 'master' && msg.a && typeof msg.a === 'object') { accionMaster(msg.a); mandarEstados(); return; }
      // Solo la protagonista mueve a María y toca.
      if (j.rol !== 'protagonista') return;
      if (msg.t === 'mover') { m.entrada = { x: limitar(msg.x), y: limitar(msg.y) }; moverHasta = performance.now() + SIN_MOVER_MS; }
      if (msg.t === 'usar') m.usar();
      if (msg.t === 'paso' && DIRECCIONES.includes(msg.d)) m.paso(msg.d);
      if (msg.t === 'resolver') m.resolver();
      if (msg.t === 'panel' && msg.ac && typeof msg.ac === 'object') m.accion(msg.ac);
      if (msg.t === 'cerrar') m.cerrar();
    },
    frame(dt) {
      const tk = ejeTeclado();
      if (tk.x || tk.y) { m.entrada = tk; usaTeclado = true; }
      else if (usaTeclado) { m.entrada = { x: 0, y: 0 }; usaTeclado = false; }
      // El móvil calla: se ha perdido el «suelta» o llega tarde. María se para.
      else if (moverHasta && performance.now() > moverHasta) { m.entrada = { x: 0, y: 0 }; moverHasta = 0; }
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
