/** Tipi condivisi dal motore. Nessuna dipendenza da Phaser o dal DOM. */

export const TIPI_CASELLA = [
  'normale',
  'fortuna',
  'sfortuna',
  'evento',
  'creatura',
  'negozio',
  'bivio',
  'leva',
  'portale',
  'santuario',
  'via',
] as const;
export type TipoCasella = (typeof TIPI_CASELLA)[number];

/** Le 5 aree in ordine lungo l'anello. */
export const AREE = ['bosco', 'paludi', 'gole', 'cascate', 'rovine'] as const;
export type Area = (typeof AREE)[number];

export interface Casella {
  id: string;
  tipo: TipoCasella;
  area: Area;
  /** Caselle raggiungibili con un passo. Più di una = bivio. */
  successivi: string[];
  /** Posizione per la grafica (unità libere, la scena le scala). */
  x: number;
  y: number;
}

/** Mappa già controllata da `caricaMappa`. */
export interface Mappa {
  partenza: string;
  caselle: Record<string, Casella>;
}

export type TipoGiocatore = 'umano' | 'bot';

export interface Giocatore {
  id: string;
  nome: string;
  tipo: TipoGiocatore;
  /** Id della casella su cui si trova. */
  posizione: string;
  /** Punti vittoria. */
  gloria: number;
  /** Caselle percorse in tutta la partita (servirà per il titolo Viaggiatore). */
  casellePercorse: number;
}

export type Fase =
  | { tipo: 'attesaTiro' }
  | { tipo: 'sceltaBivio'; passiRimanenti: number; opzioni: string[] }
  | { tipo: 'finita' };

export interface StatoPartita {
  versione: 1;
  /** Seme con cui è iniziata la partita: con questo la si può rigiocare identica. */
  semeIniziale: number;
  /** Stato attuale del generatore casuale (cambia a ogni tiro). */
  seme: number;
  mappa: Mappa;
  giocatori: Giocatore[];
  /** Turno attuale, da 1 a turniTotali. */
  turno: number;
  turniTotali: number;
  /** Indice in `giocatori` di chi deve giocare. */
  indiceGiocatore: number;
  fase: Fase;
}

export type Azione =
  | { tipo: 'tira'; giocatore: string }
  | { tipo: 'scegliBivio'; giocatore: string; verso: string };

export type EventoGioco =
  | { tipo: 'dadoTirato'; giocatore: string; facce: number; valore: number }
  | { tipo: 'passo'; giocatore: string; da: string; a: string }
  | { tipo: 'bivioRaggiunto'; giocatore: string; casella: string; opzioni: string[] }
  | { tipo: 'fermato'; giocatore: string; casella: string }
  | { tipo: 'turnoFinito'; giocatore: string }
  | { tipo: 'nuovoTurno'; turno: number }
  | { tipo: 'partitaFinita' };

/** Codici di errore restituiti quando un'azione viene rifiutata. I testi stanno in i18n. */
export const CODICI_ERRORE = [
  'azioneNonValida',
  'partitaFinita',
  'fuoriTurno',
  'faseSbagliata',
  'sceltaNonValida',
] as const;
export type CodiceErrore = (typeof CODICI_ERRORE)[number];

export type RisultatoAzione =
  | { ok: true; stato: StatoPartita; eventi: EventoGioco[] }
  | { ok: false; errore: CodiceErrore };
