import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { assegnaAvatar, caricaAvatar, chiaveAnimazione, fotogrammi, reazione, scegliAvatar, sceltaBot, turnoDiScelta } from '../src/game/avatar.ts';
import { ErroreDati } from '../src/data/schemi.ts';
import { testi } from '../src/i18n/testi.ts';

const URL_ASSET = new URL('../src/assets/', import.meta.url);
const file = () => JSON.parse(readFileSync(new URL('avatars/avatars.json', URL_ASSET), 'utf8'));

/** Larghezza e altezza di un PNG lette dall'intestazione del file. */
function misurePng(percorso: string): [number, number] {
  const dati = readFileSync(new URL(percorso, URL_ASSET));
  expect(dati.subarray(1, 4).toString('latin1')).toBe('PNG');
  return [dati.readUInt32BE(16), dati.readUInt32BE(20)];
}

describe('avatars.json', () => {
  it('si carica e ha tutte le animazioni', () => {
    const d = caricaAvatar(file());
    expect(d.avatars).toHaveLength(8);
    expect(d.animations.cammina).toEqual({ row: 1, frames: 4, fps: 6, loop: true });
  });

  it('ogni avatar ha il suo foglio della misura giusta e un nome', () => {
    const d = caricaAvatar(file());
    for (const a of d.avatars) {
      expect(misurePng(`avatars/${a}.png`)).toEqual([d.columns * d.frameWidth, 4 * d.frameHeight]);
      expect(Object.hasOwn(testi.avatar, a), `nome mancante per ${a}`).toBe(true);
    }
  });

  it('le caselle e le icone sono 16×16', () => {
    for (const p of ['tiles/normale.png', 'tiles/fortuna.png', 'tiles/santuario.png', 'ui/d12.png', 'ui/moneta.png']) {
      expect(misurePng(p)).toEqual([16, 16]);
    }
  });

  it.each<[string, (f: any) => void]>([
    ['animazione mancante', (f) => delete f.animations.triste],
    ['più fotogrammi delle colonne', (f) => (f.animations.cammina.frames = 9)],
    ['avatar ripetuto', (f) => f.avatars.push(f.avatars[0])],
    ['nome di avatar pericoloso', (f) => (f.avatars[0] = '../../segreto')],
    ['campo in più', (f) => (f.extra = 1)],
    ['fps assurdi', (f) => (f.animations.fermo.fps = 1e6)],
  ])('rifiuta: %s', (_nome, modifica) => {
    const f = file();
    modifica(f);
    expect(() => caricaAvatar(f)).toThrow(ErroreDati);
  });
});

describe('animazioni', () => {
  it('fotogrammi riga per riga nel foglio', () => {
    const d = caricaAvatar(file());
    expect(fotogrammi(d, 'fermo')).toEqual([0, 1]);
    expect(fotogrammi(d, 'cammina')).toEqual([4, 5, 6, 7]);
    expect(fotogrammi(d, 'triste')).toEqual([12, 13]);
    expect(chiaveAnimazione('slime', 'felice')).toBe('slime-felice');
  });

  it('reazioni: felice per i guadagni, triste per le perdite', () => {
    expect(reazione({ tipo: 'monete', giocatore: 'g1', variazione: 4, totale: 4 })).toBe('felice');
    expect(reazione({ tipo: 'monete', giocatore: 'g1', variazione: -2, totale: 0 })).toBe('triste');
    expect(reazione({ tipo: 'monete', giocatore: 'g1', variazione: 0, totale: 0 })).toBeNull();
    expect(reazione({ tipo: 'gloria', giocatore: 'g1', variazione: 3, totale: 3 })).toBe('felice');
    expect(reazione({ tipo: 'saltaProssimoTurno', giocatore: 'g1' })).toBe('triste');
    expect(reazione({ tipo: 'tiroEvento', giocatore: 'g1', dado: 1, bonus: 0, totale: 1, soglia: 5, riuscito: false })).toBe('triste');
    expect(reazione({ tipo: 'passo', giocatore: 'g1', da: 'a', a: 'b' })).toBeNull();
  });
});

describe('assegnaAvatar', () => {
  const tutti = ['a', 'b', 'c', 'd'];
  it('tiene quelli scelti e dà i primi liberi agli altri', () => {
    expect(assegnaAvatar(['c', null, 'a', null], tutti)).toEqual(['c', 'b', 'a', 'd']);
  });
  it('restituisce null se non bastano', () => {
    expect(assegnaAvatar([null, null, null], ['a', 'b'])).toBeNull();
  });
});

describe('scelta degli avatar a turno', () => {
  const TUTTI = ['draghetto', 'slime', 'gufetto', 'fungotto', 'sassolino'];
  const vuoti = () => [null, null, null, null] as (string | null)[];

  it('si sceglie nell\'ordine dei posti, finché hanno scelto tutti', () => {
    let s = vuoti();
    expect(turnoDiScelta(s)).toBe(0);
    s = scegliAvatar(s, 0, 'slime', TUTTI)!;
    expect(turnoDiScelta(s)).toBe(1);
    s = scegliAvatar(s, 1, 'gufetto', TUTTI)!;
    s = scegliAvatar(s, 2, 'draghetto', TUTTI)!;
    s = scegliAvatar(s, 3, 'sassolino', TUTTI)!;
    expect(s).toEqual(['slime', 'gufetto', 'draghetto', 'sassolino']);
    expect(turnoDiScelta(s)).toBeNull();
  });

  it.each<[string, number, string]>([
    ['un avatar già preso', 1, 'slime'],
    ['fuori turno', 2, 'gufetto'],
    ['un turno già passato', 0, 'gufetto'],
    ['un avatar sconosciuto', 1, 'drago'],
    ['un percorso al posto del nome', 1, '../slime'],
    ['__proto__', 1, '__proto__'],
    ['un nome vuoto', 1, ''],
    ['un posto negativo', -1, 'gufetto'],
  ])('rifiuta %s senza cambiare le scelte', (_n, posto, avatar) => {
    const s: (string | null)[] = ['slime', null, null, null];
    expect(scegliAvatar(s, posto, avatar, TUTTI)).toBeNull();
    expect(s).toEqual(['slime', null, null, null]);
  });

  it('a scelte finite non si sceglie più', () => {
    expect(scegliAvatar(['a', 'b', 'c', 'd'], 0, 'sassolino', TUTTI)).toBeNull();
  });

  it('il bot prende sempre un avatar libero e la scelta dipende solo dal seme', () => {
    for (let seme = 0; seme < 200; seme++) {
      const s: (string | null)[] = ['slime', 'gufetto', null, null];
      const a = sceltaBot(s, TUTTI, seme);
      expect(a).not.toBeNull();
      expect(['slime', 'gufetto']).not.toContain(a);
      expect(sceltaBot(s, TUTTI, seme)).toBe(a);
      expect(scegliAvatar(s, 2, a!, TUTTI)).not.toBeNull();
    }
    expect(sceltaBot([null], TUTTI, 0xffffffff)).not.toBeNull();
  });

  it('il bot non trova nulla se gli avatar sono finiti', () => {
    expect(sceltaBot(['a', 'b', null], ['a', 'b'], 3)).toBeNull();
  });
});
