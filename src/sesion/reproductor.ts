// Reproduce las animaciones de la tele, que son vídeos MP4 (H.264 1080p). Un Firestick o una tele
// antigua los decodifican por hardware, sin gastar CPU. Se graban con `npm run videos`.

export interface Video {
  /** Ruta dentro de public/. */
  src: string;
}

export class Reproductor {
  private video: HTMLVideoElement;
  private alAcabar?: () => void;

  constructor(video: HTMLVideoElement) {
    this.video = video;
    video.onended = () => this.saltar();
    // Si un vídeo no carga, no se queda colgado: se sigue con lo siguiente.
    video.onerror = () => this.alAcabar && setTimeout(() => this.saltar(), 500);
  }

  get activa() {
    return !!this.alAcabar;
  }

  reproducir(v: Video, alAcabar: () => void) {
    this.parar();
    this.alAcabar = alAcabar;
    const el = this.video;
    el.hidden = false;
    el.muted = false;
    el.src = import.meta.env.BASE_URL + v.src;
    // Sin una tecla pulsada antes en la tele, el navegador no deja sonar: entonces va sin sonido.
    el.play().catch(() => { el.muted = true; el.play().catch(() => this.saltar()); });
  }

  /** Deja el siguiente vídeo descargándose mientras se lee. */
  precargar(v: Video) {
    const l = document.createElement('link');
    l.rel = 'prefetch';
    l.href = import.meta.env.BASE_URL + v.src;
    document.head.append(l);
  }

  /** Termina ya (botón de saltar o fin del vídeo). */
  saltar() {
    const fin = this.alAcabar;
    if (!fin) return;
    this.parar();
    fin();
  }

  parar() {
    this.alAcabar = undefined;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.video.hidden = true;
  }
}
