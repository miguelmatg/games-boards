import type { PeerOptions } from 'peerjs';

// Sesión común de la tele y los móviles para todo el cómic.
//
// La tele se abre una sola vez (la dirección principal) y crea una sala PeerJS con un nombre
// fijo. Los móviles se unen escaneando el QR de la tele o cualquier QR impreso del cómic.
// Cuando María escanea el QR de una batalla, su móvil le pide a la tele ir a esa batalla y la
// tele lleva a todos allí sin recargar nada.

/** Nombre fijo de la sala de la tele en el servidor de PeerJS. */
export const SALA_TELE = 'comic-maria-tele';

/** La protagonista (una sola) mueve a María y decide a qué batalla va la tele. */
export type Rol = 'protagonista' | 'ayudante';

/** 0 = pantalla de inicio; 1–4 = batallas. */
export type Escena = 0 | 1 | 2 | 3 | 4;

export type MsgMovil =
  /** Al entrar. `id` es fijo por móvil (localStorage) para reconocerlo si vuelve a entrar. */
  | { t: 'hola'; id: string; n: string; r?: Rol; quiere?: Escena }
  /** Cada jugador elige su rol. */
  | { t: 'elegir'; r: Rol }
  /** María pide ir a una escena. */
  | { t: 'ir'; b: Escena }
  /** Mensaje para el juego de la escena actual. */
  | { t: 'juego'; m: unknown };

export type MsgTele =
  /** El rol de este móvil; null si aún no ha elegido. */
  | { t: 'rol'; r: Rol | null }
  /** Quién es la protagonista ahora (null si nadie), para saber si se puede elegir. */
  | { t: 'protagonista'; n: string | null }
  | { t: 'escena'; b: Escena }
  /** Este móvil ha vuelto a entrar desde otra pestaña: la antigua se queda quieta. */
  | { t: 'fuera' }
  | { t: 'juego'; m: unknown };

export const esEscena = (v: unknown): v is Escena => [0, 1, 2, 3, 4].includes(v as number);

/**
 * Servidor de señalización de PeerJS. Por defecto el público (0.peerjs.com). Para probar sin
 * internet se puede levantar uno local y construir con VITE_PEER_HOST y VITE_PEER_PORT.
 */
export function opcionesPeer(): PeerOptions {
  const host = import.meta.env.VITE_PEER_HOST as string | undefined;
  if (!host) return {};
  return { host, port: Number(import.meta.env.VITE_PEER_PORT ?? 9000), path: '/', secure: false };
}
