import { Peer, type DataConnection } from 'peerjs';
import QRCode from 'qrcode';
import { findBattle } from '../battles.ts';
import { crearEscapeTele } from '../escape/tele.ts';
import { esEscena, opcionesPeer, SALA_TELE, type Escena, type MsgMovil, type MsgTele, type Rol } from './protocolo.ts';

// La tele: se abre una vez y no se recarga. Crea la sesión, muestra la pantalla de inicio con
// el QR para unirse y cambia de batalla cuando María escanea un QR del cómic.

export interface JugadorTele {
  id: string;
  conn: DataConnection;
  nombre: string;
  rol: Rol | null;
  /** Batalla del QR que escaneó antes de elegir rol: se va allí si elige protagonista. */
  quiere?: Escena;
}

/** Lo que una batalla puede hacer con la sesión. */
export interface Sesion {
  jugadores(): JugadorTele[];
  enviar(j: JugadorTele, m: unknown): void;
  aTodos(m: unknown): void;
}

/** Una batalla en la tele. */
export interface JuegoTele {
  entrar(): void;
  salir(): void;
  frame(dt: number): void;
  recibir(j: JugadorTele, m: unknown): void;
  alUnirse(j: JugadorTele): void;
}

const $ = (id: string) => document.getElementById(id)!;

export function iniciarTele(inicial: Escena) {
  $('tele').hidden = false;
  document.body.classList.add('es-tele');
  const jugadores = new Map<string, JugadorTele>();
  /** Rol de quien se fue, por si vuelve a entrar (se le cae la conexión, recarga…). */
  const recordados = new Map<string, Rol>();
  const enviarTele = (j: JugadorTele, m: MsgTele) => j.conn.open && j.conn.send(m);

  const sesion: Sesion = {
    jugadores: () => [...jugadores.values()],
    enviar: (j, m) => enviarTele(j, { t: 'juego', m }),
    aTodos: (m) => jugadores.forEach((j) => enviarTele(j, { t: 'juego', m })),
  };
  const juegos: Partial<Record<Escena, JuegoTele>> = {
    1: crearEscapeTele(sesion, { textoFinal: `Seguid leyendo en la página ${findBattle(1)?.continuePage}.` }),
  };
  let escena: Escena | undefined;

  // ---- QR para unirse: siempre la dirección principal con ?jugar ----
  const url = `${location.origin}${import.meta.env.BASE_URL}?jugar`;
  QRCode.toDataURL(url, { margin: 2, scale: 10 }).then((src) => {
    $('qrGrande').innerHTML = `<img alt="QR para unirse" src="${src}">`;
    $('qrEsquina').innerHTML = `<img alt="QR para unirse" src="${src}">`;
  });
  $('url').textContent = url.replace(/^https?:\/\//, '');
  if (['localhost', '127.0.0.1'].includes(location.hostname))
    $('aviso').textContent = '⚠️ Abierto como localhost: los móviles no podrán entrar. Abre la IP del PC.';

  // ---- Sala PeerJS con nombre fijo ----
  const crearSala = () => {
    const peer = new Peer(SALA_TELE, opcionesPeer());
    peer.on('open', () => ($('estado').textContent = 'Lista para jugar ✅'));
    peer.on('disconnected', () => !peer.destroyed && peer.reconnect());
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id') {
        // Hay otra tele abierta, o esta se acaba de recargar y la sala antigua aún no ha caducado.
        $('estado').textContent = 'Hay otra tele abierta (o se acaba de recargar). Reintentando…';
        peer.destroy();
        setTimeout(crearSala, 4000);
      } else $('estado').textContent = 'Error de conexión: ' + e.type;
    });
    peer.on('connection', atender);
  };
  crearSala();

  function atender(conn: DataConnection) {
    let jugador: JugadorTele | undefined;
    conn.on('data', (d) => {
      const m = d as MsgMovil;
      if (m.t === 'hola') jugador = hola(conn, m);
      // Una pestaña sustituida por otra del mismo móvil ya no manda.
      else if (jugador && jugadores.get(jugador.id)?.conn === conn) recibir(jugador, m);
    });
    const cerrar = () => {
      // Solo se va si esta era su conexión actual (si volvió a entrar, ya tiene otra).
      if (jugador && jugadores.get(jugador.id)?.conn === conn) salir(jugador);
    };
    conn.on('close', cerrar);
    conn.on('error', cerrar);
  }

  function hola(conn: DataConnection, m: Extract<MsgMovil, { t: 'hola' }>) {
    const id = String(m.id).slice(0, 40);
    const nombre = String(m.n || 'Anónimo').slice(0, 14);
    let j = jugadores.get(id);
    if (j) {
      // El mismo móvil vuelve (por ejemplo, al escanear un QR se abre otra pestaña).
      if (j.conn !== conn) {
        const vieja = j.conn;
        enviarTele(j, { t: 'fuera' });
        setTimeout(() => vieja.close(), 1500);
      }
      j.conn = conn;
      j.nombre = nombre;
    } else {
      j = { id, conn, nombre, rol: null };
      jugadores.set(id, j);
      // Vuelve con el rol que tenía o el que eligió la última vez, si sigue libre.
      const r = recordados.get(id) ?? (m.r === 'protagonista' || m.r === 'ayudante' ? m.r : null);
      if (r && (r === 'ayudante' || !protagonista())) j.rol = r;
    }
    if (esEscena(m.quiere) && m.quiere !== 0) j.quiere = m.quiere;
    enviarTele(j, { t: 'rol', r: j.rol });
    enviarTele(j, { t: 'protagonista', n: protagonista()?.nombre ?? null });
    enviarTele(j, { t: 'escena', b: escena ?? 0 });
    if (escena !== undefined) juegos[escena]?.alUnirse(j);
    if (j.rol) alElegir(j);
    pintarJugadores();
    return j;
  }

  const protagonista = () => [...jugadores.values()].find((x) => x.rol === 'protagonista');

  /** Cambia el rol de un jugador. Solo puede haber una protagonista. */
  function elegir(j: JugadorTele, r: Rol) {
    const otra = protagonista();
    if (r === 'protagonista' && otra && otra !== j) {
      enviarTele(j, { t: 'rol', r: j.rol }); // ocupado: se queda como estaba
      return;
    }
    j.rol = r;
    enviarTele(j, { t: 'rol', r });
    avisarProtagonista();
    alElegir(j);
    pintarJugadores();
  }

  /** Si la protagonista llegó desde el QR de una batalla, la tele va allí. */
  function alElegir(j: JugadorTele) {
    if (j.rol === 'protagonista' && j.quiere !== undefined) irA(j.quiere);
    j.quiere = undefined;
  }

  const avisarProtagonista = () => {
    const n = protagonista()?.nombre ?? null;
    for (const x of jugadores.values()) enviarTele(x, { t: 'protagonista', n });
  };

  function salir(j: JugadorTele) {
    jugadores.delete(j.id);
    if (j.rol) recordados.set(j.id, j.rol);
    if (j.rol === 'protagonista') avisarProtagonista();
    pintarJugadores();
  }

  function recibir(j: JugadorTele, m: MsgMovil) {
    if (m.t === 'elegir' && (m.r === 'protagonista' || m.r === 'ayudante')) elegir(j, m.r);
    if (m.t === 'ir' && j.rol === 'protagonista' && esEscena(m.b)) irA(m.b);
    if (m.t === 'juego' && escena !== undefined) juegos[escena]?.recibir(j, m.m);
  }

  /** Cambia de escena en la tele y en todos los móviles, sin recargar. */
  function irA(b: Escena) {
    if (b === escena) return;
    if (escena !== undefined) juegos[escena]?.salir();
    escena = b;
    const juego = juegos[b];
    $('inicio').hidden = b !== 0;
    $('lienzo').hidden = !juego;
    $('esquina').hidden = b === 0;
    $('cartel').hidden = b === 0 || !!juego;
    if (b !== 0 && !juego) {
      const batalla = findBattle(b);
      $('cartel').innerHTML = `<div class="dado">${b}</div><h1>Batalla ${b}</h1><p>Llega pronto.</p>` +
        (batalla ? `<p class="tenue">Seguid leyendo en la página ${batalla.continuePage}</p>` : '');
    }
    juego?.entrar();
    for (const j of jugadores.values()) {
      enviarTele(j, { t: 'escena', b });
      juego?.alUnirse(j);
    }
  }

  function pintarJugadores() {
    const lista = [...jugadores.values()];
    $('jugadores').innerHTML =
      lista.map((j) => `<li>${j.rol === 'protagonista' ? '⭐' : j.rol ? '🤝' : '…'} ${escapar(j.nombre)}</li>`).join('') ||
      '<li class="tenue">Nadie conectado aún</li>';
    $('cuantos').textContent = lista.length === 1 ? '1 jugador' : `${lista.length} jugadores`;
  }

  // ---- Que la pantalla no se apague (sobre todo si la tele es un móvil o una tablet) ----
  const mantenerEncendida = () => {
    if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {});
  };
  mantenerEncendida();
  document.addEventListener('visibilitychange', mantenerEncendida);
  $('avisoHost').hidden = !matchMedia('(pointer: coarse)').matches;

  // ---- Pantalla completa ----
  // Los navegadores solo dejan entrar en pantalla completa tras pulsar algo, así que la primera
  // tecla o clic en la tele la activa. El ratón se esconde si no se mueve.
  const pantallaCompleta = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  };
  addEventListener('pointerdown', pantallaCompleta);
  addEventListener('keydown', (e) => { if (e.key !== 'Escape') pantallaCompleta(); });
  document.addEventListener('fullscreenchange', () => ($('btnPantalla').hidden = !!document.fullscreenElement));
  let reposo: ReturnType<typeof setTimeout> | undefined;
  addEventListener('pointermove', () => {
    document.body.classList.remove('sin-cursor');
    clearTimeout(reposo);
    reposo = setTimeout(() => document.body.classList.add('sin-cursor'), 2500);
  });

  pintarJugadores();
  irA(inicial);

  let antes = performance.now();
  const bucle = (ahora: number) => {
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    if (escena !== undefined) juegos[escena]?.frame(dt);
    requestAnimationFrame(bucle);
  };
  requestAnimationFrame(bucle);
}

const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
