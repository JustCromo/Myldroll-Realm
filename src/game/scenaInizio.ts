import * as Phaser from 'phaser';
import { mappaGenerata } from '../data/contenuti.ts';
import { MAX_GIOCATORI, TURNI_PREDEFINITI } from '../engine/partita.ts';
import type { Contenuti, TipoGiocatore } from '../engine/tipi.ts';
import { formatta, testi } from '../i18n/testi.ts';
import { Bottone } from './bottone.ts';
import { caricaGrafica, cornice, preparaGrafica } from './caricamento.ts';
import { COLORE_TESTO_SPENTO, numero, PALETTE } from './colori.ts';
import { caricaImmaginiMondo, creaTextureMondo } from './disegnoMappa.ts';
import { chiaveAnimDrago, chiaveDrago } from './fogli.ts';
import { leggiImpostazioni, MAX_NOME, MAX_TURNI, VELOCITA, type EsitoImpostazioni, type Velocita } from './impostazioni.ts';
import { stile, stileEtichetta } from './testo.ts';
import type { DatiSceltaAvatar } from './scenaSceltaAvatar.ts';

export type ImpostazioniValide = Extract<EsitoImpostazioni, { ok: true }>;

export interface DatiInizio {
  contenuti: Contenuti;
  /** Riceve impostazioni già controllate e prepara la scelta degli avatar. */
  alInizio: (impostazioni: ImpostazioniValide) => DatiSceltaAvatar;
}

const LARGHEZZA = 1280;
const ALTEZZA = 720;
/** Mappa di sfondo: sempre la stessa, è solo decorazione. */
const SEME_SFONDO = 7;
/** Posizioni dei pezzi (esportate per la prova automatica nel browser). */
export const POSTI_INIZIO = { x: 54, y: 150, larghezza: 270, altezza: 250, passo: 296 };
export const OPZIONI_INIZIO = { x: 54, y: 420, larghezza: 760, altezza: 150 };
export const AVANTI_INIZIO = { x: 1020, y: 485 };

export function nomePredefinito(tipo: TipoGiocatore, posto: number): string {
  const modello = tipo === 'bot' ? testi.impostazioni.nomePredefinitoBot : testi.impostazioni.nomePredefinitoUmano;
  return formatta(modello, { n: posto });
}

/**
 * Sfondo delle schermate prima della partita: una mappa (sempre la stessa) velata di scuro.
 * Chi la usa deve caricare le immagini del mondo nel preload (caricaImmaginiMondo).
 */
export function disegnaSfondoMappa(scena: Phaser.Scene): void {
  if (!scena.textures.exists('mondo-inizio')) creaTextureMondo(scena, mappaGenerata(SEME_SFONDO).generata, 'mondo-inizio');
  const sfondo = scena.add.image(LARGHEZZA / 2, ALTEZZA / 2, 'mondo-inizio');
  sfondo.setScale(Math.max(LARGHEZZA / sfondo.width, ALTEZZA / sfondo.height));
  scena.add.rectangle(0, 0, LARGHEZZA, ALTEZZA, numero(PALETTE.contorno), 0.45).setOrigin(0, 0);
}

/** Targa dorata in alto al centro col titolo della schermata e una riga sotto. */
export function disegnaTarga(scena: Phaser.Scene, titolo: string, sotto: string): void {
  const cx = LARGHEZZA / 2;
  cornice(scena, cx, 76, 520, 96, 'bottone_sopra');
  scena.add.text(cx, 34, titolo, stile(34)).setOrigin(0.5, 0);
  scena.add.text(cx, 96, sotto, stileEtichetta(12, COLORE_TESTO_SPENTO)).setOrigin(0.5, 0);
}

function semeCasuale(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

/**
 * Schermata "Nuova partita": quattro posti (Giocatore o Bot, col nome), turni, velocità e seme.
 * I campi di testo sono input HTML sopra il canvas; i valori si leggono come testo e si
 * controllano con leggiImpostazioni, mai inseriti come HTML.
 */
export class ScenaInizio extends Phaser.Scene {
  private dati!: DatiInizio;
  private tipi: TipoGiocatore[] = [];
  private nomi: HTMLInputElement[] = [];
  private turni!: HTMLInputElement;
  private seme!: HTMLInputElement;
  private velocita: Velocita = 'normale';
  private errore!: Phaser.GameObjects.Text;

  constructor() {
    super('Inizio');
  }

  init(dati: DatiInizio): void {
    this.dati = dati;
    this.tipi = Array.from({ length: MAX_GIOCATORI }, (_, i) => (i === 0 ? 'umano' : 'bot'));
    this.nomi = [];
    this.velocita = 'normale';
  }

  preload(): void {
    caricaImmaginiMondo(this);
    caricaGrafica(this, this.dati.contenuti);
  }

  create(): void {
    preparaGrafica(this, this.dati.contenuti);
    disegnaSfondoMappa(this);
    this.disegnaTitolo();
    for (let i = 0; i < MAX_GIOCATORI; i++) this.disegnaPosto(i);
    this.disegnaOpzioni();

    const avanti = new Bottone(this, AVANTI_INIZIO.x, AVANTI_INIZIO.y, 300, testi.impostazioni.inizia, () => this.avanti(), {
      altezza: 90,
      dimensioneTesto: 18,
      principale: true,
    });
    avanti.contenitore.setDepth(5);
    this.add.text(AVANTI_INIZIO.x, AVANTI_INIZIO.y + 56, testi.impostazioni.invio, stile(13, PALETTE.crema, { bordo: PALETTE.contorno })).setOrigin(0.5, 0);
    this.errore = this.add
      .text(OPZIONI_INIZIO.x, OPZIONI_INIZIO.y + OPZIONI_INIZIO.altezza + 12, '', stile(15, PALETTE.crema, { bordo: PALETTE.sfortuna, larghezza: 760 }))
      .setDepth(5);
    this.input.keyboard?.on('keydown-ENTER', () => this.avanti());
  }

  private disegnaTitolo(): void {
    const cx = LARGHEZZA / 2;
    disegnaTarga(this, testi.titolo, testi.impostazioni.titolo.toUpperCase());
    // Due draghi ai lati del titolo.
    const draghi: [string, number, boolean][] = [['fuoco', cx - 340, false], ['marea', cx + 340, true]];
    for (const [id, x, specchio] of draghi) {
      if (!this.textures.exists(chiaveDrago(id))) continue;
      const d = this.add.sprite(x, 70, chiaveDrago(id), 0).setScale(3).setFlipX(specchio);
      if (this.anims.exists(chiaveAnimDrago(id, 'vola'))) d.play(chiaveAnimDrago(id, 'vola'));
      this.tweens.add({ targets: d, y: 62, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private disegnaPosto(i: number): void {
    const t = testi.impostazioni;
    const { larghezza: L, altezza: H } = POSTI_INIZIO;
    const x = POSTI_INIZIO.x + i * POSTI_INIZIO.passo;
    const y = POSTI_INIZIO.y;
    cornice(this, x + L / 2, y + H / 2, L, H);
    this.add.text(x + L / 2, y + 12, formatta(t.posto, { n: i + 1 }).toUpperCase(), stileEtichetta(12, COLORE_TESTO_SPENTO)).setOrigin(0.5, 0);
    this.add.rectangle(x + L / 2, y + 76, 80, 80, numero(PALETTE.pergamena)).setStrokeStyle(3, numero(PALETTE.terra));
    this.add.text(x + L / 2, y + 76, '?', stile(30, COLORE_TESTO_SPENTO)).setOrigin(0.5);
    this.add.text(x + L / 2, y + 122, t.avatarDopo, stile(10, COLORE_TESTO_SPENTO)).setOrigin(0.5, 0);

    const nome = this.campo(x + L / 2, y + 210, L - 36, `nome-${i + 1}`, MAX_NOME);
    nome.setAttribute('aria-label', `${formatta(t.posto, { n: i + 1 })} — ${t.nome}`);
    this.nomi.push(nome);
    const bottoni: Bottone[] = [];
    const aggiorna = () => {
      bottoni.forEach((b, k) => (b.selezionato = (k === 0 ? 'umano' : 'bot') === this.tipi[i]));
      nome.placeholder = nomePredefinito(this.tipi[i]!, i + 1);
    };
    (['umano', 'bot'] as const).forEach((tipo, k) => {
      bottoni.push(
        new Bottone(this, x + 74 + k * 122, y + 163, 112, tipo === 'umano' ? t.umano : t.bot, () => {
          this.tipi[i] = tipo;
          aggiorna();
        }, { altezza: 34, dimensioneTesto: 14 }),
      );
    });
    aggiorna();
  }

  private disegnaOpzioni(): void {
    const t = testi.impostazioni;
    const { x, y, larghezza: L, altezza: H } = OPZIONI_INIZIO;
    cornice(this, x + L / 2, y + H / 2, L, H);
    // Turni: campo numerico con − e +.
    this.add.text(x + 24, y + 26, t.turni, stile(16)).setOrigin(0, 0.5);
    this.turni = this.campo(x + 254, y + 26, 70, 'turni', 3);
    this.turni.inputMode = 'numeric';
    this.turni.value = String(TURNI_PREDEFINITI);
    const cambia = (d: number) => {
      const n = Number(this.turni.value);
      const base = Number.isInteger(n) ? n : TURNI_PREDEFINITI;
      this.turni.value = String(Math.min(MAX_TURNI, Math.max(1, base + d)));
    };
    new Bottone(this, x + 194, y + 26, 34, '−', () => cambia(-1), { altezza: 34, dimensioneTesto: 18 });
    new Bottone(this, x + 314, y + 26, 34, '+', () => cambia(1), { altezza: 34, dimensioneTesto: 18 });
    // Velocità delle animazioni.
    this.add.text(x + 384, y + 26, t.animazioni, stile(16)).setOrigin(0, 0.5);
    const bottoni = VELOCITA.map((v, k) =>
      new Bottone(this, x + 530 + k * 92, y + 26, 88, t.velocitaOpzioni[v], () => {
        this.velocita = v;
        bottoni.forEach((b, j) => (b.selezionato = VELOCITA[j] === v));
      }, { altezza: 34, dimensioneTesto: 14 }),
    );
    bottoni.forEach((b, j) => (b.selezionato = VELOCITA[j] === this.velocita));
    // Seme.
    this.add.text(x + 24, y + 76, t.seme, stile(16)).setOrigin(0, 0.5);
    this.seme = this.campo(x + 330, y + 76, 220, 'seme', 10);
    this.seme.inputMode = 'numeric';
    this.seme.placeholder = t.semeVuoto;
    this.add.text(x + 24, y + 108, t.semeAiuto, stile(12, COLORE_TESTO_SPENTO, { larghezza: L - 48 }));
  }

  /** Campo di testo HTML sopra il canvas. */
  private campo(x: number, y: number, larghezza: number, nome: string, massimo: number): HTMLInputElement {
    const el = document.createElement('input');
    el.className = 'campo';
    el.name = nome;
    el.maxLength = massimo;
    el.autocomplete = 'off';
    el.spellcheck = false;
    el.style.width = `${larghezza}px`;
    el.style.height = '36px';
    this.add.dom(x, y, el);
    return el;
  }

  private avanti(): void {
    if (!this.scene.isActive()) return;
    const esito = leggiImpostazioni(
      {
        posti: this.tipi.map((tipo, i) => ({ tipo, nome: this.nomi[i]?.value ?? '' })),
        turni: this.turni.value,
        seme: this.seme.value,
        velocita: this.velocita,
      },
      nomePredefinito,
      semeCasuale,
    );
    if (!esito.ok) {
      this.errore.setText(testi.impostazioni.errori[esito.errore]);
      return;
    }
    this.errore.setText('');
    this.scene.start('SceltaAvatar', this.dati.alInizio(esito));
  }
}

