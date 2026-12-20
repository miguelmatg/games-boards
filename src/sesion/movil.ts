import { Peer, type DataConnection } from 'peerjs';
import { montarPanelAjustes } from './ajustes.ts';
import { ponerVibracion, vibracionActiva, vibrar } from './vibrar.ts';
import { findBattle } from '../battles.ts';
import { montarMandoEscape } from '../escape/movil.ts';
import type { MensajeTele as MsgEscape } from '../escape/tipos.ts';
import { montarMandoLluvia } from '../lluvia/movil.ts';
import type { MensajeTele as MsgLluvia } from '../lluvia/tipos.ts';
import { montarMandoJuntos } from '../juntos/movil.ts';
import type { MensajeTele as MsgJuntos } from '../juntos/tipos.ts';
import { montarMandoClicker } from '../clicker/movil.ts';
import { efectos, ponerSonidoMovil, sonidoMovilActivo } from '../clicker/efectos.ts';
import type { MensajeTele as MsgClicker } from '../clicker/tipos.ts';
import { abrirEscaner } from './escaner.ts';
import { iconoRol } from './iconos.ts';
import { reglasJuego } from './reglas.ts';
import { ESPERA_CONEXION_MS, esRol, idTele, LATIDO_MS, limpiarCodigo, opcionesPeer, type Escena, type Fase, type MsgMovil, type MsgTele, type Rol } from './protocolo.ts';

// El móvil: se une a la sesión de la tele y muestra el mando de la escena en la que esté la tele.
// Si se ha abierto desde el QR de una batalla (`quiere`) y es la protagonista, la tele va allí.

const $ = (id: string) => document.getElementById(id)!;
const leer = (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

export function iniciarMovil(quiere?: Escena) {
  $('movil').hidden = false;
  // Sin zoom: Safari de iPhone no hace caso a user-scalable=no. El doble toque lo quita
  // touch-action: manipulation (en el CSS) sin frenar los toques rápidos; aquí, el pellizco.
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  let conn: DataConnection | undefined, escena: Escena | undefined, fase: Fase = 'menu', fuera = false;
  /** undefined: aún no sabemos; null: tiene que elegir. */
  /** Pantalla de reglas: cuántos han pulsado «Jugar», de cuántos, y si este móvil ya lo ha hecho. */
  let listos = { n: 0, total: 0, yo: false };
  let rol: Rol | null | undefined, protagonista: string | null = null, master: string | null = null, eligiendo = false, miNombre = '';
  const enviar = (m: MsgMovil) => conn?.open && conn.send(m);
  const escape = montarMandoEscape((m) => enviar({ t: 'juego', m }), () => enviar({ t: 'terminar' }));
  const lluvia = montarMandoLluvia((m) => enviar({ t: 'juego', m }));
  const juntos = montarMandoJuntos((m) => enviar({ t: 'juego', m }), () => conn?.peerConnection);
  const clicker = montarMandoClicker((m) => enviar({ t: 'juego', m }), () => conn?.peerConnection);
  // ⚙️ Ajustes: la vibración de este móvil y, para la protagonista y el máster, el sonido de la tele.
  const panelAjustes = montarPanelAjustes($('ajustesMovil'), {
    sonido: false,
    vibracion: { activa: vibracionActiva(), cambiar: (v) => { ponerVibracion(v); vibrar(40); } },
    sonidosMovil: { activa: sonidoMovilActivo(), cambiar: (v) => { ponerSonidoMovil(v); if (v) efectos.compra(); } },
    cambiar: (a) => enviar({ t: 'sonido', a }),
    siguiente: () => enviar({ t: 'siguiente' }),
    salirAlMenu: () => enviar({ t: 'ir', b: 0 }),
  });
  /** «Salir al menú principal»: solo quien lleva la tele (protagonista y máster) y fuera del menú. */
  const pintarMenuAjustes = () => panelAjustes.menu((rol === 'protagonista' || rol === 'master') && fase !== 'menu');
  $('btnAjustesMovil').addEventListener('click', () => { $('ajustesMovil').hidden = !$('ajustesMovil').hidden; });

  // Un id fijo por móvil, para que la tele lo reconozca si vuelve a entrar.
  let id = leer('jugadorId');
  if (!id) guardar('jugadorId', (id = Math.random().toString(36).slice(2, 12)));

  // El código de la tele llega en su QR (?sala=…); el móvil lo recuerda para los QR del cómic.
  const deUrl = limpiarCodigo(new URLSearchParams(location.search).get('sala'));
  if (deUrl) guardar('sala', deUrl);
  let sala = limpiarCodigo(leer('sala'));

  const nombre = $('nombre') as HTMLInputElement, codigo = $('codigo') as HTMLInputElement;
  nombre.value = leer('nombre');
  // El código se escribe en 6 casillas: un solo campo (para poder pegarlo) pintado encima de ellas.
  const casillas = [...document.querySelectorAll<HTMLElement>('.codigoCajas span')];
  const pintarCodigo = () => {
    codigo.value = codigo.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const v = codigo.value, activo = document.activeElement === codigo;
    casillas.forEach((c, i) => {
      c.textContent = v[i] ?? '';
      c.classList.toggle('llena', !!v[i]);
      c.classList.toggle('actual', activo && i === Math.min(v.length, 5));
    });
    document.querySelector('.codigoCajas')!.classList.toggle('mal', v.length === 6 && !limpiarCodigo(v));
  };
  codigo.value = sala;
  for (const ev of ['input', 'focus', 'blur']) codigo.addEventListener(ev, pintarCodigo);
  pintarCodigo();
  $('btnEscanearTele').onclick = () => abrirEscaner(null, (c) => {
    codigo.value = c;
    pintarCodigo();
    // Con nombre y código, entra solo.
    if (nombre.value.trim()) $('btnUnirme').click();
    else nombre.focus();
  });
  $('btnUnirme').onclick = () => {
    const n = nombre.value.trim(), c = limpiarCodigo(codigo.value);
    if (!n) return nombre.focus();
    if (!c) return codigo.focus();
    guardar('nombre', n);
    guardar('sala', (sala = c));
    unirse(n);
  };
  $('cambiarNombre').onclick = () => { sessionStorage.setItem('editar', '1'); location.reload(); };
  // Si ya se unió alguna vez y sabe a qué tele, entra solo: basta con escanear.
  const editar = sessionStorage.getItem('editar');
  sessionStorage.removeItem('editar');
  if (nombre.value && sala && !editar) unirse(nombre.value);
  else {
    $('entrar').hidden = false;
    // Con el código ya puesto, solo hace falta el nombre (y al revés).
    (nombre.value && !sala ? codigo : nombre).focus();
  }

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
    // Intentos seguidos sin llegar a abrir: si la tele existe pero no hay manera de unir las dos
    // redes (pasa con datos móviles), se le dice al jugador qué hacer en vez de esperar sin más.
    let fallos = 0;
    /** Olvida el intento en curso sin contarlo como fallo (la tele no existe: ya lo dice sinTele). */
    let olvidarIntento = () => {};
    const sinCamino = () => fallos >= 2
      ? 'No consigo llegar a la tele desde esta red. Suele pasar con los <b>datos móviles</b>: ' +
        'conecta el móvil a la <b>misma wifi que la tele</b> y entrará enseguida. Sigo intentándolo…'
      : 'Conectando con la tele… (está tardando, sigo intentándolo)';
    const conectar = () => {
      if (peer.destroyed) return;
      if (peer.disconnected) peer.reconnect();
      const c = peer.connect(idTele(sala), { reliable: true });
      // Si la conexión no se abre a tiempo (o falla), se cierra y se vuelve a probar. Antes se
      // quedaba esperando para siempre en «Conectando con la tele…».
      let abierta = false;
      const fallo = () => {
        if (abierta || peer.destroyed) return;
        abierta = true; // que no cuente dos veces el mismo intento
        clearTimeout(limite);
        c.close();
        fallos++;
        reintentar(sinCamino());
      };
      const limite = setTimeout(fallo, ESPERA_CONEXION_MS);
      olvidarIntento = () => { if (!abierta) { abierta = true; clearTimeout(limite); c.close(); } };
      c.on('error', fallo);
      c.on('close', fallo);
      c.on('open', () => {
        abierta = true;
        clearTimeout(limite);
        fallos = 0;
        conn = c;
        const r = leer('rol');
        enviar({ t: 'hola', id, n, quiere, r: esRol(r) ? r : undefined });
        quiere = undefined; // la petición de ir a la batalla solo se hace una vez
      });
      const latido = setInterval(() => (conn === c && c.open ? c.send({ t: 'latido' }) : undefined), LATIDO_MS);
      c.on('close', () => clearInterval(latido));
      c.on('data', (d) => recibir(d as MsgTele));
      c.on('close', () => { if (conn === c && !fuera) reintentar('Se ha perdido la conexión con la tele. Reconectando…'); });
    };
    const sinTele = () => {
      const b = quiere ? findBattle(quiere) : undefined;
      return `No encuentro la tele con el código <b>${sala}</b>. Abre ${location.host}${import.meta.env.BASE_URL} en la tele ` +
        `y escanea su QR, o toca «Cambiar de nombre o de tele». Reintentando…` +
        (b ? `<br><br>Si hoy no hay tele, seguid leyendo en la página ${b.continuePage}.` : '');
    };
    peer.on('open', conectar);
    peer.on('error', (e) => {
      olvidarIntento();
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
      lluvia.rol(rol);
      juntos.rol(rol);
      clicker.rol(rol);
      // El sonido de la tele lo llevan la protagonista y el máster.
      panelAjustes.sonido(rol === 'protagonista' || rol === 'master');
    }
    if (m.t === 'sonido') { panelAjustes.pintar(m.a); return; }
    if (m.t === 'listos') { listos = { n: m.n, total: m.total, yo: m.yo }; pintarJugar(); return; }
    if (m.t === 'protagonista') { protagonista = m.n; master = m.master ?? null; }
    if (m.t === 'escena') {
      if (escena !== m.b || fase !== m.f) { vibrar(60); listos = { n: 0, total: 0, yo: false }; }
      escena = m.b; fase = m.f;
    }
    if (m.t === 'rol' || m.t === 'escena') pintarMenuAjustes();
    if (m.t !== 'juego') pintarVista();
    if (m.t === 'juego' && escena === 1 && fase === 'juego') escape.recibir(m.m as MsgEscape);
    if (m.t === 'juego' && escena === 2 && fase === 'juego') lluvia.recibir(m.m as MsgLluvia);
    if (m.t === 'juego' && escena === 3 && fase === 'juego') juntos.recibir(m.m as MsgJuntos);
    if (m.t === 'juego' && escena === 4) clicker.recibir(m.m as MsgClicker);
  }

  /** Elegir rol si hace falta; si no, la pantalla de la escena. */
  function pintarVista() {
    if (rol === undefined || escena === undefined) return;
    const elige = rol === null || eligiendo;
    $('rolElegir').hidden = !elige;
    if (elige) {
      $('mandoEscape').hidden = true;
      $('mandoLluvia').hidden = true;
      $('mandoJuntos').hidden = true;
      $('mandoClicker').hidden = true;
      $('espera').hidden = true;
      const ocupado = protagonista !== null && rol !== 'protagonista';
      const btn = $('btnProta') as HTMLButtonElement;
      btn.disabled = ocupado;
      $('protaNota').textContent = ocupado ? `Ya lo es ${protagonista}` : 'Mueve a María y decide a qué batalla va la tele';
      const masterOcupado = master !== null && rol !== 'master';
      ($('btnMaster') as HTMLButtonElement).disabled = masterOcupado;
      $('masterNota').textContent = masterOcupado ? `Ya lo es ${master}` : 'Quien organiza: ve las soluciones, da las pistas y lo controla todo';
      $('rolSaludo').textContent = `Hola, ${miNombre}. ¿Qué quieres ser?`;
      return;
    }
    mostrar(escena, fase);
  }

  $('btnProta').onclick = () => enviar({ t: 'elegir', r: 'protagonista' });
  $('btnAyudante').onclick = () => enviar({ t: 'elegir', r: 'ayudante' });
  $('btnMaster').onclick = () => enviar({ t: 'elegir', r: 'master' });
  $('cambiarRol').onclick = () => { eligiendo = true; pintarVista(); };

  function esperar(html: string) {
    $('rolElegir').hidden = true;
    $('mandoEscape').hidden = true;
    $('mandoLluvia').hidden = true;
    $('mandoJuntos').hidden = true;
    $('mandoClicker').hidden = true;
    $('espera').hidden = false;
    $('esperaRol').textContent = '⏳';
    $('esperaTexto').innerHTML = html;
    $('elegirBatalla').hidden = true;
    $('accionesProta').hidden = true;
    $('misReglas').hidden = $('btnJugar').hidden = $('btnJugarYa').hidden = $('btnContinuar').hidden = true;
  }

  function mostrar(b: Escena, f: Fase) {
    document.body.style.setProperty('--sala', '#ffe66d');
    const master = rol === 'master';
    // El máster tiene su panel en el escape room; en las demás batallas, los botones de la tele.
    const mando = f === 'juego' && (b === 1 || ((b === 2 || b === 3 || b === 4) && !master));
    $('mandoEscape').hidden = !(mando && b === 1);
    $('mandoLluvia').hidden = !(mando && b === 2);
    $('mandoJuntos').hidden = !(mando && b === 3);
    $('mandoClicker').hidden = !(mando && b === 4);
    $('espera').hidden = mando;
    if (mando) return;
    const soyProta = rol === 'protagonista' || master;
    const quien = protagonista ?? 'la protagonista';
    const pagina = b ? findBattle(b)?.continuePage : undefined;
    $('esperaRol').innerHTML = master ? `${iconoRol('master')} Eres el máster` : rol === 'protagonista'
      ? `${iconoRol('protagonista')} Eres la protagonista` : `${iconoRol('ayudante')} Eres ayudante`;
    const textos: Record<Fase, string> = {
      menu: soyProta
        ? 'Cuando estéis todos, pulsa «Empezar el cómic».'
        : `Ya estás conectado. Esperad a que ${quien} empiece el cómic.`,
      inicio: '🎬 ¡Mirad la tele!',
      presentacion: '🎬 ¡Mirad la tele! Empieza la batalla.',
      final: '🎬 ¡Mirad la tele!',
      lectura: (pagina ? `📖 Seguid leyendo en la página ${pagina}.` : '📖 ¡Abrid el cómic y empezad a leer!') +
        (soyProta ? '<br>Cuando lleguéis a un QR, escanéalo con el botón.' : `<br>Cuando lleguéis a un QR, ${quien} lo escanea.`),
      reglas: '📺 Mirad las reglas en la tele. Esto es lo que te toca:',
      victoria: soyProta ? '🎉 ¡Batalla superada! Cuando estéis listos, pulsa «Continuar».' : '🎉 ¡Batalla superada! Esperad a que la protagonista continúe.',
      juego: master ? `Batalla ${b} en marcha.` : `La batalla ${b} llega pronto.`,
    };
    $('esperaTexto').innerHTML = textos[f];
    // Reglas: lo que hace este rol y el botón «Jugar», que tienen que pulsar todos.
    const reglas = f === 'reglas' ? reglasJuego[b as 1 | 2 | 3 | 4] : undefined;
    $('misReglas').hidden = !reglas;
    if (reglas) {
      const mias = master ? [reglas.master] : rol === 'protagonista' ? reglas.protagonista : reglas.ayudantes;
      $('misReglas').innerHTML = mias.map((x) => `<li>${x}</li>`).join('');
    }
    $('btnJugar').hidden = f !== 'reglas';
    $('btnJugarYa').hidden = !(f === 'reglas' && master);
    $('btnContinuar').hidden = !(f === 'victoria' && soyProta);
    pintarJugar();
    const animacion = f === 'inicio' || f === 'presentacion' || f === 'final';
    $('accionesProta').hidden = !soyProta || f === 'reglas';
    $('btnEmpezarComic').hidden = f !== 'menu';
    $('btnEscanear').hidden = !(f === 'menu' || f === 'lectura');
    $('btnSaltar').hidden = !animacion;
    $('btnTerminar').hidden = f !== 'juego';
    $('btnTerminar').textContent = master ? '✔ Terminar batalla' : '✔ Terminar batalla (prueba)';
    $('elegirBatalla').hidden = !soyProta || animacion || f === 'reglas';
  }

  /** «Jugar (n/n)»: al pulsarlo se queda esperando al resto. */
  function pintarJugar() {
    const btn = $('btnJugar') as HTMLButtonElement;
    const cuenta = listos.total ? ` (${listos.n}/${listos.total})` : '';
    btn.disabled = listos.yo;
    btn.textContent = listos.yo ? `✅ ¡Listo! Esperando al resto${cuenta}` : `▶ Jugar${cuenta}`;
  }
  $('btnJugar').onclick = () => { enviar({ t: 'listo' }); vibrar(40); };
  $('btnJugarYa').onclick = () => enviar({ t: 'jugarYa' });
  $('btnContinuar').onclick = () => { enviar({ t: 'continuar' }); vibrar(40); };

  $('btnEmpezarComic').onclick = () => enviar({ t: 'empezar' });
  $('btnSaltar').onclick = () => enviar({ t: 'saltar' });
  $('btnTerminar').onclick = () => enviar({ t: 'terminar' });
  $('btnEscanear').onclick = () => abrirEscaner((b) => enviar({ t: 'ir', b }), (c) => {
    // Ha escaneado el QR de otra tele: se cambia a esa.
    guardar('sala', c);
    location.href = `${import.meta.env.BASE_URL}?jugar`;
  });

  // La protagonista también puede elegir a mano a dónde va la tele.
  document.querySelectorAll<HTMLButtonElement>('#elegirBatalla [data-b]').forEach((btn) =>
    (btn.onclick = () => enviar({ t: 'ir', b: Number(btn.dataset.b) as Escena })),
  );
}
