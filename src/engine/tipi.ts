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
  /** Si sceglie una reliquia fra alcune pescate (`rara`: possono uscire anche quelle rare). */
  | { tipo: 'reliquia'; rara: boolean }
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

/** Creatura: si batte con d12 + Forza ≥ soglia. */
export interface DefinizioneCreatura {
  id: string;
  area: Area;
  soglia: number;
  /** Ricompensa se si vince. */
  gloria: number;
  monete: number;
  /** Probabilità (0-100) di trovare anche una reliquia. */
  reliquia: number;
  /** Se la reliquia trovata può essere anche rara. */
  reliquiaRara: boolean;
  rara: boolean;
  /** Penalità se si perde. */
  sconfitta: Effetto[];
}

export const CONTESTI_BONUS = ['creatura', 'fortuna', 'sfortuna', 'evento'] as const;
export type ContestoBonus = (typeof CONTESTI_BONUS)[number];

/** Effetto passivo di una reliquia: vale per tutta la partita finché la si tiene. */
export type EffettoReliquia =
  /** +valore ai tiri di quel tipo (creature, tabelle Fortuna/Sfortuna, eventi rischiosi). */
  | { tipo: 'bonusTiro'; contesto: ContestoBonus; valore: number }
  /** Ogni tiro di movimento che fa esattamente `faccia` dà Monete. */
  | { tipo: 'moneteSuTiro'; faccia: number; monete: number }
  | { tipo: 'aggiustiExtra'; valore: number }
  /** Monete quando si passa da un Negozio senza comprare. */
  | { tipo: 'moneteNegozio'; monete: number }
  | { tipo: 'gloriaCreatura'; valore: number }
  | { tipo: 'moneteCreatura'; valore: number }
  | { tipo: 'moneteVia'; valore: number }
  /** Sconto sui prezzi del negozio (minimo 1 Moneta). */
  | { tipo: 'scontoNegozio'; valore: number }
  /** Sconto sul prezzo della fuga dalle creature. */
  | { tipo: 'scontoFuga'; valore: number }
  /** Si può ritirare il dado di movimento `volte` volte per giro (si ricarica al Via). */
  | { tipo: 'ritiro'; volte: number };

export interface DefinizioneReliquia {
  id: string;
  rara: boolean;
  /** Reliquia di un drago: si ottiene solo completando la sua sfida. */
  drago: string | null;
  effetto: EffettoReliquia;
}

// ---------- draghi ----------

/** Condizione su un singolo tiro: un intervallo oppure pari/dispari. */
export type CondizioneTiro = { da: number; a: number } | { parita: 'pari' | 'dispari' };

/** Sfida di un drago, valutata sui tiri di movimento (con qualsiasi dado) mentre il drago è sulla mappa. */
export type SfidaDrago =
  /** La somma dei tiri tra min e max (compresi). */
  | { tipo: 'somma'; min: number; max: number }
  /** Due tiri di fila: il primo rispetta `primo`, quello dopo `secondo`. */
  | { tipo: 'coppia'; primo: CondizioneTiro; secondo: CondizioneTiro }
  /** Due tiri di fila con differenza al massimo `differenza`. */
  | { tipo: 'vicini'; differenza: number }
  /** Almeno `volte` tiri tra da e a. */
  | { tipo: 'almeno'; da: number; a: number; volte: number };

/** Come il Drago del Reame trasforma la mappa fino alla fine. */
export type TrasformazioneReame =
  /** Caselle normali → Sfortuna (Brace); ogni Sfortuna brucia anche delle Monete. */
  | { tipo: 'brace'; caselle: number; moneteBruciate: number }
  /** Alcuni bivi si chiudono nei turni pari (resta solo la prima strada). */
  | { tipo: 'maree'; bivi: number }
  /** A ogni nuovo turno il vento sposta tutti di ±passi; caselle normali → Portali. */
  | { tipo: 'vento'; passi: number; portali: number }
  /** Si aprono tutte le scorciatoie; alcuni bivi perdono una strada per sempre. */
  | { tipo: 'frana'; crolli: number }
  /** Caselle ghiacciate: chi ci si ferma col tiro scivola avanti di una. */
  | { tipo: 'ghiaccio'; caselle: number }
  /** Caselle normali → Fortuna; i tiri Fortuna hanno un bonus. */
  | { tipo: 'rigoglio'; caselle: number; bonus: number }
  /** Monete guadagnate dalle caselle moltiplicate; prezzi del negozio aumentati (in percento). */
  | { tipo: 'oro'; moltiplicatore: number; rincaro: number }
  /** Caselle coperte: si scopre cosa sono solo arrivandoci (solo grafica e bot). */
  | { tipo: 'ombra' };

/** Regola speciale di un Presagio (uno per partita). */
export type ModificatorePresagio =
  | { tipo: 'sogliaCreature'; valore: number }
  | { tipo: 'premiCreature'; moltiplicatore: number }
  | { tipo: 'gloriaCreatura'; valore: number }
  /** Prezzi del negozio in percentuale: -50 = metà, +25 = un quarto in più. */
  | { tipo: 'prezzi'; percentuale: number }
  | { tipo: 'escludiUsabili'; usabili: string[] }
  | { tipo: 'movimento'; valore: number }
  /** Monete guadagnate dalle caselle in percentuale (-50 = metà, minimo 1). */
  | { tipo: 'moneteCaselle'; percentuale: number }
  /** Aggiunti al bonus del Via (le Monete non scendono sotto 0). */
  | { tipo: 'via'; gloria: number; monete: number }
  | { tipo: 'scorciatoieAperte' }
  /** Punti percentuali in più per trovare una reliquia battendo una creatura. */
  | { tipo: 'probabilitaReliquia'; valore: number }
  | { tipo: 'moneteIniziali'; valore: number };

export interface DefinizionePresagio {
  id: string;
  modificatori: ModificatorePresagio[];
}

/** Cosa misura un titolo bonus: vince chi ne ha di più a fine partita. */
export const MISURE_TITOLO = [
  'creatureBattute',
  'casellePercorse',
  'moneteSpese',
  'sfideCompletate',
  'reliquie',
  'moneteFinali',
  'eventiRischiosi',
  'giri',
] as const;
export type MisuraTitolo = (typeof MISURE_TITOLO)[number];

export interface DefinizioneTitolo {
  id: string;
  misura: MisuraTitolo;
}

export interface DefinizioneDrago {
  id: string;
  /** Statistica che sale di 1 completando la sfida; null = a scelta. */
  statistica: Statistica | null;
  sfida: SfidaDrago;
  reame: TrasformazioneReame;
}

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
  creature: { fuga: number };
  reliquie: { massimo: number; offerte: number };
  draghi: {
    perPartita: number;
    /** Turni di comparsa per una partita di `turniRiferimento` turni (si scalano in proporzione). */
    comparsa: number[];
    turniRiferimento: number;
    santuari: { min: number; max: number };
    /** Turni in cui il drago resta sulla mappa: la sfida vale sui tiri di questi turni. */
    turniPermanenza: number;
    gloriaSfida: number;
    zoneReame: { numero: number; raggio: number };
  };
  /** Titoli bonus: quanti per partita e quanta Gloria danno a fine partita. */
  titoli: { perPartita: number; gloria: number };
  /** Aiuti per chi è ultimo in Gloria: mai Gloria, solo strumenti. */
  rimonta: { moneteFortuna: number; bonusSfortuna: number };
}

/** Peso di ogni usabile nei negozi di un'area (mancante = 1, 0 = mai). */
export type Assortimento = Partial<Record<Area, Record<string, number>>>;

export interface Contenuti {
  regole: Regole;
  tabelle: { fortuna: RigaTabella[]; sfortuna: RigaTabella[] };
  eventi: DefinizioneEvento[];
  usabili: DefinizioneUsabile[];
  assortimento: Assortimento;
  creature: DefinizioneCreatura[];
  reliquie: DefinizioneReliquia[];
  draghi: DefinizioneDrago[];
  presagi: DefinizionePresagio[];
  titoli: DefinizioneTitolo[];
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
  /** Id delle reliquie possedute (massimo regole.reliquie.massimo). */
  reliquie: string[];
  /** Creature battute (titolo Cacciatore). */
  creatureBattute: number;
  /** Eventi in cui ha scelto la strada rischiosa (titolo Temerario). */
  eventiRischiosi: number;
  /** Giri completati passando dal Via col bonus (titolo Pellegrino). */
  giri: number;
  /** Sfide dei draghi ora sulla mappa (una per drago, partono per tutti al suo arrivo). */
  sfide: SfidaInCorso[];
  /** Draghi di cui ha completato la sfida (titolo Devoto). */
  sfideCompletate: string[];
  /** Ritiri del dado già usati in questo giro. */
  ritiriUsati: number;
  /** Premi da scegliere a fine turno (statistica a scelta, reliquia del drago). */
  premiInSospeso: PremioInSospeso[];
  turniDaSaltare: number;
  /** Caselle percorse in avanti in tutta la partita (titolo Viaggiatore). */
  casellePercorse: number;
  /** Ultime caselle da cui è passato, per tornare indietro sulla stessa strada. */
  storia: string[];
  /** True se è tornato indietro oltre il Via: il prossimo passaggio non dà il bonus. */
  viaDaRipassare: boolean;
}

export interface SfidaInCorso {
  drago: string;
  /** Tiri di movimento fatti finora mentre il drago è sulla mappa. */
  tiri: number[];
  esito: EsitoSfida;
  /** Si è fermato su un Santuario acceso da questo drago. */
  santuario: boolean;
  /** Reliquia del drago già data (serve sfida riuscita più Santuario). */
  reliquia: boolean;
}

export type PremioInSospeso = { tipo: 'statistica' } | { tipo: 'reliquiaDrago'; drago: string };

export type MotivoMovimento = 'tiro' | 'effetto';

export type Fase =
  | { tipo: 'attesaTiro' }
  /** Dopo il tiro: si può correggere il risultato con gli aggiusti di Astuzia. */
  | { tipo: 'sceltaAggiusto'; valore: number; dado: string; facce: number; quanti: number; ritiro: boolean }
  /** Passando su un Negozio durante il movimento del tiro. */
  | { tipo: 'negozio'; offerte: string[]; comprati: string[]; passiRimanenti: number }
  | { tipo: 'sceltaBivio'; passiRimanenti: number; opzioni: string[]; motivo: MotivoMovimento }
  | { tipo: 'sceltaEvento'; evento: string }
  | { tipo: 'sceltaPortale'; destinazione: string; prezzo: number }
  /** Creatura incontrata: combattere o pagare per fuggire. */
  | { tipo: 'sceltaCreatura'; creatura: string }
  /** Scegliere una reliquia fra quelle pescate (o nessuna). */
  | { tipo: 'sceltaReliquia'; opzioni: string[] }
  /** Premio "+1 a scelta" (Drago dell'Ombra). */
  | { tipo: 'sceltaStatistica' }
  | { tipo: 'finita' };

export interface DragoInPartita {
  id: string;
  /** Turno in cui compare. */
  turno: number;
  comparso: boolean;
  /** Già volato via (dopo `turniPermanenza` turni). */
  partito: boolean;
  /** Il terzo: trasforma la mappa. */
  reame: boolean;
  /** Santuari accesi da questo drago. */
  santuari: string[];
}

/** Cambiamenti della mappa fatti dal Drago del Reame. */
/** Zona circolare della mappa trasformata dal Drago del Reame (coordinate della mappa). */
export interface ZonaReame {
  x: number;
  y: number;
  raggio: number;
}

export interface StatoReame {
  drago: string;
  /** Zone trasformate: gli effetti del Reame valgono solo qui. */
  zone: ZonaReame[];
  /** Caselle dentro le zone. */
  caselle: string[];
  /** Bivi che si chiudono nei turni pari (Marea). */
  bivi: string[];
  /** Caselle ghiacciate (Gelo). */
  ghiaccio: string[];
  /** Strade crollate (Pietra): non si possono più prendere. */
  chiuse: { da: string; verso: string }[];
  /** Caselle già scoperte (Ombra). */
  scoperte: string[];
}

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
  /** Creature ancora da pescare per ogni area. */
  mazziCreature: Partial<Record<Area, string[]>>;
  /** I draghi di questa partita, in ordine di comparsa. */
  draghi: DragoInPartita[];
  reame: StatoReame | null;
  /** Presagio della partita (regola speciale). */
  presagio: string | null;
  /** Titoli bonus in palio, mostrati a tutti dall'inizio. */
  titoli: string[];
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
  | { tipo: 'scegliPortale'; giocatore: string; usa: boolean }
  | { tipo: 'affrontaCreatura'; giocatore: string; scelta: SceltaCreatura }
  | { tipo: 'ritira'; giocatore: string }
  | { tipo: 'scegliStatistica'; giocatore: string; statistica: Statistica }
  /** `reliquia` null = non prenderne nessuna. `scarta` serve solo con le reliquie al massimo. */
  | { tipo: 'scegliReliquia'; giocatore: string; reliquia: string | null; scarta?: string | undefined };

export type SceltaCreatura = 'combatti' | 'fuggi';
export type EsitoSfida = 'inCorso' | 'riuscita' | 'fallita';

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
  | { tipo: 'creaturaIncontrata'; giocatore: string; creatura: string }
  | { tipo: 'tiroCreatura'; giocatore: string; creatura: string; dado: number; bonus: number; totale: number; soglia: number; riuscito: boolean }
  | { tipo: 'fuga'; giocatore: string; creatura: string; monete: number }
  | { tipo: 'creaturaBattuta'; giocatore: string; creatura: string }
  | { tipo: 'reliquiaOfferta'; giocatore: string; opzioni: string[] }
  | { tipo: 'reliquiaOttenuta'; giocatore: string; reliquia: string }
  | { tipo: 'reliquiaScartata'; giocatore: string; reliquia: string }
  | { tipo: 'reliquiaRifiutata'; giocatore: string }
  /** Una reliquia ha fatto effetto (prima dell'effetto stesso, per il registro). */
  | { tipo: 'reliquiaAttivata'; giocatore: string; reliquia: string }
  | { tipo: 'dadoRitirato'; giocatore: string }
  | { tipo: 'dragoComparso'; drago: string; santuari: string[]; reame: boolean }
  | {
      tipo: 'trasformazione';
      drago: string;
      zone: ZonaReame[];
      /** Caselle che hanno cambiato tipo. */
      caselle: { id: string; tipo: TipoCasella }[];
      ghiaccio: string[];
      bivi: string[];
      crolli: { da: string; verso: string }[];
      scorciatoie: string[];
    }
  | { tipo: 'santuarioRaggiunto'; giocatore: string; draghi: string[] }
  | { tipo: 'dragoPartito'; drago: string }
  | { tipo: 'sfidaTiro'; giocatore: string; drago: string; tiri: number[]; esito: EsitoSfida }
  | { tipo: 'sfidaRiuscita'; giocatore: string; drago: string }
  | { tipo: 'sfidaFallita'; giocatore: string; drago: string }
  | { tipo: 'vento'; giocatore: string; passi: number }
  | { tipo: 'scivolata'; giocatore: string; casella: string }
  | { tipo: 'braceBrucia'; giocatore: string }
  | { tipo: 'bonusMovimento'; giocatore: string; valore: number }
  | { tipo: 'aiutoRimonta'; giocatore: string; aiuto: 'monete' | 'sfortuna'; valore: number }
  | { tipo: 'titoloAssegnato'; titolo: string; giocatori: string[]; valore: number; gloria: number }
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
  'reliquiaNonValida',
  'ritiroNonDisponibile',
] as const;
export type CodiceErrore = (typeof CODICI_ERRORE)[number];

export type RisultatoAzione =
  | { ok: true; stato: StatoPartita; eventi: EventoGioco[] }
  | { ok: false; errore: CodiceErrore };
