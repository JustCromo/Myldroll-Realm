import type { Casella, Mappa } from './tipi.ts';

/** Legge una casella in modo sicuro (solo proprietà proprie dell'oggetto). */
export function trovaCasella(mappa: Mappa, id: string): Casella | undefined {
  return Object.hasOwn(mappa.caselle, id) ? mappa.caselle[id] : undefined;
}

/** Come `trovaCasella`, ma la casella deve esistere: se manca lo stato è corrotto. */
export function casellaObbligatoria(mappa: Mappa, id: string): Casella {
  const casella = trovaCasella(mappa, id);
  if (!casella) throw new Error('stato di partita incoerente');
  return casella;
}
