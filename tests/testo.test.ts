import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FONT, SCALA_FONT, stile, stileEtichetta } from '../src/game/testo.ts';
import { testi } from '../src/i18n/testi.ts';

const cartella = new URL('../src/assets/font/', import.meta.url);

/** Tutte le stringhe dei testi italiani, anche annidate. */
function tutteLeStringhe(valore: unknown): string[] {
  if (typeof valore === 'string') return [valore];
  if (Array.isArray(valore)) return valore.flatMap(tutteLeStringhe);
  if (valore && typeof valore === 'object') return Object.values(valore).flatMap(tutteLeStringhe);
  return [];
}

describe('stile dei testi', () => {
  it('usa il font pixel ingrandito e il colore dato', () => {
    const s = stile(10, '#123456');
    expect(s.fontFamily).toBe(FONT);
    expect(s.fontSize).toBe(`${Math.round(10 * SCALA_FONT)}px`);
    expect(s.color).toBe('#123456');
    expect(s.stroke).toBeUndefined();
    expect(s.wordWrap).toBeUndefined();
  });

  it('aggiunge contorno, a capo, allineamento e interlinea solo se chiesti', () => {
    const s = stile(24, '#000000', { bordo: '#FFFFFF', larghezza: 200, allinea: 'center', interlinea: -2 });
    expect(s.stroke).toBe('#FFFFFF');
    expect(s.strokeThickness).toBe(6);
    expect(s.wordWrap).toEqual({ width: 200 });
    expect(s.align).toBe('center');
    expect(s.lineSpacing).toBe(-2);
    expect(stile(12, '#000000', { bordo: '#FFFFFF' }).strokeThickness).toBe(4);
  });

  it('le etichette usano Silkscreen alla dimensione esatta', () => {
    const s = stileEtichetta(9);
    expect(s.fontFamily).toContain('Silkscreen');
    expect(s.fontSize).toBe('9px');
  });
});

describe('font pixel', () => {
  it.each(['Jersey10-Regular.ttf', 'Silkscreen-Regular.ttf', 'Silkscreen-Bold.ttf'])('il file %s c\'è ed è un TrueType', (nome) => {
    const url = new URL(nome, cartella);
    expect(existsSync(url)).toBe(true);
    // Firma dei file TrueType: 00 01 00 00.
    expect([...readFileSync(url).subarray(0, 4)]).toEqual([0, 1, 0, 0]);
  });

  it.each(['OFL-Jersey10.txt', 'OFL-Silkscreen.txt'])('la licenza %s è accanto ai font', (nome) => {
    expect(readFileSync(new URL(nome, cartella), 'utf8')).toContain('SIL Open Font License');
  });

  it('il CSS carica i font dalla cartella del progetto, non da siti esterni', () => {
    const css = readFileSync(new URL('../src/stile.css', import.meta.url), 'utf8');
    expect(css).toContain('./assets/font/Jersey10-Regular.ttf');
    expect(css).not.toMatch(/https?:\/\//);
  });

  it('i testi usano solo caratteri che il font ha (niente ±, →, ✓ e simili)', () => {
    // ASCII stampabile, a capo, lettere accentate italiane e i pochi simboli presenti in Jersey 10.
    const ammessi = /^[\x20-\x7E\nàèéìòùÀÈÉÌÒÙ°·…−×«»’]*$/u;
    const fuori = tutteLeStringhe(testi).filter((t) => !ammessi.test(t));
    expect(fuori).toEqual([]);
  });
});
