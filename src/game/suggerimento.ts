import * as Phaser from 'phaser';
import { COLORE_TESTO } from './colori.ts';
import { cornice } from './caricamento.ts';

const PROFONDITA = 200;
const LARGHEZZA_MASSIMA = 280;
const MARGINE = 10;

/**
 * Riquadro di spiegazione che compare passando col mouse su un oggetto e segue il puntatore.
 * Uno solo per scena; il testo si chiede al momento (così è sempre aggiornato).
 */
export class Suggerimento {
  readonly #scena: Phaser.Scene;
  #fondo: Phaser.GameObjects.NineSlice | null = null;
  #testo: Phaser.GameObjects.Text | null = null;
  #larghezzaSchermo: number;
  #altezzaSchermo: number;

  constructor(scena: Phaser.Scene, larghezzaSchermo: number, altezzaSchermo: number) {
    this.#scena = scena;
    this.#larghezzaSchermo = larghezzaSchermo;
    this.#altezzaSchermo = altezzaSchermo;
  }

  /** Mostra `testo()` passando su `oggetto` (che diventa interattivo, se non lo era). */
  aggiungi(oggetto: Phaser.GameObjects.GameObject, testo: () => string | null): void {
    if (!oggetto.input) oggetto.setInteractive();
    oggetto.on('pointerover', (p: Phaser.Input.Pointer) => {
      const t = testo();
      if (t) this.mostra(t, p.x, p.y);
    });
    oggetto.on('pointermove', (p: Phaser.Input.Pointer) => this.#sposta(p.x, p.y));
    oggetto.on('pointerout', () => this.nascondi());
    oggetto.once('destroy', () => this.nascondi());
  }

  mostra(testo: string, x: number, y: number): void {
    this.nascondi();
    this.#testo = this.#scena.add
      .text(0, 0, testo, {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: COLORE_TESTO,
        lineSpacing: 2,
        wordWrap: { width: LARGHEZZA_MASSIMA - 2 * MARGINE },
      })
      .setDepth(PROFONDITA + 1);
    this.#fondo = cornice(this.#scena, 0, 0, this.#testo.width + 2 * MARGINE, this.#testo.height + 2 * MARGINE).setDepth(PROFONDITA);
    this.#sposta(x, y);
  }

  nascondi(): void {
    this.#fondo?.destroy();
    this.#testo?.destroy();
    this.#fondo = null;
    this.#testo = null;
  }

  /** Il riquadro sta in basso a destra del puntatore, o dall'altra parte se uscirebbe dallo schermo. */
  #sposta(x: number, y: number): void {
    if (!this.#fondo || !this.#testo) return;
    const l = this.#testo.width + 2 * MARGINE;
    const a = this.#testo.height + 2 * MARGINE;
    const sx = x + 16 + l > this.#larghezzaSchermo ? x - 12 - l : x + 16;
    const sy = y + 18 + a > this.#altezzaSchermo ? y - 8 - a : y + 18;
    this.#fondo.setPosition(sx + l / 2, sy + a / 2);
    this.#testo.setPosition(sx + MARGINE, sy + MARGINE);
  }
}
