import './compat.ts';
import { iniciarMovil } from './movil.ts';
import { plantilla } from './plantilla.ts';
import type { Escena } from './protocolo.ts';
import { iniciarTele } from './tele.ts';
import './estilos.css';

// Quién es esta pantalla:
// - ?tele → la tele. ?jugar → jugador (es lo que lleva el QR de la tele).
// - Página principal en un ordenador → la tele (es el enlace que se abre en la tele).
// - Página principal en un móvil o tablet → se pregunta: cualquier aparato puede hacer de tele.
// - QR de una batalla en un móvil o tablet → jugador; si es la protagonista, la tele va allí.
// - Una batalla abierta en un ordenador → se pregunta.
document.body.insertAdjacentHTML('afterbegin', plantilla);
// La versión, siempre visible, para ver si ya ha llegado lo último: abajo a la izquierda en el
// móvil y, en la tele, dentro del recuadro del QR.
document.body.insertAdjacentHTML('beforeend', `<div id="version">v ${__VERSION__}</div>`);
const params = new URLSearchParams(location.search);
const batalla = Number(document.body.dataset.batalla || 0) as Escena;
const enMovil = matchMedia('(pointer: coarse)').matches;

if (params.has('tele')) iniciarTele(batalla);
else if (params.has('jugar') || (enMovil && batalla)) iniciarMovil(batalla);
else if (!batalla && !enMovil) iniciarTele(0);
else {
  const elegir = document.getElementById('elegir')!;
  document.getElementById('elegirTitulo')!.textContent = batalla ? `Batalla ${batalla}` : 'El tablero de María';
  elegir.hidden = false;
  document.getElementById('btnSoyTele')!.onclick = () => { elegir.hidden = true; iniciarTele(batalla); };
  document.getElementById('btnSoyJugador')!.onclick = () => { elegir.hidden = true; iniciarMovil(batalla); };
}
