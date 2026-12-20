import type { Rol } from '../sesion/protocolo.ts';
import { iconoRol } from '../sesion/iconos.ts';
import { vibrar } from '../sesion/vibrar.ts';
import { ECO_MAL, ECO_MS, ECO_REGULAR } from '../juntos/tipos.ts';
import { Partida } from './juego.ts';
import { formato as num } from './formato.ts';
import { BLOQUEO_CARTAS, carta, CRIT_X, MEJORAS, textoCarta } from './reglas.ts';
import { efectos } from './efectos.ts';
import { ARTE, HUECO_BARRA, iconoCarta, iconoMejora, rutaArte } from './arte.ts';
import { DANO_MS, GUARDAR_MS, type MensajeMovil, type MensajeTele, type Mundo } from './tipos.ts';

// El móvil de «Contra el Máster»: cada jugador pelea con su propio Máster. Toca el sombrero para
// golpear; entre fases elige 1 de 3 cartas. La partida va en el móvil (sin retraso) y la tele
// recibe cómo va. Arriba a la derecha se ve el retraso con la tele, como en la batalla 3.

const $ = (id: string) => document.getElementById(id)!;
/** Una imagen pequeña dentro del texto (iconos, monedas). */
const ico = (src: string, clase = 'ico') => `<img class="${clase}" src="${src}" alt="" draggable="false">`;

export function montarMandoClicker(enviar: (m: MensajeMovil) => void, conexion: () => RTCPeerConnection | undefined = () => undefined) {
  let rol: Rol | undefined, p = new Partida(), sacudida = 0;
  let mundo: Mundo = { fase: 1, estado: 'luchando', barra: 1, elegidos: 0, total: 0 };
  /** La tienda está abierta (se abre y se cierra con el botón de abajo). */
  let tiendaAbierta = false;

  // ---- Conexión con la tele: un eco cada pocos ms para medir el retraso ----
  let eco = 0, mediana: number | undefined, servidor = false, ruta = 0;
  const ecos = new Map<number, number>(), tiempos: number[] = [];
  setInterval(() => {
    if ($('mandoClicker').hidden) return;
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
      const par = [...st.values()].find((v) => v.type === 'candidate-pair' && (v.selected || v.nominated) && v.state === 'succeeded');
      if (!par) return;
      const tipo = (id: string) => st.get(id)?.candidateType;
      servidor = tipo(par.localCandidateId) === 'relay' || tipo(par.remoteCandidateId) === 'relay';
    } catch { /* sin estadísticas */ }
  }

  // ---- Tele: el daño se manda en lotes ----
  let pendiente = 0, golpesPend = 0, criticosPend = 0;
  setInterval(() => {
    if (!pendiente && !golpesPend) return;
    enviar({ t: 'dano', d: Math.round(pendiente * 100) / 100, golpes: golpesPend, criticos: criticosPend, dinero: Math.floor(p.dinero) });
    pendiente = 0; golpesPend = 0; criticosPend = 0;
  }, DANO_MS);

  // ---- Lo que lleva este jugador se guarda en la tele (por si el móvil se recarga) ----
  const guardar = () => enviar({ t: 'guardar', g: p.guardar() });
  setInterval(() => { if (!$('mandoClicker').hidden) guardar(); }, GUARDAR_MS);

  // ---- Pantalla ----
  const barra = $('clickVida'), maestro = $('clickMaster'), tienda = $('clickTienda');
  // El arte va en variables de CSS (las rutas dependen de dónde esté publicada la web).
  const raiz = document.documentElement.style;
  for (const [v, n] of [['fondo', ARTE.fondoMovil], ['barra', ARTE.barra], ['carta', ARTE.carta], ['rara', ARTE.cartaRara], ['reverso', ARTE.reverso]] as const)
    raiz.setProperty(`--clicker-${v}`, `url("${rutaArte(n)}")`);
  const hueco = $('clickVidaHueco').style;
  hueco.left = `${HUECO_BARRA.x0 * 100}%`; hueco.right = `${(1 - HUECO_BARRA.x1) * 100}%`;
  hueco.top = `${HUECO_BARRA.y0 * 100}%`; hueco.bottom = `${(1 - HUECO_BARRA.y1) * 100}%`;
  (maestro.querySelector('img') as HTMLImageElement).src = rutaArte(ARTE.boton);
  // Se piden ya los estallidos, para que el primer golpe no salga sin dibujo.
  for (const n of [ARTE.golpe, ARTE.critico, ARTE.trofeo, ARTE.moneda]) new Image().src = rutaArte(n);
  let lleno = '', bloqueo = 0, elegida = '', podiaComprar = false, antesEstado = mundo.estado;
  // La tienda se construye una vez y luego solo se actualiza (así un toque no se pierde si se repinta).
  tienda.innerHTML = MEJORAS.map((m) => `<button data-id="${m.id}" hidden><b>${ico(iconoMejora(m.id), '')}</b><span><strong>${m.nombre}</strong><small></small></span><em></em></button>`).join('');
  function pintarTienda() {
    let nuevas = 0;
    for (const btn of tienda.querySelectorAll<HTMLButtonElement>('button')) {
      const m = MEJORAS.find((x) => x.id === btn.dataset.id)!, n = p.nivel(m.id);
      const sale = p.visible(m.id, mundo.fase), tope = m.max !== undefined && n >= m.max;
      if (sale && btn.hidden) btn.dataset.nueva = '1';
      btn.hidden = !sale;
      if (!sale) continue;
      // «Nueva» se quita al abrir la tienda: ya se ha visto.
      if (tiendaAbierta) delete btn.dataset.nueva;
      else if (btn.dataset.nueva) nuevas++;
      btn.classList.toggle('maxima', tope);
      const img = btn.querySelector('b img') as HTMLImageElement, src = iconoMejora(m.id, n);
      if (img.getAttribute('src') !== src) img.src = src;
      btn.querySelector('small')!.textContent = tope ? 'Al máximo' : `Nv. ${n} → ${m.desc(n + 1)}`;
      btn.querySelector('em')!.innerHTML = tope ? '✔' : `${ico(rutaArte(ARTE.moneda))} ${num(p.precio(m.id))}`;
      btn.disabled = !p.puede(m.id, mundo.fase);
    }
    // Lo que está al máximo se manda abajo, en el mismo orden de siempre entre sí.
    const orden = [...MEJORAS].sort((a, b) => Number(p.nivel(a.id) >= (a.max ?? Infinity)) - Number(p.nivel(b.id) >= (b.max ?? Infinity)));
    const actual = [...tienda.children].map((e) => (e as HTMLElement).dataset.id).join();
    if (actual !== orden.map((m) => m.id).join()) for (const m of orden) tienda.append(tienda.querySelector(`[data-id="${m.id}"]`)!);
    // Campanita la primera vez que ya se puede comprar algo.
    const puedeAlgo = MEJORAS.some((m) => p.puede(m.id, mundo.fase));
    if (puedeAlgo && !podiaComprar && !tiendaAbierta) efectos.aviso();
    podiaComprar = puedeAlgo;
    // El botón de la tienda: avisa si hay algo nuevo que no se ha mirado y si ya se puede comprar algo.
    const hay = MEJORAS.some((m) => p.visible(m.id, mundo.fase));
    const abrir = $('clickAbrirTienda');
    abrir.hidden = !hay || mundo.estado !== 'luchando';
    abrir.classList.toggle('aviso', !tiendaAbierta && (nuevas > 0 || MEJORAS.some((m) => p.puede(m.id, mundo.fase))));
    abrir.innerHTML = tiendaAbierta ? '✕ Cerrar la tienda' : `<span class="carrito">${ico(rutaArte(ARTE.tienda), '')}</span> Tienda`;
    tienda.hidden = !tiendaAbierta || !hay || mundo.estado !== 'luchando';
    $('clickMandoLucha').classList.toggle('conTienda', !tienda.hidden);
  }

  function pintar() {
    const quien = rol === 'protagonista' ? `${iconoRol('protagonista')} Protagonista` : `${iconoRol('ayudante')} Ayudante`;
    $('clickRotulo').innerHTML = quien;
    // Una sola barra de vida para todo el combate, sin números ni fases.
    const f = Math.max(0, mundo.barra);
    ($('clickVidaRelleno') as HTMLElement).style.width = `${f * 100}%`;
    barra.classList.toggle('baja', f < 0.25);
    barra.classList.toggle('media', f >= 0.25 && f < 0.6);
    $('clickDinero').innerHTML = `${ico(rutaArte(ARTE.monedas))}${num(Math.floor(p.dinero))}`;
    // Lo que vale cada golpe (a mano y automático), cada cuánto golpeas a mano y, si hay, lo del auto-ataque.
    const chips = [`${ico(iconoMejora('fuerza'))} ${num(p.golpe)}`, `⏱ ${num(1 / p.recargaMano)}/s`,
      p.auto ? `${ico(iconoMejora('auto', p.nivel('auto')))} ${num(p.autoPorSeg)}/s` : '',
      p.critico ? `${ico(iconoMejora('crit'))} ${Math.round(p.critico * 100)} % ×${CRIT_X}` : '',
      p.ganancia > 1 ? `${ico(iconoMejora('ganancia'))} ×${num(p.ganancia)}` : ''].filter(Boolean);
    $('clickStats').innerHTML = chips.map((c) => `<span>${c}</span>`).join('');
    $('clickCartasMias').innerHTML = p.cartas.map((id) => {
      const c = carta(id);
      return c ? `<span title="${c.nombre}"${id.endsWith('+') ? ' class="rara"' : ''}>${ico(iconoCarta(c.tipo), '')}</span>` : '';
    }).join('');
    const eligiendo = mundo.estado === 'cartas', ganada = mundo.estado === 'ganada';
    $('clickLucha').hidden = eligiendo || ganada;
    $('clickMandoLucha').hidden = eligiendo || ganada;
    $('clickOferta').hidden = !eligiendo;
    $('clickFin').hidden = !ganada;
    pintarTienda();
    if (ganada && antesEstado !== 'ganada') efectos.victoria();
    antesEstado = mundo.estado;
    if (ganada) $('clickFinTexto').innerHTML = `${ico(rutaArte(ARTE.trofeo), 'trofeo')}¡Máster derrotado!<small>Tus ${num(p.golpes)} golpes han hecho ${num(p.dano)} de daño</small>`;
    if (eligiendo) pintarOferta();
  }

  function pintarOferta() {
    const mesa = p.oferta.length > 0, espera = bloqueo > performance.now();
    $('clickOfertaTitulo').textContent = !mesa ? `Carta elegida ✅ Esperando al resto (${mundo.elegidos}/${mundo.total})`
      : espera ? 'Las cartas se abren en un momento…' : '¡Elige una carta!';
    const caja = $('clickOfertaCartas');
    if (lleno !== p.oferta.join()) {
      lleno = p.oferta.join(); elegida = '';
      // Cada carta: el icono en el círculo y en la caja de abajo lo que multiplica. Las raras llevan
      // el marco brillante. Mientras están bloqueadas se ven del revés.
      caja.innerHTML = p.oferta.map((id) => {
        const c = carta(id)!, x = textoCarta(c).split(' ')[0];
        return `<button data-id="${id}" class="${id.endsWith('+') ? 'rara' : ''}" aria-label="${c.nombre}: ${textoCarta(c)}">`
          + `<b>${ico(iconoCarta(c.tipo), '')}</b><span><strong>${x}</strong></span></button>`;
      }).join('');
    }
    for (const btn of caja.querySelectorAll<HTMLButtonElement>('button')) {
      btn.disabled = espera;
      btn.classList.toggle('tapada', espera);
      btn.classList.toggle('elegida', btn.dataset.id === elegida);
    }
    // La descripción solo sale al elegir una carta, para no llenar las cartas de texto.
    let desc = document.getElementById('clickOfertaDesc');
    if (!desc) { desc = document.createElement('p'); desc.id = 'clickOfertaDesc'; caja.after(desc); }
    const sel = elegida && !espera ? carta(elegida) : undefined;
    desc.textContent = sel ? `${sel.nombre}: ${textoCarta(sel)}, a la mano y al auto-ataque` : '';
    const ok = $('clickConfirmar') as HTMLButtonElement;
    ok.hidden = !mesa;
    ok.disabled = espera || !elegida;
    ok.textContent = elegida ? `✔ Quedarme con ${carta(elegida)?.nombre ?? ''}` : 'Toca una carta y confírmala';
  }

  /** Número que sube desde el Máster al golpear. */
  function numero(dano: number, critico: boolean) {
    const el = document.createElement('i');
    el.textContent = (critico ? '💥 ' : '') + num(dano);
    el.className = critico ? 'critico' : '';
    el.style.left = `${30 + Math.random() * 40}%`;
    $('clickNumeros').appendChild(el);
    setTimeout(() => el.remove(), 800);
  }
  /** Estallido sobre el botón: el normal o el del crítico. */
  function estallido(critico: boolean) {
    const el = document.createElement('img');
    el.src = rutaArte(critico ? ARTE.critico : ARTE.golpe); el.alt = ''; el.className = critico ? 'estallido critico' : 'estallido';
    el.style.left = `${20 + Math.random() * 60}%`; el.style.top = `${20 + Math.random() * 60}%`;
    $('clickNumeros').appendChild(el);
    setTimeout(() => el.remove(), 350);
  }
  function golpeado(dano: number, critico: boolean) {
    estallido(critico);
    numero(dano, critico);
    maestro.classList.remove('golpe');
    void maestro.offsetWidth;
    maestro.classList.add('golpe');
    clearTimeout(sacudida);
    sacudida = window.setTimeout(() => maestro.classList.remove('golpe'), 120);
  }

  maestro.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (mundo.estado !== 'luchando') return;
    const r = p.tocar(performance.now());
    // Si aún se está recargando, el botón se ve hundido y oscuro y el toque no hace nada.
    if (!r) return;
    efectos[r.criticos ? 'critico' : 'golpe'](); efectos.moneda();
    pendiente += r.dano; golpesPend += r.golpes; criticosPend += r.criticos;
    golpeado(r.dano, r.criticos > 0);
    vibrar(r.criticos ? 25 : 8);
  });
  maestro.addEventListener('contextmenu', (e) => e.preventDefault());
  // Entre fases hay que tocar una carta y confirmarla, y al principio están bloqueadas: así no se
  // elige sin querer mientras se sigue golpeando.
  $('clickOfertaCartas').addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('button[data-id]');
    if (!btn || bloqueo > performance.now()) return;
    elegida = btn.dataset.id!;
    vibrar(15); efectos.carta(); pintarOferta();
  });
  $('clickConfirmar').addEventListener('click', () => {
    if (bloqueo > performance.now() || !elegida || !p.elegir(elegida)) return;
    enviar({ t: 'carta', id: elegida, fase: mundo.fase });
    elegida = ''; vibrar(40); efectos.confirma(); pintar(); guardar();
  });
  tienda.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('button[data-id]');
    if (btn && p.comprar(btn.dataset.id!, mundo.fase)) { vibrar(30); efectos.compra(); pintar(); guardar(); }
  });

  // El tiempo corre solo mientras se ve el mando y se lucha: auto-ataque y sangrado.
  let antes = performance.now();
  setInterval(() => {
    const ahora = performance.now(), dt = Math.min(0.25, (ahora - antes) / 1000);
    antes = ahora;
    if ($('mandoClicker').hidden || mundo.estado !== 'luchando') return;
    const r = p.tick(dt);
    if (!r) return;
    pendiente += r.dano; golpesPend += r.golpes; criticosPend += r.criticos;
    golpeado(r.dano, r.criticos > 0);
    efectos[r.criticos ? 'critico' : 'auto'](); efectos.moneda(Math.min(7, Math.floor(r.golpes / 5)));
  }, 100);
  // Mientras se recarga el golpe, el botón se queda hundido y más oscuro; vuelve a salir cuando está listo.
  setInterval(() => {
    if ($('mandoClicker').hidden) return;
    const recargando = p.espera(performance.now()) > 0;
    maestro.classList.toggle('recargando', recargando);
    maestro.setAttribute('aria-disabled', String(recargando));
  }, 30);
  $('clickAbrirTienda').addEventListener('click', () => { tiendaAbierta = !tiendaAbierta; vibrar(10); efectos.tienda(); pintar(); });
  // El dinero y la tienda se repintan aunque no se luche (p. ej. el dinero llega por el auto-ataque).
  setInterval(() => { if (!$('mandoClicker').hidden && mundo.estado !== 'ganada') pintar(); }, 250);

  return {
    rol(r: Rol | null) { rol = r ?? undefined; pintar(); },
    recibir(m: MensajeTele) {
      if (m.t === 'mundo') {
        // Empieza el reparto de cartas: si aún no hay oferta, se saca.
        if (m.estado === 'cartas' && mundo.estado !== 'cartas') { p.ofrecer(); efectos.cartas(); bloqueo = performance.now() + BLOQUEO_CARTAS * 1000; setTimeout(pintar, BLOQUEO_CARTAS * 1000 + 50); }
        if (m.estado !== 'cartas') p.oferta = [];
        mundo = m;
        pintar();
      }
      // Solo si esta partida acaba de empezar (el móvil se ha recargado): si no, la de aquí manda.
      if (m.t === 'restaurar' && !p.cartas.length && !p.golpes && !Object.keys(p.niveles).length) { p.restaurar(m.g); pintar(); }
      if (m.t === 'nueva') { p = new Partida(); pintar(); }
      if (m.t === 'eco') {
        const ida = ecos.get(m.n);
        if (ida === undefined) return;
        ecos.delete(m.n);
        tiempos.push(performance.now() - ida);
        if (tiempos.length > 8) tiempos.shift();
        const ms = (mediana = Math.round([...tiempos].sort((a, b) => a - b)[tiempos.length >> 1])), el = $('clickEco');
        el.textContent = `📶 ${ms} ms${servidor ? ' · por internet' : ''}`;
        el.className = ms < ECO_REGULAR ? 'bien' : ms < ECO_MAL ? 'regular' : 'mal';
      }
    },
  };
}
