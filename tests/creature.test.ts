import { describe, expect, it } from 'vitest';
import { applicaAzione } from '../src/engine/partita.ts';
import { caricaContenuti } from '../src/data/schemi.ts';
import { azioneBotSemplice } from '../src/bots/semplice.ts';
import { maxAggiusti, prezzoPer } from '../src/engine/flusso.ts';
import type { EventoGioco, RisultatoAzione, StatoPartita } from '../src/engine/tipi.ts';
import { conTiri, fileContenuti, partitaDiProva, partitaSuMappa, type CasellaFile } from './aiuto.ts';

function ok(r: RisultatoAzione): { stato: StatoPartita; eventi: EventoGioco[] } {
  if (!r.ok) throw new Error(`azione rifiutata: ${r.errore}`);
  return r;
}
const errore = (r: RisultatoAzione) => (r.ok ? 'ok' : r.errore);
const tipi = (eventi: EventoGioco[]) => eventi.map((e) => e.tipo);
const g1 = (s: StatoPartita) => s.giocatori[0]!;
const g2 = (s: StatoPartita) => s.giocatori[1]!;

/** via → a → cr(creatura) → b → n(negozio) → s(sfortuna) → e(evento) → c → via, tutto nel Bosco. */
function fileMappaCreature() {
  const c = (id: string, tipo: string, succ: string, x: number): CasellaFile => ({ id, tipo, area: 'bosco', successivi: [succ], x, y: 0 });
  return {
    versione: 1,
    partenza: 'via',
    caselle: [
      c('via', 'via', 'a', 0),
      c('a', 'normale', 'cr', 1),
      c('cr', 'creatura', 'b', 2),
      c('b', 'normale', 'n', 3),
      c('n', 'negozio', 's', 4),
      c('s', 'sfortuna', 'e', 5),
      c('e', 'evento', 'c', 6),
      c('c', 'normale', 'via', 7),
    ],
    scorciatoie: [],
  };
}

/**
 * Primo giocatore su `posizione`, prossimi d12 = `tiri`, la prossima creatura del Bosco è `creatura`.
 * Il lupo grigio ha soglia 7, dà 3 Gloria e 2 Monete, se perdi -3 Monete.
 */
function preparata(posizione: string, tiri: number[], modifica: (s: StatoPartita) => void = () => {}, creatura = 'lupoGrigio'): StatoPartita {
  const stato = partitaSuMappa(fileMappaCreature());
  g1(stato).posizione = posizione;
  stato.mazziCreature.bosco = [creatura];
  modifica(stato);
  return conTiri(stato, tiri);
}

const tira = (s: StatoPartita) => ok(applicaAzione(s, { tipo: 'tira', giocatore: 'g1' }));
const affronta = (s: StatoPartita, scelta: 'combatti' | 'fuggi') => applicaAzione(s, { tipo: 'affrontaCreatura', giocatore: 'g1', scelta });
const sceglie = (s: StatoPartita, reliquia: string | null, scarta?: string) =>
  applicaAzione(s, scarta === undefined ? { tipo: 'scegliReliquia', giocatore: 'g1', reliquia } : { tipo: 'scegliReliquia', giocatore: 'g1', reliquia, scarta });
/** Imposta la probabilità di reliquia del lupo. */
const reliquiaLupo = (p: number) => (s: StatoPartita) => (s.contenuti.creature.find((c) => c.id === 'lupoGrigio')!.reliquia = p);
/** Arriva sulla creatura (tiro 1 da "a") e la combatte con il d12 indicato. */
const combatte = (dado: number, modifica: (s: StatoPartita) => void = () => {}) =>
  ok(affronta(tira(preparata('a', [1, dado], modifica)).stato, 'combatti'));

describe('creature', () => {
  it('fermarsi su una Creatura la pesca dal mazzo dell\'area e chiede cosa fare', () => {
    const { stato, eventi } = tira(preparata('a', [1]));
    expect(stato.fase).toEqual({ tipo: 'sceltaCreatura', creatura: 'lupoGrigio' });
    expect(eventi).toContainEqual({ tipo: 'creaturaIncontrata', giocatore: 'g1', creatura: 'lupoGrigio' });
  });

  it('il mazzo dell\'area ha solo creature di quell\'area e si rimescola', () => {
    const s = preparata('a', [1]);
    s.mazziCreature = {};
    const viste = new Set<string>();
    let stato = s;
    for (let i = 0; i < 5; i++) {
      g1(stato).posizione = 'a';
      stato.indiceGiocatore = 0;
      stato.fase = { tipo: 'attesaTiro' };
      stato = conTiri(stato, [1]);
      const dopo = tira(stato).stato;
      if (dopo.fase.tipo === 'sceltaCreatura') viste.add(dopo.fase.creatura);
      stato = dopo;
    }
    const delBosco = s.contenuti.creature.filter((c) => c.area === 'bosco').map((c) => c.id);
    expect([...viste].sort()).toEqual([...delBosco].sort()); // 5 pescate = tutte e 5 senza ripetizioni
  });

  it('vincere (d12 + Forza ≥ soglia) dà Gloria e Monete e conta la creatura', () => {
    const { stato, eventi } = combatte(6, reliquiaLupo(0)); // 6 + 1 = 7
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'tiroCreatura', dado: 6, bonus: 1, totale: 7, soglia: 7, riuscito: true }));
    expect(tipi(eventi)).toContain('creaturaBattuta');
    expect(g1(stato)).toMatchObject({ gloria: 3, monete: 2, creatureBattute: 1 });
    expect(stato.indiceGiocatore).toBe(1);
  });

  it('perdere applica la penalità della creatura', () => {
    const { stato, eventi } = combatte(5, (s) => (g1(s).monete = 10));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'tiroCreatura', riuscito: false }));
    expect(g1(stato)).toMatchObject({ gloria: 0, monete: 7, creatureBattute: 0 });
  });

  it('più Forza aiuta', () => {
    expect(g1(combatte(4, (s) => ((g1(s).forza = 3), reliquiaLupo(0)(s))).stato).gloria).toBe(3);
  });

  it('scappare costa 4 Monete e non dà né toglie altro', () => {
    const s = tira(preparata('a', [1], (x) => (g1(x).monete = 6))).stato;
    const { stato, eventi } = ok(affronta(s, 'fuggi'));
    expect(eventi).toContainEqual({ tipo: 'fuga', giocatore: 'g1', creatura: 'lupoGrigio', monete: 4 });
    expect(g1(stato)).toMatchObject({ monete: 2, gloria: 0 });
    expect(tipi(eventi)).not.toContain('tiroCreatura');
  });

  it('senza Monete per scappare si deve combattere', () => {
    const s = tira(preparata('a', [1], (x) => (g1(x).monete = 3))).stato;
    expect(errore(affronta(s, 'fuggi'))).toBe('moneteInsufficienti');
    expect(errore(affronta(s, 'combatti'))).toBe('ok');
  });

  it('rifiuta azioni sulla creatura fuori fase, fuori turno o malformate', () => {
    const s = preparata('a', [1]);
    expect(errore(affronta(s, 'combatti'))).toBe('faseSbagliata');
    const dentro = tira(s).stato;
    expect(errore(applicaAzione(dentro, { tipo: 'affrontaCreatura', giocatore: 'g2', scelta: 'combatti' }))).toBe('fuoriTurno');
    expect(errore(applicaAzione(dentro, { tipo: 'affrontaCreatura', giocatore: 'g1', scelta: 'scappa' }))).toBe('azioneNonValida');
    expect(errore(applicaAzione(dentro, { tipo: 'tira', giocatore: 'g1' }))).toBe('faseSbagliata');
  });
});

describe('reliquie', () => {
  /** Vince contro il lupo con reliquia sicura: si arriva alla scelta della reliquia. */
  const conReliquie = (modifica: (s: StatoPartita) => void = () => {}) =>
    combatte(12, (s) => {
      reliquiaLupo(100)(s);
      modifica(s);
    }).stato;

  it('una creatura può dare una reliquia: si sceglie fra 3 diverse, non rare se non promesse', () => {
    const s = conReliquie();
    if (s.fase.tipo !== 'sceltaReliquia') throw new Error('nessuna reliquia offerta');
    expect(new Set(s.fase.opzioni).size).toBe(3);
    for (const id of s.fase.opzioni) expect(s.contenuti.reliquie.find((r) => r.id === id)!.rara).toBe(false);
    const scelta = s.fase.opzioni[1]!;
    const { stato, eventi } = ok(sceglie(s, scelta));
    expect(eventi).toContainEqual({ tipo: 'reliquiaOttenuta', giocatore: 'g1', reliquia: scelta });
    expect(g1(stato).reliquie).toEqual([scelta]);
    expect(stato.indiceGiocatore).toBe(1);
  });

  it('si può anche non prendere niente', () => {
    const { stato } = ok(sceglie(conReliquie(), null));
    expect(g1(stato).reliquie).toEqual([]);
  });

  it('le reliquie già prese da qualcuno non escono più', () => {
    const tutteMenoTre = (s: StatoPartita) =>
      (g2(s).reliquie = s.contenuti.reliquie.filter((r) => !r.rara).map((r) => r.id).slice(3));
    const s = conReliquie(tutteMenoTre);
    if (s.fase.tipo !== 'sceltaReliquia') throw new Error('nessuna reliquia offerta');
    for (const id of s.fase.opzioni) expect(g2(s).reliquie).not.toContain(id);
  });

  it('se non ne resta nessuna, il turno finisce senza scelta', () => {
    const s = conReliquie((x) => (g2(x).reliquie = x.contenuti.reliquie.filter((r) => !r.rara).map((r) => r.id)));
    expect(s.fase.tipo).toBe('attesaTiro');
    expect(g1(s).gloria).toBe(3);
  });

  it.each<[string, (s: StatoPartita) => RisultatoAzione]>([
    ['una reliquia non offerta', (s) => sceglie(s, 'spadaRunica')],
    ['un id inventato', (s) => sceglie(s, '__proto__')],
    ['scartare senza averne 5', (s) => sceglie(s, s.fase.tipo === 'sceltaReliquia' ? s.fase.opzioni[0]! : '', 'ferroDiCavallo')],
    ['scartare insieme a "nessuna"', (s) => sceglie(s, null, 'ferroDiCavallo')],
  ])('rifiuta: %s', (_n, azione) => {
    expect(errore(azione(conReliquie()))).toBe('reliquiaNonValida');
  });

  it('con 5 reliquie bisogna sceglierne una da lasciare, che torna disponibile', () => {
    const cinque = ['ferroDiCavallo', 'quadrifoglio', 'cornoDaCaccia', 'salvadanaio', 'spadaRunica'];
    const s = conReliquie((x) => (g1(x).reliquie = [...cinque]));
    if (s.fase.tipo !== 'sceltaReliquia') throw new Error('nessuna reliquia offerta');
    const nuova = s.fase.opzioni[0]!;
    expect(errore(sceglie(s, nuova))).toBe('reliquiaNonValida');
    expect(errore(sceglie(s, nuova, 'bussolaIncrinata'))).toBe('reliquiaNonValida'); // non la possiede
    const { stato, eventi } = ok(sceglie(s, nuova, 'quadrifoglio'));
    expect(eventi).toContainEqual({ tipo: 'reliquiaScartata', giocatore: 'g1', reliquia: 'quadrifoglio' });
    expect(g1(stato).reliquie).toHaveLength(5);
    expect(g1(stato).reliquie).toContain(nuova);
    expect(g1(stato).reliquie).not.toContain('quadrifoglio');
  });

  it('un evento può promettere una reliquia rara', () => {
    const s = partitaSuMappa(fileMappaCreature());
    s.contenuti.eventi.find((e) => e.id === 'radura')!.sicura = [{ tipo: 'reliquia', rara: true }];
    s.mazziEventi.bosco = ['radura'];
    g1(s).posizione = 's';
    const dentro = tira(conTiri(s, [1])).stato;
    const { stato } = ok(applicaAzione(dentro, { tipo: 'scegliEvento', giocatore: 'g1', scelta: 'sicura' }));
    expect(stato.fase.tipo).toBe('sceltaReliquia');
  });
});

describe('effetti delle reliquie', () => {
  const con = (...reliquie: string[]) => (s: StatoPartita) => (g1(s).reliquie = reliquie);

  it('Zanna di lupo: +1 contro le creature', () => {
    const { eventi } = combatte(5, (s) => (con('zannaDiLupo')(s), reliquiaLupo(0)(s)));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'tiroCreatura', bonus: 2, totale: 7, riuscito: true }));
  });

  it('Corno da caccia e Sacchetto di pelle: più Gloria e Monete per creatura battuta', () => {
    const { stato, eventi } = combatte(12, (s) => (con('cornoDaCaccia', 'sacchettoDiPelle')(s), reliquiaLupo(0)(s)));
    expect(g1(stato)).toMatchObject({ gloria: 4, monete: 4 });
    expect(eventi.filter((e) => e.tipo === 'reliquiaAttivata')).toHaveLength(2);
  });

  it('Ferro di cavallo: un 12 di movimento dà 2 Monete', () => {
    const { stato, eventi } = tira(preparata('b', [12], con('ferroDiCavallo')));
    expect(eventi).toContainEqual({ tipo: 'reliquiaAttivata', giocatore: 'g1', reliquia: 'ferroDiCavallo' });
    expect(eventi.find((e) => e.tipo === 'monete')).toMatchObject({ variazione: 2 });
    expect(stato).toBeDefined();
    expect(tipi(tira(preparata('b', [11], con('ferroDiCavallo'))).eventi)).not.toContain('reliquiaAttivata');
  });

  it('Bussola incrinata: un aggiusto in più, subito e a ogni Via', () => {
    const s = conReliquie2('bussolaIncrinata');
    expect(g1(s)).toMatchObject({ aggiusti: 1 });
    expect(maxAggiusti(s, g1(s))).toBe(1);
    const via = tira(preparata('c', [1], con('bussolaIncrinata'))).stato;
    expect(g1(via).aggiusti).toBe(1); // Astuzia 0 nei test + 1 della bussola
  });

  it('Borsa bucata: una Moneta passando dal Negozio senza comprare', () => {
    const { stato } = tira(preparata('b', [2], con('borsaBucata'))); // b → n → s, 0 Monete: non si ferma
    expect(tipi(tira(preparata('b', [2], con('borsaBucata'))).eventi)).toContain('reliquiaAttivata');
    expect(g1(stato).monete).toBeGreaterThanOrEqual(0);
  });

  it('Tessera del mercante: prezzi scontati di 1, mai sotto 1', () => {
    const s = preparata('a', [], con('tesseraDelMercante'));
    expect(prezzoPer(s, g1(s), 'd20')).toBe(11);
    expect(prezzoPer(s, g1(s), 'd4')).toBe(2);
    g1(s).reliquie = ['sigilloDelMercante', 'tesseraDelMercante'];
    expect(prezzoPer(s, g1(s), 'd4')).toBe(1);
    expect(prezzoPer(s, g1(s), 'd100')).toBeNull();
  });

  it('lo sconto vale anche alla cassa', () => {
    const s = preparata('b', [1], (x) => {
      con('tesseraDelMercante')(x);
      g1(x).monete = 2;
      x.contenuti.assortimento = { bosco: { d4: 1, d6: 0, dadoDoppio: 0, scudo: 0, d8: 0, trappola: 0, fulmine: 0, d20: 0, scambio: 0, portaleTascabile: 0 } };
    });
    const negozio = tira(s).stato;
    expect(negozio.fase).toMatchObject({ tipo: 'negozio', offerte: ['d4'] });
    const { stato } = ok(applicaAzione(negozio, { tipo: 'compra', giocatore: 'g1', usabile: 'd4' }));
    expect(g1(stato)).toMatchObject({ monete: 0, usabili: ['d4'] });
  });

  it('Salvadanaio: Monete in più al Via', () => {
    const { stato } = tira(preparata('c', [1], con('salvadanaio')));
    expect(g1(stato).monete).toBe(7);
  });

  it('Amuleto di sale: +2 sul tiro Sfortuna', () => {
    const { eventi } = tira(preparata('n', [1, 1], con('amuletoDiSale')));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'tiroTabella', tabella: 'sfortuna', dado: 1, bonus: 3, totale: 4 }));
  });

  it('Scarpe leggere: scappare costa meno', () => {
    const s = tira(preparata('a', [1], (x) => (con('scarpeLeggere')(x), (g1(x).monete = 2)))).stato;
    const { eventi } = ok(affronta(s, 'fuggi'));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'fuga', monete: 2 }));
  });
});

/** Stato dopo aver preso una reliquia dalla scelta (per gli effetti immediati). */
function conReliquie2(reliquia: string): StatoPartita {
  const s = combatte(12, (x) => {
    reliquiaLupo(100)(x);
    // solo la reliquia voluta è disponibile
    x.contenuti.reliquie = x.contenuti.reliquie.filter((r) => r.id === reliquia);
  }).stato;
  return ok(sceglie(s, reliquia)).stato;
}

describe('dati di creature e reliquie', () => {
  type File = ReturnType<typeof fileContenuti>;
  const conModifica = (f: (x: File) => void) => {
    const x = fileContenuti();
    f(x);
    return x;
  };

  it('i file veri si caricano', () => {
    const c = caricaContenuti(fileContenuti());
    expect(c.creature.length).toBeGreaterThanOrEqual(20);
    expect(c.reliquie.length).toBeGreaterThanOrEqual(20);
  });

  it.each<[string, (f: File) => void, RegExp]>([
    ['creatura senza area valida', (f) => (f.creature[0]!.area = 'deserto'), /creature/i],
    ['creatura con soglia assurda', (f) => (f.creature[0]!.soglia = 99), /creature/i],
    ['sconfitta che dà una reliquia', (f) => (f.creature[0]!.sconfitta = [{ tipo: 'reliquia', rara: false }]), /reliquie/],
    ['creatura ripetuta', (f) => (f.creature[1]!.id = f.creature[0]!.id), /ripetuto/],
    ['area senza creature', (f) => (f.creature = f.creature.filter((c) => c.area !== 'gole')), /gole/],
    ['reliquia con effetto sconosciuto', (f) => (f.reliquie[0]!.effetto = { tipo: 'vittoriaImmediata' }), /reliquie/i],
    ['reliquia con bonus enorme', (f) => (f.reliquie[0]!.effetto = { tipo: 'bonusTiro', contesto: 'creatura', valore: 50 }), /reliquie/i],
    ['reliquia ripetuta', (f) => (f.reliquie[1]!.id = f.reliquie[0]!.id), /ripetuto/],
    ['reliquia promessa ma solo rare', (f) => f.reliquie.forEach((r) => (r.rara = true)), /reliquia promessa/],
    ['reliquia e movimento insieme', (f) => (f.eventi[0]!.sicura = [{ tipo: 'reliquia', rara: false }, { tipo: 'avanza', passi: 2 }]), /eventi/i],
    ['regole senza fuga', (f) => delete f.regole.creature, /regole/i],
  ])('rifiuta: %s', (_n, modifica, messaggio) => {
    expect(() => caricaContenuti(conModifica(modifica))).toThrow(messaggio);
  });
});

describe('bot con creature e reliquie', () => {
  it('40 partite di 4 bot finiscono senza azioni rifiutate, con creature affrontate e reliquie prese', () => {
    const conteggi = { creature: 0, battute: 0, reliquie: 0 };
    for (let seme = 1; seme <= 40; seme++) {
      let stato = partitaDiProva(seme, 25, 4);
      for (const g of stato.giocatori) (g.astuzia = 1), (g.aggiusti = 1), (g.tipo = 'bot');
      for (let passi = 0; stato.fase.tipo !== 'finita'; passi++) {
        if (passi > 6000) throw new Error('non finisce');
        const azione = azioneBotSemplice(stato);
        const r = applicaAzione(stato, azione);
        if (!r.ok) throw new Error(`seme ${seme}: ${r.errore} su ${JSON.stringify(azione)}`);
        for (const e of r.eventi) {
          if (e.tipo === 'creaturaIncontrata') conteggi.creature++;
          if (e.tipo === 'creaturaBattuta') conteggi.battute++;
          if (e.tipo === 'reliquiaOttenuta') conteggi.reliquie++;
        }
        stato = r.stato;
      }
      for (const g of stato.giocatori) expect(g.reliquie.length).toBeLessThanOrEqual(5);
    }
    expect(conteggi.creature).toBeGreaterThan(0);
    expect(conteggi.battute).toBeGreaterThan(0);
    expect(conteggi.reliquie).toBeGreaterThan(0);
  }, 60_000);
});
