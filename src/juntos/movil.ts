import type { Rol } from '../sesion/protocolo.ts';
import { iconoRol } from '../sesion/iconos.ts';
import { vibrar } from '../sesion/vibrar.ts';
import { REPITE_DIR_MS, type EstadoJuntos, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El mando de «Juntos hasta la puerta», igual para la protagonista y los ayudantes: se mantiene
// pulsada la mitad izquierda o derecha de abajo para andar y se toca arriba (o se desliza el dedo
// hacia arriba) para saltar. La protagonista, si juega sola, cambia entre María y Lucas.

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

  montarCruceta((d) => enviar({ t: 'dir', d }), () => { enviar({ t: 'saltar' }); vibrar(20); });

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
 * Abajo, dos mitades: mientras se mantiene pulsada la izquierda se anda a la izquierda, y la
 * derecha, a la derecha. Se repite mientras se mantiene, para que la tele pare el muñeco si se
 * pierde un mensaje. Arriba, la zona de saltar; también se salta deslizando hacia arriba el dedo
 * que anda, así se puede jugar con un solo dedo.
 */
function montarCruceta(alCambiar: (d: -1 | 0 | 1) => void, alSaltar: () => void) {
  const zona = $('juntosAndar'), salto = $('juntosSaltar');
  const dedos = new Map<number, { d: -1 | 1; y: number }>();
  let actual: -1 | 0 | 1 = 0, repetir: ReturnType<typeof setInterval> | undefined;
  const pintar = () => {
    const d = [...dedos.values()].at(-1)?.d ?? 0;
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
    dedos.set(e.pointerId, { d: ladoDe(e), y: e.clientY });
    pintar();
  });
  zona.addEventListener('pointermove', (e) => {
    const dedo = dedos.get(e.pointerId);
    if (!dedo) return;
    // Deslizar hacia arriba: salta (una vez por deslizamiento).
    if (dedo.y - e.clientY > 45) { dedo.y = e.clientY; alSaltar(); flash(); }
    else if (e.clientY > dedo.y) dedo.y = e.clientY;
    if (dedo.d !== ladoDe(e)) { dedos.delete(e.pointerId); dedos.set(e.pointerId, { d: ladoDe(e), y: dedo.y }); pintar(); }
  });
  const soltar = (e: PointerEvent) => { dedos.delete(e.pointerId); pintar(); };
  zona.addEventListener('pointerup', soltar);
  zona.addEventListener('pointercancel', soltar);
  zona.addEventListener('lostpointercapture', soltar);
  const flash = () => { salto.classList.add('activo'); setTimeout(() => salto.classList.remove('activo'), 140); };
  salto.addEventListener('pointerdown', (e) => { e.preventDefault(); alSaltar(); flash(); });
  for (const el of [zona, salto]) el.addEventListener('contextmenu', (e) => e.preventDefault());
  const todo = () => { dedos.clear(); pintar(); };
  addEventListener('blur', todo);
  document.addEventListener('visibilitychange', todo);
}
