import * as Phaser from 'phaser';
import { trovaCasella } from '../engine/mappa.ts';
import type { Azione, EventoGioco, StatoPartita } from '../engine/tipi.ts';
import { formatta, testi, testoErrore } from '../i18n/testi.ts';
import { Bottone } from './bottone.ts';
import {
  COLORE_EVIDENZA,
  COLORE_EVIDENZA_NUM,
  COLORE_PANNELLO,
  COLORE_STRADA,
  COLORE_TESTO,
  COLORE_TESTO_SPENTO,
  COLORI_AREA,
  COLORI_CASELLA,
  coloreGiocatore,
} from './colori.ts';
import { adattaMappa, scostamentoPedina, type Punto } from './layout.ts';
import { Regia } from './regia.ts';

export const LARGHEZZA = 1280;
export const ALTEZZA = 720;
const PANNELLO_X = 900;
const CENTRO_PANNELLO = PANNELLO_X + (LARGHEZZA - PANNELLO_X) / 2;
const RAGGIO_CASELLA = 13;
const RAGGIO_PEDINA = 7;
const DISTANZA_PEDINA = 8;
const DURATA_PASSO = 140;
const PAUSA_BOT = 550;
const LETTERE = ['A', 'B', 'C'];

export interface DatiScenaPartita {
  stato: StatoPartita;
  /** Chiamata dalla schermata finale con "Nuova partita". */
  nuovaPartita: () => void;
}

/** Scena principale: mappa, pedine e pannello laterale. Lo stato vive nel motore, qui si disegna. */
export class ScenaPartita extends Phaser.Scene {
  private regia!: Regia;
  private nuovaPartita!: () => void;
  private posizioni = new Map<string, Punto>();
  private pedine: Phaser.GameObjects.Arc[] = [];
  private testoTurno!: Phaser.GameObjects.Text;
  private testoMessaggio!: Phaser.GameObjects.Text;
  private testoDado!: Phaser.GameObjects.Text;
  private righeGiocatori: Phaser.GameObjects.Text[] = [];
  private bottoneTira!: Bottone;
  private bottoniBivio: Bottone[] = [];
  private segniBivio: Phaser.GameObjects.GameObject[] = [];
  private occupato = false;

  constructor() {
    super('Partita');
  }

  /** Copia dello stato attuale (usata solo dagli strumenti di prova in sviluppo). */
  get copiaStato(): StatoPartita {
    return structuredClone(this.regia.stato);
  }

  init(dati: DatiScenaPartita): void {
    this.regia = new Regia(dati.stato);
    this.nuovaPartita = dati.nuovaPartita;
    this.pedine = [];
    this.righeGiocatori = [];
    this.bottoniBivio = [];
    this.segniBivio = [];
    this.occupato = false;
  }

  create(): void {
    this.posizioni = adattaMappa(
      this.regia.stato.mappa,
      { x: 0, y: 0, larghezza: PANNELLO_X, altezza: ALTEZZA },
      40,
    );
    this.disegnaMappa();
    this.creaPedine();
    this.creaPannello();

    const tasti = this.input.keyboard;
    tasti?.on('keydown-SPACE', () => this.tiraUmano());
    tasti?.on('keydown-ENTER', () => this.tiraUmano());

    this.avanza();
  }

  // ---------- disegno ----------

  private disegnaMappa(): void {
    const mappa = this.regia.stato.mappa;
    const strade = this.add.graphics();
    strade.lineStyle(4, COLORE_STRADA, 1);
    for (const casella of Object.values(mappa.caselle)) {
      const da = this.pos(casella.id);
      for (const id of casella.successivi) {
        const a = this.pos(id);
        strade.lineBetween(da.x, da.y, a.x, a.y);
      }
    }
    for (const casella of Object.values(mappa.caselle)) {
      const { x, y } = this.pos(casella.id);
      const raggio = casella.tipo === 'via' ? RAGGIO_CASELLA + 5 : RAGGIO_CASELLA;
      this.add.circle(x, y, raggio, COLORI_CASELLA[casella.tipo]).setStrokeStyle(3, COLORI_AREA[casella.area]);
    }
  }

  private creaPedine(): void {
    this.regia.stato.giocatori.forEach((g, i) => {
      const { x, y } = this.posPedina(i, g.posizione);
      const pedina = this.add.circle(x, y, RAGGIO_PEDINA, coloreGiocatore(i)).setStrokeStyle(2, 0x000000);
      pedina.setDepth(10);
      this.pedine.push(pedina);
    });
  }

  private creaPannello(): void {
    this.add.rectangle(PANNELLO_X, 0, LARGHEZZA - PANNELLO_X, ALTEZZA, COLORE_PANNELLO).setOrigin(0, 0);
    const stile = { fontFamily: 'sans-serif', color: COLORE_TESTO };

    this.add.text(CENTRO_PANNELLO, 24, testi.titolo, { ...stile, fontSize: '26px' }).setOrigin(0.5, 0);
    this.testoTurno = this.add.text(CENTRO_PANNELLO, 64, '', { ...stile, fontSize: '20px' }).setOrigin(0.5, 0);

    this.regia.stato.giocatori.forEach((_g, i) => {
      const y = 104 + i * 40;
      this.add.circle(PANNELLO_X + 28, y + 11, 8, coloreGiocatore(i)).setStrokeStyle(2, 0x000000);
      this.righeGiocatori.push(this.add.text(PANNELLO_X + 44, y, '', { ...stile, fontSize: '16px' }));
    });

    this.testoMessaggio = this.add
      .text(CENTRO_PANNELLO, 270, '', { ...stile, fontSize: '19px', align: 'center', wordWrap: { width: 340 } })
      .setOrigin(0.5, 0);
    this.testoDado = this.add
      .text(CENTRO_PANNELLO, 345, '', { ...stile, fontSize: '56px', fontStyle: 'bold' })
      .setOrigin(0.5);
    this.bottoneTira = new Bottone(this, CENTRO_PANNELLO, 420, 260, testi.partita.tira, () => this.tiraUmano());
    this.add
      .text(CENTRO_PANNELLO, 450, testi.partita.tiraAiuto, { ...stile, fontSize: '13px', color: COLORE_TESTO_SPENTO })
      .setOrigin(0.5, 0);

    this.creaLegenda();
  }

  private creaLegenda(): void {
    const tipi = Object.keys(COLORI_CASELLA) as (keyof typeof COLORI_CASELLA)[];
    const y0 = 560;
    this.add.text(PANNELLO_X + 20, y0 - 26, testi.partita.legenda, {
      fontFamily: 'sans-serif',
      fontSize: '14px',
      color: COLORE_TESTO_SPENTO,
    });
    tipi.forEach((tipo, i) => {
      const colonna = i % 3;
      const riga = Math.floor(i / 3);
      const x = PANNELLO_X + 28 + colonna * 120;
      const y = y0 + riga * 26;
      this.add.circle(x, y, 7, COLORI_CASELLA[tipo]);
      this.add
        .text(x + 14, y, testi.caselle[tipo], { fontFamily: 'sans-serif', fontSize: '13px', color: COLORE_TESTO })
        .setOrigin(0, 0.5);
    });
  }

  private aggiornaPannello(): void {
    const stato = this.regia.stato;
    this.testoTurno.setText(formatta(testi.partita.turno, { turno: stato.turno, totale: stato.turniTotali }));
    const attivo = this.regia.attivo;

    stato.giocatori.forEach((g, i) => {
      const nome = g.tipo === 'bot' ? `${g.nome} (${testi.partita.segnaBot})` : g.nome;
      const dati = [
        formatta(testi.partita.gloria, { valore: g.gloria }),
        formatta(testi.partita.caselle, { valore: g.casellePercorse }),
      ].join('  ·  ');
      const riga = this.righeGiocatori[i]!;
      riga.setText(`${nome}\n${dati}`).setFontSize(14).setLineSpacing(0);
      riga.setColor(attivo?.id === g.id ? COLORE_EVIDENZA : COLORE_TESTO);
    });

    if (!attivo) {
      this.testoMessaggio.setText('');
    } else if (stato.fase.tipo === 'sceltaBivio') {
      this.testoMessaggio.setText(formatta(testi.partita.sceltaBivio, { nome: attivo.nome }));
    } else {
      const modello = attivo.tipo === 'bot' ? testi.partita.toccaABot : testi.partita.toccaA;
      this.testoMessaggio.setText(formatta(modello, { nome: attivo.nome }));
    }
  }

  private aggiornaControlli(): void {
    this.bottoneTira.attivo = !this.occupato && this.regia.azioneTira() !== null;
    this.nascondiBivio();
    const fase = this.regia.stato.fase;
    if (!this.occupato && fase.tipo === 'sceltaBivio' && this.regia.attivo?.tipo === 'umano') {
      this.mostraBivio(fase.opzioni);
    }
  }

  private mostraBivio(opzioni: string[]): void {
    opzioni.forEach((id, i) => {
      const lettera = LETTERE[i] ?? String(i + 1);
      const { x, y } = this.pos(id);
      const anello = this.add.circle(x, y, RAGGIO_CASELLA + 8).setStrokeStyle(4, COLORE_EVIDENZA_NUM).setDepth(20);
      anello.setInteractive({ useHandCursor: true }).on('pointerup', () => this.scegliUmano(id));
      this.tweens.add({ targets: anello, scale: 1.25, duration: 450, yoyo: true, repeat: -1 });
      const etichetta = this.add
        .text(x, y - RAGGIO_CASELLA - 22, lettera, {
          fontFamily: 'sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: COLORE_EVIDENZA,
          stroke: '#000000',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(20);
      this.segniBivio.push(anello, etichetta);

      const bottone = new Bottone(
        this,
        CENTRO_PANNELLO + (i - (opzioni.length - 1) / 2) * 120,
        490,
        110,
        formatta(testi.partita.strada, { lettera }),
        () => this.scegliUmano(id),
        40,
      );
      this.bottoniBivio.push(bottone);
    });
  }

  private nascondiBivio(): void {
    for (const segno of this.segniBivio) {
      this.tweens.killTweensOf(segno);
      segno.destroy();
    }
    for (const bottone of this.bottoniBivio) bottone.distruggi();
    this.segniBivio = [];
    this.bottoniBivio = [];
  }

  // ---------- flusso del gioco ----------

  private tiraUmano(): void {
    if (this.occupato) return;
    const azione = this.regia.azioneTira();
    if (azione) void this.invia(azione);
  }

  private scegliUmano(verso: string): void {
    if (this.occupato) return;
    const azione = this.regia.azioneBivio(verso);
    if (azione) void this.invia(azione);
  }

  /** Decide cosa succede adesso: fine partita, turno del bot o attesa dell'umano. */
  private avanza(): void {
    this.aggiornaPannello();
    if (this.regia.finita) {
      this.occupato = true;
      this.aggiornaControlli();
      this.time.delayedCall(900, () =>
        this.scene.start('Fine', { stato: this.regia.stato, nuovaPartita: this.nuovaPartita }),
      );
      return;
    }
    if (this.regia.toccaAlBot) {
      this.occupato = true;
      this.aggiornaControlli();
      this.time.delayedCall(PAUSA_BOT, () => {
        const azione = this.regia.azioneBot();
        if (azione) void this.invia(azione, true);
      });
      return;
    }
    this.aggiornaControlli();
  }

  private async invia(azione: Azione, giaOccupato = false): Promise<void> {
    if (this.occupato && !giaOccupato) return;
    this.occupato = true;
    this.aggiornaControlli();

    const esito = this.regia.esegui(azione);
    if (!esito.ok) {
      this.testoMessaggio.setText(testoErrore(esito.errore));
      this.occupato = false;
      this.aggiornaControlli();
      return;
    }
    await this.animaEventi(esito.eventi);
    this.occupato = false;
    this.avanza();
  }

  private async animaEventi(eventi: EventoGioco[]): Promise<void> {
    for (const evento of eventi) {
      switch (evento.tipo) {
        case 'dadoTirato': {
          const nome = this.nomeGiocatore(evento.giocatore);
          this.testoMessaggio.setText(formatta(testi.partita.risultato, { nome, valore: evento.valore }));
          this.testoDado.setText(String(evento.valore)).setScale(1.6);
          await this.tween({ targets: this.testoDado, scale: 1, duration: 220, ease: 'Back.easeOut' });
          await this.attesa(200);
          break;
        }
        case 'passo': {
          const indice = this.indiceGiocatore(evento.giocatore);
          const pedina = this.pedine[indice];
          if (!pedina) break;
          pedina.setDepth(11);
          const arrivo = this.posPedina(indice, evento.a);
          await this.tween({ targets: pedina, x: arrivo.x, y: arrivo.y, duration: DURATA_PASSO, ease: 'Sine.easeInOut' });
          pedina.setDepth(10);
          break;
        }
        default:
          break;
      }
    }
  }

  // ---------- utilità ----------

  private pos(idCasella: string): Punto {
    const p = this.posizioni.get(idCasella);
    if (!p || !trovaCasella(this.regia.stato.mappa, idCasella)) throw new Error('casella sconosciuta');
    return p;
  }

  private posPedina(indice: number, idCasella: string): Punto {
    const base = this.pos(idCasella);
    const s = scostamentoPedina(indice, DISTANZA_PEDINA);
    return { x: base.x + s.x, y: base.y + s.y };
  }

  private indiceGiocatore(id: string): number {
    return this.regia.stato.giocatori.findIndex((g) => g.id === id);
  }

  private nomeGiocatore(id: string): string {
    return this.regia.stato.giocatori.find((g) => g.id === id)?.nome ?? '';
  }

  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise((fatto) => {
      this.tweens.add({ ...config, onComplete: () => fatto() });
    });
  }

  private attesa(ms: number): Promise<void> {
    return new Promise((fatto) => {
      this.time.delayedCall(ms, () => fatto());
    });
  }
}
