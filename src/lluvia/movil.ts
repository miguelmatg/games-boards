import type { Rol } from '../sesion/protocolo.ts';
import { icono, iconoRol } from '../sesion/iconos.ts';
import { vibrar } from '../sesion/vibrar.ts';
import { DEF_AYUDA } from './reglas.ts';
import type { EstadoLluvia, MensajeMovil, MensajeTele } from './tipos.ts';

// El mando de Lluvia de recursos: la protagonista arrastra el dedo como en un trackpad para
// mover el carro; cada ayudante tiene un botón con su ayuda, que luego tarda en recargarse.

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
  montarTrackpad((dx) => enviar({ t: 'mover', dx }));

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

/** Zona de arrastre: lo que se mueve el dedo a los lados se manda (sumado) cada ~40 ms. */
function montarTrackpad(alMover: (dx: number) => void) {
  const zona = $('trackpad');
  let x: number | undefined, pendiente = 0, ultimo = 0, temporizador: ReturnType<typeof setTimeout> | undefined;
  const soltar = () => {
    if (pendiente) alMover(pendiente);
    pendiente = 0;
    ultimo = performance.now();
  };
  zona.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    zona.setPointerCapture(e.pointerId);
    x = e.clientX;
    zona.classList.add('activo');
  });
  zona.addEventListener('pointermove', (e) => {
    if (x === undefined) return;
    pendiente += (e.clientX - x) / zona.clientWidth;
    x = e.clientX;
    if (performance.now() - ultimo > 40) soltar();
    else if (!temporizador) temporizador = setTimeout(() => { temporizador = undefined; soltar(); }, 40);
  });
  const fin = () => { x = undefined; zona.classList.remove('activo'); soltar(); };
  zona.addEventListener('pointerup', fin);
  zona.addEventListener('pointercancel', fin);
}
