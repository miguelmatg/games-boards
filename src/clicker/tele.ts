import type { JuegoTele, JugadorTele, Sesion } from '../sesion/tele.ts';
import { ECO_MAL } from '../juntos/tipos.ts';
import { carta, FASES } from './reglas.ts';
import type { MensajeMovil, MensajeTele, Progreso } from './tipos.ts';

// «Contra el Máster» en la tele: no simula nada, solo enseña cómo va el Máster de cada jugador
// (fase, vida y cartas) y, cuando todos lo han derrotado en la fase 10, pasa a la animación de fin.
// Guarda el último progreso de cada móvil para devolvérselo si se recarga.

const ANCHO = 1280, ALTO = 720;
const $ = (id: string) => document.getElementById(id)!;
const FUENTE = 'Bangers, Impact, sans-serif';

interface Fila extends Progreso { nombre: string }

export function crearClickerTele(sesion: Sesion): JuegoTele {
  const lienzo = $('lienzo') as HTMLCanvasElement;
  const progreso = new Map<string, Progreso>();
  const redes = new Map<string, { ms: number; servidor: boolean; t: number }>();
  let activo = false, avisado = false, pintura = 0, envio = 0, victoria = 0, reloj = 0;

  const jugadores = () => sesion.jugadores().filter((j) => j.rol === 'protagonista' || j.rol === 'ayudante');
  const ganados = () => jugadores().filter((j) => progreso.get(j.id)?.estado === 'ganada').length;
  const todos = () => jugadores().length > 0 && ganados() === jugadores().length;

  function dibujar() {
    if (lienzo.width !== ANCHO || lienzo.height !== ALTO) { lienzo.width = ANCHO; lienzo.height = ALTO; }
    const g = lienzo.getContext('2d', { alpha: false })!;
    const fondo = g.createLinearGradient(0, 0, 0, ALTO);
    fondo.addColorStop(0, '#2a0e5c'); fondo.addColorStop(1, '#0b0620');
    g.fillStyle = fondo; g.fillRect(0, 0, ANCHO, ALTO);
    g.textBaseline = 'middle';
    g.fillStyle = '#ffe66d'; g.font = `54px ${FUENTE}`; g.textAlign = 'center';
    g.fillText('🎩 ¡Contra el Máster!', ANCHO / 2, 50);
    g.fillStyle = '#fff'; g.globalAlpha = .75; g.font = '600 20px system-ui, sans-serif';
    const lista = jugadores();
    g.fillText(lista.length ? `${ganados()} de ${lista.length} han derrotado al Máster de la fase ${FASES}` : 'Esperando jugadores…', ANCHO / 2, 96);
    g.globalAlpha = 1;
    const filas: Fila[] = lista.map((j) => ({ nombre: j.nombre, ...(progreso.get(j.id) ?? { fase: 1, estado: 'luchando', vida: 1, cartas: [], golpes: 0, dano: 0 }) }));
    const alto = Math.min(92, (ALTO - 190) / Math.max(1, filas.length)), y0 = 130;
    filas.forEach((f, i) => fila(g, f, y0 + i * alto, alto - 10));
    const mala = lista.flatMap((j) => {
      const r = redes.get(j.id);
      return r && performance.now() - r.t < 3000 && r.ms >= ECO_MAL ? [`${j.nombre}: ${r.ms} ms${r.servidor ? ' (por internet)' : ''}`] : [];
    });
    if (mala.length) {
      g.textAlign = 'left'; g.fillStyle = '#ff6b6b'; g.font = '700 18px system-ui, sans-serif';
      g.fillText(`📶 Mala conexión: ${mala.join(' · ')}`, 24, ALTO - 24);
    }
    if (victoria) {
      g.fillStyle = 'rgba(11,6,32,.7)'; g.fillRect(0, 0, ANCHO, ALTO);
      g.textAlign = 'center'; g.fillStyle = '#ffe66d'; g.font = `110px ${FUENTE}`;
      g.fillText('🏆 ¡Máster derrotado!', ANCHO / 2, ALTO / 2);
    }
  }

  function fila(g: CanvasRenderingContext2D, f: Fila, y: number, h: number) {
    const gana = f.estado === 'ganada', cartas = f.estado === 'cartas';
    g.fillStyle = gana ? 'rgba(125,255,176,.18)' : 'rgba(255,255,255,.08)';
    g.beginPath(); g.roundRect(30, y, ANCHO - 60, h, 16); g.fill();
    const cy = y + h / 2;
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `${Math.min(34, h * .5)}px ${FUENTE}`;
    g.fillText(f.nombre, 50, cy - 8, 200);
    g.fillStyle = '#ffe66d'; g.font = '600 17px system-ui, sans-serif';
    g.fillText(gana ? 'Terminado' : `Fase ${f.fase} de ${FASES}`, 50, cy + h * .26);
    // El Máster y su vida.
    g.font = `${h * .55}px system-ui, sans-serif`; g.fillStyle = '#fff';
    g.save(); g.translate(300, cy); if (!gana && !cartas) g.rotate(Math.sin(reloj * 6 + f.fase) * 0.06);
    g.textAlign = 'center'; g.fillText(gana ? '😵' : '🎩', 0, 2); g.restore();
    const bx = 340, bw = 470, bh = Math.min(26, h * .38);
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(bx, cy - bh / 2, bw, bh, bh / 2); g.fill();
    if (f.vida > 0) {
      g.fillStyle = f.vida < .25 ? '#ff6b6b' : f.vida < .6 ? '#ffe66d' : '#5ff0a0';
      g.beginPath(); g.roundRect(bx, cy - bh / 2, Math.max(bh, bw * f.vida), bh, bh / 2); g.fill();
    }
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 18px system-ui, sans-serif';
    g.fillText(gana ? '🏆 ¡Derrotado!' : cartas ? '🃏 Eligiendo carta…' : '', bx + bw + 16, cy);
    // Cartas elegidas, las últimas que caben.
    const tam = Math.min(30, h * .45), cabe = Math.floor(300 / tam), ver = f.cartas.slice(-cabe);
    g.font = `${tam}px system-ui, sans-serif`; g.textAlign = 'right';
    g.fillText(ver.map((id) => carta(id)?.icono ?? '').join(''), ANCHO - 50, cy + 2);
  }

  return {
    entrar() {
      activo = true; avisado = false; victoria = 0;
      // Si se vuelve tras acabarla, empieza una partida nueva; si no, sigue donde se dejó.
      if (todos()) { progreso.clear(); sesion.aTodos({ t: 'nueva' } satisfies MensajeTele); }
    },
    salir() { activo = false; },
    alUnirse(j: JugadorTele) {
      const p = progreso.get(j.id);
      if (p) sesion.enviar(j, { t: 'restaurar', g: { fase: p.fase, cartas: p.cartas } } satisfies MensajeTele);
    },
    recibir(j: JugadorTele, dato: unknown) {
      const m = dato as MensajeMovil;
      if (m.t === 'estado' && (j.rol === 'protagonista' || j.rol === 'ayudante')) {
        progreso.set(j.id, {
          fase: Math.min(FASES, Math.max(1, Math.floor(Number(m.fase)) || 1)),
          estado: m.estado === 'cartas' || m.estado === 'ganada' ? m.estado : 'luchando',
          vida: Math.min(1, Math.max(0, Number(m.vida) || 0)),
          cartas: Array.isArray(m.cartas) ? m.cartas.filter((c) => typeof c === 'string' && carta(c)).slice(0, FASES) : [],
          golpes: Number(m.golpes) || 0, dano: Number(m.dano) || 0,
        });
      }
      if (m.t === 'eco') {
        sesion.enviar(j, { t: 'eco', n: Number(m.n) } satisfies MensajeTele);
        if (Number.isFinite(m.ms)) redes.set(j.id, { ms: Number(m.ms), servidor: m.servidor === true, t: performance.now() });
      }
    },
    frame(dt: number) {
      reloj += dt;
      // Se pinta como mucho a 30 por segundo.
      pintura += dt;
      if (pintura >= 1 / 31) { pintura = 0; dibujar(); }
      if (activo && todos() && !avisado) {
        victoria += dt;
        if (victoria > 3) { avisado = true; sesion.terminar(); }
      } else if (!todos()) victoria = 0;
      envio += dt;
      if (envio > 1) {
        envio = 0;
        const total = jugadores().length, n = ganados();
        sesion.aTodos({ t: 'resumen', ganados: n, total } satisfies MensajeTele);
      }
    },
  };
}
