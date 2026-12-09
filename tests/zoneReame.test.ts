import { describe, expect, it } from 'vitest';
import draghi from '../src/data/draghi.json' with { type: 'json' };
import { dentroZona, RAMPE, toniDrago, trasformaZone } from '../src/game/zoneReame.ts';

const W = 64;
const H = 48;
const tela = (r = 120, g = 160, b = 90) => {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) d.set([r, g, b, 255], i * 4);
  return d;
};
const pixel = (d: Uint8ClampedArray, x: number, y: number) => [...d.slice((y * W + x) * 4, (y * W + x) * 4 + 4)];

describe('zone del Reame (pixel)', () => {
  it('ogni drago del gioco ha la sua scala di toni', () => {
    for (const d of draghi) expect(toniDrago(d.id), d.id).not.toBeNull();
    expect(toniDrago('sconosciuto')).toBeNull();
  });

  it('fuori dalle zone non cambia nulla; dentro i colori diventano toni del drago', () => {
    const d = tela();
    trasformaZone(d, W, H, [{ x: 20, y: 20, raggio: 15 }], 'gelo', 1);
    expect(pixel(d, 60, 45)).toEqual([120, 160, 90, 255]);
    expect(pixel(d, 0, 0)).toEqual([120, 160, 90, 255]);
    const toni = toniDrago('gelo')!.map((t) => [...t].join(','));
    const accento = RAMPE.gelo!.accento;
    const centro = pixel(d, 20, 20).slice(0, 3).join(',');
    const accentoRgb = [1, 3, 5].map((i) => Number.parseInt(accento.slice(i, i + 2), 16)).join(',');
    expect([...toni, accentoRgb]).toContain(centro);
  });

  it('i contorni scuri e i pixel trasparenti restano come sono', () => {
    const d = tela(0x4a, 0x3a, 0x2a);
    d.set([10, 200, 10, 0], (20 * W + 21) * 4);
    trasformaZone(d, W, H, [{ x: 20, y: 20, raggio: 15 }], 'fuoco', 1);
    expect(pixel(d, 22, 22).slice(0, 3)).toEqual([0x4a, 0x3a, 0x2a]);
    expect(pixel(d, 21, 20)).toEqual([10, 200, 10, 0]);
  });

  it('dove due zone si sovrappongono il colore è lo stesso che in una zona sola', () => {
    const una = tela();
    const due = tela();
    trasformaZone(una, W, H, [{ x: 30, y: 24, raggio: 12 }], 'ombra', 5);
    trasformaZone(due, W, H, [{ x: 30, y: 24, raggio: 12 }, { x: 31, y: 24, raggio: 12 }], 'ombra', 5);
    expect(pixel(due, 30, 30).slice(0, 3)).toEqual(pixel(una, 30, 30).slice(0, 3));
  });

  it('stesso seme, stesso disegno; zone fuori dalla tela o drago sconosciuto non rompono nulla', () => {
    const a = tela();
    const b = tela();
    trasformaZone(a, W, H, [{ x: 10, y: 10, raggio: 30 }], 'bosco', 7);
    trasformaZone(b, W, H, [{ x: 10, y: 10, raggio: 30 }], 'bosco', 7);
    expect(a).toEqual(b);
    const c = tela();
    expect(() => trasformaZone(c, W, H, [{ x: -500, y: 900, raggio: 40 }, { x: 1e6, y: -1e6, raggio: 600 }], 'oro', 1)).not.toThrow();
    expect(c).toEqual(tela());
    const e = tela();
    trasformaZone(e, W, H, [{ x: 20, y: 20, raggio: 15 }], '__proto__', 1);
    expect(e).toEqual(tela());
  });

  it('il bordo sfuma: al centro dentro, sul bordo esterno a volte, oltre il raggio mai', () => {
    const z = { x: 100, y: 100, raggio: 50 };
    expect(dentroZona(100, 100, z)).toBe(true);
    expect(dentroZona(100, 151, z)).toBe(false);
    let bordo = 0;
    for (let x = 0; x < 200; x++) for (let y = 0; y < 200; y++) {
      const d = Math.hypot(x - 100, y - 100);
      if (d > 45 && d <= 50 && dentroZona(x, y, z)) bordo++;
    }
    expect(bordo).toBeGreaterThan(0);
  });
});
