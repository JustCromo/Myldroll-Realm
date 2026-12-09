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
  | { tipo: 'statistica'; statistica: Statistica; valore: number }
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

export const EFFETTI_USABILE = ['scudo', 'trappola', 'scambio', 'portaleTascabile', 'fulmine'] as const;
export type EffettoUsabile = (typeof EFFETTI_USABILE)[number];

interface BaseUsabile {
  id: string;
  rarita: Rarita;
  /** Prezzo al negozio; null = non si compra. */
  prezzo: number | null;
}

/** Dado speciale: si tira al posto del d12 (`quanti` dadi da `facce` facce, sommati). */
export interface UsabileDado extends BaseUsabile {
  tipo: 'dado';
  facce: number;
  quanti: number;
}

export interface UsabileEffetto extends BaseUsabile {
  tipo: EffettoUsabile;
}

export type DefinizioneUsabile = UsabileDado | UsabileEffetto;

/** Numeri delle regole, tutti nel file dati per il bilanciamento. */
export interface Regole {
  dadoBase: number;
  statisticaIniziale: number;
  statisticaMassima: number;
  maxUsabili: number;
  via: { gloria: number; monete: number };
  leva: { monete: number };
  negozio: { offerte: number };
  trappola: { monete: number };
  fulmine: { monete: number };
}

/** Peso di ogni usabile nei negozi di un'area (mancante = 1, 0 = mai). */
export type Assortimento = Partial<Record<Area, Record<string, number>>>;

export interface Contenuti {
  regole: Regole;
  tabelle: { fortuna: RigaTabella[]; sfortuna: RigaTabella[] };
  eventi: DefinizioneEvento[];
  usabili: DefinizioneUsabile[];
  assortimento: Assortimento;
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
  /** Aggiusti di Astuzia rimasti: ±1 al movimento ciascuno, si ricaricano al Via. */
  aggiusti: number;
  /** Monete spese al negozio (titolo Mercante). */
  moneteSpese: number;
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
  /** Dopo il tiro: si può correggere il risultato con gli aggiusti di Astuzia. */
  | { tipo: 'sceltaAggiusto'; valore: number }
  /** Passando su un Negozio durante il movimento del tiro. */
  | { tipo: 'negozio'; offerte: string[]; comprati: string[]; passiRimanenti: number }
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
  /** Trappole piazzate: chi si ferma sulla casella paga il proprietario. */
  trappole: { casella: string; proprietario: string }[];
  /** True se il giocatore di turno ha già usato un usabile (uno per turno). */
  usabileUsato: boolean;
  /** Eventi ancora da pescare per ogni area (si rimescolano quando finiscono). */
  mazziEventi: Partial<Record<Area, string[]>>;
}

// ---------- azioni ed eventi ----------

export type SceltaEvento = 'sicura' | 'rischiosa';

export type Azione =
  /** `dado`: id di un dado speciale posseduto da usare al posto del d12. */
  | { tipo: 'tira'; giocatore: string; dado?: string | undefined }
  | { tipo: 'muovi'; giocatore: string; aggiusto: number }
  | { tipo: 'usaUsabile'; giocatore: string; usabile: string; bersaglio?: string | undefined }
  | { tipo: 'compra'; giocatore: string; usabile: string }
  | { tipo: 'esciNegozio'; giocatore: string }
  | { tipo: 'scegliBivio'; giocatore: string; verso: string }
  | { tipo: 'scegliEvento'; giocatore: string; scelta: SceltaEvento }
  | { tipo: 'scegliPortale'; giocatore: string; usa: boolean };

export type EventoGioco =
  | { tipo: 'dadoTirato'; giocatore: string; dado: string; facce: number; tiri: number[]; valore: number }
  | { tipo: 'aggiustoUsato'; giocatore: string; aggiusto: number; passi: number }
  | { tipo: 'aggiustiRicaricati'; giocatore: string; aggiusti: number }
  | { tipo: 'usabileUsato'; giocatore: string; usabile: string }
  | { tipo: 'negozioAperto'; giocatore: string; casella: string; offerte: string[] }
  | { tipo: 'acquisto'; giocatore: string; usabile: string; prezzo: number }
  | { tipo: 'scudoUsato'; giocatore: string }
  | { tipo: 'trappolaPiazzata'; giocatore: string; casella: string }
  | { tipo: 'trappolaScattata'; giocatore: string; proprietario: string; casella: string; monete: number }
  | { tipo: 'scambio'; giocatore: string; con: string }
  | { tipo: 'fulmine'; giocatore: string; colpiti: string[] }
  | { tipo: 'statistica'; giocatore: string; statistica: Statistica; variazione: number; totale: number }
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
  'usabileNonPosseduto',
  'usabileGiaUsato',
  'usabileNonUsabile',
  'inventarioPieno',
  'nonInVendita',
  'aggiustoNonValido',
] as const;
export type CodiceErrore = (typeof CODICI_ERRORE)[number];

export type RisultatoAzione =
  | { ok: true; stato: StatoPartita; eventi: EventoGioco[] }
  | { ok: false; errore: CodiceErrore };
