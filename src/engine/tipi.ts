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

export const STATISTICHE = ['forza', 'fortuna', 'astuzia'] as const;
export type Statistica = (typeof STATISTICHE)[number];

export const RARITA = ['comune', 'nonComune', 'raro', 'leggendario'] as const;
export type Rarita = (typeof RARITA)[number];

// ---------- mappa ----------

export interface Casella {
  id: string;
  tipo: TipoCasella;
  area: Area;
  /** Caselle raggiungibili con un passo (senza contare le scorciatoie). Più di una = bivio. */
  successivi: string[];
  /** Posizione per la grafica (unità libere, la scena le scala). */
  x: number;
  y: number;
  /** Solo per le caselle portale: dove porta e quanto costa usarlo. */
  portale?: { destinazione: string; prezzo: number };
  /** Solo per le caselle leva: la scorciatoia che apre. */
  leva?: string;
}

/** Collegamento chiuso a inizio partita: una Leva lo apre per tutti. */
export interface Scorciatoia {
  id: string;
  da: string;
  verso: string;
}

/** Mappa già controllata da `caricaMappa`. */
export interface Mappa {
  partenza: string;
  caselle: Record<string, Casella>;
  scorciatoie: Scorciatoia[];
}

// ---------- contenuti (file dati) ----------

export type Effetto =
  | { tipo: 'monete'; valore: number }
  | { tipo: 'gloria'; valore: number }
  | { tipo: 'avanza'; passi: number }
  | { tipo: 'indietreggia'; passi: number }
  | { tipo: 'saltaTurno' }
  | { tipo: 'usabile'; rarita: Rarita }
  | { tipo: 'nulla' };

export interface RigaTabella {
  da: number;
  a: number;
  effetti: Effetto[];
}

export interface DefinizioneEvento {
  id: string;
  area: Area;
  sicura: Effetto[];
  rischiosa: {
    /** Si riesce con d12 (+ statistica, se indicata) maggiore o uguale alla soglia. */
    soglia: number;
    statistica: Statistica | null;
    successo: Effetto[];
    fallimento: Effetto[];
  };
}

export interface DefinizioneUsabile {
  id: string;
  rarita: Rarita;
  /** Prezzo al negozio; null = non si compra. */
  prezzo: number | null;
}

/** Numeri delle regole, tutti nel file dati per il bilanciamento. */
export interface Regole {
  dadoBase: number;
  statisticaIniziale: number;
  statisticaMassima: number;
  maxUsabili: number;
  via: { gloria: number; monete: number };
  leva: { monete: number };
}

export interface Contenuti {
  regole: Regole;
  tabelle: { fortuna: RigaTabella[]; sfortuna: RigaTabella[] };
  eventi: DefinizioneEvento[];
  usabili: DefinizioneUsabile[];
}

// ---------- stato ----------

export type TipoGiocatore = 'umano' | 'bot';

export interface Giocatore {
  id: string;
  nome: string;
  tipo: TipoGiocatore;
  /** Aspetto della pedina (solo grafica). Due giocatori non hanno mai lo stesso avatar. */
  avatar: string | null;
  /** Id della casella su cui si trova. */
  posizione: string;
  /** Punti vittoria. */
  gloria: number;
  monete: number;
  forza: number;
  fortuna: number;
  astuzia: number;
  /** Id degli usabili posseduti (massimo regole.maxUsabili). */
  usabili: string[];
  turniDaSaltare: number;
  /** Caselle percorse in avanti in tutta la partita (titolo Viaggiatore). */
  casellePercorse: number;
  /** Ultime caselle da cui è passato, per tornare indietro sulla stessa strada. */
  storia: string[];
  /** True se è tornato indietro oltre il Via: il prossimo passaggio non dà il bonus. */
  viaDaRipassare: boolean;
}

export type MotivoMovimento = 'tiro' | 'effetto';

export type Fase =
  | { tipo: 'attesaTiro' }
  | { tipo: 'sceltaBivio'; passiRimanenti: number; opzioni: string[]; motivo: MotivoMovimento }
  | { tipo: 'sceltaEvento'; evento: string }
  | { tipo: 'sceltaPortale'; destinazione: string; prezzo: number }
  | { tipo: 'finita' };

export interface StatoPartita {
  versione: 1;
  /** Seme con cui è iniziata la partita: con questo la si può rigiocare identica. */
  semeIniziale: number;
  /** Stato attuale del generatore casuale (cambia a ogni tiro). */
  seme: number;
  mappa: Mappa;
  contenuti: Contenuti;
  giocatori: Giocatore[];
  /** Turno attuale, da 1 a turniTotali. */
  turno: number;
  turniTotali: number;
  /** Indice in `giocatori` di chi deve giocare. */
  indiceGiocatore: number;
  fase: Fase;
  scorciatoieAperte: string[];
  /** Eventi ancora da pescare per ogni area (si rimescolano quando finiscono). */
  mazziEventi: Partial<Record<Area, string[]>>;
}

// ---------- azioni ed eventi ----------

export type SceltaEvento = 'sicura' | 'rischiosa';

export type Azione =
  | { tipo: 'tira'; giocatore: string }
  | { tipo: 'scegliBivio'; giocatore: string; verso: string }
  | { tipo: 'scegliEvento'; giocatore: string; scelta: SceltaEvento }
  | { tipo: 'scegliPortale'; giocatore: string; usa: boolean };

export type EventoGioco =
  | { tipo: 'dadoTirato'; giocatore: string; facce: number; valore: number }
  | { tipo: 'passo'; giocatore: string; da: string; a: string }
  | { tipo: 'bivioRaggiunto'; giocatore: string; casella: string; opzioni: string[] }
  | { tipo: 'fermato'; giocatore: string; casella: string }
  | { tipo: 'passaggioVia'; giocatore: string; gloria: number; monete: number }
  | { tipo: 'viaSenzaBonus'; giocatore: string }
  | { tipo: 'tiroTabella'; giocatore: string; tabella: 'fortuna' | 'sfortuna'; dado: number; bonus: number; totale: number }
  | { tipo: 'monete'; giocatore: string; variazione: number; totale: number }
  | { tipo: 'gloria'; giocatore: string; variazione: number; totale: number }
  | { tipo: 'usabileOttenuto'; giocatore: string; usabile: string }
  | { tipo: 'usabileScartato'; giocatore: string; usabile: string }
  | { tipo: 'saltaProssimoTurno'; giocatore: string }
  | { tipo: 'nessunEffetto'; giocatore: string }
  | { tipo: 'eventoPescato'; giocatore: string; evento: string }
  | { tipo: 'eventoScelto'; giocatore: string; evento: string; scelta: SceltaEvento }
  | { tipo: 'tiroEvento'; giocatore: string; dado: number; bonus: number; totale: number; soglia: number; riuscito: boolean }
  | { tipo: 'scorciatoiaAperta'; giocatore: string; scorciatoia: string }
  | { tipo: 'portaleRaggiunto'; giocatore: string; destinazione: string; prezzo: number }
  | { tipo: 'teletrasporto'; giocatore: string; da: string; a: string }
  | { tipo: 'turnoSaltato'; giocatore: string }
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
  'moneteInsufficienti',
] as const;
export type CodiceErrore = (typeof CODICI_ERRORE)[number];

export type RisultatoAzione =
  | { ok: true; stato: StatoPartita; eventi: EventoGioco[] }
  | { ok: false; errore: CodiceErrore };
