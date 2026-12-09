/**
 * Il mondo prima dei sentieri: 5 aree organiche in ordine attorno alla mappa, altezza a terrazze,
 * lago nelle Cascate, stagni nelle Paludi, due fiumi che scendono dalle Gole.
 * Porta in TypeScript `world` di tools/pixel/mapgen.py.
 */
import type { Generatore } from '../engine/casuale.ts';
import { AREE } from '../engine/tipi.ts';
import { fbm } from './rumore.ts';

export const LARGHEZZA_MONDO = 1520;
export const ALTEZZA_MONDO = 980;
export const CENTRO = { x: LARGHEZZA_MONDO / 2, y: ALTEZZA_MONDO / 2 };
/** Livelli di altezza (terrazze). */
export const LIVELLI = 5;

export interface Punto {
  x: number;
  y: number;
}

export interface Mondo {
  larghezza: number;
  altezza: number;
  /** Centro di ogni area, nell'ordine di AREE. */
  semi: Punto[];
  /** Indice dell'area (in AREE) per ogni pixel. */
  regione: Uint8Array;
  /** Livello 0..LIVELLI-1 per ogni pixel. */
  livello: Uint8Array;
  lago: Uint8Array;
  stagni: Uint8Array;
  fiume: Uint8Array;
  /** Lago, stagni o fiume. */
  acqua: Uint8Array;
  centroLago: Punto;
  fiumi: Punto[][];
}

/** Spinta dell'altezza per area: Gole alte, Paludi basse. */
const SPINTA: Record<(typeof AREE)[number], number> = { bosco: 0.05, paludi: -0.3, gole: 0.42, cascate: 0.12, rovine: 0.22 };

export const uniforme = (rng: Generatore, a: number, b: number) => a + rng.numero() * (b - a);

export function creaMondo(rng: Generatore): Mondo {
  const W = LARGHEZZA_MONDO;
  const H = ALTEZZA_MONDO;
  const griglia = { larghezza: W, altezza: H };
  const { x: CX, y: CY } = CENTRO;

  const semi: Punto[] = [];
  for (let k = 0; k < AREE.length; k++) {
    const th = Math.PI / 2 + (k * 2 * Math.PI) / AREE.length + uniforme(rng, -0.22, 0.22);
    const r = uniforme(rng, 0.55, 0.68);
    semi.push({ x: CX + 880 * r * Math.cos(th), y: CY + 530 * r * Math.sin(th) });
  }
  const wx = fbm(rng, 160, griglia);
  const wy = fbm(rng, 160, griglia);
  const pesi = AREE.map(() => uniforme(rng, 0.85, 1.15));
  const spinte = AREE.map((a) => SPINTA[a]);

  // Aree: Voronoi deformato dal rumore; la spinta d'altezza sfuma tra un'area e l'altra.
  const regione = new Uint8Array(W * H);
  const spinta = new Float32Array(W * H);
  const d = new Float64Array(AREE.length);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const px = x + (wx[i]! - 0.5) * 260;
      const py = y + (wy[i]! - 0.5) * 260;
      let min = Infinity;
      let arg = 0;
      for (let k = 0; k < AREE.length; k++) {
        d[k] = Math.hypot(px - semi[k]!.x, py - semi[k]!.y) * pesi[k]!;
        if (d[k]! < min) {
          min = d[k]!;
          arg = k;
        }
      }
      let somma = 0;
      let pesata = 0;
      for (let k = 0; k < AREE.length; k++) {
        const s = Math.exp(-(d[k]! - min) / 70);
        somma += s;
        pesata += s * spinte[k]!;
      }
      regione[i] = arg;
      spinta[i] = pesata / somma;
    }
  }

  // Altezza a terrazze, normalizzata tra il 2° e il 99° percentile.
  const h = fbm(rng, 128, griglia, 5);
  for (let i = 0; i < h.length; i++) h[i] = h[i]! * 0.9 + spinta[i]!;
  const campione = Float32Array.from({ length: Math.floor(h.length / 7) }, (_, k) => h[k * 7]!).sort();
  const lo = campione[Math.floor(campione.length * 0.02)]!;
  const hi = campione[Math.floor(campione.length * 0.99)]!;
  const livello = new Uint8Array(W * H);
  for (let i = 0; i < h.length; i++) {
    const n = Math.min(0.999, Math.max(0, (h[i]! - lo) / (hi - lo)));
    livello[i] = Math.floor(n * LIVELLI);
  }

  // Lago nelle Cascate, un po' verso il centro.
  const sc = semi[3]!;
  const centroLago = { x: sc.x + (CX - sc.x) * 0.42, y: sc.y + (CY - sc.y) * 0.42 };
  const bordoLago = fbm(rng, 64, griglia);
  const lago = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (Math.hypot((x - centroLago.x) / 1.25, y - centroLago.y) + (bordoLago[i]! - 0.5) * 60 < 92) lago[i] = 1;
    }
  }
  // Stagni nelle Paludi.
  const pozze = fbm(rng, 40, griglia, 3);
  const stagni = new Uint8Array(W * H);
  for (let i = 0; i < stagni.length; i++) if (regione[i] === 1 && pozze[i]! > 0.645) stagni[i] = 1;

  // Fiumi: dalle montagne delle Gole verso il lago e verso le Paludi.
  const sg = semi[2]!;
  const sorgente = { x: sg.x + (sg.x - CX) * 0.25, y: Math.max(30, sg.y + (sg.y - CY) * 0.35) };
  const fiumi = [
    meandro(rng, sorgente, centroLago),
    meandro(rng, sorgente, { x: semi[1]!.x - 40, y: semi[1]!.y + 60 }),
  ];
  const fiume = new Uint8Array(W * H);
  for (const linea of fiumi) traccia(fiume, W, H, linea, 4);
  const acqua = new Uint8Array(W * H);
  for (let i = 0; i < fiume.length; i++) {
    if (lago[i]) fiume[i] = 0;
    acqua[i] = lago[i]! | stagni[i]! | fiume[i]!;
  }
  return { larghezza: W, altezza: H, semi, regione, livello, lago, stagni, fiume, acqua, centroLago, fiumi };
}

/** Linea che serpeggia da a verso b. */
function meandro(rng: Generatore, a: Punto, b: Punto): Punto[] {
  const punti = [a];
  const fase = uniforme(rng, 0, 6.28);
  const n = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 8);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const off = 38 * Math.sin(t * Math.PI * 3 + fase) * Math.sin(t * Math.PI);
    punti.push({ x: a.x + dx * t - (dy / l) * off, y: a.y + dy * t + (dx / l) * off });
  }
  return punti;
}

/** Segna sulla maschera una linea spessa (dischi di raggio r lungo i segmenti). */
export function traccia(maschera: Uint8Array, W: number, H: number, linea: Punto[], r: number): void {
  for (let s = 0; s + 1 < linea.length; s++) {
    const p = linea[s]!;
    const q = linea[s + 1]!;
    const passi = Math.max(1, Math.floor(Math.hypot(q.x - p.x, q.y - p.y) / 2));
    for (let k = 0; k <= passi; k++) {
      const x = Math.trunc(p.x + ((q.x - p.x) * k) / passi);
      const y = Math.trunc(p.y + ((q.y - p.y) * k) / passi);
      if (x < r || x >= W - r || y < r || y >= H - r) continue;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r * r + r) maschera[(y + dy) * W + x + dx] = 1;
        }
      }
    }
  }
}
