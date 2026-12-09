import { describe, expect, it } from 'vitest';
import { caricaMappa, ErroreDati, MAX_CASELLE } from '../src/data/schemi.ts';
import { trovaCasella } from '../src/engine/mappa.ts';
import { fileMappaMini, fileMappaProva } from './aiuto.ts';

type FileMappa = ReturnType<typeof fileMappaMini>;
function conModifica(modifica: (f: FileMappa) => void): FileMappa {
  const f = fileMappaMini();
  modifica(f);
  return f;
}

describe('caricaMappa', () => {
  it('carica la mappa di prova', () => {
    const m = caricaMappa(fileMappaProva());
    expect(m.partenza).toBe('via');
    expect(Object.keys(m.caselle)).toHaveLength(34);
    expect(m.scorciatoie).toEqual([{ id: 'ponteCascate', da: 'c18', verso: 'k1' }]);
    expect(trovaCasella(m, 'c11')?.portale).toEqual({ destinazione: 'c16', prezzo: 2 });
    expect(trovaCasella(m, 'c14')?.leva).toBe('ponteCascate');
    expect(trovaCasella(m, 'c8')?.tipo).toBe('bivio');
  });

  it('carica la mappa mini', () => {
    const m = caricaMappa(fileMappaMini());
    expect(trovaCasella(m, 'b')?.successivi).toEqual(['c1', 'c2']);
  });

  it.each([
    ['null', null],
    ['stringa', 'mappa'],
    ['array', []],
    ['oggetto vuoto', {}],
  ])('rifiuta un file che non è una mappa (%s)', (_nome, dati) => {
    expect(() => caricaMappa(dati)).toThrow(ErroreDati);
  });

  it.each<[string, (f: FileMappa) => void, RegExp]>([
    ['versione sconosciuta', (f) => ((f as { versione: number }).versione = 2), /versione/],
    ['campo in più', (f) => Object.assign(f, { extra: true }), /radice|extra|Unrecognized/i],
    ['campo in più in una casella', (f) => Object.assign(f.caselle[0]!, { danno: 99 }), /caselle\.0/],
    ['tipo di casella sconosciuto', (f) => (f.caselle[1]!.tipo = 'lava'), /caselle\.1\.tipo/],
    ['area sconosciuta', (f) => (f.caselle[1]!.area = 'luna'), /caselle\.1\.area/],
    ['id con caratteri strani', (f) => (f.caselle[1]!.id = '<script>'), /id non valido/],
    ['id __proto__', (f) => (f.caselle[1]!.id = '__proto__'), /id non valido/],
    ['coordinata infinita', (f) => (f.caselle[1]!.x = Number.POSITIVE_INFINITY), /caselle\.1\.x/],
    ['nessun successivo', (f) => (f.caselle[1]!.successivi = []), /successivi/],
    ['troppi successivi', (f) => (f.caselle[2]!.successivi = ['c1', 'c2', 'd', 'a']), /successivi/],
    ['id ripetuto', (f) => (f.caselle[3]!.id = 'a'), /ripetuto/],
    ['partenza inesistente', (f) => (f.partenza = 'nessuna'), /partenza/],
    ['partenza che non è un Via', (f) => (f.partenza = 'a'), /via/],
    ['successivo inesistente', (f) => (f.caselle[1]!.successivi = ['zzz']), /non esiste/],
    ['casella che punta a se stessa', (f) => (f.caselle[1]!.successivi = ['a']), /se stessa/],
    ['successivi ripetuti', (f) => (f.caselle[2]!.successivi = ['c1', 'c1']), /ripetuti/],
    ['bivio con un solo successivo', (f) => (f.caselle[2]!.successivi = ['c1']), /bivio/],
    ['più successivi senza essere bivio', (f) => (f.caselle[2]!.tipo = 'normale'), /bivio/],
    [
      'casella irraggiungibile',
      (f) => f.caselle.push({ id: 'isola', tipo: 'normale', area: 'bosco', successivi: ['via'], x: 0, y: 0 }),
      /isola.*raggiungibile/,
    ],
    [
      'giro chiuso senza ritorno al Via',
      (f) => {
        f.caselle[3]!.successivi = ['x1'];
        f.caselle.push({ id: 'x1', tipo: 'normale', area: 'bosco', successivi: ['x2'], x: 0, y: 0 });
        f.caselle.push({ id: 'x2', tipo: 'normale', area: 'bosco', successivi: ['x1'], x: 0, y: 0 });
      },
      /non si torna alla partenza/,
    ],
  ])('rifiuta: %s', (_nome, modifica, messaggio) => {
    expect(() => caricaMappa(conModifica(modifica))).toThrow(messaggio);
  });

  it('rifiuta una mappa troppo grande', () => {
    const caselle = Array.from({ length: MAX_CASELLE + 1 }, (_, i) => ({
      id: i === 0 ? 'via' : `c${i}`,
      tipo: i === 0 ? 'via' : 'normale',
      area: 'bosco',
      successivi: [i === MAX_CASELLE ? 'via' : `c${i + 1}`],
      x: 0,
      y: 0,
    }));
    expect(() => caricaMappa({ versione: 1, partenza: 'via', caselle })).toThrow(ErroreDati);
  });

  it('non inquina i prototipi con chiavi malevole nel JSON', () => {
    const malevolo = JSON.parse('{"versione":1,"partenza":"via","__proto__":{"inquinato":true},"caselle":[]}');
    expect(() => caricaMappa(malevolo)).toThrow(ErroreDati);
    expect(({} as Record<string, unknown>).inquinato).toBeUndefined();
  });

  it('trovaCasella ignora le proprietà ereditate', () => {
    const m = caricaMappa(fileMappaMini());
    expect(trovaCasella(m, 'constructor')).toBeUndefined();
    expect(trovaCasella(m, 'toString')).toBeUndefined();
  });

  it('non resta legata al file originale', () => {
    const file = fileMappaMini();
    const m = caricaMappa(file);
    file.caselle[1]!.successivi.push('via');
    expect(trovaCasella(m, 'a')?.successivi).toEqual(['b']);
  });
});
