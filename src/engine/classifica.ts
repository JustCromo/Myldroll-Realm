import type { Giocatore, StatoPartita } from './tipi.ts';

export interface RigaClassifica {
  /** Posto in classifica, da 1. A pari Gloria si condivide lo stesso posto. */
  posto: number;
  giocatore: Giocatore;
}

/** Classifica per Gloria (più alta prima). A pari merito resta l'ordine di gioco. */
export function classifica(stato: StatoPartita): RigaClassifica[] {
  const ordinati = stato.giocatori
    .map((giocatore, indice) => ({ giocatore, indice }))
    .sort((a, b) => b.giocatore.gloria - a.giocatore.gloria || a.indice - b.indice);

  const righe: RigaClassifica[] = [];
  ordinati.forEach(({ giocatore }, i) => {
    const precedente = righe[i - 1];
    const posto = precedente && precedente.giocatore.gloria === giocatore.gloria ? precedente.posto : i + 1;
    righe.push({ posto, giocatore });
  });
  return righe;
}

/** Vincitori: tutti quelli al primo posto (possono essere più di uno). */
export function vincitori(stato: StatoPartita): Giocatore[] {
  return classifica(stato)
    .filter((r) => r.posto === 1)
    .map((r) => r.giocatore);
}
