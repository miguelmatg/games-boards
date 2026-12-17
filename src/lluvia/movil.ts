import type { Rol } from '../sesion/protocolo.ts';
import { icono, iconoRol } from '../sesion/iconos.ts';
import { vibrar } from '../sesion/vibrar.ts';
import { DEF_AYUDA } from './reglas.ts';
import { REPITE_DIR_MS, type EstadoLluvia, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El mando de Lluvia de recursos: la protagonista mantiene pulsada la mitad izquierda o derecha
// del móvil para mover el carro; cada ayudante tiene un botón con su ayuda, que luego tarda en recargarse.

const $ = (id: string) => document.getElementById(id)!;

export function montarMandoLluvia(enviar: (m: MensajeMovil) => void) {
  let rol: Rol | undefined, ultimo: EstadoLluvia | undefined, recarga = 0, cuenta: ReturnType<typeof setInterval> | undefined;
  const boton = $('btnAyuda') as HTMLButtonElement;

  function pintar(e: EstadoLluvia) {
    $('lluviaRotulo').innerHTML = `${rol === 'protagonista' ? `${iconoRol('protagonista')} Protagonista` : `${iconoRol('ayudante')} Ayudante`}<small>Pedido: ${e.pedido}</small>`;
    $('lluviaPuntos').textContent = `${e.puntos} / ${e.meta} pt · ${Math.floor(e.tiempo / 60)}:${String(e.tiempo % 60).padStart(2, '0')}`;
    $('lluviaMaria').hidden = rol !== 'protagonista';
    $('lluviaAyuda').hidden = rol !== 'ayudante';
    if (rol === 'ayudante') {
      if (!e.ayuda) return;
      const a = DEF_AYUDA[e.ayuda];
      $('ayudaEmoji').innerHTML = icono(`assets/lluvia/icono-${e.ayuda}.webp`, a.emoji);
      $('ayudaNombre').textContent = a.nombre;
      $('ayudaTexto').textContent = a.texto;
      // La cuenta atrás se lleva en el móvil a partir de lo que dice la tele.
      recarga = e.espera ?? 0;
      pintarRecarga();
    }
  }

  function pintarRecarga() {
    const listo = recarga <= 0 && ultimo?.fase === 'juego';
    boton.disabled = !listo;
    $('ayudaEspera').textContent = recarga > 0 ? `Lista en ${recarga} s` : listo ? '¡Pulsa para ayudar!' : '';
    clearInterval(cuenta);
    if (recarga > 0) cuenta = setInterval(() => { recarga--; if (recarga <= 0) vibrar(40); pintarRecarga(); }, 1000);
  }

  boton.onclick = () => {
    enviar({ t: 'ayuda' });
    vibrar(60);
    boton.disabled = true;
  };
  montarMandoCarro((d) => enviar({ t: 'dir', d }));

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
