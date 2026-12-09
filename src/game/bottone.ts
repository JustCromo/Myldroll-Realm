import * as Phaser from 'phaser';
import { COLORE_BORDO, COLORE_TESTO, numero, PALETTE } from './colori.ts';

const SFONDO = numero(PALETTE.sentiero);
const SFONDO_SOPRA = numero(PALETTE.gloriaChiaro);

export interface OpzioniBottone {
  altezza?: number;
  dimensioneTesto?: number;
  /** Testo allineato a sinistra e a capo automatico (per bottoni con descrizioni lunghe). */
  aCapo?: boolean;
}

/** Bottone semplice: rettangolo + testo, cliccabile solo quando è attivo. */
export class Bottone {
  readonly contenitore: Phaser.GameObjects.Container;
  #sfondo: Phaser.GameObjects.Rectangle;
  #attivo = true;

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
    this.#sfondo = scena.add.rectangle(0, 0, larghezza, altezza, SFONDO).setStrokeStyle(2, COLORE_BORDO);
    const etichetta = scena.add.text(0, 0, testo, {
      fontFamily: 'sans-serif',
      fontSize: `${opzioni.dimensioneTesto ?? 18}px`,
      color: COLORE_TESTO,
      ...(opzioni.aCapo ? { wordWrap: { width: larghezza - 24 }, align: 'left' } : {}),
    });
    if (opzioni.aCapo) etichetta.setOrigin(0, 0.5).setX(-larghezza / 2 + 12);
    else etichetta.setOrigin(0.5);
    this.contenitore = scena.add.container(x, y, [this.#sfondo, etichetta]);

    this.#sfondo.setInteractive({ useHandCursor: true });
    this.#sfondo.on('pointerover', () => this.#attivo && this.#sfondo.setFillStyle(SFONDO_SOPRA));
    this.#sfondo.on('pointerout', () => this.#sfondo.setFillStyle(SFONDO));
    this.#sfondo.on('pointerup', () => {
      if (this.#attivo) alClic();
    });
  }

  get attivo(): boolean {
    return this.#attivo;
  }

  set attivo(valore: boolean) {
    this.#attivo = valore;
    this.contenitore.setAlpha(valore ? 1 : 0.45);
    if (!valore) this.#sfondo.setFillStyle(SFONDO);
  }

  distruggi(): void {
    this.contenitore.destroy();
  }
}
