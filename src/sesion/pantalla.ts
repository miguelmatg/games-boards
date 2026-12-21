// Pantalla siempre encendida en el móvil mientras está abierta la web, para que no se bloquee en
// mitad de un juego. Se puede quitar en ⚙️ Ajustes (se guarda en ese móvil). Usa la Screen Wake
// Lock API: el sistema la suelta al cambiar de app o apagar la pantalla, así que se vuelve a pedir
// al volver. En navegadores sin ella (iPhone con iOS anterior a 16.4) no hace nada.

const CLAVE = 'pantallaEncendida';
export const pantallaEncendidaActiva = () => { try { return localStorage.getItem(CLAVE) !== 'no'; } catch { return true; } };

/** Si este navegador puede mantener la pantalla encendida. */
export const puedeMantenerPantalla = () => 'wakeLock' in navigator;

let bloqueo: WakeLockSentinel | undefined;
let pidiendo = false, montado = false;

async function pedir() {
  if (!pantallaEncendidaActiva() || !puedeMantenerPantalla() || document.visibilityState !== 'visible') return;
  if (bloqueo || pidiendo) return;
  pidiendo = true;
  try {
    const b = await navigator.wakeLock.request('screen');
    bloqueo = b;
    // El sistema lo suelta solo (al cambiar de app, apagar la pantalla…): se vuelve a pedir en
    // cuanto se pueda. No se fía de `released`, que algunos Safari no tienen.
    b.addEventListener('release', () => { if (bloqueo === b) bloqueo = undefined; });
    if (!pantallaEncendidaActiva()) soltar();
  } catch { /* sin permiso (ahorro de batería…): se reintenta en el siguiente toque */ }
  pidiendo = false;
}

function soltar() {
  const b = bloqueo;
  bloqueo = undefined;
  b?.release().catch(() => {});
}

/** Empieza a mantener la pantalla encendida (si está activado) y lo vuelve a pedir al volver a la web. */
export function mantenerPantalla() {
  if (montado) return;
  montado = true;
  void pedir();
  document.addEventListener('visibilitychange', () => { void pedir(); });
  // Algunos navegadores solo lo dan después de tocar la pantalla (Safari, al levantar el dedo):
  // se reintenta en cada toque. En captura, para que nada del juego lo pueda frenar.
  for (const ev of ['pointerdown', 'pointerup', 'click'])
    addEventListener(ev, () => { void pedir(); }, { capture: true, passive: true });
}

export function ponerPantallaEncendida(si: boolean) {
  try { localStorage.setItem(CLAVE, si ? 'si' : 'no'); } catch { /* sin guardar */ }
  if (si) void pedir(); else soltar();
}
