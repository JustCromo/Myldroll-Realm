import * as Phaser from 'phaser';
import { contenutiDelGioco, mappaGenerata } from './data/contenuti.ts';
import { nuovaPartita } from './engine/partita.ts';
import { COLORE_SFONDO } from './game/colori.ts';
import { creaModulo } from './game/modulo.ts';
import { ALTEZZA, LARGHEZZA, ScenaPartita, type DatiScenaPartita } from './game/scenaPartita.ts';
import { ScenaFine } from './game/scenaFine.ts';

const contenuti = contenutiDelGioco();
const contenitoreModulo = document.querySelector<HTMLElement>('#impostazioni')!;
const contenitoreGioco = document.querySelector<HTMLElement>('#gioco')!;
let gioco: Phaser.Game | null = null;

function mostraModulo(): void {
  gioco?.destroy(true);
  gioco = null;
  contenitoreGioco.hidden = true;
  contenitoreModulo.hidden = false;
}

const modulo = creaModulo((impostazioni) => {
  // La mappa nasce dallo stesso seme della partita: stesso seme, stessa mappa e stessa partita.
  const { mappa, generata } = mappaGenerata(impostazioni.seme);
  const stato = nuovaPartita(
    { mappa, contenuti, giocatori: impostazioni.giocatori, turniTotali: impostazioni.turniTotali },
    impostazioni.seme,
  );
  contenitoreModulo.hidden = true;
  contenitoreGioco.hidden = false;

  const dati: DatiScenaPartita = { stato, generata, nuovaPartita: mostraModulo, velocita: impostazioni.velocita };
  gioco = new Phaser.Game({
    type: Phaser.AUTO,
    parent: contenitoreGioco,
    width: LARGHEZZA,
    height: ALTEZZA,
    backgroundColor: COLORE_SFONDO,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // Pixel nitidi: le texture pixel usano il filtro NEAREST (vedi ScenaPartita), il testo resta liscio.
    roundPixels: true,
    scene: [],
  });
  gioco.scene.add('Partita', ScenaPartita, true, dati);
  gioco.scene.add('Fine', ScenaFine, false);
});
contenitoreModulo.append(modulo);
mostraModulo();

// Solo in sviluppo: accesso in lettura per la prova automatica nel browser (tools/prova-browser.ts).
if (import.meta.env.DEV) {
  Object.assign(window, {
    __myldroll: {
      scenaAttiva: () => gioco?.scene.getScenes(true)[0]?.scene.key ?? null,
      stato: () => (gioco?.scene.getScene('Partita') as ScenaPartita | null)?.copiaStato ?? null,
      prontaPerUmano: () => (gioco?.scene.getScene('Partita') as ScenaPartita | null)?.prontaPerUmano ?? false,
    },
  });
}
