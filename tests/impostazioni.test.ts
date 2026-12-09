import { describe, expect, it } from 'vitest';
import { leggiImpostazioni, type ValoriModulo } from '../src/game/impostazioni.ts';

const predefinito = (tipo: string, n: number) => `${tipo}-${n}`;
const semeFisso = () => 1234;

function valori(modifica: Partial<ValoriModulo> = {}): ValoriModulo {
  return {
    posti: [
      { tipo: 'umano', nome: 'Ivan' },
      { tipo: 'umano', nome: '' },
      { tipo: 'bot', nome: '' },
      { tipo: 'bot', nome: 'Robo' },
    ],
    turni: '30',
    seme: '',
    ...modifica,
  };
}

describe('leggiImpostazioni', () => {
  it('valori normali: nomi predefiniti per i campi vuoti, seme casuale se vuoto', () => {
    expect(leggiImpostazioni(valori(), predefinito, semeFisso)).toEqual({
      ok: true,
      giocatori: [
        { tipo: 'umano', nome: 'Ivan' },
        { tipo: 'umano', nome: 'umano-2' },
        { tipo: 'bot', nome: 'bot-3' },
        { tipo: 'bot', nome: 'Robo' },
      ],
      turniTotali: 30,
      seme: 1234,
      velocita: 'normale',
    });
  });

  it('velocità: accetta le tre proposte, rifiuta il resto', () => {
    for (const v of ['lenta', 'normale', 'veloce']) {
      expect(leggiImpostazioni(valori({ velocita: v }), predefinito, semeFisso)).toMatchObject({ ok: true, velocita: v });
    }
    for (const v of ['', 'turbo', '__proto__', 'Normale']) {
      expect(leggiImpostazioni(valori({ velocita: v }), predefinito, semeFisso)).toEqual({ ok: false, errore: 'velocitaNonValida' });
    }
  });

  it('usa il seme scritto e accetta il massimo a 32 bit', () => {
    const r = leggiImpostazioni(valori({ seme: ' 4294967295 ' }), predefinito, semeFisso);
    expect(r).toMatchObject({ ok: true, seme: 4294967295 });
  });

  it('taglia i nomi lunghi a 20 caratteri e toglie gli spazi', () => {
    const posti = valori().posti;
    posti[0] = { tipo: 'umano', nome: `   ${'x'.repeat(50)}   ` };
    const r = leggiImpostazioni(valori({ posti }), predefinito, semeFisso);
    expect(r.ok && r.giocatori[0]!.nome).toBe('x'.repeat(20));
  });

  it('non spezza le emoji quando taglia', () => {
    const posti = valori().posti;
    posti[0] = { tipo: 'umano', nome: '🐉'.repeat(30) };
    const r = leggiImpostazioni(valori({ posti }), predefinito, semeFisso);
    expect(r.ok && r.giocatori[0]!.nome).toBe('🐉'.repeat(20));
  });

  it('un nome di soli spazi diventa quello predefinito', () => {
    const posti = valori().posti;
    posti[0] = { tipo: 'umano', nome: '    ' };
    const r = leggiImpostazioni(valori({ posti }), predefinito, semeFisso);
    expect(r.ok && r.giocatori[0]!.nome).toBe('umano-1');
  });

  it.each(['0', '201', '-3', '2.5', '1e2', 'abc', '', '0x10', '9999'])('rifiuta turni "%s"', (turni) => {
    expect(leggiImpostazioni(valori({ turni }), predefinito, semeFisso)).toEqual({
      ok: false,
      errore: 'turniNonValidi',
    });
  });

  it.each(['-1', '1.5', 'abc', '4294967296', '99999999999', '1e3', '0x1F'])('rifiuta il seme "%s"', (seme) => {
    expect(leggiImpostazioni(valori({ seme }), predefinito, semeFisso)).toEqual({
      ok: false,
      errore: 'semeNonValido',
    });
  });

  it('rifiuta tipi di posto manomessi', () => {
    const posti = valori().posti;
    posti[1] = { tipo: 'admin', nome: '' };
    expect(leggiImpostazioni(valori({ posti }), predefinito, semeFisso)).toEqual({
      ok: false,
      errore: 'tipoNonValido',
    });
  });

  it('rifiuta un numero di posti diverso da 4', () => {
    expect(leggiImpostazioni(valori({ posti: valori().posti.slice(0, 3) }), predefinito, semeFisso).ok).toBe(false);
    expect(
      leggiImpostazioni(valori({ posti: [...valori().posti, { tipo: 'bot', nome: '' }] }), predefinito, semeFisso).ok,
    ).toBe(false);
  });
});
