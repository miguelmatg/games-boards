import { limpiarCodigo, type Escena } from './protocolo.ts';

// Escáner de QR dentro de la web, para que la protagonista no tenga que salir a la cámara.
// Usa BarcodeDetector si el navegador lo tiene y, si no, jsQR. Necesita HTTPS (GitHub Pages lo es).

const $ = (id: string) => document.getElementById(id)!;

/** Batalla de una dirección impresa en el cómic (…/games-boards/3/ → 3), o undefined. */
export function batallaDeUrl(texto: string): Escena | undefined {
  try {
    const u = new URL(texto);
    const m = u.pathname.match(/\/([1-4])\/?$/);
    return m ? (Number(m[1]) as Escena) : undefined;
  } catch {
    return undefined;
  }
}

/** Código de sala del QR de una tele (…?jugar&sala=BCDF → 'BCDF'), o ''. */
export function salaDeUrl(texto: string) {
  try {
    return limpiarCodigo(new URL(texto).searchParams.get('sala'));
  } catch {
    return '';
  }
}

type Detector = { detect(fuente: CanvasImageSource): Promise<{ rawValue: string }[]> };

/**
 * Abre la cámara y lee QR. Con `alLeer`, los de las batallas del cómic; con `alSala`, el de una
 * tele (para unirse a ella). Sin `alLeer` solo vale el de la tele.
 */
export function abrirEscaner(alLeer: ((b: Escena) => void) | null, alSala?: (codigo: string) => void) {
  const caja = $('escaner'), video = $('escanerVideo') as HTMLVideoElement, aviso = $('escanerTexto');
  const lienzo = document.createElement('canvas'), ctx = lienzo.getContext('2d', { willReadFrequently: true })!;
  let flujo: MediaStream | undefined, vivo = true;
  const BD = (globalThis as unknown as { BarcodeDetector?: new (o: object) => Detector }).BarcodeDetector;
  const detector = BD ? new BD({ formats: ['qr_code'] }) : undefined;

  const cerrar = () => {
    vivo = false;
    flujo?.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    caja.hidden = true;
  };
  $('btnCerrarEscaner').onclick = cerrar;
  caja.hidden = false;
  aviso.textContent = alLeer ? 'Apunta al QR del cómic' : 'Apunta al QR que sale en la tele';

  const leerTexto = async (): Promise<string | undefined> => {
    if (detector) {
      try { return (await detector.detect(video))[0]?.rawValue; } catch { /* sigue con jsQR */ }
    }
    const w = 480, h = Math.round((w * video.videoHeight) / video.videoWidth) || 480;
    lienzo.width = w;
    lienzo.height = h;
    ctx.drawImage(video, 0, 0, w, h);
    // jsQR solo se descarga si el navegador no trae su propio lector de QR.
    const jsQR = (await import('jsqr')).default;
    return jsQR(ctx.getImageData(0, 0, w, h).data, w, h)?.data;
  };

  const buscar = async () => {
    if (!vivo) return;
    if (video.readyState >= 2) {
      const texto = await leerTexto();
      if (texto) {
        const b = alLeer ? batallaDeUrl(texto) : undefined;
        if (alLeer && b) {
          try { navigator.vibrate?.(120); } catch { /* sin vibración */ }
          cerrar();
          return alLeer(b);
        }
        const c = salaDeUrl(texto);
        if (c && alSala) {
          try { navigator.vibrate?.(120); } catch { /* sin vibración */ }
          cerrar();
          return alSala(c);
        }
        aviso.textContent = alLeer ? 'Ese QR no es de una batalla del cómic' : 'Ese QR no es el de la tele';
      }
    }
    setTimeout(buscar, 150);
  };

  navigator.mediaDevices
    ?.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
    .then((s) => {
      flujo = s;
      video.srcObject = s;
      return video.play();
    })
    .then(buscar)
    .catch(() => { aviso.textContent = 'No puedo usar la cámara. Dale permiso o usa la cámara del móvil.'; });
  if (!navigator.mediaDevices) aviso.textContent = 'Este navegador no deja usar la cámara aquí. Usa la cámara del móvil.';
}
