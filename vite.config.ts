import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = import.meta.dirname;

/**
 * Versión que se ve abajo a la izquierda: el número de package.json, que sube solo el workflow deploy.yml al
 * fusionar cada PR en main (scripts/version.ts). Sirve para saber si la tele o el móvil ya tienen lo último.
 */
const version = (JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as { version: string }).version;

// Las rutas /1/ a /4/ van impresas en los QR del cómic: no se cambian (ADR-0002).
export default defineConfig({
  base: '/games-boards/',
  define: { __VERSION__: JSON.stringify(version) },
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
