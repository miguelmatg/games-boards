import type { Rol } from '../sesion/protocolo.ts';
import { iconoRol } from '../sesion/iconos.ts';
import { vibrar } from '../sesion/vibrar.ts';
import { REPITE_DIR_MS, type EstadoJuntos, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El mando de «Juntos hasta la puerta», igual para la protagonista y los ayudantes: joystick a
// la izquierda para andar y botón a la derecha para saltar. La protagonista, si juega sola,
// cambia entre María y Lucas con el botón de arriba.

const $ = (id: string) => document.getElementById(id)!;

export function montarMandoJuntos(enviar: (m: MensajeMovil) => void) {
  let rol: Rol | undefined, ultimo: EstadoJuntos | undefined, seguro = 0;

  function pintar(e: EstadoJuntos) {
    const quien = rol === 'protagonista' ? `${iconoRol('protagonista')} Protagonista` : `${iconoRol('ayudante')} Ayudante`;
    $('juntosRotulo').innerHTML = `${quien}<small>Nivel ${e.nivel} de ${e.niveles}: ${e.nombreNivel}</small>`;
    $('juntosQuien').innerHTML = e.muneco ? `Mueves a <b style="color:${e.color}">${e.muneco}</b>` : 'Ya sois 6 muñecos: mira la tele y anima';
    $('juntosPista').textContent = e.pista;
    document.body.style.setProperty('--sala', e.color);
    const cambiar = $('juntosCambiar');
    cambiar.hidden = !e.cambiarA;
    if (e.cambiarA) cambiar.textContent = `🔄 Pasar a mover a ${e.cambiarA}`;
    $('juntosReiniciar').hidden = rol !== 'protagonista';
  }

  $('juntosCambiar').addEventListener('click', () => { enviar({ t: 'cambiar' }); vibrar(30); });
  // Empezar el nivel otra vez, por si se queda atascado: hay que tocarlo dos veces.
  const reiniciar = $('juntosReiniciar');
  reiniciar.addEventListener('click', () => {
    if (performance.now() - seguro < 3000) {
      seguro = 0;
      enviar({ t: 'reiniciar' });
      reiniciar.textContent = '↺ Empezar el nivel otra vez';
      return;
    }
    seguro = performance.now();
    reiniciar.textContent = '¿Seguro? Toca otra vez para empezar el nivel';
    setTimeout(() => { if (performance.now() - seguro >= 3000) reiniciar.textContent = '↺ Empezar el nivel otra vez'; }, 3100);
  });

  montarCruceta((d) => { enviar({ t: 'dir', d }); if (d) vibrar(15); }, () => { enviar({ t: 'saltar' }); vibrar(25); });

  return {
    rol(r: Rol | null) {
      rol = r ?? undefined;
      if (ultimo) pintar(ultimo);
    },
    recibir(m: MensajeTele) {
      if (m.t === 'estado') pintar((ultimo = m.e));
    },
  };
}

/**
 * A la izquierda, un joystick que aparece donde se pone el dedo: arrastrándolo a un lado se anda
 * hacia ese lado. A la derecha, el botón de saltar, que salta en cuanto se toca. Con un pulgar en
 * cada uno se hacen saltos en diagonal y se mueve en el aire. La dirección se repite mientras se
 * mantiene, para que la tele pare el muñeco si se pierde un mensaje.
 */
function montarCruceta(alCambiar: (d: -1 | 0 | 1) => void, alSaltar: () => void) {
  const zona = $('juntosStick'), base = $('juntosBase'), bola = $('juntosBola'), salto = $('juntosSaltar');
  const RADIO = 56, MUERTA = 14;
  let dedo: number | undefined, origen = 0, actual: -1 | 0 | 1 = 0, repetir: ReturnType<typeof setInterval> | undefined;
  const poner = (d: -1 | 0 | 1) => {
    if (d === actual) return;
    actual = d;
    alCambiar(d);
    clearInterval(repetir);
    repetir = d ? setInterval(() => alCambiar(actual), REPITE_DIR_MS) : undefined;
  };
  zona.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (dedo !== undefined) return;
    dedo = e.pointerId;
    zona.setPointerCapture(e.pointerId);
    const r = zona.getBoundingClientRect();
    origen = e.clientX;
    base.style.left = `${e.clientX - r.left}px`;
    base.style.top = `${e.clientY - r.top}px`;
    base.classList.add('activo');
  });
  zona.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dedo) return;
    let dx = e.clientX - origen;
    // Si el dedo se pasa mucho, la base lo sigue: así cambiar de lado es rápido.
    if (Math.abs(dx) > RADIO * 1.6) { origen = e.clientX - Math.sign(dx) * RADIO; dx = Math.sign(dx) * RADIO;
      base.style.left = `${origen - zona.getBoundingClientRect().left}px`; }
    const x = Math.max(-RADIO, Math.min(RADIO, dx));
    bola.style.transform = `translateX(${x}px)`;
    poner(Math.abs(dx) < MUERTA ? 0 : dx < 0 ? -1 : 1);
  });
  const soltar = (e: PointerEvent) => {
    if (e.pointerId !== dedo) return;
    dedo = undefined;
    bola.style.transform = '';
    base.classList.remove('activo');
    poner(0);
  };
  zona.addEventListener('pointerup', soltar);
  zona.addEventListener('pointercancel', soltar);
  zona.addEventListener('lostpointercapture', soltar);
  salto.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    alSaltar();
    salto.classList.add('activo');
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) salto.addEventListener(ev, () => salto.classList.remove('activo'));
  for (const el of [zona, salto]) el.addEventListener('contextmenu', (e) => e.preventDefault());
  const todo = () => { dedo = undefined; bola.style.transform = ''; base.classList.remove('activo'); poner(0); };
  addEventListener('blur', todo);
  document.addEventListener('visibilitychange', todo);
}
