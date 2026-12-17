import type { Rol } from '../sesion/protocolo.ts';
import { iconoRol } from '../sesion/iconos.ts';
import { vibrar } from '../sesion/vibrar.ts';
import { ECO_MAL, ECO_MS, ECO_REGULAR } from '../juntos/tipos.ts';
import { Partida } from './juego.ts';
import { BLOQUEO_CARTAS, carta, FASES, MEJORAS, textoCarta } from './reglas.ts';
import { DANO_MS, GUARDAR_MS, type MensajeMovil, type MensajeTele, type Mundo } from './tipos.ts';

// El móvil de «Contra el Máster»: cada jugador pelea con su propio Máster. Toca el sombrero para
// golpear; entre fases elige 1 de 3 cartas. La partida va en el móvil (sin retraso) y la tele
// recibe cómo va. Arriba a la derecha se ve el retraso con la tele, como en la batalla 3.

const $ = (id: string) => document.getElementById(id)!;
const num = (n: number) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString('es');

export function montarMandoClicker(enviar: (m: MensajeMovil) => void, conexion: () => RTCPeerConnection | undefined = () => undefined) {
  let rol: Rol | undefined, p = new Partida(), sacudida = 0;
  let mundo: Mundo = { fase: 1, estado: 'luchando', vida: 1, vidaMax: 1, elegidos: 0, total: 0 };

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
  let pendiente = 0, golpesPend = 0;
  setInterval(() => {
    if (!pendiente && !golpesPend) return;
    enviar({ t: 'dano', d: Math.round(pendiente * 100) / 100, golpes: golpesPend });
    pendiente = 0; golpesPend = 0;
  }, DANO_MS);

  // ---- Lo que lleva este jugador se guarda en la tele (por si el móvil se recarga) ----
  const guardar = () => enviar({ t: 'guardar', g: p.guardar() });
  setInterval(() => { if (!$('mandoClicker').hidden) guardar(); }, GUARDAR_MS);

  // ---- Pantalla ----
  const barra = $('clickVida'), maestro = $('clickMaster'), tienda = $('clickTienda');
  let lleno = '', bloqueo = 0, elegida = '';
  // La tienda se construye una vez y luego solo se actualiza (así un toque no se pierde si se repinta).
  tienda.innerHTML = MEJORAS.map((m) => `<button data-id="${m.id}"><b>${m.icono}</b><span><strong>${m.nombre}</strong><small></small></span><em></em></button>`).join('');
  function pintarTienda() {
    for (const btn of tienda.querySelectorAll<HTMLButtonElement>('button')) {
      const m = MEJORAS.find((x) => x.id === btn.dataset.id)!, n = p.nivel(m.id);
      const tope = m.max !== undefined && n >= m.max;
      btn.querySelector('small')!.textContent = tope ? 'Al máximo' : `Nv. ${n} → ${m.desc(n + 1)}`;
      btn.querySelector('em')!.textContent = tope ? '✔' : `💰 ${num(p.precio(m.id))}`;
      btn.disabled = !p.puede(m.id);
    }
  }

  function pintar() {
    const quien = rol === 'protagonista' ? `${iconoRol('protagonista')} Protagonista` : `${iconoRol('ayudante')} Ayudante`;
    $('clickRotulo').innerHTML = `${quien}<small>Fase ${mundo.fase} de ${FASES}</small>`;
    // Una sola barra de vida, sin números.
    const f = mundo.vidaMax ? Math.max(0, mundo.vida / mundo.vidaMax) : 1;
    ($('clickVidaRelleno') as HTMLElement).style.width = `${f * 100}%`;
    barra.classList.toggle('baja', f < 0.25);
    $('clickDinero').textContent = `💰 ${num(Math.floor(p.dinero))}`;
    const chips = [`👊 ${num(p.golpe)}`, p.auto ? `🤖 ${num(p.autoPorSeg)}/s` : '', p.critico ? `🎯 ${Math.round(p.critico * 100)} %` : '',
      p.mult.vel > 1 ? `⚡ ×${num(p.mult.vel)}` : '', p.mult.dinero > 1 ? `💰 ×${num(p.mult.dinero)}` : ''].filter(Boolean);
    $('clickStats').innerHTML = chips.map((c) => `<span>${c}</span>`).join('');
    $('clickCartasMias').innerHTML = p.cartas.map((id) => `<span title="${carta(id)?.nombre ?? ''}">${carta(id)?.icono ?? ''}</span>`).join('');
    const eligiendo = mundo.estado === 'cartas', ganada = mundo.estado === 'ganada';
    $('clickLucha').hidden = eligiendo || ganada;
    tienda.hidden = ganada;
    $('clickOferta').hidden = !eligiendo;
    $('clickFin').hidden = !ganada;
    pintarTienda();
    if (ganada) $('clickFinTexto').innerHTML = `🏆 ¡Máster derrotado!<small>Tus ${num(p.golpes)} golpes han hecho ${num(p.dano)} de daño</small>`;
    if (eligiendo) pintarOferta();
  }

  function pintarOferta() {
    const mesa = p.oferta.length > 0, espera = bloqueo > performance.now();
    $('clickOfertaTitulo').textContent = !mesa ? `Carta elegida ✅ Esperando al resto (${mundo.elegidos}/${mundo.total})`
      : espera ? '¡Fase superada! Las cartas se abren en un momento…' : '¡Fase superada! Elige una carta';
    const caja = $('clickOfertaCartas');
    if (lleno !== p.oferta.join()) {
      lleno = p.oferta.join(); elegida = '';
      caja.innerHTML = p.oferta.map((id) => {
        const c = carta(id)!;
        return `<button data-id="${id}"><b>${c.icono}</b><span><strong>${c.nombre}</strong>${textoCarta(c)}</span></button>`;
      }).join('');
    }
    for (const btn of caja.querySelectorAll<HTMLButtonElement>('button')) {
      btn.disabled = espera;
      btn.classList.toggle('elegida', btn.dataset.id === elegida);
    }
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
  function golpeado(dano: number, critico: boolean) {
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
    if (!r.dano) return;
    pendiente += r.dano; golpesPend++;
    golpeado(r.dano, r.critico);
    vibrar(r.critico ? 25 : 8);
  });
  maestro.addEventListener('contextmenu', (e) => e.preventDefault());
  // Entre fases hay que tocar una carta y confirmarla, y al principio están bloqueadas: así no se
  // elige sin querer mientras se sigue golpeando.
  $('clickOfertaCartas').addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('button[data-id]');
    if (!btn || bloqueo > performance.now()) return;
    elegida = btn.dataset.id!;
    vibrar(15); pintarOferta();
  });
  $('clickConfirmar').addEventListener('click', () => {
    if (bloqueo > performance.now() || !elegida || !p.elegir(elegida)) return;
    enviar({ t: 'carta', id: elegida, fase: mundo.fase });
    elegida = ''; vibrar(40); pintar(); guardar();
  });
  tienda.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('button[data-id]');
    if (btn && p.comprar(btn.dataset.id!)) { vibrar(30); pintar(); guardar(); }
  });

  // El tiempo corre solo mientras se ve el mando y se lucha: auto-ataque y sangrado.
  let antes = performance.now();
  setInterval(() => {
    const ahora = performance.now(), dt = Math.min(0.25, (ahora - antes) / 1000);
    antes = ahora;
    if ($('mandoClicker').hidden || mundo.estado !== 'luchando') return;
    const r = p.tick(dt);
    pendiente += r.dano; golpesPend += r.golpes.length;
    for (const h of r.golpes.slice(-2)) golpeado(h.dano, h.critico);
  }, 100);
  // El dinero y la tienda se repintan aunque no se luche (p. ej. el dinero llega por el auto-ataque).
  setInterval(() => { if (!$('mandoClicker').hidden && mundo.estado !== 'ganada') pintar(); }, 250);

  return {
    rol(r: Rol | null) { rol = r ?? undefined; pintar(); },
    recibir(m: MensajeTele) {
      if (m.t === 'mundo') {
        // Empieza el reparto de cartas: si aún no hay oferta, se saca.
        if (m.estado === 'cartas' && mundo.estado !== 'cartas') { p.ofrecer(); bloqueo = performance.now() + BLOQUEO_CARTAS * 1000; setTimeout(pintar, BLOQUEO_CARTAS * 1000 + 50); }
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
