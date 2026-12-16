// Tipos del motor de cinemáticas (cine.js, hecho aparte en JavaScript).

export interface Cinematica {
  title: string;
  name: string;
  color: string;
}

export interface Reproduccion {
  stop(): void;
  total: number;
}

export const CINEMATICS: Cinematica[];
export function preload(cine: Cinematica): Promise<unknown>;
export function unlockAudio(): void;
export function playCinematic(canvas: HTMLCanvasElement, cine: Cinematica, opts?: { onDone?: () => void }): Reproduccion;
export function playSound(name: string): void;
