import * as Phaser from 'phaser';
import type { Contenuti, TipoGiocatore } from '../engine/tipi.ts';
import { formatta, testi } from '../i18n/testi.ts';
import { chiaveAnimazione, scegliAvatar, sceltaBot, turnoDiScelta } from './avatar.ts';
import { Bottone } from './bottone.ts';
import { caricaGrafica, cornice, preparaGrafica } from './caricamento.ts';
import { COLORE_TESTO, COLORE_TESTO_SPENTO, numero, PALETTE } from './colori.ts';
import { caricaImmaginiMondo } from './disegnoMappa.ts';
import { disegnaSfondoMappa, disegnaTarga } from './scenaInizio.ts';
import { AVATAR } from './risorse.ts';
import { stile, stileEtichetta } from './testo.ts';
import type { DatiScenaPartita } from './scenaPartita.ts';

export interface DatiSceltaAvatar {
  contenuti: Contenuti;
  giocatori: { nome: string; tipo: TipoGiocatore }[];
  /** Seme della partita: decide le scelte dei bot. */
  seme: number;
  /** Riceve gli avatar scelti (uno per posto, tutti diversi) e prepara la partita da avviare. */
  alFine: (avatar: string[]) => DatiScenaPartita;
  indietro: () => void;
}

const LARGHEZZA = 1280;
const ALTEZZA = 720;
const COLONNE = 4;
const CARTA = { larghezza: 230, altezza: 196, passoX: 250, passoY: 214 };
/** Pausa prima della scelta di un bot, per vederla. */
const ATTESA_BOT = 700;


interface Carta {
  avatar: string;
  fondo: Phaser.GameObjects.NineSlice;
  sprite: Phaser.GameObjects.Sprite;
  proprietario: Phaser.GameObjects.Text;
}

/**
 * Scelta degli avatar a turno, nell'ordine dei posti: chi tocca clicca un avatar libero,
 * i bot scelgono da soli. Gli avatar presi restano visibili ma non si possono più scegliere.
 */
export class ScenaSceltaAvatar extends Phaser.Scene {
  private dati!: DatiSceltaAvatar;
  private scelti: (string | null)[] = [];
  private carte: Carta[] = [];
  private testoTurno!: Phaser.GameObjects.Text;
  private posti: { sprite: Phaser.GameObjects.Sprite; nome: Phaser.GameObjects.Text; ritratto: Phaser.GameObjects.Rectangle }[] = [];
  private finito = false;

  constructor() {
    super('SceltaAvatar');
  }

  init(dati: DatiSceltaAvatar): void {
    this.dati = dati;
    this.scelti = dati.giocatori.map(() => null);
    this.carte = [];
    this.posti = [];
    this.finito = false;
  }

  preload(): void {
    caricaImmaginiMondo(this);
    caricaGrafica(this, this.dati.contenuti);
  }

  /** Per la prova automatica: avatar scelti finora e di chi è il turno. */
  get statoScelta(): { scelti: (string | null)[]; turno: number | null } {
    return { scelti: [...this.scelti], turno: turnoDiScelta(this.scelti) };
  }

  create(): void {
    preparaGrafica(this, this.dati.contenuti);
    const cx = LARGHEZZA / 2;
    disegnaSfondoMappa(this);
    disegnaTarga(this, testi.sceltaAvatar.titolo, testi.sceltaAvatar.etichetta);

    const primaX = cx - ((COLONNE - 1) / 2) * CARTA.passoX;
    AVATAR.avatars.forEach((avatar, i) => {
      const x = primaX + (i % COLONNE) * CARTA.passoX;
      const y = 250 + Math.floor(i / COLONNE) * CARTA.passoY;
      const fondo = cornice(this, x, y, CARTA.larghezza, CARTA.altezza, 'bottone_normale');
      const sprite = this.add.sprite(x, y - 18, `avatar-${avatar}`, 0).setScale(4);
      sprite.play(chiaveAnimazione(avatar, 'fermo'));
      this.add.text(x, y + 56, testi.avatar[avatar as keyof typeof testi.avatar] ?? avatar, { ...stile(16) }).setOrigin(0.5);
      const proprietario = this.add.text(x, y + 78, '', stile(13, COLORE_TESTO_SPENTO)).setOrigin(0.5);
      const carta: Carta = { avatar, fondo, sprite, proprietario };
      this.carte.push(carta);
      fondo.setInteractive({ useHandCursor: true });
      fondo.on('pointerover', () => {
        if (!this.libera(carta)) return;
        fondo.setTexture('icona-bottone_sopra');
        sprite.play(chiaveAnimazione(avatar, 'cammina'));
      });
      fondo.on('pointerout', () => this.aggiornaCarta(carta));
      fondo.on('pointerup', () => this.sceltaUmano(avatar));
    });

    // In basso: di chi è il turno e i quattro posti con l'avatar scelto.
    cornice(this, cx, 642, 1100, 112);
    this.testoTurno = this.add.text(118, 618, '', stile(20, COLORE_TESTO, { larghezza: 300 })).setOrigin(0, 0);
    this.add.text(118, 662, testi.sceltaAvatar.aiuto, stile(11, COLORE_TESTO_SPENTO, { larghezza: 330 }));
    const passoPosti = 190;
    this.dati.giocatori.forEach((g, i) => {
      const x = 480 + i * passoPosti;
      const ritratto = this.add.rectangle(x + 30, 642, 60, 60, numero(PALETTE.pergamena)).setStrokeStyle(3, numero(PALETTE.terra));
      const sprite = this.add.sprite(x + 30, 642, `avatar-${AVATAR.avatars[0]}`, 0).setScale(2).setVisible(false);
      const nome = this.add.text(x + 68, 628, g.nome, stile(15)).setOrigin(0, 0);
      if (g.tipo === 'bot') this.add.text(x + 68, 650, testi.hud.bot, stileEtichetta(9, COLORE_TESTO_SPENTO));
      this.posti.push({ sprite, nome, ritratto });
    });

    new Bottone(this, 80, 36, 130, testi.sceltaAvatar.indietro, () => {
      if (!this.finito) this.dati.indietro();
    }, { altezza: 40, dimensioneTesto: 15 });

    this.prossimo();
  }

  private libera(carta: Carta): boolean {
    return !this.finito && !this.scelti.includes(carta.avatar) && this.turnoUmano();
  }

  private turnoUmano(): boolean {
    const turno = turnoDiScelta(this.scelti);
    return turno !== null && this.dati.giocatori[turno]?.tipo === 'umano';
  }

  private sceltaUmano(avatar: string): void {
    if (!this.turnoUmano() || this.finito) return;
    this.scegli(avatar);
  }

  private scegli(avatar: string): void {
    const turno = turnoDiScelta(this.scelti);
    if (turno === null) return;
    const nuovi = scegliAvatar(this.scelti, turno, avatar, AVATAR.avatars);
    if (!nuovi) return;
    this.scelti = nuovi;
    const carta = this.carte.find((c) => c.avatar === avatar);
    if (carta) {
      carta.proprietario.setText(formatta(testi.sceltaAvatar.preso, { nome: this.dati.giocatori[turno]!.nome }));
      carta.sprite.play(chiaveAnimazione(avatar, 'felice'));
      carta.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => this.aggiornaCarta(carta));
    }
    const posto = this.posti[turno];
    if (posto) posto.sprite.setTexture(`avatar-${avatar}`, 0).setVisible(true).play(chiaveAnimazione(avatar, 'fermo'));
    this.prossimo();
  }

  /** Aggiorna il testo del turno; se tocca a un bot sceglie lui dopo una pausa, se hanno scelto tutti si parte. */
  private prossimo(): void {
    for (const c of this.carte) this.aggiornaCarta(c);
    const turno = turnoDiScelta(this.scelti);
    if (turno === null) {
      this.finito = true;
      this.testoTurno.setText(testi.sceltaAvatar.pronti);
      this.time.delayedCall(500, () => {
        this.testoTurno.setText(testi.sceltaAvatar.preparazione);
        // Un attimo per mostrare il testo, poi la mappa si genera (richiede circa un secondo).
        this.time.delayedCall(60, () => this.scene.start('Partita', this.dati.alFine(this.scelti as string[])));
      });
      return;
    }
    const g = this.dati.giocatori[turno]!;
    this.posti.forEach((p, i) => p.ritratto.setFillStyle(numero(i === turno ? PALETTE.gloriaChiaro : PALETTE.pergamena)).setStrokeStyle(3, numero(i === turno ? PALETTE.contorno : PALETTE.terra)));
    if (g.tipo === 'bot') {
      this.testoTurno.setText(formatta(testi.sceltaAvatar.bot, { nome: g.nome }));
      this.time.delayedCall(ATTESA_BOT, () => {
        const scelta = sceltaBot(this.scelti, AVATAR.avatars, this.dati.seme);
        if (scelta) this.scegli(scelta);
      });
    } else {
      this.testoTurno.setText(formatta(testi.sceltaAvatar.turno, { nome: g.nome }));
    }
  }

  private aggiornaCarta(carta: Carta): void {
    const preso = this.scelti.includes(carta.avatar);
    carta.fondo.setTexture(preso ? 'icona-bottone_spento' : 'icona-bottone_normale');
    carta.sprite.setAlpha(preso ? 0.55 : 1);
    if (!carta.sprite.anims.isPlaying || carta.sprite.anims.currentAnim?.key !== chiaveAnimazione(carta.avatar, 'felice')) {
      carta.sprite.play(chiaveAnimazione(carta.avatar, 'fermo'), true);
    }
  }
}
