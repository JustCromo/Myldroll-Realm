import * as Phaser from 'phaser';
import { contenutiDelGioco, mappaGenerata } from './data/contenuti.ts';
import { nuovaPartita } from './engine/partita.ts';
import { elencoBottoni } from './game/bottone.ts';
import { COLORE_SFONDO } from './game/colori.ts';
import { ScenaInizio, type DatiInizio, type ImpostazioniValide } from './game/scenaInizio.ts';
import { ALTEZZA, LARGHEZZA, ScenaPartita, type DatiScenaPartita } from './game/scenaPartita.ts';
import { ScenaFine } from './game/scenaFine.ts';
import { ScenaSceltaAvatar, type DatiSceltaAvatar } from './game/scenaSceltaAvatar.ts';
import { caricaFont } from './game/testo.ts';

const contenuti = contenutiDelGioco();
const contenitoreGioco = document.querySelector<HTMLElement>('#gioco')!;
let gioco: Phaser.Game | null = null;

/** Prima gli avatar, a turno; poi la partita. */
function preparaScelta(impostazioni: ImpostazioniValide): DatiSceltaAvatar {
  const scelta: DatiSceltaAvatar = {
    contenuti,
    giocatori: impostazioni.giocatori,
    seme: impostazioni.seme,
    indietro: ricomincia,
    alFine: (avatar) => {
      // La mappa nasce dallo stesso seme della partita: stesso seme, stessa mappa e stessa partita.
      const { mappa, generata } = mappaGenerata(impostazioni.seme);
      const giocatori = impostazioni.giocatori.map((g, i) => ({ ...g, avatar: avatar[i]! }));
      const stato = nuovaPartita({ mappa, contenuti, giocatori, turniTotali: impostazioni.turniTotali }, impostazioni.seme);
      const dati: DatiScenaPartita = { stato, generata, nuovaPartita: ricomincia, velocita: impostazioni.velocita };
      return dati;
    },
  };
  return scelta;
}

/** Gioco nuovo da zero (niente resti della partita prima) sulla schermata iniziale. */
function ricomincia(): void {
  gioco?.destroy(true);
  gioco = new Phaser.Game({
    type: Phaser.AUTO,
    parent: contenitoreGioco,
    width: LARGHEZZA,
    height: ALTEZZA,
    backgroundColor: COLORE_SFONDO,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // Campi di testo della schermata iniziale: input HTML sopra il canvas.
    dom: { createContainer: true },
    // Pixel nitidi: le texture pixel usano il filtro NEAREST.
    roundPixels: true,
    scene: [],
  });
  const inizio: DatiInizio = { contenuti, alInizio: preparaScelta };
  gioco.scene.add('Inizio', ScenaInizio, true, inizio);
  gioco.scene.add('SceltaAvatar', ScenaSceltaAvatar, false);
  gioco.scene.add('Partita', ScenaPartita, false);
  gioco.scene.add('Fine', ScenaFine, false);
}

// I testi si disegnano subito: prima si aspetta il font pixel.
void caricaFont().then(ricomincia);

// Solo in sviluppo: accesso in lettura per la prova automatica nel browser (tools/prova-browser.ts).
if (import.meta.env.DEV) {
  Object.assign(window, {
    __myldroll: {
      bottoni: () => {
        const scena = gioco?.scene.getScenes(true)[0];
        return scena ? elencoBottoni(scena) : [];
      },
      scenaAttiva: () => gioco?.scene.getScenes(true)[0]?.scene.key ?? null,
      sceltaAvatar: () => (gioco?.scene.getScene('SceltaAvatar') as ScenaSceltaAvatar | null)?.statoScelta ?? null,
      stato: () => (gioco?.scene.getScene('Partita') as ScenaPartita | null)?.copiaStato ?? null,
      provaZoneReame: (drago: string) => (gioco?.scene.getScene('Partita') as ScenaPartita | null)?.provaZoneReame(drago),
      provaFinestra: (tipo: string) => (gioco?.scene.getScene('Partita') as ScenaPartita | null)?.provaFinestra(tipo),
      soloMappa: () => (gioco?.scene.getScene('Partita') as ScenaPartita | null)?.soloMappa(),
      prontaPerUmano: () => (gioco?.scene.getScene('Partita') as ScenaPartita | null)?.prontaPerUmano ?? false,
    },
  });
}
