import { Peer, type DataConnection } from 'peerjs';
import { findBattle } from '../battles.ts';
import { montarMandoEscape } from '../escape/movil.ts';
import type { MensajeTele as MsgEscape } from '../escape/tipos.ts';
import { opcionesPeer, SALA_TELE, type Escena, type MsgMovil, type MsgTele, type Rol } from './protocolo.ts';

// El móvil: se une a la sesión de la tele y muestra el mando de la escena en la que esté la tele.
// Si se ha abierto desde el QR de una batalla (`quiere`) y es la protagonista, la tele va allí.

const $ = (id: string) => document.getElementById(id)!;
const vibrar = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* sin vibración */ } };
const leer = (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

export function iniciarMovil(quiere?: Escena) {
  $('movil').hidden = false;
  let conn: DataConnection | undefined, escena: Escena | undefined, fuera = false;
  /** undefined: aún no sabemos; null: tiene que elegir. */
  let rol: Rol | null | undefined, protagonista: string | null = null, eligiendo = false, miNombre = '';
  const enviar = (m: MsgMovil) => conn?.open && conn.send(m);
  const escape = montarMandoEscape((m) => enviar({ t: 'juego', m }));

  // Un id fijo por móvil, para que la tele lo reconozca si vuelve a entrar.
  let id = leer('jugadorId');
  if (!id) guardar('jugadorId', (id = Math.random().toString(36).slice(2, 12)));

  const nombre = $('nombre') as HTMLInputElement;
  nombre.value = leer('nombre');
  $('btnUnirme').onclick = () => {
    const n = nombre.value.trim();
    if (!n) return nombre.focus();
    guardar('nombre', n);
    unirse(n);
  };
  $('cambiarNombre').onclick = () => { guardar('nombre', ''); location.reload(); };
  // Si ya se unió alguna vez, entra solo: basta con escanear.
  if (nombre.value) unirse(nombre.value);
  else $('entrar').hidden = false;

  function unirse(n: string) {
    miNombre = n;
    ($('btnUnirme') as HTMLButtonElement).disabled = true;
    $('entrar').hidden = true;
    esperar('Conectando con la tele…');
    const peer = new Peer(opcionesPeer());
    // Si la tele aún no está abierta, o se recarga, el móvil vuelve a entrar solo.
    let reintento: ReturnType<typeof setTimeout> | undefined;
    const reintentar = (texto: string) => {
      esperar(texto);
      clearTimeout(reintento);
      reintento = setTimeout(conectar, 3000);
    };
    const conectar = () => {
      if (peer.destroyed) return;
      if (peer.disconnected) peer.reconnect();
      const c = peer.connect(SALA_TELE, { reliable: true });
      c.on('open', () => {
        conn = c;
        const r = leer('rol');
        enviar({ t: 'hola', id, n, quiere, r: r === 'protagonista' || r === 'ayudante' ? r : undefined });
        quiere = undefined; // la petición de ir a la batalla solo se hace una vez
      });
      c.on('data', (d) => recibir(d as MsgTele));
      c.on('close', () => { if (conn === c && !fuera) reintentar('Se ha perdido la conexión con la tele. Reconectando…'); });
    };
    const sinTele = () => {
      const b = quiere ? findBattle(quiere) : undefined;
      return `No encuentro la tele. Abre ${location.host}${import.meta.env.BASE_URL} en la tele. Reintentando…` +
        (b ? `<br><br>Si hoy no hay tele, seguid leyendo en la página ${b.continuePage}.` : '');
    };
    peer.on('open', conectar);
    peer.on('error', (e) => {
      if (e.type === 'peer-unavailable') return reintentar(sinTele());
      reintentar('Sin conexión. Reintentando…');
    });
  }

  function recibir(m: MsgTele) {
    if (m.t === 'fuera') {
      // Se ha abierto otra pestaña (por ejemplo, al escanear otro QR): esta deja de reconectar.
      fuera = true;
      esperar('Este móvil sigue jugando en la otra pestaña. Puedes cerrar esta.');
      return;
    }
    if (m.t === 'rol') {
      if (rol !== m.r) vibrar(80);
      rol = m.r;
      if (rol) { guardar('rol', rol); eligiendo = false; }
      escape.rol(rol);
    }
    if (m.t === 'protagonista') protagonista = m.n;
    if (m.t === 'escena') { if (escena !== m.b) vibrar(60); escena = m.b; }
    if (m.t !== 'juego') pintarVista();
    if (m.t === 'juego' && escena === 1) escape.recibir(m.m as MsgEscape);
  }

  /** Elegir rol si hace falta; si no, la pantalla de la escena. */
  function pintarVista() {
    if (rol === undefined || escena === undefined) return;
    const elige = rol === null || eligiendo;
    $('rolElegir').hidden = !elige;
    if (elige) {
      $('mandoEscape').hidden = true;
      $('espera').hidden = true;
      const ocupado = protagonista !== null && rol !== 'protagonista';
      const btn = $('btnProta') as HTMLButtonElement;
      btn.disabled = ocupado;
      $('protaNota').textContent = ocupado ? `Ya lo es ${protagonista}` : 'Mueve a María y decide a qué batalla va la tele';
      $('rolSaludo').textContent = `Hola, ${miNombre}. ¿Qué quieres ser?`;
      return;
    }
    mostrar(escena);
  }

  $('btnProta').onclick = () => enviar({ t: 'elegir', r: 'protagonista' });
  $('btnAyudante').onclick = () => enviar({ t: 'elegir', r: 'ayudante' });
  $('cambiarRol').onclick = () => { eligiendo = true; pintarVista(); };

  function esperar(html: string) {
    $('rolElegir').hidden = true;
    $('mandoEscape').hidden = true;
    $('espera').hidden = false;
    $('esperaRol').textContent = '⏳';
    $('esperaTexto').innerHTML = html;
    $('elegirBatalla').hidden = true;
  }

  function mostrar(b: Escena) {
    document.body.style.setProperty('--sala', '#ffe66d');
    $('mandoEscape').hidden = b !== 1;
    $('espera').hidden = b === 1;
    if (b === 1) return;
    const soyProta = rol === 'protagonista';
    $('esperaRol').innerHTML = soyProta ? '⭐ Eres la protagonista' : '🤝 Eres ayudante';
    $('elegirBatalla').hidden = !soyProta;
    if (b === 0)
      $('esperaTexto').innerHTML = soyProta
        ? 'Ya estáis conectados. Cuando el cómic lo diga, escanea su QR y la tele irá sola a la batalla.'
        : `Ya estás conectado. Cuando ${protagonista ?? 'la protagonista'} escanee el QR del cómic, empieza la batalla.`;
    else
      $('esperaTexto').innerHTML = `La batalla ${b} llega pronto.` +
        (findBattle(b) ? `<br>Seguid leyendo en la página ${findBattle(b)!.continuePage}.` : '');
  }

  // La protagonista también puede elegir a mano a dónde va la tele.
  document.querySelectorAll<HTMLButtonElement>('#elegirBatalla [data-b]').forEach((btn) =>
    (btn.onclick = () => enviar({ t: 'ir', b: Number(btn.dataset.b) as Escena })),
  );
}
