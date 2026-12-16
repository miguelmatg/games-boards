import { iniciarMovil } from './movil.ts';
import { plantilla } from './plantilla.ts';
import type { Escena } from './protocolo.ts';
import { iniciarTele } from './tele.ts';
import './estilos.css';

// Quién es esta pantalla:
// - ?tele → la tele. ?jugar → un móvil.
// - Página principal en un ordenador → la tele (es el enlace que se abre en la tele).
// - En un móvil o tablet → jugador. Si viene del QR de una batalla, pide a la tele ir allí.
// - Una batalla abierta en un ordenador → se pregunta.
document.body.insertAdjacentHTML('afterbegin', plantilla);
const params = new URLSearchParams(location.search);
const batalla = Number(document.body.dataset.batalla || 0) as Escena;
const enMovil = matchMedia('(pointer: coarse)').matches;

if (params.has('tele')) iniciarTele(batalla);
else if (params.has('jugar') || enMovil) iniciarMovil(batalla || undefined);
else if (!batalla) iniciarTele(0);
else {
  const elegir = document.getElementById('elegir')!;
  document.getElementById('elegirTitulo')!.textContent = `Batalla ${batalla}`;
  elegir.hidden = false;
  document.getElementById('btnSoyTele')!.onclick = () => { elegir.hidden = true; iniciarTele(batalla); };
  document.getElementById('btnSoyJugador')!.onclick = () => { elegir.hidden = true; iniciarMovil(batalla); };
}
