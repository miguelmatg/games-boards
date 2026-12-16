// Convierte un vídeo hecho a mano al formato que la tele reproduce sin tirones.
//
//   npm run video -- mi-video.mov b1-presentacion
//
// Deja public/assets/videos/b1-presentacion.mp4 en H.264 Main 4.0, 1280 × 720 a 30 fps y
// sonido AAC: lo que cualquier Firestick o tele antigua decodifica por hardware. Los nombres
// que usa el juego son inicio, b1-presentacion … b4-presentacion y b1-fin … b4-fin.
// Necesita ffmpeg instalado.
import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const NOMBRES = ['inicio', ...[1, 2, 3, 4].flatMap((n) => [`b${n}-presentacion`, `b${n}-fin`])];
const [entrada, nombre] = process.argv.slice(2);

if (!entrada || !nombre || !existsSync(entrada) || !NOMBRES.includes(nombre)) {
  console.error('Uso: npm run video -- <vídeo de entrada> <nombre>');
  console.error(`Nombres válidos: ${NOMBRES.join(', ')}`);
  process.exit(1);
}

const salida = join('public', 'assets', 'videos', `${nombre}.mp4`);
const r = spawnSync('ffmpeg', [
  '-y', '-hide_banner', '-loglevel', 'error', '-stats',
  '-i', entrada,
  // Encaja en 1280 × 720 sin deformar (bandas negras si hace falta).
  '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,fps=30',
  '-c:v', 'libx264', '-profile:v', 'main', '-level', '4.0', '-preset', 'slow', '-tune', 'animation', '-crf', '24',
  '-pix_fmt', 'yuv420p', '-g', '60',
  '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2',
  '-movflags', '+faststart', salida,
], { stdio: 'inherit' });

if (r.status !== 0) process.exit(r.status ?? 1);
console.log(`✓ ${salida} · ${(statSync(salida).size / 1e6).toFixed(1)} MB`);
