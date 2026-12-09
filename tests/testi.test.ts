import { describe, expect, it } from 'vitest';
import { CODICI_ERRORE, TIPI_CASELLA } from '../src/engine/tipi.ts';
import { formatta, testi, testoErrore } from '../src/i18n/testi.ts';

describe('testi italiani', () => {
  it.each(CODICI_ERRORE)('esiste il testo per l\'errore "%s"', (codice) => {
    expect(testoErrore(codice)).toMatch(/\S/);
  });

  it.each(TIPI_CASELLA)('esiste il nome della casella "%s"', (tipo) => {
    expect(testi.caselle[tipo]).toMatch(/\S/);
  });
});

describe('formatta', () => {
  it('sostituisce i segnaposto', () => {
    expect(formatta('Turno {turno} / {totale}', { turno: 3, totale: 30 })).toBe('Turno 3 / 30');
  });

  it('lascia com\'erano i segnaposto sconosciuti', () => {
    expect(formatta('Ciao {nome} {altro}', { nome: 'Ivan' })).toBe('Ciao Ivan {altro}');
  });

  it('non interpreta i valori come modelli né usa proprietà ereditate', () => {
    expect(formatta('{a}', { a: '{b}', b: 'x' })).toBe('{b}');
    expect(formatta('{toString} {constructor}', {})).toBe('{toString} {constructor}');
    expect(formatta('{a}', { a: '$& $1' })).toBe('$& $1');
  });
});
