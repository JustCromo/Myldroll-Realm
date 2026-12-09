import * as Phaser from 'phaser';
import { COLORE_TESTO } from './colori.ts';
import { cornice } from './caricamento.ts';
import { audio } from './suoni.ts';

type Stato = 'bottone_normale' | 'bottone_sopra' | 'bottone_spento';

export interface OpzioniBottone {
  altezza?: number;
  dimensioneTesto?: number;
  /** Testo allineato a sinistra e a capo automatico (per bottoni con descrizioni lunghe). */
  aCapo?: boolean;
  /** Texture di un'icona 16×16 da mettere a sinistra del testo. */
  icona?: string;
}

/** Bottone: cornice 9-slice del pacchetto pixel + testo, cliccabile solo quando è attivo. */
export class Bottone {
  readonly contenitore: Phaser.GameObjects.Container;
  #sfondo: Phaser.GameObjects.NineSlice;
  #etichetta: Phaser.GameObjects.Text;
  #attivo = true;
  #selezionato = false;

  constructor(
    scena: Phaser.Scene,
    x: number,
    y: number,
    larghezza: number,
    testo: string,
    alClic: () => void,
    opzioni: OpzioniBottone = {},
  ) {
    const altezza = opzioni.altezza ?? 44;
    this.#sfondo = cornice(scena, 0, 0, larghezza, altezza, 'bottone_normale');
    const etichetta = scena.add.text(0, 0, testo, {
      fontFamily: 'sans-serif',
      fontSize: `${opzioni.dimensioneTesto ?? 18}px`,
      color: COLORE_TESTO,
      ...(opzioni.aCapo ? { wordWrap: { width: larghezza - 24 }, align: 'left' } : {}),
    });
    if (opzioni.aCapo) etichetta.setOrigin(0, 0.5).setX(-larghezza / 2 + 12);
    else etichetta.setOrigin(0.5);
    this.#etichetta = etichetta;
    const parti: Phaser.GameObjects.GameObject[] = [this.#sfondo, etichetta];
    if (opzioni.icona) {
      // Icona a sinistra, testo centrato nello spazio che resta.
      parti.push(scena.add.image(-larghezza / 2 + 15, 0, opzioni.icona));
      if (!opzioni.aCapo) etichetta.setX(12);
    }
    this.contenitore = scena.add.container(x, y, parti);

    this.#sfondo.setInteractive({ useHandCursor: true });
    this.#sfondo.on('pointerover', () => this.#attivo && this.#stato('bottone_sopra'));
    this.#sfondo.on('pointerout', () => this.#aggiorna());
    this.#sfondo.on('pointerup', () => {
      if (!this.#attivo) return;
      audio.suona('clic');
      alClic();
    });
  }

  /** Cambia la scritta del bottone. */
  set testo(valore: string) {
    this.#etichetta.setText(valore);
  }

  get attivo(): boolean {
    return this.#attivo;
  }

  set attivo(valore: boolean) {
    this.#attivo = valore;
    this.#etichetta.setAlpha(valore ? 1 : 0.55);
    this.#aggiorna();
  }

  /** Bottone "scelto" (es. la linguetta della pagina aperta): resta evidenziato. */
  set selezionato(valore: boolean) {
    this.#selezionato = valore;
    this.#aggiorna();
  }

  #aggiorna(): void {
    this.#stato(!this.#attivo ? 'bottone_spento' : this.#selezionato ? 'bottone_sopra' : 'bottone_normale');
  }

  #stato(stato: Stato): void {
    this.#sfondo.setTexture(`icona-${stato}`);
  }

  distruggi(): void {
    this.contenitore.destroy();
  }
}
