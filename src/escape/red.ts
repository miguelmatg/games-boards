import type { PeerOptions } from 'peerjs';

/**
 * Servidor de señalización de PeerJS. Por defecto el público (0.peerjs.com). Para probar sin
 * internet se puede levantar uno local (`npx peer --port 9000`) y construir con
 * VITE_PEER_HOST=localhost VITE_PEER_PORT=9000.
 */
export function opcionesPeer(): PeerOptions {
  const host = import.meta.env.VITE_PEER_HOST as string | undefined;
  if (!host) return {};
  return { host, port: Number(import.meta.env.VITE_PEER_PORT ?? 9000), path: '/', secure: false };
}
