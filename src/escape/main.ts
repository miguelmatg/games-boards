import { findBattle } from '../battles.ts';
import { iniciarMovil } from './movil.ts';
import { iniciarTele } from './tele.ts';
import './escape.css';

// Quién es esta pantalla:
// - ?sala=… → móvil que se une a esa sala (salas al azar, para pruebas).
// - ?tele → la tele, que abre la partida.
// - Sin nada, con sala fija (/1/): en un móvil se entra directamente como jugador, que es lo que
//   pasa al escanear el QR impreso; en un ordenador se pregunta.
const params = new URLSearchParams(location.search);
const salaFija = document.body.dataset.salaFija;
const batalla = findBattle(Number(document.body.dataset.batalla));
const tele = () =>
  iniciarTele({ salaFija, textoFinal: batalla ? `Seguid leyendo en la página ${batalla.continuePage}.` : '' });
const salaUrl = params.get('sala');

if (salaUrl) iniciarMovil(salaUrl);
else if (params.has('tele') || !salaFija) tele();
else if (matchMedia('(pointer: coarse)').matches) {
  // En móvil o tablet se entra directo como jugador, pero se puede abrir como tele (por ejemplo,
  // para enviarla al Chromecast desde el móvil).
  document.getElementById('soyTele')!.hidden = false;
  iniciarMovil(salaFija);
}
else {
  const elegir = document.getElementById('elegir')!;
  elegir.hidden = false;
  document.getElementById('btnSoyTele')!.onclick = () => { elegir.hidden = true; tele(); };
  document.getElementById('btnSoyJugador')!.onclick = () => { elegir.hidden = true; iniciarMovil(salaFija); };
}
