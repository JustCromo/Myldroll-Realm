import { describe, expect, it } from 'vitest';
import type { EventoGioco } from '../src/engine/tipi.ts';
import { leggiPreferenza, SUONI, suonoPerEvento, type Nota } from '../src/game/suoni.ts';

describe('suoni', () => {
  it('ogni suono è breve, udibile e con volumi sensati', () => {
    for (const [nome, note] of Object.entries(SUONI) as [string, Nota[]][]) {
      expect(note.length, nome).toBeGreaterThan(0);
      const fine = Math.max(...note.map((n) => n.t + n.d));
      expect(fine, nome).toBeLessThanOrEqual(1.5);
      for (const n of note) {
        expect(n.t, nome).toBeGreaterThanOrEqual(0);
        expect(n.d, nome).toBeGreaterThan(0);
        expect(n.f, nome).toBeGreaterThanOrEqual(40);
        expect(n.f, nome).toBeLessThanOrEqual(8000);
        if (n.fine !== undefined) expect(n.fine, nome).toBeGreaterThan(0);
        expect(n.v ?? 0.5, nome).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each<[EventoGioco, string | null]>([
    [{ tipo: 'monete', giocatore: 'g1', variazione: 3 } as EventoGioco, 'monete'],
    [{ tipo: 'monete', giocatore: 'g1', variazione: -2 } as EventoGioco, 'perdita'],
    [{ tipo: 'monete', giocatore: 'g1', variazione: 0 } as EventoGioco, null],
    [{ tipo: 'gloria', giocatore: 'g1', variazione: 2 } as EventoGioco, 'gloria'],
    [{ tipo: 'gloria', giocatore: 'g1', variazione: -1 } as EventoGioco, 'perdita'],
    [{ tipo: 'dragoComparso', drago: 'fuoco', santuari: [], reame: false }, 'ruggito'],
    [{ tipo: 'dragoPartito', drago: 'fuoco' }, 'ali'],
    [{ tipo: 'turnoFinito', giocatore: 'g1' } as EventoGioco, null],
  ])('suono per %o', (evento, atteso) => {
    expect(suonoPerEvento(evento)).toBe(atteso);
  });

  it('preferenza: accesi salvo "no", anche se il browser non dà l\'archivio o lancia errori', () => {
    expect(leggiPreferenza(null)).toBe(true);
    expect(leggiPreferenza({ getItem: () => null })).toBe(true);
    expect(leggiPreferenza({ getItem: () => 'si' })).toBe(true);
    expect(leggiPreferenza({ getItem: () => 'no' })).toBe(false);
    expect(leggiPreferenza({ getItem: () => '<script>' })).toBe(true);
    expect(
      leggiPreferenza({
        getItem: () => {
          throw new Error('SecurityError');
        },
      }),
    ).toBe(true);
  });
});
