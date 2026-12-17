import type { Rol } from '../sesion/protocolo.ts';
import { iconoRol } from '../sesion/iconos.ts';
import { vibrar } from '../sesion/vibrar.ts';
import { ECO_MAL, ECO_MS, ECO_REGULAR } from '../juntos/tipos.ts';
import { Partida } from './juego.ts';
import { carta, CRIT_X, FASES } from './reglas.ts';
import { PROGRESO_MS, type MensajeMovil, type MensajeTele } from './tipos.ts';

// El móvil de «Contra el Máster»: cada jugador pelea con su propio Máster. Toca el sombrero para
// golpear; entre fases elige 1 de 3 cartas. La partida va en el móvil (sin retraso) y la tele
// recibe cómo va. Arriba a la derecha se ve el retraso con la tele, como en la batalla 3.

const $ = (id: string) => document.getElementById(id)!;
const num = (n: number) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString('es');

export function montarMandoClicker(enviar: (m: MensajeMovil) => void, conexion: () => RTCPeerConnection | undefined = () => undefined) {
  let rol: Rol | undefined, p = new Partida(), resumen = { ganados: 0, total: 0 };
  let ultimoEnvio = 0, firma = '', sacudida = 0;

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

  // ---- Tele: lo que cuenta la partida ----
  function contar(forzar = false) {
    const ahora = performance.now();
    const progreso = { fase: p.fase, estado: p.estado, vida: Math.round((p.vida / p.vidaMax) * 1000) / 1000, cartas: p.cartas, golpes: p.golpes, dano: Math.round(p.dano) };
    const f = `${p.fase}|${p.estado}|${p.cartas.length}`;
    if (!forzar && f === firma && ahora - ultimoEnvio < PROGRESO_MS) return;
    firma = f; ultimoEnvio = ahora;
    enviar({ t: 'estado', ...progreso });
  }

  // ---- Pantalla ----
  const barra = $('clickVida'), maestro = $('clickMaster');
  function pintar() {
    const quien = rol === 'protagonista' ? `${iconoRol('protagonista')} Protagonista` : `${iconoRol('ayudante')} Ayudante`;
    $('clickRotulo').innerHTML = `${quien}<small>Fase ${p.fase} de ${FASES}</small>`;
    const f = Math.max(0, p.vida / p.vidaMax);
    ($('clickVidaRelleno') as HTMLElement).style.width = `${f * 100}%`;
    $('clickVidaTexto').textContent = `${num(Math.ceil(p.vida))} / ${num(p.vidaMax)}`;
    barra.classList.toggle('baja', f < 0.25);
    const b = p.bonos;
    $('clickStats').innerHTML =
      `<span>👊 ${num(p.golpe)}</span>` +
      (b.auto ? `<span>🤖 ${num(p.autoPorSeg)}/s</span>` : '<span class="tenue">🤖 sin auto-ataque</span>') +
      (p.critico ? `<span>🎯 ${Math.round(p.critico * 100)} % ×${CRIT_X}</span>` : '') +
      (b.sangrado ? `<span>🩸 ${num(b.sangrado)}/s</span>` : '');
    $('clickCartasMias').innerHTML = p.cartas.map((id) => `<span title="${carta(id)?.nombre ?? ''}">${carta(id)?.icono ?? ''}</span>`).join('');
    const eligiendo = p.estado === 'cartas', ganada = p.estado === 'ganada';
    $('clickLucha').hidden = eligiendo || ganada;
    $('clickOferta').hidden = !eligiendo;
    $('clickFin').hidden = !ganada;
    if (ganada) $('clickFinTexto').innerHTML = `🏆 ¡Máster derrotado!<small>${num(p.golpes)} golpes · ${num(p.dano)} de daño</small><small>${resumen.total ? `Han terminado ${resumen.ganados} de ${resumen.total}. ` : ''}Esperando al resto…</small>`;
    if (eligiendo) {
      $('clickOfertaTitulo').textContent = `¡Fase ${p.fase} superada! Elige una carta`;
      const caja = $('clickOfertaCartas');
      if (caja.dataset.oferta !== p.oferta.join()) {
        caja.dataset.oferta = p.oferta.join();
        caja.innerHTML = p.oferta.map((id) => {
          const c = carta(id)!;
          const tengo = p.cartas.filter((x) => x === id).length;
          return `<button data-id="${id}"><b>${c.icono}</b><span><strong>${c.nombre}</strong>${c.desc}${tengo ? `<em>Ya tienes ${tengo}: se suma</em>` : ''}</span></button>`;
        }).join('');
      }
    } else $('clickOfertaCartas').dataset.oferta = '';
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
    const r = p.tocar(performance.now());
    if (!r.dano) return;
    golpeado(r.dano, r.critico);
    vibrar(r.critico ? 25 : 8);
    if (p.estado !== 'luchando') { vibrar([40, 30, 80]); contar(true); }
    pintar();
  });
  maestro.addEventListener('contextmenu', (e) => e.preventDefault());
  $('clickOfertaCartas').addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('button[data-id]');
    if (btn && p.elegir(btn.dataset.id!)) { vibrar(40); pintar(); contar(true); }
  });

  // El tiempo corre solo mientras se ve el mando: auto-ataque, sangrado y cura del Máster.
  let antes = performance.now();
  setInterval(() => {
    const ahora = performance.now(), dt = Math.min(0.25, (ahora - antes) / 1000);
    antes = ahora;
    if ($('mandoClicker').hidden) return;
    const hechos = p.tick(dt);
    for (const h of hechos.slice(-2)) golpeado(h.dano, h.critico);
    pintar();
    contar(p.estado !== 'luchando' && hechos.length > 0);
  }, 100);

  return {
    rol(r: Rol | null) { rol = r ?? undefined; pintar(); },
    recibir(m: MensajeTele) {
      if (m.t === 'restaurar') {
        // Solo si esta partida acaba de empezar (el móvil se ha recargado): si no, la de aquí manda.
        if (p.fase === 1 && !p.cartas.length && !p.golpes) { p.restaurar(m.g); pintar(); contar(true); }
      }
      if (m.t === 'nueva') { p = new Partida(); firma = ''; pintar(); contar(true); }
      if (m.t === 'resumen') { resumen = { ganados: m.ganados, total: m.total }; pintar(); }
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
