import * as Phaser from 'phaser';
import { trovaCasella } from '../engine/mappa.ts';
import type { Azione, EventoGioco, StatoPartita } from '../engine/tipi.ts';
import { formatta, testi, testoErrore } from '../i18n/testi.ts';
import { Bottone } from './bottone.ts';
import {
  COLORE_BORDO,
  COLORE_EVIDENZA_NUM,
  COLORE_PANNELLO,
  COLORE_RIGA_ATTIVA,
  COLORE_STRADA,
  COLORE_TESTO,
  COLORE_TESTO_SPENTO,
  COLORI_AREA,
  COLORI_CASELLA,
  PALETTE,
} from './colori.ts';
import { ANIMAZIONI, assegnaAvatar, chiaveAnimazione, fotogrammi, reazione } from './avatar.ts';
import { AVATAR, CASELLE_DISEGNATE, urlAvatar, urlCasella, urlIcona } from './risorse.ts';
import { testiEvento } from './descrizioni.ts';
import { adattaMappa, scostamentoPedina, type Punto } from './layout.ts';
import { Regia } from './regia.ts';
import { rigaRegistro } from './registro.ts';

export const LARGHEZZA = 1280;
export const ALTEZZA = 720;
const PANNELLO_X = 900;
const LARGHEZZA_MAPPA = PANNELLO_X;
const CENTRO_PANNELLO = PANNELLO_X + (LARGHEZZA - PANNELLO_X) / 2;
/** Ingrandimento intero delle caselle 16×16 (pixel nitidi). */
const SCALA_CASELLA = 2;
const RAGGIO_CASELLA = 16;
/** Avatar 32×32 a grandezza naturale sulla mappa, ×2 nel pannello e ×3 nella classifica. */
const DISTANZA_PEDINA = 13;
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
  private pedine: Phaser.GameObjects.Sprite[] = [];
  private avatarGiocatori: string[] = [];
  private scorciatoie!: Phaser.GameObjects.Graphics;
  private testoTurno!: Phaser.GameObjects.Text;
  private testoMessaggio!: Phaser.GameObjects.Text;
  private testoDado!: Phaser.GameObjects.Text;
  private testoRegistro!: Phaser.GameObjects.Text;
  private righeGiocatori: Phaser.GameObjects.Text[] = [];
  private rigaAttiva!: Phaser.GameObjects.Rectangle;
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

  preload(): void {
    for (const a of AVATAR.avatars) {
      if (!this.textures.exists(`avatar-${a}`)) {
        this.load.spritesheet(`avatar-${a}`, urlAvatar(a), { frameWidth: AVATAR.frameWidth, frameHeight: AVATAR.frameHeight });
      }
    }
    for (const tipo of CASELLE_DISEGNATE) {
      if (!this.textures.exists(`casella-${tipo}`)) this.load.image(`casella-${tipo}`, urlCasella(tipo));
    }
    for (const icona of ['d12', 'moneta']) {
      if (!this.textures.exists(`icona-${icona}`)) this.load.image(`icona-${icona}`, urlIcona(icona));
    }
  }

  /** Pixel nitidi negli ingrandimenti e animazioni degli avatar lette da avatars.json. */
  private preparaGrafica(): void {
    for (const chiave of this.textures.getTextureKeys()) {
      if (/^(avatar|casella|icona)-/.test(chiave)) this.textures.get(chiave).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    for (const a of AVATAR.avatars) {
      for (const anim of ANIMAZIONI) {
        const chiave = chiaveAnimazione(a, anim);
        if (this.anims.exists(chiave)) continue;
        const dati = AVATAR.animations[anim];
        this.anims.create({
          key: chiave,
          frames: this.anims.generateFrameNumbers(`avatar-${a}`, { frames: fotogrammi(AVATAR, anim) }),
          frameRate: dati.fps,
          repeat: dati.loop ? -1 : 0,
        });
      }
    }
    // Chi non ha un avatar valido (non succede dal modulo) prende il primo libero.
    const scelti = this.regia.stato.giocatori.map((g) => (g.avatar && AVATAR.avatars.includes(g.avatar) ? g.avatar : null));
    this.avatarGiocatori = assegnaAvatar(scelti, AVATAR.avatars) ?? scelti.map(() => AVATAR.avatars[0]!);
  }

  create(): void {
    this.preparaGrafica();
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
    // Macchie colorate delle aree sotto il sentiero.
    for (const casella of Object.values(mappa.caselle)) {
      const { x, y } = this.pos(casella.id);
      this.add.circle(x, y, RAGGIO_CASELLA + 10, COLORI_AREA[casella.area], 0.35);
    }
    // Sentiero: bordo scuro e riempimento color sentiero.
    const strade = this.add.graphics();
    for (const [larghezza, colore] of [
      [10, COLORE_BORDO],
      [6, COLORE_STRADA],
    ] as const) {
      strade.lineStyle(larghezza, colore, 1);
      for (const casella of Object.values(mappa.caselle)) {
        const da = this.pos(casella.id);
        for (const id of casella.successivi) {
          const a = this.pos(id);
          strade.lineBetween(da.x, da.y, a.x, a.y);
        }
      }
    }
    this.scorciatoie = this.add.graphics();
    this.disegnaScorciatoie();

    for (const casella of Object.values(mappa.caselle)) {
      const { x, y } = this.pos(casella.id);
      if ((CASELLE_DISEGNATE as readonly string[]).includes(casella.tipo)) {
        this.add.image(x, y, `casella-${casella.tipo}`).setScale(SCALA_CASELLA);
      } else {
        // Via, Bivio, Leva e Portale non hanno ancora il loro disegno pixel.
        const raggio = casella.tipo === 'via' ? RAGGIO_CASELLA + 3 : RAGGIO_CASELLA - 1;
        this.add.circle(x, y, raggio, COLORI_CASELLA[casella.tipo]).setStrokeStyle(3, COLORE_BORDO);
      }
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
        g.lineStyle(10, COLORE_BORDO, 1);
        g.lineBetween(da.x, da.y, a.x, a.y);
        g.lineStyle(6, COLORE_STRADA, 1);
        g.lineBetween(da.x, da.y, a.x, a.y);
        continue;
      }
      g.lineStyle(4, COLORE_BORDO, 0.5);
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
      const avatar = this.avatarGiocatori[i]!;
      const pedina = this.add.sprite(x, y, `avatar-${avatar}`, 0).setOrigin(0.5, 0.8).setDepth(10);
      pedina.play(chiaveAnimazione(avatar, 'fermo'));
      this.pedine.push(pedina);
    });
  }

  private animaPedina(indice: number, animazione: 'fermo' | 'cammina' | 'felice' | 'triste'): void {
    const pedina = this.pedine[indice];
    const avatar = this.avatarGiocatori[indice];
    if (!pedina || !avatar) return;
    const chiave = chiaveAnimazione(avatar, animazione);
    if (animazione === 'felice' || animazione === 'triste') {
      // Reazione breve (ripetuta qualche volta), poi torna ferma.
      pedina.play({ key: chiave, repeat: 2 });
      pedina.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => pedina.play(chiaveAnimazione(avatar, 'fermo')));
      return;
    }
    if (pedina.anims.currentAnim?.key !== chiave) pedina.play(chiave);
  }

  private creaPannello(): void {
    this.add.rectangle(PANNELLO_X, 0, LARGHEZZA - PANNELLO_X, ALTEZZA, COLORE_PANNELLO).setOrigin(0, 0);
    this.add.rectangle(PANNELLO_X, 0, 3, ALTEZZA, COLORE_BORDO).setOrigin(0, 0);
    this.rigaAttiva = this.add
      .rectangle(PANNELLO_X + 8, Y.giocatori - 4, LARGHEZZA - PANNELLO_X - 16, Y.altezzaGiocatore - 2, COLORE_RIGA_ATTIVA)
      .setOrigin(0, 0);

    this.add.text(CENTRO_PANNELLO, Y.titolo, testi.titolo, stile(24)).setOrigin(0.5, 0);
    this.testoTurno = this.add.text(CENTRO_PANNELLO, Y.turno, '', stile(18)).setOrigin(0.5, 0);

    this.regia.stato.giocatori.forEach((_g, i) => {
      const y = Y.giocatori + i * Y.altezzaGiocatore;
      this.add.image(PANNELLO_X + 32, y + 14, `avatar-${this.avatarGiocatori[i]}`, 0);
      this.righeGiocatori.push(this.add.text(PANNELLO_X + 56, y, '', { ...stile(14), lineSpacing: 1 }));
    });

    this.testoMessaggio = this.add
      .text(CENTRO_PANNELLO, Y.messaggio, '', { ...stile(17), align: 'center', wordWrap: { width: 350 } })
      .setOrigin(0.5, 0);
    this.add.image(CENTRO_PANNELLO - 48, Y.dado, 'icona-d12').setScale(3);
    this.testoDado = this.add
      .text(CENTRO_PANNELLO + 16, Y.dado, '', { ...stile(48), fontStyle: 'bold' })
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
      if ((CASELLE_DISEGNATE as readonly string[]).includes(tipo)) this.add.image(x, y, `casella-${tipo}`);
      else this.add.circle(x, y, 7, COLORI_CASELLA[tipo]).setStrokeStyle(2, COLORE_BORDO);
      this.add.text(x + 12, y, testi.caselle[tipo], stile(12)).setOrigin(0, 0.5);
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
      this.righeGiocatori[i]!.setText(`${nome}\n${dati}`);
    });
    const indiceAttivo = attivo ? stato.giocatori.indexOf(attivo) : -1;
    this.rigaAttiva.setVisible(indiceAttivo >= 0).setY(Y.giocatori - 4 + Math.max(0, indiceAttivo) * Y.altezzaGiocatore);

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
    const anello = this.add.circle(x, y, RAGGIO_CASELLA + 7).setStrokeStyle(4, COLORE_EVIDENZA_NUM).setDepth(20);
    if (alClic) anello.setInteractive({ useHandCursor: true }).on('pointerup', alClic);
    this.tweens.add({ targets: anello, scale: 1.25, duration: 450, yoyo: true, repeat: -1 });
    this.segniScelta.push(anello);
    if (lettera) {
      const etichetta = this.add
        .text(x, y - RAGGIO_CASELLA - 22, lettera, {
          ...stile(22, PALETTE.crema),
          fontStyle: 'bold',
          stroke: PALETTE.contorno,
          strokeThickness: 5,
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

    const fondo = this.add.rectangle(cx, cy, larghezza, 360, COLORE_PANNELLO, 0.98).setStrokeStyle(3, COLORE_BORDO).setDepth(30);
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
      const umore = reazione(evento);
      if (umore && 'giocatore' in evento) this.animaPedina(this.indiceGiocatore(evento.giocatore), umore);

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
          if (arrivo.x !== pedina.x) pedina.setFlipX(arrivo.x < pedina.x);
          this.animaPedina(indice, 'cammina');
          await this.tween({ targets: pedina, x: arrivo.x, y: arrivo.y, duration: DURATA_PASSO, ease: 'Sine.easeInOut' });
          pedina.setDepth(10);
          break;
        }
        case 'fermato': {
          const indice = this.indiceGiocatore(evento.giocatore);
          if (this.pedine[indice]?.anims.currentAnim?.key.endsWith('-cammina')) this.animaPedina(indice, 'fermo');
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
          const colore = evento.tipo === 'gloria' ? PALETTE.gloria : PALETTE.gloriaChiaro;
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
      .text(pedina.x, pedina.y - 34, testo, { ...stile(16, colore), fontStyle: 'bold', stroke: PALETTE.contorno, strokeThickness: 4 })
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
