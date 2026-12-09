import { applicaAzione } from '../engine/partita.ts';
import { azioneBotSemplice } from '../bots/semplice.ts';
import type { Azione, Giocatore, RisultatoAzione, SceltaEvento, StatoPartita } from '../engine/tipi.ts';

/**
 * Tiene lo stato della partita in corso per l'interfaccia: inoltra le azioni al motore
 * e dice se ora tocca a un umano o a un bot. Nessuna dipendenza da Phaser.
 */
export class Regia {
  #stato: StatoPartita;

  constructor(stato: StatoPartita) {
    this.#stato = stato;
  }

  get stato(): StatoPartita {
    return this.#stato;
  }

  get finita(): boolean {
    return this.#stato.fase.tipo === 'finita';
  }

  get attivo(): Giocatore | undefined {
    return this.finita ? undefined : this.#stato.giocatori[this.#stato.indiceGiocatore];
  }

  /** True se ora deve giocare un bot. */
  get toccaAlBot(): boolean {
    return this.attivo?.tipo === 'bot';
  }

  /** Inoltra un'azione al motore; se va a buon fine aggiorna lo stato. */
  esegui(azione: unknown): RisultatoAzione {
    const esito = applicaAzione(this.#stato, azione);
    if (esito.ok) this.#stato = esito.stato;
    return esito;
  }

  /** L'azione che farebbe il bot di turno, o null se non tocca a un bot. */
  azioneBot(): Azione | null {
    return this.toccaAlBot ? azioneBotSemplice(this.#stato) : null;
  }

  /** Giocatore umano di turno se la fase è quella indicata, altrimenti null. */
  #umanoIn(fase: StatoPartita['fase']['tipo']): Giocatore | null {
    const attivo = this.attivo;
    return attivo && attivo.tipo === 'umano' && this.#stato.fase.tipo === fase ? attivo : null;
  }

  azioneTira(): Azione | null {
    const g = this.#umanoIn('attesaTiro');
    return g ? { tipo: 'tira', giocatore: g.id } : null;
  }

  azioneBivio(verso: string): Azione | null {
    const g = this.#umanoIn('sceltaBivio');
    return g ? { tipo: 'scegliBivio', giocatore: g.id, verso } : null;
  }

  azioneEvento(scelta: SceltaEvento): Azione | null {
    const g = this.#umanoIn('sceltaEvento');
    return g ? { tipo: 'scegliEvento', giocatore: g.id, scelta } : null;
  }

  azionePortale(usa: boolean): Azione | null {
    const g = this.#umanoIn('sceltaPortale');
    return g ? { tipo: 'scegliPortale', giocatore: g.id, usa } : null;
  }
}
