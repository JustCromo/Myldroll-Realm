/**
 * Generatore della mappa completa: prima il mondo, poi i sentieri, poi le caselle.
 * Porta in TypeScript tools/pixel/mapgen.py (dati) e tools/pixel/check_map.py (controlli).
 * Stesso seme = stessa mappa. Niente Phaser né DOM: il disegno è in src/game/disegnoMappa.ts.
 */
import { Generatore } from '../engine/casuale.ts';
import { AREE, type Area, type TipoCasella } from '../engine/tipi.ts';
import { creaMondo, type Mondo, type Punto } from './mondo.ts';
import { creaRete, siIncrociano, type Nodo, type Rete } from './sentieri.ts';

export { ALTEZZA_MONDO, LARGHEZZA_MONDO } from './mondo.ts';
export type { Mondo, Punto } from './mondo.ts';

/** Casella nel formato del file mappa (lo stesso di src/data/mappa-prova.json). */
export interface CasellaGenerata {
  id: string;
  tipo: TipoCasella;
  area: Area;
  successivi: string[];
  x: number;
  y: number;
  portale?: { destinazione: string; prezzo: number };
  leva?: string;
}

export interface FileMappa {
  versione: 1;
  partenza: string;
  caselle: CasellaGenerata[];
  scorciatoie: { id: string; da: string; verso: string }[];
}

export interface MappaGenerata {
  /** Seme usato davvero (se un seme non passa i controlli si prova il successivo). */
  seme: number;
  mondo: Mondo;
  rete: Rete;
  file: FileMappa;
  controllo: EsitoControllo;
}

/** Pesi dei tipi di casella "di riempimento"; il resto viene messo in posti fissi. */
const PESI: [TipoCasella, number][] = [
  ['normale', 34],
  ['fortuna', 16],
  ['sfortuna', 13],
  ['evento', 13],
  ['creatura', 14],
];
/** Caselle fisse per area, in frazione dell'area lungo l'anello. */
const FISSE: [number, TipoCasella][] = [
  [0.3, 'negozio'],
  [0.7, 'santuario'],
  [0.9, 'negozio'],
];
/** Portali: dove sono sull'anello, dove portano (sempre in avanti) e quanto costano. */
const PORTALI = [
  { da: 1.5, verso: 2.5, prezzo: 3 },
  { da: 3.5, verso: 3.9, prezzo: 0 },
];
const TENTATIVI = 20;

const id = (n: number) => `c${n}`;

/** Genera la mappa col seme dato; se non passa i controlli prova i semi successivi. */
export function generaMappa(seme: number): MappaGenerata {
  for (let t = 0; t < TENTATIVI; t++) {
    const s = (seme + t) >>> 0;
    const rng = new Generatore(s);
    const mondo = creaMondo(rng);
    const rete = creaRete(mondo, rng);
    const file = assegnaCaselle(mondo, rete, rng);
    const controllo = controllaMappa(file);
    if (controllo.ok) return { seme: s, mondo, rete, file, controllo };
  }
  throw new Error('nessuna mappa valida');
}

function areaDi(m: Mondo, p: Punto): Area {
  return AREE[m.regione[Math.trunc(p.y) * m.larghezza + Math.trunc(p.x)]!]!;
}

function assegnaCaselle(m: Mondo, rete: Rete, rng: Generatore): FileMappa {
  const { nodi, giro: n } = rete;
  const tipi: TipoCasella[] = nodi.map(() => {
    let r = rng.numero() * 90;
    for (const [tipo, peso] of PESI) {
      r -= peso;
      if (r <= 0) return tipo;
    }
    return 'normale';
  });
  nodi.forEach((nd, i) => {
    if (nd.bivio) tipi[i] = nd.bivio;
  });
  tipi[0] = 'via';
  const speciale = (i: number) => ['bivio', 'leva', 'via', 'negozio', 'santuario', 'portale'].includes(tipi[i]!);
  /** Prima casella libera dell'anello a partire dalla frazione `f` del giro. */
  const libera = (f: number) => {
    let i = Math.floor((f * n) / AREE.length) % n;
    for (let k = 0; k < n && speciale(i); k++) i = (i + 1) % n;
    return i;
  };
  for (let k = 0; k < AREE.length; k++) {
    for (const [off, tipo] of FISSE) tipi[libera(k + off)] = tipo;
  }
  const portali = PORTALI.map((p) => {
    const da = libera(p.da);
    tipi[da] = 'portale';
    return { da, p };
  });

  const scorciatoie: FileMappa['scorciatoie'] = [];
  const caselle: CasellaGenerata[] = nodi.map((nd: Nodo, i) => {
    const c: CasellaGenerata = { id: id(i), tipo: tipi[i]!, area: areaDi(m, nd), successivi: nd.next.map(id), x: nd.x, y: nd.y };
    if (nd.bivio === 'leva') {
      // La Leva apre la strada in più: finché è chiusa si va solo dritti.
      const sc = `scorciatoia${scorciatoie.length + 1}`;
      scorciatoie.push({ id: sc, da: c.id, verso: id(nd.next[1]!) });
      c.successivi = [id(nd.next[0]!)];
      c.leva = sc;
    }
    return c;
  });
  for (const { da, p } of portali) {
    let verso = Math.floor((p.verso * n) / AREE.length) % n;
    while (tipi[verso] === 'via' || tipi[verso] === 'portale') verso = (verso + 1) % n;
    caselle[da]!.portale = { destinazione: id(verso), prezzo: p.prezzo };
  }
  return { versione: 1, partenza: id(0), caselle, scorciatoie };
}

export interface EsitoControllo {
  ok: boolean;
  caselle: number;
  bivi: number;
  incroci: number;
  sovrapposte: number;
  collegamentiValidi: boolean;
  raggiungibili: number;
  tornanoAlVia: number;
}

/**
 * Controlli di check_map.py: nessun incrocio tra sentieri senza casella in comune, nessuna casella
 * sovrapposta (meno di 14 px), collegamenti validi, ogni casella raggiungibile dal Via e da ogni
 * casella si torna al Via. Le scorciatoie contano come strade (aperte).
 */
export function controllaMappa(file: FileMappa): EsitoControllo {
  const pos = new Map(file.caselle.map((c) => [c.id, c]));
  const uscite = new Map<string, string[]>(file.caselle.map((c) => [c.id, [...c.successivi]]));
  for (const s of file.scorciatoie) uscite.get(s.da)?.push(s.verso);
  const collegamentiValidi = [...uscite.values()].every((l) => l.every((v) => pos.has(v)));
  const segmenti = [...uscite].flatMap(([a, l]) => l.filter((b) => pos.has(b)).map((b) => [a, b] as const));

  let incroci = 0;
  for (let i = 0; i < segmenti.length; i++) {
    const [a, b] = segmenti[i]!;
    for (const [c, e] of segmenti.slice(i + 1)) {
      if (new Set([a, b, c, e]).size === 4 && siIncrociano(pos.get(a)!, pos.get(b)!, pos.get(c)!, pos.get(e)!)) incroci++;
    }
  }
  let sovrapposte = 0;
  const lista = file.caselle;
  for (let i = 0; i < lista.length; i++) {
    for (let j = i + 1; j < lista.length; j++) {
      if (Math.hypot(lista[i]!.x - lista[j]!.x, lista[i]!.y - lista[j]!.y) < 14) sovrapposte++;
    }
  }
  const visita = (vicini: (id: string) => string[]) => {
    const visti = new Set([file.partenza]);
    const pila = [file.partenza];
    while (pila.length > 0) {
      for (const v of vicini(pila.pop()!)) {
        if (!visti.has(v)) {
          visti.add(v);
          pila.push(v);
        }
      }
    }
    return visti.size;
  };
  const indietro = new Map<string, string[]>();
  for (const [a, b] of segmenti) indietro.set(b, [...(indietro.get(b) ?? []), a]);
  const raggiungibili = visita((x) => uscite.get(x) ?? []);
  const tornanoAlVia = visita((x) => indietro.get(x) ?? []);
  const bivi = [...uscite.values()].filter((l) => l.length > 1).length;
  const tot = lista.length;
  return {
    ok: incroci === 0 && sovrapposte === 0 && collegamentiValidi && raggiungibili === tot && tornanoAlVia === tot,
    caselle: tot,
    bivi,
    incroci,
    sovrapposte,
    collegamentiValidi,
    raggiungibili,
    tornanoAlVia,
  };
}
