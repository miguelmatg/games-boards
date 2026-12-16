import { Peer, type DataConnection } from 'peerjs';
import QRCode from 'qrcode';
import { dibujar } from './dibujo.ts';
import { Motor } from './motor.ts';
import { opcionesPeer } from './red.ts';
import { seguimientoLucas } from './personajes.ts';
import { COLORES, type MensajeMovil, type MensajeTele, type Rol } from './tipos.ts';

// La tele (o el portátil) es la anfitriona: simula el juego, pinta la escena y crea la sala
// PeerJS a la que se unen los móviles con el QR. El primero que entra es María.

interface Jugador {
  conn: DataConnection;
  nombre: string;
  rol: Rol;
}

const $ = (id: string) => document.getElementById(id)!;

export interface OpcionesTele {
  /**
   * Nombre fijo de la sala. Con él, los móviles entran solos escaneando la dirección de la
   * página (el QR impreso del cómic), sin código de sala. Sin él, se crea una sala al azar.
   */
  salaFija?: string;
  /** Texto que se muestra al ganar. */
  textoFinal?: string;
}

export function iniciarTele(op: OpcionesTele = {}) {
  $('tele').hidden = false;
  const lienzo = $('lienzo') as HTMLCanvasElement;
  const m = new Motor();
  m.textoFinal = op.textoFinal ?? '';
  const jugadores = new Map<string, Jugador>();
  let depurar = false;

  const enviar = (j: Jugador, msg: MensajeTele) => j.conn.open && j.conn.send(msg);

  const pintarPanel = () => {
    $('jugadores').innerHTML =
      [...jugadores.values()].map((j) => `<li>${j.rol === 'maria' ? '⭐' : '🤝'} ${escapar(j.nombre)}</li>`).join('') ||
      '<li class="tenue">Nadie conectado aún</li>';
    $('panel').classList.toggle('grande', m.fase !== 'juego');
    ($('btnEmpezar') as HTMLButtonElement).hidden = m.fase === 'juego';
  };

  // ---- Sala PeerJS + QR ----
  // Con sala fija, el QR es la propia dirección de la página: la misma que va impresa en el cómic.
  const id = op.salaFija ?? 'comic-escape-' + Math.random().toString(36).slice(2, 8);
  const url = op.salaFija ? `${location.origin}${location.pathname}` : `${location.origin}${location.pathname}?sala=${id}`;
  QRCode.toDataURL(url, { margin: 2, scale: 8 }).then((src) => ($('qr').innerHTML = `<img alt="QR para unirse" src="${src}">`));
  $('url').textContent = url;
  if (['localhost', '127.0.0.1'].includes(location.hostname))
    $('aviso').textContent = '⚠️ Abierto como localhost: el móvil no podrá entrar. Abre la IP del PC.';

  const crearSala = () => {
    const peer = new Peer(id, opcionesPeer());
    peer.on('open', () => ($('estado').textContent = 'Sala lista ✅'));
    peer.on('disconnected', () => !peer.destroyed && peer.reconnect());
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id') {
        // Otra tele tiene la sala, o esta misma se acaba de recargar y la antigua aún no ha caducado.
        $('estado').textContent = 'La sala está ocupada (¿otra tele abierta?). Reintentando…';
        peer.destroy();
        setTimeout(crearSala, 4000);
      } else $('estado').textContent = 'Error PeerJS: ' + e.type;
    });
    peer.on('connection', atender);
  };
  crearSala();

  function atender(conn: DataConnection) {
    conn.on('open', () => {
      const hayMaria = [...jugadores.values()].some((j) => j.rol === 'maria');
      const j: Jugador = { conn, nombre: '…', rol: hayMaria ? 'ayudante' : 'maria' };
      jugadores.set(conn.peer, j);
      enviar(j, { t: 'rol', r: j.rol });
      pintarPanel();
    });
    conn.on('data', (d) => recibir(conn.peer, d as MensajeMovil));
    conn.on('close', () => salir(conn.peer));
    conn.on('error', () => salir(conn.peer));
  }

  function salir(pid: string) {
    const j = jugadores.get(pid);
    if (!j) return;
    jugadores.delete(pid);
    if (j.rol === 'maria') {
      m.entrada = { x: 0, y: 0 };
      const siguiente = jugadores.values().next().value;
      if (siguiente) {
        siguiente.rol = 'maria';
        enviar(siguiente, { t: 'rol', r: 'maria' });
      }
    }
    pintarPanel();
  }

  function recibir(pid: string, msg: MensajeMovil) {
    const j = jugadores.get(pid);
    if (!j) return;
    if (msg.t === 'hola') {
      j.nombre = String(msg.n || 'Anónimo').slice(0, 14);
      // Quien entra llamándose María es la protagonista, aunque otro haya entrado antes.
      if (esMaria(j.nombre) && j.rol !== 'maria') {
        for (const otro of jugadores.values())
          if (otro.rol === 'maria') { otro.rol = 'ayudante'; enviar(otro, { t: 'rol', r: 'ayudante' }); }
        j.rol = 'maria';
        enviar(j, { t: 'rol', r: 'maria' });
      }
      // El estado solo se manda cuando cambia: al que llega se le manda ya.
      enviar(j, { t: 'estado', e: m.estadoMovil() });
      pintarPanel();
      return;
    }
    // Por ahora solo María mueve y toca. Las ayudas de los demás están por decidir.
    if (j.rol !== 'maria') return;
    if (msg.t === 'mover') m.entrada = { x: limitar(msg.x), y: limitar(msg.y) };
    if (msg.t === 'usar') m.usar();
    if (msg.t === 'resolver') m.resolver();
    if (msg.t === 'empezar') m.empezar();
    pintarPanel();
  }

  $('btnEmpezar').onclick = () => {
    m.empezar();
    pintarPanel();
  };

  // ---- Teclado para probar sin móvil ----
  const teclas = new Set<string>();
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    teclas.add(k);
    if (k === 'e' || k === 'enter') m.usar();
    if (k === 'r') m.resolver();
    if (k === 'd' && e.shiftKey) depurar = !depurar;
    if (k === 't') {
      const t = $('ajustes');
      t.hidden = !t.hidden;
    }
    if (['1', '2', '3', '4'].includes(k)) m.saltarA(COLORES[Number(k) - 1]);
    if (m.fase !== 'juego' && k === ' ') m.empezar();
    pintarPanel();
  });
  addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
  addEventListener('blur', () => teclas.clear());
  const ejeTeclado = () => {
    const x = (teclas.has('arrowright') || teclas.has('d') ? 1 : 0) - (teclas.has('arrowleft') || teclas.has('a') ? 1 : 0);
    const y = (teclas.has('arrowup') || teclas.has('w') ? 1 : 0) - (teclas.has('arrowdown') || teclas.has('s') ? 1 : 0);
    return { x, y };
  };

  montarAjustes();
  pintarPanel();

  // ---- Bucle: simular, pintar y mandar el estado a los móviles ----
  let antes = performance.now(), envio = 0, ultimoEstado = '', usaTeclado = false;
  const bucle = (ahora: number) => {
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    const tk = ejeTeclado();
    if (tk.x || tk.y) { m.entrada = tk; usaTeclado = true; }
    else if (usaTeclado) { m.entrada = { x: 0, y: 0 }; usaTeclado = false; }
    m.actualizar(dt);
    dibujar(lienzo, m, { depurar });
    envio += dt;
    if (envio > 0.1) {
      envio = 0;
      const e = m.estadoMovil(), json = JSON.stringify(e);
      if (json !== ultimoEstado) {
        ultimoEstado = json;
        for (const j of jugadores.values()) enviar(j, { t: 'estado', e });
      }
      if (m.fase === 'victoria') pintarPanel();
    }
    requestAnimationFrame(bucle);
  };
  requestAnimationFrame(bucle);
}

/** Deslizadores para ajustar en vivo cómo sigue Lucas (tecla T). */
function montarAjustes() {
  const caja = $('ajustes');
  const rangos: [keyof typeof seguimientoLucas, string, number, number, number][] = [
    ['retardo', 'Retardo (s)', 0, 1.5, 0.05],
    ['distancia', 'Distancia (m)', 0.4, 3, 0.1],
    ['aceleracion', 'Aceleración (m/s²)', 1, 30, 0.5],
    ['velMax', 'Velocidad máx. (m/s)', 1, 8, 0.1],
  ];
  caja.innerHTML = '<b>Lucas sigue a María</b>' + rangos
    .map(([k, txt, min, max, paso]) =>
      `<label>${txt} <output id="v-${k}">${seguimientoLucas[k]}</output>` +
      `<input type="range" data-k="${k}" min="${min}" max="${max}" step="${paso}" value="${seguimientoLucas[k]}"></label>`)
    .join('');
  caja.querySelectorAll<HTMLInputElement>('input').forEach((inp) =>
    inp.addEventListener('input', () => {
      const k = inp.dataset.k as keyof typeof seguimientoLucas;
      seguimientoLucas[k] = Number(inp.value);
      $(`v-${k}`).textContent = inp.value;
    }),
  );
}

const esMaria = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase() === 'maria';
const limitar = (v: unknown) => Math.max(-1, Math.min(1, Number(v) || 0));
const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
