import * as Phaser from 'phaser';
import { classifica, vincitori } from '../engine/classifica.ts';
import { inTestaPerTitolo } from '../engine/flusso.ts';
import { nomeTitolo } from './descrizioni.ts';
import { formatta, testi } from '../i18n/testi.ts';
import { chiaveAnimazione } from './avatar.ts';
import { Bottone } from './bottone.ts';
import { COLORE_TESTO, COLORE_TESTO_SPENTO, numero, PALETTE } from './colori.ts';
import { cornice } from './caricamento.ts';
import { stile, stileEtichetta } from './testo.ts';
import { AVATAR } from './risorse.ts';
import type { DatiScenaPartita } from './scenaPartita.ts';
import { audio } from './suoni.ts';
import { ALTEZZA, LARGHEZZA } from './scenaPartita.ts';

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
    this.disegnaSfondo();

    const primi = vincitori(stato);
    const nomi = primi.map((g) => g.nome).join(', ');
    const modello = primi.length > 1 ? testi.fine.pareggio : testi.fine.vince;
    cornice(this, centro, 70, 560, 104, 'bottone_sopra');
    this.add.text(centro, 24, formatta(modello, { nomi }), stile(30)).setOrigin(0.5, 0);
    this.add.text(centro, 90, testi.fine.titolo.toUpperCase(), stileEtichetta(12, COLORE_TESTO_SPENTO)).setOrigin(0.5, 0);

    // Una scheda per giocatore, in ordine di Gloria; chi vince è dorato.
    const L = 760;
    const sinistra = centro - L / 2;
    classifica(stato).forEach((riga, i) => {
      const y = 140 + i * 94;
      const g = riga.giocatore;
      cornice(this, centro, y + 44, L, 88, riga.posto === 1 ? 'bottone_sopra' : 'cornice_pannello');
      this.add.text(sinistra + 34, y + 44, `${riga.posto}°`, stile(26)).setOrigin(0.5);
      this.add.rectangle(sinistra + 100, y + 44, 68, 68, numero(PALETTE.crema)).setStrokeStyle(3, numero(PALETTE.contorno));
      const avatar = g.avatar && AVATAR.avatars.includes(g.avatar) ? g.avatar : null;
      if (avatar) {
        const sprite = this.add.sprite(sinistra + 100, y + 44, `avatar-${avatar}`, 0).setScale(2);
        sprite.play(chiaveAnimazione(avatar, riga.posto === 1 ? 'felice' : 'fermo'));
        if (riga.posto === 1) sprite.anims.repeat = -1;
      }
      this.add.text(sinistra + 150, y + 22, g.nome, stile(22)).setOrigin(0, 0.5);
      if (g.tipo === 'bot') this.add.text(sinistra + 150, y + 46, testi.hud.bot, stileEtichetta(9, COLORE_TESTO_SPENTO));
      // Gloria grande, poi Monete e caselle percorse.
      const valori: [string, number, number][] = [
        ['oggetto-gloria', g.gloria, 30],
        ['icona-moneta', g.monete, 20],
      ];
      let x = sinistra + 400;
      for (const [icona, valore, dimensione] of valori) {
        if (this.textures.exists(icona)) this.add.image(x, y + 44, icona).setScale(2);
        this.add.text(x + 22, y + 44, String(valore), stile(dimensione)).setOrigin(0, 0.5);
        x += 130;
      }
      this.add
        .text(sinistra + L - 24, y + 44, formatta(testi.partita.caselle, { valore: g.casellePercorse }), stile(14, COLORE_TESTO_SPENTO))
        .setOrigin(1, 0.5);
    });

    // Titoli assegnati (la Gloria è già nel totale).
    const yBasso = 140 + stato.giocatori.length * 94 + 4;
    if (stato.titoli.length > 0) {
      const righe = stato.titoli.map((id) => {
        const testa = inTestaPerTitolo(stato, id);
        return testa.giocatori.length === 0
          ? formatta(testi.fine.nessunTitolo, { titolo: nomeTitolo(id) })
          : formatta(testi.fine.titoloRiga, { titolo: nomeTitolo(id), nomi: testa.giocatori.map((p) => p.nome).join(', '), valore: testa.valore });
      });
      cornice(this, centro, yBasso + 24, L, 48);
      this.add.text(centro, yBasso + 24, `${testi.fine.titoli}: ${righe.join('   ·   ')}`, stile(14, COLORE_TESTO, { larghezza: L - 40, allinea: 'center' })).setOrigin(0.5);
    }
    this.add
      .text(centro, 612, formatta(testi.fine.seme, { seme: stato.semeIniziale }), stile(13, PALETTE.crema, { bordo: PALETTE.contorno }))
      .setOrigin(0.5);

    new Bottone(this, centro, 664, 280, testi.fine.nuova, () => nuovaPartita(), { principale: true });
  }

  /** La mappa appena giocata (texture lasciata dalla scena Partita), velata di scuro. */
  private disegnaSfondo(): void {
    this.cameras.main.setBackgroundColor(PALETTE.contorno);
    if (this.textures.exists('mondo')) {
      const sfondo = this.add.image(LARGHEZZA / 2, ALTEZZA / 2, 'mondo');
      sfondo.setScale(Math.max(LARGHEZZA / sfondo.width, ALTEZZA / sfondo.height));
    }
    this.add.rectangle(0, 0, LARGHEZZA, ALTEZZA, numero(PALETTE.contorno), 0.5).setOrigin(0, 0);
  }
}
