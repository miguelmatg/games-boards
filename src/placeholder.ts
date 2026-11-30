import { findBattle } from './battles.ts';
import './styles.css';

// Completa la página provisional con la página del cómic donde se sigue leyendo.
const main = document.querySelector<HTMLElement>('main[data-battle]');
const battle = main ? findBattle(Number(main.dataset.battle)) : undefined;
const target = document.querySelector<HTMLElement>('[data-continue]');

if (battle && target) {
  target.textContent = `Sigue leyendo en la página ${battle.continuePage}`;
  target.hidden = false;
}
