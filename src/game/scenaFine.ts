import * as Phaser from 'phaser';
import { classifica, vincitori } from '../engine/classifica.ts';
import { formatta, testi } from '../i18n/testi.ts';
import { Bottone } from './bottone.ts';
import { COLORE_EVIDENZA, COLORE_TESTO, COLORE_TESTO_SPENTO, coloreGiocatore } from './colori.ts';
import type { DatiScenaPartita } from './scenaPartita.ts';
import { LARGHEZZA } from './scenaPartita.ts';

/** Schermata finale: vincitori, classifica per Gloria, seme della partita. */
export class ScenaFine extends Phaser.Scene {
  private dati!: DatiScenaPartita;

  constructor() {
    super('Fine');
  }

  init(dati: DatiScenaPartita): void {
    this.dati = dati;
  }

  create(): void {
    const { stato, nuovaPartita } = this.dati;
    const centro = LARGHEZZA / 2;
    const stile = { fontFamily: 'sans-serif', color: COLORE_TESTO };

    this.add.text(centro, 70, testi.fine.titolo, { ...stile, fontSize: '40px' }).setOrigin(0.5);

    const primi = vincitori(stato);
    const nomi = primi.map((g) => g.nome).join(', ');
    const modello = primi.length > 1 ? testi.fine.pareggio : testi.fine.vince;
    this.add
      .text(centro, 130, formatta(modello, { nomi }), { ...stile, fontSize: '26px', color: COLORE_EVIDENZA })
      .setOrigin(0.5);

    classifica(stato).forEach((riga, i) => {
      const y = 210 + i * 64;
      const indice = stato.giocatori.indexOf(riga.giocatore);
      const nome = formatta(testi.fine.riga, { posto: riga.posto, nome: riga.giocatore.nome });
      const dati = [
        formatta(testi.partita.gloria, { valore: riga.giocatore.gloria }),
        formatta(testi.partita.monete, { valore: riga.giocatore.monete }),
        formatta(testi.partita.caselle, { valore: riga.giocatore.casellePercorse }),
      ].join('  ·  ');
      this.add.circle(centro - 250, y + 16, 12, coloreGiocatore(indice)).setStrokeStyle(2, 0x000000);
      this.add.text(centro - 225, y, nome, { ...stile, fontSize: '24px' });
      this.add.text(centro + 10, y + 4, dati, { ...stile, fontSize: '18px', color: COLORE_TESTO_SPENTO });
    });

    this.add
      .text(centro, 500, formatta(testi.fine.seme, { seme: stato.semeIniziale }), {
        ...stile,
        fontSize: '14px',
        color: COLORE_TESTO_SPENTO,
      })
      .setOrigin(0.5);

    new Bottone(this, centro, 580, 280, testi.fine.nuova, () => nuovaPartita());
  }
}
