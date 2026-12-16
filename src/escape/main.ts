import { iniciarMovil } from './movil.ts';
import { iniciarTele } from './tele.ts';
import './escape.css';

// Con ?sala= somos un móvil que se une; sin él, somos la tele que crea la partida.
const sala = new URLSearchParams(location.search).get('sala');
if (sala) iniciarMovil(sala);
else iniciarTele();
