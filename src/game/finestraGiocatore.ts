import * as Phaser from 'phaser';
import { classifica } from '../engine/classifica.ts';
import { definizionePresagio, inTestaPerTitolo, maxAggiusti, misuraTitolo } from '../engine/flusso.ts';
import type { Giocatore, StatoPartita } from '../engine/tipi.ts';
import { formatta, testi } from '../i18n/testi.ts';
import { chiaveAnimazione } from './avatar.ts';
import { Bottone } from './bottone.ts';
import { cornice } from './caricamento.ts';
import { chiavePresagio, chiaveReliquia, chiaveTitolo } from './fogli.ts';
import { COLORE_BORDO, COLORE_PANNELLO, COLORE_TESTO, COLORE_TESTO_SPENTO, coloreDrago, numero, PALETTE } from './colori.ts';
import {
  descriviPresagio,
  descriviReliquia,
  descriviTitolo,
  descrizioneUsabile,
  nomeDrago,
  nomePresagio,
  nomeReliquia,
  nomeTitolo,
  nomeUsabile,
} from './descrizioni.ts';

export type Pagina = 'scheda' | 'zaino';

export interface OpzioniFinestra {
  stato: StatoPartita;
  indice: number;
  avatar: string;
  pagina: Pagina;
  centro: { x: number; y: number };
  larghezzaSchermo: number;
  altezzaSchermo: number;
  /** True se adesso questo oggetto si può usare (tocca a questo umano, prima del tiro). */
  puoUsare: (id: string) => boolean;
  usa: (id: string) => void;
}

const PROFONDITA = 50;
const LARGHEZZA = 640;
const ALTEZZA = 600;
const LATO_POSTO = 70;

const stile = (dimensione: number, colore = COLORE_TESTO): Phaser.Types.GameObjects.Text.TextStyle => ({
  fontFamily: 'sans-serif',
  fontSize: `${dimensione}px`,
  color: colore,
});

/**
 * Scheda di un giocatore sopra la mappa, in due pagine:
 * - Scheda: Gloria, posto, statistiche spiegate, imprese, titoli in palio, Presagio;
 * - Zaino: i posti degli oggetti e delle reliquie, con la descrizione e, se si può, "Usa".
 * Un clic fuori dalla finestra (o la ×) la chiude.
 */
export class FinestraGiocatore {
  #scena: Phaser.Scene;
  #opzioni: OpzioniFinestra;
  #fissi: Phaser.GameObjects.GameObject[] = [];
  #pagina: Phaser.GameObjects.GameObject[] = [];
  #bottoni: Bottone[] = [];
  #bottoniPagina: Bottone[] = [];
  #chiusa = false;
  readonly alChiudere: (() => void)[] = [];

  constructor(scena: Phaser.Scene, opzioni: OpzioniFinestra) {
    this.#scena = scena;
    this.#opzioni = opzioni;
    const { x: cx, y: cy } = opzioni.centro;
    const velo = scena.add
      .rectangle(0, 0, opzioni.larghezzaSchermo, opzioni.altezzaSchermo, COLORE_BORDO, 0.3)
      .setOrigin(0, 0)
      .setDepth(PROFONDITA)
      .setInteractive();
    velo.on('pointerup', () => this.chiudi());
    const fondo = cornice(scena, cx, cy, LARGHEZZA, ALTEZZA)
      .setDepth(PROFONDITA + 1)
      .setInteractive(); // i clic sulla finestra non la chiudono
    this.#fissi.push(velo, fondo);

    const alto = cy - ALTEZZA / 2;
    const g = this.#giocatore;
    const avatar = scena.add.sprite(cx - LARGHEZZA / 2 + 52, alto + 52, `avatar-${opzioni.avatar}`, 0).setScale(2).setDepth(PROFONDITA + 2);
    avatar.play(chiaveAnimazione(opzioni.avatar, 'fermo'));
    const nome = scena.add
      .text(cx - LARGHEZZA / 2 + 96, alto + 30, g.nome, { ...stile(24), fontStyle: 'bold' })
      .setDepth(PROFONDITA + 2);
    const posto = classifica(opzioni.stato).find((r) => r.giocatore.id === g.id)?.posto ?? 1;
    const riassunto = scena.add
      .text(
        cx - LARGHEZZA / 2 + 96,
        alto + 62,
        [
          formatta(testi.finestra.posto, { posto }),
          formatta(testi.partita.gloria, { valore: g.gloria }),
          formatta(testi.partita.monete, { valore: g.monete }),
        ].join('  ·  '),
        stile(15, COLORE_TESTO_SPENTO),
      )
      .setDepth(PROFONDITA + 2);
    const chiudi = new Bottone(scena, cx + LARGHEZZA / 2 - 26, alto + 26, 34, '×', () => this.chiudi(), { altezza: 34, dimensioneTesto: 22 });
    chiudi.contenitore.setDepth(PROFONDITA + 3);
    this.#bottoni.push(chiudi);
    this.#fissi.push(avatar, nome, riassunto);

    // Le due pagine.
    (['scheda', 'zaino'] as const).forEach((p, i) => {
      const b = new Bottone(scena, cx + 120 + i * 112, alto + 98, 104, testi.finestra[p], () => this.mostra(p), {
        altezza: 30,
        dimensioneTesto: 15,
      });
      b.contenitore.setDepth(PROFONDITA + 3);
      this.#bottoniPagina.push(b);
    });
    this.#fissi.push(
      scena.add
        .rectangle(cx, alto + 118, LARGHEZZA - 24, 2, COLORE_BORDO, 0.4)
        .setDepth(PROFONDITA + 2),
    );
    this.mostra(opzioni.pagina);
  }

  get #giocatore(): Giocatore {
    return this.#opzioni.stato.giocatori[this.#opzioni.indice]!;
  }

  get chiusa(): boolean {
    return this.#chiusa;
  }

  get pagina(): Pagina {
    return this.#paginaAttuale;
  }

  #paginaAttuale: Pagina = 'scheda';

  mostra(pagina: Pagina): void {
    this.#paginaAttuale = pagina;
    for (const o of this.#pagina) o.destroy();
    this.#pagina = [];
    (['scheda', 'zaino'] as const).forEach((p, i) => (this.#bottoniPagina[i]!.selezionato = p === pagina));
    if (pagina === 'scheda') this.#scheda();
    else this.#zaino(null);
  }

  chiudi(): void {
    if (this.#chiusa) return;
    this.#chiusa = true;
    for (const o of [...this.#fissi, ...this.#pagina]) {
      this.#scena.tweens.killTweensOf(o);
      o.destroy();
    }
    for (const b of [...this.#bottoni, ...this.#bottoniPagina]) b.distruggi();
    for (const f of this.alChiudere) f();
  }

  // ---------- pagina Scheda ----------

  #scheda(): void {
    const { stato } = this.#opzioni;
    const g = this.#giocatore;
    const { x: cx, y: cy } = this.#opzioni.centro;
    const sinistra = cx - LARGHEZZA / 2 + 24;
    let y = cy - ALTEZZA / 2 + 134;

    y = this.#titoletto(sinistra, y, testi.finestra.statistiche);
    const spiegazioni: Record<'forza' | 'fortuna' | 'astuzia', string> = {
      forza: formatta(testi.finestra.spiegaForza, { n: g.forza }),
      fortuna: formatta(testi.finestra.spiegaFortuna, { n: g.fortuna }),
      astuzia: formatta(testi.finestra.spiegaAstuzia, { n: maxAggiusti(stato, g), ora: g.aggiusti }),
    };
    const massimo = stato.contenuti.regole.statisticaMassima;
    for (const s of ['forza', 'fortuna', 'astuzia'] as const) {
      this.#icona(sinistra + 8, y + 9, `icona-${s}`);
      this.#testo(sinistra + 20, y, testi.statistiche[s], 15).setFontStyle('bold');
      for (let k = 0; k < massimo; k++) {
        const pieno = k < g[s];
        this.#pagina.push(
          this.#scena.add
            .rectangle(sinistra + 106 + k * 18, y + 9, 13, 13, pieno ? numero(PALETTE.gloria) : COLORE_PANNELLO)
            .setStrokeStyle(2, COLORE_BORDO)
            .setDepth(PROFONDITA + 2),
        );
      }
      this.#testo(sinistra + 114 + massimo * 18, y, spiegazioni[s], 14, COLORE_TESTO_SPENTO);
      y += 24;
    }

    y = this.#titoletto(sinistra, y + 8, testi.finestra.imprese);
    const imprese = [
      formatta(testi.finestra.creature, { n: g.creatureBattute }),
      formatta(testi.finestra.caselle, { n: g.casellePercorse }),
      formatta(testi.finestra.giri, { n: g.giri }),
      formatta(testi.finestra.spese, { n: g.moneteSpese }),
      formatta(testi.finestra.rischi, { n: g.eventiRischiosi }),
      formatta(testi.finestra.sfide, {
        n: g.sfideCompletate.length,
        draghi: g.sfideCompletate.length > 0 ? ` (${g.sfideCompletate.map(nomeDrago).join(', ')})` : '',
      }),
    ];
    imprese.forEach((riga, i) => this.#testo(sinistra + (i % 2) * 300, y + Math.floor(i / 2) * 20, riga, 14));
    y += Math.ceil(imprese.length / 2) * 20;
    for (const sf of g.sfide) {
      const esito = sf.esito === 'riuscita' ? testi.finestra.sfidaRiuscita : sf.esito === 'fallita' ? testi.finestra.sfidaFallita : '';
      const santuario = sf.santuario ? ` · ${testi.finestra.sfidaSantuario}` : '';
      this.#testo(
        sinistra,
        y + 2,
        formatta(testi.finestra.sfidaInCorso, {
          drago: nomeDrago(sf.drago),
          fatti: sf.tiri.length,
          totale: stato.contenuti.regole.draghi.turniPermanenza,
          tiri: sf.tiri.length > 0 ? sf.tiri.join(', ') : '–',
        }) + esito + santuario,
        14,
        coloreDrago(sf.drago),
      ).setFontStyle('bold');
      y += 22;
    }

    if (stato.titoli.length > 0) {
      y = this.#titoletto(sinistra, y + 8, formatta(testi.finestra.titoli, { gloria: stato.contenuti.regole.titoli.gloria }));
      for (const id of stato.titoli) {
        const def = stato.contenuti.titoli.find((t) => t.id === id);
        const mio = def ? misuraTitolo(g, def.misura) : 0;
        const testa = inTestaPerTitolo(stato, id);
        const chi =
          testa.giocatori.length === 0
            ? testi.info.nessuno
            : `${testa.giocatori.map((x) => x.nome).join(', ')} (${testa.valore})`;
        this.#icona(sinistra + 8, y + 9, chiaveTitolo(id));
        this.#testo(sinistra + 20, y, `${nomeTitolo(id)}: ${descriviTitolo(id)}`, 14).setFontStyle('bold');
        this.#testo(sinistra + 20, y + 18, formatta(testi.finestra.titoloStato, { mio, chi }), 13, COLORE_TESTO_SPENTO);
        y += 40;
      }
    }

    const presagio = definizionePresagio(stato);
    if (presagio) {
      y = this.#titoletto(sinistra, y + 4, formatta(testi.info.presagio, { nome: nomePresagio(presagio.id) }));
      this.#icona(sinistra + 8, y + 9, chiavePresagio(presagio.id));
      this.#testo(sinistra + 20, y, descriviPresagio(presagio.id), 14).setWordWrapWidth(LARGHEZZA - 48);
    }
  }

  // ---------- pagina Zaino ----------

  #zaino(selezionato: string | null): void {
    const { stato } = this.#opzioni;
    const g = this.#giocatore;
    const { x: cx, y: cy } = this.#opzioni.centro;
    const sinistra = cx - LARGHEZZA / 2 + 24;
    let y = cy - ALTEZZA / 2 + 134;
    const ricomincia = (id: string | null) => {
      for (const o of this.#pagina) o.destroy();
      this.#pagina = [];
      this.#zaino(id);
    };

    const maxUsabili = stato.contenuti.regole.maxUsabili;
    y = this.#titoletto(sinistra, y, formatta(testi.finestra.oggetti, { n: g.usabili.length, max: maxUsabili }));
    for (let k = 0; k < maxUsabili; k++) {
      const id = g.usabili[k] ?? null;
      const chiave = id === null ? null : `u:${k}`;
      this.#posto(sinistra + LATO_POSTO / 2 + k * (LATO_POSTO + 18), y + LATO_POSTO / 2, chiave === selezionato, id === null ? null : () => ricomincia(chiave), (x, yy) => {
        if (id === null) return;
        const texture = `oggetto-${id}`;
        if (this.#scena.textures.exists(texture)) {
          this.#pagina.push(this.#scena.add.image(x, yy - 6, texture).setScale(3).setDepth(PROFONDITA + 3));
        }
      });
      this.#testo(sinistra + LATO_POSTO / 2 + k * (LATO_POSTO + 18), y + LATO_POSTO + 4, id === null ? testi.finestra.vuoto : nomeBreve(nomeUsabile(id)), 12)
        .setOrigin(0.5, 0)
        .setColor(id === null ? COLORE_TESTO_SPENTO : COLORE_TESTO);
    }
    y += LATO_POSTO + 32;

    const maxReliquie = stato.contenuti.regole.reliquie.massimo;
    y = this.#titoletto(sinistra, y, formatta(testi.finestra.reliquie, { n: g.reliquie.length, max: maxReliquie }));
    for (let k = 0; k < maxReliquie; k++) {
      const id = g.reliquie[k] ?? null;
      const chiave = id === null ? null : `r:${k}`;
      const x = sinistra + LATO_POSTO / 2 + k * (LATO_POSTO + 18);
      this.#posto(x, y + LATO_POSTO / 2, chiave === selezionato, id === null ? null : () => ricomincia(chiave), (xx, yy) => {
        if (id === null) return;
        if (this.#scena.textures.exists(chiaveReliquia(id))) {
          this.#pagina.push(this.#scena.add.image(xx, yy - 6, chiaveReliquia(id)).setScale(2.5).setDepth(PROFONDITA + 3));
          return;
        }
        // Senza disegno: una gemma col colore del drago, oro se rara.
        const def = stato.contenuti.reliquie.find((r) => r.id === id);
        const colore = def?.drago ? coloreDrago(def.drago) : def?.rara ? PALETTE.gloria : PALETTE.rovine;
        this.#pagina.push(
          this.#scena.add.circle(xx, yy - 6, 20, numero(colore)).setStrokeStyle(3, COLORE_BORDO).setDepth(PROFONDITA + 3),
          this.#scena.add
            .text(xx, yy - 6, nomeReliquia(id).charAt(0).toUpperCase(), { ...stile(18, PALETTE.crema), fontStyle: 'bold', stroke: PALETTE.contorno, strokeThickness: 3 })
            .setOrigin(0.5)
            .setDepth(PROFONDITA + 4),
        );
      });
      this.#testo(x, y + LATO_POSTO + 4, id === null ? testi.finestra.vuoto : nomeReliquia(id), 12)
        .setOrigin(0.5, 0)
        .setWordWrapWidth(LATO_POSTO + 14)
        .setAlign('center')
        .setColor(id === null ? COLORE_TESTO_SPENTO : COLORE_TESTO);
    }
    y += LATO_POSTO + 52;

    // Dettaglio di quello che è selezionato.
    this.#pagina.push(this.#scena.add.rectangle(cx, y + 50, LARGHEZZA - 48, 110, numero(PALETTE.pergamena)).setStrokeStyle(2, COLORE_BORDO).setDepth(PROFONDITA + 2));
    if (selezionato === null) {
      this.#testo(cx, y + 50, testi.finestra.tocca, 14, COLORE_TESTO_SPENTO).setOrigin(0.5);
      return;
    }
    const [tipo, posizione] = selezionato.split(':') as ['u' | 'r', string];
    const id = (tipo === 'u' ? g.usabili : g.reliquie)[Number(posizione)];
    if (id === undefined) return;
    if (tipo === 'u') {
      this.#testo(sinistra + 12, y + 8, nomeUsabile(id), 16).setFontStyle('bold');
      this.#testo(sinistra + 12, y + 32, descrizioneUsabile(id), 14).setWordWrapWidth(LARGHEZZA - 220);
      if (this.#opzioni.puoUsare(id)) {
        const usa = new Bottone(this.#scena, cx + LARGHEZZA / 2 - 100, y + 50, 120, testi.finestra.usa, () => {
          this.chiudi();
          this.#opzioni.usa(id);
        }, { altezza: 38, dimensioneTesto: 16 });
        usa.contenitore.setDepth(PROFONDITA + 4);
        this.#bottoni.push(usa);
        this.#pagina.push(usa.contenitore);
      }
    } else {
      const def = stato.contenuti.reliquie.find((r) => r.id === id);
      this.#testo(sinistra + 12, y + 8, nomeReliquia(id), 16).setFontStyle('bold');
      const extra = def?.drago ? formatta(testi.finestra.delDrago, { drago: nomeDrago(def.drago) }) : def?.rara ? testi.reliquia.rara : '';
      this.#testo(sinistra + 12, y + 32, [def ? descriviReliquia(def.effetto) : '', extra].filter(Boolean).join('\n'), 14).setWordWrapWidth(
        LARGHEZZA - 72,
      );
    }
  }

  /** Un posto dello zaino: quadrato (evidenziato se scelto), cliccabile se c'è qualcosa. */
  #posto(x: number, y: number, scelto: boolean, alClic: (() => void) | null, contenuto: (x: number, y: number) => void): void {
    const r = this.#scena.add
      .rectangle(x, y, LATO_POSTO, LATO_POSTO, numero(scelto ? PALETTE.gloriaChiaro : PALETTE.pergamena))
      .setStrokeStyle(scelto ? 4 : 2, COLORE_BORDO, alClic ? 1 : 0.4)
      .setDepth(PROFONDITA + 2);
    if (alClic) r.setInteractive({ useHandCursor: true }).on('pointerup', alClic);
    this.#pagina.push(r);
    contenuto(x, y + 6);
  }

  /** Icona 16×16 del pacchetto, se c'è. */
  #icona(x: number, y: number, chiave: string): void {
    if (this.#scena.textures.exists(chiave)) this.#pagina.push(this.#scena.add.image(x, y, chiave).setDepth(PROFONDITA + 3));
  }

  #titoletto(x: number, y: number, testo: string): number {
    this.#testo(x, y, testo, 13, COLORE_TESTO_SPENTO).setFontStyle('bold');
    return y + 22;
  }

  #testo(x: number, y: number, testo: string, dimensione: number, colore = COLORE_TESTO): Phaser.GameObjects.Text {
    const t = this.#scena.add.text(x, y, testo, stile(dimensione, colore)).setDepth(PROFONDITA + 3);
    this.#pagina.push(t);
    return t;
  }
}

function nomeBreve(nome: string): string {
  return nome.replace(/\s*\(.*\)$/, '');
}
