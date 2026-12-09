import * as Phaser from 'phaser';
import { definizioneDrago, definizionePresagio, draghiPresenti, inTestaPerTitolo, turniRimasti } from '../engine/flusso.ts';
import type { StatoPartita } from '../engine/tipi.ts';
import { formatta, testi } from '../i18n/testi.ts';
import { cornice } from './caricamento.ts';
import { COLORE_TESTO, COLORE_TESTO_SPENTO, coloreDrago, PALETTE } from './colori.ts';
import { descriviPresagio, descriviReame, descriviSfida, descriviTitolo, nomeDrago, nomePresagio, nomeTitolo } from './descrizioni.ts';
import { chiaveAnimDrago, chiaveDrago, chiavePresagio, chiaveTitolo } from './fogli.ts';
import { stile, stileEtichetta } from './testo.ts';
import { disegnaTacche } from './hud.ts';
import type { Suggerimento } from './suggerimento.ts';

const LARGHEZZA = 300;
/** A destra sotto i bottoni in alto (layout "Tavolo"). */
const X = 1280 - 10 - LARGHEZZA;
const Y = 60;
const MARGINE = 10;
const PROFONDITA = 8;


/**
 * Riquadro fisso in alto a destra sulla mappa con quello che vale adesso: i draghi presenti
 * (sfida, turni rimasti e a che punto è ogni giocatore), il Reame, il Presagio, i titoli in palio
 * e il prossimo drago. Resta finché le cose valgono; si può ridurre a una riga.
 */
export class RiquadroInCorso {
  readonly #scena: Phaser.Scene;
  readonly #suggerimento: Suggerimento;
  #oggetti: Phaser.GameObjects.GameObject[] = [];
  #ridotto = false;
  #ultimo: { stato: StatoPartita; avatar: string[] } | null = null;

  constructor(scena: Phaser.Scene, suggerimento: Suggerimento) {
    this.#scena = scena;
    this.#suggerimento = suggerimento;
  }

  aggiorna(stato: StatoPartita, avatar: string[]): void {
    this.#ultimo = { stato, avatar };
    for (const o of this.#oggetti) o.destroy();
    this.#oggetti = [];
    const s = this.#scena;
    const metti = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(PROFONDITA + 1);
      this.#oggetti.push(o);
      return o;
    };
    const sinistra = X + MARGINE;
    let y = Y + MARGINE;

    // Intestazione con il bottone per ridurre.
    metti(s.add.text(sinistra, y + 2, testi.info.titolo.toUpperCase(), { ...stileEtichetta(11, COLORE_TESTO_SPENTO), fontStyle: 'bold' }));
    const bottone = metti(
      s.add
        .text(X + LARGHEZZA - MARGINE, y - 2, this.#ridotto ? testi.info.espandi : testi.info.riduci, { ...stile(18) })
        .setOrigin(1, 0)
        .setInteractive({ useHandCursor: true }),
    );
    bottone.on('pointerup', () => {
      this.#ridotto = !this.#ridotto;
      if (this.#ultimo) this.aggiorna(this.#ultimo.stato, this.#ultimo.avatar);
    });
    y += 22;

    if (!this.#ridotto) {
      const turniTot = stato.contenuti.regole.draghi.turniPermanenza;
      // Draghi presenti: la sfida resta qui per tutto il tempo in cui il drago resta.
      for (const d of draghiPresenti(stato)) {
        const def = definizioneDrago(stato, d.id);
        if (!def) continue;
        const inizio = y;
        if (s.textures.exists(chiaveDrago(d.id))) {
          const ritratto = metti(s.add.sprite(sinistra + 20, y + 22, chiaveDrago(d.id), 0));
          if (s.anims.exists(chiaveAnimDrago(d.id, 'posato'))) ritratto.play(chiaveAnimDrago(d.id, 'posato'));
        }
        const n = turniRimasti(stato, d);
        metti(
          s.add.text(sinistra + 48, y, formatta(n <= 1 ? testi.info.dragoUltimo : testi.info.drago, { nome: nomeDrago(d.id), n }), {
            ...stile(13, coloreDrago(d.id)),
            stroke: PALETTE.crema,
            strokeThickness: 2,
          }),
        );
        const sfida = metti(
          s.add.text(sinistra + 48, y + 18, descriviSfida(def.sfida, turniTot, true), { ...stile(12), wordWrap: { width: LARGHEZZA - 2 * MARGINE - 48 } }),
        );
        y += 18 + sfida.height + 4;
        // A che punto è ognuno: avatar, una tacca per tiro fatto, poi riuscita o fallita.
        const tacche = metti(s.add.graphics());
        stato.giocatori.forEach((g, i) => {
          const sf = g.sfide.find((x) => x.drago === d.id);
          if (!sf) return;
          const x = sinistra + (i % 4) * 70;
          if (avatar[i]) metti(s.add.image(x + 10, y + 10, `avatar-${avatar[i]}`, 0).setScale(0.625));
          const colore = sf.esito === 'fallita' ? PALETTE.sfortuna : sf.esito === 'riuscita' ? PALETTE.fortuna : PALETTE.gloria;
          disegnaTacche(tacche, x + 24, y + 4, 30, sf.tiri.length, turniTot, colore);
          if (sf.esito !== 'inCorso') metti(s.add.image(x + 62, y + 10, sf.esito === 'riuscita' ? 'hud-ok' : 'hud-ko'));
        });
        y = Math.max(y + 24, inizio + 48);
        const zona = metti(s.add.zone(X + LARGHEZZA / 2, (inizio + y) / 2, LARGHEZZA, y - inizio));
        this.#suggerimento.aggiungi(zona, () =>
          [
            formatta(testi.aiuto.sfidaDrago, { testo: descriviSfida(def.sfida, turniTot, true).toLowerCase() }),
            formatta(testi.aiuto.premioDrago, {
              gloria: stato.contenuti.regole.draghi.gloriaSfida,
              statistica: def.statistica ? testi.statistiche[def.statistica] : testi.drago.aScelta,
            }),
          ].join('\n'),
        );
        y += 6;
      }

      const riga = (icona: string | null, testo: string, spiegazione: string | null, colore = COLORE_TESTO) => {
        if (icona && s.textures.exists(icona)) metti(s.add.image(sinistra + 8, y + 8, icona));
        const t = metti(s.add.text(sinistra + 22, y, testo, { ...stile(12, colore), wordWrap: { width: LARGHEZZA - 2 * MARGINE - 22 } }));
        if (spiegazione) this.#suggerimento.aggiungi(t, () => spiegazione);
        y += Math.max(18, t.height + 4);
      };

      if (stato.reame) {
        riga(null, formatta(testi.info.reame, { nome: nomeDrago(stato.reame.drago) }), formatta(testi.aiuto.zonaReame, { testo: descriviReame(stato.reame.drago) }), coloreDrago(stato.reame.drago));
      }
      const presagio = definizionePresagio(stato);
      if (presagio) riga(chiavePresagio(presagio.id), formatta(testi.info.presagio, { nome: nomePresagio(presagio.id) }), descriviPresagio(presagio.id));
      for (const id of stato.titoli) {
        const testa = inTestaPerTitolo(stato, id);
        const nomi = testa.giocatori.length === 0 ? testi.info.nessuno : testa.giocatori.map((g) => g.nome).join(', ');
        riga(
          chiaveTitolo(id),
          formatta(testi.info.titoloRiga, { nome: nomeTitolo(id), nomi }),
          `${descriviTitolo(id)}\n${formatta(testi.inizio.titoli, { gloria: stato.contenuti.regole.titoli.gloria })}`,
        );
      }
      const prossimo = stato.draghi.find((d) => !d.comparso && d.turno <= stato.turniTotali);
      riga(null, prossimo ? formatta(testi.info.prossimo, { turno: prossimo.turno }) : testi.info.nessunDrago, null, COLORE_TESTO_SPENTO);
    }

    const fondo = cornice(s, X + LARGHEZZA / 2, (Y + y + MARGINE - 4) / 2, LARGHEZZA, y + MARGINE - 4 - Y).setDepth(PROFONDITA).setAlpha(0.95);
    this.#oggetti.push(fondo);
  }
}
