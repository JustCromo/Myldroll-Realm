import { describe, expect, it } from 'vitest';
import { applicaAzione, giocatoreAttivo } from '../src/engine/partita.ts';
import { successiviAttuali } from '../src/engine/mappa.ts';
import type { EventoGioco, RisultatoAzione, StatoPartita } from '../src/engine/tipi.ts';
import { conTiri, fileMappaEffetti, fileMappaMini, partitaSuMappa, semeCon } from './aiuto.ts';

function ok(r: RisultatoAzione): { stato: StatoPartita; eventi: EventoGioco[] } {
  if (!r.ok) throw new Error(`azione rifiutata: ${r.errore}`);
  return r;
}

/** Partita sulla mappa degli effetti, primo giocatore sulla casella indicata, prossimi d12 forzati. */
function preparata(posizione: string, tiri: number[], modifica: (s: StatoPartita) => void = () => {}): StatoPartita {
  const stato = partitaSuMappa(fileMappaEffetti());
  stato.giocatori[0]!.posizione = posizione;
  modifica(stato);
  return conTiri(stato, tiri);
}

const tira = (stato: StatoPartita, giocatore = 'g1') => ok(applicaAzione(stato, { tipo: 'tira', giocatore }));
const tipi = (eventi: EventoGioco[]) => eventi.map((e) => e.tipo);
const g1 = (stato: StatoPartita) => stato.giocatori[0]!;

describe('Via', () => {
  it('passando dal Via si prendono Gloria e Monete del file regole', () => {
    const { stato, eventi } = tira(preparata('m', [3])); // m → z → via → a
    expect(eventi).toContainEqual({ tipo: 'passaggioVia', giocatore: 'g1', gloria: 3, monete: 5 });
    expect(g1(stato)).toMatchObject({ gloria: 3, monete: 5, posizione: 'a' });
  });

  it('vale anche fermandosi esattamente sul Via', () => {
    const { stato } = tira(preparata('z', [1]));
    expect(g1(stato)).toMatchObject({ gloria: 3, monete: 5, posizione: 'via' });
  });

  it('partire dal Via non dà il bonus', () => {
    const { eventi } = tira(preparata('via', [1]));
    expect(tipi(eventi)).not.toContain('passaggioVia');
  });

  it('tornare indietro oltre il Via e ripassarci non dà il bonus una seconda volta', () => {
    // Da s, Sfortuna 3+1=4 → indietro di 5: s → f → a → via → z → m
    const r1 = tira(preparata('a', [2, 3]));
    expect(g1(r1.stato)).toMatchObject({ posizione: 'm', viaDaRipassare: true, gloria: 0 });
    expect(tipi(r1.eventi)).not.toContain('passaggioVia');

    // Turno di g2, poi g1 riparte da m e ripassa dal Via: nessun bonus.
    const r2 = tira(conTiri(r1.stato, [1]), 'g2');
    const r3 = tira(conTiri(r2.stato, [3]));
    expect(tipi(r3.eventi)).toContain('viaSenzaBonus');
    expect(tipi(r3.eventi)).not.toContain('passaggioVia');
    expect(g1(r3.stato)).toMatchObject({ gloria: 0, viaDaRipassare: false });
  });
});

describe('Fortuna', () => {
  it('tira d12 + Fortuna e applica la riga giusta della tabella', () => {
    const { stato, eventi } = tira(preparata('a', [1, 1])); // a → f, poi 1+1 = 2 → +2 Monete
    expect(eventi).toContainEqual({ tipo: 'tiroTabella', giocatore: 'g1', tabella: 'fortuna', dado: 1, bonus: 1, totale: 2 });
    expect(g1(stato).monete).toBe(2);
    expect(giocatoreAttivo(stato)?.id).toBe('g2');
  });

  it('il totale non supera 12', () => {
    const { eventi } = tira(preparata('a', [1, 12], (s) => (s.giocatori[0]!.fortuna = 5)));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'tiroTabella', dado: 12, bonus: 5, totale: 12 }));
  });

  it('"avanzi di 3" non attiva la casella d\'arrivo', () => {
    const { stato, eventi } = tira(preparata('a', [1, 6])); // 6+1 = 7 → avanti di 3: f → s → e → l
    expect(g1(stato).posizione).toBe('l');
    expect(tipi(eventi)).not.toContain('scorciatoiaAperta');
    expect(stato.fase.tipo).toBe('attesaTiro');
    expect(giocatoreAttivo(stato)?.id).toBe('g2');
  });

  it('con 12 si ottiene un usabile raro', () => {
    const { stato } = tira(preparata('a', [1, 11]));
    expect(g1(stato).usabili).toHaveLength(1);
    const usabile = stato.contenuti.usabili.find((u) => u.id === g1(stato).usabili[0]);
    expect(usabile?.rarita).toBe('raro');
  });

  it('con gli usabili al massimo il nuovo usabile va perso', () => {
    const { stato, eventi } = tira(preparata('a', [1, 9], (s) => (s.giocatori[0]!.usabili = ['d4', 'd6', 'scudo'])));
    expect(tipi(eventi)).toContain('usabileScartato');
    expect(g1(stato).usabili).toEqual(['d4', 'd6', 'scudo']);
  });
});

describe('Sfortuna', () => {
  it('1-2: salta il prossimo turno, poi riprende normalmente', () => {
    const r1 = tira(preparata('f', [1, 1])); // f → s, 1+1 = 2
    expect(g1(r1.stato).turniDaSaltare).toBe(1);
    expect(tipi(r1.eventi)).toContain('saltaProssimoTurno');

    // Tira g2: il turno di g1 viene saltato e tocca di nuovo a g2.
    const r2 = tira(conTiri(r1.stato, [1]), 'g2');
    expect(r2.eventi).toContainEqual({ tipo: 'turnoSaltato', giocatore: 'g1' });
    expect(giocatoreAttivo(r2.stato)?.id).toBe('g2');
    expect(g1(r2.stato).turniDaSaltare).toBe(0);
    expect(r2.stato.turno).toBe(2);

    const r3 = tira(conTiri(r2.stato, [1]), 'g2');
    expect(giocatoreAttivo(r3.stato)?.id).toBe('g1');
  });

  it('le Monete non scendono sotto zero', () => {
    const { stato, eventi } = tira(preparata('f', [1, 4], (s) => (s.giocatori[0]!.monete = 2))); // 4+1 = 5 → -4
    expect(g1(stato).monete).toBe(0);
    expect(eventi).toContainEqual({ tipo: 'monete', giocatore: 'g1', variazione: -2, totale: 0 });
  });

  it('"indietro di 2" torna sulla strada fatta', () => {
    const { stato } = tira(preparata('a', [2, 8])); // a → f → s, 8+1 = 9 → indietro di 2: s → f → a
    expect(g1(stato).posizione).toBe('a');
  });

  it('11-12: nessun effetto', () => {
    const { stato, eventi } = tira(preparata('f', [1, 10]));
    expect(tipi(eventi)).toContain('nessunEffetto');
    expect(g1(stato)).toMatchObject({ monete: 0, posizione: 's', turniDaSaltare: 0 });
  });

  it('se l\'ultima Sfortuna fa saltare il turno a tutti, la partita finisce lo stesso', () => {
    let stato = partitaSuMappa(fileMappaEffetti(), 2, 1, 1);
    stato.giocatori[1]!.turniDaSaltare = 1;
    stato = conTiri(stato, [1]);
    const r = tira(stato);
    expect(r.stato.fase.tipo).toBe('finita');
    expect(tipi(r.eventi)).toContain('turnoSaltato');
  });
});

describe('Eventi', () => {
  it('fermarsi su un Evento pesca un evento dell\'area e chiede la scelta', () => {
    const { stato, eventi } = tira(preparata('s', [1]));
    expect(stato.fase.tipo).toBe('sceltaEvento');
    const fase = stato.fase as { tipo: 'sceltaEvento'; evento: string };
    expect(stato.contenuti.eventi.find((e) => e.id === fase.evento)?.area).toBe('bosco');
    expect(eventi).toContainEqual({ tipo: 'eventoPescato', giocatore: 'g1', evento: fase.evento });
    expect(giocatoreAttivo(stato)?.id).toBe('g1');
  });

  it('i due eventi del Bosco escono entrambi prima di ripetersi', () => {
    const visti: string[] = [];
    let stato = preparata('s', [1]);
    for (let i = 0; i < 2; i++) {
      const r = tira(stato);
      visti.push((r.stato.fase as { evento: string }).evento);
      // Rimette g1 davanti all'evento e fa scegliere "sicura".
      const dopo = ok(applicaAzione(r.stato, { tipo: 'scegliEvento', giocatore: 'g1', scelta: 'sicura' })).stato;
      dopo.indiceGiocatore = 0;
      dopo.giocatori[0]!.posizione = 's';
      dopo.fase = { tipo: 'attesaTiro' };
      stato = conTiri(dopo, [1]);
      stato.mazziEventi = dopo.mazziEventi;
    }
    expect(new Set(visti).size).toBe(2);
  });

  it('scelta sicura: applica gli effetti sicuri senza tirare', () => {
    const r1 = tira(preparata('s', [1]));
    (r1.stato.fase as { evento: string }).evento = 'radura';
    const r2 = ok(applicaAzione(r1.stato, { tipo: 'scegliEvento', giocatore: 'g1', scelta: 'sicura' }));
    expect(tipi(r2.eventi)).not.toContain('tiroEvento');
    expect(g1(r2.stato).monete).toBe(1);
    expect(giocatoreAttivo(r2.stato)?.id).toBe('g2');
  });

  it('scelta rischiosa riuscita e fallita (radura: d12 + Fortuna, serve 7)', () => {
    for (const [dado, riuscito, monete] of [
      [6, true, 4],
      [5, false, 0],
    ] as const) {
      const r1 = tira(preparata('s', [1], (s) => (s.giocatori[0]!.monete = 0)));
      (r1.stato.fase as { evento: string }).evento = 'radura';
      const s = conTiri(r1.stato, [dado]);
      const r2 = ok(applicaAzione(s, { tipo: 'scegliEvento', giocatore: 'g1', scelta: 'rischiosa' }));
      expect(r2.eventi).toContainEqual({
        tipo: 'tiroEvento',
        giocatore: 'g1',
        dado,
        bonus: 1,
        totale: dado + 1,
        soglia: 7,
        riuscito,
      });
      expect(g1(r2.stato).monete).toBe(monete);
    }
  });

  it('un evento può far avanzare e chiedere un bivio (movimento da effetto)', () => {
    const file = fileMappaMini();
    file.caselle[1]!.tipo = 'evento'; // a diventa evento, poi b è un bivio
    let stato = partitaSuMappa(file);
    stato = conTiri(stato, [1]);
    const r1 = tira(stato);
    (r1.stato.fase as { evento: string }).evento = 'ponte';
    const r2 = ok(applicaAzione(conTiri(r1.stato, [12]), { tipo: 'scegliEvento', giocatore: 'g1', scelta: 'rischiosa' }));
    expect(r2.stato.fase).toEqual({ tipo: 'sceltaBivio', passiRimanenti: 2, opzioni: ['c1', 'c2'], motivo: 'effetto' });
    const r3 = ok(applicaAzione(r2.stato, { tipo: 'scegliBivio', giocatore: 'g1', verso: 'c2' }));
    // Arriva su d passando da c2 (Fortuna) senza attivarla: il turno finisce.
    expect(g1(r3.stato).posizione).toBe('d');
    expect(tipi(r3.eventi)).not.toContain('tiroTabella');
    expect(giocatoreAttivo(r3.stato)?.id).toBe('g2');
  });

  it('rifiuta scelte fuori fase o con valori strani', () => {
    const s = preparata('a', [1]);
    expect(applicaAzione(s, { tipo: 'scegliEvento', giocatore: 'g1', scelta: 'sicura' })).toEqual({
      ok: false,
      errore: 'faseSbagliata',
    });
    const r = tira(preparata('s', [1]));
    for (const scelta of ['entrambe', '', null, 1]) {
      expect(applicaAzione(r.stato, { tipo: 'scegliEvento', giocatore: 'g1', scelta })).toEqual({
        ok: false,
        errore: 'azioneNonValida',
      });
    }
    expect(applicaAzione(r.stato, { tipo: 'tira', giocatore: 'g1' })).toEqual({ ok: false, errore: 'faseSbagliata' });
    expect(applicaAzione(r.stato, { tipo: 'scegliEvento', giocatore: 'g2', scelta: 'sicura' })).toEqual({
      ok: false,
      errore: 'fuoriTurno',
    });
  });
});

describe('Leva e scorciatoie', () => {
  it('fermarsi sulla Leva apre la scorciatoia per tutti e dà 3 Monete', () => {
    const prima = preparata('e', [1]);
    expect(successiviAttuali(prima, 'a')).toEqual(['f']);
    const { stato, eventi } = tira(prima);
    expect(eventi).toContainEqual({ tipo: 'scorciatoiaAperta', giocatore: 'g1', scorciatoia: 'sc' });
    expect(stato.scorciatoieAperte).toEqual(['sc']);
    expect(g1(stato).monete).toBe(3);
    expect(successiviAttuali(stato, 'a')).toEqual(['f', 'm']);
  });

  it('una scorciatoia già aperta non dà altre Monete', () => {
    const { stato, eventi } = tira(preparata('e', [1], (s) => (s.scorciatoieAperte = ['sc'])));
    expect(tipi(eventi)).not.toContain('scorciatoiaAperta');
    expect(g1(stato).monete).toBe(0);
  });

  it('dopo l\'apertura, passare dalla casella di partenza della scorciatoia chiede la strada', () => {
    const { stato } = tira(preparata('via', [3], (s) => (s.scorciatoieAperte = ['sc'])));
    expect(stato.fase).toEqual({ tipo: 'sceltaBivio', passiRimanenti: 2, opzioni: ['f', 'm'], motivo: 'tiro' });
    const r = ok(applicaAzione(stato, { tipo: 'scegliBivio', giocatore: 'g1', verso: 'm' }));
    expect(g1(r.stato).posizione).toBe('z');
  });
});

describe('Portali', () => {
  it('con abbastanza Monete chiede se usarlo; usandolo paga e si sposta', () => {
    const r1 = tira(preparata('l', [1], (s) => (s.giocatori[0]!.monete = 5)));
    expect(r1.stato.fase).toEqual({ tipo: 'sceltaPortale', destinazione: 'z', prezzo: 2 });
    const r2 = ok(applicaAzione(r1.stato, { tipo: 'scegliPortale', giocatore: 'g1', usa: true }));
    expect(r2.eventi).toContainEqual({ tipo: 'teletrasporto', giocatore: 'g1', da: 'p', a: 'z' });
    expect(g1(r2.stato)).toMatchObject({ posizione: 'z', monete: 3, storia: [] });
    expect(giocatoreAttivo(r2.stato)?.id).toBe('g2');
  });

  it('si può restare sul portale', () => {
    const r1 = tira(preparata('l', [1], (s) => (s.giocatori[0]!.monete = 5)));
    const r2 = ok(applicaAzione(r1.stato, { tipo: 'scegliPortale', giocatore: 'g1', usa: false }));
    expect(g1(r2.stato)).toMatchObject({ posizione: 'p', monete: 5 });
  });

  it('senza Monete non si chiede nulla e il turno finisce', () => {
    const { stato } = tira(preparata('l', [1]));
    expect(stato.fase.tipo).toBe('attesaTiro');
    expect(giocatoreAttivo(stato)?.id).toBe('g2');
  });

  it('rifiuta di usare il portale se le Monete non bastano più', () => {
    const r1 = tira(preparata('l', [1], (s) => (s.giocatori[0]!.monete = 5)));
    r1.stato.giocatori[0]!.monete = 1;
    expect(applicaAzione(r1.stato, { tipo: 'scegliPortale', giocatore: 'g1', usa: true })).toEqual({
      ok: false,
      errore: 'moneteInsufficienti',
    });
    expect(applicaAzione(r1.stato, { tipo: 'scegliPortale', giocatore: 'g1', usa: 'sì' })).toEqual({
      ok: false,
      errore: 'azioneNonValida',
    });
  });
});

describe('semeCon (strumento dei test)', () => {
  it('trova semi che producono i tiri richiesti', () => {
    const s = conTiri(partitaSuMappa(fileMappaEffetti()), [12, 1, 7]);
    expect(semeCon(() => true)).toBe(1);
    expect(s.seme).toBeGreaterThan(0);
  });
});
