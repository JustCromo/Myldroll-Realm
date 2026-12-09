import { describe, expect, it } from 'vitest';
import { applicaAzione } from '../src/engine/partita.ts';
import { caricaContenuti } from '../src/data/schemi.ts';
import { azioneBotSemplice } from '../src/bots/semplice.ts';
import { Generatore } from '../src/engine/casuale.ts';
import type { EventoGioco, RisultatoAzione, StatoPartita } from '../src/engine/tipi.ts';
import { conTiri, fileContenuti, partitaDiProva, partitaSuMappa, semeCon, type CasellaFile } from './aiuto.ts';

function ok(r: RisultatoAzione): { stato: StatoPartita; eventi: EventoGioco[] } {
  if (!r.ok) throw new Error(`azione rifiutata: ${r.errore}`);
  return r;
}
const errore = (r: RisultatoAzione) => (r.ok ? 'ok' : r.errore);
const tipi = (eventi: EventoGioco[]) => eventi.map((e) => e.tipo);
const g1 = (s: StatoPartita) => s.giocatori[0]!;
const g2 = (s: StatoPartita) => s.giocatori[1]!;

/** via → a → n(negozio) → b → s(sfortuna) → sa(santuario) → c → d → via, tutto nel Bosco. */
function fileMappaNegozio() {
  const c = (id: string, tipo: string, succ: string, x: number): CasellaFile => ({ id, tipo, area: 'bosco', successivi: [succ], x, y: 0 });
  return {
    versione: 1,
    partenza: 'via',
    caselle: [
      c('via', 'via', 'a', 0),
      c('a', 'normale', 'n', 1),
      c('n', 'negozio', 'b', 2),
      c('b', 'normale', 's', 3),
      c('s', 'sfortuna', 'sa', 4),
      c('sa', 'santuario', 'c', 5),
      c('c', 'normale', 'd', 6),
      c('d', 'normale', 'via', 7),
    ],
    scorciatoie: [],
  };
}

/** Partita sulla mappa col negozio; il primo giocatore parte da `posizione`, i prossimi d12 sono `tiri`. */
function preparata(posizione: string, tiri: number[], modifica: (s: StatoPartita) => void = () => {}): StatoPartita {
  const stato = partitaSuMappa(fileMappaNegozio());
  g1(stato).posizione = posizione;
  modifica(stato);
  return conTiri(stato, tiri);
}

const tira = (stato: StatoPartita, dado?: string) =>
  applicaAzione(stato, dado === undefined ? { tipo: 'tira', giocatore: 'g1' } : { tipo: 'tira', giocatore: 'g1', dado });
const usa = (stato: StatoPartita, usabile: string, bersaglio?: string) =>
  applicaAzione(stato, bersaglio === undefined ? { tipo: 'usaUsabile', giocatore: 'g1', usabile } : { tipo: 'usaUsabile', giocatore: 'g1', usabile, bersaglio });

describe('aggiusti di Astuzia', () => {
  const conAstuzia = (n: number) => (s: StatoPartita) => {
    g1(s).astuzia = n;
    g1(s).aggiusti = n;
  };

  it('a inizio partita gli aggiusti sono pari all\'Astuzia (1)', () => {
    const s = partitaSuMappa(fileMappaNegozio());
    // partitaSuMappa li toglie per i test semplici: qui si guarda la partita vera
    expect(s.contenuti.regole.statisticaIniziale).toBe(1);
  });

  it('con aggiusti, dopo il tiro si sceglie quanto aggiustare', () => {
    const { stato } = ok(tira(preparata('c', [2], conAstuzia(1))));
    expect(stato.fase).toEqual({ tipo: 'sceltaAggiusto', valore: 2, dado: 'd12', facce: 12, quanti: 1, ritiro: false });
    expect(g1(stato).posizione).toBe('c');
  });

  it('+1 fa un passo in più e consuma un aggiusto', () => {
    const s = ok(tira(preparata('c', [1], conAstuzia(1)))).stato;
    const { stato, eventi } = ok(applicaAzione(s, { tipo: 'muovi', giocatore: 'g1', aggiusto: 1 }));
    expect(eventi).toContainEqual({ tipo: 'aggiustoUsato', giocatore: 'g1', aggiusto: 1, passi: 2 });
    expect(g1(stato)).toMatchObject({ posizione: 'via', aggiusti: 1 }); // consumato, ma il Via lo ricarica
  });

  it('-1 fa un passo in meno; 0 non consuma nulla', () => {
    const s = ok(tira(preparata('a', [3], conAstuzia(2)))).stato; // a → n → b → s
    const meno = ok(applicaAzione(s, { tipo: 'muovi', giocatore: 'g1', aggiusto: -1 })).stato;
    expect(g1(meno)).toMatchObject({ posizione: 'b', aggiusti: 1 });
    const zero = ok(applicaAzione(s, { tipo: 'muovi', giocatore: 'g1', aggiusto: 0 })).stato;
    expect(g1(zero)).toMatchObject({ aggiusti: 2 });
  });

  it('con 2 aggiusti si può fare ±2 in un colpo solo', () => {
    const s = ok(tira(preparata('b', [1], conAstuzia(2)))).stato; // b → s → sa → c
    expect(g1(ok(applicaAzione(s, { tipo: 'muovi', giocatore: 'g1', aggiusto: 2 })).stato)).toMatchObject({ posizione: 'c', aggiusti: 0 });
  });

  it.each([
    ['più aggiusti di quelli che ha', 2],
    ['meno di un passo', -1],
  ])('rifiuta: %s', (_n, aggiusto) => {
    const s = ok(tira(preparata('a', [1], conAstuzia(1)))).stato;
    expect(errore(applicaAzione(s, { tipo: 'muovi', giocatore: 'g1', aggiusto }))).toBe('aggiustoNonValido');
  });

  it.each([1.5, 99, -99, '1', null])('rifiuta un aggiusto malformato: %s', (aggiusto) => {
    const s = ok(tira(preparata('a', [1], conAstuzia(1)))).stato;
    expect(errore(applicaAzione(s, { tipo: 'muovi', giocatore: 'g1', aggiusto }))).toBe('azioneNonValida');
  });

  it('muovi fuori fase o fuori turno viene rifiutato', () => {
    const s = preparata('a', [1], conAstuzia(1));
    expect(errore(applicaAzione(s, { tipo: 'muovi', giocatore: 'g1', aggiusto: 0 }))).toBe('faseSbagliata');
    const dopo = ok(tira(s)).stato;
    expect(errore(applicaAzione(dopo, { tipo: 'muovi', giocatore: 'g2', aggiusto: 0 }))).toBe('fuoriTurno');
  });

  it('passando dal Via si ricaricano fino all\'Astuzia', () => {
    const { stato, eventi } = ok(tira(preparata('d', [2], (s) => (g1(s).astuzia = 3))));
    expect(eventi).toContainEqual({ tipo: 'aggiustiRicaricati', giocatore: 'g1', aggiusti: 3 });
    expect(g1(stato).aggiusti).toBe(3);
  });
});

describe('dadi speciali', () => {
  const con = (...usabili: string[]) => (s: StatoPartita) => (g1(s).usabili = usabili);

  it('il d4 si tira al posto del d12 e si consuma', () => {
    const { stato, eventi } = ok(tira(preparata('via', [], con('d4', 'scudo')), 'd4'));
    const tiro = eventi.find((e) => e.tipo === 'dadoTirato');
    expect(tiro).toMatchObject({ dado: 'd4', facce: 4 });
    expect(tiro && 'valore' in tiro && tiro.valore).toBeGreaterThanOrEqual(1);
    expect(tiro && 'valore' in tiro && tiro.valore).toBeLessThanOrEqual(4);
    expect(g1(stato).usabili).toEqual(['scudo']);
  });

  it('il dado doppio somma due d6', () => {
    for (let seme = 1; seme <= 30; seme++) {
      const s = preparata('via', [], con('dadoDoppio'));
      s.seme = seme;
      const tiro = ok(tira(s, 'dadoDoppio')).eventi.find((e) => e.tipo === 'dadoTirato');
      if (tiro?.tipo !== 'dadoTirato') throw new Error('manca il tiro');
      expect(tiro.tiri).toHaveLength(2);
      expect(tiro.valore).toBe(tiro.tiri[0]! + tiro.tiri[1]!);
      for (const t of tiro.tiri) expect(t).toBeGreaterThanOrEqual(1), expect(t).toBeLessThanOrEqual(6);
    }
  });

  it('il d100 va avanti molto', () => {
    const s = preparata('via', [], con('d100'));
    s.seme = semeCon((g) => g.dado(100) === 77);
    const { eventi } = ok(tira(s, 'd100'));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'dadoTirato', dado: 'd100', valore: 77 }));
  });

  it.each([
    ['un dado che non ha', 'd20', 'usabileNonPosseduto'],
    ['un oggetto che non è un dado', 'scudo', 'usabileNonUsabile'],
    ['un id inventato', '__proto__', 'usabileNonPosseduto'],
  ])('rifiuta il tiro con %s', (_n, dado, codice) => {
    expect(errore(tira(preparata('via', [], con('d4', 'scudo')), dado))).toBe(codice);
  });

  it('un solo usabile per turno', () => {
    const s = preparata('via', [], con('trappola', 'd4'));
    const dopo = ok(usa(s, 'trappola')).stato;
    expect(errore(tira(dopo, 'd4'))).toBe('usabileGiaUsato');
    expect(errore(tira(dopo))).toBe('ok');
  });

  it('un rifiuto non consuma il dado né il caso', () => {
    const s = preparata('via', [], con('d4'));
    expect(tira(s, 'd6').ok).toBe(false);
    expect(g1(s).usabili).toEqual(['d4']);
  });
});

describe('negozio', () => {
  const ricco = (monete = 20) => (s: StatoPartita) => (g1(s).monete = monete);

  it('passandoci sopra ci si ferma con 3 offerte diverse, poi si finisce il movimento', () => {
    const s = ok(tira(preparata('a', [3], ricco()))).stato; // a → n (si ferma) … → b → s
    expect(s.fase.tipo).toBe('negozio');
    if (s.fase.tipo !== 'negozio') return;
    expect(new Set(s.fase.offerte).size).toBe(3);
    expect(s.fase.passiRimanenti).toBe(2);
    expect(g1(s).posizione).toBe('n');
    const { eventi } = ok(applicaAzione(s, { tipo: 'esciNegozio', giocatore: 'g1' }));
    expect(eventi).toContainEqual({ tipo: 'fermato', giocatore: 'g1', casella: 's' });
  });

  it('comprare toglie le Monete, dà l\'oggetto e conta le Monete spese', () => {
    const s = ok(tira(preparata('a', [1], ricco()))).stato;
    if (s.fase.tipo !== 'negozio') throw new Error('niente negozio');
    const id = s.fase.offerte[0]!;
    const prezzo = s.contenuti.usabili.find((u) => u.id === id)!.prezzo!;
    const { stato, eventi } = ok(applicaAzione(s, { tipo: 'compra', giocatore: 'g1', usabile: id }));
    expect(eventi).toContainEqual({ tipo: 'acquisto', giocatore: 'g1', usabile: id, prezzo });
    expect(g1(stato)).toMatchObject({ monete: 20 - prezzo, moneteSpese: prezzo, usabili: [id] });
    expect(stato.fase.tipo).toBe('negozio'); // si può comprare ancora
    expect(errore(applicaAzione(stato, { tipo: 'compra', giocatore: 'g1', usabile: id }))).toBe('nonInVendita');
  });

  it('fermandosi esattamente sul negozio si compra e il turno finisce', () => {
    const s = ok(tira(preparata('a', [1], ricco()))).stato;
    const { stato } = ok(applicaAzione(s, { tipo: 'esciNegozio', giocatore: 'g1' }));
    expect(g1(stato).posizione).toBe('n');
    expect(stato.indiceGiocatore).toBe(1);
  });

  it('senza Monete per l\'oggetto più economico non ci si ferma', () => {
    const { stato, eventi } = ok(tira(preparata('a', [3], ricco(2))));
    expect(tipi(eventi)).not.toContain('negozioAperto');
    expect(g1(stato).posizione).toBe('s');
  });

  it('con gli usabili al massimo non ci si ferma', () => {
    const { eventi } = ok(tira(preparata('a', [3], (s) => ((g1(s).monete = 30), (g1(s).usabili = ['d4', 'd4', 'd4'])))));
    expect(tipi(eventi)).not.toContain('negozioAperto');
  });

  it.each([
    ['un oggetto non in offerta', (s: StatoPartita) => s.contenuti.usabili.find((u) => u.prezzo !== null && !(s.fase.tipo === 'negozio' && s.fase.offerte.includes(u.id)))!.id, 'nonInVendita'],
    ['il d100 (non si compra)', () => 'd100', 'nonInVendita'],
    ['un id inventato', () => 'constructor', 'nonInVendita'],
  ])('rifiuta di comprare %s', (_n, scegli, codice) => {
    const s = ok(tira(preparata('a', [1], ricco()))).stato;
    expect(errore(applicaAzione(s, { tipo: 'compra', giocatore: 'g1', usabile: scegli(s) }))).toBe(codice);
  });

  it('rifiuta se le Monete non bastano', () => {
    const s = ok(tira(preparata('a', [1], ricco(3)))).stato;
    if (s.fase.tipo !== 'negozio') throw new Error('niente negozio');
    const caro = s.fase.offerte.find((id) => s.contenuti.usabili.find((u) => u.id === id)!.prezzo! > 3);
    if (caro) expect(errore(applicaAzione(s, { tipo: 'compra', giocatore: 'g1', usabile: caro }))).toBe('moneteInsufficienti');
  });

  it('rifiuta se l\'inventario si riempie durante gli acquisti', () => {
    const s = ok(tira(preparata('a', [1], (x) => ((g1(x).monete = 50), (g1(x).usabili = ['d4', 'd4']))))).stato;
    if (s.fase.tipo !== 'negozio') throw new Error('niente negozio');
    const [a, b] = s.fase.offerte;
    const dopo = ok(applicaAzione(s, { tipo: 'compra', giocatore: 'g1', usabile: a! })).stato;
    expect(errore(applicaAzione(dopo, { tipo: 'compra', giocatore: 'g1', usabile: b! }))).toBe('inventarioPieno');
  });

  it('comprare fuori dal negozio o fuori turno viene rifiutato', () => {
    const s = preparata('a', [1], ricco());
    expect(errore(applicaAzione(s, { tipo: 'compra', giocatore: 'g1', usabile: 'd4' }))).toBe('faseSbagliata');
    expect(errore(applicaAzione(s, { tipo: 'esciNegozio', giocatore: 'g1' }))).toBe('faseSbagliata');
    const dentro = ok(tira(s)).stato;
    expect(errore(applicaAzione(dentro, { tipo: 'compra', giocatore: 'g2', usabile: 'd4' }))).toBe('fuoriTurno');
  });

  it('l\'assortimento segue i pesi dell\'area (peso 0 = mai)', () => {
    const viste = new Set<string>();
    for (let seme = 1; seme <= 60; seme++) {
      const s = preparata('a', [], (x) => {
        g1(x).monete = 20;
        x.contenuti.assortimento = { bosco: { d4: 1, d6: 1, scudo: 1, d8: 1, dadoDoppio: 0, trappola: 0, fulmine: 0, d20: 0, scambio: 0, portaleTascabile: 0 } };
      });
      s.seme = seme;
      const dopo = ok(tira(s)).stato;
      if (dopo.fase.tipo === 'negozio') dopo.fase.offerte.forEach((o) => viste.add(o));
    }
    expect([...viste].sort()).toEqual(['d4', 'd6', 'd8', 'scudo']);
  });

  it('il Fulmine non viene offerto a chi è primo in Gloria', () => {
    for (let seme = 1; seme <= 40; seme++) {
      const s = preparata('a', [], (x) => {
        g1(x).monete = 20;
        g1(x).gloria = 5;
        x.contenuti.assortimento = { bosco: { fulmine: 100 } };
      });
      s.seme = seme;
      const dopo = ok(tira(s)).stato;
      if (dopo.fase.tipo === 'negozio') expect(dopo.fase.offerte).not.toContain('fulmine');
    }
  });
});

describe('usabili', () => {
  const con = (...usabili: string[]) => (s: StatoPartita) => (g1(s).usabili = usabili);

  it('lo Scudo annulla da solo la prossima Sfortuna e si consuma', () => {
    const { stato, eventi } = ok(tira(preparata('b', [1], con('scudo', 'd4'))));
    expect(tipi(eventi)).toContain('scudoUsato');
    expect(tipi(eventi)).not.toContain('tiroTabella');
    expect(g1(stato).usabili).toEqual(['d4']);
  });

  it('la Trappola si piazza sulla propria casella e fa pagare chi ci si ferma', () => {
    const s = preparata('c', [], con('trappola'));
    const piazzata = ok(usa(s, 'trappola')).stato;
    expect(piazzata.trappole).toEqual([{ casella: 'c', proprietario: 'g1' }]);
    expect(piazzata.usabileUsato).toBe(true);
    // il turno di g1 continua (tira); qui si passa direttamente a g2, messo su "sa": col tiro 1 arriva su "c"
    const dopo = conTiri(structuredClone(piazzata), [1]);
    dopo.indiceGiocatore = 1;
    dopo.usabileUsato = false;
    g2(dopo).posizione = 'sa';
    g2(dopo).monete = 3;
    const { stato, eventi } = ok(applicaAzione(dopo, { tipo: 'tira', giocatore: 'g2' }));
    expect(eventi).toContainEqual({ tipo: 'trappolaScattata', giocatore: 'g2', proprietario: 'g1', casella: 'c', monete: 3 });
    expect(g2(stato).monete).toBe(0);
    expect(g1(stato).monete).toBe(3);
    expect(stato.trappole).toEqual([]);
  });

  it('la propria trappola non scatta', () => {
    const s = preparata('b', [3], (x) => ((x.trappole = [{ casella: 'c', proprietario: 'g1' }]), (g1(x).monete = 5)));
    const { stato } = ok(tira(s));
    expect(g1(stato).monete).toBe(5);
    expect(stato.trappole).toHaveLength(1);
  });

  it('non si piazzano due trappole sulla stessa casella', () => {
    const s = preparata('c', [], (x) => ((x.trappole = [{ casella: 'c', proprietario: 'g2' }]), (g1(x).usabili = ['trappola'])));
    expect(errore(usa(s, 'trappola'))).toBe('usabileNonUsabile');
    expect(g1(s).usabili).toEqual(['trappola']);
  });

  it('lo Scambio scambia le posizioni con il giocatore scelto', () => {
    const s = preparata('c', [], (x) => ((g1(x).usabili = ['scambio']), (g2(x).posizione = 'n')));
    const { stato, eventi } = ok(usa(s, 'scambio', 'g2'));
    expect(eventi).toContainEqual({ tipo: 'scambio', giocatore: 'g1', con: 'g2' });
    expect(g1(stato).posizione).toBe('n');
    expect(g2(stato).posizione).toBe('c');
  });

  it.each([
    ['senza bersaglio', undefined],
    ['con sé stesso', 'g1'],
    ['con un giocatore che non esiste', 'g9'],
  ])('rifiuta lo Scambio %s', (_n, bersaglio) => {
    expect(errore(usa(preparata('c', [], con('scambio')), 'scambio', bersaglio))).toBe('usabileNonUsabile');
  });

  it('il Portale tascabile porta al Santuario o alla Leva più vicina davanti', () => {
    const { stato } = ok(usa(preparata('a', [], con('portaleTascabile')), 'portaleTascabile'));
    expect(g1(stato).posizione).toBe('sa');
    expect(stato.fase.tipo).toBe('attesaTiro'); // poi tira normalmente
  });

  it('il Fulmine toglie Monete a chi è primo in Gloria, mai Gloria', () => {
    const s = preparata('a', [], (x) => ((g1(x).usabili = ['fulmine']), (g2(x).gloria = 7), (g2(x).monete = 10)));
    const { stato, eventi } = ok(usa(s, 'fulmine'));
    expect(eventi).toContainEqual({ tipo: 'fulmine', giocatore: 'g1', colpiti: ['g2'] });
    expect(g2(stato)).toMatchObject({ monete: 4, gloria: 7 });
  });

  it('il Fulmine non si può usare se il primo sei tu', () => {
    const s = preparata('a', [], (x) => ((g1(x).usabili = ['fulmine']), (g1(x).gloria = 3)));
    expect(errore(usa(s, 'fulmine'))).toBe('usabileNonUsabile');
  });

  it('i dadi e lo Scudo non si usano con usaUsabile', () => {
    const s = preparata('a', [], con('d4', 'scudo'));
    expect(errore(usa(s, 'd4'))).toBe('usabileNonUsabile');
    expect(errore(usa(s, 'scudo'))).toBe('usabileNonUsabile');
  });

  it('rifiuta un usabile non posseduto, fuori fase o malformato', () => {
    const s = preparata('a', [], con('trappola'));
    expect(errore(usa(s, 'fulmine'))).toBe('usabileNonPosseduto');
    expect(errore(applicaAzione(s, { tipo: 'usaUsabile', giocatore: 'g1', usabile: 'x'.repeat(500) }))).toBe('azioneNonValida');
    expect(errore(applicaAzione(s, { tipo: 'usaUsabile', giocatore: 'g1', usabile: 'trappola', extra: 1 }))).toBe('azioneNonValida');
    const dopoTiro = preparata('a', [1], (x) => ((g1(x).usabili = ['trappola']), (g1(x).astuzia = 1), (g1(x).aggiusti = 1)));
    expect(errore(usa(ok(tira(dopoTiro)).stato, 'trappola'))).toBe('faseSbagliata');
  });

  it('un rifiuto non tocca lo stato', () => {
    const s = preparata('a', [], con('fulmine'));
    const copia = structuredClone(s);
    usa(s, 'fulmine'); // primo a pari merito (tutti a 0): rifiutato
    expect(s).toEqual(copia);
  });
});

describe('statistiche dagli eventi', () => {
  it('l\'effetto statistica resta tra 0 e 5 e l\'Astuzia dà subito l\'aggiusto', () => {
    const s = partitaSuMappa(fileMappaNegozio());
    s.contenuti.tabelle.fortuna = [{ da: 1, a: 12, effetti: [{ tipo: 'statistica', statistica: 'astuzia', valore: 2 }] }];
    s.mappa.caselle['b']!.tipo = 'fortuna';
    g1(s).posizione = 'n';
    const { stato, eventi } = ok(tira(conTiri(s, [1, 5])));
    expect(eventi).toContainEqual({ tipo: 'statistica', giocatore: 'g1', statistica: 'astuzia', variazione: 2, totale: 2 });
    expect(g1(stato)).toMatchObject({ astuzia: 2, aggiusti: 2 });

    const pieno = partitaSuMappa(fileMappaNegozio());
    pieno.contenuti.tabelle.fortuna = [{ da: 1, a: 12, effetti: [{ tipo: 'statistica', statistica: 'forza', valore: 2 }] }];
    pieno.mappa.caselle['b']!.tipo = 'fortuna';
    g1(pieno).posizione = 'n';
    g1(pieno).forza = 4;
    expect(g1(ok(tira(conTiri(pieno, [1, 5]))).stato).forza).toBe(5);
  });
});

describe('dati dell\'economia', () => {
  type File = ReturnType<typeof fileContenuti>;
  const conModifica = (f: (x: File) => void) => {
    const x = fileContenuti();
    f(x);
    return x;
  };

  it.each<[string, (f: File) => void, RegExp]>([
    ['negozio con usabile inesistente', (f) => ((f.assortimento as Record<string, unknown>).bosco = { spada: 2 }), /spada/],
    ['negozio con area sconosciuta', (f) => ((f.assortimento as Record<string, unknown>).deserto = {}), /negozi/],
    ['peso negativo', (f) => ((f.assortimento as Record<string, unknown>).bosco = { d4: -1 }), /negozi/],
    ['dado senza facce', (f) => (f.usabili[0]!.facce = 0), /usabili/],
    ['tipo di usabile sconosciuto', (f) => (f.usabili[0]!.tipo = 'bomba'), /usabili/],
    ['dado con campi in più', (f) => (f.usabili[0]!.danno = 5), /usabili/],
    ['regole senza negozio', (f) => delete f.regole.negozio, /regole/i],
    ['effetto statistica fuori misura', (f) => ((f.eventi[0]!.sicura as unknown[])[0] = { tipo: 'statistica', statistica: 'forza', valore: 9 }), /eventi/i],
  ])('rifiuta: %s', (_n, modifica, messaggio) => {
    const f = conModifica(modifica);
    expect(() => caricaContenuti(f)).toThrow(messaggio);
  });
});

describe('bot con l\'economia', () => {
  it('50 partite di 4 bot finiscono senza azioni rifiutate, e i bot comprano e usano oggetti', () => {
    let acquisti = 0;
    let usati = 0;
    let aggiusti = 0;
    for (let seme = 1; seme <= 50; seme++) {
      const base = partitaDiProva(seme, 20, 4);
      // partita vera: Astuzia iniziale e aggiusti
      for (const g of base.giocatori) (g.astuzia = 1), (g.aggiusti = 1), (g.tipo = 'bot');
      let stato = base;
      for (let passi = 0; stato.fase.tipo !== 'finita'; passi++) {
        if (passi > 5000) throw new Error('non finisce');
        const azione = azioneBotSemplice(stato);
        const r = applicaAzione(stato, azione);
        if (!r.ok) throw new Error(`seme ${seme}: ${r.errore} su ${JSON.stringify(azione)}`);
        for (const e of r.eventi) {
          if (e.tipo === 'acquisto') acquisti++;
          if (e.tipo === 'usabileUsato') usati++;
          if (e.tipo === 'aggiustoUsato') aggiusti++;
        }
        stato = r.stato;
      }
    }
    expect(acquisti).toBeGreaterThan(0);
    expect(usati).toBeGreaterThan(0);
    expect(aggiusti).toBeGreaterThan(0);
  }, 60_000);

  it('il bot non usa il generatore', () => {
    const s = partitaDiProva(3);
    const prima = new Generatore(s.seme).numero();
    azioneBotSemplice(s);
    expect(new Generatore(s.seme).numero()).toBe(prima);
  });
});
