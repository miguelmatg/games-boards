import type { Rol } from '../sesion/protocolo.ts';
import { iconoRol } from '../sesion/iconos.ts';
import { vibrar } from '../sesion/vibrar.ts';
import { REPITE_DIR_MS, type EstadoJuntos, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El mando de «Juntos hasta la puerta», igual para la protagonista y los ayudantes: se mantiene
// pulsada la mitad izquierda o derecha de la pantalla para andar y se toca para saltar. La
// protagonista, si juega sola, cambia entre María y Lucas.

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
 * Toda la pantalla en dos mitades. Mantener pulsada una mitad anda hacia ese lado y un toque
 * corto (en cualquier mitad) salta. Para que un toque no mueva al muñeco, se empieza a andar
 * cuando el dedo lleva un momento apoyado. Si ya hay un dedo andando, otro dedo que toca salta en
 * el acto: así se hacen saltos en diagonal; y se puede saltar y luego mantener para moverse en el
 * aire. La dirección se repite mientras se mantiene, para que la tele pare el muñeco si se pierde
 * un mensaje.
 */
const TOQUE_MS = 140;

function montarCruceta(alCambiar: (d: -1 | 0 | 1) => void, alSaltar: () => void) {
  const zona = $('juntosAndar');
  /** Cada dedo: su lado, si ya anda y cuándo se apoyó. */
  const dedos = new Map<number, { d: -1 | 1; anda: boolean; desde: number; reloj: ReturnType<typeof setTimeout> }>();
  let actual: -1 | 0 | 1 = 0, repetir: ReturnType<typeof setInterval> | undefined;
  const pintar = () => {
    const d = [...dedos.values()].filter((x) => x.anda).at(-1)?.d ?? 0;
    zona.querySelector('[data-d="-1"]')!.classList.toggle('activo', d === -1);
    zona.querySelector('[data-d="1"]')!.classList.toggle('activo', d === 1);
    if (d === actual) return;
    actual = d;
    alCambiar(d);
    clearInterval(repetir);
    repetir = d ? setInterval(() => alCambiar(actual), REPITE_DIR_MS) : undefined;
  };
  const saltar = () => {
    alSaltar();
    zona.classList.add('salta');
    setTimeout(() => zona.classList.remove('salta'), 160);
  };
  const ladoDe = (e: PointerEvent): -1 | 1 => {
    const r = zona.getBoundingClientRect();
    return e.clientX < r.left + r.width / 2 ? -1 : 1;
  };
  zona.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    zona.setPointerCapture(e.pointerId);
    // Otro dedo ya andando: este salta ya.
    const otroAnda = [...dedos.values()].some((x) => x.anda);
    if (otroAnda) saltar();
    const dedo = { d: ladoDe(e), anda: false, desde: performance.now(), reloj: setTimeout(() => { dedo.anda = true; pintar(); }, TOQUE_MS) };
    if (otroAnda) dedo.desde = 0; // ya ha saltado: al soltarlo no vuelve a saltar
    dedos.set(e.pointerId, dedo);
  });
  // Si el dedo se desliza a la otra mitad sin levantarlo, cambia de lado.
  zona.addEventListener('pointermove', (e) => {
    const dedo = dedos.get(e.pointerId);
    if (!dedo || dedo.d === ladoDe(e)) return;
    dedo.d = ladoDe(e);
    if (dedo.anda) { dedos.delete(e.pointerId); dedos.set(e.pointerId, dedo); pintar(); }
  });
  const soltar = (e: PointerEvent) => {
    const dedo = dedos.get(e.pointerId);
    if (!dedo) return;
    clearTimeout(dedo.reloj);
    dedos.delete(e.pointerId);
    // Un toque corto: salto.
    if (!dedo.anda && dedo.desde && e.type === 'pointerup') saltar();
    pintar();
  };
  zona.addEventListener('pointerup', soltar);
  zona.addEventListener('pointercancel', soltar);
  zona.addEventListener('lostpointercapture', soltar);
  zona.addEventListener('contextmenu', (e) => e.preventDefault());
  const todo = () => { for (const x of dedos.values()) clearTimeout(x.reloj); dedos.clear(); pintar(); };
  addEventListener('blur', todo);
  document.addEventListener('visibilitychange', todo);
}
