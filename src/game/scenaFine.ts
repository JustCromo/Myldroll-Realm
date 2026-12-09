import * as Phaser from 'phaser';
import { classifica, vincitori } from '../engine/classifica.ts';
import { inTestaPerTitolo } from '../engine/flusso.ts';
import { nomeTitolo } from './descrizioni.ts';
import { formatta, testi } from '../i18n/testi.ts';
import { chiaveAnimazione } from './avatar.ts';
import { Bottone } from './bottone.ts';
import { COLORE_TESTO, COLORE_TESTO_SPENTO, PALETTE } from './colori.ts';
import { AVATAR } from './risorse.ts';
import type { DatiScenaPartita } from './scenaPartita.ts';
import { audio } from './suoni.ts';
import { LARGHEZZA } from './scenaPartita.ts';

/** Schermata finale: vincitori, classifica per Gloria, seme della partita. Le texture le carica la scena Partita. */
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
    audio.suona('fanfara');
    const centro = LARGHEZZA / 2;
    const stile = { fontFamily: 'sans-serif', color: COLORE_TESTO };

    this.add.text(centro, 56, testi.fine.titolo, { ...stile, fontSize: '40px' }).setOrigin(0.5);

    const primi = vincitori(stato);
    const nomi = primi.map((g) => g.nome).join(', ');
    const modello = primi.length > 1 ? testi.fine.pareggio : testi.fine.vince;
    this.add
      .text(centro, 108, formatta(modello, { nomi }), { ...stile, fontSize: '26px', color: PALETTE.gole, fontStyle: 'bold' })
      .setOrigin(0.5);

    classifica(stato).forEach((riga, i) => {
      const y = 186 + i * 98;
      const avatar = riga.giocatore.avatar && AVATAR.avatars.includes(riga.giocatore.avatar) ? riga.giocatore.avatar : null;
      if (avatar) {
        const sprite = this.add.sprite(centro - 290, y + 12, `avatar-${avatar}`, 0).setScale(3);
        sprite.play(chiaveAnimazione(avatar, riga.posto === 1 ? 'felice' : 'fermo'));
        if (riga.posto === 1) sprite.anims.repeat = -1;
      }
      const nome = formatta(testi.fine.riga, { posto: riga.posto, nome: riga.giocatore.nome });
      const dati = [
        formatta(testi.partita.gloria, { valore: riga.giocatore.gloria }),
        formatta(testi.partita.monete, { valore: riga.giocatore.monete }),
        formatta(testi.partita.caselle, { valore: riga.giocatore.casellePercorse }),
      ].join('  ·  ');
      this.add.text(centro - 220, y - 4, nome, { ...stile, fontSize: '26px' });
      this.add.text(centro + 20, y, dati, { ...stile, fontSize: '18px', color: COLORE_TESTO_SPENTO });
    });

    // Titoli assegnati (la Gloria è già nel totale).
    if (stato.titoli.length > 0) {
      const righe = stato.titoli.map((id) => {
        const testa = inTestaPerTitolo(stato, id);
        return testa.giocatori.length === 0
          ? formatta(testi.fine.nessunTitolo, { titolo: nomeTitolo(id) })
          : formatta(testi.fine.titoloRiga, { titolo: nomeTitolo(id), nomi: testa.giocatori.map((g) => g.nome).join(', '), valore: testa.valore });
      });
      this.add
        .text(centro, 572, `${testi.fine.titoli}: ${righe.join('   ·   ')}`, { ...stile, fontSize: '16px' })
        .setOrigin(0.5);
    }

    this.add
      .text(centro, 606, formatta(testi.fine.seme, { seme: stato.semeIniziale }), {
        ...stile,
        fontSize: '14px',
        color: COLORE_TESTO_SPENTO,
      })
      .setOrigin(0.5);

    new Bottone(this, centro, 655, 280, testi.fine.nuova, () => nuovaPartita());
  }
}
