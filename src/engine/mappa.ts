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

/**
 * Strade che partono da una casella adesso: quelle fisse più le scorciatoie già aperte,
 * meno quelle chiuse dal Drago del Reame (strade crollate; bivi delle maree nei turni pari).
 * La prima strada fissa resta sempre percorribile.
 */
export function successiviAttuali(stato: StatoPartita, id: string): string[] {
  const casella = casellaObbligatoria(stato.mappa, id);
  const reame = stato.reame;
  if (reame && reame.bivi.includes(id) && stato.turno % 2 === 0) return [casella.successivi[0]!];
  const aperte = stato.mappa.scorciatoie
    .filter((s) => s.da === id && stato.scorciatoieAperte.includes(s.id))
    .map((s) => s.verso);
  const tutte = [...casella.successivi, ...aperte];
  if (!reame || reame.chiuse.length === 0) return tutte;
  return tutte.filter((v, i) => i === 0 || !reame.chiuse.some((c) => c.da === id && c.verso === v));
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

/**
 * Dove si arriva avanzando di `passi` caselle senza scegliere: ci si ferma al primo bivio.
 * Serve per l'anteprima degli aggiusti (grafica e bot).
 */
export function anteprimaArrivo(stato: StatoPartita, da: string, passi: number): { casella: string; bivio: boolean } {
  let posizione = da;
  for (let i = 0; i < passi; i++) {
    const opzioni = successiviAttuali(stato, posizione);
    if (opzioni.length > 1) return { casella: posizione, bivio: true };
    posizione = opzioni[0]!;
  }
  return { casella: posizione, bivio: false };
}

/** Casella più vicina in avanti (meno passi) tra quelle che soddisfano la condizione, esclusa la partenza. */
export function piuVicinaAvanti(stato: StatoPartita, da: string, condizione: (id: string) => boolean): string | null {
  const visti = new Set([da]);
  let livello = [da];
  while (livello.length > 0) {
    const prossimo: string[] = [];
    for (const id of livello) {
      for (const s of successiviAttuali(stato, id)) {
        if (visti.has(s)) continue;
        if (condizione(s)) return s;
        visti.add(s);
        prossimo.push(s);
      }
    }
    livello = prossimo;
  }
  return null;
}
