/**
 * Pezzi fissi dell'interfaccia di gioco (layout "Tavolo"): schede dei giocatori a sinistra,
 * targa del turno in alto, diario in basso a sinistra, icone disegnate a pixel.
 */
import * as Phaser from 'phaser';
import type { Giocatore } from '../engine/tipi.ts';
import { formatta, testi } from '../i18n/testi.ts';
import { chiaveAnimazione } from './avatar.ts';
import { cornice } from './caricamento.ts';
import { COLORE_TESTO, COLORE_TESTO_SPENTO, numero, PALETTE } from './colori.ts';
import type { Suggerimento } from './suggerimento.ts';
import { stile, stileEtichetta } from './testo.ts';

export const SCHEDA = { larghezza: 264, altezza: 86, passo: 92, x: 10, y: 10, fuori: 10 };

/** Icone fatte a pixel nel codice (bottoni in alto, segni di riuscita): si creano una volta. */
export function creaIconeHud(scena: Phaser.Scene): void {
  const palette = { K: PALETTE.contorno, W: PALETTE.crema, Y: PALETTE.gloria, G: PALETTE.fortuna, R: PALETTE.sfortuna, S: PALETTE.pietra };
  const icone: Record<string, string[]> = {
    'hud-suono': ['....K.....', '...KK..K..', 'KKKWK...K.', 'KWWWK.K.K.', 'KWWWK.K.K.', 'KKKWK...K.', '...KK..K..', '....K.....'],
    'hud-muto': ['....K.....', '...KK.....', 'KKKWK.R..R', 'KWWWK..RR.', 'KWWWK..RR.', 'KKKWK.R..R', '...KK.....', '....K.....'],
    'hud-centra': ['...KKKK...', '..K....K..', '.K......K.', 'K...KK...K', 'K..KYYK..K', 'K..KYYK..K', 'K...KK...K', '.K......K.', '..K....K..', '...KKKK...'],
    'hud-ok': ['.........KK', '........KGK', '.......KGK.', 'KK....KGK..', 'KGK..KGK...', '.KGKKGK....', '..KGGK.....', '...KK......'],
    'hud-ko': ['KK....KK', 'KRK..KRK', '.KRKKRK.', '..KRRK..', '..KRRK..', '.KRKKRK.', 'KRK..KRK', 'KK....KK'],
  };
  for (const [chiave, dati] of Object.entries(icone)) {
    if (scena.textures.exists(chiave)) continue;
    const larghezza = Math.max(...dati.map((r) => r.length));
    const tela = scena.textures.createCanvas(chiave, larghezza * 2, dati.length * 2);
    if (!tela) continue;
    const c = tela.getContext();
    dati.forEach((riga, y) =>
      [...riga].forEach((ch, x) => {
        const colore = palette[ch as keyof typeof palette];
        if (!colore) return;
        c.fillStyle = colore;
        c.fillRect(x * 2, y * 2, 2, 2);
      }),
    );
    tela.refresh();
  }
}

/** Tacche: `fatte` su `totale`, piene d'oro (o del colore dato), vuote color pergamena. */
export function disegnaTacche(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  larghezza: number,
  fatte: number,
  totale: number,
  colore: string = PALETTE.gloria,
  corrente = -1,
): void {
  const passo = Math.floor(larghezza / Math.max(1, totale));
  // Troppe tacche per vederle una a una: una barra che si riempie.
  if (passo < 7) {
    g.fillStyle(numero(PALETTE.contorno)).fillRect(x, y, larghezza, 12);
    g.fillStyle(numero(PALETTE.pergamena)).fillRect(x + 2, y + 2, larghezza - 4, 8);
    g.fillStyle(numero(colore)).fillRect(x + 2, y + 2, Math.round(((larghezza - 4) * Math.min(fatte, totale)) / Math.max(1, totale)), 8);
    return;
  }
  const lato = Math.max(2, passo - (passo >= 8 ? 4 : 1));
  for (let i = 0; i < totale; i++) {
    const riempimento = i < fatte ? colore : i === corrente ? PALETTE.gloriaChiaro : PALETTE.pergamena;
    g.fillStyle(numero(PALETTE.contorno)).fillRect(x + i * passo, y, lato, 12);
    g.fillStyle(numero(riempimento)).fillRect(x + i * passo + 2, y + 2, lato - 4 > 0 ? lato - 4 : 1, 8);
  }
}

/** Scheda di un giocatore: ritratto, nome, Gloria e Monete grandi, statistiche, posti degli oggetti. */
export class SchedaGiocatore {
  readonly contenitore: Phaser.GameObjects.Container;
  readonly #fondo: Phaser.GameObjects.NineSlice;
  readonly #ritratto: Phaser.GameObjects.Rectangle;
  readonly #avatar: Phaser.GameObjects.Sprite;
  readonly #nome: Phaser.GameObjects.Text;
  readonly #etichetta: Phaser.GameObjects.Text;
  readonly #valori: Phaser.GameObjects.Text[] = [];
  readonly #oggetti: Phaser.GameObjects.Image[] = [];
  readonly #avatarId: string;
  readonly #y: number;
  #attivo: boolean | null = null;

  constructor(
    scena: Phaser.Scene,
    indice: number,
    avatar: string,
    maxUsabili: number,
    suggerimento: Suggerimento,
    alClic: () => void,
    spiegazione: (chiave: string) => string,
  ) {
    const { larghezza: L, altezza: H } = SCHEDA;
    this.#avatarId = avatar;
    this.#y = SCHEDA.y + indice * SCHEDA.passo;
    this.#fondo = cornice(scena, L / 2, H / 2, L, H);
    this.#ritratto = scena.add.rectangle(38, 38, 60, 60, numero(PALETTE.crema)).setStrokeStyle(3, numero(PALETTE.contorno));
    this.#avatar = scena.add.sprite(38, 38, `avatar-${avatar}`, 0).setScale(2);
    const posto = scena.add.text(12, 56, String(indice + 1), stileEtichetta(10, COLORE_TESTO_SPENTO));
    this.#nome = scena.add.text(78, 4, '', stile(17));
    this.#etichetta = scena.add.text(0, 10, '', stileEtichetta(9, COLORE_TESTO_SPENTO));
    const parti: Phaser.GameObjects.GameObject[] = [this.#fondo, this.#ritratto, this.#avatar, posto, this.#nome, this.#etichetta];
    // Gloria e Monete in grande.
    const grandi: [string, string, number][] = [['oggetto-gloria', 'gloria', 78], ['icona-moneta', 'monete', 146]];
    for (const [icona, chiave, x] of grandi) {
      parti.push(scena.add.image(x + 16, 42, icona).setScale(2));
      const t = scena.add.text(x + 36, 42, '', stile(22)).setOrigin(0, 0.5);
      this.#valori.push(t);
      parti.push(t);
      const zona = scena.add.zone(x + 30, 42, 64, 32);
      suggerimento.aggiungi(zona, () => spiegazione(chiave));
      zona.on('pointerup', alClic);
      parti.push(zona);
    }
    // Statistiche piccole.
    const piccole: [string, string][] = [['icona-forza', 'forza'], ['icona-fortuna', 'fortuna'], ['icona-astuzia', 'astuzia'], ['icona-aggiusto', 'aggiusti'], ['icona-reliquia', 'reliquie']];
    piccole.forEach(([icona, chiave], k) => {
      const x = 76 + k * 30;
      parti.push(scena.add.image(x + 8, H - 15, icona));
      const t = scena.add.text(x + 17, H - 15, '', stile(13)).setOrigin(0, 0.5);
      this.#valori.push(t);
      parti.push(t);
      const zona = scena.add.zone(x + 13, H - 15, 28, 20);
      suggerimento.aggiungi(zona, () => spiegazione(chiave));
      zona.on('pointerup', alClic);
      parti.push(zona);
    });
    // Posti degli oggetti a destra.
    for (let k = 0; k < maxUsabili; k++) {
      const y = 16 + k * 22;
      parti.push(scena.add.rectangle(L - 20, y, 20, 18, numero(PALETTE.pergamena)).setStrokeStyle(2, numero(PALETTE.terra)));
      const icona = scena.add.image(L - 20, y, 'oggetto-gloria').setVisible(false);
      this.#oggetti.push(icona);
      parti.push(icona);
    }
    this.contenitore = scena.add.container(SCHEDA.x, this.#y, parti).setDepth(10);
    this.#fondo.setInteractive({ useHandCursor: true }).on('pointerup', alClic);
  }

  aggiorna(g: Giocatore, attivo: boolean): void {
    this.#nome.setText(g.nome);
    const segni = [g.tipo === 'bot' ? testi.hud.bot : '', g.turniDaSaltare > 0 ? testi.hud.salta : ''].filter(Boolean).join(' · ');
    this.#etichetta.setText(segni).setX(78 + this.#nome.width + 8);
    const numeri = [g.gloria, g.monete, g.forza, g.fortuna, g.astuzia, g.aggiusti, g.reliquie.length];
    this.#valori.forEach((t, k) => t.setText(String(numeri[k])));
    this.#oggetti.forEach((icona, k) => {
      const id = g.usabili[k];
      const chiave = id ? `oggetto-${id}` : null;
      if (chiave && icona.scene.textures.exists(chiave)) icona.setTexture(chiave).setVisible(true);
      else icona.setVisible(false);
    });
    if (attivo === this.#attivo) return;
    this.#attivo = attivo;
    // Chi gioca: scheda dorata, spostata in fuori, avatar che si muove.
    this.#fondo.setTexture(attivo ? 'icona-bottone_sopra' : 'icona-cornice_pannello');
    this.#ritratto.setFillStyle(numero(attivo ? PALETTE.gloriaChiaro : PALETTE.crema));
    this.contenitore.scene.tweens.add({ targets: this.contenitore, x: SCHEDA.x + (attivo ? SCHEDA.fuori : 0), duration: 180 });
    if (attivo) this.#avatar.play(chiaveAnimazione(this.#avatarId, 'fermo'));
    else this.#avatar.stop().setFrame(0);
  }
}

/** Targa in alto al centro: turno e tacche dei turni giocati. */
export class TargaTurno {
  readonly #testo: Phaser.GameObjects.Text;
  readonly #tacche: Phaser.GameObjects.Graphics;
  static readonly LARGHEZZA = 300;

  constructor(scena: Phaser.Scene, cx: number) {
    const L = TargaTurno.LARGHEZZA;
    cornice(scena, cx, 36, L, 58).setDepth(10);
    this.#testo = scena.add.text(cx, 14, '', { ...stileEtichetta(15), fontStyle: 'bold' }).setOrigin(0.5, 0).setDepth(11);
    this.#tacche = scena.add.graphics().setDepth(11);
    this.#tacche.setPosition(cx - L / 2 + 22, 38);
  }

  aggiorna(turno: number, totale: number): void {
    this.#testo.setText(formatta(testi.hud.turno, { turno, totale }));
    this.#tacche.clear();
    disegnaTacche(this.#tacche, 0, 0, TargaTurno.LARGHEZZA - 44, turno - 1, totale, PALETTE.gloria, turno - 1);
  }
}

/** Diario in basso a sinistra: le ultime righe del registro. */
export class Diario {
  readonly #righe: string[] = [];
  readonly #testo: Phaser.GameObjects.Text;
  static readonly LARGHEZZA = 300;
  static readonly ALTEZZA = 112;
  static readonly RIGHE = 4;

  constructor(scena: Phaser.Scene, x: number, y: number) {
    cornice(scena, x + Diario.LARGHEZZA / 2, y + Diario.ALTEZZA / 2, Diario.LARGHEZZA, Diario.ALTEZZA).setDepth(10);
    scena.add.text(x + 14, y + 10, testi.hud.diario, { ...stileEtichetta(10, COLORE_TESTO_SPENTO), fontStyle: 'bold' }).setDepth(11);
    this.#testo = scena.add.text(x + 14, y + 26, '', stile(13, COLORE_TESTO, { interlinea: 0 })).setDepth(11);
  }

  scrivi(riga: string): void {
    // Le righe troppo lunghe si accorciano: il diario resta di poche righe sempre uguali.
    const corta = [...riga].length > 44 ? `${[...riga].slice(0, 43).join('')}…` : riga;
    this.#righe.push(corta);
    while (this.#righe.length > Diario.RIGHE) this.#righe.shift();
    this.#testo.setText(this.#righe.join('\n'));
  }
}
