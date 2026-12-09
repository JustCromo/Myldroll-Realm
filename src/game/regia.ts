import { applicaAzione } from '../engine/partita.ts';
import { azioneBotSemplice } from '../bots/semplice.ts';
import type { Azione, Giocatore, RisultatoAzione, StatoPartita } from '../engine/tipi.ts';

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

  /** Azione "tira" per il giocatore umano di turno, o null se non è il momento. */
  azioneTira(): Azione | null {
    const attivo = this.attivo;
    if (!attivo || attivo.tipo !== 'umano' || this.#stato.fase.tipo !== 'attesaTiro') return null;
    return { tipo: 'tira', giocatore: attivo.id };
  }

  /** Azione "scegli bivio" per il giocatore umano di turno, o null se non è il momento. */
  azioneBivio(verso: string): Azione | null {
    const attivo = this.attivo;
    if (!attivo || attivo.tipo !== 'umano' || this.#stato.fase.tipo !== 'sceltaBivio') return null;
    return { tipo: 'scegliBivio', giocatore: attivo.id, verso };
  }
}
