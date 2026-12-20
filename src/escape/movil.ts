import type { Rol } from '../sesion/protocolo.ts';
import { icono, iconoRol } from '../sesion/iconos.ts';
import { vibrar } from '../sesion/vibrar.ts';
import type { AccionPanel } from './acertijos.ts';
import { htmlOculta, htmlPanel } from './paneles.ts';
import { COLORES, REPITE_MOVER_MS, type AccionMaster, type Color, type Direccion, type EstadoAdmin, type EstadoMovil, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El mando del escape room en el móvil, en vertical.
// - Protagonista: arrastra en cualquier sitio para mover a María y toca para usar lo que tenga delante.
//   Al usar un acertijo o una pista, lo ve en un panel (con imágenes, sin explicaciones).
// - Ayudante: ve las pistas que el máster le manda solo a él.
// - Máster: ve todos los acertijos con su solución y sus pistas, y decide cuándo darlas.

const $ = (id: string) => document.getElementById(id)!;
const COLOR_FICHA = { roja: '#e63946', azul: '#2a7de1', verde: '#2bb673', amarilla: '#f4c430' } as const;
const PRUEBA = new URLSearchParams(location.search).has('prueba');
const ROTULO: Record<Rol, string> = {
  protagonista: `${iconoRol('protagonista')} Protagonista`,
  ayudante: `${iconoRol('ayudante')} Ayudante`,
  master: `${iconoRol('master')} Máster`,
};
const ESTADO = { hecho: '✅ Resuelto', pendiente: '🔓 Pendiente', bloqueado: '🔒 Aún no' } as const;

export function montarMandoEscape(enviar: (m: MensajeMovil) => void, terminar: () => void) {
  let rol: Rol | undefined, ultimo: EstadoMovil | undefined, ultimaSala = '', ultimoPanel = '', ultimasPistas = '', ultimosOcultos = '';
  let ultimoAdmin: EstadoAdmin | undefined, claveAdmin = '', estados = new Map<string, string>();

  function cabecera(sala: string, salaNombre: string, color: string, fichas: Color[]) {
    document.body.style.setProperty('--sala', color);
    $('rotulo').innerHTML = `${rol ? ROTULO[rol] : ''}<small>${salaNombre}</small>`;
    $('fichas').innerHTML = COLORES.map((c) =>
      `<span class="${fichas.includes(c) ? 'tiene' : ''}">${icono(`assets/escape/ficha-${c}.webp`, c)}</span>`).join('');
    if (sala !== ultimaSala) { ultimaSala = sala; vibrar(60); }
  }

  function pintar(e: EstadoMovil) {
    cabecera(e.sala, e.salaNombre, e.color, e.fichas);
    $('avisoMovil').textContent = e.mensaje;
    // El botón de resolver es solo para probar: sale con ?prueba en la dirección.
    $('btnResolver').hidden = !PRUEBA || !e.resoluble;
    // En el agua no hay joystick: cruceta, un paso por toque y sin diagonales.
    $('joystick').hidden = !!e.cruceta;
    $('cruceta').hidden = !e.cruceta;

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

    // Los objetos ocultos que le han llegado a este móvil: imágenes animadas, sin texto.
    const ocultos = e.ocultos ?? [];
    const claveOcultos = ocultos.map((o) => o.id).join();
    if (claveOcultos !== ultimosOcultos) {
      const nuevo = claveOcultos.length > ultimosOcultos.length;
      ultimosOcultos = claveOcultos;
      const html = ocultos.map((o) => `<figure><figcaption>${escapar(o.nombre)}</figcaption>${htmlOculta(o.pista)}</figure>`).join('');
      $('ocultosAyuda').innerHTML = html;
      document.querySelector('#ocultosMaria .ocultos')!.innerHTML = html;
      if (nuevo) vibrar([120, 60, 120]);
    }
    $('ocultosMaria').hidden = !ocultos.length;

    // Las pistas que el máster ha mandado a este móvil.
    const pistas = e.misPistas ?? [];
    const clavePistas = pistas.join('|');
    if (clavePistas !== ultimasPistas) {
      ultimasPistas = clavePistas;
      const html = pistas.map((p) => `<li>${escapar(p)}</li>`).join('');
      $('misPistas').innerHTML = html || '<li class="tenue">Aún no tienes pistas.</li>';
      document.querySelector('#pistasMaria .pistas')!.innerHTML = html;
      if (pistas.length) vibrar(80);
    }
    $('pistasMaria').hidden = !pistas.length;
    $('pistaAyuda').hidden = !e.pista;
    $('pistaAyuda').textContent = e.pista ? `💡 La tele dice: ${e.pista}` : '';
  }

  // ---------- Panel del máster ----------

  const mandar = (a: AccionMaster, aviso = 'Enviado ✔') => {
    enviar({ t: 'master', a });
    vibrar(20);
    const p = $('masterAviso');
    p.textContent = aviso;
    p.hidden = false;
    clearTimeout(avisoT);
    avisoT = setTimeout(() => (p.hidden = true), 1800);
  };
  let avisoT: ReturnType<typeof setTimeout> | undefined;
  const para = $('masterPara') as HTMLSelectElement;

  function pintarMaster(a: EstadoAdmin) {
    cabecera(a.sala, a.salaNombre, COLOR_FICHA[a.sala], a.fichas);
    const min = Math.floor(a.quieto / 60), seg = String(a.quieto % 60).padStart(2, '0');
    $('masterEstado').innerHTML = a.fase === 'victoria'
      ? '🏆 ¡Han ganado!'
      : `⏱ ${min}:${seg} sin avanzar${a.abierto ? ` · María mira: <b>${escapar(a.abierto)}</b>` : ''}`;
    $('avisoMovil').textContent = '';
    // Lo que cambia cada segundo (el tiempo) no rehace el resto, para no cerrar lo que se está tocando.
    const clave = JSON.stringify({ ...a, quieto: 0 });
    if (clave === claveAdmin) return;
    claveAdmin = clave;

    const elegido = para.value || 'tele';
    const ayudantes = a.jugadores.filter((j) => j.rol === 'ayudante');
    para.innerHTML = [
      '<option value="tele">📺 La tele (lo ven todos)</option>',
      ayudantes.length > 1 ? '<option value="ayudantes">🤝 Todos los ayudantes</option>' : '',
      ...a.jugadores.filter((j) => j.rol !== 'master')
        .map((j) => `<option value="${escapar(j.id)}">📱 ${escapar(j.nombre)}${j.rol === 'protagonista' ? ' ⭐' : ''}</option>`),
    ].join('');
    para.value = [...para.options].some((o) => o.value === elegido) ? elegido : 'tele';

    const tele = $('masterPistaTele');
    tele.hidden = !a.pista;
    tele.innerHTML = a.pista ? `📺 En la tele: «${escapar(a.pista)}» <button data-quitar>Quitar</button>` : '';

    // Se queda abierto lo que el máster tenía abierto, y se abre solo lo que acaba de quedar pendiente.
    const abiertos = new Set([...document.querySelectorAll<HTMLDetailsElement>('#masterAcertijos details[open]')].map((d) => d.dataset.id));
    const nuevos = a.acertijos.filter((o) => o.estado === 'pendiente' && estados.get(o.id) !== 'pendiente').map((o) => o.id);
    estados = new Map(a.acertijos.map((o) => [o.id, o.estado]));
    // Los objetos ocultos de la sala: si ya los han encontrado y qué significan esta partida.
    const ocultos = a.ocultos.length ? `<div class="masterOcultos"><b>🔎 Objetos ocultos</b>${a.ocultos.map((o) =>
      `<p class="${o.encontrado ? 'hecho' : ''}">${o.encontrado ? '✅' : '⬜'} ${escapar(o.nombre)}: <i>${escapar(o.significado)}</i></p>`).join('')}</div>` : '';
    $('masterAcertijos').innerHTML = ocultos + a.acertijos.map((o) => {
      const abrir = abiertos.has(o.id) || nuevos.includes(o.id);
      return `<details data-id="${o.id}" class="${o.estado}"${abrir ? ' open' : ''}>
        <summary><b>${escapar(o.nombre)}</b><span>${ESTADO[o.estado]}</span></summary>
        <p class="solucion">🔑 ${escapar(o.solucion)}</p>
        ${o.pistas.map((p, i) => `<button class="darPista" data-texto="${escapar(p)}"><small>Pista ${i + 1}</small>${escapar(p)}</button>`).join('')}
        ${o.estado !== 'hecho' ? `<button class="resolverMaster" data-resolver="${o.id}">✔ Darlo por resuelto</button>` : ''}
      </details>`;
    }).join('');
  }

  $('masterPistaTele').addEventListener('click', (ev) => {
    if ((ev.target as HTMLElement).closest('[data-quitar]')) mandar({ a: 'quitarPista' }, 'Pista quitada');
  });
  $('masterAcertijos').addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('button');
    if (b?.dataset.texto) mandar({ a: 'pista', texto: b.dataset.texto, para: para.value || 'tele' }, 'Pista enviada ✔');
    if (b?.dataset.resolver) mandar({ a: 'resolver', id: b.dataset.resolver }, 'Resuelto ✔');
  });
  const libre = $('masterTexto') as HTMLInputElement;
  const enviarLibre = () => {
    const texto = libre.value.trim();
    if (!texto) return;
    mandar({ a: 'pista', texto, para: para.value || 'tele' }, 'Mensaje enviado ✔');
    libre.value = '';
  };
  $('masterEnviar').onclick = enviarLibre;
  libre.addEventListener('keydown', (e) => { if (e.key === 'Enter') enviarLibre(); });
  document.querySelectorAll<HTMLElement>('.masterSalas [data-sala]').forEach((b) => {
    b.onclick = () => mandar({ a: 'sala', c: b.dataset.sala as Color }, 'Cambiando de habitación');
  });
  // Reiniciar y terminar piden un segundo toque, para no hacerlo sin querer.
  const confirmar = (b: HTMLElement, accion: () => void) => {
    const texto = b.textContent!;
    let armado: ReturnType<typeof setTimeout> | undefined;
    b.onclick = () => {
      if (!armado) { b.textContent = '¿Seguro? Toca otra vez'; armado = setTimeout(() => { armado = undefined; b.textContent = texto; }, 3000); return; }
      clearTimeout(armado);
      armado = undefined;
      b.textContent = texto;
      accion();
    };
  };
  confirmar($('masterReiniciar'), () => mandar({ a: 'reiniciar' }, 'Partida nueva'));
  confirmar($('masterTerminar'), terminar);

  // ---------- Protagonista ----------

  $('panelCuerpo').addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-ac]');
    if (!b?.dataset.ac) return;
    enviar({ t: 'panel', ac: JSON.parse(b.dataset.ac) as AccionPanel });
    vibrar(15);
  });
  $('btnCerrarPanel').onclick = () => enviar({ t: 'cerrar' });
  $('btnResolverPanel').onclick = () => enviar({ t: 'resolver' });
  $('btnResolver').onclick = () => { enviar({ t: 'resolver' }); vibrar(40); };
  // Arrastrar mueve a María; un toque en cualquier sitio usa lo que tenga delante (si hay algo).
  montarJoystick((x, y) => enviar({ t: 'mover', x, y }), () => { enviar({ t: 'usar' }); vibrar(25); });
  montarCruceta((d) => { enviar({ t: 'paso', d }); vibrar(15); });

  return {
    rol(r: Rol | null) {
      rol = r ?? undefined;
      $('mandoMaria').hidden = r !== 'protagonista';
      $('mandoAyuda').hidden = r !== 'ayudante';
      $('mandoMaster').hidden = r !== 'master';
      if (r !== 'protagonista') $('panelMovil').hidden = true;
      if (r === 'master' && ultimoAdmin) { claveAdmin = ''; pintarMaster(ultimoAdmin); }
      else if (r !== 'master' && ultimo) pintar(ultimo);
    },
    recibir(m: MensajeTele) {
      if (m.t === 'estado' && rol !== 'master') pintar((ultimo = m.e));
      if (m.t === 'admin' && rol === 'master') pintarMaster((ultimoAdmin = m.a));
    },
  };
}

/** Joystick que aparece donde se pone el dedo: al arrastrar mueve a María. Un toque sin arrastrar es `alTocar`. */
function montarJoystick(alMover: (x: number, y: number) => void, alTocar: () => void) {
  const zona = $('joystick'), base = $('mandoBase'), bola = $('mandoBola');
  const RADIO = 60, ARRASTRE = 12;
  let origen: { x: number; y: number } | undefined, arrastrando = false, ultimo = 0;
  // Lo último que se mandó: se repite mientras el dedo siga en el joystick, aunque no se mueva.
  let actual = { x: 0, y: 0 }, repetir: ReturnType<typeof setInterval> | undefined;
  const mandar = (x: number, y: number, ya = false) => {
    actual = { x, y };
    const ahora = performance.now();
    if (ya || ahora - ultimo > 50) { ultimo = ahora; alMover(x, y); }
    clearInterval(repetir);
    repetir = x || y ? setInterval(() => alMover(actual.x, actual.y), REPITE_MOVER_MS) : undefined;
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
    if (origen && !arrastrando && e.type === 'pointerup') alTocar();
    origen = undefined;
    bola.style.transform = '';
    base.classList.remove('activo');
    if (arrastrando) mandar(0, 0, true);
    arrastrando = false;
  };
  zona.addEventListener('pointerup', soltar);
  zona.addEventListener('pointercancel', soltar);
  zona.addEventListener('lostpointercapture', soltar);
  // Si se cambia de app o se apaga la pantalla con el dedo puesto, se suelta.
  const todo = () => { clearInterval(repetir); if (actual.x || actual.y) mandar(0, 0, true); origen = undefined; arrastrando = false; bola.style.transform = ''; base.classList.remove('activo'); };
  addEventListener('blur', todo);
  document.addEventListener('visibilitychange', todo);
}

/** Cruceta del agua: cada toque es un paso. */
function montarCruceta(alPaso: (d: Direccion) => void) {
  $('cruceta').querySelectorAll<HTMLButtonElement>('button[data-d]').forEach((b) => {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      alPaso(b.dataset.d as Direccion);
    });
  });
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
