// Números para pantalla: se abrevian con k, M, B… y nunca pasan de 5 cifras contando los decimales
// (por ejemplo 7,5 · 640 · 1,23k · 12,3k · 123k · 4,56M), para que no se rompa el diseño.

const SUFIJOS = ['', 'k', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

export function formato(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n < 999.5) return (n < 10 ? Math.round(n * 10) / 10 : Math.round(n)).toLocaleString('es');
  let i = Math.min(SUFIJOS.length - 1, Math.floor(Math.log10(n) / 3));
  let m = n / 1000 ** i;
  // Si al redondear llega a 1000, pasa al siguiente sufijo.
  const dec = (v: number) => (v < 10 ? 2 : v < 100 ? 1 : 0);
  if (Number(m.toFixed(dec(m))) >= 1000 && i < SUFIJOS.length - 1) { i++; m = n / 1000 ** i; }
  return `${m.toLocaleString('es', { minimumFractionDigits: dec(m), maximumFractionDigits: dec(m) })}${SUFIJOS[i]}`;
}
