import { findBattle } from '../battles.ts';
import { CINEMATICS, grabarAudio, playCinematic, playSound, relojAudio, type Reproduccion } from './cine.js';
import { ajustar, finBatalla, inicioComic, type Animacion } from './procedurales.ts';

// Página de herramientas (herramientas/grabar/): dibuja cada animación fotograma a fotograma y
// graba su sonido, para que scripts/grabar-videos.mjs haga los MP4 que reproduce la tele.

export const ANCHO = 1920, ALTO = 1080;

/** Lo que se graba: nombre del vídeo → animación de código o cinemática de cine.js. */
const PIEZAS: Record<string, () => Animacion | { cine: number }> = {
  inicio: () => inicioComic(),
  ...Object.fromEntries([1, 2, 3, 4].flatMap((n) => [
    [`b${n}-presentacion`, () => ({ cine: n - 1 })],
    [`b${n}-fin`, () => finBatalla(n, findBattle(n)?.continuePage)],
  ])),
};

let lienzo: HTMLCanvasElement, anim: Animacion | undefined, cine: Reproduccion | undefined;

function nuevoLienzo(w = ANCHO, h = ALTO) {
  document.body.querySelector('canvas')?.remove();
  lienzo = document.createElement('canvas');
  lienzo.width = w;
  lienzo.height = h;
  lienzo.style.width = `${w}px`;
  lienzo.style.height = `${h}px`;
  document.body.append(lienzo);
  return lienzo;
}

const grabador = {
  lista: () => Object.keys(PIEZAS),

  /** Prepara una pieza para dibujarla fotograma a fotograma. Devuelve su duración en segundos. */
  async preparar(nombre: string) {
    await document.fonts.load('40px Bangers').catch(() => {});
    nuevoLienzo();
    cine?.stop();
    cine = undefined;
    anim = undefined;
    const p = PIEZAS[nombre]();
    if ('cine' in p) {
      cine = playCinematic(lienzo, CINEMATICS[p.cine]);
      await cine.prepararGrabacion();
      return cine.total;
    }
    anim = p;
    return p.duracion;
  },

  /** Dibuja el instante t y lo devuelve como JPEG (base64, sin la cabecera data:). */
  fotograma(t: number) {
    if (cine) cine.avanzarHasta(t);
    else if (anim) anim.pintar(ajustar(lienzo), t);
    return lienzo.toDataURL('image/jpeg', 0.92).split(',')[1];
  },

  /**
   * Graba en tiempo real el sonido de una pieza. Devuelve el audio (webm, base64) y cuántos
   * segundos hay que recortar al principio para que encaje con el fotograma 0.
   */
  async grabarSonido(nombre: string): Promise<{ audio: string; recorte: number }> {
    const flujo = grabarAudio();
    const trozos: Blob[] = [];
    const rec = new MediaRecorder(flujo, { mimeType: 'audio/webm' });
    rec.ondataavailable = (e) => trozos.push(e.data);
    const parado = new Promise((r) => (rec.onstop = r));
    rec.start();
    const r0 = relojAudio();
    const p = PIEZAS[nombre]();
    let recorte = 0;
    if ('cine' in p) {
      // Se reproduce de verdad (en un lienzo diminuto) y se alinea con el reloj del audio.
      await new Promise<void>((fin) => {
        const rep = playCinematic(nuevoLienzo(64, 36), CINEMATICS[p.cine], { onDone: () => { recorte = rep.inicioAudio() - r0; fin(); } });
      });
    } else {
      for (const [t, s] of p.sonidos ?? []) setTimeout(() => playSound(s), t * 1000);
      await new Promise((r) => setTimeout(r, p.duracion * 1000));
    }
    await new Promise((r) => setTimeout(r, 400));
    rec.stop();
    await parado;
    const buf = new Uint8Array(await new Blob(trozos).arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { audio: btoa(bin), recorte: Math.max(0, recorte) };
  },
};

(globalThis as unknown as { grabador: typeof grabador }).grabador = grabador;
