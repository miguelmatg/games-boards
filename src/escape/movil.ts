import type { Rol } from '../sesion/protocolo.ts';
import { COLORES, type EstadoMovil, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El mando del escape room en el móvil: joystick para mover a María y botón de usar.
// Los ayudantes de momento solo ven el estado; sus ayudas están por decidir.

const $ = (id: string) => document.getElementById(id)!;
const COLOR_FICHA = { roja: '#e63946', azul: '#2a7de1', verde: '#2bb673', amarilla: '#f4c430' } as const;
const vibrar = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* sin vibración */ } };

export function montarMandoEscape(enviar: (m: MensajeMovil) => void) {
  let rol: Rol | undefined, ultimo: EstadoMovil | undefined, ultimaSala = '';

  function pintar(e: EstadoMovil) {
    document.body.style.setProperty('--sala', e.color);
    $('rotulo').innerHTML = `${rol === 'protagonista' ? '⭐ Protagonista' : '🤝 Ayudante'}<small>${e.salaNombre}</small>`;
    $('fichas').innerHTML = COLORES.map((c) =>
      `<span style="--c:${COLOR_FICHA[c]}" class="${e.fichas.includes(c) ? 'tiene' : ''}"></span>`).join('');
    $('avisoMovil').textContent = e.mensaje;
    const usar = $('btnUsar') as HTMLButtonElement;
    usar.disabled = !e.cerca;
    usar.textContent = e.cerca ? `✋ ${e.cerca.nombre}` : '✋ Acércate a algo';
    $('btnResolver').hidden = !e.cerca?.resoluble;
    if (e.sala !== ultimaSala) { ultimaSala = e.sala; vibrar(60); }
  }

  $('btnUsar').onclick = () => { enviar({ t: 'usar' }); vibrar(20); };
  $('btnResolver').onclick = () => { enviar({ t: 'resolver' }); vibrar(40); };
  montarJoystick((x, y) => enviar({ t: 'mover', x, y }));

  return {
    rol(r: Rol | null) {
      rol = r ?? undefined;
      $('mandoMaria').hidden = r !== 'protagonista';
      $('mandoAyuda').hidden = r !== 'ayudante';
      if (ultimo) pintar(ultimo);
    },
    recibir(m: MensajeTele) {
      if (m.t === 'estado') pintar((ultimo = m.e));
    },
  };
}

/** Joystick táctil: se toca en cualquier punto de la zona y se arrastra. */
function montarJoystick(alMover: (x: number, y: number) => void) {
  const zona = $('joystick'), mando = $('mandoBola');
  const RADIO = 70;
  let origen: { x: number; y: number } | undefined, ultimo = 0;
  const mandar = (x: number, y: number, ya = false) => {
    const ahora = performance.now();
    if (ya || ahora - ultimo > 50) { ultimo = ahora; alMover(x, y); }
  };
  zona.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    zona.setPointerCapture(e.pointerId);
    const r = zona.getBoundingClientRect();
    origen = { x: e.clientX, y: e.clientY };
    mando.style.left = `${e.clientX - r.left}px`;
    mando.style.top = `${e.clientY - r.top}px`;
    mando.classList.add('activo');
  });
  zona.addEventListener('pointermove', (e) => {
    if (!origen) return;
    let dx = e.clientX - origen.x, dy = e.clientY - origen.y;
    const d = Math.hypot(dx, dy);
    if (d > RADIO) { dx *= RADIO / d; dy *= RADIO / d; }
    mando.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    // Arriba en la pantalla = hacia el fondo de la sala.
    mandar(dx / RADIO, -dy / RADIO);
  });
  const soltar = () => {
    origen = undefined;
    mando.style.transform = 'translate(-50%, -50%)';
    mando.classList.remove('activo');
    mandar(0, 0, true);
  };
  zona.addEventListener('pointerup', soltar);
  zona.addEventListener('pointercancel', soltar);
}
