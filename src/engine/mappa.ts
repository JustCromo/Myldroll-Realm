import type { Casella, Mappa, StatoPartita } from './tipi.ts';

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

/** Strade che partono da una casella adesso: quelle fisse più le scorciatoie già aperte. */
export function successiviAttuali(stato: StatoPartita, id: string): string[] {
  const casella = casellaObbligatoria(stato.mappa, id);
  const aperte = stato.mappa.scorciatoie
    .filter((s) => s.da === id && stato.scorciatoieAperte.includes(s.id))
    .map((s) => s.verso);
  return [...casella.successivi, ...aperte];
}

/** Prima casella da cui si arriva a `id` (strade fisse o scorciatoie aperte), in ordine di mappa. */
export function primoPrecedente(stato: StatoPartita, id: string): string {
  for (const c of Object.values(stato.mappa.caselle)) {
    if (c.successivi.includes(id)) return c.id;
  }
  for (const s of stato.mappa.scorciatoie) {
    if (s.verso === id && stato.scorciatoieAperte.includes(s.id)) return s.da;
  }
  // Si arriva solo da una scorciatoia ancora chiusa: si torna comunque da lì.
  const scorciatoia = stato.mappa.scorciatoie.find((s) => s.verso === id);
  if (scorciatoia) return scorciatoia.da;
  throw new Error('stato di partita incoerente');
}

/** True se `a` è un bivio in questo momento (contando le scorciatoie aperte). */
export function eBivioAdesso(stato: StatoPartita, id: string): boolean {
  return successiviAttuali(stato, id).length > 1;
}
