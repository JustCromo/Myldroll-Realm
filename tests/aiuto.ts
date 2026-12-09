import { readFileSync } from 'node:fs';
import { caricaContenuti, caricaMappa } from '../src/data/schemi.ts';
import { nuovaPartita } from '../src/engine/partita.ts';
import type { Contenuti, StatoPartita } from '../src/engine/tipi.ts';
import { Generatore } from '../src/engine/casuale.ts';

function leggiJson(nome: string): unknown {
  return JSON.parse(readFileSync(new URL(`../src/data/${nome}`, import.meta.url), 'utf8'));
}

export function fileMappaProva(): unknown {
  return leggiJson('mappa-prova.json');
}

export function mappaProva() {
  return caricaMappa(fileMappaProva());
}

export function fileContenuti() {
  return {
    regole: leggiJson('regole.json') as Record<string, unknown>,
    tabelle: leggiJson('tabelle.json') as Record<string, unknown>,
    eventi: leggiJson('eventi.json') as Record<string, unknown>[],
    usabili: leggiJson('usabili.json') as Record<string, unknown>[],
    assortimento: leggiJson('negozi.json') as Record<string, unknown>,
    creature: leggiJson('creature.json') as Record<string, unknown>[],
    reliquie: leggiJson('reliquie.json') as Record<string, unknown>[],
    draghi: leggiJson('draghi.json') as Record<string, unknown>[],
    presagi: leggiJson('presagi.json') as Record<string, unknown>[],
    titoli: leggiJson('titoli.json') as Record<string, unknown>[],
  };
}

export function contenutiProva(): Contenuti {
  return caricaContenuti(fileContenuti());
}

export interface CasellaFile {
  id: string;
  tipo: string;
  area: string;
  successivi: string[];
  x: number;
  y: number;
  portale?: { destinazione: string; prezzo: number };
  leva?: string;
  [altro: string]: unknown;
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
    ] as CasellaFile[],
    scorciatoie: [] as { id: string; da: string; verso: string; [altro: string]: unknown }[],
  };
}

/**
 * Toglie l'Astuzia (e quindi gli aggiusti) a tutti: i test sulle caselle e sul movimento
 * restano semplici, senza la scelta dell'aggiusto dopo ogni tiro. I test sugli aggiusti
 * la rimettono a mano.
 */
export function senzaAggiusti(stato: StatoPartita): StatoPartita {
  for (const g of stato.giocatori) {
    g.astuzia = 0;
    g.aggiusti = 0;
  }
  return stato;
}

/**
 * Toglie il Presagio pescato (e i suoi effetti iniziali): i test restano indipendenti
 * dal Presagio. I test sui Presagi lo impostano a mano.
 */
export function senzaPresagio(stato: StatoPartita): StatoPartita {
  stato.presagio = null;
  stato.scorciatoieAperte = [];
  for (const g of stato.giocatori) g.monete = 0;
  return stato;
}

export function partitaDiProva(seme = 1, turniTotali = 30, giocatori = 2): StatoPartita {
  const nomi = ['Anna', 'Bruno', 'Carla', 'Dario'];
  return senzaPresagio(senzaAggiusti(nuovaPartita(
    {
      mappa: mappaProva(),
      contenuti: contenutiProva(),
      turniTotali,
      giocatori: nomi.slice(0, giocatori).map((nome) => ({ nome, tipo: 'umano' as const })),
    },
    seme,
  )));
}

/** Partita su una mappa qualsiasi (file grezzo), tutti umani. */
export function partitaSuMappa(fileMappa: unknown, giocatori = 2, seme = 1, turniTotali = 30): StatoPartita {
  const nomi = ['Anna', 'Bruno', 'Carla', 'Dario'];
  return senzaPresagio(senzaAggiusti(nuovaPartita(
    {
      mappa: caricaMappa(fileMappa),
      contenuti: contenutiProva(),
      turniTotali,
      giocatori: nomi.slice(0, giocatori).map((nome) => ({ nome, tipo: 'umano' as const })),
    },
    seme,
  )));
}

/** Primo seme per cui il generatore soddisfa la condizione (per forzare i tiri nei test). */
export function semeCon(condizione: (g: Generatore) => boolean): number {
  for (let s = 1; s < 20_000_000; s++) if (condizione(new Generatore(s))) return s;
  throw new Error('nessun seme trovato');
}

/** Imposta il generatore della partita in modo che i prossimi d12 siano proprio questi. */
export function conTiri(stato: StatoPartita, tiri: number[]): StatoPartita {
  stato.seme = semeCon((g) => tiri.every((t) => g.dado(12) === t));
  return stato;
}

/**
 * Mappa per provare gli effetti:
 * via → a → f(fortuna) → s(sfortuna) → e(evento) → l(leva) → p(portale verso z, 2 Monete) → m → z → via
 * Scorciatoia "sc" da a verso m, aperta dalla leva l.
 */
export function fileMappaEffetti() {
  const c = (id: string, tipo: string, succ: string, x: number, extra: Partial<CasellaFile> = {}): CasellaFile => ({
    id,
    tipo,
    area: 'bosco',
    successivi: [succ],
    x,
    y: 0,
    ...extra,
  });
  return {
    versione: 1,
    partenza: 'via',
    caselle: [
      c('via', 'via', 'a', 0),
      c('a', 'normale', 'f', 1),
      c('f', 'fortuna', 's', 2),
      c('s', 'sfortuna', 'e', 3),
      c('e', 'evento', 'l', 4),
      c('l', 'leva', 'p', 5, { leva: 'sc' }),
      c('p', 'portale', 'm', 6, { portale: { destinazione: 'z', prezzo: 2 } }),
      c('m', 'normale', 'z', 7),
      c('z', 'normale', 'via', 8),
    ],
    scorciatoie: [{ id: 'sc', da: 'a', verso: 'm' }] as { id: string; da: string; verso: string; [altro: string]: unknown }[],
  };
}
