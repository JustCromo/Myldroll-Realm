/**
 * Sentieri tracciati con A* su una griglia di costi da 8 px: anello principale, 2 scorciatoie
 * a Leva vicino al centro, 2 bivi per area. Porta in TypeScript `network` di tools/pixel/mapgen.py.
 */
import type { Generatore } from '../engine/casuale.ts';
import { AREE } from '../engine/tipi.ts';
import { CENTRO, uniforme, type Mondo, type Punto } from './mondo.ts';

const CELLA = 8;
/** Distanza in linea retta tra due caselle, in pixel. */
export const PASSO = 21;
/** Distanza minima tra una casella nuova e quelle che ci sono già. */
const DISTANZA_MINIMA = 17;
const MURO = 1e6;

export interface Nodo {
  id: number;
  x: number;
  y: number;
  next: number[];
  /** Inizio di un sentiero in più: bivio libero o scorciatoia a Leva. */
  bivio?: 'bivio' | 'leva';
}

export interface Rete {
  nodi: Nodo[];
  /** Caselle dell'anello principale: sono i nodi da 0 a giro-1. */
  giro: number;
  /** Linee dei sentieri, per il disegno. */
  percorsi: Punto[][];
}

interface GrigliaCosti {
  gw: number;
  gh: number;
  costo: Float64Array;
}

function grigliaCosti(m: Mondo): GrigliaCosti {
  const gw = Math.floor(m.larghezza / CELLA);
  const gh = Math.floor(m.altezza / CELLA);
  const campione = (a: Uint8Array, gy: number, gx: number) => a[(gy * CELLA + CELLA / 2) * m.larghezza + gx * CELLA + CELLA / 2]!;
  const lvl = (gy: number, gx: number) => campione(m.livello, gy, gx);
  const costo = new Float64Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      // gradiente come numpy: differenze centrali, da un lato solo sui bordi
      const dx =
        gx === 0 ? lvl(gy, 1) - lvl(gy, 0) : gx === gw - 1 ? lvl(gy, gx) - lvl(gy, gx - 1) : (lvl(gy, gx + 1) - lvl(gy, gx - 1)) / 2;
      const dy =
        gy === 0 ? lvl(1, gx) - lvl(0, gx) : gy === gh - 1 ? lvl(gy, gx) - lvl(gy - 1, gx) : (lvl(gy + 1, gx) - lvl(gy - 1, gx)) / 2;
      let c = 1 + 5 * (Math.abs(dx) + Math.abs(dy));
      if (campione(m.regione, gy, gx) === 2 && lvl(gy, gx) >= 4) c += 25; // vette delle Gole
      if (campione(m.fiume, gy, gx)) c += 14; // ponte
      if (campione(m.stagni, gy, gx)) c += 5; // passerella
      if (campione(m.lago, gy, gx)) c = MURO;
      const margine = 4;
      if (gx < margine || gy < margine || gx >= gw - margine || gy >= gh - margine) c = MURO;
      costo[gy * gw + gx] = c;
    }
  }
  return { gw, gh, costo };
}

/** Coda con priorità (heap binario); a parità di priorità vince l'indice più basso. */
class Coda {
  #f: number[] = [];
  #k: number[] = [];
  get vuota() {
    return this.#f.length === 0;
  }
  #prima(i: number, j: number) {
    return this.#f[i]! < this.#f[j]! || (this.#f[i] === this.#f[j] && this.#k[i]! < this.#k[j]!);
  }
  #scambia(i: number, j: number) {
    [this.#f[i], this.#f[j]] = [this.#f[j]!, this.#f[i]!];
    [this.#k[i], this.#k[j]] = [this.#k[j]!, this.#k[i]!];
  }
  metti(f: number, k: number) {
    this.#f.push(f);
    this.#k.push(k);
    let i = this.#f.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.#prima(i, p)) break;
      this.#scambia(i, p);
      i = p;
    }
  }
  togli(): number {
    const k = this.#k[0]!;
    const ultimo = this.#f.length - 1;
    this.#scambia(0, ultimo);
    this.#f.pop();
    this.#k.pop();
    let i = 0;
    for (;;) {
      const a = 2 * i + 1;
      const b = a + 1;
      let m = i;
      if (a < this.#f.length && this.#prima(a, m)) m = a;
      if (b < this.#f.length && this.#prima(b, m)) m = b;
      if (m === i) break;
      this.#scambia(i, m);
      i = m;
    }
    return k;
  }
}

function aStella(g: GrigliaCosti, a: Punto, b: Punto, extra?: Float64Array): Punto[] {
  const { gw, gh, costo } = g;
  const c = (i: number) => costo[i]! + (extra ? extra[i]! : 0);
  const cella = (p: Punto) => Math.floor(p.y / CELLA) * gw + Math.floor(p.x / CELLA);
  const sa = cella(a);
  const sb = cella(b);
  const by = Math.floor(sb / gw);
  const bx = sb % gw;
  const dist = new Float64Array(gw * gh).fill(Infinity);
  const da = new Int32Array(gw * gh).fill(-1);
  dist[sa] = 0;
  const coda = new Coda();
  coda.metti(0, sa);
  while (!coda.vuota) {
    const cur = coda.togli();
    if (cur === sb) break;
    const cy = Math.floor(cur / gw);
    const cx = cur % gw;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dy && !dx) continue;
        const ny = cy + dy;
        const nx = cx + dx;
        if (ny < 0 || ny >= gh || nx < 0 || nx >= gw) continue;
        const n = ny * gw + nx;
        const passo = ((c(cur) + c(n)) / 2) * (dx && dy ? 1.414 : 1);
        const nd = dist[cur]! + passo;
        if (nd < dist[n]!) {
          dist[n] = nd;
          da[n] = cur;
          coda.metti(nd + Math.hypot(ny - by, nx - bx), n);
        }
      }
    }
  }
  const percorso = [sb];
  while (da[percorso[percorso.length - 1]!]! >= 0) percorso.push(da[percorso[percorso.length - 1]!]!);
  const punti = percorso.reverse().map((i) => ({ x: (i % gw) * CELLA + CELLA / 2, y: Math.floor(i / gw) * CELLA + CELLA / 2 }));
  return chaikin(punti, 3);
}

/** Arrotonda gli angoli della linea (taglio degli spigoli di Chaikin). */
function chaikin(punti: Punto[], volte: number): Punto[] {
  let pts = punti;
  for (let v = 0; v < volte; v++) {
    const out = [pts[0]!];
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i]!;
      const q = pts[i + 1]!;
      out.push({ x: 0.75 * p.x + 0.25 * q.x, y: 0.75 * p.y + 0.25 * q.y }, { x: 0.25 * p.x + 0.75 * q.x, y: 0.25 * p.y + 0.75 * q.y });
    }
    out.push(pts[pts.length - 1]!);
    pts = out;
  }
  return pts;
}

const distanza = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Toglie i tratti in cui il sentiero torna vicino a dove era già passato
 * (rametti morti, piccoli giri chiusi, incroci con se stesso).
 */
function senzaRitorni(punti: Punto[], chiuso = false, vicino = 15, salto = 12): Punto[] {
  let out: Punto[] = [];
  const griglia = new Map<string, number[]>();
  const chiave = (p: Punto) => `${Math.floor(p.x / vicino)},${Math.floor(p.y / vicino)}`;
  const totale = punti.length;
  punti.forEach((p, idx) => {
    const kx = Math.floor(p.x / vicino);
    const ky = Math.floor(p.y / vicino);
    let colpo: number | null = null;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const j of griglia.get(`${kx + dx},${ky + dy}`) ?? []) {
          // la chiusura dell'anello non è un ritorno indietro
          if (chiuso && idx > totale * 0.6 && j < totale * 0.08) continue;
          if (j < out.length - salto && distanza(out[j]!, p) < vicino && (colpo === null || j < colpo)) colpo = j;
        }
      }
    }
    if (colpo !== null) {
      for (const q of out.slice(colpo + 1)) {
        const lista = griglia.get(chiave(q));
        if (lista) griglia.set(chiave(q), lista.filter((j) => j <= colpo!));
      }
      out = out.slice(0, colpo + 1);
      return;
    }
    const k = chiave(p);
    griglia.set(k, [...(griglia.get(k) ?? []), out.length]);
    out.push(p);
  });
  return out;
}

/** Caselle lungo il sentiero, ognuna ad almeno `passo` pixel in linea retta dalla precedente. */
function lungoIlSentiero(linea: Punto[], passo: number, chiuso = false): Punto[] {
  const fitta: Punto[] = [];
  for (let i = 0; i + 1 < linea.length; i++) {
    const p = linea[i]!;
    const q = linea[i + 1]!;
    const k = Math.max(1, Math.floor(distanza(p, q)));
    for (let t = 0; t < k; t++) fitta.push({ x: p.x + ((q.x - p.x) * t) / k, y: p.y + ((q.y - p.y) * t) / k });
  }
  fitta.push(linea[linea.length - 1]!);
  const out = [fitta[0]!];
  for (const p of fitta.slice(1)) if (distanza(p, out[out.length - 1]!) >= passo) out.push(p);
  const fine = chiuso ? fitta[0]! : fitta[fitta.length - 1]!;
  while (out.length > 1 && distanza(out[out.length - 1]!, fine) < passo * 0.85) out.pop();
  if (!chiuso) out.push(fine);
  return out;
}

/** Il punto asciutto più vicino (a spirale), lontano almeno 50 px dai bordi. */
export function puntoAsciutto(m: Mondo, p: Punto): Punto {
  const x = Math.trunc(Math.min(Math.max(p.x, 50), m.larghezza - 50));
  const y = Math.trunc(Math.min(Math.max(p.y, 50), m.altezza - 50));
  if (!m.acqua[y * m.larghezza + x]) return { x, y };
  for (let r = 8; r < 300; r += 8) {
    for (let a = 0; a < 360; a += 20) {
      const xx = Math.trunc(x + r * Math.cos((a * Math.PI) / 180));
      const yy = Math.trunc(y + r * Math.sin((a * Math.PI) / 180));
      if (xx >= 50 && xx < m.larghezza - 50 && yy >= 50 && yy < m.altezza - 50 && !m.acqua[yy * m.larghezza + xx]) return { x: xx, y: yy };
    }
  }
  return { x, y };
}

/** True se i segmenti p1-p2 e p3-p4 si incrociano. */
export function siIncrociano(p1: Punto, p2: Punto, p3: Punto, p4: Punto): boolean {
  const ccw = (a: Punto, b: Punto, c: Punto) => (c.y - a.y) * (b.x - a.x) > (b.y - a.y) * (c.x - a.x);
  return ccw(p1, p3, p4) !== ccw(p2, p3, p4) && ccw(p1, p2, p3) !== ccw(p1, p2, p4);
}

/** Allarga la maschera della griglia di `r` celle (quadrato), senza uscire dai bordi. */
function allarga(maschera: Float64Array, gw: number, gh: number, r: number): Float64Array<ArrayBuffer> {
  const out = new Float64Array(maschera.length);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      if (!maschera[y * gw + x]) continue;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const yy = y + dy;
          const xx = x + dx;
          if (yy >= 0 && yy < gh && xx >= 0 && xx < gw) out[yy * gw + xx] = 1;
        }
      }
    }
  }
  return out;
}

export function creaRete(m: Mondo, rng: Generatore): Rete {
  const griglia = grigliaCosti(m);
  const { gw, gh } = griglia;
  const N = AREE.length;

  // Anello principale attraverso 10 punti: il centro di ogni area e un punto tra un'area e la successiva.
  const tappe: Punto[] = [];
  for (let k = 0; k < N; k++) {
    const s = m.semi[k]!;
    const t = m.semi[(k + 1) % N]!;
    tappe.push(puntoAsciutto(m, s));
    const f = 1.18 + uniforme(rng, -0.06, 0.06);
    tappe.push(puntoAsciutto(m, { x: CENTRO.x + ((s.x + t.x) / 2 - CENTRO.x) * f, y: CENTRO.y + ((s.y + t.y) / 2 - CENTRO.y) * f }));
  }
  let anello: Punto[] = [];
  tappe.forEach((a, i) => {
    const tratto = aStella(griglia, a, tappe[(i + 1) % tappe.length]!);
    anello = anello.length === 0 ? tratto : anello.concat(tratto.slice(1));
  });
  anello = senzaRitorni(anello, true);
  const principale = lungoIlSentiero([...anello, anello[0]!], PASSO, true);
  const n = principale.length;
  const nodi: Nodo[] = principale.map((p, i) => ({ id: i, x: Math.round(p.x), y: Math.round(p.y), next: [(i + 1) % n] }));
  const percorsi: Punto[][] = [[...anello, anello[0]!]];

  let usate: Float64Array = new Float64Array(gw * gh);
  const segna = (x: number, y: number) => (usate[Math.floor(y / CELLA) * gw + Math.floor(x / CELLA)] = 1);
  for (const p of principale) segna(p.x, p.y);
  usate = allarga(usate, gw, gh, 4);
  const evita = () => usate.map((u) => u * 200);

  const segmenti: { p: Punto; q: Punto; a: number; b: number }[] = nodi.map((nd, i) => ({ p: nd, q: nodi[(i + 1) % n]!, a: i, b: (i + 1) % n }));

  const aggiungi = (s: number, e: number, punti: Punto[], tipo: 'bivio' | 'leva'): boolean => {
    if (s === 0 || s === e || nodi[s]!.next.length > 1) return false;
    const pulito = senzaRitorni(punti);
    if (pulito.length < 2) return false;
    const dentro = lungoIlSentiero(pulito, PASSO).slice(1, -1);
    if (dentro.length < 2) return false;
    const catena: Punto[] = [nodi[s]!, ...dentro.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })), nodi[e]!];
    // niente caselle sovrapposte né nel lago
    for (const p of catena.slice(1, -1)) {
      if (nodi.some((nd) => nd.id !== s && nd.id !== e && distanza(p, nd) < DISTANZA_MINIMA)) return false;
      if (m.lago[Math.trunc(p.y) * m.larghezza + Math.trunc(p.x)]) return false;
    }
    // niente incroci con gli altri sentieri
    for (let i = 0; i + 1 < catena.length; i++) {
      for (const sg of segmenti) {
        if (sg.a === s || sg.a === e || sg.b === s || sg.b === e) continue;
        if (siIncrociano(catena[i]!, catena[i + 1]!, sg.p, sg.q)) return false;
      }
    }
    const ids = catena.slice(1, -1).map((p) => {
      const nd: Nodo = { id: nodi.length, x: p.x, y: p.y, next: [] };
      nodi.push(nd);
      return nd.id;
    });
    const tutti = [s, ...ids, e];
    for (let i = 0; i + 1 < catena.length; i++) segmenti.push({ p: catena[i]!, q: catena[i + 1]!, a: tutti[i]!, b: tutti[i + 1]! });
    nodi[s]!.next.push(ids[0]!);
    ids.forEach((id, i) => (nodi[id]!.next = [i + 1 < ids.length ? ids[i + 1]! : e]));
    nodi[s]!.bivio = tipo;
    percorsi.push(catena);
    for (const id of ids) segna(nodi[id]!.x, nodi[id]!.y);
    return true;
  };

  // Scorciatoie a Leva attraverso il centro (tra aree lontane), passando vicino al Nido.
  for (const [ka, kb] of [
    [0, 2],
    [3, 1],
  ] as const) {
    const lato = ka === 0 ? 1 : -1;
    fuori: for (const [so, eo] of [
      [0.8, 0.3],
      [0.7, 0.4],
      [0.9, 0.2],
    ] as const) {
      const s = Math.floor(((ka + so) * n) / N) % n;
      const e = Math.floor(((kb + eo) * n) / N) % n;
      for (const [mx, my] of [
        [70, 40],
        [40, 80],
        [100, 0],
        [0, 100],
      ] as const) {
        const mezzo = puntoAsciutto(m, { x: CENTRO.x + lato * mx, y: CENTRO.y + lato * my });
        const extra = evita();
        const p1 = aStella(griglia, nodi[s]!, mezzo, extra);
        const p2 = aStella(griglia, mezzo, nodi[e]!, extra);
        if (aggiungi(s, e, [...p1, ...p2.slice(1)], 'leva')) break fuori;
      }
    }
    usate = allarga(usate, gw, gh, 3);
  }

  // 2 bivi per area, uno corto e uno lungo, che passano da un punto spostato di lato.
  for (let k = 0; k < N; k++) {
    for (const [off, arco] of [
      [0.15, 8],
      [0.55, 12],
    ] as const) {
      for (const [extra, dist, lato] of [
        [0, 70, 1],
        [0, 70, -1],
        [0, 95, 1],
        [0, 95, -1],
        [3, 110, 1],
        [3, 110, -1],
        [-2, 60, 1],
        [-2, 60, -1],
      ] as const) {
        const s = Math.floor(((k + off) * n) / N) % n;
        const e = (s + arco + extra) % n;
        const mid = (s + Math.floor((arco + extra) / 2)) % n;
        const a = nodi[(mid - 1 + n) % n]!;
        const b = nodi[(mid + 1) % n]!;
        const tx = b.x - a.x;
        const ty = b.y - a.y;
        const l = Math.hypot(tx, ty) || 1;
        const p = { x: nodi[mid]!.x - (ty / l) * dist * lato, y: nodi[mid]!.y + (tx / l) * dist * lato };
        if (!(p.x > 60 && p.x < m.larghezza - 60 && p.y > 60 && p.y < m.altezza - 60)) continue;
        if (m.acqua[Math.trunc(p.y) * m.larghezza + Math.trunc(p.x)]) continue;
        const ev = evita();
        const p1 = aStella(griglia, nodi[s]!, p, ev);
        const p2 = aStella(griglia, p, nodi[e]!, ev);
        if (aggiungi(s, e, [...p1, ...p2.slice(1)], 'bivio')) break;
      }
    }
  }
  return { nodi, giro: n, percorsi };
}
