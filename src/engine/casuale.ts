/**
 * Generatore casuale con seme (algoritmo mulberry32).
 *
 * Tutto il caso del gioco (dadi, pescate) passa da qui. Lo stato del generatore
 * è un solo intero a 32 bit che viene salvato dentro lo stato della partita:
 * con lo stesso seme la partita si ripete identica.
 */
export class Generatore {
  #seme: number;

  constructor(seme: number) {
    this.#seme = seme >>> 0;
  }

  /** Stato attuale del generatore, da salvare nello stato di partita. */
  get seme(): number {
    return this.#seme;
  }

  /** Numero in [0, 1). */
  numero(): number {
    this.#seme = (this.#seme + 0x6d2b79f5) >>> 0;
    let t = this.#seme;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Intero in [min, max], estremi compresi. */
  intero(min: number, max: number): number {
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max < min) {
      throw new RangeError('intervallo non valido');
    }
    return min + Math.floor(this.numero() * (max - min + 1));
  }

  /** Tiro di un dado con il numero di facce indicato (risultato da 1 a facce). */
  dado(facce: number): number {
    if (!Number.isSafeInteger(facce) || facce < 2) {
      throw new RangeError('numero di facce non valido');
    }
    return this.intero(1, facce);
  }
}
