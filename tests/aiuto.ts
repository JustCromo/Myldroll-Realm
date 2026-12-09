import { readFileSync } from 'node:fs';
import { caricaMappa } from '../src/data/schemi.ts';
import { nuovaPartita } from '../src/engine/partita.ts';
import type { StatoPartita } from '../src/engine/tipi.ts';

export function fileMappaProva(): unknown {
  return JSON.parse(readFileSync(new URL('../src/data/mappa-prova.json', import.meta.url), 'utf8'));
}

export function mappaProva() {
  return caricaMappa(fileMappaProva());
}

/** Piccolo anello: via → a → b(bivio) → [c1 → d] | [c2 → d] → via */
export function fileMappaMini() {
  return {
    versione: 1,
    partenza: 'via',
    caselle: [
      { id: 'via', tipo: 'via', area: 'bosco', successivi: ['a'], x: 0, y: 0 },
      { id: 'a', tipo: 'normale', area: 'bosco', successivi: ['b'], x: 1, y: 0 },
      { id: 'b', tipo: 'bivio', area: 'bosco', successivi: ['c1', 'c2'], x: 2, y: 0 },
      { id: 'c1', tipo: 'normale', area: 'bosco', successivi: ['d'], x: 3, y: -1 },
      { id: 'c2', tipo: 'fortuna', area: 'bosco', successivi: ['d'], x: 3, y: 1 },
      { id: 'd', tipo: 'normale', area: 'bosco', successivi: ['via'], x: 4, y: 0 },
    ],
  };
}

export function partitaDiProva(seme = 1, turniTotali = 30, giocatori = 2): StatoPartita {
  const nomi = ['Anna', 'Bruno', 'Carla', 'Dario'];
  return nuovaPartita(
    {
      mappa: mappaProva(),
      turniTotali,
      giocatori: nomi.slice(0, giocatori).map((nome) => ({ nome, tipo: 'umano' as const })),
    },
    seme,
  );
}
