import { describe, expect, it } from 'vitest';
import { classifica, vincitori } from '../src/engine/classifica.ts';
import { partitaDiProva } from './aiuto.ts';

function conGloria(...gloria: number[]) {
  const s = partitaDiProva(1, 30, gloria.length);
  gloria.forEach((v, i) => (s.giocatori[i]!.gloria = v));
  return s;
}

describe('classifica', () => {
  it('ordina per Gloria, la più alta prima', () => {
    const r = classifica(conGloria(3, 10, 7, 1));
    expect(r.map((x) => x.giocatore.id)).toEqual(['g2', 'g3', 'g1', 'g4']);
    expect(r.map((x) => x.posto)).toEqual([1, 2, 3, 4]);
  });

  it('a pari Gloria si condivide il posto e si salta il successivo', () => {
    const r = classifica(conGloria(5, 9, 5, 9));
    expect(r.map((x) => [x.giocatore.id, x.posto])).toEqual([
      ['g2', 1],
      ['g4', 1],
      ['g1', 3],
      ['g3', 3],
    ]);
  });

  it('vincitori: uno solo o tutti quelli a pari merito', () => {
    expect(vincitori(conGloria(1, 4, 2)).map((g) => g.id)).toEqual(['g2']);
    expect(vincitori(conGloria(4, 4, 2)).map((g) => g.id)).toEqual(['g1', 'g2']);
    expect(vincitori(conGloria(0, 0)).map((g) => g.id)).toEqual(['g1', 'g2']);
  });

  it('non modifica lo stato', () => {
    const s = conGloria(1, 2, 3);
    const copia = structuredClone(s);
    classifica(s);
    expect(s).toEqual(copia);
  });
});
