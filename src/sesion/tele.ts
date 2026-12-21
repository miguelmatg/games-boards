import { Peer } from 'peerjs';
import QRCode from 'qrcode';
import { findBattle } from '../battles.ts';
import { crearEscapeTele } from '../escape/tele.ts';
import { crearLluviaTele } from '../lluvia/tele.ts';
import { crearJuntosTele } from '../juntos/tele.ts';
import { crearClickerTele } from '../clicker/tele.ts';
import { montarPanelAjustes } from './ajustes.ts';
import { escucharRelevo, TEXTO_VIA, type Canal, type Via } from './relevo.ts';
import { batallas, videoInicio } from './batallas.ts';
import { reglasJuego } from './reglas.ts';
import { Reproductor } from './reproductor.ts';
import {
  activarSonido, ajustesSonido, bajarMusica, cambiarAjustes, limpiarAjustes, musica, pitido, precargarMusica, siCambiaLeyendo, siguienteCancion,
  siCambianAjustes, volumenEfectos, type Pista,
} from './sonidos.ts';
import { esEscena, esRol, idTele, SIN_LATIDO_MS, limpiarCodigo, nuevoCodigo, opcionesPeer, type Escena, type Fase, type MsgMovil, type MsgTele, type Rol } from './protocolo.ts';

// La tele: se abre una vez y no se recarga. Crea la sesión, muestra la pantalla de inicio con
// el QR para unirse, las animaciones, y cambia de batalla cuando la protagonista escanea un QR.

export interface JugadorTele {
  id: string;
  conn: Canal;
  nombre: string;
  /** Métricas de cómo ha llegado: camino, segundos que tardó e intentos fallidos antes. */
  via?: Via;
  ms?: number;
  fallos?: number;
  rol: Rol | null;
  /** Batalla del QR que escaneó antes de elegir rol: se va allí si elige protagonista. */
  quiere?: Escena;
  /** Última vez que se supo de él (cualquier mensaje). */
  visto?: number;
}

/** Lo que una batalla puede hacer con la sesión. */
export interface Sesion {
  jugadores(): JugadorTele[];
  enviar(j: JugadorTele, m: unknown): void;
  aTodos(m: unknown): void;
  /** La batalla ha terminado: la tele pasa a la animación de fin. */
  terminar(): void;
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
const leer = (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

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
    terminar: () => terminar(),
  };
  const juegos: Partial<Record<Escena, JuegoTele>> = {
    1: crearEscapeTele(sesion),
    2: crearLluviaTele(sesion),
    3: crearJuntosTele(sesion),
    4: crearClickerTele(sesion),
  };
  let escena: Escena = 0, fase: Fase = 'menu';
  // Si la tele se abre directamente en una batalla, no se repite el inicio del cómic.
  let inicioVisto = inicial !== 0;
  const cine = new Reproductor($('cineVideo') as HTMLVideoElement);
  /** Pantalla de reglas: quién ha pulsado ya «Jugar» en su móvil (por id). */
  const listos = new Set<string>();

  // ---- Código de sala: se guarda para que, si la tele se recarga, los móviles vuelvan solos ----
  let codigo = limpiarCodigo(leer('salaTele')) || nuevoCodigo();
  let relevo: ReturnType<typeof escucharRelevo> | undefined;
  // ---- QR para unirse: la dirección principal con ?jugar y el código de esta tele ----
  const pintarQR = () => {
    guardar('salaTele', codigo);
    void relevo?.cambiarCodigo(codigo);
    const url = `${location.origin}${import.meta.env.BASE_URL}?jugar&sala=${codigo}`;
    QRCode.toDataURL(url, { margin: 2, scale: 10 }).then((src) => {
      $('qrGrande').innerHTML = `<img alt="QR para unirse" src="${src}"><span class="codigo"><small>Código de la tele</small>${codigo}</span><small class="version-qr">v ${__VERSION__}</small>`;
      $('qrEsquina').innerHTML = `<img alt="QR para unirse" src="${src}">`;
    });
    $('url').textContent = url.replace(/^https?:\/\//, '').replace(/[?&]sala=.*/, '');
    $('codigoEsquina').textContent = codigo;
  };
  pintarQR();
  if (['localhost', '127.0.0.1'].includes(location.hostname))
    $('aviso').textContent = '⚠️ Abierto como localhost: los móviles no podrán entrar. Abre la IP del PC.';

  // ---- Sala PeerJS con el código de esta tele ----
  let ocupada = 0;
  const crearSala = () => {
    const peer = new Peer(idTele(codigo), opcionesPeer());
    peer.on('open', () => (ocupada = 0));
    peer.on('open', () => { $('estado').textContent = 'Lista para jugar ✅'; marcar('chkLuces', true); });
    peer.on('disconnected', () => marcar('chkLuces', false));
    peer.on('disconnected', () => !peer.destroyed && peer.reconnect());
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id') {
        // Esta tele se acaba de recargar y la sala antigua aún no ha caducado, o hay otra tele
        // abierta con el mismo código (en otra pestaña o, muy raro, en otra casa). Tras varios
        // intentos, se cambia de código.
        peer.destroy();
        if (++ocupada >= 4) { ocupada = 0; codigo = nuevoCodigo(); pintarQR(); }
        $('estado').textContent = `La sala ${codigo} está ocupada (¿otra pestaña con la tele?). Reintentando…`;
        setTimeout(crearSala, 4000);
      } else $('estado').textContent = 'Error de conexión: ' + e.type +
        (relevo?.conectados() ? ' (los móviles aún pueden entrar por internet)' : '');
    });
    peer.on('connection', atender);
  };
  crearSala();
  // Plan B para los móviles que no llegan directos (datos móviles): el relevo por internet.
  relevo = escucharRelevo(codigo, atender);

  function atender(conn: Canal) {
    let jugador: JugadorTele | undefined;
    conn.on('data', (d) => {
      const m = d as MsgMovil;
      if (jugador) jugador.visto = Date.now();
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

  function hola(conn: Canal, m: Extract<MsgMovil, { t: 'hola' }>) {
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
      const r = recordados.get(id) ?? (esRol(m.r) ? m.r : null);
      if (r && libre(r)) j.rol = r;
    }
    j.visto = Date.now();
    if (m.via === 'directa' || m.via === 'turn' || m.via === 'relevo') {
      j.via = m.via;
      j.ms = Math.max(0, Math.round(Number(m.ms) || 0));
      j.fallos = Math.max(0, Math.round(Number(m.fallos) || 0));
      apuntarMetrica(j);
    }
    if (esEscena(m.quiere) && m.quiere !== 0) j.quiere = m.quiere;
    enviarTele(j, { t: 'rol', r: j.rol });
    enviarTele(j, { t: 'protagonista', n: protagonista()?.nombre ?? null, master: elMaster()?.nombre ?? null });
    enviarTele(j, { t: 'escena', b: escena, f: fase });
    enviarTele(j, { t: 'sonido', a: ajustesSonido() });
    if (fase === 'juego') juegos[escena]?.alUnirse(j);
    if (j.rol) alElegir(j);
    if (fase === 'reglas') avisarListos();
    pintarJugadores();
    return j;
  }

  const protagonista = () => [...jugadores.values()].find((x) => x.rol === 'protagonista');
  const elMaster = () => [...jugadores.values()].find((x) => x.rol === 'master');
  /** Protagonista y máster solo hay uno de cada; ayudantes, los que quieran. */
  const libre = (r: Rol, j?: JugadorTele) => {
    const otro = r === 'protagonista' ? protagonista() : r === 'master' ? elMaster() : undefined;
    return !otro || otro === j;
  };

  /** Cambia el rol de un jugador. Solo puede haber una protagonista y un máster. */
  function elegir(j: JugadorTele, r: Rol) {
    if (!libre(r, j)) {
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
    const n = protagonista()?.nombre ?? null, master = elMaster()?.nombre ?? null;
    for (const x of jugadores.values()) enviarTele(x, { t: 'protagonista', n, master });
    if (fase === 'lectura') pintarLectura();
  };

  // Un móvil que se cierra de golpe (o se queda sin red) no siempre avisa: si deja de mandar su
  // latido, se le da por ido. Si vuelve, entra solo con el rol que tenía.
  setInterval(() => {
    const ahora = Date.now();
    for (const j of jugadores.values()) {
      if (ahora - (j.visto ?? ahora) < SIN_LATIDO_MS) continue;
      salir(j);
      j.conn.close();
    }
  }, 2000);

  function salir(j: JugadorTele) {
    jugadores.delete(j.id);
    if (j.rol) recordados.set(j.id, j.rol);
    if (j.rol === 'protagonista') avisarProtagonista();
    pintarJugadores();
  }

  function recibir(j: JugadorTele, m: MsgMovil) {
    if (m.t === 'elegir' && esRol(m.r)) elegir(j, m.r);
    if (m.t === 'listo' && fase === 'reglas' && j.rol) { listos.add(j.id); pintarReglas(); }
    if (m.t === 'jugarYa' && fase === 'reglas' && j.rol === 'master') jugar();
    // La protagonista y el máster llevan la tele. El máster puede terminar cualquier batalla.
    if (j.rol === 'protagonista' || j.rol === 'master') {
      if (m.t === 'ir' && esEscena(m.b)) irA(m.b);
      if (m.t === 'empezar' && (fase === 'menu' || fase === 'lectura')) empezar();
      if (m.t === 'saltar') cine.saltar();
      if (m.t === 'continuar') continuar();
      if (m.t === 'siguiente') siguienteCancion();
      if (m.t === 'terminar' && (!juegos[escena] || j.rol === 'master')) terminar();
      if (m.t === 'sonido') cambiarAjustes(limpiarAjustes(m.a, ajustesSonido()));
    }
    if (m.t === 'juego' && fase === 'juego') juegos[escena]?.recibir(j, m.m);
  }

  // ---- Escenas y fases ----
  // menu → inicio (animación) → lectura → presentacion (animación) → juego → final (animación)
  // → lectura → presentacion de la siguiente batalla…

  /** Cambia de fase en la tele y en todos los móviles, sin recargar. */
  function ponerFase(b: Escena, f: Fase) {
    if (fase === 'juego' && (b !== escena || f !== 'juego')) juegos[escena]?.salir();
    const entra = f === 'juego' && !(fase === 'juego' && b === escena);
    escena = b;
    fase = f;
    const juego = f === 'juego' ? juegos[b] : undefined;
    $('inicio').hidden = f !== 'menu';
    // En «superada» se queda a la vista lo último que pintó el juego (su pantalla de victoria).
    $('lienzo').hidden = !(juego || (f === 'victoria' && juegos[b]));
    $('victoria').hidden = f !== 'victoria';
    $('cartel').hidden = !(f === 'juego' && !juego);
    $('lectura').hidden = f !== 'lectura';
    $('reglas').hidden = f !== 'reglas';
    $('esquina').hidden = f === 'menu';
    panelAjustes.menu(f !== 'menu');
    if (f === 'juego' && !juego)
      $('cartel').innerHTML = `<div class="dado">${b}</div><h1>Batalla ${b}</h1><p>Llega pronto.</p>` +
        '<p class="tenue">La protagonista puede darla por terminada desde su móvil.</p>';
    if (f === 'lectura') pintarLectura();
    if (f === 'reglas') { listos.clear(); montarReglas(); }
    // Precarga la cinemática de la siguiente batalla mientras se lee.
    if (f === 'menu') cine.precargar(videoInicio);
    if (f === 'lectura' && escena < 4) cine.precargar(batallas[(escena + 1) as 1 | 2 | 3 | 4].presentacion);
    if (entra) {
      // Cada juego pinta en el mismo lienzo: se deja limpio (tamaño, zoom y transparencias) para
      // que no herede lo que dejó el anterior, como el zoom de la batalla 3 en la 4.
      const lienzo = $('lienzo') as HTMLCanvasElement;
      lienzo.width = lienzo.width;
      juego?.entrar();
    }
    ponerMusica();
    if (f === 'presentacion' && b) precargarMusica(`b${b}`);
    for (const j of jugadores.values()) {
      enviarTele(j, { t: 'escena', b, f });
      if (entra) juego?.alUnirse(j);
    }
    if (f === 'reglas') pintarReglas();
  }

  // ---- Reglas: antes de cada juego, qué hace la protagonista y qué hacen los ayudantes ----
  // Se empieza cuando todos los que tienen rol pulsan «Jugar» en su móvil (o el máster no espera).

  /** Lo fijo de la pantalla de reglas: el texto de esta batalla. */
  function montarReglas() {
    const r = reglasJuego[escena as 1 | 2 | 3 | 4];
    if (!r) return;
    const lista = (xs: string[]) => xs.map((x) => `<li>${x}</li>`).join('');
    $('reglasTitulo').textContent = r.titulo;
    $('reglasProta').innerHTML = lista(r.protagonista);
    $('reglasAyuda').innerHTML = lista(r.ayudantes);
  }

  /** Quién juega, quién está listo y el botón «Jugar (n/n)». Si ya están todos, empieza. */
  function pintarReglas() {
    if (fase !== 'reglas') return;
    const conRol = [...jugadores.values()].filter((j) => j.rol);
    for (const id of listos) if (!conRol.some((j) => j.id === id)) listos.delete(id);
    const chip = (j: JugadorTele) =>
      `<span class="${listos.has(j.id) ? 'listo' : ''}">${escapar(j.nombre)}${listos.has(j.id) ? ' ✅' : ' ⏳'}</span>`;
    const prota = conRol.filter((j) => j.rol === 'protagonista'), ayuda = conRol.filter((j) => j.rol === 'ayudante');
    const master = conRol.filter((j) => j.rol === 'master');
    $('reglasQuien').innerHTML =
      `<div><b>⭐ Protagonista</b>${prota.map(chip).join('') || '<span class="tenue">Nadie aún</span>'}</div>` +
      `<div><b>🤝 Ayudantes</b>${ayuda.map(chip).join('') || '<span class="tenue">Ninguno: juega sola</span>'}</div>` +
      (master.length ? `<div><b>🎩 Máster</b>${master.map(chip).join('')}</div>` : '');
    const r = reglasJuego[escena as 1 | 2 | 3 | 4];
    $('reglasNotas').innerHTML = r ? `<span>☝️ ${r.sola}</span>` + (master.length ? `<span>🎩 ${r.master}</span>` : '') : '';
    $('reglasJugar').textContent = `▶ Jugar (${listos.size}/${conRol.length})`;
    avisarListos();
    if (conRol.length && listos.size >= conRol.length) jugar();
  }

  const avisarListos = () => {
    const total = [...jugadores.values()].filter((j) => j.rol).length;
    for (const j of jugadores.values()) enviarTele(j, { t: 'listos', n: listos.size, total, yo: listos.has(j.id) });
  };

  /** De las reglas al juego. */
  function jugar() {
    if (fase === 'reglas') ponerFase(escena, 'juego');
  }

  /**
   * Banda sonora: el bucle de la batalla mientras se juega (se descarga durante la presentación) y el
   * del menú en la pantalla de inicio y, si está puesto, mientras se lee. En las animaciones, nada.
   */
  function ponerMusica() {
    const pista: Pista = (fase === 'juego' || fase === 'reglas' || fase === 'victoria') && escena ? `b${escena}`
      : fase === 'menu' || (fase === 'lectura' && ajustesSonido().leyendo) ? 'menu' : '';
    musica(pista);
    bajarMusica(fase === 'victoria');
  }

  function pintarLectura() {
    const pagina = escena ? findBattle(escena)?.continuePage : undefined;
    $('lecturaTitulo').textContent = pagina ? `Seguid leyendo en la página ${pagina}` : '¡Abrid el cómic y empezad a leer!';
    const quien = protagonista()?.nombre ?? 'Protagonista';
    $('lecturaTexto').textContent = `⭐ ${quien}: cuando lleguéis a un QR, escanéalo con el botón 📷 de tu móvil.`;
  }

  /** La protagonista ha escaneado el QR de una batalla (o la ha elegido a mano). */
  function irA(b: Escena) {
    if (b === 0) { cine.parar(); return ponerFase(0, 'menu'); }
    if (b === escena && (fase === 'juego' || fase === 'presentacion' || fase === 'reglas')) return;
    // Si aún no se ha visto el inicio del cómic, va primero.
    if (!inicioVisto) return empezar(b);
    ponerFase(b, 'presentacion');
    // Si la batalla tiene juego, antes de empezar se explican sus reglas.
    cine.reproducir(batallas[b].presentacion, () => ponerFase(b, juegos[b] && reglasJuego[b] ? 'reglas' : 'juego'));
  }

  /** Animación de inicio del cómic. */
  function empezar(despues?: Escena) {
    if (fase === 'inicio') return;
    ponerFase(0, 'inicio');
    cine.reproducir(videoInicio, () => {
      inicioVisto = true;
      if (despues) irA(despues);
      else ponerFase(0, 'lectura');
    });
  }

  /** La batalla actual ha terminado: animación de fin y a seguir leyendo. */
  /** El juego ha terminado: se queda la pantalla de «superada» hasta que la protagonista pulsa «Continuar». */
  function terminar() {
    if (fase !== 'juego' || escena === 0) return;
    ponerFase(escena, 'victoria');
  }
  /** De la pantalla de «superada» a la animación de fin y, después, a seguir leyendo. */
  function continuar() {
    if (fase !== 'victoria' || escena === 0) return;
    const b = escena;
    ponerFase(b, 'final');
    cine.reproducir(batallas[b].fin, () => ponerFase(b, 'lectura'));
  }

  function pintarJugadores() {
    const lista = [...jugadores.values()];
    $('jugadores').innerHTML =
      lista.map((j) => `<li title="${j.via ? escapar(textoMetrica(j)) : ''}">${j.rol === 'protagonista' ? '⭐' : j.rol === 'master' ? '🎩' : j.rol ? '🤝' : '…'} ${escapar(j.nombre)}` +
        `${j.via ? ` <small class="via">${TEXTO_VIA[j.via].split(' ')[0]}</small>` : ''}</li>`).join('') ||
      '<li class="tenue">Nadie conectado aún</li>';
    $('cuantos').textContent = lista.length === 1 ? '1 jugador' : `${lista.length} jugadores`;
    marcar('chkAccion', !!protagonista());
    pintarReglas();
  }

  // ---- Métricas de conexión: cómo ha entrado cada móvil (se guardan las últimas en la tele) ----
  type Metrica = { t: number; via: Via; ms: number; fallos: number };
  const textoMetrica = (j: { via?: Via; ms?: number; fallos?: number }) =>
    `${TEXTO_VIA[j.via!]} · ${((j.ms ?? 0) / 1000).toFixed(1)} s` + (j.fallos ? ` · ${j.fallos} fallo(s) antes` : '');
  const leerMetricas = (): Metrica[] => { try { return JSON.parse(leer('metricasConexion') || '[]') as Metrica[]; } catch { return []; } };
  function apuntarMetrica(j: JugadorTele) {
    const lista = [...leerMetricas(), { t: Date.now(), via: j.via!, ms: j.ms!, fallos: j.fallos! }].slice(-100);
    guardar('metricasConexion', JSON.stringify(lista));
    console.info(`[conexión] ${j.nombre}: ${textoMetrica(j)}`);
    pintarMetricas();
  }
  function pintarMetricas() {
    const lista = leerMetricas();
    if (!lista.length) { $('metricas').textContent = ''; return; }
    const cuenta = (v: Via) => lista.filter((x) => x.via === v).length;
    const media = lista.reduce((a, x) => a + x.ms, 0) / lista.length / 1000;
    const conFallos = lista.filter((x) => x.fallos > 0).length;
    $('metricas').textContent = `Últimas ${lista.length} entradas: ${cuenta('directa')} directas, ${cuenta('turn')} por TURN, ` +
      `${cuenta('relevo')} por internet · tardan ${media.toFixed(1)} s de media · ${conFallos} con algún fallo antes` +
      ` · relevo: ${relevo?.conectados() ?? 0} servidor(es) listos`;
  }
  setTimeout(pintarMetricas, 3000);

  // ---- Checks antes de empezar: cámaras, luces, sonido y acción ----
  let sonidoListo = false;
  const notas: Record<string, number[]> = { chkCamaras: [523, 659], chkLuces: [587, 784], chkSonido: [659, 880], chkAccion: [698, 1047] };
  function marcar(id: string, ok: boolean) {
    const li = $(id);
    if (li.classList.contains('ok') === ok) return;
    li.classList.toggle('ok', ok);
    li.classList.toggle('nuevo', ok);
    const todos = ['chkCamaras', 'chkLuces', 'chkSonido', 'chkAccion'].every((x) => $(x).classList.contains('ok'));
    $('todoListo').hidden = !todos;
    if (ok && sonidoListo) pitido(todos ? [523, 659, 784, 1047] : notas[id], todos ? 0.14 : 0.1);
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
    activarSonido(); // el sonido de los vídeos también necesita un primer toque
    if (!sonidoListo) { sonidoListo = true; marcar('chkSonido', true); }
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  };
  addEventListener('pointerdown', pantallaCompleta);
  addEventListener('keydown', (e) => { if (e.key !== 'Escape') pantallaCompleta(); });
  document.addEventListener('fullscreenchange', () => {
    $('btnPantalla').hidden = !!document.fullscreenElement;
    marcar('chkCamaras', !!document.fullscreenElement);
  });
  let reposo: ReturnType<typeof setTimeout> | undefined;
  addEventListener('pointermove', () => {
    document.body.classList.remove('sin-cursor');
    clearTimeout(reposo);
    reposo = setTimeout(() => document.body.classList.add('sin-cursor'), 2500);
  });

  // Saltar la animación desde la tele (espacio o Intro).
  // En las reglas, Intro en la tele empieza el juego sin esperar a los móviles.
  addEventListener('keydown', (e) => {
    if (cine.activa && (e.key === ' ' || e.key === 'Enter')) cine.saltar();
    else if (fase === 'reglas' && e.key === 'Enter') jugar();
    else if (fase === 'victoria' && e.key === 'Enter') continuar();
  });

  // ---- Ajustes de sonido (⚙️ en la tele, o desde el móvil de la protagonista o del máster) ----
  // «Salir al menú principal» deja la batalla a medias para poder ir a otra sin terminarla.
  const panelAjustes = montarPanelAjustes($('ajustesTele'), { sonido: true, cambiar: cambiarAjustes, siguiente: siguienteCancion, salirAlMenu: () => irA(0) });
  $('btnAjustesTele').addEventListener('click', () => { $('ajustesTele').hidden = !$('ajustesTele').hidden; });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') $('ajustesTele').hidden = true;
    // M: silenciar o volver a sonar (solo si no se está escribiendo).
    if (e.key.toLowerCase() === 'm' && !(e.target instanceof HTMLInputElement && e.target.type !== 'range' && e.target.type !== 'checkbox'))
      cambiarAjustes({ silencio: !ajustesSonido().silencio });
  });
  siCambiaLeyendo(ponerMusica);
  siCambianAjustes((a) => {
    panelAjustes.pintar(a);
    ($('cineVideo') as HTMLVideoElement).volume = volumenEfectos();
    for (const j of jugadores.values()) enviarTele(j, { t: 'sonido', a });
  });

  pintarJugadores();
  ponerFase(0, 'menu');
  if (inicial) irA(inicial);

  let antes = performance.now();
  const bucle = (ahora: number) => {
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    if (fase === 'juego') juegos[escena]?.frame(dt);
    requestAnimationFrame(bucle);
  };
  requestAnimationFrame(bucle);
}

const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
