import { describe, expect, it } from 'vitest';
import { caricaContenuti, caricaMappa, ErroreDati } from '../src/data/schemi.ts';
import { contenutiDelGioco } from '../src/data/contenuti.ts';
import { AREE } from '../src/engine/tipi.ts';
import { fileContenuti, fileMappaEffetti } from './aiuto.ts';

type File = ReturnType<typeof fileContenuti>;
function conModifica(modifica: (f: File) => void) {
  const f = structuredClone(fileContenuti());
  modifica(f);
  return f;
}

describe('caricaContenuti', () => {
  it('carica i contenuti del gioco', () => {
    const c = contenutiDelGioco();
    expect(c.regole.via).toEqual({ gloria: 3, monete: 5 });
    expect(c.tabelle.fortuna).toHaveLength(6);
    expect(c.tabelle.sfortuna).toHaveLength(6);
    expect(c.eventi.length).toBeGreaterThanOrEqual(AREE.length);
    expect(c.usabili.map((u) => u.id)).toContain('d100');
  });

  it.each<[string, (f: File) => void, RegExp]>([
    ['regole con campo in più', (f) => (f.regole.extra = 1), /regole/],
    ['statistica iniziale oltre il massimo', (f) => Object.assign(f.regole, { statisticaIniziale: 5, statisticaMassima: 3 }), /regole/],
    ['bonus Via negativo', (f) => (f.regole.via = { gloria: -1, monete: 5 }), /regole/],
    ['tabella con un buco', (f) => ((f.tabelle.fortuna as { da: number }[])[1]!.da = 5), /fortuna/],
    ['tabella che non arriva a 12', (f) => (f.tabelle.sfortuna as unknown[]).pop(), /sfortuna/],
    ['tabella con righe sovrapposte', (f) => ((f.tabelle.fortuna as { da: number }[])[1]!.da = 3), /fortuna/],
    ['effetto sconosciuto', (f) => ((f.tabelle.fortuna as { effetti: unknown[] }[])[0]!.effetti = [{ tipo: 'vinci' }]), /tabelle/],
    ['monete esagerate', (f) => ((f.tabelle.fortuna as { effetti: unknown[] }[])[0]!.effetti = [{ tipo: 'monete', valore: 1e9 }]), /tabelle/],
    [
      'due movimenti nello stesso effetto',
      (f) =>
        ((f.tabelle.fortuna as { effetti: unknown[] }[])[0]!.effetti = [
          { tipo: 'avanza', passi: 2 },
          { tipo: 'indietreggia', passi: 2 },
        ]),
      /movimento/,
    ],
    ['evento ripetuto', (f) => f.eventi.push(structuredClone(f.eventi[0]!)), /ripetuto/],
    ['area senza eventi', (f) => (f.eventi = f.eventi.filter((e) => e.area !== 'gole')), /gole/],
    ['evento con soglia assurda', (f) => ((f.eventi[0]!.rischiosa as { soglia: number }).soglia = 0), /eventi/],
    ['statistica sconosciuta', (f) => ((f.eventi[0]!.rischiosa as { statistica: string }).statistica = 'magia'), /eventi/],
    ['usabile ripetuto', (f) => f.usabili.push({ ...f.usabili[0]! }), /ripetuto/],
    ['rarità promessa ma senza usabili', (f) => (f.usabili = f.usabili.filter((u) => u.rarita !== 'raro')), /raro/],
    ['id usabile non valido', (f) => (f.usabili[0]!.id = '__proto__'), /usabili/],
  ])('rifiuta: %s', (_nome, modifica, messaggio) => {
    const f = conModifica(modifica);
    expect(() => caricaContenuti(f)).toThrow(ErroreDati);
    expect(() => caricaContenuti(f)).toThrow(messaggio);
  });

  it('non resta legata ai file originali', () => {
    const f = fileContenuti();
    const c = caricaContenuti(f);
    (f.regole.via as { gloria: number }).gloria = 99;
    expect(c.regole.via.gloria).toBe(3);
  });
});

type FileMappa = ReturnType<typeof fileMappaEffetti>;
function mappaCon(modifica: (f: FileMappa) => void) {
  const f = fileMappaEffetti();
  modifica(f);
  return f;
}
const casella = (f: FileMappa, id: string) => f.caselle.find((c) => c.id === id)!;

describe('caricaMappa: portali, leve e scorciatoie', () => {
  it('carica la mappa degli effetti', () => {
    const m = caricaMappa(fileMappaEffetti());
    expect(m.scorciatoie).toEqual([{ id: 'sc', da: 'a', verso: 'm' }]);
  });

  it('le scorciatoie sono facoltative nel file', () => {
    const f = mappaCon((f) => {
      delete (f as { scorciatoie?: unknown }).scorciatoie;
      casella(f, 'l').tipo = 'normale';
      delete casella(f, 'l').leva;
    });
    expect(caricaMappa(f).scorciatoie).toEqual([]);
  });

  it.each<[string, (f: FileMappa) => void, RegExp]>([
    ['portale senza destinazione', (f) => delete casella(f, 'p').portale, /portale/],
    ['dati di portale su una casella normale', (f) => (casella(f, 'm').portale = { destinazione: 'a', prezzo: 0 }), /portale/],
    ['portale verso il nulla', (f) => (casella(f, 'p').portale = { destinazione: 'zzz', prezzo: 1 }), /non esiste/],
    ['portale verso se stesso', (f) => (casella(f, 'p').portale = { destinazione: 'p', prezzo: 1 }), /se stesso/],
    ['portale con prezzo negativo', (f) => (casella(f, 'p').portale = { destinazione: 'z', prezzo: -3 }), /portale/],
    ['leva senza scorciatoia', (f) => delete casella(f, 'l').leva, /leva/],
    ['leva verso una scorciatoia inesistente', (f) => (casella(f, 'l').leva = 'boh'), /non esiste/],
    ['scorciatoia senza leva', (f) => f.scorciatoie.push({ id: 'sc2', da: 'f', verso: 'z' }), /nessuna leva/],
    ['scorciatoia ripetuta', (f) => f.scorciatoie.push({ id: 'sc', da: 'f', verso: 'z' }), /ripetuta/],
    ['scorciatoia verso il nulla', (f) => (f.scorciatoie[0]!.verso = 'zzz'), /non esistono/],
    ['scorciatoia che duplica una strada', (f) => (f.scorciatoie[0]!.verso = 'f'), /duplica/],
    ['scorciatoia su se stessa', (f) => (f.scorciatoie[0]!.verso = 'a'), /se stessa/],
    ['scorciatoia con campo in più', (f) => (f.scorciatoie[0]!.extra = true), /scorciatoie/],
  ])('rifiuta: %s', (_nome, modifica, messaggio) => {
    expect(() => caricaMappa(mappaCon(modifica))).toThrow(messaggio);
  });
});
