import { describe, expect, it } from 'vitest';
import { CODICI_ERRORE } from '../src/engine/tipi.ts';
import { testoErrore } from '../src/i18n/testi.ts';

describe('testi italiani', () => {
  it.each(CODICI_ERRORE)('esiste il testo per l\'errore "%s"', (codice) => {
    expect(testoErrore(codice)).toMatch(/\S/);
  });
});
