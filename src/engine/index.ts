export * from './tipi.ts';
export { Generatore } from './casuale.ts';
export { trovaCasella, successiviAttuali } from './mappa.ts';
export {
  applicaAzione,
  nuovaPartita,
  giocatoreAttivo,
  ErroreConfig,
  TURNI_PREDEFINITI,
  MIN_GIOCATORI,
  MAX_GIOCATORI,
  type ConfigPartita,
} from './partita.ts';
export { classifica, vincitori, type RigaClassifica } from './classifica.ts';
