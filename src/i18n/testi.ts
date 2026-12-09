import it from './it.json';
import type { CodiceErrore } from '../engine/tipi.ts';

/** Testi per l'interfaccia. Per ora solo italiano. */
export const testi = it;

export function testoErrore(codice: CodiceErrore): string {
  return testi.errori[codice];
}
