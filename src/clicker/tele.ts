import type { JuegoTele, JugadorTele, Sesion } from '../sesion/tele.ts';
import { ECO_MAL } from '../juntos/tipos.ts';
import { ajusteTrasFase, carta, ESPERA_CARTAS, FASES, PAUSA_CURA, regenMaster, vidaMaster } from './reglas.ts';
import type { Guardado } from './juego.ts';
import { MUNDO_S, type EstadoMaster, type MensajeMovil, type MensajeTele } from './tipos.ts';

// «Contra el Máster» en la tele. El Máster es de todos: aquí está su vida, que baja con el daño
// que mandan los móviles y se cura si nadie golpea. Entre fases espera a que todos elijan carta.
// Su vida crece con los jugadores, así que dura lo mismo sean los que sean. Cada móvil lleva su
// propio incremental (cartas y mejoras); la tele solo recuerda sus cartas por si se recarga.

const ANCHO = 1280, ALTO = 720;
const $ = (id: string) => document.getElementById(id)!;
const FUENTE = 'Bangers, Impact, sans-serif';

interface Datos { cartas: string[]; dano: number; elegida: boolean; guardado?: Guardado }

export function crearClickerTele(sesion: Sesion): JuegoTele {
  const lienzo = $('lienzo') as HTMLCanvasElement;
  const datos = new Map<string, Datos>();
  const redes = new Map<string, { ms: number; servidor: boolean; t: number }>();
  let fase = 1, estado: EstadoMaster = 'luchando', vida = vidaMaster(1), n = 1, quieto = 0, esperaCartas = 0;
  /** Corrección de la vida según lo que ha tardado cada fase, y segundos que lleva esta luchando. */
  let ajuste = 1, tiempoFase = 0;
  let activo = false, avisado = false, pintura = 0, envio = 0, victoria = 0, reloj = 0, golpe = 0;

  const jugadores = () => sesion.jugadores().filter((j) => j.rol === 'protagonista' || j.rol === 'ayudante');
  const dato = (id: string) => { let d = datos.get(id); if (!d) datos.set(id, (d = { cartas: [], dano: 0, elegida: false })); return d; };
  const vidaMax = () => vidaMaster(fase, n, ajuste);

  /** Cambia cuántos juegan: la vida del Máster se reescala sin perder la proporción. */
  function ajustarJugadores() {
    const nuevo = Math.max(1, jugadores().length);
    if (nuevo === n) return;
    vida *= vidaMaster(fase, nuevo, ajuste) / vidaMaster(fase, n, ajuste);
    n = nuevo;
  }

  function mundo() {
    const lista = jugadores();
    return {
      t: 'mundo', fase, estado, vida: Math.round(vida * 10) / 10, vidaMax: vidaMax(),
      elegidos: lista.filter((j) => dato(j.id).elegida).length, total: lista.length,
    } satisfies MensajeTele;
  }

  function empezarFase() {
    fase++; estado = 'luchando'; vida = vidaMax(); quieto = 0; tiempoFase = 0;
    for (const d of datos.values()) d.elegida = false;
  }

  function reiniciar() {
    fase = 1; estado = 'luchando'; ajuste = 1; tiempoFase = 0; n = Math.max(1, jugadores().length); vida = vidaMax(); quieto = 0; datos.clear();
  }

  function dibujar() {
    if (lienzo.width !== ANCHO || lienzo.height !== ALTO) { lienzo.width = ANCHO; lienzo.height = ALTO; }
    const g = lienzo.getContext('2d', { alpha: false })!;
    const fondo = g.createLinearGradient(0, 0, 0, ALTO);
    fondo.addColorStop(0, '#2a0e5c'); fondo.addColorStop(1, '#0b0620');
    g.fillStyle = fondo; g.fillRect(0, 0, ANCHO, ALTO);
    g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillStyle = '#ffe66d'; g.font = `50px ${FUENTE}`;
    g.fillText(`¡Contra el Máster! · Fase ${fase} de ${FASES}`, ANCHO / 2, 44);
    // El Máster, a la izquierda, con su vida debajo.
    const cx = 330, cy = 300, f = Math.max(0, vida / vidaMax());
    g.font = '230px system-ui, sans-serif';
    g.save(); g.translate(cx, cy);
    if (estado === 'luchando') { g.rotate(Math.sin(reloj * 5) * .05); g.scale(1 - golpe * .1, 1 - golpe * .1); }
    g.fillText(estado === 'ganada' ? '😵' : '🎩', 0, 0); g.restore();
    const bx = 60, by = 470, bw = 540, bh = 38;
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(bx, by, bw, bh, bh / 2); g.fill();
    if (f > 0) {
      g.fillStyle = f < .25 ? '#ff6b6b' : f < .6 ? '#ffe66d' : '#5ff0a0';
      g.beginPath(); g.roundRect(bx, by, Math.max(bh, bw * f), bh, bh / 2); g.fill();
    }
    const lista = jugadores();
    g.font = '600 22px system-ui, sans-serif'; g.globalAlpha = .85;
    g.fillText(estado === 'cartas' ? `🃏 Eligiendo carta: ${lista.filter((j) => dato(j.id).elegida).length}/${lista.length}` : estado === 'ganada' ? '' : 'Todos juntos: ¡golpead!', 330, 540);
    g.globalAlpha = 1;
    // Los jugadores, a la derecha: su daño y sus cartas.
    const total = lista.reduce((s, j) => s + dato(j.id).dano, 0) || 1;
    const alto = Math.min(84, (ALTO - 170) / Math.max(1, lista.length)), x0 = 680, y0 = 110;
    lista.forEach((j, i) => {
      const d = dato(j.id), y = y0 + i * alto, h = alto - 10, cy = y + h / 2;
      g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.roundRect(x0, y, 560, h, 14); g.fill();
      g.fillStyle = 'rgba(255,230,109,.22)'; g.beginPath(); g.roundRect(x0, y, Math.max(14, 560 * d.dano / total), h, 14); g.fill();
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `${Math.min(30, h * .5)}px ${FUENTE}`;
      g.fillText(`${j.nombre}${estado === 'cartas' && d.elegida ? ' ✅' : ''}`, x0 + 16, cy - 8, 180);
      g.font = '600 16px system-ui, sans-serif'; g.fillStyle = '#ffe66d';
      g.fillText(`${Math.round(100 * d.dano / total)} % del daño`, x0 + 16, cy + h * .26);
      const tam = Math.min(26, h * .42), cabe = Math.floor(330 / tam);
      g.font = `${tam}px system-ui, sans-serif`; g.textAlign = 'right'; g.fillStyle = '#fff';
      g.fillText((d.guardado?.cartas ?? d.cartas).slice(-cabe).map((id) => carta(id)?.icono ?? '').join(''), x0 + 544, cy + 2);
    });
    if (!lista.length) { g.textAlign = 'center'; g.font = '600 24px system-ui, sans-serif'; g.fillText('Esperando jugadores…', x0 + 280, 200); }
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

  return {
    entrar() {
      activo = true; avisado = false; victoria = 0;
      // Si se vuelve tras acabarla, empieza una partida nueva; si no, sigue donde se dejó.
      if (estado === 'ganada') { reiniciar(); sesion.aTodos({ t: 'nueva' } satisfies MensajeTele); }
      ajustarJugadores();
    },
    salir() { activo = false; },
    alUnirse(j: JugadorTele) {
      ajustarJugadores();
      const d = datos.get(j.id);
      if (d?.guardado) sesion.enviar(j, { t: 'restaurar', g: d.guardado } satisfies MensajeTele);
      sesion.enviar(j, mundo());
    },
    recibir(j: JugadorTele, dato_: unknown) {
      const m = dato_ as MensajeMovil;
      const juega = j.rol === 'protagonista' || j.rol === 'ayudante';
      if (m.t === 'dano' && juega && estado === 'luchando') {
        // Un móvil no puede hacer más de lo que cabe en un lote: se recorta lo absurdo.
        const d = Math.min(Math.max(0, Number(m.d) || 0), 5000);
        dato(j.id).dano += d; vida -= d; quieto = 0; golpe = 1;
        if (vida <= 0) {
          vida = 0;
          if (fase >= FASES) estado = 'ganada';
          else {
            ajuste = ajusteTrasFase(ajuste, tiempoFase); estado = 'cartas'; esperaCartas = 0; for (const x of datos.values()) x.elegida = false; }
          sesion.aTodos(mundo());
        }
      }
      if (m.t === 'guardar' && juega && m.g && Array.isArray(m.g.cartas)) {
        const g = m.g, d = dato(j.id);
        d.guardado = {
          cartas: g.cartas.filter((c) => typeof c === 'string' && carta(c)).slice(0, 3 * FASES),
          niveles: Object.fromEntries(Object.entries(g.niveles ?? {}).filter(([, v]) => Number.isFinite(v)).map(([k, v]) => [k, Number(v)])),
          dinero: Math.max(0, Number(g.dinero) || 0),
        };
      }
      if (m.t === 'carta' && juega && estado === 'cartas' && Number(m.fase) === fase && typeof m.id === 'string' && carta(m.id)) {
        const d = dato(j.id);
        if (!d.elegida) { d.elegida = true; d.cartas.push(m.id); }
      }
      if (m.t === 'eco') {
        sesion.enviar(j, { t: 'eco', n: Number(m.n) } satisfies MensajeTele);
        if (Number.isFinite(m.ms)) redes.set(j.id, { ms: Number(m.ms), servidor: m.servidor === true, t: performance.now() });
      }
    },
    frame(dt: number) {
      reloj += dt; golpe = Math.max(0, golpe - dt * 8);
      ajustarJugadores();
      const lista = jugadores();
      if (estado === 'luchando') {
        quieto += dt; tiempoFase += dt;
        if (quieto > PAUSA_CURA) vida = Math.min(vidaMax(), vida + regenMaster(fase, n, ajuste) * dt);
      } else if (estado === 'cartas') {
        // Sigue cuando todos han elegido, o tras ESPERA_CARTAS (los que no eligen, se quedan sin carta).
        esperaCartas += dt;
        if (!lista.length || lista.every((j) => dato(j.id).elegida) || esperaCartas > ESPERA_CARTAS) { empezarFase(); sesion.aTodos(mundo()); }
      } else if (activo && !avisado) {
        victoria += dt;
        if (victoria > 3) { avisado = true; sesion.terminar(); }
      }
      // Se pinta como mucho a 30 por segundo.
      pintura += dt;
      if (pintura >= 1 / 31) { pintura = 0; dibujar(); }
      envio += dt;
      if (envio > MUNDO_S) { envio = 0; sesion.aTodos(mundo()); }
    },
  };
}
