import type { Rol } from '../sesion/protocolo.ts';
import type { AccionPanel } from './acertijos.ts';
import { montarMinimapa } from './minimapa.ts';
import { htmlPanel } from './paneles.ts';
import { COLORES, type EstadoMovil, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El mando del escape room en el móvil: joystick para mover a María y botón de usar.
// Al usar un acertijo, la protagonista lo juega en un panel de su móvil. Los ayudantes ven las
// pistas que les han tocado (cada uno las suyas) y, si se atascan, la pista general de la tele.

const $ = (id: string) => document.getElementById(id)!;
const COLOR_FICHA = { roja: '#e63946', azul: '#2a7de1', verde: '#2bb673', amarilla: '#f4c430' } as const;
const PRUEBA = new URLSearchParams(location.search).has('prueba');
const vibrar = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* sin vibración */ } };

export function montarMandoEscape(enviar: (m: MensajeMovil) => void) {
  let rol: Rol | undefined, ultimo: EstadoMovil | undefined, ultimaSala = '', ultimoPanel = '', ultimasPistas = '';

  function pintar(e: EstadoMovil) {
    document.body.style.setProperty('--sala', e.color);
    $('rotulo').innerHTML = `${rol === 'protagonista' ? '⭐ Protagonista' : '🤝 Ayudante'}<small>${e.salaNombre}</small>`;
    $('fichas').innerHTML = COLORES.map((c) =>
      `<span style="--c:${COLOR_FICHA[c]}" class="${e.fichas.includes(c) ? 'tiene' : ''}"></span>`).join('');
    $('avisoMovil').textContent = e.mensaje;
    // El botón de resolver es solo para probar: sale con ?prueba en la dirección.
    $('btnResolver').hidden = !PRUEBA || !e.cerca?.resoluble;
    if (rol === 'protagonista' && !e.abierto) mapa.pintar(e);
    if (e.sala !== ultimaSala) { ultimaSala = e.sala; vibrar(60); }

    // Panel del acertijo (solo la protagonista). Se rehace solo si cambia, para no cortar el rascado.
    const abierto = rol === 'protagonista' ? e.abierto : undefined;
    $('panelMovil').hidden = !abierto;
    $('btnResolverPanel').hidden = !PRUEBA;
    $('mandoMaria').hidden = rol !== 'protagonista' || !!abierto;
    const clave = JSON.stringify(abierto ?? null) + e.fichas.join();
    if (clave !== ultimoPanel) {
      ultimoPanel = clave;
      if (abierto) {
        $('panelTitulo').textContent = abierto.nombre;
        const cuerpo = $('panelCuerpo');
        cuerpo.innerHTML = htmlPanel(abierto.panel, { resuelto: abierto.resuelto, fichas: e.fichas, secuencia: abierto.secuencia });
        cuerpo.classList.toggle('resuelto', abierto.resuelto);
        if (abierto.resuelto) vibrar(200);
        const tapa = cuerpo.querySelector<HTMLElement>('.tapa');
        if (tapa) montarRascar(tapa, () => enviar({ t: 'panel', ac: { a: 'rascado' } }));
      }
    }

    // Pistas repartidas: las de este móvil. La protagonista las ve si no hay ayudantes.
    const pistas = e.misPistas ?? [];
    const clavePistas = pistas.join('|');
    if (clavePistas !== ultimasPistas) {
      ultimasPistas = clavePistas;
      const html = pistas.map((p) => `<li>${escapar(p)}</li>`).join('');
      $('misPistas').innerHTML = html || '<li>Ahora mismo no tienes pistas. Mira la tele y ayuda hablando.</li>';
      document.querySelector('#pistasMaria .pistas')!.innerHTML = html;
      if (pistas.length) vibrar(80);
    }
    $('pistasMaria').hidden = !pistas.length;
    $('pistaAyuda').hidden = !e.pista;
    $('pistaAyuda').textContent = e.pista ? `💡 La tele dice: ${e.pista}` : '';
  }

  $('panelCuerpo').addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-ac]');
    if (!b?.dataset.ac) return;
    enviar({ t: 'panel', ac: JSON.parse(b.dataset.ac) as AccionPanel });
    vibrar(15);
  });
  $('btnCerrarPanel').onclick = () => enviar({ t: 'cerrar' });
  $('btnResolverPanel').onclick = () => enviar({ t: 'resolver' });

  const mapa = montarMinimapa($('minimapa') as HTMLCanvasElement, (id) => { enviar({ t: 'objeto', id }); vibrar(25); });
  montarHorizontal(() => mapa.repintar());
  $('btnResolver').onclick = () => { enviar({ t: 'resolver' }); vibrar(40); };
  montarJoystick((x, y) => enviar({ t: 'mover', x, y }), (x, y) => mapa.tocar(x, y));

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

/**
 * Joystick que aparece donde se toca el mapa: al arrastrar mueve a María. Un toque sin arrastrar
 * se pasa a `alTocar` (para usar lo que brilla en el mapa).
 */
function montarJoystick(alMover: (x: number, y: number) => void, alTocar: (x: number, y: number) => void) {
  const zona = $('joystick'), base = $('mandoBase'), bola = $('mandoBola');
  const RADIO = 60, ARRASTRE = 12;
  let origen: { x: number; y: number } | undefined, arrastrando = false, ultimo = 0;
  const mandar = (x: number, y: number, ya = false) => {
    const ahora = performance.now();
    if (ya || ahora - ultimo > 50) { ultimo = ahora; alMover(x, y); }
  };
  zona.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    zona.setPointerCapture(e.pointerId);
    const r = zona.getBoundingClientRect();
    origen = { x: e.clientX, y: e.clientY };
    arrastrando = false;
    base.style.left = `${e.clientX - r.left}px`;
    base.style.top = `${e.clientY - r.top}px`;
  });
  zona.addEventListener('pointermove', (e) => {
    if (!origen) return;
    let dx = e.clientX - origen.x, dy = e.clientY - origen.y;
    const d = Math.hypot(dx, dy);
    if (!arrastrando && d < ARRASTRE) return;
    arrastrando = true;
    base.classList.add('activo');
    if (d > RADIO) { dx *= RADIO / d; dy *= RADIO / d; }
    bola.style.transform = `translate(${dx}px, ${dy}px)`;
    // Arriba en la pantalla = hacia el fondo de la sala.
    mandar(dx / RADIO, -dy / RADIO);
  });
  const soltar = (e: PointerEvent) => {
    if (origen && !arrastrando && e.type === 'pointerup') alTocar(e.clientX, e.clientY);
    origen = undefined;
    bola.style.transform = '';
    base.classList.remove('activo');
    if (arrastrando) mandar(0, 0, true);
    arrastrando = false;
  };
  zona.addEventListener('pointerup', soltar);
  zona.addEventListener('pointercancel', soltar);
}

/**
 * El mapa se juega con el móvil en horizontal y a pantalla completa. En Android, un toque pone
 * pantalla completa y gira solo; en iPhone (que no deja) basta con girar el móvil.
 */
function montarHorizontal(alCambiar: () => void) {
  const completa = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
    } catch { /* el navegador no deja: se gira a mano */ }
  };
  const puede = !!document.documentElement.requestFullscreen;
  const boton = $('btnCompleta') as HTMLButtonElement;
  const pintar = () => { boton.hidden = !puede || !!document.fullscreenElement; setTimeout(alCambiar, 50); };
  $('btnGirar').onclick = completa;
  $('btnGirar').hidden = !puede;
  boton.onclick = completa;
  document.addEventListener('fullscreenchange', pintar);
  addEventListener('resize', pintar);
  pintar();
}

const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Tapa negra que se rasca con el dedo. Cuando se ha rascado algo más de la mitad, avisa. */
function montarRascar(tapa: HTMLElement, alAcabar: () => void) {
  const lienzo = document.createElement('canvas');
  tapa.replaceWith(lienzo);
  const r = lienzo.getBoundingClientRect();
  lienzo.width = Math.max(1, Math.round(r.width));
  lienzo.height = Math.max(1, Math.round(r.height));
  const g = lienzo.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#111';
  g.fillRect(0, 0, lienzo.width, lienzo.height);
  g.globalCompositeOperation = 'destination-out';
  let rascando = false, trazos = 0, hecho = false;
  const rascar = (e: PointerEvent) => {
    const b = lienzo.getBoundingClientRect();
    g.beginPath();
    g.arc(e.clientX - b.left, e.clientY - b.top, Math.max(14, lienzo.width * 0.12), 0, Math.PI * 2);
    g.fill();
    if (++trazos % 8 || hecho) return;
    const datos = g.getImageData(0, 0, lienzo.width, lienzo.height).data;
    let claros = 0;
    for (let i = 3; i < datos.length; i += 16) if (datos[i] < 128) claros++;
    if (claros / (datos.length / 16) > 0.55) { hecho = true; alAcabar(); }
  };
  lienzo.addEventListener('pointerdown', (e) => { e.preventDefault(); rascando = true; lienzo.setPointerCapture(e.pointerId); rascar(e); });
  lienzo.addEventListener('pointermove', (e) => { if (rascando) rascar(e); });
  lienzo.addEventListener('pointerup', () => (rascando = false));
  lienzo.addEventListener('pointercancel', () => (rascando = false));
}
