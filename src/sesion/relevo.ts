// Plan B de la conexión, sin cuentas ni servidores propios: si el móvil no consigue hablar
// directamente con la tele (pasa con los datos móviles, que ponen a muchos móviles detrás de una
// misma IP), los mensajes van por un «tablón» público de internet (un broker MQTT gratuito, por
// WebSocket seguro en el puerto 443 u otro abierto). Va algo más lento que la conexión directa,
// pero entra siempre que haya internet.
//
// - La tele escucha en todos los brokers a la vez; el móvil prueba uno tras otro hasta que la
//   tele le contesta.
// - El tema (la «dirección» en el tablón) es un resumen del código de la tele y los mensajes van
//   cifrados con una clave sacada del mismo código: quien no tenga el código no ve nada.

/** Lo que tele y móvil necesitan de una conexión: lo cumplen la de PeerJS y la del relevo. */
export interface Canal {
  readonly open: boolean;
  send(d: unknown): void;
  close(): void;
  on(ev: 'data', cb: (d: unknown) => void): unknown;
  on(ev: 'open' | 'close', cb: () => void): unknown;
  on(ev: 'error', cb: (e: unknown) => void): unknown;
  readonly peerConnection?: RTCPeerConnection;
}

/** Cómo ha llegado el móvil a la tele. */
export type Via = 'directa' | 'turn' | 'relevo';

export const TEXTO_VIA: Record<Via, string> = {
  directa: '📶 Conexión directa',
  turn: '🛰️ Por servidor TURN',
  relevo: '🌐 Por internet (relevo)',
};

/** Si la conexión de PeerJS ya abierta va directa o pasa por un servidor TURN. */
export async function viaDirecta(pc: RTCPeerConnection | undefined): Promise<Via> {
  try {
    const st = await pc?.getStats();
    if (!st) return 'directa';
    const par = [...st.values()].find((v) => v.type === 'candidate-pair' && (v.selected || v.nominated) && v.state === 'succeeded');
    const tipo = (id?: string) => (id ? st.get(id)?.candidateType : undefined);
    return par && (tipo(par.localCandidateId) === 'relay' || tipo(par.remoteCandidateId) === 'relay') ? 'turn' : 'directa';
  } catch { return 'directa'; }
}

/** Brokers MQTT públicos y gratuitos con WebSocket seguro. Se pueden cambiar con VITE_RELEVO (separados por comas). */
export function brokers(): string[] {
  const propios = String(import.meta.env.VITE_RELEVO ?? '').split(',').map((u) => u.trim()).filter(Boolean);
  return propios.length ? propios : [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://test.mosquitto.org:8081/mqtt',
  ];
}

/** El relevo necesita WebCrypto (solo en https o localhost). */
export const hayRelevo = () => typeof WebSocket !== 'undefined' && !!globalThis.crypto?.subtle;

// ---------------------------------------------------------------------------------------------
// Cliente MQTT 3.1.1 mínimo: conectar, suscribirse y publicar con QoS 0.

const txt = new TextEncoder(), detxt = new TextDecoder();
type Bytes = Uint8Array<ArrayBuffer>;

function largo(n: number) {
  const b: number[] = [];
  do {
    let x = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) x |= 128;
    b.push(x);
  } while (n > 0);
  return b;
}
const cadena = (s: string) => { const b = txt.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const paquete = (tipo: number, cuerpo: ArrayLike<number>) => {
  const l = largo(cuerpo.length), p = new Uint8Array(1 + l.length + cuerpo.length);
  p[0] = tipo; p.set(l, 1); p.set(cuerpo, 1 + l.length);
  return p;
};

class Mqtt {
  private ws: WebSocket;
  private resto: Bytes = new Uint8Array(0);
  private ping: ReturnType<typeof setInterval> | undefined;
  private idPaquete = 1;
  private fin = false;
  /** Los mensajes se descifran de forma asíncrona: esta cadena mantiene el orden de llegada. */
  private entrada: Promise<unknown> = Promise.resolve();
  abierto = false;
  alMensaje: (tema: string, datos: Bytes) => unknown = () => {};
  alCerrar: () => void = () => {};

  readonly url: string;
  constructor(url: string, alConectar: () => void) {
    this.url = url;
    this.ws = new WebSocket(url, 'mqtt');
    this.ws.binaryType = 'arraybuffer';
    this.ws.onopen = () => {
      const id = 'cm' + Math.random().toString(36).slice(2, 14);
      // Protocolo «MQTT» nivel 4, sesión limpia, mantener viva 30 s.
      this.ws.send(paquete(0x10, [...cadena('MQTT'), 4, 0x02, 0, 30, ...cadena(id)]));
    };
    this.ws.onmessage = (e) => this.leer(new Uint8Array(e.data as ArrayBuffer), alConectar);
    this.ws.onclose = this.ws.onerror = () => this.cerrado();
  }

  private leer(datos: Bytes, alConectar: () => void) {
    const b = new Uint8Array(this.resto.length + datos.length);
    b.set(this.resto); b.set(datos, this.resto.length);
    let i = 0;
    while (i < b.length) {
      // Cabecera fija: tipo + longitud restante (1 a 4 bytes).
      let n = 0, mult = 1, j = i + 1, completa = false;
      for (; j < b.length && j < i + 5; j++) {
        n += (b[j] & 127) * mult; mult *= 128;
        if (!(b[j] & 128)) { completa = true; j++; break; }
      }
      if (!completa || j + n > b.length) break;
      const tipo = b[i] >> 4, cuerpo = b.subarray(j, j + n);
      i = j + n;
      if (tipo === 2) { // CONNACK
        if (cuerpo[1] !== 0) { this.ws.close(); return; }
        this.abierto = true;
        this.ping = setInterval(() => this.enviar(new Uint8Array([0xc0, 0])), 20000);
        alConectar();
      } else if (tipo === 3) { // PUBLISH (QoS 0)
        const l = (cuerpo[0] << 8) | cuerpo[1];
        const tema = detxt.decode(cuerpo.subarray(2, 2 + l)), datos = cuerpo.slice(2 + l);
        this.entrada = this.entrada.then(() => this.alMensaje(tema, datos)).catch(() => {});
      }
    }
    this.resto = b.slice(i);
  }

  private enviar(p: Bytes) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(p);
  }
  suscribir(tema: string) {
    const id = this.idPaquete++ & 0xffff || 1;
    this.enviar(paquete(0x82, [id >> 8, id & 255, ...cadena(tema), 0]));
  }
  desuscribir(tema: string) {
    const id = this.idPaquete++ & 0xffff || 1;
    this.enviar(paquete(0xa2, [id >> 8, id & 255, ...cadena(tema)]));
  }
  publicar(tema: string, datos: Bytes) {
    const t = cadena(tema), c = new Uint8Array(t.length + datos.length);
    c.set(t); c.set(datos, t.length);
    this.enviar(paquete(0x30, c));
  }
  cerrar() {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(new Uint8Array([0xe0, 0]));
    this.ws.close();
    this.cerrado();
  }
  private cerrado() {
    if (this.fin) return;
    this.fin = true;
    clearInterval(this.ping);
    this.abierto = false;
    this.ws.onclose = this.ws.onerror = this.ws.onmessage = null;
    this.alCerrar();
  }
}

// ---------------------------------------------------------------------------------------------
// Cifrado y temas a partir del código de la tele.

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

interface Sala { base: string; clave: CryptoKey }
const salas = new Map<string, Promise<Sala>>();
function sala(codigo: string): Promise<Sala> {
  let s = salas.get(codigo);
  if (!s) {
    s = (async () => {
      const resumen = await crypto.subtle.digest('SHA-256', txt.encode('comic-maria/tema/' + codigo));
      const bruta = await crypto.subtle.digest('SHA-256', txt.encode('comic-maria/clave/' + codigo));
      const clave = await crypto.subtle.importKey('raw', bruta, 'AES-GCM', false, ['encrypt', 'decrypt']);
      return { base: `comic-maria/v1/${hex(resumen).slice(0, 32)}`, clave };
    })();
    salas.set(codigo, s);
  }
  return s;
}

/** Mensajes del relevo: abrir, ok, datos, fin y ping. */
type Sobre = { k: 'abrir' | 'ok' | 'fin' | 'p'; c: string } | { k: 'd'; c: string; d: unknown };

async function cifrar(clave: CryptoKey, m: Sobre) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, txt.encode(JSON.stringify(m))));
  const r = new Uint8Array(12 + c.length);
  r.set(iv); r.set(c, 12);
  return r;
}
async function descifrar(clave: CryptoKey, b: Bytes): Promise<Sobre | undefined> {
  try {
    const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, clave, b.subarray(12));
    return JSON.parse(detxt.decode(p)) as Sobre;
  } catch { return undefined; } // de otra sala o roto
}

// ---------------------------------------------------------------------------------------------
// Un canal del relevo: lo mismo que una conexión de PeerJS para la tele y el móvil.

type Oyentes = { data: ((d: unknown) => void)[]; open: (() => void)[]; close: (() => void)[]; error: ((e: unknown) => void)[] };

class CanalRelevo implements Canal {
  open = false;
  cerrado = false;
  readonly peerConnection = undefined;
  private oy: Oyentes = { data: [], open: [], close: [], error: [] };
  /** Los mensajes se cifran de forma asíncrona: esta cadena mantiene el orden. */
  private cola: Promise<unknown> = Promise.resolve();
  private mandar: (m: Sobre) => Promise<void>;
  private alCerrar: () => void;
  readonly id: string;
  constructor(mandar: (m: Sobre) => Promise<void>, id: string, alCerrar: () => void) {
    this.mandar = mandar; this.id = id; this.alCerrar = alCerrar;
  }

  on(ev: keyof Oyentes, cb: (d?: unknown) => void) { (this.oy[ev] as ((d?: unknown) => void)[]).push(cb); return this; }
  emitir(ev: keyof Oyentes, d?: unknown) { for (const cb of this.oy[ev] as ((d?: unknown) => void)[]) cb(d); }
  sobre(m: Sobre) { this.cola = this.cola.then(() => this.mandar(m)).catch(() => {}); }
  send(d: unknown) { if (this.open) this.sobre({ k: 'd', c: this.id, d }); }
  abrir() { if (!this.open && !this.cerrado) { this.open = true; this.emitir('open'); } }
  close() { this.terminar(true); }
  terminar(avisar: boolean) {
    if (this.cerrado) return;
    if (avisar && this.open) this.sobre({ k: 'fin', c: this.id });
    this.cerrado = true; this.open = false;
    this.alCerrar();
    this.emitir('close');
  }
}

// ---------------------------------------------------------------------------------------------
// La tele: escucha en todos los brokers el tema de su código.

export function escucharRelevo(codigoInicial: string, alCanal: (c: Canal) => void) {
  if (!hayRelevo()) return { cambiarCodigo: () => {}, conectados: () => 0 };
  let codigo = codigoInicial;
  const canales = new Map<string, CanalRelevo>();
  const conexiones: Mqtt[] = [];

  const conectar = (url: string, espera = 2000) => {
    const m = new Mqtt(url, async () => {
      espera = 2000;
      m.suscribir((await sala(codigo)).base + '/tele');
    });
    conexiones.push(m);
    m.alMensaje = async (tema, datos) => {
      const s = await sala(codigo);
      if (tema !== s.base + '/tele') return;
      const sob = await descifrar(s.clave, datos);
      if (!sob || typeof sob.c !== 'string') return;
      const id = sob.c.slice(0, 40), responder = (x: Sobre) => cifrar(s.clave, x).then((b) => m.publicar(`${s.base}/m/${id}`, b));
      let c = canales.get(id);
      if (sob.k === 'abrir') {
        if (!c) {
          c = new CanalRelevo(responder, id, () => canales.delete(id));
          canales.set(id, c);
          c.open = true;
          alCanal(c);
        }
        c.sobre({ k: 'ok', c: id });
      } else if (!c) {
        if (sob.k !== 'fin') void responder({ k: 'fin', c: id }); // la tele se recargó: que vuelva a entrar
      } else if (sob.k === 'd') c.emitir('data', sob.d);
      else if (sob.k === 'p') c.sobre({ k: 'p', c: id });
      else if (sob.k === 'fin') c.terminar(false);
    };
    m.alCerrar = () => {
      conexiones.splice(conexiones.indexOf(m), 1);
      // Se reconecta sola, cada vez esperando un poco más (hasta un minuto).
      setTimeout(() => conectar(url, Math.min(espera * 2, 60000)), espera);
    };
  };
  for (const url of brokers()) conectar(url);

  return {
    /** La tele ha cambiado de código: escucha en el tema nuevo. */
    async cambiarCodigo(nuevo: string) {
      if (nuevo === codigo) return;
      const viejo = (await sala(codigo)).base + '/tele';
      codigo = nuevo;
      const tema = (await sala(nuevo)).base + '/tele';
      for (const m of conexiones) if (m.abierto) { m.desuscribir(viejo); m.suscribir(tema); }
    },
    /** A cuántos brokers está conectada la tele ahora mismo. */
    conectados: () => conexiones.filter((m) => m.abierto).length,
  };
}

// ---------------------------------------------------------------------------------------------
// El móvil: llama a la tele por todos los brokers a la vez y se queda con el que antes contesta
// (el más rápido desde su red); cierra los demás.

const ESPERA_RELEVO_MS = 10000, PING_MS = 4000, SIN_PING_MS = 15000;

export function abrirRelevo(codigo: string): Canal & { broker(): string } {
  const id = Math.random().toString(36).slice(2, 14);
  let elegido: Mqtt | undefined, usado = '';
  let ping: ReturnType<typeof setInterval> | undefined, ultimo = 0;
  const intentos = new Set<Mqtt>();
  const llamadas: ReturnType<typeof setInterval>[] = [];
  const pararIntentos = () => {
    llamadas.forEach(clearInterval);
    clearTimeout(limite);
    for (const x of intentos) if (x !== elegido) x.cerrar();
    intentos.clear();
  };
  const mandar = async (x: Sobre, por = elegido) => {
    const s = await sala(codigo);
    por?.publicar(s.base + '/tele', await cifrar(s.clave, x));
  };
  const canal = new CanalRelevo(mandar, id, () => { clearInterval(ping); pararIntentos(); elegido?.cerrar(); });
  const rendirse = () => { if (!canal.open && !canal.cerrado) { canal.emitir('error', new Error('relevo')); canal.terminar(false); } };
  const limite = setTimeout(rendirse, ESPERA_RELEVO_MS);

  for (const url of brokers()) {
    const este = new Mqtt(url, async () => {
      const s = await sala(codigo);
      este.suscribir(`${s.base}/m/${id}`);
      // Llama a la puerta hasta que la tele conteste (QoS 0: un mensaje se puede perder).
      const abrir = () => { if (!elegido) void mandar({ k: 'abrir', c: id }, este); };
      abrir();
      llamadas.push(setInterval(abrir, 1500));
    });
    intentos.add(este);
    este.alMensaje = async (tema, datos) => {
      const s = await sala(codigo);
      if (tema !== `${s.base}/m/${id}`) return;
      const sob = await descifrar(s.clave, datos);
      if (!sob) return;
      if (sob.k === 'ok' && !elegido && !canal.cerrado) {
        elegido = este;
        usado = url;
        pararIntentos();
        ultimo = Date.now();
        canal.abrir();
        ping = setInterval(() => {
          if (Date.now() - ultimo > SIN_PING_MS) canal.terminar(false);
          else canal.sobre({ k: 'p', c: id });
        }, PING_MS);
        return;
      }
      if (este !== elegido) return;
      ultimo = Date.now();
      if (sob.k === 'd' && canal.open) canal.emitir('data', sob.d);
      else if (sob.k === 'fin') canal.terminar(false);
    };
    este.alCerrar = () => {
      intentos.delete(este);
      if (este === elegido) canal.terminar(false);
      else if (!elegido && !intentos.size) rendirse();
    };
  }
  return Object.assign(canal, { broker: () => usado });
}
