import { Peer, type DataConnection } from 'peerjs';
import { opcionesPeer } from './red.ts';
import { COLORES, type EstadoMovil, type MensajeMovil, type MensajeTele, type Rol } from './tipos.ts';

// El móvil es el mando: joystick para mover a María y botón de usar. Los ayudantes de momento
// solo ven el estado; sus ayudas están por decidir.

const $ = (id: string) => document.getElementById(id)!;
const COLOR_FICHA = { roja: '#e63946', azul: '#2a7de1', verde: '#2bb673', amarilla: '#f4c430' } as const;

export function iniciarMovil(sala: string) {
  $('movil').hidden = false;
  let conn: DataConnection | undefined, rol: Rol | undefined;
  const enviar = (m: MensajeMovil) => conn?.open && conn.send(m);
  const vibrar = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* sin vibración */ } };
  const nombre = $('nombre') as HTMLInputElement;
  try { nombre.value = localStorage.getItem('nombre') ?? ''; } catch { /* sin almacenamiento */ }

  $('btnUnirme').onclick = () => {
    const n = nombre.value.trim() || 'Anónimo';
    try { localStorage.setItem('nombre', n); } catch { /* sin almacenamiento */ }
    ($('btnUnirme') as HTMLButtonElement).disabled = true;
    $('estadoMovil').textContent = 'Conectando…';
    const peer = new Peer(opcionesPeer());
    // Si la tele aún no ha abierto la partida, o se recarga, el móvil vuelve a entrar solo.
    let reintento: ReturnType<typeof setTimeout> | undefined;
    const reintentar = (texto: string) => {
      $('estadoMovil').textContent = texto;
      $('rotulo').innerHTML = `⏳ Esperando a la tele<small>${texto}</small>`;
      clearTimeout(reintento);
      reintento = setTimeout(conectar, 3000);
    };
    const conectar = () => {
      if (peer.destroyed) return;
      if (peer.disconnected) peer.reconnect();
      const c = peer.connect(sala, { reliable: true });
      c.on('open', () => { conn = c; enviar({ t: 'hola', n }); $('entrar').hidden = true; });
      c.on('data', (d) => recibir(d as MensajeTele));
      c.on('close', () => { if (conn === c) reintentar('Se ha perdido la conexión. Reconectando…'); });
    };
    peer.on('open', conectar);
    peer.on('error', (e) => {
      if (e.type === 'peer-unavailable') return reintentar('La partida aún no está abierta en la tele. Reintentando…');
      if (e.type === 'network' || e.type === 'disconnected' || e.type === 'server-error') return reintentar('Sin conexión. Reintentando…');
      ($('btnUnirme') as HTMLButtonElement).disabled = false;
      $('estadoMovil').textContent = 'Error: ' + e.type;
    });
  };

  function recibir(m: MensajeTele) {
    if (m.t === 'rol') {
      rol = m.r;
      vibrar(80);
      $('mandoMaria').hidden = rol !== 'maria';
      $('mandoAyuda').hidden = rol !== 'ayudante';
      if (ultimo) pintar(ultimo);
    }
    if (m.t === 'estado') pintar((ultimo = m.e));
  }

  let ultimaSala = '', ultimo: EstadoMovil | undefined;
  function pintar(e: EstadoMovil) {
    document.body.style.setProperty('--sala', e.color);
    $('rotulo').innerHTML = `${rol === 'maria' ? '⭐ Eres María' : '🤝 Ayudante'}<small>${e.salaNombre}</small>`;
    $('fichas').innerHTML = COLORES.map((c) =>
      `<span style="--c:${COLOR_FICHA[c]}" class="${e.fichas.includes(c) ? 'tiene' : ''}"></span>`).join('');
    $('avisoMovil').textContent = e.mensaje;
    const usar = $('btnUsar') as HTMLButtonElement, resolver = $('btnResolver') as HTMLButtonElement;
    usar.disabled = !e.cerca;
    usar.textContent = e.cerca ? `✋ ${e.cerca.nombre}` : '✋ Acércate a algo';
    resolver.hidden = !e.cerca?.resoluble;
    ($('btnEmpezarMovil') as HTMLButtonElement).hidden = !(rol === 'maria' && e.fase !== 'juego');
    if (e.sala !== ultimaSala) { ultimaSala = e.sala; vibrar(60); }
  }

  $('btnUsar').onclick = () => { enviar({ t: 'usar' }); vibrar(20); };
  $('btnResolver').onclick = () => { enviar({ t: 'resolver' }); vibrar(40); };
  $('btnEmpezarMovil').onclick = () => enviar({ t: 'empezar' });
  montarJoystick((x, y) => enviar({ t: 'mover', x, y }));
}

/** Joystick táctil: se toca en cualquier punto de la zona y se arrastra. */
function montarJoystick(alMover: (x: number, y: number) => void) {
  const zona = $('joystick'), mando = $('mandoBola');
  const RADIO = 70;
  let origen: { x: number; y: number } | undefined, ultimo = 0, pendiente: [number, number] = [0, 0];
  const mandar = (x: number, y: number, ya = false) => {
    pendiente = [x, y];
    const ahora = performance.now();
    if (ya || ahora - ultimo > 50) { ultimo = ahora; alMover(...pendiente); }
  };
  zona.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    zona.setPointerCapture(e.pointerId);
    const r = zona.getBoundingClientRect();
    origen = { x: e.clientX, y: e.clientY };
    mando.style.left = `${e.clientX - r.left}px`;
    mando.style.top = `${e.clientY - r.top}px`;
    mando.classList.add('activo');
  });
  zona.addEventListener('pointermove', (e) => {
    if (!origen) return;
    let dx = e.clientX - origen.x, dy = e.clientY - origen.y;
    const d = Math.hypot(dx, dy);
    if (d > RADIO) { dx *= RADIO / d; dy *= RADIO / d; }
    mando.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    // Arriba en la pantalla = hacia el fondo de la sala.
    mandar(dx / RADIO, -dy / RADIO);
  });
  const soltar = () => {
    origen = undefined;
    mando.style.transform = 'translate(-50%, -50%)';
    mando.classList.remove('activo');
    mandar(0, 0, true);
  };
  zona.addEventListener('pointerup', soltar);
  zona.addEventListener('pointercancel', soltar);
}
