// Genera los QR de las batallas en SVG, comprueba que cada uno se lee como su dirección
// y, con --check, verifica que los ficheros versionados son idénticos a los regenerados.
//
//   npm run qr        escribe qr/qr-N.svg y los verifica
//   npm run qr:check  no escribe nada; falla si algún fichero falta o difiere

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { battles, type Battle } from '../src/battles.ts';

const outDir = resolve(import.meta.dirname, '..', 'qr');
const errorCorrectionLevel = 'H';
const margin = 4;
const dark = '#000000';
const light = '#ffffff';
const expectedBattles = 4;

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function svgFor(battle: Battle): Promise<string> {
  return QRCode.toString(battle.url, {
    type: 'svg',
    errorCorrectionLevel,
    margin,
    color: { dark, light },
  });
}

/** Dibuja la matriz del QR en un mapa de píxeles y la decodifica como lo haría una cámara. */
function decode(battle: Battle): string | undefined {
  const { modules } = QRCode.create(battle.url, { errorCorrectionLevel });
  const scale = 10;
  const side = (modules.size + margin * 2) * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);

  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (!modules.get(row, col)) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const y = (row + margin) * scale + dy;
          const x = (col + margin) * scale + dx;
          pixels.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
        }
      }
    }
  }

  return jsQR(pixels, side, side)?.data;
}

async function main(): Promise<void> {
  const check = process.argv.includes('--check');

  if (battles.length !== expectedBattles) {
    fail(`hay ${battles.length} batallas y deben ser ${expectedBattles}`);
  }
  if (!check) await mkdir(outDir, { recursive: true });

  for (const battle of battles) {
    const file = resolve(outDir, `qr-${battle.id}.svg`);
    const svg = await svgFor(battle);

    const read = decode(battle);
    if (read !== battle.url) {
      fail(`qr-${battle.id}: se lee «${read ?? 'nada'}» y debe ser «${battle.url}»`);
    }

    if (check) {
      const current = await readFile(file, 'utf8').catch(() => undefined);
      if (current === undefined) fail(`falta qr/qr-${battle.id}.svg (ejecuta npm run qr)`);
      if (current !== svg) fail(`qr/qr-${battle.id}.svg no coincide con el regenerado`);
    } else {
      await writeFile(file, svg, 'utf8');
    }

    console.log(`✓ qr-${battle.id}.svg → ${battle.url}`);
  }
}

await main();
