import { describe, expect, it } from 'vitest';
import { applicaAzione, nuovaPartita } from '../src/engine/partita.ts';
import { esitoSfida, probabilitaSfida, turniComparsa } from '../src/engine/draghi.ts';
import { prezzoPer } from '../src/engine/flusso.ts';
import { successiviAttuali } from '../src/engine/mappa.ts';
import { caricaContenuti, caricaMappa } from '../src/data/schemi.ts';
import { azioneBotSemplice } from '../src/bots/semplice.ts';
import type { EventoGioco, RisultatoAzione, SfidaDrago, StatoPartita } from '../src/engine/tipi.ts';
import { conTiri, contenutiProva, fileContenuti, fileMappaProva, partitaDiProva, partitaSuMappa, type CasellaFile } from './aiuto.ts';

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

/** Partita a 2 sulla mappa dei draghi, con un solo drago (`drago`) già comparso su s1 e s2. */
function conDrago(drago: string, modifica: (s: StatoPartita) => void = () => {}): StatoPartita {
  const s = partitaSuMappa(fileMappaDraghi());
  s.draghi = [{ id: drago, turno: 2, comparso: true, reame: false, santuari: ['s1', 's2'] }];
  modifica(s);
  return s;
}

const tira = (s: StatoPartita, giocatore = 'g1') => applicaAzione(s, { tipo: 'tira', giocatore });
const sfida = (s: StatoPartita, drago: string | null) => applicaAzione(s, { tipo: 'scegliSfida', giocatore: 'g1', drago });

/** Il giocatore 1 ha la sfida in corso; si salta direttamente al suo prossimo tiro. */
function inSfida(drago: string, tiri: number[] = [], modifica: (s: StatoPartita) => void = () => {}): StatoPartita {
  return conDrago(drago, (s) => {
    g1(s).sfida = { drago, tiri };
    // Da c1 con 10-12 si arriva su caselle normali, senza bivi.
    g1(s).posizione = 'c1';
    modifica(s);
  });
}

describe('sfide: esito e probabilità', () => {
  const S = {
    fuoco: { tipo: 'somma', min: 22, max: 36 },
    pietra: { tipo: 'somma', min: 18, max: 22 },
    marea: { tipo: 'coppia', primo: { da: 1, a: 6 }, secondo: { da: 9, a: 12 } },
    gelo: { tipo: 'coppia', primo: { parita: 'dispari' }, secondo: { parita: 'dispari' } },
    tempesta: { tipo: 'vicini', differenza: 1 },
    bosco: { tipo: 'almenoUno', da: 11, a: 12 },
  } satisfies Record<string, SfidaDrago>;

  it.each<[string, SfidaDrago, number[], string]>([
    ['somma alta: ancora possibile', S.fuoco, [5, 6], 'inCorso'],
    ['somma alta: impossibile dopo due tiri bassi', S.fuoco, [1, 1], 'fallita'],
    ['somma alta: sicura dopo due 12', S.fuoco, [12, 11], 'riuscita'],
    ['somma tra 18 e 22: riuscita', S.pietra, [6, 6, 8], 'riuscita'],
    ['somma tra 18 e 22: troppo alta', S.pietra, [12, 12], 'fallita'],
    ['coppia basso-alto: riuscita', S.marea, [7, 3, 10], 'riuscita'],
    ['coppia basso-alto: ordine sbagliato', S.marea, [10, 3, 7], 'fallita'],
    ['due dispari di fila', S.gelo, [2, 5, 7], 'riuscita'],
    ['dispari non di fila', S.gelo, [5, 2, 7], 'fallita'],
    ['vicini: 7 e 8', S.tempesta, [7, 8], 'riuscita'],
    ['vicini: mai', S.tempesta, [1, 5, 9], 'fallita'],
    ['almeno un 11-12 al primo', S.bosco, [12], 'riuscita'],
    ['almeno un 11-12: ancora due tiri', S.bosco, [3], 'inCorso'],
  ])('%s', (_n, s, tiri, atteso) => {
    expect(esitoSfida(s, tiri, 3)).toBe(atteso);
  });

  it('le probabilità sono quelle del documento (±4%)', () => {
    const contenuti = contenutiProva();
    const attese: Record<string, number> = { fuoco: 37, marea: 30, tempesta: 40, pietra: 32, gelo: 37, bosco: 42, oro: 70, ombra: 42 };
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
    expect(s.draghi.every((d) => !d.comparso)).toBe(true);
    // stesso seme, stessi draghi
    expect(partitaDiProva(5).draghi).toEqual(s.draghi);
    const diversi = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seme) => partitaDiProva(seme).draghi.map((d) => d.id).join()));
    expect(diversi.size).toBeGreaterThan(1);
  });

  it('il drago compare all\'inizio del suo turno e accende 3-4 Santuari tra quelli della mappa', () => {
    let s = partitaDiProva(2, 30, 2);
    s.draghi[0]!.turno = 2;
    for (let i = 0; i < 400 && !s.draghi[0]!.comparso; i++) {
      const r = ok(applicaAzione(s, azioneBotSemplice(s)));
      const comparso = r.eventi.find((e) => e.tipo === 'dragoComparso');
      if (comparso) {
        expect(r.stato.turno).toBe(2);
        expect(tipi(r.eventi).indexOf('nuovoTurno')).toBeLessThan(tipi(r.eventi).indexOf('dragoComparso'));
      }
      s = r.stato;
    }
    const d = s.draghi[0]!;
    expect(d.comparso).toBe(true);
    const santuari = Object.values(s.mappa.caselle).filter((c) => c.tipo === 'santuario').map((c) => c.id);
    for (const id of d.santuari) expect(santuari).toContain(id);
    expect(d.santuari.length).toBe(Math.min(santuari.length, Math.max(3, d.santuari.length)));
  });

  it('fermandosi esattamente su un Santuario acceso si può accettare la sfida', () => {
    const s = conTiri(conDrago('bosco', (x) => (g1(x).posizione = 'j')), [1]);
    const { stato, eventi } = ok(tira(s));
    expect(stato.fase).toEqual({ tipo: 'sceltaSantuario', draghi: ['bosco'] });
    expect(eventi).toContainEqual({ tipo: 'santuarioRaggiunto', giocatore: 'g1', draghi: ['bosco'] });
    const dopo = ok(sfida(stato, 'bosco'));
    expect(g1(dopo.stato).sfida).toEqual({ drago: 'bosco', tiri: [] });
    expect(dopo.stato.indiceGiocatore).toBe(1);
  });

  it('si può rifiutare la sfida', () => {
    const s = ok(tira(conTiri(conDrago('bosco', (x) => (g1(x).posizione = 'j')), [1]))).stato;
    expect(g1(ok(sfida(s, null)).stato).sfida).toBeNull();
  });

  it.each<[string, (s: StatoPartita) => void]>([
    ['Santuario spento (nessun drago comparso)', (s) => (s.draghi[0]!.comparso = false)],
    ['Santuario non acceso da quel drago', (s) => (s.draghi[0]!.santuari = ['s2'])],
    ['sfida già completata', (s) => (g1(s).sfideCompletate = ['bosco'])],
    ['un\'altra sfida in corso', (s) => (g1(s).sfida = { drago: 'tempesta', tiri: [] })],
  ])('niente sfida se: %s', (_n, modifica) => {
    const { stato } = ok(tira(conTiri(conDrago('bosco', (x) => ((g1(x).posizione = 'j'), modifica(x))), [1])));
    expect(stato.fase.tipo).toBe('attesaTiro');
  });

  it('passare sopra un Santuario senza fermarsi non conta', () => {
    const { stato } = ok(tira(conTiri(conDrago('bosco', (x) => (g1(x).posizione = 'j')), [2])));
    expect(stato.fase.tipo).not.toBe('sceltaSantuario');
  });

  it('il Drago d\'Oro chiede 5 Monete per iniziare', () => {
    const povero = ok(tira(conTiri(conDrago('oro', (x) => ((g1(x).posizione = 'j'), (g1(x).monete = 4))), [1]))).stato;
    expect(povero.fase.tipo).toBe('attesaTiro');
    const ricco = ok(tira(conTiri(conDrago('oro', (x) => ((g1(x).posizione = 'j'), (g1(x).monete = 7))), [1]))).stato;
    const { stato, eventi } = ok(sfida(ricco, 'oro'));
    expect(eventi).toContainEqual({ tipo: 'sfidaIniziata', giocatore: 'g1', drago: 'oro', costo: 5 });
    expect(g1(stato).monete).toBe(2);
  });

  it.each<[string, string | null, string]>([
    ['un drago non offerto', 'fuoco', 'sfidaNonValida'],
    ['un id inventato', '__proto__', 'sfidaNonValida'],
  ])('rifiuta la sfida con %s', (_n, drago, codice) => {
    const s = ok(tira(conTiri(conDrago('bosco', (x) => (g1(x).posizione = 'j')), [1]))).stato;
    expect(errore(sfida(s, drago))).toBe(codice);
    expect(errore(applicaAzione(s, { tipo: 'scegliSfida', giocatore: 'g2', drago: 'bosco' }))).toBe('fuoriTurno');
    expect(errore(sfida(conDrago('bosco'), 'bosco'))).toBe('faseSbagliata');
  });
});

describe('svolgimento della sfida', () => {
  it('i tiri di movimento col d12 contano; riuscita = +5 Gloria, +1 alla statistica, poi la reliquia del drago', () => {
    const s = conTiri(inSfida('bosco', [3]), [12]);
    const { stato, eventi } = ok(tira(s));
    expect(eventi).toContainEqual({ tipo: 'sfidaTiro', giocatore: 'g1', drago: 'bosco', tiri: [3, 12], esito: 'riuscita' });
    expect(tipi(eventi)).toContain('sfidaRiuscita');
    expect(g1(stato)).toMatchObject({ gloria: expect.any(Number), fortuna: 2, sfida: null, sfideCompletate: ['bosco'] });
    expect(g1(stato).gloria).toBeGreaterThanOrEqual(5);
    // a fine turno: reliquia del drago, 1 fra 2
    expect(stato.fase.tipo).toBe('sceltaReliquia');
    if (stato.fase.tipo !== 'sceltaReliquia') return;
    expect([...stato.fase.opzioni].sort()).toEqual(['coronaDiRami', 'semeAntico']);
    const finale = ok(applicaAzione(stato, { tipo: 'scegliReliquia', giocatore: 'g1', reliquia: 'semeAntico' })).stato;
    expect(g1(finale).reliquie).toEqual(['semeAntico']);
    expect(finale.indiceGiocatore).toBe(1);
  });

  it('dopo 3 tiri senza riuscire la sfida fallisce e si può riprovare', () => {
    const { stato, eventi } = ok(tira(conTiri(inSfida('bosco', [3, 4]), [5])));
    expect(eventi).toContainEqual({ tipo: 'sfidaFallita', giocatore: 'g1', drago: 'bosco' });
    expect(g1(stato)).toMatchObject({ sfida: null, sfideCompletate: [] });
  });

  it('i dadi speciali non contano per la sfida', () => {
    const s = inSfida('bosco', [3], (x) => (g1(x).usabili = ['d4']));
    const { stato, eventi } = ok(applicaAzione(s, { tipo: 'tira', giocatore: 'g1', dado: 'd4' }));
    expect(tipi(eventi)).not.toContain('sfidaTiro');
    expect(g1(stato).sfida).toEqual({ drago: 'bosco', tiri: [3] });
  });

  it('conta il tiro, non l\'aggiusto', () => {
    const s = conTiri(inSfida('bosco', [], (x) => ((g1(x).astuzia = 1), (g1(x).aggiusti = 1))), [10]);
    const dopo = ok(tira(s)).stato;
    const { eventi } = ok(applicaAzione(dopo, { tipo: 'muovi', giocatore: 'g1', aggiusto: 1 }));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'sfidaTiro', tiri: [10], esito: 'inCorso' }));
  });

  it('Drago dell\'Ombra: +1 a scelta, poi la reliquia', () => {
    const { stato } = ok(tira(conTiri(inSfida('ombra', []), [1])));
    expect(stato.fase).toEqual({ tipo: 'sceltaStatistica' });
    expect(errore(applicaAzione(stato, { tipo: 'scegliStatistica', giocatore: 'g1', statistica: 'magia' }))).toBe('azioneNonValida');
    const dopo = ok(applicaAzione(stato, { tipo: 'scegliStatistica', giocatore: 'g1', statistica: 'astuzia' })).stato;
    expect(g1(dopo).astuzia).toBe(1);
    expect(dopo.fase.tipo).toBe('sceltaReliquia');
  });

  it('se le reliquie del drago sono già tutte prese, il turno finisce', () => {
    const s = conTiri(inSfida('bosco', [], (x) => (g2(x).reliquie = ['semeAntico', 'coronaDiRami'])), [11]);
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
    s.draghi = [{ id: drago, turno: 2, comparso: false, reame: true, santuari: [] }];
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

  it('Tempesta: a ogni nuovo turno il vento sposta tutti di ±2, e compaiono portali', () => {
    const { stato, eventi } = conReame('tempesta');
    const t = trasformazione(eventi);
    expect(t.caselle.length).toBeGreaterThan(0);
    for (const c of t.caselle) expect(stato.mappa.caselle[c.id]!.portale).toBeDefined();
    // turno 2 → 3: vento per tutti
    stato.indiceGiocatore = 1;
    g2(stato).posizione = 'a6';
    const dopo = ok(tira(conTiri(stato, [1]), 'g2'));
    const venti = dopo.eventi.filter((e) => e.tipo === 'vento');
    expect(venti).toHaveLength(2);
    for (const v of venti) expect(Math.abs(v.tipo === 'vento' ? v.passi : 0)).toBe(2);
  });

  it('Oro: Monete delle caselle doppie, prezzi +50%', () => {
    const { stato } = conReame('oro');
    expect(prezzoPer(stato, g1(stato), 'd4')).toBe(5);
    expect(prezzoPer(stato, g1(stato), 'd20')).toBe(18);
    g1(stato).posizione = 'l';
    const dopo = ok(tira(conTiri(stato, [1, 1]))); // Fortuna 1+1 = 2 → +2 Monete, raddoppiate
    expect(dopo.eventi).toContainEqual(expect.objectContaining({ tipo: 'monete', giocatore: 'g1', variazione: 4 }));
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
    ['condizione su facce oltre il 12', (f) => (f.draghi[0]!.sfida = { tipo: 'almenoUno', da: 11, a: 20 }), /draghi/i],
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
  it('40 partite di bot: compaiono 3 draghi, la mappa si trasforma, qualche sfida riesce, nessuna azione rifiutata', () => {
    const conteggio = { draghi: 0, trasformazioni: 0, iniziate: 0, riuscite: 0 };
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
          if (e.tipo === 'sfidaIniziata') conteggio.iniziate++;
          if (e.tipo === 'sfidaRiuscita') conteggio.riuscite++;
        }
        stato = r.stato;
      }
    }
    expect(conteggio.draghi).toBe(120);
    expect(conteggio.trasformazioni).toBe(40);
    expect(conteggio.iniziate).toBeGreaterThan(0);
    expect(conteggio.riuscite).toBeGreaterThan(0);
  }, 120_000);
});

