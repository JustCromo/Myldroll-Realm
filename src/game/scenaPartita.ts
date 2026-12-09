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
import { testiEvento } from './descrizioni.ts';
import { adattaMappa, scostamentoPedina, type Punto } from './layout.ts';
import { Regia } from './regia.ts';
import { rigaRegistro } from './registro.ts';

export const LARGHEZZA = 1280;
export const ALTEZZA = 720;
const PANNELLO_X = 900;
const LARGHEZZA_MAPPA = PANNELLO_X;
const CENTRO_PANNELLO = PANNELLO_X + (LARGHEZZA - PANNELLO_X) / 2;
const RAGGIO_CASELLA = 13;
const RAGGIO_PEDINA = 7;
const DISTANZA_PEDINA = 8;
const DURATA_PASSO = 140;
const PAUSA_BOT = 550;
const PAUSA_SCELTA_BOT = 1400;
const RIGHE_REGISTRO = 6;
const ALTEZZA_REGISTRO = 112;
const LETTERE = ['A', 'B', 'C'];

/** Posizioni verticali del pannello laterale. */
const Y = {
  titolo: 16,
  turno: 50,
  giocatori: 84,
  altezzaGiocatore: 44,
  messaggio: 268,
  dado: 322,
  tira: 376,
  aiutoTira: 401,
  scelte: 446,
  registro: 482,
  legenda: 640,
};

export interface DatiScenaPartita {
  stato: StatoPartita;
  /** Chiamata dalla schermata finale con "Nuova partita". */
  nuovaPartita: () => void;
}

const stile = (dimensione: number, colore = COLORE_TESTO): Phaser.Types.GameObjects.Text.TextStyle => ({
  fontFamily: 'sans-serif',
  fontSize: `${dimensione}px`,
  color: colore,
});

/** Scena principale: mappa, pedine e pannello laterale. Lo stato vive nel motore, qui si disegna. */
export class ScenaPartita extends Phaser.Scene {
  private regia!: Regia;
  private nuovaPartita!: () => void;
  private posizioni = new Map<string, Punto>();
  private pedine: Phaser.GameObjects.Arc[] = [];
  private scorciatoie!: Phaser.GameObjects.Graphics;
  private testoTurno!: Phaser.GameObjects.Text;
  private testoMessaggio!: Phaser.GameObjects.Text;
  private testoDado!: Phaser.GameObjects.Text;
  private testoRegistro!: Phaser.GameObjects.Text;
  private righeGiocatori: Phaser.GameObjects.Text[] = [];
  private registro: string[] = [];
  private bottoneTira!: Bottone;
  /** Bottoni e segni della scelta in corso (bivio, portale, evento): si tolgono tutti insieme. */
  private bottoniScelta: Bottone[] = [];
  private segniScelta: Phaser.GameObjects.GameObject[] = [];
  private occupato = false;

  constructor() {
    super('Partita');
  }

  /** Copia dello stato attuale (usata solo dagli strumenti di prova in sviluppo). */
  get copiaStato(): StatoPartita {
    return structuredClone(this.regia.stato);
  }

  /** True quando le animazioni sono finite e si aspetta un umano (strumenti di prova). */
  get prontaPerUmano(): boolean {
    return !this.occupato && this.regia.attivo?.tipo === 'umano';
  }

  init(dati: DatiScenaPartita): void {
    this.regia = new Regia(dati.stato);
    this.nuovaPartita = dati.nuovaPartita;
    this.pedine = [];
    this.righeGiocatori = [];
    this.registro = [];
    this.bottoniScelta = [];
    this.segniScelta = [];
    this.occupato = false;
  }

  create(): void {
    this.posizioni = adattaMappa(
      this.regia.stato.mappa,
      { x: 0, y: 0, larghezza: LARGHEZZA_MAPPA, altezza: ALTEZZA },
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
    this.scorciatoie = this.add.graphics();
    this.disegnaScorciatoie();

    for (const casella of Object.values(mappa.caselle)) {
      const { x, y } = this.pos(casella.id);
      const raggio = casella.tipo === 'via' ? RAGGIO_CASELLA + 5 : RAGGIO_CASELLA;
      this.add.circle(x, y, raggio, COLORI_CASELLA[casella.tipo]).setStrokeStyle(3, COLORI_AREA[casella.area]);
    }
  }

  /** Scorciatoie: tratteggiate e chiare se chiuse, piene se aperte. */
  private disegnaScorciatoie(): void {
    const g = this.scorciatoie;
    g.clear();
    for (const s of this.regia.stato.mappa.scorciatoie) {
      const da = this.pos(s.da);
      const a = this.pos(s.verso);
      if (this.regia.stato.scorciatoieAperte.includes(s.id)) {
        g.lineStyle(4, COLORE_STRADA, 1);
        g.lineBetween(da.x, da.y, a.x, a.y);
        continue;
      }
      g.lineStyle(3, COLORE_STRADA, 0.45);
      const lunghezza = Math.hypot(a.x - da.x, a.y - da.y);
      const pezzi = Math.max(1, Math.floor(lunghezza / 10));
      for (let i = 0; i < pezzi; i += 2) {
        const t0 = i / pezzi;
        const t1 = Math.min(1, (i + 1) / pezzi);
        g.lineBetween(da.x + (a.x - da.x) * t0, da.y + (a.y - da.y) * t0, da.x + (a.x - da.x) * t1, da.y + (a.y - da.y) * t1);
      }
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

    this.add.text(CENTRO_PANNELLO, Y.titolo, testi.titolo, stile(24)).setOrigin(0.5, 0);
    this.testoTurno = this.add.text(CENTRO_PANNELLO, Y.turno, '', stile(18)).setOrigin(0.5, 0);

    this.regia.stato.giocatori.forEach((_g, i) => {
      const y = Y.giocatori + i * Y.altezzaGiocatore;
      this.add.circle(PANNELLO_X + 26, y + 10, 8, coloreGiocatore(i)).setStrokeStyle(2, 0x000000);
      this.righeGiocatori.push(this.add.text(PANNELLO_X + 42, y, '', { ...stile(14), lineSpacing: 1 }));
    });

    this.testoMessaggio = this.add
      .text(CENTRO_PANNELLO, Y.messaggio, '', { ...stile(17), align: 'center', wordWrap: { width: 350 } })
      .setOrigin(0.5, 0);
    this.testoDado = this.add
      .text(CENTRO_PANNELLO, Y.dado, '', { ...stile(48), fontStyle: 'bold' })
      .setOrigin(0.5);
    this.bottoneTira = new Bottone(this, CENTRO_PANNELLO, Y.tira, 260, testi.partita.tira, () => this.tiraUmano(), {
      altezza: 40,
    });
    this.add.text(CENTRO_PANNELLO, Y.aiutoTira, testi.partita.tiraAiuto, stile(12, COLORE_TESTO_SPENTO)).setOrigin(0.5, 0);

    this.add.text(PANNELLO_X + 18, Y.registro, testi.partita.registro, stile(12, COLORE_TESTO_SPENTO));
    this.testoRegistro = this.add.text(PANNELLO_X + 18, Y.registro + 18, '', {
      ...stile(13),
      lineSpacing: 3,
      wordWrap: { width: 350 },
    });

    this.creaLegenda();
  }

  private creaLegenda(): void {
    const tipi = Object.keys(COLORI_CASELLA) as (keyof typeof COLORI_CASELLA)[];
    this.add.text(PANNELLO_X + 18, Y.legenda - 22, testi.partita.legenda, stile(12, COLORE_TESTO_SPENTO));
    tipi.forEach((tipo, i) => {
      const x = PANNELLO_X + 26 + (i % 4) * 90;
      const y = Y.legenda + Math.floor(i / 4) * 22;
      this.add.circle(x, y, 6, COLORI_CASELLA[tipo]);
      this.add.text(x + 11, y, testi.caselle[tipo], stile(12)).setOrigin(0, 0.5);
    });
  }

  private aggiornaPannello(): void {
    const stato = this.regia.stato;
    this.testoTurno.setText(formatta(testi.partita.turno, { turno: stato.turno, totale: stato.turniTotali }));
    const attivo = this.regia.attivo;
    const maxUsabili = stato.contenuti.regole.maxUsabili;

    stato.giocatori.forEach((g, i) => {
      let nome = g.tipo === 'bot' ? `${g.nome} (${testi.partita.segnaBot})` : g.nome;
      if (g.turniDaSaltare > 0) nome += ` · ${testi.partita.saltaTurnoSegno}`;
      const dati = [
        formatta(testi.partita.gloria, { valore: g.gloria }),
        formatta(testi.partita.monete, { valore: g.monete }),
        formatta(testi.partita.usabiliConteggio, { n: g.usabili.length, max: maxUsabili }),
      ].join('  ·  ');
      const riga = this.righeGiocatori[i]!;
      riga.setText(`${nome}\n${dati}`);
      riga.setColor(attivo?.id === g.id ? COLORE_EVIDENZA : COLORE_TESTO);
    });

    const fase = stato.fase;
    if (!attivo) {
      this.testoMessaggio.setText('');
    } else if (fase.tipo === 'sceltaBivio') {
      this.testoMessaggio.setText(formatta(testi.partita.sceltaBivio, { nome: attivo.nome }));
    } else if (fase.tipo === 'sceltaEvento') {
      this.testoMessaggio.setText(formatta(testi.partita.sceltaEvento, { nome: attivo.nome }));
    } else if (fase.tipo === 'sceltaPortale') {
      this.testoMessaggio.setText(formatta(testi.partita.sceltaPortale, { nome: attivo.nome }));
    } else {
      const modello = attivo.tipo === 'bot' ? testi.partita.toccaABot : testi.partita.toccaA;
      this.testoMessaggio.setText(formatta(modello, { nome: attivo.nome }));
    }
  }

  private scriviRegistro(riga: string): void {
    this.registro.push(riga);
    if (this.registro.length > RIGHE_REGISTRO) this.registro.shift();
    this.testoRegistro.setText(this.registro.join('\n'));
    // Le righe lunghe vanno a capo: se il testo non ci sta, si tolgono le più vecchie.
    while (this.testoRegistro.height > ALTEZZA_REGISTRO && this.registro.length > 1) {
      this.registro.shift();
      this.testoRegistro.setText(this.registro.join('\n'));
    }
  }

  // ---------- scelte (bivio, portale, evento) ----------

  private aggiornaControlli(): void {
    this.bottoneTira.attivo = !this.occupato && this.regia.azioneTira() !== null;
    this.togliScelte();
    if (this.regia.finita) return;
    const fase = this.regia.stato.fase;
    const umano = this.regia.attivo?.tipo === 'umano';

    // L'evento si mostra anche quando sceglie un bot, con i bottoni spenti.
    if (fase.tipo === 'sceltaEvento') {
      this.mostraEvento(fase.evento, umano && !this.occupato);
      return;
    }
    if (!umano || this.occupato) return;
    if (fase.tipo === 'sceltaBivio') this.mostraBivio(fase.opzioni);
    if (fase.tipo === 'sceltaPortale') this.mostraPortale(fase.destinazione, fase.prezzo);
  }

  private evidenziaCasella(id: string, lettera: string | null, alClic: (() => void) | null): void {
    const { x, y } = this.pos(id);
    const anello = this.add.circle(x, y, RAGGIO_CASELLA + 8).setStrokeStyle(4, COLORE_EVIDENZA_NUM).setDepth(20);
    if (alClic) anello.setInteractive({ useHandCursor: true }).on('pointerup', alClic);
    this.tweens.add({ targets: anello, scale: 1.25, duration: 450, yoyo: true, repeat: -1 });
    this.segniScelta.push(anello);
    if (lettera) {
      const etichetta = this.add
        .text(x, y - RAGGIO_CASELLA - 22, lettera, {
          ...stile(20, COLORE_EVIDENZA),
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(20);
      this.segniScelta.push(etichetta);
    }
  }

  private mostraBivio(opzioni: string[]): void {
    opzioni.forEach((id, i) => {
      const lettera = LETTERE[i] ?? String(i + 1);
      this.evidenziaCasella(id, lettera, () => this.scegliBivio(id));
      this.bottoniScelta.push(
        new Bottone(
          this,
          CENTRO_PANNELLO + (i - (opzioni.length - 1) / 2) * 120,
          Y.scelte,
          110,
          formatta(testi.partita.strada, { lettera }),
          () => this.scegliBivio(id),
          { altezza: 36 },
        ),
      );
    });
  }

  private mostraPortale(destinazione: string, prezzo: number): void {
    this.evidenziaCasella(destinazione, null, null);
    const testoUsa = prezzo > 0 ? formatta(testi.portale.usa, { prezzo }) : testi.portale.usaGratis;
    this.bottoniScelta.push(
      new Bottone(this, CENTRO_PANNELLO - 85, Y.scelte, 165, testoUsa, () => this.scegliPortale(true), {
        altezza: 36,
        dimensioneTesto: 13,
      }),
      new Bottone(this, CENTRO_PANNELLO + 92, Y.scelte, 150, testi.portale.resta, () => this.scegliPortale(false), {
        altezza: 36,
        dimensioneTesto: 14,
      }),
    );
  }

  /** Finestra dell'evento al centro della mappa, con le due scelte. */
  private mostraEvento(idEvento: string, attivo: boolean): void {
    const evento = this.regia.stato.contenuti.eventi.find((e) => e.id === idEvento);
    if (!evento) return;
    const t = testiEvento(evento);
    const cx = LARGHEZZA_MAPPA / 2;
    const cy = ALTEZZA / 2;
    const larghezza = 560;

    const fondo = this.add.rectangle(cx, cy, larghezza, 360, 0x16202a, 0.97).setStrokeStyle(3, 0x8fb3d1).setDepth(30);
    const titolo = this.add.text(cx, cy - 150, t.titolo, { ...stile(24), fontStyle: 'bold' }).setOrigin(0.5, 0).setDepth(31);
    const testo = this.add
      .text(cx, cy - 112, t.testo, { ...stile(16), align: 'center', wordWrap: { width: larghezza - 60 } })
      .setOrigin(0.5, 0)
      .setDepth(31);
    this.segniScelta.push(fondo, titolo, testo);

    const sicura = new Bottone(
      this,
      cx,
      cy - 20,
      larghezza - 40,
      `${testi.evento.sicura}: ${t.sicura}`,
      () => this.scegliEvento('sicura'),
      { altezza: 56, dimensioneTesto: 14, aCapo: true },
    );
    const rischiosa = new Bottone(
      this,
      cx,
      cy + 90,
      larghezza - 40,
      `${testi.evento.rischiosa}: ${t.rischiosa}`,
      () => this.scegliEvento('rischiosa'),
      { altezza: 96, dimensioneTesto: 14, aCapo: true },
    );
    for (const b of [sicura, rischiosa]) {
      b.contenitore.setDepth(31);
      b.attivo = attivo;
      this.bottoniScelta.push(b);
    }
  }

  private togliScelte(): void {
    for (const segno of this.segniScelta) {
      this.tweens.killTweensOf(segno);
      segno.destroy();
    }
    for (const bottone of this.bottoniScelta) bottone.distruggi();
    this.segniScelta = [];
    this.bottoniScelta = [];
  }

  // ---------- flusso del gioco ----------

  private tiraUmano(): void {
    if (!this.occupato) this.inviaSeValida(this.regia.azioneTira());
  }

  private scegliBivio(verso: string): void {
    if (!this.occupato) this.inviaSeValida(this.regia.azioneBivio(verso));
  }

  private scegliPortale(usa: boolean): void {
    if (!this.occupato) this.inviaSeValida(this.regia.azionePortale(usa));
  }

  private scegliEvento(scelta: 'sicura' | 'rischiosa'): void {
    if (!this.occupato) this.inviaSeValida(this.regia.azioneEvento(scelta));
  }

  private inviaSeValida(azione: Azione | null): void {
    if (azione) void this.invia(azione);
  }

  /** Decide cosa succede adesso: fine partita, turno del bot o attesa dell'umano. */
  private avanza(): void {
    this.aggiornaPannello();
    if (this.regia.finita) {
      this.occupato = true;
      this.aggiornaControlli();
      this.time.delayedCall(1200, () =>
        this.scene.start('Fine', { stato: this.regia.stato, nuovaPartita: this.nuovaPartita }),
      );
      return;
    }
    if (this.regia.toccaAlBot) {
      this.occupato = true;
      this.aggiornaControlli();
      if (this.regia.stato.fase.tipo !== 'attesaTiro') {
        this.testoMessaggio.setText(formatta(testi.partita.botSceglie, { nome: this.regia.attivo?.nome ?? '' }));
      }
      // Sulle scelte il bot aspetta di più, così si fa in tempo a leggere.
      const pausa = this.regia.stato.fase.tipo === 'attesaTiro' ? PAUSA_BOT : PAUSA_SCELTA_BOT;
      this.time.delayedCall(pausa, () => {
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
    this.togliScelte();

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
      const riga = rigaRegistro(evento, this.regia.stato);
      if (riga) this.scriviRegistro(riga);

      switch (evento.tipo) {
        case 'dadoTirato':
        case 'tiroTabella':
        case 'tiroEvento': {
          const valore = evento.tipo === 'dadoTirato' ? evento.valore : evento.totale;
          if (riga) this.testoMessaggio.setText(riga);
          this.testoDado.setText(String(valore)).setScale(1.6);
          await this.tween({ targets: this.testoDado, scale: 1, duration: 220, ease: 'Back.easeOut' });
          await this.attesa(evento.tipo === 'dadoTirato' ? 200 : 600);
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
        case 'teletrasporto': {
          const indice = this.indiceGiocatore(evento.giocatore);
          const pedina = this.pedine[indice];
          if (!pedina) break;
          await this.tween({ targets: pedina, alpha: 0, scale: 0.3, duration: 200 });
          const arrivo = this.posPedina(indice, evento.a);
          pedina.setPosition(arrivo.x, arrivo.y);
          await this.tween({ targets: pedina, alpha: 1, scale: 1, duration: 200 });
          break;
        }
        case 'monete':
        case 'gloria': {
          if (evento.variazione === 0) break;
          const segno = evento.variazione > 0 ? '+' : '';
          const colore = evento.tipo === 'gloria' ? '#ffd75e' : '#f0c040';
          const etichetta = evento.tipo === 'gloria' ? testi.partita.gloria : testi.partita.monete;
          this.numeroVolante(evento.giocatore, formatta(etichetta, { valore: `${segno}${evento.variazione}` }), colore);
          await this.attesa(250);
          break;
        }
        case 'scorciatoiaAperta':
          this.disegnaScorciatoie();
          await this.attesa(300);
          break;
        case 'nuovoTurno':
        case 'turnoSaltato':
          this.aggiornaPannello();
          await this.attesa(300);
          break;
        default:
          break;
      }
    }
    this.aggiornaPannello();
  }

  /** Scritta che sale sopra la pedina e sparisce (es. "Monete +4"). */
  private numeroVolante(idGiocatore: string, testo: string, colore: string): void {
    const pedina = this.pedine[this.indiceGiocatore(idGiocatore)];
    if (!pedina) return;
    const scritta = this.add
      .text(pedina.x, pedina.y - 18, testo, { ...stile(16, colore), fontStyle: 'bold', stroke: '#000000', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(25);
    this.tweens.add({ targets: scritta, y: scritta.y - 36, alpha: 0, duration: 1200, onComplete: () => scritta.destroy() });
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
