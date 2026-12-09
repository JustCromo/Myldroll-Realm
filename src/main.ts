import * as Phaser from 'phaser';
import { contenutiDelGioco, mappaGenerata } from './data/contenuti.ts';
import { nuovaPartita } from './engine/partita.ts';
import { COLORE_SFONDO } from './game/colori.ts';
import { creaModulo } from './game/modulo.ts';
import { ALTEZZA, LARGHEZZA, ScenaPartita, type DatiScenaPartita } from './game/scenaPartita.ts';
import { ScenaFine } from './game/scenaFine.ts';
import { ScenaSceltaAvatar, type DatiSceltaAvatar } from './game/scenaSceltaAvatar.ts';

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
  contenitoreModulo.hidden = true;
  contenitoreGioco.hidden = false;

  // Prima gli avatar, a turno; poi la partita.
  const scelta: DatiSceltaAvatar = {
    contenuti,
    giocatori: impostazioni.giocatori,
    seme: impostazioni.seme,
    indietro: mostraModulo,
    alFine: (avatar) => {
      // La mappa nasce dallo stesso seme della partita: stesso seme, stessa mappa e stessa partita.
      const { mappa, generata } = mappaGenerata(impostazioni.seme);
      const giocatori = impostazioni.giocatori.map((g, i) => ({ ...g, avatar: avatar[i]! }));
      const stato = nuovaPartita({ mappa, contenuti, giocatori, turniTotali: impostazioni.turniTotali }, impostazioni.seme);
      const dati: DatiScenaPartita = { stato, generata, nuovaPartita: mostraModulo, velocita: impostazioni.velocita };
      return dati;
    },
  };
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
  gioco.scene.add('SceltaAvatar', ScenaSceltaAvatar, true, scelta);
  gioco.scene.add('Partita', ScenaPartita, false);
  gioco.scene.add('Fine', ScenaFine, false);
});
contenitoreModulo.append(modulo);
mostraModulo();

// Solo in sviluppo: accesso in lettura per la prova automatica nel browser (tools/prova-browser.ts).
if (import.meta.env.DEV) {
  Object.assign(window, {
    __myldroll: {
      scenaAttiva: () => gioco?.scene.getScenes(true)[0]?.scene.key ?? null,
      sceltaAvatar: () => (gioco?.scene.getScene('SceltaAvatar') as ScenaSceltaAvatar | null)?.statoScelta ?? null,
      stato: () => (gioco?.scene.getScene('Partita') as ScenaPartita | null)?.copiaStato ?? null,
      provaZoneReame: (drago: string) => (gioco?.scene.getScene('Partita') as ScenaPartita | null)?.provaZoneReame(drago),
      soloMappa: () => (gioco?.scene.getScene('Partita') as ScenaPartita | null)?.soloMappa(),
      prontaPerUmano: () => (gioco?.scene.getScene('Partita') as ScenaPartita | null)?.prontaPerUmano ?? false,
    },
  });
}
