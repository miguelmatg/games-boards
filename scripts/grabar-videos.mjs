// Graba a MP4 las animaciones de la tele (inicio del cómic, presentación y fin de cada batalla).
//
// La tele solo reproduce vídeo: un Firestick o una tele antigua lo decodifican por hardware,
// mientras que pintar las animaciones en directo los ahoga. Este script abre la página
// herramientas/grabar/ en Chromium, la dibuja fotograma a fotograma, graba su sonido y lo junta
// con ffmpeg en public/assets/videos/<nombre>.mp4.
//
// Requisitos: ffmpeg y Playwright con Chromium (npx playwright install chromium).
// Uso: npm run videos            (todas)
//      npm run videos -- b1-fin  (solo las nombradas)

import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const raiz = resolve(import.meta.dirname, '..');
const salida = join(raiz, 'public/assets/videos');
const tmp = join(tmpdir(), 'grabar-videos');
const FPS = 30;
mkdirSync(salida, { recursive: true });
mkdirSync(tmp, { recursive: true });

// Playwright no es dependencia del proyecto: se usa el que haya instalado (local o global).
const { chromium } = createRequire(import.meta.url)('playwright');
const servidor = await createServer({ root: raiz, logLevel: 'error', server: { port: 5199, host: '127.0.0.1' } });
await servidor.listen();
const navegador = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const pagina = await navegador.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
pagina.on('pageerror', (e) => console.error('Error en la página:', e.message));
await pagina.goto('http://127.0.0.1:5199/games-boards/herramientas/grabar/');
await pagina.waitForFunction(() => globalThis.grabador);

const todas = await pagina.evaluate(() => globalThis.grabador.lista());
const elegidas = process.argv.slice(2).length ? process.argv.slice(2) : todas;

const ffmpeg = (args, entrada) =>
  new Promise((ok, mal) => {
    const p = spawn('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: [entrada ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
    p.on('exit', (c) => (c === 0 ? ok() : mal(new Error('ffmpeg ' + c))));
    if (entrada) entrada(p.stdin);
  });

for (const nombre of elegidas) {
  const inicio = Date.now();
  const duracion = await pagina.evaluate((n) => globalThis.grabador.preparar(n), nombre);
  const n = Math.ceil(duracion * FPS);
  const imagenes = join(tmp, `${nombre}.mjpeg`);
  const trozos = [];
  for (let i = 0; i < n; i++) {
    const b64 = await pagina.evaluate((t) => globalThis.grabador.fotograma(t), i / FPS);
    trozos.push(Buffer.from(b64, 'base64'));
  }
  writeFileSync(imagenes, Buffer.concat(trozos));

  const { audio, recorte } = await pagina.evaluate((n) => globalThis.grabador.grabarSonido(n), nombre);
  const sonido = join(tmp, `${nombre}.webm`);
  writeFileSync(sonido, Buffer.from(audio, 'base64'));

  // H.264 Main 4.0 en 1080p30 y AAC: lo que cualquier Firestick o tele decodifica por hardware.
  await ffmpeg([
    '-f', 'mjpeg', '-framerate', String(FPS), '-i', imagenes,
    '-ss', recorte.toFixed(3), '-i', sonido,
    '-map', '0:v', '-map', '1:a', '-t', duracion.toFixed(3),
    '-c:v', 'libx264', '-profile:v', 'main', '-level', '4.0', '-preset', 'slow', '-tune', 'animation', '-crf', '24',
    '-pix_fmt', 'yuv420p', '-r', String(FPS), '-g', String(FPS * 2),
    '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-af', 'apad',
    '-movflags', '+faststart', join(salida, `${nombre}.mp4`),
  ]);
  console.log(`✓ ${nombre}.mp4 · ${duracion.toFixed(1)} s · ${((Date.now() - inicio) / 1000).toFixed(0)} s de grabación`);
}

await navegador.close();
await servidor.close();
rmSync(tmp, { recursive: true, force: true });
