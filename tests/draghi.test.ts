import { describe, expect, it } from 'vitest';
import { applicaAzione, nuovaPartita } from '../src/engine/partita.ts';
import { esitoSfida, probabilitaSfida, turniComparsa } from '../src/engine/draghi.ts';
import { prezzoPer } from '../src/engine/flusso.ts';
import { successiviAttuali } from '../src/engine/mappa.ts';
import { caricaContenuti, caricaMappa } from '../src/data/schemi.ts';
import { azioneBotSemplice } from '../src/bots/semplice.ts';
import type { EventoGioco, RisultatoAzione, SfidaDrago, SfidaInCorso, StatoPartita } from '../src/engine/tipi.ts';
import { conTiri, contenutiProva, semeCon, fileContenuti, fileMappaProva, partitaDiProva, partitaSuMappa, type CasellaFile } from './aiuto.ts';

function ok(r: RisultatoAzione): { stato: StatoPartita; eventi: EventoGioco[] } {
  if (!r.ok) throw new Error(`azione rifiutata: ${r.errore}`);
  return r;
}
const errore = (r: RisultatoAzione) => (r.ok ? 'ok' : r.errore);
const tipi = (eventi: EventoGioco[]) => eventi.map((e) => e.tipo);
const g1 = (s: StatoPartita) => s.giocatori[0]!;
const g2 = (s: StatoPartita) => s.giocatori[1]!;

/**
 * via → a1 → a2 → b(bivio: c1 | d1) → … → j → s1(santuario) → a3 → sf(sfortuna) → l(leva) → f(fortuna)
 * → a5 → s2(santuario) → a6 → a7 → via. Scorciatoia "sc" da a1 ad a6, aperta dalla leva.
 */
function fileMappaDraghi() {
  const c = (id: string, tipo: string, succ: string[], x: number, extra: Partial<CasellaFile> = {}): CasellaFile => ({
    id, tipo, area: 'bosco', successivi: succ, x, y: 0, ...extra,
  });
  return {
    versione: 1,
    partenza: 'via',
    caselle: [
      c('via', 'via', ['a1'], 0),
      c('a1', 'normale', ['a2'], 1),
      c('a2', 'normale', ['b'], 2),
      c('b', 'bivio', ['c1', 'd1'], 3),
      c('c1', 'normale', ['c2'], 4),
      c('c2', 'normale', ['j'], 5),
      c('d1', 'normale', ['d2'], 4),
      c('d2', 'normale', ['j'], 5),
      c('j', 'normale', ['s1'], 6),
      c('s1', 'santuario', ['a3'], 7),
      c('a3', 'normale', ['sf'], 8),
      c('sf', 'sfortuna', ['l'], 9),
      c('l', 'leva', ['f'], 10, { leva: 'sc' }),
      c('f', 'fortuna', ['a5'], 11),
      c('a5', 'normale', ['s2'], 12),
      c('s2', 'santuario', ['a6'], 13),
      c('a6', 'normale', ['a7'], 14),
      c('a7', 'normale', ['via'], 15),
    ],
    scorciatoie: [{ id: 'sc', da: 'a1', verso: 'a6' }],
  };
}

/** Sfida appena partita, come la crea l'arrivo del drago. */
const nuovaSfida = (drago: string, extra: Partial<SfidaInCorso> = {}): SfidaInCorso => ({
  drago,
  tiri: [],
  esito: 'inCorso',
  santuario: false,
  reliquia: false,
  ...extra,
});

/**
 * Partita a 2 sulla mappa dei draghi, con un solo drago (`drago`) arrivato al turno 1 su s1 e s2:
 * tutti e due i giocatori hanno la sua sfida in corso.
 */
function conDrago(drago: string, modifica: (s: StatoPartita) => void = () => {}): StatoPartita {
  const s = partitaSuMappa(fileMappaDraghi());
  s.draghi = [{ id: drago, turno: 1, comparso: true, partito: false, reame: false, santuari: ['s1', 's2'] }];
  for (const g of s.giocatori) g.sfide = [nuovaSfida(drago)];
  modifica(s);
  return s;
}

const tira = (s: StatoPartita, giocatore = 'g1') => applicaAzione(s, { tipo: 'tira', giocatore });

/** Il giocatore 1 ha già fatto `tiri` per la sfida; da c1 con 10-12 si arriva su caselle normali. */
function inSfida(drago: string, tiri: number[] = [], modifica: (s: StatoPartita) => void = () => {}): StatoPartita {
  return conDrago(drago, (s) => {
    g1(s).sfide = [nuovaSfida(drago, { tiri })];
    g1(s).posizione = 'c1';
    modifica(s);
  });
}

describe('sfide: esito e probabilità', () => {
  const S = {
    fuoco: { tipo: 'somma', min: 22, max: 600 },
    pietra: { tipo: 'somma', min: 18, max: 22 },
    marea: { tipo: 'coppia', primo: { da: 1, a: 6 }, secondo: { da: 9, a: 100 } },
    gelo: { tipo: 'coppia', primo: { parita: 'dispari' }, secondo: { parita: 'dispari' } },
    tempesta: { tipo: 'vicini', differenza: 1 },
    bosco: { tipo: 'almeno', da: 11, a: 100, volte: 1 },
    oro: { tipo: 'almeno', da: 8, a: 100, volte: 2 },
  } satisfies Record<string, SfidaDrago>;

  it.each<[string, SfidaDrago, number[], string]>([
    ['somma alta: ancora possibile', S.fuoco, [5, 6], 'inCorso'],
    ['somma alta: impossibile dopo due tiri bassi', S.fuoco, [1, 1], 'fallita'],
    ['somma alta: sicura dopo due 12', S.fuoco, [12, 11], 'riuscita'],
    ['somma alta: un d20 aiuta', S.fuoco, [20, 2], 'riuscita'],
    ['somma tra 18 e 22: riuscita', S.pietra, [6, 6, 8], 'riuscita'],
    ['somma tra 18 e 22: troppo alta', S.pietra, [12, 12], 'fallita'],
    ['coppia basso-alto: riuscita', S.marea, [7, 3, 10], 'riuscita'],
    ['coppia basso-alto: alto col d20', S.marea, [2, 17], 'riuscita'],
    ['coppia basso-alto: ordine sbagliato', S.marea, [10, 3, 7], 'fallita'],
    ['due dispari di fila', S.gelo, [2, 5, 7], 'riuscita'],
    ['dispari non di fila', S.gelo, [5, 2, 7], 'fallita'],
    ['vicini: 7 e 8', S.tempesta, [7, 8], 'riuscita'],
    ['vicini: mai', S.tempesta, [1, 5, 9], 'fallita'],
    ['almeno un 11 al primo', S.bosco, [12], 'riuscita'],
    ['almeno un 11: ancora due tiri', S.bosco, [3], 'inCorso'],
    ['due tiri da 8: riuscita', S.oro, [8, 2, 11], 'riuscita'],
    ['due tiri da 8: impossibile dopo due bassi', S.oro, [3, 2], 'fallita'],
    ['due tiri da 8: ancora possibile', S.oro, [9, 2], 'inCorso'],
  ])('%s', (_n, s, tiri, atteso) => {
    expect(esitoSfida(s, tiri, 3)).toBe(atteso);
  });

  it('con i dadi grandi in gioco, una somma non si dà per persa troppo presto', () => {
    expect(esitoSfida(S.fuoco, [1], 3, 12)).toBe('inCorso');
    expect(esitoSfida(S.fuoco, [1, 1], 3, 12)).toBe('fallita');
    expect(esitoSfida(S.fuoco, [1, 1], 3, 100)).toBe('inCorso');
    // una somma tra due valori resta aperta fino all'ultimo tiro
    expect(esitoSfida(S.pietra, [9, 9], 3, 100)).toBe('inCorso');
    expect(esitoSfida(S.pietra, [9, 9, 2], 3, 100)).toBe('riuscita');
  });

  it('le probabilità col d12 sono intorno al 30-45% (±4% dal documento)', () => {
    const contenuti = contenutiProva();
    const attese: Record<string, number> = { fuoco: 37, marea: 30, tempesta: 40, pietra: 32, gelo: 37, bosco: 42, oro: 38, ombra: 42 };
    for (const d of contenuti.draghi) {
      expect(Math.abs(probabilitaSfida(d.sfida, 3) * 100 - attese[d.id]!)).toBeLessThanOrEqual(4);
    }
  });

  it('turni di comparsa: 6, 14, 22 su 30 turni, in proporzione sugli altri', () => {
    const regole = contenutiProva().regole;
    expect(turniComparsa(regole, 30)).toEqual([6, 14, 22]);
    expect(turniComparsa(regole, 60)).toEqual([12, 28, 44]);
    expect(turniComparsa(regole, 4)).toEqual([2, 2, 3]);
    for (const t of turniComparsa(regole, 1)) expect(t).toBeGreaterThanOrEqual(2);
  });
});

describe('draghi in partita', () => {
  it('a inizio partita si pescano 3 draghi diversi; l\'ultimo è il Drago del Reame', () => {
    const s = partitaDiProva(5);
    expect(s.draghi).toHaveLength(3);
    expect(new Set(s.draghi.map((d) => d.id)).size).toBe(3);
    expect(s.draghi.map((d) => d.turno)).toEqual([6, 14, 22]);
    expect(s.draghi.map((d) => d.reame)).toEqual([false, false, true]);
    expect(s.draghi.every((d) => !d.comparso && !d.partito)).toBe(true);
    expect(s.giocatori.every((g) => g.sfide.length === 0)).toBe(true);
    // stesso seme, stessi draghi
    expect(partitaDiProva(5).draghi).toEqual(s.draghi);
    const diversi = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seme) => partitaDiProva(seme).draghi.map((d) => d.id).join()));
    expect(diversi.size).toBeGreaterThan(1);
  });

  it('il drago compare a inizio turno, accende 3-4 Santuari, la sfida parte per tutti; dopo 3 turni vola via', () => {
    let s = partitaDiProva(2, 30, 3);
    s.draghi = [{ ...s.draghi[0]!, turno: 2 }];
    const visti: { turno: number; presente: boolean; tiri: number[] }[] = [];
    let comparso: EventoGioco | undefined;
    let partito = false;
    for (let i = 0; i < 2000 && s.turno <= 6; i++) {
      const r = ok(applicaAzione(s, azioneBotSemplice(s)));
      for (const e of r.eventi) {
        if (e.tipo === 'dragoComparso') {
          comparso = e;
          expect(r.stato.turno).toBe(2);
          expect(tipi(r.eventi).indexOf('nuovoTurno')).toBeLessThan(tipi(r.eventi).indexOf('dragoComparso'));
          expect(r.stato.giocatori.map((g) => g.sfide.map((x) => x.drago))).toEqual([[e.drago], [e.drago], [e.drago]]);
        }
        if (e.tipo === 'dragoPartito') {
          partito = true;
          expect(r.stato.turno).toBe(5);
        }
      }
      s = r.stato;
      const d = s.draghi[0]!;
      visti.push({ turno: s.turno, presente: d.comparso && !d.partito, tiri: s.giocatori.map((g) => g.sfide[0]?.tiri.length ?? -1) });
    }
    expect(comparso).toBeDefined();
    expect(partito).toBe(true);
    expect(visti.filter((v) => v.presente).every((v) => v.turno >= 2 && v.turno <= 4)).toBe(true);
    // mai più di 3 tiri per sfida
    expect(visti.every((v) => v.tiri.every((n) => n <= 3))).toBe(true);
    const d = s.draghi[0]!;
    expect(d).toMatchObject({ comparso: true, partito: true, santuari: [] });
    expect(s.giocatori.every((g) => g.sfide.length === 0)).toBe(true);
  });

  it('tutti i dadi contano per la sfida, anche quelli speciali', () => {
    const s = inSfida('bosco', [3], (x) => (g1(x).usabili = ['d20']));
    s.seme = semeCon((g) => g.dado(20) === 17);
    const { eventi } = ok(applicaAzione(s, { tipo: 'tira', giocatore: 'g1', dado: 'd20' }));
    expect(eventi).toContainEqual({ tipo: 'sfidaTiro', giocatore: 'g1', drago: 'bosco', tiri: [3, 17], esito: 'riuscita' });
  });

  it('il Drago d\'Oro non fa pagare niente', () => {
    const s = conTiri(inSfida('oro', [9], (x) => (g1(x).monete = 0)), [10]);
    const { stato, eventi } = ok(tira(s));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'sfidaRiuscita', drago: 'oro' }));
    expect(g1(stato).monete).toBe(0);
    expect(g1(stato).fortuna).toBe(2);
  });

  it('l\'azione per scegliere la sfida non esiste più', () => {
    const s = conDrago('bosco');
    expect(errore(applicaAzione(s, { tipo: 'scegliSfida', giocatore: 'g1', drago: 'bosco' } as never))).toBe('azioneNonValida');
  });
});

describe('svolgimento della sfida', () => {
  it('riuscita senza Santuario: +5 Gloria e +1 alla statistica, niente reliquia', () => {
    const s = conTiri(inSfida('bosco', [3]), [11]);
    const { stato, eventi } = ok(tira(s));
    expect(eventi).toContainEqual({ tipo: 'sfidaTiro', giocatore: 'g1', drago: 'bosco', tiri: [3, 11], esito: 'riuscita' });
    expect(tipi(eventi)).toContain('sfidaRiuscita');
    expect(g1(stato)).toMatchObject({ gloria: 5, fortuna: 2, sfideCompletate: ['bosco'] });
    expect(g1(stato).sfide[0]).toMatchObject({ esito: 'riuscita', reliquia: false });
    expect(stato.fase.tipo).toBe('attesaTiro');
    expect(stato.indiceGiocatore).toBe(1);
  });

  it('Santuario prima, riuscita dopo: si sceglie la reliquia del drago (1 fra 2)', () => {
    const s = conTiri(inSfida('bosco', [3], (x) => (g1(x).sfide[0]!.santuario = true)), [12]);
    const { stato } = ok(tira(s));
    expect(stato.fase.tipo).toBe('sceltaReliquia');
    if (stato.fase.tipo !== 'sceltaReliquia') return;
    expect([...stato.fase.opzioni].sort()).toEqual(['coronaDiRami', 'semeAntico']);
    const finale = ok(applicaAzione(stato, { tipo: 'scegliReliquia', giocatore: 'g1', reliquia: 'semeAntico' })).stato;
    expect(g1(finale).reliquie).toEqual(['semeAntico']);
    expect(g1(finale).sfide[0]!.reliquia).toBe(true);
    expect(finale.indiceGiocatore).toBe(1);
  });

  it('riuscita prima, Santuario dopo: la reliquia arriva quando ci si ferma', () => {
    const s = conTiri(
      conDrago('bosco', (x) => {
        g1(x).posizione = 'j';
        g1(x).sfide = [nuovaSfida('bosco', { tiri: [12], esito: 'riuscita' })];
      }),
      [1],
    );
    const { stato, eventi } = ok(tira(s));
    expect(eventi).toContainEqual({ tipo: 'santuarioRaggiunto', giocatore: 'g1', draghi: ['bosco'] });
    expect(stato.fase.tipo).toBe('sceltaReliquia');
    // fermarsi di nuovo su un Santuario non dà una seconda reliquia
    const dopo = ok(applicaAzione(stato, { tipo: 'scegliReliquia', giocatore: 'g1', reliquia: null })).stato;
    const ancora = conTiri(
      conDrago('bosco', (x) => {
        x.giocatori[0] = { ...g1(dopo), posizione: 'a5' };
      }),
      [1],
    );
    expect(ok(tira(ancora)).stato.fase.tipo).toBe('attesaTiro');
  });

  it('fermarsi sul Santuario a sfida in corso lo segna, senza chiedere niente', () => {
    const { stato, eventi } = ok(tira(conTiri(conDrago('bosco', (x) => (g1(x).posizione = 'j')), [1])));
    expect(eventi).toContainEqual({ tipo: 'santuarioRaggiunto', giocatore: 'g1', draghi: ['bosco'] });
    expect(g1(stato).sfide[0]).toMatchObject({ santuario: true, tiri: [1] });
    expect(stato.fase.tipo).toBe('attesaTiro');
    expect(stato.indiceGiocatore).toBe(1);
  });

  it.each<[string, (s: StatoPartita) => void]>([
    ['Santuario non acceso da quel drago', (s) => (s.draghi[0]!.santuari = ['s2'])],
    ['drago già volato via', (s) => ((s.draghi[0]!.partito = true), (s.draghi[0]!.santuari = []))],
    ['sfida fallita', (s) => (g1(s).sfide = [nuovaSfida('bosco', { tiri: [1, 1, 1], esito: 'fallita' })])],
    ['nessuna sfida', (s) => (g1(s).sfide = [])],
  ])('il Santuario non conta se: %s', (_n, modifica) => {
    const { stato, eventi } = ok(tira(conTiri(conDrago('bosco', (x) => ((g1(x).posizione = 'j'), modifica(x))), [1])));
    expect(tipi(eventi)).not.toContain('santuarioRaggiunto');
    expect(g1(stato).sfide.every((x) => !x.santuario)).toBe(true);
  });

  it('passare sopra un Santuario senza fermarsi non conta', () => {
    const { stato } = ok(tira(conTiri(conDrago('bosco', (x) => (g1(x).posizione = 'j')), [2])));
    expect(g1(stato).sfide[0]!.santuario).toBe(false);
  });

  it('dopo 3 tiri senza riuscire la sfida fallisce: niente premi', () => {
    const { stato, eventi } = ok(tira(conTiri(inSfida('bosco', [3, 4]), [5])));
    expect(eventi).toContainEqual({ tipo: 'sfidaFallita', giocatore: 'g1', drago: 'bosco' });
    expect(g1(stato)).toMatchObject({ gloria: 0, fortuna: 1, sfideCompletate: [] });
    expect(g1(stato).sfide[0]!.esito).toBe('fallita');
    // i tiri dopo non contano più
    const altro = conTiri(conDrago('bosco', (x) => ((x.giocatori[0] = { ...g1(stato) }), (x.indiceGiocatore = 0))), [12]);
    expect(tipi(ok(tira(altro)).eventi)).not.toContain('sfidaTiro');
  });

  it('conta il tiro, non l\'aggiusto', () => {
    const s = conTiri(inSfida('bosco', [], (x) => ((g1(x).astuzia = 1), (g1(x).aggiusti = 1))), [10]);
    const dopo = ok(tira(s)).stato;
    const { eventi } = ok(applicaAzione(dopo, { tipo: 'muovi', giocatore: 'g1', aggiusto: 1 }));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'sfidaTiro', tiri: [10], esito: 'inCorso' }));
  });

  it('due draghi presenti insieme: lo stesso tiro vale per tutte e due le sfide', () => {
    const s = conTiri(
      conDrago('bosco', (x) => {
        x.draghi.push({ id: 'ombra', turno: 1, comparso: true, partito: false, reame: false, santuari: ['s2'] });
        g1(x).sfide = [nuovaSfida('bosco'), nuovaSfida('ombra')];
        g1(x).posizione = 'c1';
      }),
      [11],
    );
    const { eventi } = ok(tira(s));
    expect(eventi.filter((e) => e.tipo === 'sfidaTiro').map((e) => (e as { drago: string }).drago)).toEqual(['bosco', 'ombra']);
  });

  it('Drago dell\'Ombra: +1 a scelta (poi la reliquia, se c\'è stato il Santuario)', () => {
    const { stato } = ok(tira(conTiri(inSfida('ombra', [], (x) => (g1(x).sfide[0]!.santuario = true)), [1])));
    expect(stato.fase).toEqual({ tipo: 'sceltaStatistica' });
    expect(errore(applicaAzione(stato, { tipo: 'scegliStatistica', giocatore: 'g1', statistica: 'magia' }))).toBe('azioneNonValida');
    const dopo = ok(applicaAzione(stato, { tipo: 'scegliStatistica', giocatore: 'g1', statistica: 'astuzia' })).stato;
    expect(g1(dopo).astuzia).toBe(1);
    expect(dopo.fase.tipo).toBe('sceltaReliquia');
  });

  it('se le reliquie del drago sono già tutte prese, il turno finisce', () => {
    const s = conTiri(
      inSfida('bosco', [], (x) => ((g2(x).reliquie = ['semeAntico', 'coronaDiRami']), (g1(x).sfide[0]!.santuario = true))),
      [11],
    );
    const { stato } = ok(tira(s));
    expect(stato.fase.tipo).toBe('attesaTiro');
    expect(stato.indiceGiocatore).toBe(1);
  });

  it('le reliquie dei draghi non escono dalle creature o dagli eventi', () => {
    const c = contenutiProva();
    const delDrago = new Set(c.reliquie.filter((r) => r.drago !== null).map((r) => r.id));
    expect(delDrago.size).toBe(16);
    for (const d of c.draghi) expect(c.reliquie.filter((r) => r.drago === d.id)).toHaveLength(2);
  });
});

describe('ritiro (Piuma di Tempesta)', () => {
  const conPiuma = (modifica: (s: StatoPartita) => void = () => {}) =>
    conDrago('bosco', (x) => {
      g1(x).reliquie = ['piumaDiTempesta'];
      g1(x).posizione = 'a5';
      modifica(x);
    });

  it('dopo il tiro si può ritirare una volta per giro, anche senza aggiusti', () => {
    const s = conTiri(conPiuma(), [3, 7]);
    const dopo = ok(tira(s)).stato;
    expect(dopo.fase).toMatchObject({ tipo: 'sceltaAggiusto', valore: 3, ritiro: true });
    const { stato, eventi } = ok(applicaAzione(dopo, { tipo: 'ritira', giocatore: 'g1' }));
    expect(tipi(eventi).slice(0, 2)).toEqual(['dadoRitirato', 'dadoTirato']);
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'dadoTirato', valore: 7 }));
    expect(g1(stato).casellePercorse).toBe(7);
  });

  it('il secondo ritiro nello stesso giro viene rifiutato', () => {
    const s = conTiri(conPiuma((x) => ((g1(x).astuzia = 1), (g1(x).aggiusti = 1))), [3, 2]);
    const dopo = ok(applicaAzione(ok(tira(s)).stato, { tipo: 'ritira', giocatore: 'g1' })).stato;
    expect(dopo.fase).toMatchObject({ tipo: 'sceltaAggiusto', ritiro: false });
    expect(errore(applicaAzione(dopo, { tipo: 'ritira', giocatore: 'g1' }))).toBe('ritiroNonDisponibile');
  });

  it('senza reliquia non si ritira', () => {
    const s = conTiri(conDrago('bosco', (x) => ((g1(x).astuzia = 1), (g1(x).aggiusti = 1))), [3]);
    expect(errore(applicaAzione(ok(tira(s)).stato, { tipo: 'ritira', giocatore: 'g1' }))).toBe('ritiroNonDisponibile');
  });
});

describe('Drago del Reame', () => {
  /** Il Reame `drago` compare all'inizio del turno 2: si fa tirare 1 all'ultimo giocatore del turno 1. */
  function conReame(drago: string, modifica: (s: StatoPartita) => void = () => {}): { stato: StatoPartita; eventi: EventoGioco[] } {
    const s = partitaSuMappa(fileMappaDraghi());
    s.draghi = [{ id: drago, turno: 2, comparso: false, partito: false, reame: true, santuari: [] }];
    s.indiceGiocatore = 1;
    g2(s).posizione = 'a5';
    modifica(s);
    return ok(tira(conTiri(s, [1]), 'g2'));
  }
  const trasformazione = (eventi: EventoGioco[]) => {
    const t = eventi.find((e) => e.tipo === 'trasformazione');
    if (t?.tipo !== 'trasformazione') throw new Error('nessuna trasformazione');
    return t;
  };

  it('compare il terzo drago e trasforma la mappa', () => {
    const { stato, eventi } = conReame('bosco');
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'dragoComparso', drago: 'bosco', reame: true }));
    expect(stato.reame?.drago).toBe('bosco');
    expect(stato.draghi[0]!.santuari.sort()).toEqual(['s1', 's2']);
  });

  it('Fuoco: caselle normali → Brace (Sfortuna) che bruciano 2 Monete', () => {
    const { stato, eventi } = conReame('fuoco');
    const t = trasformazione(eventi);
    expect(t.caselle).toHaveLength(4);
    for (const c of t.caselle) expect(stato.mappa.caselle[c.id]!.tipo).toBe('sfortuna');
    // g1 su a3, tira 1 → sf (Sfortuna): brucia 2 Monete prima della tabella
    g1(stato).posizione = 'a3';
    g1(stato).monete = 10;
    const dopo = ok(tira(conTiri(stato, [1, 12])));
    expect(tipi(dopo.eventi)).toContain('braceBrucia');
    expect(g1(dopo.stato).monete).toBe(8);
  });

  it('Bosco: caselle normali → Fortuna e +2 ai tiri Fortuna', () => {
    const { stato, eventi } = conReame('bosco');
    expect(trasformazione(eventi).caselle.every((c) => c.tipo === 'fortuna')).toBe(true);
    g1(stato).posizione = 'l';
    const dopo = ok(tira(conTiri(stato, [1, 1])));
    expect(dopo.eventi).toContainEqual(expect.objectContaining({ tipo: 'tiroTabella', tabella: 'fortuna', dado: 1, bonus: 3, totale: 4 }));
  });

  it('Marea: i bivi scelti si chiudono nei turni pari', () => {
    const { stato, eventi } = conReame('marea');
    expect(trasformazione(eventi).bivi).toEqual(['b']);
    expect(stato.turno).toBe(2);
    expect(successiviAttuali(stato, 'b')).toEqual(['c1']);
    stato.turno = 3;
    expect(successiviAttuali(stato, 'b')).toEqual(['c1', 'd1']);
  });

  it('Pietra: tutte le scorciatoie si aprono, una strada di un bivio crolla', () => {
    const { stato, eventi } = conReame('pietra');
    const t = trasformazione(eventi);
    expect(t.scorciatoie).toEqual(['sc']);
    expect(t.crolli).toEqual([{ da: 'b', verso: 'd1' }]);
    expect(successiviAttuali(stato, 'b')).toEqual(['c1']);
    expect(successiviAttuali(stato, 'a1')).toEqual(['a2', 'a6']);
  });

  it('Gelo: fermandosi col tiro su una casella ghiacciata si scivola avanti di una', () => {
    const { stato, eventi } = conReame('gelo');
    const ghiaccio = trasformazione(eventi).ghiaccio;
    expect(ghiaccio.length).toBeGreaterThan(0);
    // Una casella ghiacciata a cui si arriva da una casella senza bivio.
    const coppie = ghiaccio.flatMap((g) =>
      Object.values(stato.mappa.caselle).filter((c) => c.successivi.length === 1 && c.successivi[0] === g).map((c) => ({ id: g, prima: c })),
    );
    const { id, prima } = coppie[0]!;
    g1(stato).posizione = prima.id;
    const dopo = ok(tira(conTiri(stato, [1])));
    expect(dopo.eventi).toContainEqual({ tipo: 'scivolata', giocatore: 'g1', casella: id });
    expect(g1(dopo.stato).posizione).toBe(stato.mappa.caselle[id]!.successivi[0]);
  });

  it('Tempesta: a ogni nuovo turno il vento sposta di ±2 chi è nelle zone, e compaiono portali', () => {
    const { stato, eventi } = conReame('tempesta');
    const t = trasformazione(eventi);
    expect(t.caselle.length).toBeGreaterThan(0);
    for (const c of t.caselle) expect(stato.mappa.caselle[c.id]!.portale).toBeDefined();
    // turno 2 → 3: vento per chi è nelle zone (qui g1 sì, g2 no)
    stato.indiceGiocatore = 1;
    g2(stato).posizione = 'a6';
    stato.reame!.caselle = [g1(stato).posizione];
    const dopo = ok(tira(conTiri(stato, [1]), 'g2'));
    const venti = dopo.eventi.filter((e) => e.tipo === 'vento');
    expect(venti).toHaveLength(1);
    expect(venti[0]).toMatchObject({ giocatore: 'g1' });
    expect(Math.abs(venti[0]!.tipo === 'vento' ? venti[0]!.passi : 0)).toBe(2);
  });

  it('Oro: nelle sue zone Monete delle caselle doppie e prezzi +50%; fuori no', () => {
    const { stato } = conReame('oro');
    stato.reame!.caselle = [g1(stato).posizione, 'f'];
    expect(prezzoPer(stato, g1(stato), 'd4')).toBe(5);
    expect(prezzoPer(stato, g1(stato), 'd20')).toBe(18);
    g1(stato).posizione = 'l';
    // Fortuna 1+1 = 2 → +2 Monete, raddoppiate sulla casella f che è nella zona.
    const dentro = ok(tira(conTiri(stato, [1, 1])));
    expect(dentro.eventi).toContainEqual(expect.objectContaining({ tipo: 'monete', giocatore: 'g1', variazione: 4 }));
    stato.reame!.caselle = [];
    expect(prezzoPer(stato, g1(stato), 'd4')).toBe(3);
    const fuori = ok(tira(conTiri(stato, [1, 1])));
    expect(fuori.eventi).toContainEqual(expect.objectContaining({ tipo: 'monete', giocatore: 'g1', variazione: 2 }));
  });

  it('le zone: quante dice la regola, mai sul Via, effetti solo dentro', () => {
    for (const drago of ['fuoco', 'bosco', 'gelo', 'tempesta']) {
      const { stato, eventi } = conReame(drago, (s) => {
        s.contenuti.regole.draghi.zoneReame = { numero: 2, raggio: 2 };
      });
      const t = trasformazione(eventi);
      expect(t.zone).toHaveLength(2);
      expect(stato.reame!.zone).toEqual(t.zone);
      expect(stato.reame!.caselle).not.toContain('via');
      for (const id of stato.reame!.caselle) {
        const c = stato.mappa.caselle[id]!;
        expect(t.zone.some((z) => Math.hypot(z.x - c.x, z.y - c.y) <= z.raggio)).toBe(true);
      }
      for (const c of t.caselle) expect(stato.reame!.caselle).toContain(c.id);
      for (const id of t.ghiaccio) expect(stato.reame!.caselle).toContain(id);
    }
  });

  it('maree e frane centrano una zona su un bivio', () => {
    for (const drago of ['marea', 'pietra']) {
      const { stato } = conReame(drago, (s) => {
        s.contenuti.regole.draghi.zoneReame = { numero: 1, raggio: 1 };
      });
      expect(stato.reame!.caselle).toContain('b');
    }
  });

  it('Fuoco: la brace brucia Monete solo sulle Sfortune dentro le zone', () => {
    const giocaSf = (dentro: boolean) => {
      const { stato } = conReame('fuoco');
      stato.reame!.caselle = dentro ? ['sf'] : [];
      g1(stato).posizione = 'a3';
      g1(stato).monete = 5;
      return ok(tira(conTiri(stato, [1, 12]))).eventi;
    };
    expect(giocaSf(true).some((e) => e.tipo === 'braceBrucia')).toBe(true);
    expect(giocaSf(false).some((e) => e.tipo === 'braceBrucia')).toBe(false);
  });

  it('Ombra: le caselle si scoprono quando qualcuno ci si ferma', () => {
    const { stato } = conReame('ombra');
    expect(stato.reame!.scoperte).toContain('via');
    g1(stato).posizione = 'a1';
    const dopo = ok(tira(conTiri(stato, [1]))).stato;
    expect(dopo.reame!.scoperte).toContain('a2');
  });
});

describe('dati dei draghi', () => {
  type File = ReturnType<typeof fileContenuti>;
  const conModifica = (f: (x: File) => void) => {
    const x = fileContenuti();
    f(x);
    return x;
  };

  it.each<[string, (f: File) => void, RegExp]>([
    ['drago ripetuto', (f) => (f.draghi[1]!.id = f.draghi[0]!.id), /ripetuto/],
    ['sfida sconosciuta', (f) => (f.draghi[0]!.sfida = { tipo: 'indovinello' }), /draghi/i],
    ['somma rovesciata', (f) => (f.draghi[0]!.sfida = { tipo: 'somma', min: 30, max: 10 }), /draghi/i],
    ['condizione su facce oltre il 100', (f) => (f.draghi[0]!.sfida = { tipo: 'almeno', da: 11, a: 101, volte: 1 }), /draghi/i],
    ['almeno zero volte', (f) => (f.draghi[0]!.sfida = { tipo: 'almeno', da: 11, a: 12, volte: 0 }), /draghi/i],
    ['costo (non esiste più)', (f) => ((f.draghi[0] as Record<string, unknown>).costo = 5), /draghi/i],
    ['trasformazione sconosciuta', (f) => (f.draghi[0]!.reame = { tipo: 'apocalisse' }), /draghi/i],
    ['statistica inventata', (f) => (f.draghi[0]!.statistica = 'magia'), /draghi/i],
    ['reliquia di un drago inesistente', (f) => (f.reliquie[0]!.drago = 'unicorno'), /drago che non esiste/],
    ['turni di comparsa fuori ordine', (f) => ((f.regole.draghi as { comparsa: number[] }).comparsa = [14, 6, 22]), /regole/i],
    ['meno turni di comparsa che draghi', (f) => ((f.regole.draghi as { comparsa: number[] }).comparsa = [6]), /regole/i],
  ])('rifiuta: %s', (_n, modifica, messaggio) => {
    expect(() => caricaContenuti(conModifica(modifica))).toThrow(messaggio);
  });

  it('la mappa di prova ha almeno 3 Santuari', () => {
    const s = partitaDiProva();
    expect(Object.values(s.mappa.caselle).filter((c) => c.tipo === 'santuario').length).toBeGreaterThanOrEqual(3);
  });
});

describe('partite intere coi draghi', () => {
  it('40 partite di bot: compaiono e ripartono 3 draghi, la mappa si trasforma, qualche sfida riesce, nessuna azione rifiutata', () => {
    const conteggio = { draghi: 0, partiti: 0, trasformazioni: 0, tiri: 0, riuscite: 0, santuari: 0 };
    for (let seme = 1; seme <= 40; seme++) {
      let stato = nuovaPartita(
        {
          mappa: caricaMappa(fileMappaProva()),
          contenuti: contenutiProva(),
          turniTotali: 30,
          giocatori: ['A', 'B', 'C', 'D'].map((nome) => ({ nome, tipo: 'bot' as const })),
        },
        seme,
      );
      for (let passi = 0; stato.fase.tipo !== 'finita'; passi++) {
        if (passi > 8000) throw new Error('non finisce');
        const azione = azioneBotSemplice(stato);
        const r = applicaAzione(stato, azione);
        if (!r.ok) throw new Error(`seme ${seme}: ${r.errore} su ${JSON.stringify(azione)} in ${stato.fase.tipo}`);
        for (const e of r.eventi) {
          if (e.tipo === 'dragoComparso') conteggio.draghi++;
          if (e.tipo === 'trasformazione') conteggio.trasformazioni++;
          if (e.tipo === 'dragoPartito') conteggio.partiti++;
          if (e.tipo === 'sfidaTiro') conteggio.tiri++;
          if (e.tipo === 'santuarioRaggiunto') conteggio.santuari++;
          if (e.tipo === 'sfidaRiuscita') conteggio.riuscite++;
        }
        stato = r.stato;
      }
    }
    expect(conteggio.draghi).toBe(120);
    expect(conteggio.trasformazioni).toBe(40);
    expect(conteggio.partiti).toBe(120);
    expect(conteggio.tiri).toBeGreaterThan(0);
    expect(conteggio.santuari).toBeGreaterThan(0);
    expect(conteggio.riuscite).toBeGreaterThan(0);
  }, 120_000);
});

