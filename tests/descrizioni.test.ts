import { describe, expect, it } from 'vitest';
import { contenutiDelGioco } from '../src/data/contenuti.ts';
import { descriviEffetti, descriviEffetto, nomeDragoBreve, nomeUsabile, testiEvento } from '../src/game/descrizioni.ts';
import { rigaRegistro } from '../src/game/registro.ts';
import { testi } from '../src/i18n/testi.ts';
import type { EventoGioco } from '../src/engine/tipi.ts';
import { partitaDiProva } from './aiuto.ts';

describe('descrizioni degli effetti', () => {
  it('ogni tipo di effetto ha un testo', () => {
    expect(descriviEffetto({ tipo: 'monete', valore: 3 })).toBe('+3 Monete');
    expect(descriviEffetto({ tipo: 'monete', valore: -2 })).toBe('-2 Monete');
    expect(descriviEffetto({ tipo: 'gloria', valore: 2 })).toBe('+2 Gloria');
    expect(descriviEffetto({ tipo: 'avanza', passi: 3 })).toBe('avanti di 3');
    expect(descriviEffetto({ tipo: 'indietreggia', passi: 5 })).toBe('indietro di 5');
    expect(descriviEffetto({ tipo: 'saltaTurno' })).toBe('salti un turno');
    expect(descriviEffetto({ tipo: 'usabile', rarita: 'raro' })).toBe('un usabile raro');
    expect(descriviEffetto({ tipo: 'nulla' })).toBe('nessun effetto');
    expect(descriviEffetti([{ tipo: 'monete', valore: 2 }, { tipo: 'avanza', passi: 3 }])).toBe('+2 Monete, avanti di 3');
  });

  it('ogni reliquia, creatura e drago ha il suo nome (anche le reliquie dei draghi)', () => {
    const c = contenutiDelGioco();
    for (const r of c.reliquie) expect(testi.nomiReliquie, r.id).toHaveProperty(r.id);
    for (const x of c.creature) expect(testi.nomiCreature, x.id).toHaveProperty(x.id);
    for (const d of c.draghi) expect(testi.draghi, d.id).toHaveProperty(d.id);
  });

  it('nome breve dei draghi', () => {
    expect(nomeDragoBreve('ombra')).toBe('Ombra');
    expect(nomeDragoBreve('oro')).toBe('Oro');
    expect(nomeDragoBreve('fuoco')).toBe('Fuoco');
    expect(nomeDragoBreve('marea')).toBe('Marea');
    expect(nomeDragoBreve('sconosciuto')).toBe('sconosciuto');
  });

  it('ogni evento del gioco ha titolo, testo e scelte', () => {
    for (const evento of contenutiDelGioco().eventi) {
      const t = testi.eventi[evento.id as keyof typeof testi.eventi];
      expect(t, `testi mancanti per l'evento ${evento.id}`).toBeDefined();
      const pronti = testiEvento(evento);
      for (const campo of [pronti.titolo, pronti.testo, pronti.sicura, pronti.rischiosa]) expect(campo).toMatch(/\S/);
    }
  });

  it('la scelta rischiosa mostra prova ed esiti', () => {
    const ponte = contenutiDelGioco().eventi.find((e) => e.id === 'ponte')!;
    expect(testiEvento(ponte).rischiosa).toBe(
      'Lo attraversi di corsa. (d12, serve 5)\nSe riesci: +2 Monete, avanti di 3\nSe fallisci: salti un turno',
    );
    const radura = contenutiDelGioco().eventi.find((e) => e.id === 'radura')!;
    expect(testiEvento(radura).rischiosa).toContain('d12 + Fortuna, serve 7');
  });

  it('ogni usabile ha un nome', () => {
    for (const u of contenutiDelGioco().usabili) {
      expect(Object.hasOwn(testi.usabili, u.id), `nome mancante per ${u.id}`).toBe(true);
    }
    expect(nomeUsabile('sconosciuto')).toBe('sconosciuto');
  });
});

describe('registro', () => {
  const stato = partitaDiProva();
  const riga = (e: EventoGioco) => rigaRegistro(e, stato);

  it('scrive le righe con i nomi dei giocatori', () => {
    expect(riga({ tipo: 'dadoTirato', giocatore: 'g1', dado: 'd12', facce: 12, tiri: [5], valore: 7 })).toBe('Anna tira 7');
    expect(riga({ tipo: 'passaggioVia', giocatore: 'g2', gloria: 3, monete: 5 })).toBe(
      'Bruno passa dal Via: +3 Gloria, +5 Monete',
    );
    expect(riga({ tipo: 'monete', giocatore: 'g1', variazione: -4, totale: 0 })).toBe('Anna perde 4 Monete');
    expect(riga({ tipo: 'monete', giocatore: 'g1', variazione: 0, totale: 0 })).toBe('Anna non ha Monete da perdere');
    expect(riga({ tipo: 'usabileOttenuto', giocatore: 'g1', usabile: 'portaleTascabile' })).toBe(
      'Anna ottiene: Portale tascabile',
    );
    expect(riga({ tipo: 'tiroTabella', giocatore: 'g1', tabella: 'sfortuna', dado: 4, bonus: 1, totale: 5 })).toBe(
      'Sfortuna: 4 + 1 = 5',
    );
    expect(
      riga({ tipo: 'tiroEvento', giocatore: 'g1', dado: 3, bonus: 1, totale: 4, soglia: 7, riuscito: false }),
    ).toBe('Tiro: 3 + 1 = 4 su 7: non riuscito');
    expect(riga({ tipo: 'eventoPescato', giocatore: 'g1', evento: 'ponte' })).toBe('Evento: Un ponte traballante');
  });

  it('non scrive nulla per gli eventi solo grafici', () => {
    expect(riga({ tipo: 'passo', giocatore: 'g1', da: 'via', a: 'c1' })).toBeNull();
    expect(riga({ tipo: 'turnoFinito', giocatore: 'g1' })).toBeNull();
    expect(riga({ tipo: 'gloria', giocatore: 'g1', variazione: 0, totale: 0 })).toBeNull();
  });
});
