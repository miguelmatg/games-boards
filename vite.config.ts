import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = import.meta.dirname;

/**
 * Versión que se ve abajo a la izquierda: commit y hora de la compilación (hora de España).
 * Sirve para saber si la tele o el móvil ya tienen lo último o se han quedado con la caché.
 */
function version() {
  let commit = (process.env.GITHUB_SHA ?? '').slice(0, 7);
  if (!commit) {
    try { commit = execSync('git rev-parse --short=7 HEAD', { cwd: root }).toString().trim(); } catch { commit = 'local'; }
  }
  const hora = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(new Date());
  return `${commit} · ${hora}`;
}

// Las rutas /1/ a /4/ van impresas en los QR del cómic: no se cambian (ADR-0002).
export default defineConfig({
  base: '/games-boards/',
  define: { __VERSION__: JSON.stringify(version()) },
  build: {
    // Navegadores de tele y Firestick (Silk) pueden ir algo atrasados.
    target: ['es2020', 'chrome87'],
    rolldownOptions: {
      input: {
        main: resolve(root, 'index.html'),
        battle1: resolve(root, '1/index.html'),
        battle2: resolve(root, '2/index.html'),
        battle3: resolve(root, '3/index.html'),
        battle4: resolve(root, '4/index.html'),
        // Prueba: juego de la tele con QR para unirse desde el móvil (no va impreso en el cómic).
        example: resolve(root, 'example/index.html'),
      },
    },
  },
});
