import it from './it.json' with { type: 'json' };
import type { CodiceErrore } from '../engine/tipi.ts';

/** Testi per l'interfaccia. Per ora solo italiano. */
export const testi = it;

export function testoErrore(codice: CodiceErrore): string {
  return testi.errori[codice];
}

/** Sostituisce i segnaposto {nome} con i valori. I segnaposto sconosciuti restano com'erano. */
export function formatta(modello: string, valori: Record<string, string | number>): string {
  return modello.replace(/\{(\w+)\}/g, (intero, chiave: string) =>
    Object.hasOwn(valori, chiave) ? String(valori[chiave]) : intero,
  );
}
