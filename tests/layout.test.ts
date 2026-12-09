import { describe, expect, it } from 'vitest';
import { adattaMappa, scostamentoPedina } from '../src/game/layout.ts';
import { caricaMappa } from '../src/data/schemi.ts';
import { fileMappaMini, mappaProva } from './aiuto.ts';

describe('adattaMappa', () => {
  it('tutte le caselle stanno dentro il riquadro meno il margine', () => {
    const riquadro = { x: 0, y: 0, larghezza: 900, altezza: 720 };
    const pos = adattaMappa(mappaProva(), riquadro, 40);
    expect(pos.size).toBe(33);
    for (const p of pos.values()) {
      expect(p.x).toBeGreaterThanOrEqual(40 - 1e-9);
      expect(p.x).toBeLessThanOrEqual(860 + 1e-9);
      expect(p.y).toBeGreaterThanOrEqual(40 - 1e-9);
      expect(p.y).toBeLessThanOrEqual(680 + 1e-9);
    }
  });

  it('mantiene le proporzioni e centra', () => {
    // Mappa mini: x da 0 a 4, y da -1 a 1 → larga il doppio che alta.
    const pos = adattaMappa(caricaMappa(fileMappaMini()), { x: 100, y: 0, larghezza: 400, altezza: 400 }, 0);
    expect(pos.get('via')).toEqual({ x: 100, y: 200 });
    expect(pos.get('d')).toEqual({ x: 500, y: 200 });
    expect(pos.get('c1')).toEqual({ x: 400, y: 100 });
    expect(pos.get('c2')).toEqual({ x: 400, y: 300 });
  });

  it('non divide per zero se le caselle sono tutte in fila', () => {
    const file = fileMappaMini();
    for (const c of file.caselle) c.y = 5;
    const pos = adattaMappa(caricaMappa(file), { x: 0, y: 0, larghezza: 100, altezza: 100 }, 10);
    for (const p of pos.values()) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(p.y).toBe(50);
    }
  });
});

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
