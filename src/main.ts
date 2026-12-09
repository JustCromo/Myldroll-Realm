import { testi } from './i18n/testi.ts';

// Segnaposto: la scena Phaser arriva nella tappa 2.
const radice = document.querySelector<HTMLElement>('#gioco');
if (radice) {
  const titolo = document.createElement('h1');
  titolo.textContent = testi.titolo;
  const nota = document.createElement('p');
  nota.textContent = testi.inCostruzione;
  radice.append(titolo, nota);
}
