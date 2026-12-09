import { applicaAzione } from '../engine/partita.ts';
import { azioneBotSemplice } from '../bots/semplice.ts';
import type { Azione, Giocatore, RisultatoAzione, SceltaCreatura, SceltaEvento, Statistica, StatoPartita } from '../engine/tipi.ts';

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

  /** Tiro col d12, o con un dado speciale posseduto (`dado`). */
  azioneTira(dado?: string): Azione | null {
    const g = this.#umanoIn('attesaTiro');
    if (!g) return null;
    return dado === undefined ? { tipo: 'tira', giocatore: g.id } : { tipo: 'tira', giocatore: g.id, dado };
  }

  azioneMuovi(aggiusto: number): Azione | null {
    const g = this.#umanoIn('sceltaAggiusto');
    return g ? { tipo: 'muovi', giocatore: g.id, aggiusto } : null;
  }

  azioneUsa(usabile: string, bersaglio?: string): Azione | null {
    const g = this.#umanoIn('attesaTiro');
    if (!g) return null;
    return bersaglio === undefined
      ? { tipo: 'usaUsabile', giocatore: g.id, usabile }
      : { tipo: 'usaUsabile', giocatore: g.id, usabile, bersaglio };
  }

  azioneCompra(usabile: string): Azione | null {
    const g = this.#umanoIn('negozio');
    return g ? { tipo: 'compra', giocatore: g.id, usabile } : null;
  }

  azioneCreatura(scelta: SceltaCreatura): Azione | null {
    const g = this.#umanoIn('sceltaCreatura');
    return g ? { tipo: 'affrontaCreatura', giocatore: g.id, scelta } : null;
  }

  azioneReliquia(reliquia: string | null, scarta?: string): Azione | null {
    const g = this.#umanoIn('sceltaReliquia');
    if (!g) return null;
    return scarta === undefined
      ? { tipo: 'scegliReliquia', giocatore: g.id, reliquia }
      : { tipo: 'scegliReliquia', giocatore: g.id, reliquia, scarta };
  }

  azioneRitira(): Azione | null {
    const g = this.#umanoIn('sceltaAggiusto');
    return g ? { tipo: 'ritira', giocatore: g.id } : null;
  }

  azioneSfida(drago: string | null): Azione | null {
    const g = this.#umanoIn('sceltaSantuario');
    return g ? { tipo: 'scegliSfida', giocatore: g.id, drago } : null;
  }

  azioneStatistica(statistica: Statistica): Azione | null {
    const g = this.#umanoIn('sceltaStatistica');
    return g ? { tipo: 'scegliStatistica', giocatore: g.id, statistica } : null;
  }

  azioneEsciNegozio(): Azione | null {
    const g = this.#umanoIn('negozio');
    return g ? { tipo: 'esciNegozio', giocatore: g.id } : null;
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
