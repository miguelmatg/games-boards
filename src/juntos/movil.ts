import type { Rol } from '../sesion/protocolo.ts';
import { iconoRol } from '../sesion/iconos.ts';
import { vibrar } from '../sesion/vibrar.ts';
import { ECO_MAL, ECO_MS, ECO_REGULAR, REPITE_DIR_MS, type EstadoJuntos, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El mando de «Juntos hasta la puerta», igual para la protagonista y los ayudantes: botones ◀ ▶
// abajo a la izquierda para andar y botón de saltar abajo a la derecha. La protagonista, si juega
// sola, cambia entre María y Lucas con el botón de debajo. Arriba se ve el retraso con la tele.

const $ = (id: string) => document.getElementById(id)!;

/**
 * `conexion`: la conexión con la tele, para ver si va directa por la wifi o pasa por un servidor
 * de internet (que añade retraso).
 */
export function montarMandoJuntos(enviar: (m: MensajeMovil) => void, conexion: () => RTCPeerConnection | undefined = () => undefined) {
  let rol: Rol | undefined, ultimo: EstadoJuntos | undefined, seguro = 0;
  // Un eco a la tele cada poco para ver cuánto tarda un mensaje en ir y volver. Mandar algo tan
  // seguido además mantiene despierta la wifi del móvil: dormida, cada mensaje tarda mucho más.
  let eco = 0, mediana: number | undefined, servidor = false, ruta = 0;
  const ecos = new Map<number, number>(), tiempos: number[] = [];
  setInterval(() => {
    if ($('mandoJuntos').hidden) return;
    ecos.set(++eco, performance.now());
    enviar({ t: 'eco', n: eco, ms: mediana, servidor });
    for (const k of ecos.keys()) if (k < eco - 20) ecos.delete(k);
    if (++ruta % 20 === 1) void verRuta();
  }, ECO_MS);
  async function verRuta() {
    const pc = conexion();
    if (!pc) return;
    try {
      const st = await pc.getStats();
      const pares = [...st.values()].filter((v) => v.type === 'candidate-pair' && (v.selected || v.nominated) && v.state === 'succeeded');
      const par = pares[0];
      if (!par) return;
      const tipo = (id: string) => st.get(id)?.candidateType;
      servidor = tipo(par.localCandidateId) === 'relay' || tipo(par.remoteCandidateId) === 'relay';
    } catch { /* sin estadísticas: no se sabe */ }
  }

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
      if (m.t === 'eco') {
        const ida = ecos.get(m.n);
        if (ida === undefined) return;
        ecos.delete(m.n);
        tiempos.push(performance.now() - ida);
        if (tiempos.length > 8) tiempos.shift();
        // La mediana de los últimos: un mensaje suelto que tarda no lo pone en rojo.
        const ms = (mediana = Math.round([...tiempos].sort((a, b) => a - b)[tiempos.length >> 1])), el = $('juntosEco');
        el.textContent = `📶 ${ms} ms${servidor ? ' · por internet' : ''}`;
        el.className = ms < ECO_REGULAR ? 'bien' : ms < ECO_MAL ? 'regular' : 'mal';
      }
    },
  };
}

/**
 * Abajo a la izquierda, dos botones fijos ◀ ▶: mientras se mantiene uno, se anda hacia ese lado,
 * desde el primer instante (sin zona muerta ni arrastre). Se puede deslizar el pulgar de uno a otro
 * sin levantarlo. Abajo a la derecha, el botón de saltar, que salta al tocarlo. Con un pulgar en
 * cada lado se salta en diagonal y se mueve en el aire. La dirección se repite mientras se
 * mantiene, para que la tele pare el muñeco si se pierde un mensaje.
 */
function montarCruceta(alCambiar: (d: -1 | 0 | 1) => void, alSaltar: () => void) {
  const pad = $('juntosPad'), salto = $('juntosSaltar');
  const dedos = new Map<number, -1 | 1>();
  let actual: -1 | 0 | 1 = 0, repetir: ReturnType<typeof setInterval> | undefined;
  const pintar = () => {
    const d = [...dedos.values()].at(-1) ?? 0;
    pad.querySelector('[data-d="-1"]')!.classList.toggle('activo', d === -1);
    pad.querySelector('[data-d="1"]')!.classList.toggle('activo', d === 1);
    if (d === actual) return;
    actual = d;
    alCambiar(d);
    clearInterval(repetir);
    repetir = d ? setInterval(() => alCambiar(actual), REPITE_DIR_MS) : undefined;
  };
  const ladoDe = (e: PointerEvent): -1 | 1 => {
    const r = pad.getBoundingClientRect();
    return e.clientX < r.left + r.width / 2 ? -1 : 1;
  };
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, ladoDe(e));
    pintar();
  });
  pad.addEventListener('pointermove', (e) => {
    if (!dedos.has(e.pointerId) || dedos.get(e.pointerId) === ladoDe(e)) return;
    dedos.delete(e.pointerId);
    dedos.set(e.pointerId, ladoDe(e));
    pintar();
  });
  const soltar = (e: PointerEvent) => { if (dedos.delete(e.pointerId)) pintar(); };
  pad.addEventListener('pointerup', soltar);
  pad.addEventListener('pointercancel', soltar);
  pad.addEventListener('lostpointercapture', soltar);
  salto.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    alSaltar();
    salto.classList.add('activo');
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) salto.addEventListener(ev, () => salto.classList.remove('activo'));
  for (const el of [pad, salto]) el.addEventListener('contextmenu', (e) => e.preventDefault());
  const todo = () => { dedos.clear(); pintar(); };
  addEventListener('blur', todo);
  document.addEventListener('visibilitychange', todo);
}
