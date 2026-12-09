import { describe, expect, it } from 'vitest';
import { azioneBotSemplice, probabilitaRiuscita } from '../src/bots/semplice.ts';
import { fileMappaEffetti, partitaSuMappa } from './aiuto.ts';

describe('probabilitaRiuscita', () => {
  it('calcola la probabilità di d12 + bonus ≥ soglia', () => {
    expect(probabilitaRiuscita(1, 0)).toBe(1);
    expect(probabilitaRiuscita(7, 0)).toBe(0.5);
    expect(probabilitaRiuscita(7, 1)).toBeCloseTo(7 / 12);
    expect(probabilitaRiuscita(13, 0)).toBe(0);
    expect(probabilitaRiuscita(13, 1)).toBeCloseTo(1 / 12);
  });
});

describe('bot semplice', () => {
  it('negli eventi rischia solo con almeno il 50%', () => {
    const s = partitaSuMappa(fileMappaEffetti());
    s.fase = { tipo: 'sceltaEvento', evento: 'ponte' }; // serve 5 senza statistica: 8/12
    expect(azioneBotSemplice(s)).toEqual({ tipo: 'scegliEvento', giocatore: 'g1', scelta: 'rischiosa' });
    s.fase = { tipo: 'sceltaEvento', evento: 'forziere' }; // serve 9 con Fortuna 1: 4/12
    expect(azioneBotSemplice(s)).toEqual({ tipo: 'scegliEvento', giocatore: 'g1', scelta: 'sicura' });
  });

  it('usa il portale solo se può pagarlo', () => {
    const s = partitaSuMappa(fileMappaEffetti());
    s.fase = { tipo: 'sceltaPortale', destinazione: 'z', prezzo: 2 };
    s.giocatori[0]!.monete = 2;
    expect(azioneBotSemplice(s)).toEqual({ tipo: 'scegliPortale', giocatore: 'g1', usa: true });
    s.giocatori[0]!.monete = 1;
    expect(azioneBotSemplice(s)).toEqual({ tipo: 'scegliPortale', giocatore: 'g1', usa: false });
  });

  it('a partita finita non fa nulla', () => {
    const s = partitaSuMappa(fileMappaEffetti());
    s.fase = { tipo: 'finita' };
    expect(azioneBotSemplice(s)).toBeNull();
  });
});
