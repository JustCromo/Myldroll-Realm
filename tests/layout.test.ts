import { describe, expect, it } from 'vitest';
import { scostamentoPedina } from '../src/game/layout.ts';

describe('scostamentoPedina', () => {
  it('quattro pedine in quattro posti diversi alla stessa distanza', () => {
    const punti = [0, 1, 2, 3].map((i) => scostamentoPedina(i, 8));
    expect(new Set(punti.map((p) => `${p.x},${p.y}`)).size).toBe(4);
    for (const p of punti) expect(Math.hypot(p.x, p.y)).toBeCloseTo(8, 1);
  });

  it('indici strani non rompono il calcolo', () => {
    expect(scostamentoPedina(4, 8)).toEqual(scostamentoPedina(0, 8));
    expect(scostamentoPedina(-1, 8)).toEqual(scostamentoPedina(3, 8));
  });
});
