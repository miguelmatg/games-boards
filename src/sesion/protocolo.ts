import type { PeerOptions } from 'peerjs';
import type { AjustesSonido } from './sonidos.ts';
import type { Via } from './relevo.ts';

// Sesión común de la tele y los móviles para todo el cómic.
//
// La tele se abre una sola vez (la dirección principal) y crea una sala PeerJS con un código de
// 6 letras y números al azar, que lleva su QR. Así puede haber varias partidas a la vez, cada una con su
// tele, y se puede jugar desde cualquier red. El móvil guarda el código: los QR impresos del
// cómic, que no lo llevan, usan el último que escaneó.
// Cuando María escanea el QR de una batalla, su móvil le pide a la tele ir a esa batalla y la
// tele lleva a todos allí sin recargar nada.

/**
 * Caracteres del código de sala: sin vocales (no forman palabras) ni los que se confunden
 * (0/O, 1/I/L). 27⁶ ≈ 387 millones de códigos: nadie entra en una partida por casualidad.
 */
const LETRAS = 'BCDFGHJKMNPQRSTVWXZ23456789';
const LARGO = 6;
export const nuevoCodigo = () => {
  const azar = crypto.getRandomValues(new Uint32Array(LARGO));
  return Array.from(azar, (n) => LETRAS[n % LETRAS.length]).join('');
};
/** Deja un código escrito a mano como lo crea la tele (' bc4 df9 ' → 'BC4DF9'), o '' si no vale. */
export const limpiarCodigo = (v: string | null | undefined) => {
  const c = (v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === LARGO && [...c].every((x) => LETRAS.includes(x)) ? c : '';
};
/** Nombre de la sala de la tele en el servidor de PeerJS. */
export const idTele = (codigo: string) => `comic-maria-${codigo}`;

/**
 * La protagonista (una sola) mueve a María y decide a qué batalla va la tele. El máster (quien
 * organiza; uno solo) ve las soluciones, da las pistas cuando quiere y lo controla todo.
 */
export type Rol = 'protagonista' | 'ayudante' | 'master';
export const esRol = (v: unknown): v is Rol => v === 'protagonista' || v === 'ayudante' || v === 'master';

/** 0 = pantalla de inicio; 1–4 = batallas. */
export type Escena = 0 | 1 | 2 | 3 | 4;

/**
 * En qué punto está la tele dentro de la escena:
 * menu → inicio (animación del cómic) → lectura → presentacion (animación de la batalla)
 * → reglas (solo si la batalla tiene juego) → juego → victoria (pantalla de «superada», hasta que
 * la protagonista pulsa «Continuar») → final (animación de fin) → lectura
 * → presentacion de la siguiente…
 */
export type Fase = 'menu' | 'inicio' | 'lectura' | 'presentacion' | 'reglas' | 'juego' | 'victoria' | 'final';

export type MsgMovil =
  /** Al entrar. `id` es fijo por móvil (localStorage) para reconocerlo si vuelve a entrar. */
  /** Al entrar; via, ms y fallos son las métricas de cómo ha llegado (para la tele). */
  | { t: 'hola'; id: string; n: string; r?: Rol; quiere?: Escena; via?: Via; ms?: number; fallos?: number }
  /** Cada jugador elige su rol. */
  | { t: 'elegir'; r: Rol }
  /** La protagonista pide ir a una escena (al escanear un QR o a mano). */
  | { t: 'ir'; b: Escena }
  /** La protagonista empieza el cómic (animación de inicio). */
  | { t: 'empezar' }
  /** La protagonista salta la animación. */
  | { t: 'saltar' }
  /** Prueba: da por terminada una batalla que aún no tiene juego. */
  | { t: 'terminar' }
  /** En la pantalla de reglas: este jugador pulsa «Jugar». */
  | { t: 'listo' }
  /** En la pantalla de «batalla superada»: la protagonista (o el máster) pulsa «Continuar». */
  | { t: 'continuar' }
  /** El máster empieza el juego sin esperar a que todos pulsen «Jugar». */
  | { t: 'jugarYa' }
  /** Mensaje para el juego de la escena actual. */
  | { t: 'juego'; m: unknown }
  /** La protagonista o el máster pasan a la siguiente canción de la tele. */
  | { t: 'siguiente' }
  /** La protagonista o el máster cambian el sonido de la tele. */
  | { t: 'sonido'; a: Partial<AjustesSonido> }
  /** «Sigo aquí»: cada pocos segundos. Si un móvil deja de mandarlo, la tele lo da por ido. */
  | { t: 'latido' };

/** Cada cuánto manda el móvil su latido, y cuánto espera la tele sin oírlo antes de echarlo. */
export const LATIDO_MS = 3000, SIN_LATIDO_MS = 12000;
/** Lo que espera el móvil a que se abra la conexión con la tele antes de volver a probar. */
export const ESPERA_CONEXION_MS = 15000;
/** Si en este tiempo no ha entrado por el camino directo, el móvil prueba también el relevo por internet. */
export const PLAN_B_MS = 8000;

export type MsgTele =
  /** El rol de este móvil; null si aún no ha elegido. */
  | { t: 'rol'; r: Rol | null }
  /** Quién es la protagonista y quién el máster ahora (null si nadie), para saber si se pueden elegir. */
  | { t: 'protagonista'; n: string | null; master?: string | null }
  | { t: 'escena'; b: Escena; f: Fase }
  /** Este móvil ha vuelto a entrar desde otra pestaña: la antigua se queda quieta. */
  | { t: 'fuera' }
  /** Pantalla de reglas: cuántos han pulsado «Jugar» de cuántos, y si este móvil ya lo ha hecho. */
  | { t: 'listos'; n: number; total: number; yo: boolean }
  /** Los ajustes de sonido de la tele, para enseñarlos en el móvil. */
  | { t: 'sonido'; a: AjustesSonido }
  | { t: 'juego'; m: unknown };

export const esEscena = (v: unknown): v is Escena => [0, 1, 2, 3, 4].includes(v as number);

/**
 * Servidores para atravesar el router (ICE). Si la tele y el móvil están en redes distintas (wifi
 * y datos móviles), la conexión directa suele fallar: los operadores ponen a muchos móviles detrás
 * de la misma IP (CGNAT) y solo se pueden hablar a través de un servidor TURN que pase los datos.
 * - STUN (Google): averigua la dirección pública; basta en la mayoría de wifis.
 * - TURN propio (opcional): VITE_TURN_URLS (separadas por comas), VITE_TURN_USER y VITE_TURN_PASS.
 * - Open Relay (Metered): TURN público y gratuito sin cuenta, con la clave compartida que publican
 *   para «static auth». Las credenciales se calculan aquí (usuario = caducidad, contraseña =
 *   HMAC-SHA1 de la clave) y se añaden en cuanto están listas.
 * Pocas direcciones a propósito: con cinco o más el navegador tarda más en encontrar el camino.
 * (El TURN público de PeerJS se ha quitado: va saturado y no aportaba.)
 */
const ICE: RTCIceServer[] = (() => {
  const env = import.meta.env;
  const propio = String(env.VITE_TURN_URLS ?? '').split(',').map((u) => u.trim()).filter(Boolean);
  return [
    { urls: 'stun:stun.l.google.com:19302' },
    ...(propio.length ? [{ urls: propio, username: String(env.VITE_TURN_USER ?? ''), credential: String(env.VITE_TURN_PASS ?? '') }] : []),
  ];
})();

const OPEN_RELAY = 'staticauth.openrelay.metered.ca', OPEN_RELAY_CLAVE = 'openrelayprojectsecret';
const OPEN_RELAY_URLS = [
  `turn:${OPEN_RELAY}:80`, `turn:${OPEN_RELAY}:80?transport=tcp`, `turns:${OPEN_RELAY}:443?transport=tcp`,
];

/** Pone (o renueva) las credenciales de Open Relay en la lista ICE compartida. Valen 24 h; se renuevan cada 12 h. */
async function credencialesOpenRelay() {
  if (!globalThis.crypto?.subtle) return; // sin https no hay WebCrypto: se queda sin Open Relay
  try {
    const usuario = String(Math.floor(Date.now() / 1000) + 24 * 3600);
    const clave = await crypto.subtle.importKey('raw', new TextEncoder().encode(OPEN_RELAY_CLAVE), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const firma = new Uint8Array(await crypto.subtle.sign('HMAC', clave, new TextEncoder().encode(usuario)));
    const entrada: RTCIceServer = { urls: OPEN_RELAY_URLS, username: usuario, credential: btoa(String.fromCharCode(...firma)) };
    const i = ICE.findIndex((x) => x.urls === OPEN_RELAY_URLS);
    if (i >= 0) ICE[i] = entrada; else ICE.push(entrada);
  } catch { /* sin Open Relay: siguen los demás */ }
}
void credencialesOpenRelay();
setInterval(credencialesOpenRelay, 12 * 3600 * 1000);

/**
 * Servidor de señalización de PeerJS. Por defecto el público (0.peerjs.com). Para probar sin
 * internet se puede levantar uno local y construir con VITE_PEER_HOST y VITE_PEER_PORT.
 * PeerJS guarda esta misma configuración y la lee al abrir cada conexión: así le llegan las
 * credenciales de Open Relay aunque se calculen después.
 */
export function opcionesPeer(): PeerOptions {
  const config: RTCConfiguration = { iceServers: ICE };
  const host = import.meta.env.VITE_PEER_HOST as string | undefined;
  if (!host) return { config };
  return { host, port: Number(import.meta.env.VITE_PEER_PORT ?? 9000), path: '/', secure: false, config };
}
