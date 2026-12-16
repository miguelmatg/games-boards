// Vibración del móvil, que cada uno puede quitar en ⚙️ Ajustes (se guarda en ese móvil).

const CLAVE = 'vibracion';
export const vibracionActiva = () => { try { return localStorage.getItem(CLAVE) !== 'no'; } catch { return true; } };
export const ponerVibracion = (si: boolean) => { try { localStorage.setItem(CLAVE, si ? 'si' : 'no'); } catch { /* sin guardar */ } };

export function vibrar(ms: number | number[]) {
  if (!vibracionActiva()) return;
  try { navigator.vibrate?.(ms); } catch { /* sin vibración */ }
}
