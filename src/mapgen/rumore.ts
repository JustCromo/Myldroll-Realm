/**
 * Rumore di valori su griglia, liscio (interpolazione smoothstep), e somma di ottave (fbm).
 * Porta in TypeScript `noise` e `fbm` di tools/pixel/mapgen.py. Tutto passa dal generatore con seme.
 */
import type { Generatore } from '../engine/casuale.ts';

export interface Griglia {
  larghezza: number;
  altezza: number;
}

/** Un valore casuale ogni `cella` pixel, interpolato in modo liscio: valori in [0, 1). */
export function rumore(rng: Generatore, cella: number, { larghezza: W, altezza: H }: Griglia): Float32Array {
  const gw = Math.floor(W / cella) + 3;
  const gh = Math.floor(H / cella) + 3;
  const g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i++) g[i] = rng.numero();
  const x0 = new Int32Array(W);
  const fx = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    const v = x / cella;
    x0[x] = Math.floor(v);
    const f = v - x0[x]!;
    fx[x] = f * f * (3 - 2 * f);
  }
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = y / cella;
    const y0 = Math.floor(v);
    let fy = v - y0;
    fy = fy * fy * (3 - 2 * fy);
    const r0 = y0 * gw;
    const r1 = (y0 + 1) * gw;
    for (let x = 0; x < W; x++) {
      const a = x0[x]!;
      const t = fx[x]!;
      const alto = g[r0 + a]! * (1 - t) + g[r0 + a + 1]! * t;
      const basso = g[r1 + a]! * (1 - t) + g[r1 + a + 1]! * t;
      out[y * W + x] = alto * (1 - fy) + basso * fy;
    }
  }
  return out;
}

/** Somma di `ottave` rumori, ognuno con celle grandi la metà e peso la metà del precedente. */
export function fbm(rng: Generatore, cella: number, griglia: Griglia, ottave = 4): Float32Array {
  const out = new Float32Array(griglia.larghezza * griglia.altezza);
  let peso = 1;
  let totale = 0;
  let c = cella;
  for (let o = 0; o < ottave; o++) {
    const r = rumore(rng, Math.max(2, c), griglia);
    for (let i = 0; i < out.length; i++) out[i] = out[i]! + peso * r[i]!;
    totale += peso;
    peso *= 0.5;
    c = Math.floor(c / 2);
  }
  for (let i = 0; i < out.length; i++) out[i] = out[i]! / totale;
  return out;
}
