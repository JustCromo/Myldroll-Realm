import { describe, expect, it } from 'vitest';
import { Generatore } from '../src/engine/casuale.ts';

describe('Generatore con seme', () => {
  it('con lo stesso seme dà la stessa sequenza', () => {
    const a = new Generatore(123);
    const b = new Generatore(123);
    const sa = Array.from({ length: 50 }, () => a.dado(12));
    const sb = Array.from({ length: 50 }, () => b.dado(12));
    expect(sa).toEqual(sb);
  });

  it('con semi diversi dà sequenze diverse', () => {
    const a = new Generatore(1);
    const b = new Generatore(2);
    const sa = Array.from({ length: 20 }, () => a.dado(12));
    const sb = Array.from({ length: 20 }, () => b.dado(12));
    expect(sa).not.toEqual(sb);
  });

  it('ripartendo dal seme salvato continua la stessa sequenza', () => {
    const a = new Generatore(99);
    a.dado(12);
    a.dado(12);
    const ripreso = new Generatore(a.seme);
    expect(Array.from({ length: 10 }, () => ripreso.dado(12))).toEqual(Array.from({ length: 10 }, () => a.dado(12)));
  });

  it('il d12 dà solo valori da 1 a 12, tutti con frequenza simile', () => {
    const g = new Generatore(7);
    const conteggi = new Array<number>(13).fill(0);
    const N = 120_000;
    for (let i = 0; i < N; i++) {
      const v = g.dado(12);
      expect(Number.isInteger(v)).toBe(true);
      conteggi[v]!++;
    }
    expect(conteggi[0]).toBe(0);
    for (let f = 1; f <= 12; f++) {
      expect(conteggi[f]! / N).toBeGreaterThan(1 / 12 - 0.01);
      expect(conteggi[f]! / N).toBeLessThan(1 / 12 + 0.01);
    }
  });

  it('il seme resta un intero a 32 bit senza segno', () => {
    const g = new Generatore(-5);
    for (let i = 0; i < 1000; i++) g.numero();
    expect(Number.isInteger(g.seme)).toBe(true);
    expect(g.seme).toBeGreaterThanOrEqual(0);
    expect(g.seme).toBeLessThan(2 ** 32);
  });

  it('rifiuta dadi e intervalli non validi', () => {
    const g = new Generatore(1);
    expect(() => g.dado(1)).toThrow(RangeError);
    expect(() => g.dado(2.5)).toThrow(RangeError);
    expect(() => g.dado(Number.NaN)).toThrow(RangeError);
    expect(() => g.intero(5, 1)).toThrow(RangeError);
  });
});
